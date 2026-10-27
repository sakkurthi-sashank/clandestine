"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";

import { FieldLabelWithCount } from "@/components/field-label-with-count";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { SupportPriority, SupportTopic } from "@/generated/prisma/enums";
import { getErrorMessage } from "@/lib/errors";
import {
  SUPPORT_MESSAGE_MAX_LENGTH,
  SUPPORT_SUBJECT_MAX_LENGTH,
  supportRequestSchema,
  type SupportRequestInput,
} from "@/lib/schemas/support";
import { api } from "@/trpc/react";

const TOPICS = [
  { value: SupportTopic.ACCOUNT, label: "Account & sign-in" },
  { value: SupportTopic.TECHNICAL, label: "Technical issue" },
  { value: SupportTopic.CONNECTORS, label: "Connectors" },
  { value: SupportTopic.OTHER, label: "Something else" },
];

const PRIORITIES = [
  { value: SupportPriority.LOW, label: "Low" },
  { value: SupportPriority.NORMAL, label: "Normal" },
  { value: SupportPriority.HIGH, label: "High" },
  { value: SupportPriority.URGENT, label: "Urgent" },
];

export function SupportForm({
  onSuccess,
}: {
  onSuccess: (request: SupportRequestInput) => void;
}) {
  const form = useForm<SupportRequestInput>({
    resolver: zodResolver(supportRequestSchema),
    defaultValues: {
      priority: SupportPriority.NORMAL,
      subject: "",
      message: "",
    },
  });
  const createRequest = api.support.create.useMutation({
    onSuccess: (_, request) => onSuccess(request),
  });

  return (
    <form
      onSubmit={form.handleSubmit((values) => createRequest.mutate(values))}
      noValidate
    >
      <FieldGroup>
        <Controller
          name="topic"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="support-topic">Topic</FieldLabel>
              <Select value={field.value ?? ""} onValueChange={field.onChange}>
                <SelectTrigger
                  id="support-topic"
                  aria-invalid={fieldState.invalid}
                  onBlur={field.onBlur}
                >
                  <SelectValue placeholder="Choose a topic" />
                </SelectTrigger>
                <SelectContent>
                  {TOPICS.map(({ value, label }) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <Controller
          name="priority"
          control={form.control}
          render={({ field }) => (
            <Field>
              <FieldTitle id="support-priority">Priority</FieldTitle>
              <ToggleGroup
                type="single"
                variant="outline"
                spacing={2}
                className="flex-wrap"
                aria-labelledby="support-priority"
                value={field.value}
                onValueChange={(value) => value && field.onChange(value)}
              >
                {PRIORITIES.map(({ value, label }) => (
                  <ToggleGroupItem key={value} value={value}>
                    {label}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </Field>
          )}
        />

        <Controller
          name="subject"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabelWithCount
                htmlFor="support-subject"
                count={field.value.length}
                max={SUPPORT_SUBJECT_MAX_LENGTH}
              >
                Subject
              </FieldLabelWithCount>
              <Input
                {...field}
                id="support-subject"
                maxLength={SUPPORT_SUBJECT_MAX_LENGTH}
                placeholder="Briefly describe the issue"
                aria-invalid={fieldState.invalid}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <Controller
          name="message"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabelWithCount
                htmlFor="support-message"
                count={field.value.length}
                max={SUPPORT_MESSAGE_MAX_LENGTH}
              >
                Message
              </FieldLabelWithCount>
              <Textarea
                {...field}
                id="support-message"
                rows={6}
                maxLength={SUPPORT_MESSAGE_MAX_LENGTH}
                placeholder="Include what you were trying to do, what happened, and any steps to reproduce it."
                aria-invalid={fieldState.invalid}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        {createRequest.error && (
          <FieldError>
            {getErrorMessage(
              createRequest.error,
              "We couldn't send your request. Please try again.",
            )}
          </FieldError>
        )}

        <Field orientation="horizontal">
          <Button type="submit" loading={createRequest.isPending}>
            Send request
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
}
