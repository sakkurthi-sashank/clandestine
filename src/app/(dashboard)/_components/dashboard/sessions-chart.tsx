"use client";

import {
  BanIcon,
  CircleCheckIcon,
  CircleXIcon,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from "recharts";

import { ChartContainer, ChartTooltip } from "@/components/ui/chart";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

import {
  segmentedClassName,
  segmentedItemClassName,
} from "../../providers/_components/segmented";
import { formatCount, formatCurrency, formatDay } from "./format";
import type { DaySeries } from "./types";

type OutcomeKey = "succeeded" | "failed" | "cancelled";

const OUTCOMES: {
  key: OutcomeKey;
  label: string;
  color: string;
  icon: LucideIcon;
}[] = [
  {
    key: "succeeded",
    label: "Succeeded",
    color: "var(--chart-good)",
    icon: CircleCheckIcon,
  },
  {
    key: "failed",
    label: "Failed",
    color: "var(--chart-bad)",
    icon: CircleXIcon,
  },
  {
    key: "cancelled",
    label: "Stopped",
    color: "var(--chart-neutral)",
    icon: BanIcon,
  },
];

const KEYS = OUTCOMES.map(({ key }) => key);
const GAP = 2;
const RADIUS = 4;
const CHART_CONFIG = Object.fromEntries(
  OUTCOMES.map(({ key, label, color }) => [key, { label, color }]),
);

type ShapeProps = {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  fill?: string;
  payload?: DaySeries;
};

function topRoundedPath(x: number, y: number, width: number, height: number) {
  const r = Math.min(RADIUS, width / 2, height);
  return `M${x},${y + height}V${y + r}Q${x},${y} ${x + r},${y}H${x + width - r}Q${x + width},${y} ${x + width},${y + r}V${y + height}Z`;
}

function segment(key: OutcomeKey) {
  function Segment({
    x = 0,
    y = 0,
    width = 0,
    height = 0,
    fill,
    payload,
  }: ShapeProps) {
    if (!payload || height <= 0) return <g />;
    const index = KEYS.indexOf(key);
    const below = KEYS.slice(0, index).some((other) => payload[other] > 0);
    const above = KEYS.slice(index + 1).some((other) => payload[other] > 0);
    const visible = below ? Math.max(height - GAP, 1) : height;

    return above ? (
      <rect x={x} y={y} width={width} height={visible} fill={fill} />
    ) : (
      <path d={topRoundedPath(x, y, width, visible)} fill={fill} />
    );
  }
  return Segment;
}

type TooltipEntry = { dataKey?: unknown; value?: unknown };

function ChartTooltipBody({
  active,
  payload,
  label,
  days,
  metric,
}: {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: unknown;
  days: number;
  metric: "sessions" | "spend";
}) {
  if (!active || !payload?.length || typeof label !== "string") return null;
  const value = (key: string) =>
    Number(payload.find((entry) => entry.dataKey === key)?.value ?? 0);

  return (
    <div className="bg-popover text-popover-foreground grid min-w-36 gap-1.5 rounded-lg border px-2.5 py-2 text-xs shadow-lg">
      <p className="text-muted-foreground font-medium">
        {formatDay(label, days)}
      </p>
      {metric === "spend" ? (
        <div className="flex items-center gap-2">
          <span aria-hidden className="bg-chart-good h-0.5 w-3 rounded-full" />
          <span className="font-semibold tabular-nums">
            {formatCurrency(value("spend"))}
          </span>
          <span className="text-muted-foreground">spent</span>
        </div>
      ) : (
        OUTCOMES.map(({ key, label: name, color }) => (
          <div key={key} className="flex items-center gap-2">
            <span
              aria-hidden
              className="h-0.5 w-3 rounded-full"
              style={{ backgroundColor: color }}
            />
            <span className="font-semibold tabular-nums">
              {formatCount(value(key))}
            </span>
            <span className="text-muted-foreground">{name.toLowerCase()}</span>
          </div>
        ))
      )}
    </div>
  );
}

export function SessionsChart({
  series,
  days,
}: {
  series: DaySeries[];
  days: number;
}) {
  const [metric, setMetric] = useState<"sessions" | "spend">("sessions");
  const totals = Object.fromEntries(
    OUTCOMES.map(({ key }) => [
      key,
      series.reduce((total, day) => total + day[key], 0),
    ]),
  ) as Record<OutcomeKey, number>;
  const spend = series.reduce((total, day) => total + day.spend, 0);
  const empty =
    metric === "spend" ? spend === 0 : KEYS.every((key) => totals[key] === 0);

  const axis = {
    tickLine: false,
    axisLine: false,
    tickMargin: 8,
  } as const;

  return (
    <section
      aria-labelledby="dashboard-sessions-chart"
      className="bg-card flex h-full min-w-0 flex-col gap-4 rounded-xl border p-4"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-1">
          <h2 id="dashboard-sessions-chart" className="text-sm font-medium">
            {metric === "spend" ? "Spend" : "Sessions"}
          </h2>
          <p className="text-muted-foreground text-[13px]">
            {metric === "spend"
              ? "What sessions started each day cost, as reported by the agent."
              : "Sessions started each day, by how they ended."}
          </p>
        </div>
        <ToggleGroup
          type="single"
          spacing={0.5}
          value={metric}
          aria-label="Metric"
          className={`${segmentedClassName} w-full shrink-0 sm:w-48`}
          onValueChange={(value) => {
            if (value === "sessions" || value === "spend") setMetric(value);
          }}
        >
          <ToggleGroupItem value="sessions" className={segmentedItemClassName}>
            Sessions
          </ToggleGroupItem>
          <ToggleGroupItem value="spend" className={segmentedItemClassName}>
            Spend
          </ToggleGroupItem>
        </ToggleGroup>
      </div>

      {metric === "sessions" && (
        <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-[13px]">
          {OUTCOMES.map(({ key, label, color, icon: Icon }) => (
            <li key={key} className="flex items-center gap-1.5">
              <span
                aria-hidden
                className="size-2.5 rounded-[3px]"
                style={{ backgroundColor: color }}
              />
              <Icon
                aria-hidden
                strokeWidth={1.75}
                className="text-muted-foreground size-3.5"
              />
              <span className="text-muted-foreground">{label}</span>
              <span className="font-medium tabular-nums">
                {formatCount(totals[key])}
              </span>
            </li>
          ))}
        </ul>
      )}

      {empty ? (
        <div className="text-muted-foreground flex min-h-56 flex-1 items-center justify-center rounded-lg border border-dashed text-[13px]">
          {metric === "spend"
            ? "No spend reported in this period."
            : "No sessions finished in this period."}
        </div>
      ) : (
        <ChartContainer
          config={CHART_CONFIG}
          className="aspect-auto min-h-56 w-full flex-1"
          aria-hidden
        >
          {metric === "spend" ? (
            <AreaChart
              data={series}
              margin={{ top: 8, right: 4, left: 0, bottom: 0 }}
            >
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="day"
                {...axis}
                minTickGap={24}
                tickFormatter={(day: string) => formatDay(day, days)}
              />
              <YAxis
                {...axis}
                width={56}
                tickFormatter={(value: number) => formatCurrency(value)}
              />
              <ChartTooltip
                cursor={{ stroke: "var(--border)", strokeWidth: 1 }}
                content={<ChartTooltipBody days={days} metric="spend" />}
              />
              <Area
                dataKey="spend"
                type="linear"
                stroke="var(--chart-good)"
                strokeWidth={2}
                fill="var(--chart-good)"
                fillOpacity={0.1}
                activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--card)" }}
              />
            </AreaChart>
          ) : (
            <BarChart
              data={series}
              margin={{ top: 8, right: 4, left: 0, bottom: 0 }}
            >
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="day"
                {...axis}
                minTickGap={24}
                tickFormatter={(day: string) => formatDay(day, days)}
              />
              <YAxis {...axis} width={32} allowDecimals={false} />
              <ChartTooltip
                cursor={{ fill: "var(--muted)", opacity: 0.6, stroke: "none" }}
                content={<ChartTooltipBody days={days} metric="sessions" />}
              />
              {OUTCOMES.map(({ key, color }) => (
                <Bar
                  key={key}
                  dataKey={key}
                  stackId="outcome"
                  fill={color}
                  maxBarSize={24}
                  shape={segment(key)}
                  isAnimationActive={false}
                />
              ))}
            </BarChart>
          )}
        </ChartContainer>
      )}

      <table className="sr-only">
        <caption>
          {metric === "spend" ? "Spend per day" : "Sessions per day by outcome"}
        </caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            {metric === "spend" ? (
              <th scope="col">Spend</th>
            ) : (
              OUTCOMES.map(({ key, label }) => (
                <th key={key} scope="col">
                  {label}
                </th>
              ))
            )}
          </tr>
        </thead>
        <tbody>
          {series.map((day) => (
            <tr key={day.day}>
              <th scope="row">{formatDay(day.day, days)}</th>
              {metric === "spend" ? (
                <td>{formatCurrency(day.spend)}</td>
              ) : (
                OUTCOMES.map(({ key }) => <td key={key}>{day[key]}</td>)
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
