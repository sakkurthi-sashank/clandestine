"use client";

import { formatDistanceToNowStrict } from "date-fns";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";

import { ProviderTile } from "../../providers/_components/provider-tile";
import { connectorOf, summarizeTrigger } from "./trigger-meta";
import type { Trigger } from "./types";

export function TriggerRow({
  trigger,
  connected,
  canManage,
  onToggle,
}: {
  trigger: Trigger;
  connected: boolean;
  canManage: boolean;
  onToggle: (enabled: boolean) => void;
}) {
  const connector = connectorOf(trigger);

  return (
    <li className="hover:bg-accent/60 relative flex items-center gap-3 px-4 py-3 transition-colors duration-150">
      <ProviderTile>
        <connector.icon />
      </ProviderTile>
      <div className="min-w-0 flex-1">
        <div className="flex h-5 items-center gap-2">
          <Link
            href={`/triggers/${trigger.key}`}
            className="focus-visible:after:ring-ring/50 truncate text-sm font-medium outline-none after:absolute after:inset-0 focus-visible:after:ring-3 focus-visible:after:ring-inset"
          >
            {trigger.name}
          </Link>
          {trigger.customized && (
            <Badge variant="outline" className="shrink-0">
              Customized
            </Badge>
          )}
        </div>
        <p className="text-muted-foreground truncate text-[13px] leading-5">
          {summarizeTrigger(trigger)}
        </p>
      </div>
      {connected ? (
        <span className="text-muted-foreground hidden shrink-0 text-xs tabular-nums sm:inline">
          {trigger.lastRunAt
            ? `Ran ${formatDistanceToNowStrict(trigger.lastRunAt, { addSuffix: true })}`
            : "Hasn't run yet"}
        </span>
      ) : (
        <Link
          href="/connectors"
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 relative z-10 hidden shrink-0 rounded-sm text-xs transition-colors duration-150 outline-none focus-visible:ring-3 sm:inline"
        >
          Connect {connector.name}
        </Link>
      )}
      <Switch
        className="relative z-10 cursor-pointer"
        checked={connected && trigger.enabled}
        disabled={!canManage || !connected}
        aria-label={`${trigger.enabled ? "Turn off" : "Turn on"} ${trigger.name}`}
        onCheckedChange={onToggle}
      />
    </li>
  );
}
