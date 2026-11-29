import { CONNECTORS } from "@/lib/connectors";
import { TRIGGER_ACCESS, describeEvents, describeFilter } from "@/lib/triggers";

import type { Trigger } from "./types";

export function summarizeTrigger(trigger: Trigger) {
  const [filter, ...more] = trigger.filters;
  const scope = filter
    ? `${describeFilter(filter)}${more.length ? ` +${more.length}` : ""}`
    : null;

  return [
    describeEvents(trigger.events),
    scope,
    TRIGGER_ACCESS[trigger.access].label,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function connectorOf(trigger: Pick<Trigger, "connector">) {
  return CONNECTORS[trigger.connector];
}
