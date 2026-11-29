"use client";

import { keepPreviousData } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { api } from "@/trpc/react";

import { segmentedClassName, segmentedItemClassName } from "../segmented";
import { PageHeader } from "../page-header";
import { AttentionCard } from "./attention-card";
import { ConnectorsCard } from "./connectors-card";
import { DashboardSkeleton } from "./dashboard-skeleton";
import {
  formatCount,
  formatCurrency,
  formatPercent,
  formatSeconds,
} from "@/lib/format";
import { successRate } from "./success-rate";
import { MemoryCard } from "./memory-card";
import { SessionListCard } from "./session-list-card";
import { SessionsChart } from "./sessions-chart";
import { SetupChecklist, setupSteps } from "./setup-checklist";
import { type Delta, StatTile } from "./stat-tile";
import { TriggerTable } from "./trigger-table";
import type { DashboardRange, Overview } from "./types";

const RANGES: { value: DashboardRange; label: string }[] = [
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
];

const HIDDEN_SETUP_KEY = "dashboard-setup-hidden";
const REFRESH_INTERVAL_MS = 30_000;
const ACTIVE_REFRESH_INTERVAL_MS = 5_000;

function readHiddenSetup(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const value: unknown = JSON.parse(
      window.localStorage.getItem(HIDDEN_SETUP_KEY) ?? "[]",
    );
    return Array.isArray(value)
      ? value.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

function percentDelta(current: number, previous: number): Delta | null {
  if (!previous) return null;
  const change = (current - previous) / previous;
  const rounded = Math.round(change * 100);
  return {
    label: `${rounded > 0 ? "+" : ""}${rounded}%`,
    direction: rounded === 0 ? "flat" : rounded > 0 ? "up" : "down",
    tone: "neutral",
  };
}

function KpiRow({ overview }: { overview: Overview }) {
  const { current, previous, series, range } = overview;
  const period = `vs previous ${range.days} days`;
  const rate = successRate(current);
  const previousRate = successRate(previous);
  const points =
    rate !== null && previousRate !== null
      ? Math.round((rate - previousRate) * 100)
      : null;
  const medianChange =
    current.medianSeconds !== null && previous.medianSeconds
      ? percentDelta(current.medianSeconds, previous.medianSeconds)
      : null;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <StatTile
        label="Sessions"
        value={formatCount(current.sessions)}
        delta={percentDelta(current.sessions, previous.sessions)}
        caption={period}
        trend={series.map(
          (day) => day.succeeded + day.failed + day.cancelled + day.active,
        )}
      />
      <StatTile
        label="Success rate"
        value={rate === null ? "—" : formatPercent(rate)}
        delta={
          points === null
            ? null
            : {
                label: `${points > 0 ? "+" : ""}${points} pts`,
                direction: points === 0 ? "flat" : points > 0 ? "up" : "down",
                tone: points > 0 ? "good" : "bad",
              }
        }
        caption={
          rate === null
            ? "No finished sessions"
            : `${formatCount(current.failed)} failed, ${formatCount(current.cancelled)} stopped`
        }
      />
      <StatTile
        label="Spend"
        value={formatCurrency(current.spend)}
        delta={percentDelta(current.spend, previous.spend)}
        caption={`${formatCount(current.inputTokens + current.outputTokens)} tokens`}
        trend={series.map((day) => day.spend)}
      />
      <StatTile
        label="Median time to result"
        value={
          current.medianSeconds === null
            ? "—"
            : formatSeconds(current.medianSeconds)
        }
        delta={
          medianChange && {
            ...medianChange,
            tone: medianChange.direction === "down" ? "good" : "bad",
          }
        }
        caption="for successful sessions"
      />
    </div>
  );
}

function toRange(value: string | null): DashboardRange {
  return RANGES.find((item) => item.value === value)?.value ?? "7d";
}

