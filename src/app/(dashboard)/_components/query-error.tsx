"use client";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { getErrorMessage } from "@/lib/errors";

export function QueryError({
  query,
  message,
}: {
  query: { error: unknown; isRefetching: boolean; refetch: () => unknown };
  message: string;
}) {
  return (
    <Alert
      variant="destructive"
      className="border-destructive/30 bg-destructive/10 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <AlertDescription>
        {getErrorMessage(query.error, message)}
      </AlertDescription>
      <Button
        variant="outline"
        size="sm"
        className="self-start sm:self-auto"
        loading={query.isRefetching}
        onClick={() => void query.refetch()}
      >
        Try again
      </Button>
    </Alert>
  );
}
