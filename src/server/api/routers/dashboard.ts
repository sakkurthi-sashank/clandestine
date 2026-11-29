import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { env } from "@/env";
import { CONNECTOR_IDS, connectorIdSchema } from "@/lib/connectors";
import { createTRPCRouter, privateProcedure } from "@/server/api/trpc";
import { listTriggers } from "@/server/triggers";
import { getWorkspaceRole } from "@/server/workspace";

import { sessionSelect, toSession } from "./sessions";

export const DASHBOARD_RANGES = { "7d": 7, "30d": 30, "90d": 90 } as const;

const rangeSchema = z.enum(["7d", "30d", "90d"]);

const LIST_LIMIT = 6;
const BREAKDOWN_LIMIT = 6;

type Totals = {
  sessions: number;
  succeeded: number;
  failed: number;
  cancelled: number;
  spend: number;
  inputTokens: number;
  outputTokens: number;
  medianSeconds: number | null;
};

const EMPTY_TOTALS: Totals = {
  sessions: 0,
  succeeded: 0,
  failed: 0,
  cancelled: 0,
  spend: 0,
  inputTokens: 0,
  outputTokens: 0,
  medianSeconds: null,
};

function toTimeZone(value: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return value;
  } catch {
    return "UTC";
  }
}

function addDays(day: string, offset: number) {
  const [year = 0, month = 1, date = 1] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, date + offset))
    .toISOString()
    .slice(0, 10);
}

