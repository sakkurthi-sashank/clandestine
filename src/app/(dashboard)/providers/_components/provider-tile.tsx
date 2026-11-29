import { cn } from "@/lib/utils";

export function ProviderTile({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      aria-hidden
      className={cn(
        "bg-background flex size-9 shrink-0 items-center justify-center rounded-lg border [&_svg]:size-4",
        className,
      )}
      {...props}
    />
  );
}
