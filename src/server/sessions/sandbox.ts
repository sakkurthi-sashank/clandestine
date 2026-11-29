import {
  CommandExitError,
  NotFoundError,
  Sandbox,
  SandboxNotRunningError,
} from "e2b";

import { env } from "@/env";

export const HOME = "/home/user";

const STATE_DIR = `${HOME}/.clandestine`;

export const MEMORY_FILE = `${STATE_DIR}/memories.jsonl`;
const GRACE_MINUTES = 10;
const SETUP_TIMEOUT_MS = 5 * 60 * 1000;

export class SandboxUnavailableError extends Error {}

export function assertSandboxes() {
  apiKey();
}

function apiKey() {
  if (!env.E2B_API_KEY) {
    throw new SandboxUnavailableError(
      "Sandboxes aren't set up yet. Add an E2B API key to Clandestine to start sessions.",
    );
  }
  return env.E2B_API_KEY;
}

export function quote(value: string) {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

function timeoutMs(maxMinutes: number) {
  return (maxMinutes + GRACE_MINUTES) * 60 * 1000;
}

export function workdirFor(repository: string | null) {
  return repository
    ? `${HOME}/${repository.split("/")[1] ?? "repo"}`
    : `${HOME}/workspace`;
}

export function turnDir(turn: number) {
  return `${STATE_DIR}/turn-${turn}`;
}

export function createSandbox(
  metadata: Record<string, string>,
  maxMinutes: number,
) {
  return Sandbox.create(env.E2B_TEMPLATE, {
    apiKey: apiKey(),
    timeoutMs: timeoutMs(maxMinutes),
    metadata,
  });
}

export async function connectSandbox(sandboxId: string, maxMinutes: number) {
  try {
    return await Sandbox.connect(sandboxId, {
      apiKey: apiKey(),
      timeoutMs: timeoutMs(maxMinutes),
    });
  } catch (error) {
    if (
      error instanceof NotFoundError ||
      error instanceof SandboxNotRunningError
    ) {
      return null;
    }
    throw error;
  }
}

export async function killSandbox(sandboxId: string) {
  if (!env.E2B_API_KEY) return;
  await Sandbox.kill(sandboxId, { apiKey: env.E2B_API_KEY });
}

export async function setUpSandbox(
  sandbox: Sandbox,
  {
    repository,
    gitName,
    githubToken,
  }: { repository: string | null; gitName: string; githubToken: string | null },
) {
  const workdir = workdirFor(repository);
  const script = [
    "set -e",
    `mkdir -p ${quote(STATE_DIR)}`,
    `git config --global credential.https://github.com.helper '!gh auth git-credential'`,
    `BOT_ID=$(gh api ${quote(`users/${gitName}`)} --jq .id 2>/dev/null || true)`,
    `git config --global user.name ${quote(gitName)}`,
    `git config --global user.email "\${BOT_ID:+$BOT_ID+}"${quote(`${gitName}@users.noreply.github.com`)}`,
    repository
      ? `gh repo clone ${quote(repository)} ${quote(workdir)} -- --filter=blob:none`
      : `mkdir -p ${quote(workdir)}`,
  ].join("\n");

  await sandbox.commands.run(script, {
    envs: githubToken ? { GH_TOKEN: githubToken } : {},
    timeoutMs: SETUP_TIMEOUT_MS,
  });
}

export function turnScript({
  workdir,
  dir,
  command,
  maxMinutes,
}: {
  workdir: string;
  dir: string;
  command: string[];
  maxMinutes: number;
}) {
  return [
    `cd ${quote(workdir)}`,
    `timeout ${maxMinutes}m ${command.map(quote).join(" ")} < ${quote(`${dir}/prompt.md`)} > ${quote(`${dir}/output.jsonl`)} 2> ${quote(`${dir}/stderr.log`)}`,
    `echo $? > ${quote(`${dir}/exit-code`)}`,
    `if [ -n "$CALLBACK_URL" ]; then curl -fsS -m 10 -X POST -H "authorization: Bearer $CALLBACK_TOKEN" "$CALLBACK_URL" > /dev/null 2>&1 || true; fi`,
    "exit 0",
  ].join("\n");
}

export async function readOutput(
  sandbox: Sandbox,
  command: string,
): Promise<string> {
  try {
    const { stdout } = await sandbox.commands.run(command, {
      timeoutMs: 30_000,
    });
    return stdout;
  } catch (error) {
    if (error instanceof CommandExitError) return error.stdout;
    throw error;
  }
}
