import { Skeleton } from "@/components/ui/skeleton";

export function ActivitySkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div
      className="flex flex-col"
      aria-busy="true"
      aria-label="Loading activity"
    >
      <div className="flex h-8 items-center">
        <Skeleton className="h-3 w-12" />
      </div>
      <div className="bg-card divide-y overflow-hidden rounded-xl border">
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="flex items-center gap-3 px-4 py-3">
            <Skeleton className="size-8 shrink-0 rounded-full" />
            <div className="flex flex-1 flex-col gap-0.5">
              <div className="flex h-5 items-center">
                <Skeleton className="h-3.5 w-1/3" />
              </div>
              <div className="flex h-5 items-center">
                <Skeleton className="h-3.5 w-2/3" />
              </div>
            </div>
            <div className="flex flex-col items-end gap-0.5">
              <div className="flex h-5 items-center">
                <Skeleton className="h-3 w-14" />
              </div>
              <div className="flex h-5 items-center">
                <Skeleton className="h-3 w-16" />
              </div>
            </div>
            <span aria-hidden className="hidden size-4 shrink-0 sm:block" />
          </div>
        ))}
      </div>
    </div>
  );
}
