"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  AngryIcon,
  BugIcon,
  FrownIcon,
  LaughIcon,
  LightbulbIcon,
  MehIcon,
  MessageCircleIcon,
  SmileIcon,
  SparklesIcon,
} from "lucide-react";
import { Controller, useForm, useWatch } from "react-hook-form";

import { FieldLabelWithCount } from "@/components/field-label-with-count";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { FeedbackCategory } from "@/generated/prisma/enums";
import { getErrorMessage } from "@/lib/errors";
import {
  FEEDBACK_MESSAGE_MAX_LENGTH,
  feedbackSchema,
  type FeedbackInput,
} from "@/lib/schemas/feedback";
import { api } from "@/trpc/react";

const CATEGORIES = [
  {
    value: FeedbackCategory.BUG,
    label: "Bug",
    icon: BugIcon,
    placeholder: "What happened, and what did you expect instead?",
  },
  {
    value: FeedbackCategory.FEATURE,
    label: "Feature request",
    icon: LightbulbIcon,
    placeholder: "What would you like to see, and what problem would it solve?",
  },
  {
    value: FeedbackCategory.IMPROVEMENT,
    label: "Improvement",
    icon: SparklesIcon,
    placeholder: "What could work better, and how?",
  },
  {
    value: FeedbackCategory.OTHER,
    label: "Other",
    icon: MessageCircleIcon,
    placeholder: "Tell us what's on your mind.",
  },
];

const RATINGS = [
  { value: 1, label: "Very poor", icon: AngryIcon },
  { value: 2, label: "Poor", icon: FrownIcon },
  { value: 3, label: "Okay", icon: MehIcon },
  { value: 4, label: "Good", icon: SmileIcon },
  { value: 5, label: "Excellent", icon: LaughIcon },
];

export function FeedbackForm({ onSuccess }: { onSuccess: () => void }) {
  const form = useForm<FeedbackInput>({
    resolver: zodResolver(feedbackSchema),
    defaultValues: {
      rating: null,
      message: "",
      allowContact: true,
    },
  });
  const createFeedback = api.feedback.create.useMutation({ onSuccess });

  const [categoryValue, ratingValue] = useWatch({
    control: form.control,
    name: ["category", "rating"],
  });
  const category = CATEGORIES.find(({ value }) => value === categoryValue);
  const rating = RATINGS.find(({ value }) => value === ratingValue);

  return (
    <form
      onSubmit={form.handleSubmit((values) => createFeedback.mutate(values))}
      noValidate
    >
      <FieldGroup>
        <Controller
          name="category"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldTitle id="feedback-category">
                What&apos;s this about?
              </FieldTitle>
              <ToggleGroup
                type="single"
                variant="outline"
                spacing={2}
                className="flex-wrap"
                aria-labelledby="feedback-category"
                aria-invalid={fieldState.invalid}
                value={field.value ?? ""}
                onValueChange={(value) => value && field.onChange(value)}
              >
                {CATEGORIES.map(({ value, label, icon: Icon }) => (
                  <ToggleGroupItem key={value} value={value}>
                    <Icon data-icon="inline-start" />
                    {label}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <Controller
          name="rating"
          control={form.control}
          render={({ field }) => (
            <Field>
              <FieldTitle id="feedback-rating">
                How would you rate your experience?
                <span className="text-muted-foreground font-normal">
                  Optional
                </span>
              </FieldTitle>
              <div className="flex items-center gap-3">
                <ToggleGroup
                  type="single"
                  variant="outline"
                  spacing={2}
                  aria-labelledby="feedback-rating"
                  value={field.value?.toString() ?? ""}
                  onValueChange={(value) =>
                    field.onChange(value ? Number(value) : null)
                  }
                >
                  {RATINGS.map(({ value, label, icon: Icon }) => (
                    <ToggleGroupItem
                      key={value}
                      value={value.toString()}
                      aria-label={label}
                    >
                      <Icon />
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
                {rating && (
                  <span className="text-muted-foreground text-sm">
                    {rating.label}
                  </span>
                )}
              </div>
            </Field>
          )}
        />

        <Controller
          name="message"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabelWithCount
                htmlFor="feedback-message"
                count={field.value.length}
                max={FEEDBACK_MESSAGE_MAX_LENGTH}
              >
                Your feedback
              </FieldLabelWithCount>
              <Textarea
                {...field}
                id="feedback-message"
                rows={6}
                maxLength={FEEDBACK_MESSAGE_MAX_LENGTH}
                placeholder={
                  category?.placeholder ?? "Tell us what's on your mind."
                }
                aria-invalid={fieldState.invalid}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <Controller
          name="allowContact"
          control={form.control}
          render={({ field }) => (
            <Field orientation="horizontal">
              <Checkbox
                id="feedback-allow-contact"
                checked={field.value}
                onCheckedChange={(checked) => field.onChange(checked === true)}
              />
              <FieldLabel
                htmlFor="feedback-allow-contact"
                className="font-normal"
              >
                You can contact me about this feedback
              </FieldLabel>
            </Field>
          )}
        />

        {createFeedback.error && (
          <FieldError>
            {getErrorMessage(
              createFeedback.error,
              "We couldn't send your feedback. Please try again.",
            )}
          </FieldError>
        )}

        <Field orientation="horizontal">
          <Button type="submit" loading={createFeedback.isPending}>
            Send feedback
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
}
