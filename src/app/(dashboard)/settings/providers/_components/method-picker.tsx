"use client";

import { ChevronRightIcon } from "lucide-react";

import {
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  AGENT_IDS,
  AGENTS,
  type AgentId,
  PROVIDER_METHODS,
  type ProviderMethodId,
  methodsFor,
} from "@/lib/providers";
import { cn } from "@/lib/utils";

import { IconTile } from "../../../_components/icon-tile";
import {
  segmentedClassName,
  segmentedItemClassName,
} from "../../../_components/segmented";

export function MethodPicker({
  agent,
  onAgentChange,
  onSelect,
}: {
  agent: AgentId;
  onAgentChange: (agent: AgentId) => void;
  onSelect: (method: ProviderMethodId) => void;
}) {
  return (
    <div className="flex flex-col gap-5 overflow-y-auto p-6">
      <DialogHeader className="gap-1.5">
        <DialogTitle className="text-base">Add a provider</DialogTitle>
        <DialogDescription>
          Choose an agent, then how it reaches its models.
        </DialogDescription>
      </DialogHeader>

      <ToggleGroup
        type="single"
        spacing={0.5}
        value={agent}
        aria-label="Agent"
        className={segmentedClassName}
        onValueChange={(value) => {
          const next = AGENT_IDS.find((id) => id === value);
          if (next) onAgentChange(next);
        }}
      >
        {AGENT_IDS.map((id) => {
          const { name, icon: Icon } = AGENTS[id];
          return (
            <ToggleGroupItem
              key={id}
              value={id}
              className={segmentedItemClassName}
            >
              <Icon />
              {name}
            </ToggleGroupItem>
          );
        })}
      </ToggleGroup>

      <div className="grid grid-cols-1 items-start *:col-start-1 *:row-start-1">
        {AGENT_IDS.map((id) => (
          <ul
            key={id}
            aria-hidden={id !== agent}
            aria-label={`Ways to sign in ${AGENTS[id].name}`}
            className={cn(
              "divide-y overflow-hidden rounded-lg border",
              id !== agent && "invisible",
            )}
          >
            {methodsFor(id).map((method) => {
              const { name, summary, icon: Icon } = PROVIDER_METHODS[method];
              return (
                <li key={method}>
                  <button
                    type="button"
                    className="hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:ring-ring/50 flex h-14 w-full cursor-pointer items-center gap-3 px-3 text-left transition-colors duration-150 outline-none focus-visible:ring-3 focus-visible:ring-inset"
                    onClick={() => onSelect(method)}
                  >
                    <IconTile className="size-8 rounded-md">
                      <Icon strokeWidth={1.75} />
                    </IconTile>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-[13px] leading-5 font-medium">
                        {name}
                      </span>
                      <span className="text-muted-foreground truncate text-xs leading-5">
                        {summary}
                      </span>
                    </span>
                    <ChevronRightIcon
                      className="text-muted-foreground size-4 shrink-0"
                      strokeWidth={1.75}
                    />
                  </button>
                </li>
              );
            })}
          </ul>
        ))}
      </div>
    </div>
  );
}
