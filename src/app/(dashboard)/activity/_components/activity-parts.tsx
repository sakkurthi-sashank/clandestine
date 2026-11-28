"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { CONNECTORS } from "@/lib/connectors";
import { cn } from "@/lib/utils";

import { formatTime, formatTimestamp } from "./activity-format";
import { ACTIVITY_STATUSES, ACTIVITY_TYPES } from "./activity-meta";
import type { ActivityEntry, ActivityStatus } from "./types";

function initials(name: string) {
  return name
    .split(/\s+/)
    .map((part) => part.charAt(0))
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function ActivityAvatar({ entry }: { entry: ActivityEntry }) {
  const connector = entry.connector ? CONNECTORS[entry.connector] : null;
  const Icon = connector?.icon ?? ACTIVITY_TYPES[entry.type].icon;

  if (!entry.actor) {
    return (
      <span
        className={cn(
          "bg-background flex size-8 shrink-0 items-center justify-center rounded-md border [&_svg]:size-4",
          !connector && "text-muted-foreground",
        )}
      >
        <Icon strokeWidth={1.75} />
      </span>
    );
  }

  return (
    <span className="relative shrink-0">
      <Avatar>
        {entry.actor.image && <AvatarImage src={entry.actor.image} alt="" />}
        <AvatarFallback className="text-xs font-medium">
          {initials(entry.actor.name)}
        </AvatarFallback>
      </Avatar>
      {connector && (
        <span className="bg-background ring-card absolute -right-1 -bottom-1 flex size-4 items-center justify-center rounded-full ring-2 [&_svg]:size-2.5">
          <Icon />
        </span>
      )}
    </span>
  );
}

export function ActivitySentence({
  entry,
  withBody = false,
  className,
}: {
  entry: ActivityEntry;
  withBody?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "text-muted-foreground block truncate",
        !entry.actor && "first-letter:uppercase",
        className,
      )}
    >
      {entry.actor && (
        <span className="text-foreground font-medium">{entry.actor.name} </span>
      )}
      {entry.summary}
      {withBody && entry.body && `: ${entry.body}`}
    </span>
  );
}

export function ActivityTime({ date, now }: { date: Date; now: number }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <time dateTime={date.toISOString()} className="tabular-nums">
          {formatTime(date, now)}
        </time>
      </TooltipTrigger>
      <TooltipContent>{formatTimestamp(date)}</TooltipContent>
    </Tooltip>
  );
}

export function StatusIcon({
  status,
  className,
}: {
  status: ActivityStatus;
  className?: string;
}) {
  const { icon: Icon, className: statusClassName } = ACTIVITY_STATUSES[status];

  return (
    <Icon
      aria-hidden
      strokeWidth={2}
      className={cn("size-4 shrink-0", statusClassName, className)}
    />
  );
}

export function ActivityMessage({
  entry,
  className,
}: {
  entry: ActivityEntry;
  className?: string;
}) {
  return (
    <p
      className={cn(
        "bg-background rounded-md border px-3 py-2 text-[13px] leading-5 wrap-break-word whitespace-pre-line",
        entry.status === "FAILED" && "border-destructive/30 text-destructive",
        className,
      )}
    >
      {entry.body}
    </p>
  );
}
