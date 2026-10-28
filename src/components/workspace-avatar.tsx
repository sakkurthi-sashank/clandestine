import { cn } from "@/lib/utils";

function hueFor(seed: string) {
  let hue = 0;
  for (const char of seed) hue = (hue * 31 + char.charCodeAt(0)) % 360;
  return hue;
}

export function WorkspaceAvatar({
  id,
  name,
  className,
}: {
  id: string;
  name: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-6 shrink-0 items-center justify-center rounded-md text-xs font-semibold text-white select-none",
        className,
      )}
      style={{ backgroundColor: `oklch(0.55 0.11 ${hueFor(id)})` }}
    >
      {name.trim().charAt(0).toUpperCase() || "W"}
    </span>
  );
}
