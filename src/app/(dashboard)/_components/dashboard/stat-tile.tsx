import { ArrowDownRightIcon, ArrowUpRightIcon } from "lucide-react";

import { cn } from "@/lib/utils";

import { Sparkline } from "./sparkline";

export type Delta = {
  label: string;
  direction: "up" | "down" | "flat";
  tone: "good" | "bad" | "neutral";
};

export function StatTile({
  label,
  value,
  delta,
  caption,
  trend,
}: {
  label: string;
  value: string;
  delta?: Delta | null;
  caption: React.ReactNode;
  trend?: number[];
}) {
  const Arrow =
    delta?.direction === "down" ? ArrowDownRightIcon : ArrowUpRightIcon;

  return (
    <div className="bg-card flex min-w-0 flex-col gap-2 rounded-xl border p-4">
      <p className="text-muted-foreground text-[13px] font-medium">{label}</p>
      <div className="flex h-8 items-center justify-between gap-3">
        <p className="truncate text-2xl font-semibold tracking-tight">
          {value}
        </p>
        {trend && <Sparkline values={trend} />}
      </div>
      <p className="text-muted-foreground flex min-w-0 items-center gap-1.5 text-xs">
        {delta && delta.direction !== "flat" && (
          <span
            className={cn(
              "flex shrink-0 items-center gap-0.5 font-medium",
              delta.tone === "good" && "text-primary dark:text-chart-2",
              delta.tone === "bad" && "text-destructive",
            )}
          >
            <Arrow aria-hidden strokeWidth={2} className="size-3" />
            {delta.label}
          </span>
        )}
        <span className="truncate">{caption}</span>
      </p>
    </div>
  );
}
