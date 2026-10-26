import Link from "next/link";
import { ShieldAlertIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/error-state";
import { getAuthError } from "@/lib/auth-errors";

export default async function AuthErrorPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    error_description?: string;
    state?: string;
  }>;
}) {
  const params = await searchParams;

  return (
    <ErrorState icon={ShieldAlertIcon} {...getAuthError(params)}>
      <Button asChild>
        <Link href="/signin">Back to sign in</Link>
      </Button>
    </ErrorState>
  );
}
