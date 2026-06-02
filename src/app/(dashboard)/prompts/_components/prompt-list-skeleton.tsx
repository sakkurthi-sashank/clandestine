import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function PromptListSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 3 }).map((_, index) => (
        <Card className="min-h-32 w-full gap-3 rounded-lg py-4" key={index}>
          <CardHeader className="grid-cols-[1fr_auto] gap-3 px-4">
            <Skeleton className="h-5 w-48 max-w-full" />
            <Skeleton className="size-8" />
          </CardHeader>
          <CardContent className="space-y-2 px-4">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-4/5" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
