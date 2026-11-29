import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { env } from "@/env";
import type { Prisma } from "@/generated/prisma/client";
import { connectorIdSchema } from "@/lib/connectors";
import {
  type MemorySource,
  memoryInputSchema,
  memorySourceSchema,
  sameMemory,
} from "@/lib/memory";
import { createTRPCRouter, privateProcedure } from "@/server/api/trpc";
import { db } from "@/server/db";
import { duplicateScope } from "@/server/memory";
import { getWorkspaceRole } from "@/server/workspace";

const workspaceId = z.string().min(1);
const memoryInput = z.object({ workspaceId, id: z.string().min(1) });

const memorySelect = {
  id: true,
  content: true,
  repository: true,
  status: true,
  source: true,
  sourceUrl: true,
  connector: true,
  authorName: true,
  sessionId: true,
  createdAt: true,
  updatedAt: true,
  createdBy: { select: { name: true, image: true } },
  session: { select: { title: true, context: true } },
} satisfies Prisma.MemorySelect;

type MemoryRow = Prisma.MemoryGetPayload<{ select: typeof memorySelect }>;

function toMemory({
  source,
  connector,
  createdBy,
  session,
  ...memory
}: MemoryRow) {
  return {
    ...memory,
    source: memorySourceSchema.catch("manual").parse(source),
    connector: connectorIdSchema.safeParse(connector).data ?? null,
    createdBy,
    session,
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

async function assertUnique(
  workspaceId: string,
  content: string,
  repository: string | null,
  excludeId?: string,
) {
  const memories = await db.memory.findMany({
    where: {
      workspaceId,
      status: "ACTIVE",
      ...duplicateScope(repository),
      id: excludeId ? { not: excludeId } : undefined,
    },
    select: { content: true },
  });
  if (memories.some((memory) => sameMemory(memory.content, content))) {
    throw new TRPCError({
      code: "CONFLICT",
      message: "Clandestine already remembers that.",
    });
  }
}

function notFound(): never {
  throw new TRPCError({
    code: "NOT_FOUND",
    message: "This memory was already deleted.",
  });
}

export const memoryRouter = createTRPCRouter({
  list: privateProcedure.query(async ({ ctx }) => {
    const workspaceId = ctx.session.session.activeOrganizationId;
    if (!workspaceId) return null;
    await assertMember(workspaceId, ctx.session.user.id);

    const memories = await ctx.db.memory.findMany({
      where: { workspaceId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: memorySelect,
    });

    return {
      workspaceId,
      githubHandle: `@${env.GITHUB_APP_SLUG}`,
      memories: memories.map(toMemory),
    };
  }),

  create: privateProcedure
    .input(z.object({ workspaceId, values: memoryInputSchema }))
    .mutation(async ({ ctx, input }) => {
      await assertMember(input.workspaceId, ctx.session.user.id);
      await assertUnique(
        input.workspaceId,
        input.values.content,
        input.values.repository || null,
      );

      await ctx.db.memory.create({
        data: {
          workspaceId: input.workspaceId,
          content: input.values.content,
          repository: input.values.repository || null,
          source: "manual" satisfies MemorySource,
          authorName: ctx.session.user.name,
          createdById: ctx.session.user.id,
        },
      });
    }),

  update: privateProcedure
    .input(memoryInput.extend({ values: memoryInputSchema }))
    .mutation(async ({ ctx, input }) => {
      await assertMember(input.workspaceId, ctx.session.user.id);
      await assertUnique(
        input.workspaceId,
        input.values.content,
        input.values.repository || null,
        input.id,
      );

      const { count } = await ctx.db.memory.updateMany({
        where: { id: input.id, workspaceId: input.workspaceId },
        data: {
          content: input.values.content,
          repository: input.values.repository || null,
        },
      });
      if (!count) notFound();
    }),

  approve: privateProcedure
    .input(memoryInput)
    .mutation(async ({ ctx, input }) => {
      await assertMember(input.workspaceId, ctx.session.user.id);

      const where = {
        id: input.id,
        workspaceId: input.workspaceId,
        status: "SUGGESTED" as const,
      };
      const memory = await ctx.db.memory.findFirst({
        where,
        select: { content: true, repository: true },
      });
      if (!memory) notFound();
      await assertUnique(
        input.workspaceId,
        memory.content,
        memory.repository,
        input.id,
      );

      const { count } = await ctx.db.memory.updateMany({
        where,
        data: { status: "ACTIVE", createdById: ctx.session.user.id },
      });
      if (!count) notFound();
    }),

  delete: privateProcedure
    .input(memoryInput)
    .mutation(async ({ ctx, input }) => {
      await assertMember(input.workspaceId, ctx.session.user.id);

      const { count } = await ctx.db.memory.deleteMany({
        where: { id: input.id, workspaceId: input.workspaceId },
      });
      if (!count) notFound();
    }),
});
