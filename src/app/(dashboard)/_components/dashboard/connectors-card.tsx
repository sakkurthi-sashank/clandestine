import { formatDistanceToNowStrict } from "date-fns";
import Link from "next/link";

import { CONNECTORS } from "@/lib/connectors";
import { cn } from "@/lib/utils";
import { type WorkspaceRole, canManageConnectors } from "@/lib/workspace";

import { DashboardCard } from "./dashboard-card";
import { formatCount } from "@/lib/format";
import type { Overview } from "./types";

function describe(connector: Overview["connectors"][number]) {
  if (connector.status === "EXPIRED") return "Needs reconnecting";
  if (connector.status !== "ACTIVE") return "Not connected";
  return connector.lastEventAt
    ? `Last event ${formatDistanceToNowStrict(connector.lastEventAt, { addSuffix: true })}`
    : "No events yet";
}

export function ConnectorsCard({
  connectors,
  role,
}: {
  connectors: Overview["connectors"];
  role: WorkspaceRole;
}) {
  const canManage = canManageConnectors(role);

  return (
    <DashboardCard
      title="Connectors"
      description="Where sessions came from in this period."
      href="/connectors"
      linkLabel={canManage ? "Manage" : "View all"}
    >
      <ul className="divide-y border-t">
        {connectors.map((item) => {
          const { name, icon: Icon } = CONNECTORS[item.connector];
          return (
            <li
              key={item.connector}
              className="flex h-14 items-center gap-3 px-4"
            >
              <span className="bg-background flex size-8 shrink-0 items-center justify-center rounded-md border [&_svg]:size-4">
                <Icon />
              </span>
              <div className="flex min-w-0 flex-1 flex-col">
                <p className="truncate text-[13px] font-medium">
                  {item.account ? `${name} · ${item.account}` : name}
                </p>
                <p
                  className={cn(
                    "text-muted-foreground truncate text-xs",
                    item.status === "EXPIRED" && "text-destructive",
                  )}
                >
                  {describe(item)}
                </p>
              </div>
              {item.status === "ACTIVE" ? (
                <span className="text-right text-[13px]">
                  <span className="font-medium tabular-nums">
                    {formatCount(item.sessions)}
                  </span>{" "}
                  <span className="text-muted-foreground text-xs">
                    {item.sessions === 1 ? "session" : "sessions"}
                  </span>
                </span>
              ) : (
                canManage && (
                  <Link
                    href="/connectors"
                    className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 rounded-sm text-xs font-medium transition-colors duration-150 outline-none focus-visible:ring-3"
                  >
                    {item.status === "EXPIRED" ? "Reconnect" : "Connect"}
                  </Link>
                )
              )}
            </li>
          );
        })}
      </ul>
    </DashboardCard>
  );
}
