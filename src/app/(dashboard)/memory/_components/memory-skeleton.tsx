import { Skeleton } from "@/components/ui/skeleton";

export function MemorySkeleton() {
  return (
    <div
      className="flex flex-col gap-5"
      aria-busy="true"
      aria-label="Loading memories"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-9 w-full sm:w-64" />
      </div>
      <Skeleton className="h-5 w-3/4" />
      <div className="bg-card divide-y overflow-hidden rounded-xl border">
        {Array.from({ length: 4 }, (_, row) => (
          <div key={row} className="flex items-start gap-5 px-5 py-5">
            <div className="flex flex-1 flex-col gap-3">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
            <Skeleton className="size-8 rounded-md" />
          </div>
        ))}
      </div>
    </div>
  );
}
