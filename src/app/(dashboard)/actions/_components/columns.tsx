"use client";

import { createColumnHelper } from "@tanstack/react-table";
import { format, formatDistanceToNowStrict } from "date-fns";
import {
  Cable,
  CircleCheck,
  CircleDashed,
  CircleX,
  Copy,
  LoaderCircle,
  type LucideIcon,
  MoreHorizontal,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { CONNECTORS, type ConnectorId } from "@/lib/connectors";
import { cn } from "@/lib/utils";

import type { ActionsTableFeatures } from "./data-table-features";

export type ActionStatus = "queued" | "running" | "completed" | "failed";

export type Action = {
  id: number;
  name: string;
  status: ActionStatus;
  trigger: ConnectorId;
  startedAt: Date;
  duration: number | null;
};

export const STATUSES: Record<
  ActionStatus,
  { label: string; icon: LucideIcon; className: string }
> = {
  queued: {
    label: "Queued",
    icon: CircleDashed,
    className: "text-muted-foreground",
  },
  running: { label: "Running", icon: LoaderCircle, className: "animate-spin" },
  completed: {
    label: "Completed",
    icon: CircleCheck,
    className: "text-primary dark:text-chart-2",
  },
  failed: { label: "Failed", icon: CircleX, className: "text-destructive" },
};

export const actionHref = (id: number) => `/actions/${id}`;

function formatDuration(seconds: number | null) {
  if (seconds === null) return "—";
  if (seconds < 60) return `${seconds}s`;
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

function copyActionId(id: number) {
  navigator.clipboard.writeText(String(id)).then(
    () => toast.success("Action ID copied"),
    () => toast.error("Couldn't copy the action ID"),
  );
}

function StatusBadge({ status }: { status: ActionStatus }) {
  const { label, icon: Icon, className } = STATUSES[status];

  return (
    <Badge variant="outline" className="h-6 gap-1.5 px-2 text-xs">
      <Icon className={className} strokeWidth={2} />
      {label}
    </Badge>
  );
}

function TriggerIcon({ trigger }: { trigger: ConnectorId }) {
  const { name, icon: Icon } = CONNECTORS[trigger];

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          role="img"
          aria-label={name}
          className="bg-background inline-flex size-7 items-center justify-center rounded-md border align-middle"
        >
          <Icon className="size-4" aria-hidden />
        </span>
      </TooltipTrigger>
      <TooltipContent>{name}</TooltipContent>
    </Tooltip>
  );
}

function ActionMenu({ action }: { action: Action }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Open menu for ${action.name}`}
          className="text-muted-foreground cursor-pointer"
        >
          <MoreHorizontal strokeWidth={1.75} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem
          className="cursor-pointer"
          onSelect={() => copyActionId(action.id)}
        >
          <Copy />
          Copy action ID
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="cursor-pointer" asChild>
          <Link href="/triggers">
            <Zap />
            View triggers
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem className="cursor-pointer" asChild>
          <Link href="/connectors">
            <Cable />
            View connectors
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const columnHelper = createColumnHelper<ActionsTableFeatures, Action>();

export const columns = columnHelper.columns([
  columnHelper.accessor("id", {
    header: "ID",
    cell: ({ getValue }) => (
      <span className="text-muted-foreground tabular-nums">#{getValue()}</span>
    ),
    meta: { className: "hidden w-20 @xl:table-cell" },
  }),
  columnHelper.accessor("name", {
    header: "Name",
    cell: ({ row, getValue }) => (
      <Link
        href={actionHref(row.original.id)}
        className="focus-visible:ring-ring/50 line-clamp-2 w-fit max-w-full rounded-sm font-medium wrap-break-word whitespace-normal outline-none focus-visible:ring-3 @xl:line-clamp-1"
      >
        {getValue()}
      </Link>
    ),
    enableHiding: false,
    meta: { className: "@max-xl:pl-4" },
  }),
  columnHelper.accessor("status", {
    header: "Status",
    filterFn: "equals",
    enableSorting: false,
    cell: ({ getValue }) => <StatusBadge status={getValue()} />,
    meta: { className: "w-32" },
  }),
  columnHelper.accessor("trigger", {
    header: "Trigger",
    enableSorting: false,
    cell: ({ getValue }) => <TriggerIcon trigger={getValue()} />,
    meta: { className: "hidden w-20 text-center @sm:table-cell" },
  }),
  columnHelper.accessor("startedAt", {
    header: "Started",
    sortFn: "datetime",
    cell: ({ getValue }) => {
      const startedAt = getValue();

      return (
        <Tooltip>
          <TooltipTrigger asChild>
            <time
              dateTime={startedAt.toISOString()}
              suppressHydrationWarning
              className="text-muted-foreground"
            >
              {formatDistanceToNowStrict(startedAt, { addSuffix: true })}
            </time>
          </TooltipTrigger>
          <TooltipContent>
            {format(startedAt, "MMM d, yyyy 'at' h:mm a")}
          </TooltipContent>
        </Tooltip>
      );
    },
    meta: { className: "hidden w-32 @2xl:table-cell" },
  }),
  columnHelper.accessor("duration", {
    header: "Duration",
    enableSorting: false,
    cell: ({ getValue }) => (
      <span
        className={cn(
          "text-muted-foreground tabular-nums",
          getValue() === null && "text-muted-foreground/50",
        )}
      >
        {formatDuration(getValue())}
      </span>
    ),
    meta: { className: "hidden w-24 @3xl:table-cell" },
  }),
  columnHelper.display({
    id: "actions",
    enableHiding: false,
    cell: ({ row }) => <ActionMenu action={row.original} />,
    meta: { className: "w-12 pl-0 text-right" },
  }),
]);
