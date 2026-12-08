import { createHmac, timingSafeEqual } from "node:crypto";

import type { Sandbox } from "e2b";
import { z } from "zod";

import { env } from "@/env";
import type { Prisma } from "@/generated/prisma/client";
import type { ActivityDetail } from "@/lib/activity";
import { CONNECTORS, connectorIdSchema } from "@/lib/connectors";
import { AGENT_IDS, AGENTS } from "@/lib/providers";
import { redactSecrets } from "@/lib/secrets";
import { TRIGGER_ACCESS_IDS, getEvent } from "@/lib/triggers";
import { finishActivity, recordActivity } from "@/server/activity";
import { getAccessToken, getOAuthConnector } from "@/server/connectors";
import {
  BOT_LOGIN,
  createSessionToken,
  listRepositories,
} from "@/server/connectors/github";
import type { IncomingTrigger } from "@/server/connectors/types";
import { db } from "@/server/db";
import { memoriesForSession, saveSuggestions } from "@/server/memory";
import { getProviderRuntime, renewProvider } from "@/server/providers";
import type { ResolvedTrigger } from "@/server/triggers";

import { AGENT_RUNNERS, type AgentResult } from "./agents";
import {
  buildEnvironmentPrompt,
  buildFollowUpPrompt,
  buildRecapPrompt,
  buildTaskPrompt,
  type FollowUp,
} from "./prompt";
import {
  MEMORY_FILE,
  SandboxUnavailableError,
  assertSandboxes,
  connectSandbox,
  createSandbox,
  killSandbox,
  quote,
  readOutput,
  setUpSandbox,
  turnDir,
  turnScript,
  workdirFor,
} from "./sandbox";

const RATE_LIMIT_PER_HOUR = 30;
const DEADLINE_GRACE_MINUTES = 15;
const IDLE_SANDBOX_MS = 3 * 24 * 60 * 60 * 1000;
const DELIVERY_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;
const RECONCILE_BATCH = 20;

const snapshotSchema = z.object({
  key: z.string(),
  name: z.string(),
  access: z.enum(TRIGGER_ACCESS_IDS),
  repository: z.string().nullable(),
  scope: z.string().nullable(),
  maxMinutes: z.number(),
  agent: z.enum(AGENT_IDS),
  providerId: z.string().nullable(),
});

type Snapshot = z.infer<typeof snapshotSchema>;

const pendingSchema = z.object({
  text: z.string(),
  actor: z.string().nullable(),
  activityId: z.string().nullable(),
});

class SessionError extends Error {}

const sessionSelect = {
  id: true,
  workspaceId: true,
  connector: true,
  event: true,
  title: true,
  context: true,
  url: true,
  trigger: true,
  replyTo: true,
  prompt: true,
  result: true,
  sandboxId: true,
  resumeId: true,
  turns: true,
  costUsd: true,
  inputTokens: true,
  outputTokens: true,
  activityId: true,
  startedAt: true,
  finishedAt: true,
} satisfies Prisma.AgentSessionSelect;

type SessionRow = Prisma.AgentSessionGetPayload<{
  select: typeof sessionSelect;
}>;

type Usage = {
  costUsd: number | null;
  inputTokens: number | null;
  outputTokens: number | null;
};

function minutesFromNow(minutes: number) {
  return new Date(Date.now() + minutes * 60 * 1000);
}

function callbackToken(sessionId: string, turn: number) {
  return createHmac("sha256", env.BETTER_AUTH_SECRET)
    .update(`session-callback:${sessionId}:${turn}`)
    .digest("hex");
}

export function verifyCallbackToken(
  sessionId: string,
  turn: number,
  token: string,
) {
  const expected = Buffer.from(callbackToken(sessionId, turn));
  const received = Buffer.from(token);
  return (
    received.length === expected.length && timingSafeEqual(received, expected)
  );
}

