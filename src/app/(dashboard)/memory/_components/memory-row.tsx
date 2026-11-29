"use client";

import { formatDistanceToNowStrict } from "date-fns";
import {
  ArrowUpRightIcon,
  CheckIcon,
  GitBranchIcon,
  MoreHorizontalIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CONNECTORS } from "@/lib/connectors";
import { cn } from "@/lib/utils";

import type { Memory } from "./types";

export type MemoryAction = "edit" | "delete" | "approve" | "dismiss";

function sourceLabel(memory: Memory) {
  if (memory.source === "session") return "From session";
  if (memory.source === "mention")
    return memory.connector
      ? `From ${CONNECTORS[memory.connector].name}`
      : "From thread";
  return `Added by ${memory.createdBy?.name ?? memory.authorName ?? "a teammate"}`;
}

export function MemoryRow({
  memory,
  onAction,
  disabled = false,
  saving = false,
}: {
  memory: Memory;
  onAction: (action: MemoryAction) => void;
  disabled?: boolean;
  saving?: boolean;
}) {
  const suggested = memory.status === "SUGGESTED";
  const sourceHref = memory.sessionId
    ? `/sessions?session=${memory.sessionId}`
    : memory.sourceUrl;
  const source = sourceLabel(memory);

  return (
    <li
      className={cn(
        "flex gap-3 px-5 py-5 sm:gap-5",
        suggested ? "flex-col sm:flex-row sm:items-start" : "items-start",
      )}
      aria-busy={saving}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        <p className="text-sm leading-6 wrap-anywhere whitespace-pre-line">
          {memory.content}
        </p>
        <div className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-5">
          <span className="inline-flex min-w-0 items-center gap-1.5 wrap-anywhere">
            {memory.repository && (
              <GitBranchIcon
                aria-hidden
                className="size-3 shrink-0"
                strokeWidth={1.75}
              />
            )}
            {memory.repository ?? "All repositories"}
          </span>
          <span aria-hidden>·</span>
          {sourceHref ? (
            <Link
              href={sourceHref}
              target={memory.sessionId ? undefined : "_blank"}
              rel={memory.sessionId ? undefined : "noreferrer"}
              title={memory.session?.context ?? memory.session?.title ?? source}
              className="hover:text-foreground focus-visible:ring-ring/50 inline-flex items-center gap-1 rounded-sm transition-colors duration-150 outline-none focus-visible:ring-2"
            >
              {source}
              <ArrowUpRightIcon
                aria-hidden
                strokeWidth={1.75}
                className="size-3"
              />
            </Link>
          ) : (
            <span className="wrap-anywhere">{source}</span>
          )}
          <span aria-hidden>·</span>
          <time
            dateTime={memory.createdAt.toISOString()}
            title={memory.createdAt.toLocaleString()}
          >
            {formatDistanceToNowStrict(memory.createdAt, { addSuffix: true })}
          </time>
        </div>
      </div>
      <div className="flex shrink-0 items-center justify-end gap-2">
        {suggested && (
          <Button
            variant="outline"
            size="sm"
            className="cursor-pointer"
            disabled={disabled}
            loading={saving}
            onClick={() => onAction("approve")}
          >
            {!saving && (
              <CheckIcon data-icon="inline-start" strokeWidth={1.75} />
            )}
            Save memory
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              className="cursor-pointer"
              disabled={disabled}
              aria-label={suggested ? "Suggestion actions" : "Memory actions"}
            >
              <MoreHorizontalIcon strokeWidth={1.75} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuGroup>
              <DropdownMenuItem
                className="cursor-pointer"
                onSelect={() => onAction("edit")}
              >
                <PencilIcon strokeWidth={1.75} />
                {suggested ? "Edit suggestion" : "Edit memory"}
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem
                variant="destructive"
                className="cursor-pointer"
                onSelect={() => onAction(suggested ? "dismiss" : "delete")}
              >
                <Trash2Icon strokeWidth={1.75} />
                {suggested ? "Dismiss suggestion" : "Delete memory"}
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </li>
  );
}
