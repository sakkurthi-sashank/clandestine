import { Skeleton } from "@/components/ui/skeleton";

export function MemorySkeleton() {
  return (
    <div
      className="flex flex-col gap-4"
      aria-busy="true"
      aria-label="Loading memory"
    >
      <Skeleton className="h-9 w-full sm:w-80" />
      <div className="bg-card divide-y overflow-hidden rounded-xl border">
        {Array.from({ length: 4 }, (_, row) => (
          <div key={row} className="flex items-start gap-3 px-4 py-3">
            <Skeleton className="size-8 shrink-0 rounded-md" />
            <div className="flex flex-1 flex-col gap-2 pt-1">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
