import type { Sandbox } from "e2b";
import { z } from "zod";

import type { AgentId } from "@/lib/providers";

import { quote, readOutput } from "./sandbox";

export type AgentResult = {
  result: string | null;
  error: string | null;
  resumeId: string | null;
  costUsd: number | null;
  inputTokens: number | null;
  outputTokens: number | null;
};

type AgentRunner = {
  command: (turn: {
    dir: string;
    resumeId: string | null;
    args: string[];
  }) => string[];
  read: (sandbox: Sandbox, dir: string) => Promise<AgentResult>;
};

const TIMED_OUT_EXIT_CODE = 124;
const STDERR_EXCERPT_LENGTH = 1500;

const claudeEventSchema = z.object({
  type: z.string(),
  subtype: z.string().optional(),
  session_id: z.string().optional(),
  is_error: z.boolean().optional(),
  result: z.string().optional(),
  total_cost_usd: z.number().optional(),
  usage: z
    .object({
      input_tokens: z.number().optional(),
      output_tokens: z.number().optional(),
      cache_read_input_tokens: z.number().optional(),
      cache_creation_input_tokens: z.number().optional(),
    })
    .optional(),
});

const codexEventSchema = z.object({
  type: z.string(),
  thread_id: z.string().optional(),
  message: z.string().optional(),
  error: z.object({ message: z.string() }).optional(),
  usage: z
    .object({
      input_tokens: z.number().optional(),
      cached_input_tokens: z.number().optional(),
      output_tokens: z.number().optional(),
    })
    .optional(),
});

function parseLines<T>(output: string, schema: z.ZodType<T>) {
  return output.split("\n").flatMap((line) => {
    if (!line.trim().startsWith("{")) return [];
    try {
      const event = schema.safeParse(JSON.parse(line));
      return event.success ? [event.data] : [];
    } catch {
      return [];
    }
  });
}

async function readExit(sandbox: Sandbox, dir: string) {
  const [code, stderr] = await Promise.all([
    readOutput(sandbox, `cat ${quote(`${dir}/exit-code`)} 2>/dev/null`),
    readOutput(
      sandbox,
      `tail -c ${STDERR_EXCERPT_LENGTH} ${quote(`${dir}/stderr.log`)} 2>/dev/null`,
    ),
  ]);
  const exitCode = code.trim() ? Number(code.trim()) : null;

  return {
    exitCode,
    failure:
      exitCode === null || exitCode === TIMED_OUT_EXIT_CODE
        ? "The agent ran out of time."
        : exitCode !== 0
          ? (text(stderr) ?? `The agent exited with code ${exitCode}.`)
          : null,
  };
}

function text(value: string | null | undefined) {
  const trimmed = value?.trim() ?? "";
  return trimmed === "" ? null : trimmed;
}

function findLast<T>(items: T[], predicate: (item: T) => boolean) {
  return [...items].reverse().find(predicate);
}

function sum(...values: (number | undefined)[]) {
  const present = values.filter((value) => value !== undefined);
  return present.length
    ? present.reduce((total, value) => total + value)
    : null;
}

const claudeCode: AgentRunner = {
  command: ({ resumeId, args }) => [
    "claude",
    "-p",
    "--output-format",
    "stream-json",
    "--verbose",
    "--dangerously-skip-permissions",
    ...args,
    ...(resumeId ? ["--resume", resumeId] : []),
  ],
  async read(sandbox, dir) {
    const file = quote(`${dir}/output.jsonl`);
    const [output, exit] = await Promise.all([
      readOutput(
        sandbox,
        `{ head -n 1 ${file}; tail -n 20 ${file}; } 2>/dev/null`,
      ),
      readExit(sandbox, dir),
    ]);
    const events = parseLines(output, claudeEventSchema);
    const result = findLast(events, (event) => event.type === "result");
    const resumeId =
      result?.session_id ??
      events.find((event) => event.session_id)?.session_id ??
      null;
    const failed =
      exit.exitCode !== 0 ||
      !result ||
      result.is_error === true ||
      result.subtype !== "success" ||
      !text(result.result);

    return {
      result: failed ? null : text(result.result),
      error: failed
        ? ((result?.is_error ? text(result.result) : null) ??
          (result?.subtype === "error_max_turns"
            ? "The agent reached its turn limit."
            : (exit.failure ?? "The agent stopped without a result.")))
        : null,
      resumeId,
      costUsd: result?.total_cost_usd ?? null,
      inputTokens: sum(
        result?.usage?.input_tokens,
        result?.usage?.cache_read_input_tokens,
        result?.usage?.cache_creation_input_tokens,
      ),
      outputTokens: result?.usage?.output_tokens ?? null,
    };
  },
};

const codex: AgentRunner = {
  command: ({ dir, resumeId, args }) => [
    "codex",
    "exec",
    ...args,
    "--json",
    "--dangerously-bypass-approvals-and-sandbox",
    "--skip-git-repo-check",
    "--output-last-message",
    `${dir}/last-message.md`,
    ...(resumeId ? ["resume", resumeId] : []),
    "-",
  ],
  async read(sandbox, dir) {
    const [output, message, exit] = await Promise.all([
      readOutput(
        sandbox,
        `grep -E '"type":"(thread\\.started|turn\\.completed|turn\\.failed|error)"' ${quote(`${dir}/output.jsonl`)} 2>/dev/null | tail -n 50`,
      ),
      readOutput(sandbox, `cat ${quote(`${dir}/last-message.md`)} 2>/dev/null`),
      readExit(sandbox, dir),
    ]);
    const events = parseLines(output, codexEventSchema);
    const usage = events
      .filter((event) => event.type === "turn.completed")
      .map((event) => event.usage);
    const failure = findLast(
      events,
      (event) => event.type === "turn.failed" || event.type === "error",
    );
    const result = text(message);

    return {
      result: exit.exitCode === 0 ? result : null,
      error:
        exit.exitCode === 0 && result
          ? null
          : (failure?.error?.message ??
            failure?.message ??
            exit.failure ??
            "The agent stopped without a result."),
      resumeId:
        events.find((event) => event.type === "thread.started")?.thread_id ??
        null,
      costUsd: null,
      inputTokens: sum(...usage.map((item) => item?.input_tokens)),
      outputTokens: sum(...usage.map((item) => item?.output_tokens)),
    };
  },
};

export const AGENT_RUNNERS: Record<AgentId, AgentRunner> = {
  "claude-code": claudeCode,
  codex,
};
