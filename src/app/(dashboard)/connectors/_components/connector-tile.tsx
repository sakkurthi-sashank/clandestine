import { cn } from "@/lib/utils";

export function ConnectorTile({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "bg-background flex size-10 shrink-0 items-center justify-center rounded-lg border [&_svg]:size-5",
        className,
      )}
      {...props}
    />
  );
}