export const dashboardRouter = createTRPCRouter({
  overview: privateProcedure
    .input(z.object({ range: rangeSchema, timeZone: z.string().max(64) }))
    .query(async ({ ctx, input }) => {
      const workspaceId = ctx.session.session.activeOrganizationId;
      if (!workspaceId) return null;

      const role = await getWorkspaceRole(workspaceId, ctx.session.user.id);
      if (!role) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You're no longer a member of this workspace.",
        });
      }

      const days = DASHBOARD_RANGES[input.range];
      const tz = toTimeZone(input.timeZone);

      const [bounds] = await ctx.db.$queryRaw<
        {
          start: Date;
          previousStart: Date;
          previousEnd: Date;
          firstDay: string;
        }[]
      >`
        SELECT
          ((date_trunc('day', now() AT TIME ZONE ${tz}) - make_interval(days => ${days - 1}::int)) AT TIME ZONE ${tz}) AT TIME ZONE 'UTC' AS "start",
          ((date_trunc('day', now() AT TIME ZONE ${tz}) - make_interval(days => ${days * 2 - 1}::int)) AT TIME ZONE ${tz}) AT TIME ZONE 'UTC' AS "previousStart",
          (now() - make_interval(days => ${days}::int)) AT TIME ZONE 'UTC' AS "previousEnd",
          to_char(date_trunc('day', now() AT TIME ZONE ${tz}) - make_interval(days => ${days - 1}::int), 'YYYY-MM-DD') AS "firstDay"`;
      if (!bounds) throw new Error("Couldn't work out the date range");
      const { start, previousStart, previousEnd, firstDay } = bounds;

      const [
        daily,
        totals,
        byTrigger,
        bySource,
        active,
        recent,
        failures,
        connections,
        providerCount,
        sessionCount,
        memoryCounts,
        triggers,
      ] = await Promise.all([
        ctx.db.$queryRaw<
          { day: string; status: string; count: number; spend: number }[]
        >`
          SELECT to_char(date_trunc('day', ("created_at" AT TIME ZONE 'UTC') AT TIME ZONE ${tz}), 'YYYY-MM-DD') AS "day",
                 "status"::text AS "status",
                 count(*)::int AS "count",
                 coalesce(sum("cost_usd"), 0)::float8 AS "spend"
          FROM "agent_session"
          WHERE "workspace_id" = ${workspaceId} AND "created_at" >= ${start}
          GROUP BY 1, 2`,
        ctx.db.$queryRaw<(Totals & { current: boolean })[]>`
          SELECT ("created_at" >= ${start}) AS "current",
                 count(*)::int AS "sessions",
                 count(*) FILTER (WHERE "status" = 'SUCCEEDED')::int AS "succeeded",
                 count(*) FILTER (WHERE "status" = 'FAILED')::int AS "failed",
                 count(*) FILTER (WHERE "status" = 'CANCELLED')::int AS "cancelled",
                 coalesce(sum("cost_usd"), 0)::float8 AS "spend",
                 coalesce(sum("input_tokens"), 0)::float8 AS "inputTokens",
                 coalesce(sum("output_tokens"), 0)::float8 AS "outputTokens",
                 (percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM "finished_at" - coalesce("started_at", "created_at")))
                   FILTER (WHERE "status" = 'SUCCEEDED' AND "finished_at" IS NOT NULL))::float8 AS "medianSeconds"
          FROM "agent_session"
          WHERE "workspace_id" = ${workspaceId} AND "created_at" >= ${previousStart}
            AND ("created_at" >= ${start} OR "created_at" < ${previousEnd})
          GROUP BY 1`,
        ctx.db.$queryRaw<
          {
            key: string;
            name: string;
            sessions: number;
            succeeded: number;
            failed: number;
            spend: number;
            lastRunAt: Date;
          }[]
        >`
          SELECT "trigger_key" AS "key",
                 max("trigger"->>'name') AS "name",
                 count(*)::int AS "sessions",
                 count(*) FILTER (WHERE "status" = 'SUCCEEDED')::int AS "succeeded",
                 count(*) FILTER (WHERE "status" = 'FAILED')::int AS "failed",
                 coalesce(sum("cost_usd"), 0)::float8 AS "spend",
                 max("created_at") AS "lastRunAt"
          FROM "agent_session"
          WHERE "workspace_id" = ${workspaceId} AND "created_at" >= ${start}
          GROUP BY 1
          ORDER BY 3 DESC, 2 ASC`,
        ctx.db.agentSession.groupBy({
          by: ["connector"],
          where: { workspaceId, createdAt: { gte: start } },
          _count: { _all: true },
        }),
        ctx.db.agentSession.findMany({
          where: { workspaceId, status: { in: ["QUEUED", "RUNNING"] } },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: LIST_LIMIT,
          select: sessionSelect,
        }),
        ctx.db.agentSession.findMany({
          where: { workspaceId, status: { notIn: ["QUEUED", "RUNNING"] } },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: LIST_LIMIT,
          select: sessionSelect,
        }),
        ctx.db.agentSession.findMany({
          where: { workspaceId, status: "FAILED", createdAt: { gte: start } },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: 3,
          select: sessionSelect,
        }),
        ctx.db.connection.findMany({
          where: { workspaceId },
          select: {
            connector: true,
            status: true,
            externalAccountName: true,
            webhookEventAt: true,
          },
        }),
        ctx.db.provider.count({ where: { workspaceId } }),
        ctx.db.agentSession.count({ where: { workspaceId } }),
        ctx.db.memory.groupBy({
          by: ["status"],
          where: { workspaceId },
          _count: { _all: true },
        }),
        listTriggers(workspaceId),
      ]);

      const counts = new Map(
        daily.map((row) => [`${row.day}:${row.status}`, row]),
      );
      const series = Array.from({ length: days }, (_, index) => {
        const day = addDays(firstDay, index);
        const count = (status: string) =>
          counts.get(`${day}:${status}`)?.count ?? 0;
        return {
          day,
          succeeded: count("SUCCEEDED"),
          failed: count("FAILED"),
          cancelled: count("CANCELLED"),
          active: count("QUEUED") + count("RUNNING"),
          spend: daily
            .filter((row) => row.day === day)
            .reduce((total, row) => total + row.spend, 0),
        };
      });

      const connected = connections.flatMap(({ connector, status }) => {
        const id = connectorIdSchema.safeParse(connector).data;
        return id && status === "ACTIVE" ? [id] : [];
      });
      const expired = connections.flatMap(({ connector, status }) => {
        const id = connectorIdSchema.safeParse(connector).data;
        return id && status === "EXPIRED" ? [id] : [];
      });

      return {
        workspaceId,
        role,
        range: { days, start },
        current: totals.find((row) => row.current) ?? EMPTY_TOTALS,
        previous: totals.find((row) => !row.current) ?? EMPTY_TOTALS,
        series,
        byTrigger: byTrigger.slice(0, BREAKDOWN_LIMIT),
        otherTriggers: byTrigger
          .slice(BREAKDOWN_LIMIT)
          .reduce((total, row) => total + row.sessions, 0),
        connectors: CONNECTOR_IDS.map((connector) => {
          const connection = connections.find(
            (row) => row.connector === connector,
          );
          return {
            connector,
            status: connection?.status ?? null,
            account: connection?.externalAccountName ?? null,
            lastEventAt: connection?.webhookEventAt ?? null,
            sessions:
              bySource.find((row) => row.connector === connector)?._count
                ._all ?? 0,
          };
        }),
        active: active.map(toSession),
        recent: recent.map(toSession),
        failures: failures.map(toSession),
        setup: {
          connected,
          expired,
          hasProvider: providerCount > 0,
          sandboxesReady: Boolean(env.E2B_API_KEY),
          activeTriggers: triggers.filter(
            (trigger) =>
              trigger.enabled && connected.includes(trigger.connector),
          ).length,
          hasSession: sessionCount > 0,
        },
        memory: {
          active:
            memoryCounts.find((row) => row.status === "ACTIVE")?._count._all ??
            0,
          suggested:
            memoryCounts.find((row) => row.status === "SUGGESTED")?._count
              ._all ?? 0,
        },
      };
    }),
});
