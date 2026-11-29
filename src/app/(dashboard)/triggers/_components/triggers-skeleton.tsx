import { Skeleton } from "@/components/ui/skeleton";

export function TriggersSkeleton() {
  return (
    <div
      className="flex flex-col gap-6"
      aria-busy="true"
      aria-label="Loading triggers"
    >
      {[4, 1].map((rows, section) => (
        <div key={section} className="flex flex-col gap-2">
          <div className="flex h-8 items-center">
            <Skeleton className="h-3.5 w-20" />
          </div>
          <div className="bg-card divide-y overflow-hidden rounded-xl border">
            {Array.from({ length: rows }, (_, row) => (
              <div key={row} className="flex items-center gap-3 px-4 py-3">
                <Skeleton className="size-9 shrink-0 rounded-lg" />
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex h-5 items-center">
                    <Skeleton className="h-3.5 w-40" />
                  </div>
                  <div className="flex h-5 items-center">
                    <Skeleton className="h-3 w-72 max-w-full" />
                  </div>
                </div>
                <Skeleton className="hidden h-3 w-20 sm:block" />
                <Skeleton className="h-[18px] w-8 rounded-full" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