function callbackEnv(sessionId: string, turn: number): Record<string, string> {
  const base = new URL(env.NEXT_PUBLIC_BASE_URL);
  if (["localhost", "127.0.0.1"].includes(base.hostname)) return {};
  return {
    CALLBACK_URL: new URL(
      `/api/sessions/${sessionId}/callback`,
      base,
    ).toString(),
    CALLBACK_TOKEN: callbackToken(sessionId, turn),
  };
}

async function reply(
  session: Pick<SessionRow, "workspaceId" | "connector" | "replyTo">,
  body: string,
  error = false,
) {
  const connector = getOAuthConnector(session.connector);
  if (!connector) return false;

  const accessToken = await getAccessToken(session.workspaceId, connector.id);
  if (!accessToken) return false;

  const replyTo = z.record(z.string(), z.string()).parse(session.replyTo);
  await connector.postReply(accessToken, replyTo, {
    body: redactSecrets(body),
    error,
  });
  return true;
}

function toUsage({
  costUsd,
  inputTokens,
  outputTokens,
}: Pick<SessionRow, "costUsd" | "inputTokens" | "outputTokens">): Usage {
  return {
    costUsd: costUsd === null ? null : costUsd.toNumber(),
    inputTokens,
    outputTokens,
  };
}

function addUsage(total: number | null, value: number | null) {
  return value === null ? total : (total ?? 0) + value;
}

function sessionDetails(snapshot: Snapshot, session: Usage): ActivityDetail[] {
  const cost =
    session.costUsd === null ? null : `$${session.costUsd.toFixed(2)}`;
  const tokens =
    session.inputTokens !== null || session.outputTokens !== null
      ? `${(session.inputTokens ?? 0).toLocaleString("en-US")} in, ${(session.outputTokens ?? 0).toLocaleString("en-US")} out`
      : null;

  return [
    { label: "Agent", value: AGENTS[snapshot.agent].name },
    ...(snapshot.repository
      ? [{ label: "Repository", value: snapshot.repository }]
      : []),
    ...(cost ? [{ label: "Cost", value: cost }] : []),
    ...(tokens ? [{ label: "Tokens", value: tokens }] : []),
  ];
}

