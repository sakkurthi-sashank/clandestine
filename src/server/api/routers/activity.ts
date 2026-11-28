import { TRPCError } from "@trpc/server";
import { z } from "zod";

import type { Prisma } from "@/generated/prisma/client";
import { activityDetailsSchema } from "@/lib/activity";
import { connectorIdSchema } from "@/lib/connectors";
import { createTRPCRouter, privateProcedure } from "@/server/api/trpc";
import { getWorkspaceRole } from "@/server/connectors";

const PAGE_SIZE = 30;
const FOLLOW_UP_LIMIT = 50;

const entrySelect = {
  id: true,
  type: true,
  status: true,
  connector: true,
  event: true,
  title: true,
  context: true,
  summary: true,
  body: true,
  actorName: true,
  actorImage: true,
  url: true,
  details: true,
  createdAt: true,
  finishedAt: true,
} satisfies Prisma.ActivitySelect;

type EntryRow = Prisma.ActivityGetPayload<{ select: typeof entrySelect }>;

function toEntry({
  connector,
  actorName,
  actorImage,
  details,
  ...entry
}: EntryRow) {
  return {
    ...entry,
    connector: connectorIdSchema.safeParse(connector).data ?? null,
    actor: actorName ? { name: actorName, image: actorImage } : null,
    details: activityDetailsSchema.safeParse(details).data ?? [],
  };
}

export const activityRouter = createTRPCRouter({
  list: privateProcedure
    .input(
      z.object({
        connector: connectorIdSchema.nullish(),
        cursor: z.string().nullish(),
      }),
    )
    .query(async ({ ctx, input }) => {
      const workspaceId = ctx.session.session.activeOrganizationId;
      if (!workspaceId) return { items: [], nextCursor: null };

      const role = await getWorkspaceRole(workspaceId, ctx.session.user.id);
      if (!role) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You're no longer a member of this workspace.",
        });
      }

      const threads = await ctx.db.activity.findMany({
        where: {
          workspaceId,
          parentId: null,
          connector: input.connector ?? undefined,
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        cursor: input.cursor ? { id: input.cursor } : undefined,
        take: PAGE_SIZE + 1,
        select: {
          ...entrySelect,
          followUps: {
            select: entrySelect,
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            take: FOLLOW_UP_LIMIT,
          },
          _count: { select: { followUps: true } },
        },
      });
      const next = threads.length > PAGE_SIZE ? threads.pop() : undefined;

      return {
        items: threads.map(({ followUps, _count, ...thread }) => ({
          ...toEntry(thread),
          followUps: followUps.map(toEntry),
          followUpCount: _count.followUps,
        })),
        nextCursor: next?.id ?? null,
      };
    }),
});
