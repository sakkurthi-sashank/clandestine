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
  FieldSeparator,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import * as z from "zod";
import Link from "next/link";
import { GoogleIcon } from "@/components/ui/icons/google";
import { env } from "@/env";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { getErrorMessage } from "@/lib/errors";
import React from "react";
import { MailIcon } from "lucide-react";

const formSchema = z.object({
  email: z.email("Invalid email."),
  password: z
    .string()
    .min(1, { message: "Password is required." })
    .max(128, { message: "Invalid Email or password." }),
});

export function SignInForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const router = useRouter();
  const [isLoading, setIsLoading] = React.useState(false);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    mode: "onSubmit",
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const signInWithGoogle = async () => {
    setIsLoading(true);
    try {
      await authClient.signIn.social({
        provider: "google",
        callbackURL: env.NEXT_PUBLIC_BASE_URL,
      });
    } catch (error) {
      form.setError("root", {
        message: getErrorMessage(
          error,
          "Couldn't reach the sign-in server. Please try again.",
        ),
      });
    } finally {
      setIsLoading(false);
    }
  };

  const signInWithEmail = async (data: z.infer<typeof formSchema>) => {
    setIsLoading(true);
    try {
      const response = await authClient.signIn.email({
        email: data.email,
        password: data.password,
        callbackURL: env.NEXT_PUBLIC_BASE_URL,
        rememberMe: true,
      });

      if (response.data?.user) {
        router.push("/");
        return;
      }

      if (response.error?.code === "EMAIL_NOT_VERIFIED") {
        router.push(
          `/verify-email?${new URLSearchParams({ email: data.email })}`,
        );
        return;
      }

      if (response.error) {
        form.setError("root", {
          message:
            response.error.message ??
            "An error occurred during sign in. Please try again.",
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card className="border-0 bg-transparent shadow-none">
        <CardHeader className="gap-1 text-left">
          <CardTitle className="text-2xl font-semibold">
            Sign in to your account
          </CardTitle>
          <CardDescription>Choose a sign-in method.</CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={form.handleSubmit(signInWithEmail)} noValidate>
            <FieldGroup>
              <FieldGroup className="gap-3">
                <Field>
                  <Button
                    variant="outline"
                    type="button"
                    onClick={signInWithGoogle}
                    className="relative w-full px-12 text-center has-data-[icon=inline-start]:px-12 [&_[data-icon=inline-start]]:absolute [&_[data-icon=inline-start]]:left-4"
                    disabled={isLoading}
                  >
                    <GoogleIcon data-icon="inline-start" />
                    Sign in with Google
                  </Button>
                </Field>
                <Field>
                  <Button
                    variant="outline"
                    type="button"
                    className="relative w-full px-12 text-center has-data-[icon=inline-start]:px-12 [&_[data-icon=inline-start]]:absolute [&_[data-icon=inline-start]]:left-4"
                    disabled={isLoading}
                    onClick={() => router.push("/signin/link")}
                  >
                    <MailIcon data-icon="inline-start" />
                    Use a sign-in link
                  </Button>
                </Field>
              </FieldGroup>

              <FieldSeparator className="*:data-[slot=field-separator-content]:bg-background">
                Or sign in with password
              </FieldSeparator>

              <div className="flex flex-col gap-3">
                <Controller
                  name="email"
                  control={form.control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor="form-email">
                        Email address
                      </FieldLabel>
                      <Input
                        {...field}
                        id="form-email"
                        type="email"
                        aria-invalid={fieldState.invalid}
                        placeholder="example@email.com"
                        autoComplete="email"
                        disabled={isLoading}
                      />
                      {fieldState.invalid && (
                        <FieldError errors={[fieldState.error]} />
                      )}
                    </Field>
                  )}
                />

                <Controller
                  name="password"
                  control={form.control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <div className="flex items-center justify-between gap-3">
                        <FieldLabel htmlFor="form-password">
                          Password
                        </FieldLabel>
                        <Link
                          href="/forgot-password"
                          className="text-foreground hover:text-primary shrink-0 text-sm underline-offset-4 hover:underline"
                        >
                          Forgot password?
                        </Link>
                      </div>
                      <Input
                        {...field}
                        id="form-password"
                        type="password"
                        aria-invalid={fieldState.invalid}
                        placeholder="Enter your password"
                        autoComplete="current-password"
                        disabled={isLoading}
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
                  <Button type="submit" className="w-full" loading={isLoading}>
                    Sign in
                  </Button>
                  <FieldDescription className="text-center">
                    New here?{" "}
                    <Link
                      href="/signup"
                      className="hover:text-primary underline underline-offset-4"
                    >
                      Create an account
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
