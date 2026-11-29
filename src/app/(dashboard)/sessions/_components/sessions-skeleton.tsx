import { Skeleton } from "@/components/ui/skeleton";

export function SessionsSkeleton() {
  return (
    <div
      className="bg-card divide-y overflow-hidden rounded-xl border"
      aria-busy="true"
      aria-label="Loading sessions"
    >
      {Array.from({ length: 5 }, (_, row) => (
        <div key={row} className="flex items-center gap-3 px-4 py-3">
          <Skeleton className="size-8 shrink-0 rounded-full" />
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex h-5 items-center">
              <Skeleton className="h-3.5 w-56 max-w-full" />
            </div>
            <div className="flex h-5 items-center">
              <Skeleton className="h-3 w-72 max-w-full" />
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-end">
            <div className="flex h-5 items-center">
              <Skeleton className="h-3 w-10" />
            </div>
            <div className="flex h-5 items-center">
              <Skeleton className="h-3 w-16" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
