import { z } from "zod";

import type { Prisma } from "@/generated/prisma/client";
import type { ConnectorId } from "@/lib/connectors";
import { AGENT_IDS, type AgentId } from "@/lib/providers";
import {
  BUILTIN_TRIGGER_KEYS,
  type BuiltinTriggerKey,
  DEFAULT_TIME_LIMIT,
  TRIGGER_ACCESS_IDS,
  TRIGGER_TIME_LIMITS,
  type TriggerAccess,
  type TriggerEventId,
  type TriggerFilter,
  builtinEvents,
  getBuiltin,
  getEvent,
  triggerEventIdSchema,
  triggerFiltersSchema,
} from "@/lib/triggers";
import type { IncomingTrigger, TriggerValues } from "@/server/connectors/types";
import { db } from "@/server/db";

export const triggerSelect = {
  id: true,
  builtinKey: true,
  name: true,
  event: true,
  filters: true,
  options: true,
  instructions: true,
  access: true,
  repository: true,
  maxMinutes: true,
  agent: true,
  providerId: true,
  enabled: true,
  createdAt: true,
} satisfies Prisma.TriggerSelect;

type TriggerRow = Prisma.TriggerGetPayload<{ select: typeof triggerSelect }>;

export type ResolvedTrigger = {
  key: string;
  id: string | null;
  builtinKey: BuiltinTriggerKey | null;
  name: string;
  connector: ConnectorId;
  events: TriggerEventId[];
  filters: TriggerFilter[];
  options: Record<string, boolean>;
  instructions: string;
  baseInstructions: string | null;
  access: TriggerAccess;
  repository: string | null;
  maxMinutes: number;
  agent: AgentId;
  providerId: string | null;
  enabled: boolean;
  customized: boolean;
  createdAt: Date | null;
};

const optionsSchema = z.record(z.string(), z.boolean());
const accessSchema = z.enum(TRIGGER_ACCESS_IDS);
const agentSchema = z.enum(AGENT_IDS);
const timeLimitSchema = z.union(
  TRIGGER_TIME_LIMITS.map((value) => z.literal(value)),
);

function parseFilters(value: unknown) {
  return triggerFiltersSchema.safeParse(value).data ?? [];
}

function resolveBuiltin(
  key: BuiltinTriggerKey,
  row: TriggerRow | undefined,
): ResolvedTrigger {
  const builtin = getBuiltin(key);
  const stored = optionsSchema.safeParse(row?.options).data ?? {};
  const options = Object.fromEntries(
    builtin.options.map(({ name }) => [name, stored[name] ?? false]),
  );

  return {
    key,
    id: row?.id ?? null,
    builtinKey: key,
    name: builtin.name,
    connector: builtin.connector,
    events: builtinEvents(key, options),
    filters: parseFilters(row?.filters),
    options,
    instructions: row?.instructions ?? "",
    baseInstructions: builtin.instructions,
    access: accessSchema.safeParse(row?.access).data ?? builtin.access,
    repository: row?.repository ?? null,
    maxMinutes:
      timeLimitSchema.safeParse(row?.maxMinutes).data ?? DEFAULT_TIME_LIMIT,
    agent: agentSchema.safeParse(row?.agent).data ?? "claude-code",
    providerId: row?.providerId ?? null,
    enabled: row?.enabled ?? true,
    customized: Boolean(
      row &&
      (row.filters !== null ||
        row.options !== null ||
        row.instructions !== null ||
        row.access !== null ||
        row.repository !== null ||
        row.maxMinutes !== null ||
        row.agent !== null ||
        row.providerId !== null),
    ),
    createdAt: null,
  };
}

function resolveCustom(row: TriggerRow): ResolvedTrigger | null {
  const event = triggerEventIdSchema.safeParse(row.event);
  if (!event.success || !row.name) return null;

  return {
    key: row.id,
    id: row.id,
    builtinKey: null,
    name: row.name,
    connector: getEvent(event.data).connector,
    events: [event.data],
    filters: parseFilters(row.filters),
    options: {},
    instructions: row.instructions ?? "",
    baseInstructions: null,
    access: accessSchema.safeParse(row.access).data ?? "comment",
    repository: row.repository,
    maxMinutes:
      timeLimitSchema.safeParse(row.maxMinutes).data ?? DEFAULT_TIME_LIMIT,
    agent: agentSchema.safeParse(row.agent).data ?? "claude-code",
    providerId: row.providerId,
    enabled: row.enabled,
    customized: false,
    createdAt: row.createdAt,
  };
}

export async function listTriggers(workspaceId: string) {
  const rows = await db.trigger.findMany({
    where: { workspaceId },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: triggerSelect,
  });

  const builtins = BUILTIN_TRIGGER_KEYS.map((key) =>
    resolveBuiltin(
      key,
      rows.find((row) => row.builtinKey === key),
    ),
  );
  const custom = rows.flatMap((row) => {
    if (row.builtinKey !== null) return [];
    const trigger = resolveCustom(row);
    return trigger ? [trigger] : [];
  });

  return [...builtins, ...custom];
}

function escapeRegExp(value: string) {
  return value.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
}

function matchesPattern(pattern: string, value: string) {
  const source = pattern.split("*").map(escapeRegExp).join(".*");
  return new RegExp(`^${source}$`, "i").test(value);
}

function matchesFilter(
  { field, op, values }: TriggerFilter,
  incoming: TriggerValues,
) {
  const value = incoming[field];

  if (typeof value === "boolean") return value === (values[0] === "true");

  if (Array.isArray(value)) {
    const overlaps = values.some((pattern) =>
      value.some((item) => matchesPattern(pattern, item)),
    );
    return op === "excludes" ? !overlaps : overlaps;
  }

  const text = value ?? "";
  if (op === "contains") {
    return values.some((part) =>
      text.toLowerCase().includes(part.toLowerCase()),
    );
  }
  const matches = values.some((pattern) => matchesPattern(pattern, text));
  return op === "is_not" ? !matches : matches;
}

export function matchesTrigger(
  trigger: ResolvedTrigger,
  incoming: IncomingTrigger,
) {
  if (!trigger.enabled || !trigger.events.includes(incoming.event)) {
    return false;
  }

  const guards = trigger.builtinKey
    ? (getBuiltin(trigger.builtinKey).guards[incoming.event] ?? [])
    : [];

  return [...guards, ...trigger.filters].every((filter) =>
    matchesFilter(filter, incoming.values),
  );
}

export function selectTriggers(
  triggers: ResolvedTrigger[],
  incoming: IncomingTrigger,
) {
  const matched = triggers.filter((trigger) =>
    matchesTrigger(trigger, incoming),
  );
  if (!getEvent(incoming.event).direct) return matched;

  const custom = matched.find((trigger) => !trigger.builtinKey);
  return custom ? [custom] : matched.slice(0, 1);
}
