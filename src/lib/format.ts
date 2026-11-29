import { format, isSameYear, isToday, isYesterday } from "date-fns";

const compact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

export function formatCount(value: number) {
  return value < 10_000 ? value.toLocaleString("en-US") : compact.format(value);
}

export function formatCurrency(value: number) {
  if (value === 0) return "$0";
  if (value < 0.01) return "<$0.01";
  if (value >= 1000) return `$${compact.format(value)}`;
  return `$${value.toFixed(2)}`;
}

export function formatPercent(value: number) {
  return `${Math.round(value * 100)}%`;
}

export function formatSeconds(seconds: number) {
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

export function formatDuration(start: Date, end: Date | null) {
  if (!end) return null;

  const seconds = Math.round((end.getTime() - start.getTime()) / 1000);
  if (seconds < 1) return null;
  if (seconds < 60) return `${seconds}s`;

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ${seconds % 60}s`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

export function formatTime(date: Date, now: number) {
  if (!isToday(date)) return format(date, "h:mm a");

  const minutes = Math.floor((now - date.getTime()) / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  return `${Math.floor(minutes / 60)}h ago`;
}

export function formatTimestamp(date: Date) {
  return format(date, "MMM d, yyyy 'at' h:mm:ss a");
}

export function formatDay(day: string, days: number) {
  return new Date(`${day}T00:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(days <= 7 && { weekday: "short" }),
  });
}

function dayHeading(date: Date, now: number) {
  if (isToday(date)) return "Today";
  if (isYesterday(date)) return "Yesterday";
  return format(date, isSameYear(date, now) ? "EEEE, MMM d" : "MMM d, yyyy");
}

export function groupByDay<T extends { createdAt: Date }>(
  items: T[],
  now: number,
) {
  const groups: { key: string; label: string; items: T[] }[] = [];

  for (const item of items) {
    const key = format(item.createdAt, "yyyy-MM-dd");
    const group = groups.at(-1);

    if (group?.key === key) group.items.push(item);
    else
      groups.push({
        key,
        label: dayHeading(item.createdAt, now),
        items: [item],
      });
  }

  return groups;
}
