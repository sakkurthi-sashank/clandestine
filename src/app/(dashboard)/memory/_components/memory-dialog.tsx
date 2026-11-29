"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { FieldLabelWithCount } from "@/components/field-label-with-count";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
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
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { getErrorMessage } from "@/lib/errors";
import {
  MEMORY_MAX_LENGTH,
  type MemoryInput,
  memoryInputSchema,
} from "@/lib/memory";
import { api } from "@/trpc/react";

import type { Memory } from "./types";

export function MemoryDialog({
  workspaceId,
  memory,
  open,
  onOpenChange,
  onCreated,
}: {
  workspaceId: string;
  memory: Memory | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
}) {
  const utils = api.useUtils();
  const suggested = memory?.status === "SUGGESTED";
  const [scope, setScope] = useState(memory?.repository ? "repository" : "all");
  const form = useForm<MemoryInput>({
    resolver: zodResolver(memoryInputSchema),
    defaultValues: {
      content: memory?.content ?? "",
      repository: memory?.repository ?? "",
    },
  });
  const content = useWatch({ control: form.control, name: "content" });
  const onSuccess = async (message: string) => {
    onOpenChange(false);
    toast.success(message);
    await Promise.all([
      utils.memory.list.invalidate(),
      utils.dashboard.invalidate(),
    ]);
  };
  const onError = (error: unknown) => {
    form.setError("root", {
      message: getErrorMessage(error, "Couldn't save the memory."),
    });
    void utils.memory.list.invalidate();
  };
  const create = api.memory.create.useMutation({
    onSuccess: async () => {
      onCreated();
      await onSuccess("Memory saved");
    },
    onError,
  });
  const update = api.memory.update.useMutation({
    onSuccess: () =>
      onSuccess(suggested ? "Suggestion updated" : "Memory updated"),
    onError,
  });
  const saving = create.isPending || update.isPending;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!saving) onOpenChange(next);
      }}
    >
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <form
          noValidate
          className="flex flex-col gap-6"
          onSubmit={form.handleSubmit((values) => {
            if (scope === "repository" && !values.repository) {
              form.setError(
                "repository",
                { message: "Enter a repository in owner/name format." },
                { shouldFocus: true },
              );
              return;
            }
            form.clearErrors("root");
            if (memory) update.mutate({ workspaceId, id: memory.id, values });
            else create.mutate({ workspaceId, values });
          })}
        >
          <DialogHeader>
            <DialogTitle>
              {suggested
                ? "Edit suggestion"
                : memory
                  ? "Edit memory"
                  : "Add memory"}
            </DialogTitle>
            <DialogDescription>
              {suggested
                ? "Refine this suggestion. It won’t be used until you save it from Suggestions."
                : "Save a preference, convention, or decision for future sessions."}
            </DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Controller
              name="content"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabelWithCount
                    htmlFor="memory-content"
                    count={content.length}
                    max={MEMORY_MAX_LENGTH}
                  >
                    What should Clandestine remember?
                  </FieldLabelWithCount>
                  <Textarea
                    {...field}
                    id="memory-content"
                    rows={5}
                    maxLength={MEMORY_MAX_LENGTH}
                    autoFocus
                    placeholder="Use pnpm for all packages in this workspace."
                    disabled={saving}
                    aria-invalid={fieldState.invalid}
                    aria-describedby={
                      fieldState.invalid ? "memory-content-error" : undefined
                    }
                  />
                  {fieldState.invalid && (
                    <FieldError
                      id="memory-content-error"
                      errors={[fieldState.error]}
                    />
                  )}
                </Field>
              )}
            />
            <Field>
              <FieldLabel htmlFor="memory-scope">Applies to</FieldLabel>
              <Select
                value={scope}
                disabled={saving}
                onValueChange={(value) => {
                  setScope(value);
                  form.clearErrors("repository");
                  if (value === "all") form.setValue("repository", "");
                }}
              >
                <SelectTrigger
                  id="memory-scope"
                  className="w-full cursor-pointer"
                  aria-describedby="memory-scope-description"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="all" className="cursor-pointer">
                      All repositories
                    </SelectItem>
                    <SelectItem value="repository" className="cursor-pointer">
                      A specific repository
                    </SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
              <FieldDescription id="memory-scope-description">
                {scope === "all"
                  ? "Shared context for this workspace."
                  : "Context for work in this repository."}
              </FieldDescription>
            </Field>
            {scope === "repository" && (
              <Controller
                name="repository"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="memory-repository">
                      Repository
                    </FieldLabel>
                    <Input
                      {...field}
                      id="memory-repository"
                      placeholder="owner/repository"
                      autoComplete="off"
                      spellCheck={false}
                      disabled={saving}
                      aria-invalid={fieldState.invalid}
                      aria-describedby={
                        fieldState.invalid
                          ? "memory-repository-error"
                          : undefined
                      }
                    />
                    {fieldState.invalid && (
                      <FieldError
                        id="memory-repository-error"
                        errors={[fieldState.error]}
                      />
                    )}
                  </Field>
                )}
              />
            )}
            {form.formState.errors.root && (
              <FieldError errors={[form.formState.errors.root]} />
            )}
          </FieldGroup>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="cursor-pointer"
              disabled={saving}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" className="cursor-pointer" loading={saving}>
              {memory ? "Save changes" : "Save memory"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
