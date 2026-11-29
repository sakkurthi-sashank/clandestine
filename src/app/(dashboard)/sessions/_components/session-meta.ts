import {
  BanIcon,
  CircleCheckIcon,
  CircleDashedIcon,
  CircleXIcon,
  LoaderCircleIcon,
  type LucideIcon,
} from "lucide-react";

import type { SessionStatus, SessionSummary } from "./types";

export const SESSION_STATUSES: Record<
  SessionStatus,
  { label: string; icon: LucideIcon; className: string }
> = {
  QUEUED: {
    label: "Queued",
    icon: CircleDashedIcon,
    className: "text-muted-foreground",
  },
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
  CANCELLED: {
    label: "Stopped",
    icon: BanIcon,
    className: "text-muted-foreground",
  },
};

export function isActive({ status }: Pick<SessionSummary, "status">) {
  return status === "QUEUED" || status === "RUNNING";
}

export function formatCost(costUsd: number | null) {
  if (costUsd === null) return null;
  return costUsd < 0.01 ? "<$0.01" : `$${costUsd.toFixed(2)}`;
}
