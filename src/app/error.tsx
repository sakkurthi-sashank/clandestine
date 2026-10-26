"use client";

import { useEffect } from "react";
import Link from "next/link";
import { TriangleAlertIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/error-state";
import { getErrorMessage } from "@/lib/errors";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <ErrorState
      icon={TriangleAlertIcon}
      title="Something went wrong"
      description={getErrorMessage(
        error,
        "An unexpected error occurred while loading this page. Please try again.",
      )}
      code={error.digest && `Reference: ${error.digest}`}
    >
      <Button onClick={reset}>Try again</Button>
      <Button variant="outline" asChild>
        <Link href="/">Go home</Link>
      </Button>
    </ErrorState>
  );
}
