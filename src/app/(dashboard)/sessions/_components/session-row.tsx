"use client";

import { format, isToday } from "date-fns";
import Link from "next/link";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { CONNECTORS } from "@/lib/connectors";
import { AGENTS } from "@/lib/providers";

import { formatDuration, formatTime, formatCurrency } from "@/lib/format";
import { getInitials } from "@/lib/utils";
import { SESSION_STATUSES } from "./session-meta";
import { SessionStatusIcon } from "./session-status";
import type { SessionSummary } from "./types";

function SessionAvatar({ session }: { session: SessionSummary }) {
  const connector = session.connector ? CONNECTORS[session.connector] : null;
  const Icon = connector?.icon ?? AGENTS[session.agent].icon;

  if (!session.actor) {
    return (
      <span className="bg-background flex size-8 shrink-0 items-center justify-center rounded-md border [&_svg]:size-4">
        <Icon strokeWidth={1.75} />
      </span>
    );
  }

  return (
    <span className="relative shrink-0">
      <Avatar>
        {session.actor.image && (
          <AvatarImage src={session.actor.image} alt="" />
        )}
        <AvatarFallback className="text-xs font-medium">
          {getInitials(session.actor.name)}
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

const ROW_CLASS_NAME =
  "hover:bg-accent/60 focus-visible:ring-ring/50 flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors duration-150 outline-none focus-visible:ring-3 focus-visible:ring-inset";

export function SessionRow({
  session,
  now,
  onOpen,
  href,
  withDate = false,
}: {
  session: SessionSummary;
  now: number;
  onOpen?: () => void;
  href?: string;
  withDate?: boolean;
}) {
  const duration =
    session.status === "QUEUED"
      ? null
      : formatDuration(
          session.startedAt ?? session.createdAt,
          session.finishedAt,
        );
  const cost =
    session.costUsd === null ? null : formatCurrency(session.costUsd);

  const content = (
    <>
      <SessionAvatar session={session} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-[13px] leading-5">
        <span className="flex min-w-0 items-center gap-2 font-medium">
          {session.context && (
            <span className="text-muted-foreground hidden max-w-1/2 shrink-0 truncate font-normal sm:inline">
              {session.context}
            </span>
          )}
          <span className="truncate">{session.title}</span>
        </span>
        <span className="text-muted-foreground truncate">
          {[
            session.triggerName,
            AGENTS[session.agent].name,
            session.turns > 1 && `${session.turns} turns`,
            cost,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </span>
      <span className="text-muted-foreground flex shrink-0 flex-col items-end gap-0.5 text-xs leading-5">
        <time
          dateTime={session.createdAt.toISOString()}
          className="tabular-nums"
        >
          {withDate && !isToday(session.createdAt)
            ? format(session.createdAt, "MMM d, h:mm a")
            : formatTime(session.createdAt, now)}
        </time>
        <span className="flex items-center gap-1.5">
          <SessionStatusIcon status={session.status} className="size-3" />
          {SESSION_STATUSES[session.status].label}
          {duration && (
            <span className="hidden tabular-nums sm:inline">· {duration}</span>
          )}
        </span>
      </span>
    </>
  );

  return (
    <li>
      {href ? (
        <Link href={href} className={ROW_CLASS_NAME}>
          {content}
        </Link>
      ) : (
        <button type="button" className={ROW_CLASS_NAME} onClick={onOpen}>
          {content}
        </button>
      )}
    </li>
  );
}
