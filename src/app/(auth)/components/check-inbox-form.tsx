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

export function CheckInboxForm({
  className,
  email,
  ...props
}: React.ComponentProps<"div"> & { email?: string }) {
  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card className="border-0 bg-transparent shadow-none">
        <CardHeader className="gap-1 text-left">
          <CardTitle className="text-2xl font-semibold">
            Check your inbox
          </CardTitle>
          <CardDescription>
            {email ? (
              <>
                We&apos;ve sent a magic sign-in link to{" "}
                <span className="text-foreground font-medium">{email}</span>.
                Please check your inbox and click the link to continue.
              </>
            ) : (
              <>
                We&apos;ve sent a magic sign-in link to your email address.
                Please check your inbox and click the link to continue.
              </>
            )}
          </CardDescription>
        </CardHeader>

        <CardContent>
          <div className="flex flex-col gap-4">
            <div className="bg-muted rounded-lg p-4 text-sm">
              <p className="mb-2 font-medium">Next steps:</p>
              <ol className="text-muted-foreground flex list-inside list-decimal flex-col gap-1">
                <li>Check your email inbox</li>
                <li>Click the magic sign-in link</li>
                <li>Continue to your account</li>
              </ol>
            </div>

            <Field>
              <Link href="/signin" className="w-full">
                <Button type="button" className="w-full">
                  Back to Sign In
                </Button>
              </Link>
              <FieldDescription className="text-center">
                Didn&apos;t receive the email? Check your spam folder or{" "}
                <Link
                  href="/signin"
                  className="hover:text-primary underline underline-offset-4"
                >
                  try again
                </Link>
                .
              </FieldDescription>
            </Field>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