export async function startSession({
  workspaceId,
  trigger,
  incoming,
  parentId,
}: {
  workspaceId: string;
  trigger: ResolvedTrigger;
  incoming: IncomingTrigger;
  parentId: string;
}): Promise<{ sessionId: string } | { skipped: string }> {
  return db.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtext(${workspaceId}), hashtext(${trigger.key}))`;
      const { subject } = getEvent(incoming.event);
      const [running, recent] = await Promise.all([
        tx.agentSession.count({
          where: {
            workspaceId,
            triggerKey: trigger.key,
            subjectKey: incoming.subject.key,
            status: { in: ["QUEUED", "RUNNING"] },
          },
        }),
        tx.agentSession.count({
          where: {
            workspaceId,
            triggerKey: trigger.key,
            createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) },
          },
        }),
      ]);
      if (running) return { skipped: `Already working on this ${subject}` };
      if (recent >= RATE_LIMIT_PER_HOUR) {
        return {
          skipped: `Paused because this trigger started ${RATE_LIMIT_PER_HOUR} sessions in the last hour`,
        };
      }

      const snapshot: Snapshot = {
        key: trigger.key,
        name: trigger.name,
        access: trigger.access,
        repository: incoming.repository ?? trigger.repository,
        scope: incoming.repository ?? trigger.repository,
        maxMinutes: trigger.maxMinutes,
        agent: trigger.agent,
        providerId: trigger.providerId,
      };

      const [activity] = await recordActivity(
        [
          {
            workspaceId,
            type: "TRIGGER",
            parentId,
            status: "RUNNING",
            connector: getEvent(incoming.event).connector,
            event: incoming.event,
            title: trigger.name,
            summary: `started a session with ${AGENTS[trigger.agent].name}`,
            details: sessionDetails(snapshot, {
              costUsd: null,
              inputTokens: null,
              outputTokens: null,
            }),
          },
        ],
        tx,
      );

      const session = await tx.agentSession.create({
        data: {
          workspaceId,
          triggerId: trigger.id,
          triggerKey: trigger.key,
          trigger: snapshot,
          connector: getEvent(incoming.event).connector,
          event: incoming.event,
          subjectKey: incoming.subject.key,
          title: incoming.subject.title,
          context: incoming.subject.context,
          url: incoming.subject.url,
          replyTo: incoming.replyTo,
          actorName: incoming.actor?.name,
          actorImage: incoming.actor?.image,
          agent: trigger.agent,
          providerId: trigger.providerId,
          prompt: buildTaskPrompt({
            instructions: trigger.baseInstructions ?? trigger.instructions,
            extraInstructions: trigger.baseInstructions
              ? trigger.instructions || null
              : null,
            incoming,
          }),
          activityId: activity?.id,
          deadlineAt: minutesFromNow(
            trigger.maxMinutes + DEADLINE_GRACE_MINUTES,
          ),
        },
        select: { id: true },
      });

      return { sessionId: session.id };
    },
    { timeout: 30_000 },
  );
}

export async function findLatestSession(
  workspaceId: string,
  subjectKey: string,
) {
  return db.agentSession.findFirst({
    where: { workspaceId, subjectKey },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { id: true, triggerKey: true },
  });
}

export async function queueFollowUp(
  sessionId: string,
  incoming: IncomingTrigger,
  activityId: string,
) {
  const message = JSON.stringify({
    text: incoming.request ?? "",
    actor: incoming.actor?.name ?? null,
    activityId,
  });
  await db.$executeRaw`UPDATE "agent_session" SET "pending" = array_append("pending", ${message}) WHERE "id" = ${sessionId}`;
}

async function claimTurn(sessionId: string, maxMinutes: number) {
  const deadline = minutesFromNow(maxMinutes + DEADLINE_GRACE_MINUTES);
  const [claimed] = await db.$queryRaw<{ pending: string[]; turns: number }[]>`
    UPDATE "agent_session" AS s
    SET "status" = 'RUNNING'::session_status,
        "pending" = ARRAY[]::text[],
        "turns" = s."turns" + 1,
        "finished_at" = NULL,
        "error" = NULL,
        "deadline_at" = ${deadline}
    FROM (SELECT "id", "pending" FROM "agent_session" WHERE "id" = ${sessionId} FOR UPDATE) AS old
    WHERE s."id" = old."id" AND s."status" <> 'RUNNING'::session_status
      AND (s."status" = 'QUEUED'::session_status OR cardinality(old."pending") > 0)
    RETURNING old."pending" AS "pending", s."turns" AS "turns"`;
  return claimed ?? null;
}

function parseFollowUps(pending: string[]) {
  return pending.flatMap((value) => {
    try {
      const parsed = pendingSchema.safeParse(JSON.parse(value));
      return parsed.success ? [parsed.data] : [];
    } catch {
      return [];
    }
  });
}

async function prepareSandbox(session: SessionRow, snapshot: Snapshot) {
  assertSandboxes();
  const runtime = await getProviderRuntime(
    session.workspaceId,
    snapshot.agent,
    snapshot.providerId ?? undefined,
  );
  if (!runtime) {
    throw new SessionError(
      `There's no ${AGENTS[snapshot.agent].name} provider to run this with. Add one under Providers in Clandestine.`,
    );
  }

  const github = await db.connection.findUnique({
    where: {
      workspaceId_connector: {
        workspaceId: session.workspaceId,
        connector: "github",
      },
    },
    select: { status: true, externalAccountId: true },
  });
  const githubToken =
    github?.status === "ACTIVE"
      ? await createSessionToken(
          github.externalAccountId,
          snapshot.access,
          snapshot.scope,
        )
      : null;

  const existing = session.sandboxId
    ? await connectSandbox(session.sandboxId, snapshot.maxMinutes)
    : null;
  const sandbox =
    existing ??
    (await createSandbox(
      { sessionId: session.id, workspaceId: session.workspaceId },
      snapshot.maxMinutes,
    ));

  if (!existing) {
    const { count } = await db.agentSession.updateMany({
      where: { id: session.id, status: "RUNNING", turns: session.turns },
      data: { sandboxId: sandbox.sandboxId, resumeId: null },
    });
    if (!count) {
      await killSandbox(sandbox.sandboxId);
      throw new SessionError("The session was stopped.");
    }
    await setUpSandbox(sandbox, {
      repository: snapshot.repository,
      gitName: BOT_LOGIN,
      githubToken,
    });
  }

  await Promise.all(
    (runtime.files ?? []).map((file) =>
      sandbox.files.write(file.path, file.content),
    ),
  );

  return { sandbox, fresh: !existing, runtime, githubToken };
}

