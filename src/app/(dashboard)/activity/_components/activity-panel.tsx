"use client";

import { ArrowUpRightIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { CONNECTORS } from "@/lib/connectors";

import { formatDuration, formatTimestamp } from "./activity-format";
import { ACTIVITY_STATUSES, ACTIVITY_TYPES } from "./activity-meta";
import {
  ActivityMessage,
  ActivitySentence,
  ActivityTime,
  StatusIcon,
} from "./activity-parts";
import type { ActivityEntry, ActivityThread } from "./types";

function StatusLabel({ entry }: { entry: ActivityEntry }) {
  if (!entry.status) return null;

  const duration = formatDuration(entry.createdAt, entry.finishedAt);

  return (
    <span className="flex items-center gap-1.5">
      <StatusIcon status={entry.status} className="size-3.5" />
      {ACTIVITY_STATUSES[entry.status].label}
      {duration && ` in ${duration}`}
    </span>
  );
}

function ActivityDetails({ entry }: { entry: ActivityEntry }) {
  const type = ACTIVITY_TYPES[entry.type];
  const connector = entry.connector ? CONNECTORS[entry.connector] : null;
  const SourceIcon = connector?.icon ?? type.icon;

  const rows = [
    {
      label: "Source",
      value: (
        <span className="flex items-center gap-1.5 [&_svg]:size-3.5">
          <SourceIcon strokeWidth={1.75} />
          {connector?.name ?? type.label}
        </span>
      ),
    },
    ...(entry.event
      ? [
          {
            label: "Event",
            value: <code className="font-mono text-xs">{entry.event}</code>,
          },
        ]
      : []),
    { label: type.timeLabel, value: formatTimestamp(entry.createdAt) },
    ...(entry.status
      ? [{ label: "Status", value: <StatusLabel entry={entry} /> }]
      : []),
    ...entry.details,
  ];

  return (
    <dl className="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-6 gap-y-1.5 text-[13px] leading-5 @3xl:grid-cols-[max-content_minmax(0,1fr)_max-content_minmax(0,1fr)]">
      {rows.map(({ label, value }) => (
        <div key={label} className="contents">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="flex min-w-0 items-center truncate">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function FollowUp({ entry, now }: { entry: ActivityEntry; now: number }) {
  const TypeIcon = ACTIVITY_TYPES[entry.type].icon;
  const progress =
    entry.status === "RUNNING"
      ? ACTIVITY_STATUSES.RUNNING.label
      : formatDuration(entry.createdAt, entry.finishedAt);

  return (
    <li className="group/step relative flex gap-3 pb-4 last:pb-0">
      <span
        aria-hidden
        className="bg-border absolute top-6 bottom-1 left-2 w-px -translate-x-1/2 group-last/step:hidden"
      />
      <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center">
        {entry.status ? (
          <StatusIcon status={entry.status} />
        ) : (
          <TypeIcon
            aria-hidden
            strokeWidth={1.75}
            className="text-muted-foreground size-4"
          />
        )}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-[13px] leading-5">
        <div className="flex min-w-0 items-center gap-3">
          <p className="flex min-w-0 flex-1 items-center gap-2 font-medium">
            <span className="truncate">{entry.title}</span>
            {entry.context && (
              <span className="text-muted-foreground hidden shrink-0 font-normal sm:inline">
                {entry.context}
              </span>
            )}
          </p>
          <span className="text-muted-foreground flex shrink-0 items-center gap-1.5 text-xs">
            {progress && (
              <>
                <span className="tabular-nums">{progress}</span>
                <span aria-hidden>·</span>
              </>
            )}
            <ActivityTime date={entry.createdAt} now={now} />
          </span>
        </div>
        <ActivitySentence entry={entry} />
        {entry.body && <ActivityMessage entry={entry} className="mt-1.5" />}
      </div>
    </li>
  );
}

function FollowUps({ thread, now }: { thread: ActivityThread; now: number }) {
  const hidden = thread.followUpCount - thread.followUps.length;

  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-muted-foreground text-xs font-medium">
        What happened next
      </h3>
      <ol className="flex flex-col">
        {thread.followUps.map((entry) => (
          <FollowUp key={entry.id} entry={entry} now={now} />
        ))}
      </ol>
      {hidden > 0 && (
        <p className="text-muted-foreground text-xs">
          {hidden} more {hidden === 1 ? "follow-up isn't" : "follow-ups aren't"}{" "}
          shown.
        </p>
      )}
    </section>
  );
}

export function ActivityPanel({
  thread,
  now,
}: {
  thread: ActivityThread;
  now: number;
}) {
  const connector = thread.connector ? CONNECTORS[thread.connector] : null;

  return (
    <div className="flex flex-col gap-4 px-4 pt-1 pb-4 sm:pr-11 sm:pl-15">
      {thread.body && <ActivityMessage entry={thread} />}
      <ActivityDetails entry={thread} />
      {thread.followUps.length > 0 && <FollowUps thread={thread} now={now} />}
      {thread.url && (
        <Button
          variant="outline"
          size="sm"
          className="cursor-pointer self-start"
          asChild
        >
          <a href={thread.url} target="_blank" rel="noreferrer">
            {connector ? `Open in ${connector.name}` : "Open link"}
            <ArrowUpRightIcon strokeWidth={1.75} />
          </a>
        </Button>
      )}
    </div>
  );
}
