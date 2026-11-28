"use client";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  CONNECTOR_IDS,
  CONNECTORS,
  type ConnectorId,
  connectorIdSchema,
} from "@/lib/connectors";
import { cn } from "@/lib/utils";

const ALL = "all";

const filterItemClassName =
  "text-muted-foreground hover:bg-muted/50 hover:text-foreground data-[state=on]:bg-muted data-[state=on]:text-foreground data-[state=on]:hover:bg-muted h-8 cursor-pointer gap-1.5 px-2.5 text-[13px] transition-colors duration-150";

function LiveStatus({ live }: { live: boolean }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          className="text-muted-foreground focus-visible:ring-ring/50 flex h-8 shrink-0 items-center gap-2 rounded-md px-2 text-[13px] font-medium outline-none focus-visible:ring-3"
        >
          <span aria-hidden className="relative flex size-2">
            {live && (
              <span className="bg-primary dark:bg-chart-2 absolute inline-flex size-full rounded-full opacity-60 motion-safe:animate-ping" />
            )}
            <span
              className={cn(
                "relative inline-flex size-2 rounded-full",
                live ? "bg-primary dark:bg-chart-2" : "bg-muted-foreground/50",
              )}
            />
          </span>
          {live ? "Live" : "Not updating"}
        </span>
      </TooltipTrigger>
      <TooltipContent>
        {live
          ? "New activity shows up automatically"
          : "Couldn't check for new activity. Trying again shortly."}
      </TooltipContent>
    </Tooltip>
  );
}

export function ActivityToolbar({
  connector,
  live,
  onConnectorChange,
}: {
  connector: ConnectorId | null;
  live: boolean;
  onConnectorChange: (connector: ConnectorId | null) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <ToggleGroup
        type="single"
        spacing={1}
        value={connector ?? ALL}
        aria-label="Filter by connector"
        onValueChange={(value) => {
          if (value)
            onConnectorChange(connectorIdSchema.safeParse(value).data ?? null);
        }}
      >
        <ToggleGroupItem value={ALL} className={filterItemClassName}>
          All
        </ToggleGroupItem>
        {CONNECTOR_IDS.map((id) => {
          const { name, icon: Icon } = CONNECTORS[id];
          return (
            <ToggleGroupItem
              key={id}
              value={id}
              aria-label={name}
              className={filterItemClassName}
            >
              <Icon />
              <span className="hidden sm:inline">{name}</span>
            </ToggleGroupItem>
          );
        })}
      </ToggleGroup>
      <LiveStatus live={live} />
    </div>
  );
}
