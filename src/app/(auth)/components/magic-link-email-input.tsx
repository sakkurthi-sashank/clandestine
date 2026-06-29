"use client";

import { Button } from "@/components/ui/button";
import { Field, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { env } from "@/env";
import { authClient } from "@/lib/auth-client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import * as z from "zod";

const magicLinkSchema = z.object({
  email: z.email("Invalid email."),
});

type MagicLinkEmailInputProps = {
  disabled?: boolean;
};

export function MagicLinkEmailInput({
  disabled = false,
}: MagicLinkEmailInputProps) {
  const router = useRouter();

  const form = useForm<z.infer<typeof magicLinkSchema>>({
    resolver: zodResolver(magicLinkSchema),
    mode: "onSubmit",
    defaultValues: {
      email: "",
    },
  });

  const sendMagicLink = form.handleSubmit(async (data) => {
    const name = data.email.split("@")[0] ?? data.email;

    const response = await authClient.signIn.magicLink({
      email: data.email,
      name,
      callbackURL: env.NEXT_PUBLIC_BASE_URL,
    });

    if (response.data?.status) {
      router.push(`/check-inbox?email=${encodeURIComponent(data.email)}`);
      return;
    }

    if (response.error) {
      form.setError("root", {
        message:
          response.error.message ??
          "An error occurred while sending the magic link. Please try again.",
      });
    }
  });

  return (
    <Controller
      name="email"
      control={form.control}
      render={({ field, fieldState }) => (
        <Field
          data-invalid={fieldState.invalid || !!form.formState.errors.root}
        >
          <div className="flex items-center gap-2">
            <Input
              {...field}
              type="email"
              aria-label="Email address"
              aria-invalid={fieldState.invalid || !!form.formState.errors.root}
              placeholder="Enter your email"
              autoComplete="email"
              disabled={disabled || form.formState.isSubmitting}
              onChange={(event) => {
                field.onChange(event);
                form.clearErrors("root");
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  void sendMagicLink();
                }
              }}
            />
            <Button
              type="button"
              className="shrink-0"
              onClick={() => void sendMagicLink()}
              disabled={disabled || form.formState.isSubmitting}
            >
              {form.formState.isSubmitting ? (
                <Loader2Icon
                  data-icon="inline-start"
                  className="animate-spin"
                />
              ) : null}
              Send link
            </Button>
          </div>
          {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          {form.formState.errors.root && (
            <FieldError errors={[form.formState.errors.root]} />
          )}
        </Field>
      )}
    />
  );
}