export function DashboardView() {
  const range = toRange(useSearchParams().get("range"));
  const [timeZone] = useState(
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
  );
  const [hiddenSetup, setHiddenSetup] = useState(readHiddenSetup);

  const overview = api.dashboard.overview.useQuery(
    { range, timeZone },
    {
      placeholderData: keepPreviousData,
      refetchInterval: (query) =>
        query.state.data?.active.length
          ? ACTIVE_REFRESH_INTERVAL_MS
          : REFRESH_INTERVAL_MS,
    },
  );

  const changeRange = (next: DashboardRange) => {
    window.history.replaceState(
      null,
      "",
      next === "7d"
        ? window.location.pathname
        : `?${new URLSearchParams({ range: next })}`,
    );
  };

  const hideSetup = (workspaceId: string) => {
    const next = [...new Set([...hiddenSetup, workspaceId])];
    setHiddenSetup(next);
    try {
      window.localStorage.setItem(HIDDEN_SETUP_KEY, JSON.stringify(next));
    } catch {}
  };

  const data = overview.data;
  const hasSession = data?.setup.hasSession ?? false;

  const header = (
    <PageHeader
      title="Dashboard"
      description="What Clandestine is working on across your workspace, and how it's going."
      action={
        hasSession && (
          <ToggleGroup
            type="single"
            spacing={0.5}
            value={range}
            aria-label="Date range"
            className={cn(segmentedClassName, "w-full sm:w-72")}
            onValueChange={(value) => {
              if (value) changeRange(toRange(value));
            }}
          >
            {RANGES.map(({ value, label }) => (
              <ToggleGroupItem
                key={value}
                value={value}
                className={segmentedItemClassName}
              >
                {label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        )
      }
    />
  );

  if (overview.isPending) {
    return (
      <>
        {header}
        <DashboardSkeleton />
      </>
    );
  }

  if (overview.error && !data) {
    return (
      <>
        {header}
        <div className="border-destructive/30 bg-destructive/10 text-destructive flex flex-col gap-3 rounded-lg border p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          {getErrorMessage(overview.error, "Couldn't load the dashboard.")}
          <Button
            variant="outline"
            size="sm"
            className="cursor-pointer self-start sm:self-auto"
            loading={overview.isRefetching}
            onClick={() => overview.refetch()}
          >
            Try again
          </Button>
        </div>
      </>
    );
  }

  if (!data) return header;

  const { workspaceId } = data;
  const setupDone = setupSteps(data.setup).every((step) => step.done);
  const showSetup =
    !setupDone && (!hasSession || !hiddenSetup.includes(workspaceId));
  const now = overview.dataUpdatedAt;

  if (!hasSession) {
    return (
      <>
        {header}
        <SetupChecklist setup={data.setup} role={data.role} />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ConnectorsCard connectors={data.connectors} role={data.role} />
          <MemoryCard memory={data.memory} />
        </div>
      </>
    );
  }

  return (
    <>
      {header}
      <div
        className={cn(
          "flex flex-col gap-4 pb-6 transition-opacity duration-150",
          overview.isPlaceholderData && "opacity-60",
        )}
      >
        {showSetup && (
          <SetupChecklist
            setup={data.setup}
            role={data.role}
            onDismiss={() => hideSetup(workspaceId)}
          />
        )}
        <KpiRow overview={data} />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="min-w-0 lg:col-span-2">
            <SessionsChart series={data.series} days={data.range.days} />
          </div>
          <div className="flex min-w-0 flex-col gap-4">
            <AttentionCard overview={data} />
            <SessionListCard
              title="Running now"
              sessions={data.active}
              empty="Nothing's running right now."
              now={now}
            />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="min-w-0 lg:col-span-2">
            <TriggerTable
              triggers={data.byTrigger}
              other={data.otherTriggers}
            />
          </div>
          <ConnectorsCard connectors={data.connectors} role={data.role} />
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="min-w-0 lg:col-span-2">
            <SessionListCard
              title="Recent sessions"
              description="The latest sessions that finished."
              sessions={data.recent}
              empty="No sessions have finished yet."
              now={now}
            />
          </div>
          <MemoryCard memory={data.memory} />
        </div>
      </div>
    </>
  );
}
