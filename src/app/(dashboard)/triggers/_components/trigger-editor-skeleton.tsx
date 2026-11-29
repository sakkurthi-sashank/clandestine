import { Skeleton } from "@/components/ui/skeleton";

export function TriggerEditorSkeleton() {
  return (
    <div
      className="flex flex-col gap-8"
      aria-busy="true"
      aria-label="Loading trigger"
    >
      <div className="flex flex-col gap-4">
        <Skeleton className="h-8 w-24" />
        <div className="flex items-start gap-3">
          <Skeleton className="size-10 shrink-0 rounded-lg" />
          <div className="flex flex-1 flex-col gap-2 pt-1">
            <Skeleton className="h-6 w-56" />
            <Skeleton className="h-4 w-80 max-w-full" />
          </div>
        </div>
      </div>
      {[2, 3, 4].map((lines, section) => (
        <div key={section} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-72 max-w-full" />
          </div>
          <div className="bg-card flex flex-col gap-3 rounded-xl border p-4">
            {Array.from({ length: lines }, (_, line) => (
              <Skeleton key={line} className="h-8 w-full" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
