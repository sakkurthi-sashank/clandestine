"use client";

import { zodResolver } from "@hookform/resolvers/zod";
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
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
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
}: {
  workspaceId: string;
  memory: Memory | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const utils = api.useUtils();
  const form = useForm<MemoryInput>({
    resolver: zodResolver(memoryInputSchema),
    values: {
      content: memory?.content ?? "",
      repository: memory?.repository ?? "",
    },
  });
  const content = useWatch({ control: form.control, name: "content" });

  const onSuccess = async (message: string) => {
    onOpenChange(false);
    form.reset();
    toast.success(message);
    await utils.memory.list.invalidate();
    await utils.dashboard.invalidate();
  };
  const onError = (error: unknown) =>
    form.setError("content", {
      message: getErrorMessage(error, "Couldn't save the memory."),
    });

  const create = api.memory.create.useMutation({
    onSuccess: () => onSuccess("Clandestine will remember that"),
    onError,
  });
  const update = api.memory.update.useMutation({
    onSuccess: () => onSuccess("Memory updated"),
    onError,
  });
  const saving = create.isPending || update.isPending;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) form.reset();
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <form
          noValidate
          className="flex flex-col gap-5"
          onSubmit={form.handleSubmit((values) =>
            memory
              ? update.mutate({ workspaceId, id: memory.id, values })
              : create.mutate({ workspaceId, values }),
          )}
        >
          <DialogHeader>
            <DialogTitle>{memory ? "Edit memory" : "Add a memory"}</DialogTitle>
            <DialogDescription>
              One fact, preference or decision Clandestine should keep in mind
              in every session.
            </DialogDescription>
          </DialogHeader>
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
                  rows={4}
                  maxLength={MEMORY_MAX_LENGTH}
                  autoFocus
                  placeholder="We use pnpm, never npm. Run pnpm typecheck before opening a pull request."
                  disabled={saving}
                  aria-invalid={fieldState.invalid}
                  className="text-[13px] leading-5"
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
          <Controller
            name="repository"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="memory-repository">Repository</FieldLabel>
                <Input
                  {...field}
                  id="memory-repository"
                  placeholder="Every repository"
                  autoComplete="off"
                  spellCheck={false}
                  disabled={saving}
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid ? (
                  <FieldError errors={[fieldState.error]} />
                ) : (
                  <FieldDescription className="text-[13px]">
                    Optional. Add one like acme/web to use it only there.
                  </FieldDescription>
                )}
              </Field>
            )}
          />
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
              {memory ? "Save" : "Remember"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
