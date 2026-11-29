import { cn } from "@/lib/utils";

import { SESSION_STATUSES } from "./session-meta";
import type { SessionStatus } from "./types";

export function SessionStatusIcon({
  status,
  className,
}: {
  status: SessionStatus;
  className?: string;
}) {
  const { icon: Icon, className: statusClassName } = SESSION_STATUSES[status];

  return (
    <Icon
      aria-hidden
      strokeWidth={2}
      className={cn("size-4 shrink-0", statusClassName, className)}
    />
  );
}
