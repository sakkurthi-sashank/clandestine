"use client";

import { formatDistanceToNowStrict } from "date-fns";
import {
  ArrowUpRightIcon,
  BrainIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PencilLineIcon,
  Trash2Icon,
} from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CONNECTORS } from "@/lib/connectors";

import type { Memory } from "./types";

export type MemoryAction = "edit" | "delete" | "approve" | "dismiss";

function SourceIcon({ memory }: { memory: Memory }) {
  const Icon =
    memory.source === "mention" && memory.connector
      ? CONNECTORS[memory.connector].icon
      : memory.source === "session"
        ? BrainIcon
        : PencilLineIcon;

  return (
    <span className="bg-background text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-md border [&_svg]:size-4">
      <Icon strokeWidth={1.75} />
    </span>
  );
}

function provenance(memory: Memory) {
  if (memory.source === "mention") {
    const where = memory.connector
      ? CONNECTORS[memory.connector].name
      : "a thread";
    return `${memory.authorName ?? "Someone"} asked in ${where}`;
  }
  if (memory.source === "session") {
    const subject = memory.session?.context ?? memory.session?.title;
    const learned = subject ? `Learned on ${subject}` : "Learned in a session";
    return memory.status === "ACTIVE" && memory.createdBy
      ? `${learned}, approved by ${memory.createdBy.name}`
      : learned;
  }
  return `Added by ${memory.createdBy?.name ?? memory.authorName ?? "a teammate"}`;
}

export function MemoryRow({
  memory,
  onAction,
}: {
  memory: Memory;
  onAction: (action: MemoryAction) => void;
}) {
  const suggested = memory.status === "SUGGESTED";
  const sourceHref = memory.sessionId
    ? `/sessions?session=${memory.sessionId}`
    : memory.sourceUrl;

  return (
    <li
      className={
        suggested
          ? "flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-start"
          : "flex items-start gap-3 px-4 py-3"
      }
    >
      <div className="flex min-w-0 flex-1 gap-3">
        <SourceIcon memory={memory} />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <p className="text-sm leading-6 wrap-break-word whitespace-pre-line">
            {memory.content}
          </p>
          <div className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            <Badge variant="outline" className="font-normal">
              {memory.repository ?? "Every repository"}
            </Badge>
            <span>{provenance(memory)}</span>
            <span aria-hidden>·</span>
            <time dateTime={memory.createdAt.toISOString()}>
              {formatDistanceToNowStrict(memory.createdAt, { addSuffix: true })}
            </time>
            {sourceHref && (
              <>
                <span aria-hidden>·</span>
                <Link
                  href={sourceHref}
                  target={memory.sessionId ? undefined : "_blank"}
                  rel={memory.sessionId ? undefined : "noreferrer"}
                  className="hover:text-foreground focus-visible:ring-ring/50 inline-flex items-center gap-0.5 rounded-sm transition-colors duration-150 outline-none focus-visible:ring-2"
                >
                  {memory.sessionId ? "View session" : "View source"}
                  {!memory.sessionId && (
                    <ArrowUpRightIcon strokeWidth={1.75} className="size-3" />
                  )}
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
      {suggested ? (
        <div className="flex shrink-0 gap-2 pl-11 sm:pl-0">
          <Button
            variant="ghost"
            size="sm"
            className="cursor-pointer"
            onClick={() => onAction("dismiss")}
          >
            Dismiss
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="cursor-pointer"
            onClick={() => onAction("edit")}
          >
            Edit
          </Button>
          <Button
            size="sm"
            className="cursor-pointer"
            onClick={() => onAction("approve")}
          >
            Remember
          </Button>
        </div>
      ) : (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              className="shrink-0 cursor-pointer"
              aria-label="Memory actions"
            >
              <MoreHorizontalIcon strokeWidth={1.75} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem
              className="cursor-pointer"
              onSelect={() => onAction("edit")}
            >
              <PencilIcon strokeWidth={1.75} />
              Edit
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              className="cursor-pointer"
              onSelect={() => onAction("delete")}
            >
              <Trash2Icon strokeWidth={1.75} />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </li>
  );
}
