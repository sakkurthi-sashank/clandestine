import Link from "next/link";
import { FileQuestionIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/error-state";

export default function NotFound() {
  return (
    <ErrorState
      icon={FileQuestionIcon}
      title="Page not found"
      description="The page you're looking for doesn't exist or has been moved."
      code="404"
    >
      <Button asChild>
        <Link href="/">Go home</Link>
      </Button>
    </ErrorState>
  );
}
