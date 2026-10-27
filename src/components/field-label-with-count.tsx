import { FieldLabel } from "@/components/ui/field";

export function FieldLabelWithCount({
  htmlFor,
  children,
  count,
  max,
}: {
  htmlFor: string;
  children: React.ReactNode;
  count: number;
  max: number;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <FieldLabel htmlFor={htmlFor}>{children}</FieldLabel>
      <span className="text-muted-foreground text-xs tabular-nums">
        {count}/{max}
      </span>
    </div>
  );
}
