"use client";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldDescription } from "@/components/ui/field";
import Link from "next/link";

export function VerifyEmailForm({
  className,
  email,
  ...props
}: React.ComponentProps<"div"> & { email?: string }) {
  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card className="border-0 bg-transparent shadow-none">
        <CardHeader className="gap-1 text-left">
          <CardTitle className="text-2xl font-semibold">
            Verify your email
          </CardTitle>
          <CardDescription>
            {email ? (
              <>
                We&apos;ve sent a verification link to{" "}
                <span className="text-foreground font-medium">{email}</span>.
                Open the email and click the link to verify your account.
              </>
            ) : (
              <>
                We&apos;ve sent a verification link to your email address. Open
                the email and click the link to verify your account.
              </>
            )}
          </CardDescription>
        </CardHeader>

        <CardContent>
          <div className="flex flex-col gap-4">
            <div className="bg-muted flex flex-col gap-2 rounded-lg p-4 text-sm">
              <p className="font-medium">Next steps</p>
              <ol className="text-muted-foreground flex list-inside list-decimal flex-col gap-1">
                <li>Open the latest email</li>
                <li>Click the verification link</li>
                <li>Continue to your account</li>
              </ol>
            </div>

            <Field>
              <Button asChild className="w-full">
                <Link href="/signin">Go to sign in</Link>
              </Button>
              <FieldDescription className="text-center">
                Didn&apos;t receive it? Check spam, or{" "}
                <Link
                  href="/signin"
                  className="hover:text-primary underline underline-offset-4"
                >
                  sign in again
                </Link>{" "}
                to get a new link.
              </FieldDescription>
            </Field>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