async function turnPrompt({
  session,
  snapshot,
  fresh,
  followUps,
  githubToken,
}: {
  session: SessionRow;
  snapshot: Snapshot;
  fresh: boolean;
  followUps: FollowUp[];
  githubToken: string | null;
}) {
  if (!fresh && session.resumeId) return buildFollowUpPrompt(followUps);

  const [workspace, repositories, memories] = await Promise.all([
    db.organization.findUnique({
      where: { id: session.workspaceId },
      select: { name: true },
    }),
    githubToken && !snapshot.repository
      ? listRepositories(githubToken).catch(() => [])
      : [],
    memoriesForSession(session.workspaceId, snapshot.repository),
  ]);

  return [
    buildEnvironmentPrompt({
      workspace: workspace?.name ?? "your",
      connector: connectorIdSchema.parse(session.connector),
      access: snapshot.access,
      botLogin: githubToken ? BOT_LOGIN : null,
      repository: snapshot.repository,
      repositories,
      memories,
      memoryFile: MEMORY_FILE,
    }),
    session.prompt,
    session.result && followUps.length && buildRecapPrompt(session.result),
    followUps.length && buildFollowUpPrompt(followUps),
  ]
    .filter(Boolean)
    .join("\n\n");
}

export async function runTurn(sessionId: string) {
  const current = await db.agentSession.findUnique({
    where: { id: sessionId },
    select: { trigger: true },
  });
  const parsed = snapshotSchema.safeParse(current?.trigger);
  if (!parsed.success) return;
  const snapshot = parsed.data;

  const claimed = await claimTurn(sessionId, snapshot.maxMinutes);
  if (!claimed) return;

  let wait: Promise<unknown>;
  try {
    const session = await db.agentSession.findUniqueOrThrow({
      where: { id: sessionId },
      select: sessionSelect,
    });
    const followUps = parseFollowUps(claimed.pending);

    if (claimed.turns > 1) {
      const [activity] = await recordActivity([
        {
          workspaceId: session.workspaceId,
          type: "TRIGGER",
          parentId:
            followUps.at(-1)?.activityId ?? session.activityId ?? undefined,
          status: "RUNNING",
          connector: connectorIdSchema.parse(session.connector),
          event: session.event,
          title: snapshot.name,
          summary: `continued the session with ${AGENTS[snapshot.agent].name}`,
          details: sessionDetails(snapshot, toUsage(session)),
        },
      ]);
      session.activityId = activity?.id ?? session.activityId;
      await db.agentSession.update({
        where: { id: sessionId },
        data: { activityId: session.activityId },
      });
    }

    const { sandbox, fresh, runtime, githubToken } = await prepareSandbox(
      session,
      snapshot,
    );
    const dir = turnDir(claimed.turns);
    const runner = AGENT_RUNNERS[snapshot.agent];
    const prompt = await turnPrompt({
      session,
      snapshot,
      fresh,
      followUps,
      githubToken,
    });

    await sandbox.files.write(`${dir}/prompt.md`, prompt);
    await sandbox.files.write(
      `${dir}/run.sh`,
      turnScript({
        workdir: workdirFor(snapshot.repository),
        dir,
        command: runner.command({
          dir,
          resumeId: fresh ? null : session.resumeId,
          args: runtime.args ?? [],
        }),
        maxMinutes: snapshot.maxMinutes,
      }),
    );

    const active = await db.agentSession.count({
      where: { id: sessionId, status: "RUNNING", turns: claimed.turns },
    });
    if (!active) {
      await killSandbox(sandbox.sandboxId);
      return;
    }

    const handle = await sandbox.commands.run(`bash ${dir}/run.sh`, {
      background: true,
      timeoutMs: 0,
      envs: {
        ...runtime.env,
        ...(githubToken && { GH_TOKEN: githubToken }),
        ...callbackEnv(sessionId, claimed.turns),
        IS_SANDBOX: "1",
        CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1",
      },
    });

    await db.agentSession.updateMany({
      where: { id: sessionId, status: "RUNNING", turns: claimed.turns },
      data: { startedAt: session.startedAt ?? new Date() },
    });
    wait = handle.wait();
  } catch (error) {
    await failTurn(sessionId, error, claimed.turns);
    return;
  }

  await wait.catch(() => undefined);
  await finishTurn(sessionId, claimed.turns);
}

