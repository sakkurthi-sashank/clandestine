import { TRPCClientError } from "@trpc/client";
import type { AppRouter } from "@/server/api/root";

function isTRPCClientError(
  error: unknown,
): error is TRPCClientError<AppRouter> {
  return error instanceof TRPCClientError;
}

export function getErrorMessage(error: unknown, fallback: string) {
  if (
    isTRPCClientError(error) &&
    error.data &&
    error.data.code !== "INTERNAL_SERVER_ERROR" &&
    !error.data.zodError
  ) {
    return error.message;
  }

  return fallback;
}
