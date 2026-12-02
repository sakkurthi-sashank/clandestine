"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowUpRightIcon,
  ChevronLeftIcon,
  LockIcon,
  TriangleAlertIcon,
  UploadIcon,
} from "lucide-react";
import { useId, useMemo, useRef } from "react";
import { type Control, Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Note } from "@/components/note";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  AGENTS,
  PROVIDER_METHODS,
  PROVIDER_NAME_MAX_LENGTH,
  type ProviderField,
  type ProviderMethodId,
  isFieldVisible,
  providerNameSchema,
  providerValuesSchema,
} from "@/lib/providers";

import { SecretInput } from "./secret-input";
import {
  segmentedClassName,
  segmentedItemClassName,
} from "../../../_components/segmented";

const MAX_UPLOAD_BYTES = 20_000;

export type ProviderFormValues = {
  name: string;
  makeDefault: boolean;
  values: Record<string, string>;
};

function UploadButton({
  accept,
  label,
  onLoad,
}: {
  accept: string;
  label: string;
  onLoad: (text: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="xs"
        className="text-muted-foreground -my-1 cursor-pointer"
        onClick={() => inputRef.current?.click()}
      >
        <UploadIcon strokeWidth={1.75} />
        Upload file
      </Button>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        aria-label={`Upload ${label.toLowerCase()}`}
        className="sr-only"
        tabIndex={-1}
        onChange={async (event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          if (file.size > MAX_UPLOAD_BYTES) {
            toast.error("That file is too large. Paste the key instead.");
            return;
          }
          onLoad(await file.text());
        }}
      />
    </>
  );
}

function ProviderFieldControl({
  field,
  control,
  disabled,
  placeholder,
}: {
  field: ProviderField;
  control: Control<ProviderFormValues>;
  disabled: boolean;
  placeholder?: string;
}) {
  const id = useId();

  return (
    <Controller
      name={`values.${field.name}`}
      control={control}
      render={({ field: input, fieldState }) => (
        <Field data-invalid={fieldState.invalid} className="gap-2">
          <div className="flex min-h-5 items-center justify-between gap-2">
            <FieldLabel htmlFor={id} id={`${id}-label`}>
              {field.label}
              {field.optional && (
                <span className="text-muted-foreground font-normal">
                  Optional
                </span>
              )}
            </FieldLabel>
            {field.upload && (
              <UploadButton
                accept={field.upload}
                label={field.label}
                onLoad={(text) => input.onChange(text.trim())}
              />
            )}
          </div>

          {field.type === "choice" ? (
            <ToggleGroup
              type="single"
              spacing={0.5}
              value={input.value}
              disabled={disabled}
              aria-labelledby={`${id}-label`}
              className={segmentedClassName}
              onValueChange={(value) => value && input.onChange(value)}
            >
              {field.options?.map((option) => (
                <ToggleGroupItem
                  key={option.value}
                  value={option.value}
                  className={segmentedItemClassName}
                >
                  {option.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          ) : field.type === "multiline" ? (
            <Textarea
              {...input}
              id={id}
              placeholder={placeholder ?? field.placeholder}
              disabled={disabled}
              spellCheck={false}
              autoComplete="off"
              aria-invalid={fieldState.invalid}
              className="h-36 resize-none font-mono text-xs leading-5 md:text-xs"
            />
          ) : field.secret ? (
            <SecretInput
              {...input}
              id={id}
              placeholder={placeholder ?? field.placeholder}
              disabled={disabled}
              aria-invalid={fieldState.invalid}
            />
          ) : (
            <Input
              {...input}
              id={id}
              placeholder={field.placeholder}
              disabled={disabled}
              spellCheck={false}
              autoComplete="off"
              aria-invalid={fieldState.invalid}
            />
          )}

          {fieldState.invalid ? (
            <FieldError errors={[fieldState.error]} />
          ) : (
            field.description && (
              <FieldDescription>{field.description}</FieldDescription>
            )
          )}
        </Field>
      )}
    />
  );
}

export function ProviderForm({
  method: methodId,
  mode,
  defaultValues,
  secretHint,
  showMakeDefault,
  pending,
  error,
  onBack,
  onSubmit,
}: {
  method: ProviderMethodId;
  mode: "create" | "update";
  defaultValues: ProviderFormValues;
  secretHint?: string;
  showMakeDefault?: boolean;
  pending: boolean;
  error: string | null;
  onBack?: () => void;
  onSubmit: (values: ProviderFormValues) => void;
}) {
  const method = PROVIDER_METHODS[methodId];
  const agent = AGENTS[method.agent];
  const nameId = useId();
  const defaultId = useId();

  const schema = useMemo(
    () =>
      z.object({
        name: mode === "create" ? providerNameSchema : z.string(),
        makeDefault: z.boolean(),
        values: providerValuesSchema(method),
      }),
    [method, mode],
  );

  const form = useForm<z.input<typeof schema>, unknown, ProviderFormValues>({
    resolver: zodResolver(schema),
    defaultValues,
  });
  const values = useWatch({ control: form.control, name: "values" });
  const { icon: AgentIcon } = agent;

  return (
    <form
      noValidate
      className="contents"
      onSubmit={form.handleSubmit(onSubmit)}
    >
      <div className="flex flex-col gap-5 overflow-y-auto p-6">
        <DialogHeader className="gap-1.5">
          <div className="flex items-center gap-2 pr-6">
            {onBack && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="-my-1 -ml-2 cursor-pointer"
                aria-label="Back to sign-in methods"
                disabled={pending}
                onClick={onBack}
              >
                <ChevronLeftIcon strokeWidth={1.75} />
              </Button>
            )}
            <AgentIcon className="size-4 shrink-0" />
            <DialogTitle className="truncate text-base">
              {mode === "create" ? method.name : "Update credentials"}
            </DialogTitle>
          </div>
          <DialogDescription className="leading-6">
            {method.help}{" "}
            <a
              href={method.helpLink.href}
              target="_blank"
              rel="noreferrer"
              className="text-foreground hover:text-primary focus-visible:ring-ring/50 inline-flex cursor-pointer items-center gap-0.5 rounded-sm font-medium transition-colors duration-150 outline-none focus-visible:ring-3"
            >
              {method.helpLink.label}
              <ArrowUpRightIcon className="size-3.5" strokeWidth={1.75} />
            </a>
          </DialogDescription>
        </DialogHeader>

        <FieldGroup className="gap-5">
          {mode === "create" && (
            <Controller
              name="name"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid} className="gap-2">
                  <FieldLabel htmlFor={nameId}>Name</FieldLabel>
                  <Input
                    {...field}
                    id={nameId}
                    autoComplete="off"
                    maxLength={PROVIDER_NAME_MAX_LENGTH}
                    disabled={pending}
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.invalid ? (
                    <FieldError errors={[fieldState.error]} />
                  ) : (
                    <FieldDescription>
                      Shown when you pick a provider for a session.
                    </FieldDescription>
                  )}
                </Field>
              )}
            />
          )}

          {method.fields
            .filter((field) => isFieldVisible(field, values))
            .map((field) => (
              <ProviderFieldControl
                key={field.name}
                field={field}
                control={form.control}
                disabled={pending}
                placeholder={
                  secretHint && field.secret
                    ? `New value to replace ${secretHint}`
                    : undefined
                }
              />
            ))}

          {showMakeDefault && (
            <Controller
              name="makeDefault"
              control={form.control}
              render={({ field }) => (
                <Field orientation="horizontal">
                  <Checkbox
                    id={defaultId}
                    checked={field.value}
                    disabled={pending}
                    className="cursor-pointer"
                    onCheckedChange={(checked) =>
                      field.onChange(checked === true)
                    }
                  />
                  <FieldLabel
                    htmlFor={defaultId}
                    className="cursor-pointer font-normal"
                  >
                    Make this the default for {agent.name}
                  </FieldLabel>
                </Field>
              )}
            />
          )}
        </FieldGroup>

        {error && (
          <Alert variant="destructive" aria-live="polite">
            <TriangleAlertIcon strokeWidth={1.75} />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
      </div>

      <DialogFooter className="bg-muted/40 border-t px-6 py-4 sm:items-center">
        <Note icon={LockIcon} className="sm:mr-auto">
          Encrypted, and never shown again.
        </Note>
        <DialogClose asChild>
          <Button
            type="button"
            variant="outline"
            className="cursor-pointer"
            disabled={pending}
          >
            Cancel
          </Button>
        </DialogClose>
        <Button type="submit" className="cursor-pointer" loading={pending}>
          {pending
            ? "Checking…"
            : mode === "create"
              ? "Add provider"
              : "Save credentials"}
        </Button>
      </DialogFooter>
    </form>
  );
}
