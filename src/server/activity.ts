import type {
  ActivityStatus,
  ActivityType,
  Prisma,
} from "@/generated/prisma/client";
import type { ActivityDetail } from "@/lib/activity";
import type { ConnectorId } from "@/lib/connectors";
import { redactSecrets } from "@/lib/secrets";
import { db } from "@/server/db";

const EXCERPT_LENGTH = 500;

export type ActivityOutcome = Exclude<ActivityStatus, "RUNNING">;

export type ActivityInput = {
  workspaceId: string;
  type: ActivityType;
  parentId?: string;
  status?: ActivityStatus;
  connector?: ConnectorId;
  event?: string;
  title: string;
  context?: string;
  summary: string;
  body?: string | null;
  actor?: { name: string; image: string | null };
  url?: string;
  details?: ActivityDetail[];
};

function toExcerpt(text: string | null | undefined) {
  const excerpt = text
    ?.replace(/<!--[\s\S]*?-->/g, "")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return excerpt ? redactSecrets(excerpt).slice(0, EXCERPT_LENGTH) : null;
}

async function findThreads(
  activities: ActivityInput[],
  client: Prisma.TransactionClient,
) {
  const parentIds = [
    ...new Set(activities.flatMap(({ parentId }) => parentId ?? [])),
  ];
  if (!parentIds.length) return new Map<string, string>();

  const parents = await client.activity.findMany({
    where: { id: { in: parentIds } },
    select: { id: true, workspaceId: true, parentId: true },
  });

  return new Map(
    parents.map(({ id, workspaceId, parentId }) => [
      `${workspaceId}:${id}`,
      parentId ?? id,
    ]),
  );
}

export async function recordActivity(
  activities: ActivityInput[],
  client: Prisma.TransactionClient = db,
) {
  if (!activities.length) return [];

  const threads = await findThreads(activities, client);
  const now = new Date();

  return client.activity.createManyAndReturn({
    data: activities.map(
      ({ parentId, status, body, actor, details, ...activity }) => {
        const threadId = parentId
          ? threads.get(`${activity.workspaceId}:${parentId}`)
          : undefined;
        if (parentId && !threadId) {
          throw new Error(
            `Activity ${parentId} doesn't exist in workspace ${activity.workspaceId}`,
          );
        }

        return {
          ...activity,
          parentId: threadId ?? null,
          status,
          body: toExcerpt(body),
          actorName: actor?.name,
          actorImage: actor?.image,
          details,
          finishedAt: status && status !== "RUNNING" ? now : null,
        };
      },
    ),
    select: { id: true, workspaceId: true },
  });
}

export async function finishActivity(
  id: string,
  {
    status,
    body,
    details,
  }: {
    status: ActivityOutcome;
    body?: string | null;
    details?: ActivityDetail[];
  },
) {
  const { count } = await db.activity.updateMany({
    where: { id, status: "RUNNING" },
    data: {
      status,
      finishedAt: new Date(),
      ...(body !== undefined && { body: toExcerpt(body) }),
      ...(details && { details }),
    },
  });
  return count > 0;
}