async function failTurn(sessionId: string, error: unknown, turn?: number) {
  const expected =
    error instanceof SessionError || error instanceof SandboxUnavailableError;
  if (!expected) console.error(`Couldn't start session ${sessionId}`, error);

  const detail = expected
    ? error.message
    : `Couldn't start the sandbox: ${error instanceof Error ? error.message : String(error)}`;

  const [session] = await db.agentSession.updateManyAndReturn({
    where: {
      id: sessionId,
      status: turn === undefined ? "QUEUED" : "RUNNING",
      turns: turn,
    },
    data: {
      status: "FAILED",
      error: detail,
      finishedAt: new Date(),
      deadlineAt: null,
    },
    select: sessionSelect,
  });
  if (!session) return;

  if (session.sandboxId) {
    await killSandbox(session.sandboxId).catch(() => undefined);
    await db.agentSession.updateMany({
      where: { id: sessionId, sandboxId: session.sandboxId },
      data: { sandboxId: null },
    });
  }

  if (session.activityId) {
    await finishActivity(session.activityId, {
      status: "FAILED",
      body: detail,
    });
  }

  await reply(
    session,
    expected
      ? detail
      : "I couldn't start working on this. The details are in Clandestine.",
    true,
  ).catch((replyError: unknown) =>
    console.error(`Couldn't reply for session ${sessionId}`, replyError),
  );
}

async function hasExited(sandbox: Sandbox, turn: number) {
  const exitCode = await readOutput(
    sandbox,
    `cat ${quote(`${turnDir(turn)}/exit-code`)} 2>/dev/null`,
  );
  return exitCode.trim() !== "";
}

async function readTurn(
  session: SessionRow,
  snapshot: Snapshot,
): Promise<AgentResult & { stillRunning: boolean }> {
  const empty = {
    result: null,
    resumeId: null,
    costUsd: null,
    inputTokens: null,
    outputTokens: null,
  };
  const sandbox = session.sandboxId
    ? await connectSandbox(session.sandboxId, snapshot.maxMinutes)
    : null;
  if (!sandbox) {
    return {
      ...empty,
      error: "The sandbox stopped before the agent finished.",
      stillRunning: false,
    };
  }

  const dir = turnDir(session.turns);
  if (!(await hasExited(sandbox, session.turns))) {
    return { ...empty, error: null, stillRunning: true };
  }

  const result = await AGENT_RUNNERS[snapshot.agent].read(sandbox, dir);
  await renewProvider(
    session.workspaceId,
    snapshot.agent,
    snapshot.providerId ?? undefined,
    (path) => readOutput(sandbox, `cat ${quote(path)} 2>/dev/null`),
  ).catch((error: unknown) =>
    console.error(
      `Couldn't save refreshed credentials for ${session.id}`,
      error,
    ),
  );
  const suggestions = await readOutput(
    sandbox,
    `cat ${quote(MEMORY_FILE)} 2>/dev/null; : > ${quote(MEMORY_FILE)}`,
  );
  await saveSuggestions(session, suggestions).catch((error: unknown) =>
    console.error(`Couldn't save memory suggestions for ${session.id}`, error),
  );
  return {
    ...result,
    stillRunning: false,
  };
}

