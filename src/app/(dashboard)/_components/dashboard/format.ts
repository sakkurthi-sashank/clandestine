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

export function formatSeconds(seconds: number) {
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

export function formatPercent(value: number) {
  return `${Math.round(value * 100)}%`;
}

export function successRate({
  succeeded,
  failed,
}: {
  succeeded: number;
  failed: number;
}) {
  const finished = succeeded + failed;
  return finished ? succeeded / finished : null;
}

export function formatDay(day: string, days: number) {
  const date = new Date(`${day}T00:00:00`);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(days <= 7 && { weekday: "short" }),
  });
}
