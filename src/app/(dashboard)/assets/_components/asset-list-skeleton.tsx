"use client";

import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function AssetListSkeleton() {
  return (
    <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }).map((_, index) => (
        <Card
          key={index}
          size="sm"
          className="data-[size=sm]:gap-0 data-[size=sm]:py-0"
        >
          <Skeleton className="aspect-video w-full rounded-none" />
          <div className="flex items-center gap-2 p-3">
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-4/5" />
              <Skeleton className="h-3 w-28" />
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Skeleton className="size-8 rounded-md" />
              <Skeleton className="size-8 rounded-md" />
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}
