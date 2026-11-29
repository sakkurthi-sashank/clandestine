import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

export function Note({
  icon: Icon,
  className,
  children,
}: {
  icon: LucideIcon;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <p
      className={cn(
        "text-muted-foreground flex gap-2 text-xs leading-5",
        className,
      )}
    >
      <Icon className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.75} />
      <span>{children}</span>
    </p>
  );
}