export async function finishTurn(sessionId: string, turn?: number) {
  const { count } = await db.agentSession.updateMany({
    where: { id: sessionId, status: "RUNNING", finishedAt: null, turns: turn },
    data: { finishedAt: new Date() },
  });
  if (!count) return;

  const session = await db.agentSession.findUniqueOrThrow({
    where: { id: sessionId },
    select: sessionSelect,
  });
  const snapshot = snapshotSchema.parse(session.trigger);

  const outcome = await readTurn(session, snapshot).catch((error: unknown) => {
    console.error(`Couldn't read session ${sessionId}`, error);
    return null;
  });

  if (!outcome || outcome.stillRunning) {
    await db.agentSession.updateMany({
      where: { id: sessionId, status: "RUNNING", turns: session.turns },
      data: { finishedAt: null },
    });
    const sandbox =
      outcome && session.sandboxId
        ? await connectSandbox(session.sandboxId, snapshot.maxMinutes).catch(
            () => null,
          )
        : null;
    const exited = sandbox
      ? await hasExited(sandbox, session.turns).catch(() => false)
      : false;
    if (exited) await finishTurn(sessionId, session.turns);
    return;
  }

  let error =
    outcome.error ??
    (outcome.result ? null : "The agent stopped without a result.");
  let status: "FAILED" | "SUCCEEDED" = error ? "FAILED" : "SUCCEEDED";
  const previous = toUsage(session);
  const usage: Usage = {
    costUsd: addUsage(previous.costUsd, outcome.costUsd),
    inputTokens: addUsage(previous.inputTokens, outcome.inputTokens),
    outputTokens: addUsage(previous.outputTokens, outcome.outputTokens),
  };

  const [updated] = await db.agentSession.updateManyAndReturn({
    where: { id: sessionId, status: "RUNNING", turns: session.turns },
    data: {
      status,
      result: outcome.result ?? session.result,
      error,
      resumeId: outcome.resumeId ?? session.resumeId,
      ...usage,
      deadlineAt: null,
    },
    select: { pending: true },
  });
  if (!updated) return;

  try {
    const posted = await reply(
      session,
      outcome.result ?? `I couldn't finish this: ${error}`,
      Boolean(error),
    ).catch((replyError: unknown) => {
      console.error(`Couldn't reply for session ${sessionId}`, replyError);
      return false;
    });
    if (!posted && !error) {
      const connectorName =
        CONNECTORS[connectorIdSchema.parse(session.connector)].name;
      error = `Finished, but couldn't post the reply to ${connectorName}.`;
      status = "FAILED";
      await db.agentSession.updateMany({
        where: { id: sessionId, status: "SUCCEEDED", turns: session.turns },
        data: { status, error },
      });
    }

    if (session.activityId) {
      await finishActivity(session.activityId, {
        status,
        body: error ?? outcome.result,
        details: sessionDetails(snapshot, usage),
      });
    }
  } finally {
    if (updated.pending.length) await runTurn(sessionId);
  }
  if (updated.pending.length) return;

  const { sandboxId } = session;
  if (sandboxId) {
    await db
      .$transaction(
        async (tx) => {
          await tx.$queryRaw`SELECT "id" FROM "agent_session" WHERE "id" = ${sessionId} FOR UPDATE`;
          const idle = await tx.agentSession.count({
            where: {
              id: sessionId,
              turns: session.turns,
              status: { in: ["SUCCEEDED", "FAILED"] },
              pending: { isEmpty: true },
            },
          });
          if (!idle) return;
          const sandbox = await connectSandbox(sandboxId, 1);
          await sandbox?.pause();
        },
        { timeout: 60_000 },
      )
      .catch((pauseError: unknown) => {
        console.error(`Couldn't pause session ${sessionId}`, pauseError);
      });
  }
}

