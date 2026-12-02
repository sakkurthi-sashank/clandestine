"use client";

import { format, formatDistanceToNowStrict } from "date-fns";
import {
  KeyRoundIcon,
  MoreHorizontalIcon,
  PencilIcon,
  RefreshCwIcon,
  StarIcon,
  Trash2Icon,
  TriangleAlertIcon,
} from "lucide-react";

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
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import { PROVIDER_METHODS } from "@/lib/providers";
import { cn } from "@/lib/utils";

import { IconTile } from "../../../_components/icon-tile";
import type { Provider } from "./types";

export type ProviderAction =
  "default" | "rename" | "credentials" | "check" | "delete";

const STATUSES: Record<
  Provider["status"],
  { label: string; description: string }
> = {
  VERIFIED: {
    label: "Verified",
    description: "These credentials worked the last time they were checked.",
  },
  UNVERIFIED: {
    label: "Not verified",
    description: "These credentials haven't been checked yet.",
  },
  INVALID: {
    label: "Rejected",
    description:
      "These credentials were rejected the last time they were checked.",
  },
};

function summarize({ method, settings }: Provider) {
  const { name, fields } = PROVIDER_METHODS[method];
  const details = fields
    .filter((field) => field.summary && settings[field.name])
    .map(({ name: key }) => {
      const value = settings[key] ?? "";
      return /^https?:\/\//.test(value) && URL.canParse(value)
        ? new URL(value).host
        : value;
    });

  return [name, ...details].join(" · ");
}

function StatusIndicator({ status }: { status: Provider["status"] }) {
  if (status === "INVALID") {
    return (
      <TriangleAlertIcon
        className="text-destructive size-3.5 shrink-0"
        strokeWidth={1.75}
      />
    );
  }

  return (
    <span
      aria-hidden
      className={cn(
        "mx-1 size-1.5 shrink-0 rounded-full",
        status === "VERIFIED" ? "bg-primary" : "bg-muted-foreground/50",
      )}
    />
  );
}

function ProviderStatus({
  provider,
  checking,
  canManage,
  onCheck,
}: {
  provider: Provider;
  checking: boolean;
  canManage: boolean;
  onCheck: () => void;
}) {
  const { status, statusMessage, checkedAt, createdAt, createdBy } = provider;
  const { label, description } = STATUSES[status];

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "hover:bg-muted focus-visible:ring-ring/50 aria-expanded:bg-muted flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md text-[13px] font-medium transition-colors duration-150 outline-none focus-visible:ring-3 sm:w-28 sm:justify-start sm:px-2",
            status === "INVALID" ? "text-destructive" : "text-muted-foreground",
          )}
          aria-label={`${label}. Show details for ${provider.name}`}
        >
          {checking ? (
            <Spinner className="size-3.5 shrink-0" />
          ) : (
            <StatusIndicator status={status} />
          )}
          <span className="hidden truncate sm:inline">
            {checking ? "Checking…" : label}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 gap-3 p-0">
        <div className="flex flex-col gap-1.5 px-4 pt-4">
          <p
            className={cn(
              "flex items-center gap-2 text-sm font-medium",
              status === "INVALID" && "text-destructive",
            )}
          >
            <StatusIndicator status={status} />
            {label}
          </p>
          <p className="text-muted-foreground text-[13px] leading-5 break-words">
            {statusMessage ?? description}
          </p>
          <p className="text-muted-foreground text-xs">
            Checked {formatDistanceToNowStrict(checkedAt, { addSuffix: true })}
          </p>
        </div>
        <div className="flex items-center justify-between gap-3 border-t px-4 py-2.5">
          <p className="text-muted-foreground min-w-0 text-xs leading-4">
            Added{createdBy && ` by ${createdBy}`} on{" "}
            {format(createdAt, "MMM d, yyyy")}
          </p>
          {canManage && (
            <Button
              variant="outline"
              size="xs"
              className="shrink-0 cursor-pointer"
              loading={checking}
              onClick={onCheck}
            >
              Check again
            </Button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function ProviderRow({
  provider,
  canManage,
  checking,
  onAction,
}: {
  provider: Provider;
  canManage: boolean;
  checking: boolean;
  onAction: (action: ProviderAction) => void;
}) {
  const { icon: Icon } = PROVIDER_METHODS[provider.method];

  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <IconTile>
        <Icon strokeWidth={1.75} />
      </IconTile>
      <div className="min-w-0 flex-1">
        <div className="flex h-5 items-center gap-2">
          <p className="truncate text-sm font-medium">{provider.name}</p>
          {provider.isDefault && (
            <Badge variant="outline" className="shrink-0">
              Default
            </Badge>
          )}
        </div>
        <p className="text-muted-foreground truncate text-[13px] leading-5">
          {summarize(provider)} ·{" "}
          <span className="font-mono text-xs">{provider.secretHint}</span>
        </p>
      </div>
      <ProviderStatus
        provider={provider}
        checking={checking}
        canManage={canManage}
        onCheck={() => onAction("check")}
      />
      {canManage && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              className="cursor-pointer"
              aria-label={`Actions for ${provider.name}`}
            >
              <MoreHorizontalIcon strokeWidth={1.75} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            {!provider.isDefault && (
              <DropdownMenuItem
                className="cursor-pointer"
                onSelect={() => onAction("default")}
              >
                <StarIcon strokeWidth={1.75} />
                Make default
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              className="cursor-pointer"
              onSelect={() => onAction("rename")}
            >
              <PencilIcon strokeWidth={1.75} />
              Rename
            </DropdownMenuItem>
            <DropdownMenuItem
              className="cursor-pointer"
              onSelect={() => onAction("credentials")}
            >
              <KeyRoundIcon strokeWidth={1.75} />
              Update credentials
            </DropdownMenuItem>
            <DropdownMenuItem
              className="cursor-pointer"
              disabled={checking}
              onSelect={() => onAction("check")}
            >
              <RefreshCwIcon strokeWidth={1.75} />
              Check again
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
