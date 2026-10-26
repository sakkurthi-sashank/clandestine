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
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { env } from "@/env";
import { authClient } from "@/lib/auth-client";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import * as z from "zod";

const magicLinkSchema = z.object({
  email: z.email("Invalid email."),
});

export function MagicLinkEmailForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const router = useRouter();

  const form = useForm<z.infer<typeof magicLinkSchema>>({
    resolver: zodResolver(magicLinkSchema),
    mode: "onSubmit",
    defaultValues: {
      email: "",
    },
  });

  const sendMagicLink = async (data: z.infer<typeof magicLinkSchema>) => {
    const name = data.email.split("@")[0] ?? data.email;

    const response = await authClient.signIn.magicLink({
      email: data.email,
      name,
      callbackURL: env.NEXT_PUBLIC_BASE_URL,
      errorCallbackURL: `${env.NEXT_PUBLIC_BASE_URL}/auth/error`,
    });

    if (response.data?.status) {
      router.push(`/check-inbox?email=${encodeURIComponent(data.email)}`);
      return;
    }

    if (response.error) {
      form.setError("root", {
        message:
          response.error.message ??
          "We couldn't send the sign-in link. Please try again.",
      });
    }
  };

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card className="border-0 bg-transparent shadow-none">
        <CardHeader className="gap-1 text-left">
          <CardTitle className="text-2xl font-semibold">
            Use a sign-in link
          </CardTitle>
          <CardDescription>
            Enter your email and we&apos;ll send a secure link. No password
            needed.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={form.handleSubmit(sendMagicLink)} noValidate>
            <FieldGroup>
              <div className="flex flex-col gap-3">
                <Controller
                  name="email"
                  control={form.control}
                  render={({ field, fieldState }) => (
                    <Field
                      data-invalid={
                        fieldState.invalid || !!form.formState.errors.root
                      }
                    >
                      <FieldLabel htmlFor="magic-link-email">
                        Email address
                      </FieldLabel>
                      <Input
                        {...field}
                        id="magic-link-email"
                        type="email"
                        aria-invalid={
                          fieldState.invalid || !!form.formState.errors.root
                        }
                        placeholder="example@email.com"
                        autoComplete="email"
                        disabled={form.formState.isSubmitting}
                        onChange={(event) => {
                          field.onChange(event);
                          form.clearErrors("root");
                        }}
                      />
                      {fieldState.invalid && (
                        <FieldError errors={[fieldState.error]} />
                      )}
                    </Field>
                  )}
                />

                {form.formState.errors.root && (
                  <FieldError
                    className="text-center"
                    errors={[form.formState.errors.root]}
                  />
                )}

                <Field>
                  <Button
                    type="submit"
                    className="w-full"
                    loading={form.formState.isSubmitting}
                  >
                    Send sign-in link
                  </Button>
                  <FieldDescription className="text-center">
                    Prefer a password?{" "}
                    <Link
                      href="/signin"
                      className="hover:text-primary underline underline-offset-4"
                    >
                      Sign in with password
                    </Link>
                  </FieldDescription>
                </Field>
              </div>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