export async function cancelSession(
  sessionId: string,
  reason: string,
  { turn, error = false }: { turn?: number; error?: boolean } = {},
) {
  const { count } = await db.agentSession.updateMany({
    where: {
      id: sessionId,
      status: { in: ["QUEUED", "RUNNING"] },
      turns: turn,
    },
    data: {
      status: "CANCELLED",
      error: reason,
      finishedAt: new Date(),
      deadlineAt: null,
      pending: [],
    },
  });
  if (!count) return false;

  const session = await db.agentSession.findUniqueOrThrow({
    where: { id: sessionId },
    select: sessionSelect,
  });

  if (session.sandboxId) {
    await killSandbox(session.sandboxId).catch(() => undefined);
    await db.agentSession.updateMany({
      where: { id: sessionId, sandboxId: session.sandboxId },
      data: { sandboxId: null },
    });
  }
  if (session.activityId) {
    await finishActivity(session.activityId, {
      status: "FAILED",
      body: reason,
    });
  }
  await reply(session, reason, error).catch((replyError: unknown) =>
    console.error(`Couldn't reply for session ${sessionId}`, replyError),
  );
  return true;
}

export async function reconcileSessions() {
  const now = new Date();
  const [stale, idle] = await Promise.all([
    db.agentSession.findMany({
      where: {
        status: { in: ["QUEUED", "RUNNING"] },
        deadlineAt: { lt: now },
      },
      select: { id: true, status: true, turns: true, deadlineAt: true },
      take: RECONCILE_BATCH,
    }),
    db.agentSession.findMany({
      where: {
        sandboxId: { not: null },
        status: { notIn: ["QUEUED", "RUNNING"] },
        finishedAt: { lt: new Date(now.getTime() - IDLE_SANDBOX_MS) },
      },
      select: { id: true, sandboxId: true },
      take: RECONCILE_BATCH,
    }),
    db.webhookDelivery.deleteMany({
      where: {
        receivedAt: { lt: new Date(now.getTime() - DELIVERY_RETENTION_MS) },
      },
    }),
  ]);

  await Promise.all([
    ...stale.map(async ({ id, status, turns, deadlineAt }) => {
      if (status === "QUEUED") {
        await failTurn(id, new SessionError("The session never started."));
        return;
      }
      await db.agentSession.updateMany({
        where: {
          id,
          finishedAt: { lt: new Date(now.getTime() - 60_000) },
          status: "RUNNING",
          turns,
          deadlineAt,
        },
        data: { finishedAt: null },
      });
      await finishTurn(id, turns);
      const session = await db.agentSession.findUnique({
        where: { id },
        select: { status: true, turns: true, finishedAt: true },
      });
      if (
        session?.status === "RUNNING" &&
        session.turns === turns &&
        !session.finishedAt
      ) {
        await cancelSession(id, "The session ran out of time.", {
          turn: turns,
          error: true,
        });
      }
    }),
    ...idle.map(async ({ id, sandboxId }) => {
      await db.$transaction(
        async (tx) => {
          await tx.$queryRaw`SELECT "id" FROM "agent_session" WHERE "id" = ${id} FOR UPDATE`;
          const inactive = await tx.agentSession.count({
            where: {
              id,
              sandboxId,
              status: { notIn: ["QUEUED", "RUNNING"] },
              finishedAt: { lt: new Date(now.getTime() - IDLE_SANDBOX_MS) },
            },
          });
          if (!inactive) return;
          if (sandboxId) await killSandbox(sandboxId);
          await tx.agentSession.update({
            where: { id },
            data: { sandboxId: null },
          });
        },
        { timeout: 15_000 },
      );
    }),
  ]);
}
