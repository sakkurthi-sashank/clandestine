import {
  BookmarkIcon,
  CircleCheckIcon,
  CircleXIcon,
  LoaderCircleIcon,
  type LucideIcon,
  WebhookIcon,
  WorkflowIcon,
} from "lucide-react";

import type { ActivityStatus, ActivityThread, ActivityType } from "./types";

export const ACTIVITY_TYPES: Record<
  ActivityType,
  { label: string; timeLabel: string; icon: LucideIcon }
> = {
  WEBHOOK: { label: "Webhook", timeLabel: "Received", icon: WebhookIcon },
  TRIGGER: { label: "Trigger", timeLabel: "Started", icon: WorkflowIcon },
  MEMORY: { label: "Memory", timeLabel: "Saved", icon: BookmarkIcon },
};

export const ACTIVITY_STATUSES: Record<
  ActivityStatus,
  { label: string; icon: LucideIcon; className: string }
> = {
  RUNNING: {
    label: "Running",
    icon: LoaderCircleIcon,
    className: "text-muted-foreground motion-safe:animate-spin",
  },
  SUCCEEDED: {
    label: "Succeeded",
    icon: CircleCheckIcon,
    className: "text-primary dark:text-chart-2",
  },
  FAILED: {
    label: "Failed",
    icon: CircleXIcon,
    className: "text-destructive",
  },
};

const STATUS_PRIORITY: ActivityStatus[] = ["RUNNING", "FAILED", "SUCCEEDED"];

export function summarizeThread(thread: ActivityThread) {
  const statuses = [thread.status, ...thread.followUps.map((f) => f.status)];
  const count = (status: ActivityStatus) =>
    statuses.filter((value) => value === status).length;

  return {
    status: STATUS_PRIORITY.find((status) => statuses.includes(status)) ?? null,
    running: count("RUNNING"),
    failed: count("FAILED"),
  };
}

export function describeThread(thread: ActivityThread) {
  const { status, running, failed } = summarizeThread(thread);
  const { followUpCount } = thread;

  if (!followUpCount) return status ? ACTIVITY_STATUSES[status].label : null;

  return [
    `${followUpCount} ${followUpCount === 1 ? "follow-up" : "follow-ups"}`,
    running > 0 && `${running} running`,
    failed > 0 && `${failed} failed`,
  ]
    .filter(Boolean)
    .join(", ");
}
