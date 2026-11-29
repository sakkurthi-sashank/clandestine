import { cn } from "@/lib/utils";

const WIDTH = 96;
const HEIGHT = 28;
const INSET = 4;

export function Sparkline({
  values,
  className,
}: {
  values: number[];
  className?: string;
}) {
  if (values.length < 2 || values.every((value) => value === 0)) return null;

  const max = Math.max(...values, 1);
  const step = (WIDTH - INSET * 2) / (values.length - 1);
  const points = values.map((value, index) => ({
    x: INSET + index * step,
    y: HEIGHT - INSET - (value / max) * (HEIGHT - INSET * 2),
  }));
  const last = points[points.length - 1]!;

  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className={cn("h-7 w-24 shrink-0 overflow-visible", className)}
    >
      <polyline
        points={points.map(({ x, y }) => `${x},${y}`).join(" ")}
        fill="none"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-muted-foreground/40"
      />
      <circle
        cx={last.x}
        cy={last.y}
        r={4}
        strokeWidth={2}
        className="fill-chart-good stroke-card"
      />
    </svg>
  );
}
