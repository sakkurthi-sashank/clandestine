import { format, isSameYear, isToday, isYesterday } from "date-fns";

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

export function formatDuration(start: Date, end: Date | null) {
  if (!end) return null;

  const seconds = Math.round((end.getTime() - start.getTime()) / 1000);
  if (seconds < 1) return null;
  if (seconds < 60) return `${seconds}s`;

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ${seconds % 60}s`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

function formatDay(date: Date, now: number) {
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
        label: formatDay(item.createdAt, now),
        items: [item],
      });
  }

  return groups;
}
