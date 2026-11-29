import { Skeleton } from "@/components/ui/skeleton";

function CardSkeleton({
  rows,
  className,
}: {
  rows: number;
  className?: string;
}) {
  return (
    <div
      className={`bg-card flex flex-col gap-3 rounded-xl border p-4 ${className ?? ""}`}
    >
      <Skeleton className="h-4 w-28" />
      {Array.from({ length: rows }, (_, row) => (
        <Skeleton key={row} className="h-8 w-full" />
      ))}
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div
      className="flex flex-col gap-4"
      aria-busy="true"
      aria-label="Loading dashboard"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="bg-card flex flex-col gap-3 rounded-xl border p-4"
          >
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="h-7 w-24" />
            <Skeleton className="h-3 w-32 max-w-full" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="bg-card flex flex-col gap-4 rounded-xl border p-4 lg:col-span-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-56 w-full" />
        </div>
        <CardSkeleton rows={4} />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <CardSkeleton rows={4} className="lg:col-span-2" />
        <CardSkeleton rows={3} />
      </div>
    </div>
  );
}
