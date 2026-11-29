import { TRPCError } from "@trpc/server";
import { after } from "next/server";
import { z } from "zod";

import type { Prisma } from "@/generated/prisma/client";
import { connectorIdSchema } from "@/lib/connectors";
import { AGENT_IDS } from "@/lib/providers";
import { createTRPCRouter, privateProcedure } from "@/server/api/trpc";
import { getWorkspaceRole } from "@/server/connectors";
import { cancelSession, reconcileSessions } from "@/server/sessions";

const PAGE_SIZE = 30;

const snapshotSchema = z.object({
  name: z.string(),
  repository: z.string().nullable(),
});

export const sessionSelect = {
  id: true,
  status: true,
  connector: true,
  event: true,
  title: true,
  context: true,
  url: true,
  trigger: true,
  triggerKey: true,
  actorName: true,
  actorImage: true,
  agent: true,
  turns: true,
  costUsd: true,
  inputTokens: true,
  outputTokens: true,
  error: true,
  createdAt: true,
  startedAt: true,
  finishedAt: true,
} satisfies Prisma.AgentSessionSelect;

type SessionRow = Prisma.AgentSessionGetPayload<{
  select: typeof sessionSelect;
}>;

export function toSession({
  connector,
  trigger,
  actorName,
  actorImage,
  agent,
  costUsd,
  ...session
}: SessionRow) {
  const snapshot = snapshotSchema.safeParse(trigger).data;
  return {
    ...session,
    connector: connectorIdSchema.safeParse(connector).data ?? null,
    triggerName: snapshot?.name ?? "Deleted trigger",
    repository: snapshot?.repository ?? null,
    actor: actorName ? { name: actorName, image: actorImage } : null,
    agent: z.enum(AGENT_IDS).safeParse(agent).data ?? "claude-code",
    costUsd: costUsd === null ? null : costUsd.toNumber(),
  };
}

async function assertMember(workspaceId: string, userId: string) {
  const role = await getWorkspaceRole(workspaceId, userId);
  if (!role) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "You're no longer a member of this workspace.",
    });
  }
}

export const sessionsRouter = createTRPCRouter({
  list: privateProcedure
    .input(z.object({ cursor: z.string().nullish() }))
    .query(async ({ ctx, input }) => {
      const workspaceId = ctx.session.session.activeOrganizationId;
      if (!workspaceId)
        return { workspaceId: null, items: [], nextCursor: null };
      await assertMember(workspaceId, ctx.session.user.id);

      after(() =>
        reconcileSessions().catch((error: unknown) =>
          console.error("Couldn't reconcile sessions", error),
        ),
      );

      const sessions = await ctx.db.agentSession.findMany({
        where: { workspaceId },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        cursor: input.cursor ? { id: input.cursor } : undefined,
        take: PAGE_SIZE + 1,
        select: sessionSelect,
      });
      const next = sessions.length > PAGE_SIZE ? sessions.pop() : undefined;

      return {
        workspaceId,
        items: sessions.map(toSession),
        nextCursor: next?.id ?? null,
      };
    }),

  get: privateProcedure
    .input(z.object({ workspaceId: z.string().min(1), id: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      await assertMember(input.workspaceId, ctx.session.user.id);

      const session = await ctx.db.agentSession.findFirst({
        where: { id: input.id, workspaceId: input.workspaceId },
        select: { ...sessionSelect, result: true, prompt: true },
      });
      if (!session) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "This session doesn't exist anymore.",
        });
      }

      const { result, prompt, ...rest } = session;
      return { ...toSession(rest), result, prompt };
    }),

  cancel: privateProcedure
    .input(z.object({ workspaceId: z.string().min(1), id: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      await assertMember(input.workspaceId, ctx.session.user.id);

      const session = await ctx.db.agentSession.findFirst({
        where: { id: input.id, workspaceId: input.workspaceId },
        select: { id: true },
      });
      const cancelled =
        session &&
        (await cancelSession(
          session.id,
          `Stopped by ${ctx.session.user.name} in Clandestine.`,
        ));
      if (!cancelled) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "This session already finished.",
        });
      }
    }),
});
