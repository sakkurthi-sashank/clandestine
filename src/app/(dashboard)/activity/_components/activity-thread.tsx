"use client";

import { ChevronDownIcon, CornerDownRightIcon } from "lucide-react";

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import {
  ACTIVITY_TYPES,
  describeThread,
  summarizeThread,
} from "./activity-meta";
import { ActivityPanel } from "./activity-panel";
import {
  ActivityAvatar,
  ActivitySentence,
  ActivityTime,
  StatusIcon,
} from "./activity-parts";
import type { ActivityThread } from "./types";

function ThreadIndicator({ thread }: { thread: ActivityThread }) {
  const { status } = summarizeThread(thread);
  const label = describeThread(thread);
  if (!label) return null;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="flex items-center gap-1">
          {status ? (
            <StatusIcon status={status} className="size-3" />
          ) : (
            <CornerDownRightIcon
              aria-hidden
              strokeWidth={1.75}
              className="size-3"
            />
          )}
          {thread.followUpCount > 0 && (
            <span aria-hidden className="tabular-nums">
              {thread.followUpCount}
            </span>
          )}
          <span className="sr-only">{label}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

export function ActivityThreadItem({
  thread,
  now,
}: {
  thread: ActivityThread;
  now: number;
}) {
  const type = ACTIVITY_TYPES[thread.type];

  return (
    <Collapsible asChild>
      <li className="group/thread data-[state=open]:bg-accent/30 transition-colors duration-150">
        <CollapsibleTrigger className="hover:bg-accent/60 focus-visible:ring-ring/50 flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors duration-150 outline-none focus-visible:ring-3 focus-visible:ring-inset">
          <ActivityAvatar entry={thread} />
          <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-[13px] leading-5">
            <span className="flex min-w-0 items-center gap-2 font-medium">
              {thread.context && (
                <span className="text-muted-foreground hidden max-w-1/2 shrink-0 truncate font-normal sm:inline">
                  {thread.context}
                </span>
              )}
              <span className="truncate">{thread.title}</span>
            </span>
            <ActivitySentence entry={thread} withBody />
          </span>
          <span className="text-muted-foreground flex shrink-0 flex-col items-end gap-0.5 text-xs leading-5">
            <ActivityTime date={thread.createdAt} now={now} />
            <span className="flex items-center gap-2.5">
              <ThreadIndicator thread={thread} />
              <span className="flex items-center gap-1">
                <type.icon aria-hidden strokeWidth={1.75} className="size-3" />
                {type.label}
              </span>
            </span>
          </span>
          <ChevronDownIcon
            aria-hidden
            strokeWidth={1.75}
            className="text-muted-foreground/60 group-hover/thread:text-muted-foreground hidden size-4 shrink-0 transition-transform duration-150 group-data-[state=open]/thread:rotate-180 sm:block"
          />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <ActivityPanel thread={thread} now={now} />
        </CollapsibleContent>
      </li>
    </Collapsible>
  );
}
