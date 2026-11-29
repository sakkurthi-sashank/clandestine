import { formatDistanceToNowStrict } from "date-fns";
import Link from "next/link";

import { DashboardCard } from "./dashboard-card";
import {
  formatCount,
  formatCurrency,
  formatPercent,
  successRate,
} from "./format";
import type { Overview } from "./types";

export function TriggerTable({
  triggers,
  other,
}: {
  triggers: Overview["byTrigger"];
  other: number;
}) {
  const max = Math.max(...triggers.map((trigger) => trigger.sessions), 1);

  return (
    <DashboardCard
      title="Triggers"
      description="Which triggers started sessions, and how they went."
      href="/triggers"
      linkLabel="Manage"
    >
      {triggers.length === 0 ? (
        <p className="text-muted-foreground mx-4 mb-4 rounded-lg border border-dashed px-3 py-6 text-center text-[13px]">
          No trigger started a session in this period.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] text-[13px]">
            <thead>
              <tr className="text-muted-foreground border-y text-left text-xs whitespace-nowrap">
                <th scope="col" className="h-8 px-4 font-medium">
                  Trigger
                </th>
                <th scope="col" className="h-8 w-40 px-2 font-medium">
                  Sessions
                </th>
                <th scope="col" className="h-8 px-2 text-right font-medium">
                  Success
                </th>
                <th scope="col" className="h-8 px-2 text-right font-medium">
                  Cost per success
                </th>
                <th scope="col" className="h-8 px-4 text-right font-medium">
                  Last run
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {triggers.map((trigger) => {
                const rate = successRate(trigger);
                return (
                  <tr
                    key={trigger.key}
                    className="hover:bg-accent/40 transition-colors duration-150"
                  >
                    <th
                      scope="row"
                      className="h-10 max-w-48 truncate px-4 text-left font-medium"
                    >
                      <Link
                        href={`/triggers/${trigger.key}`}
                        className="focus-visible:ring-ring/50 rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3"
                      >
                        {trigger.name}
                      </Link>
                    </th>
                    <td className="px-2">
                      <span className="flex items-center gap-2">
                        <span className="bg-muted relative h-1.5 flex-1 overflow-hidden rounded-full">
                          <span
                            className="bg-chart-good absolute inset-y-0 left-0 rounded-full"
                            style={{
                              width: `${(trigger.sessions / max) * 100}%`,
                            }}
                          />
                        </span>
                        <span className="w-8 text-right tabular-nums">
                          {formatCount(trigger.sessions)}
                        </span>
                      </span>
                    </td>
                    <td className="text-muted-foreground px-2 text-right tabular-nums">
                      {rate === null ? "—" : formatPercent(rate)}
                    </td>
                    <td className="text-muted-foreground px-2 text-right tabular-nums">
                      {trigger.succeeded && trigger.spend
                        ? formatCurrency(trigger.spend / trigger.succeeded)
                        : "—"}
                    </td>
                    <td className="text-muted-foreground px-4 text-right whitespace-nowrap">
                      {formatDistanceToNowStrict(trigger.lastRunAt, {
                        addSuffix: true,
                      })}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {other > 0 && (
            <p className="text-muted-foreground border-t px-4 py-2.5 text-xs">
              {formatCount(other)} more from other triggers.
            </p>
          )}
        </div>
      )}
    </DashboardCard>
  );
}
