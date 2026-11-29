"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useId } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { getErrorMessage } from "@/lib/errors";
import { PROVIDER_NAME_MAX_LENGTH, providerNameSchema } from "@/lib/providers";
import { api } from "@/trpc/react";

import type { Provider } from "./types";

const schema = z.object({ name: providerNameSchema });

function RenameForm({
  workspaceId,
  provider,
  onRenamed,
}: {
  workspaceId: string;
  provider: Provider;
  onRenamed: () => void;
}) {
  const id = useId();
  const utils = api.useUtils();
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { name: provider.name },
  });

  const rename = api.providers.rename.useMutation({
    onSuccess: async (_, { name }) => {
      onRenamed();
      toast.success(`Renamed to ${name}`);
      await Promise.all([
        utils.providers.list.invalidate(),
        utils.triggers.list.invalidate(),
      ]);
    },
    onError: (error) =>
      form.setError("name", {
        message: getErrorMessage(error, "Couldn't rename the provider."),
      }),
  });

  return (
    <form
      noValidate
      className="contents"
      onSubmit={form.handleSubmit(({ name }) =>
        name === provider.name
          ? onRenamed()
          : rename.mutate({ workspaceId, id: provider.id, name }),
      )}
    >
      <DialogHeader>
        <DialogTitle>Rename provider</DialogTitle>
        <DialogDescription>
          The name people see when they pick a provider for a session.
        </DialogDescription>
      </DialogHeader>
      <Controller
        name="name"
        control={form.control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid} className="gap-2">
            <FieldLabel htmlFor={id}>Name</FieldLabel>
            <Input
              {...field}
              id={id}
              autoComplete="off"
              autoFocus
              maxLength={PROVIDER_NAME_MAX_LENGTH}
              disabled={rename.isPending}
              aria-invalid={fieldState.invalid}
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />
      <DialogFooter>
        <DialogClose asChild>
          <Button
            type="button"
            variant="outline"
            className="cursor-pointer"
            disabled={rename.isPending}
          >
            Cancel
          </Button>
        </DialogClose>
        <Button
          type="submit"
          className="cursor-pointer"
          loading={rename.isPending}
        >
          Save
        </Button>
      </DialogFooter>
    </form>
  );
}

export function RenameProviderDialog({
  workspaceId,
  provider,
  open,
  onOpenChange,
}: {
  workspaceId: string;
  provider: Provider | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {provider && (
          <RenameForm
            workspaceId={workspaceId}
            provider={provider}
            onRenamed={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
