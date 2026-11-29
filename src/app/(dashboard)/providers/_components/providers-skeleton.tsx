import { Skeleton } from "@/components/ui/skeleton";

export function ProvidersSkeleton() {
  return (
    <div
      className="flex flex-col gap-6"
      aria-busy="true"
      aria-label="Loading providers"
    >
      {[2, 1].map((rows, section) => (
        <div key={section} className="flex flex-col gap-2">
          <div className="flex h-8 items-center gap-2">
            <Skeleton className="size-4 rounded-sm" />
            <Skeleton className="h-3.5 w-24" />
          </div>
          <div className="bg-card divide-y overflow-hidden rounded-xl border">
            {Array.from({ length: rows }, (_, row) => (
              <div key={row} className="flex items-center gap-3 px-4 py-3">
                <Skeleton className="size-9 shrink-0 rounded-lg" />
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex h-5 items-center">
                    <Skeleton className="h-3.5 w-32" />
                  </div>
                  <div className="flex h-5 items-center">
                    <Skeleton className="h-3 w-64 max-w-full" />
                  </div>
                </div>
                <div className="flex h-8 w-8 shrink-0 items-center justify-center sm:w-28 sm:justify-start sm:px-2">
                  <Skeleton className="size-3.5 rounded-full sm:h-3.5 sm:w-16 sm:rounded-md" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
