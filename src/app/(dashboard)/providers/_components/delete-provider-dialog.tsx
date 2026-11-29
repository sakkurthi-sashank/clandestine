"use client";

import { useId, useRef, useState } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { getErrorMessage } from "@/lib/errors";
import { AGENTS, PROVIDER_METHODS } from "@/lib/providers";
import { api } from "@/trpc/react";

import type { Provider } from "./types";

function DeleteForm({
  workspaceId,
  provider,
  onDeleted,
}: {
  workspaceId: string;
  provider: Provider;
  onDeleted: () => void;
}) {
  const id = useId();
  const utils = api.useUtils();
  const [confirmation, setConfirmation] = useState("");
  const agent = AGENTS[provider.agent];
  const { issuer } = PROVIDER_METHODS[provider.method];

  const remove = api.providers.delete.useMutation({
    onSuccess: async ({ promoted }) => {
      onDeleted();
      toast.success(`${provider.name} deleted`, {
        description: promoted
          ? `${promoted} is now the default for ${agent.name}.`
          : undefined,
      });
      await Promise.all([
        utils.providers.list.invalidate(),
        utils.triggers.list.invalidate(),
        utils.dashboard.invalidate(),
      ]);
    },
    onError: (error) =>
      toast.error(getErrorMessage(error, "Couldn't delete the provider.")),
  });

  const confirmed = confirmation.trim() === provider.name;

  return (
    <form
      className="contents"
      onSubmit={(event) => {
        event.preventDefault();
        if (confirmed) remove.mutate({ workspaceId, id: provider.id });
      }}
    >
      <AlertDialogHeader>
        <AlertDialogTitle>Delete {provider.name}?</AlertDialogTitle>
        <AlertDialogDescription>
          Sessions can&apos;t use it any more, and its stored credentials are
          deleted right away. The key itself stays valid, so revoke it in{" "}
          {issuer} if you no longer need it.
        </AlertDialogDescription>
      </AlertDialogHeader>
      <Field className="gap-2">
        <FieldLabel htmlFor={id}>
          <span>
            Type <span className="font-semibold">{provider.name}</span> to
            confirm
          </span>
        </FieldLabel>
        <Input
          id={id}
          value={confirmation}
          autoComplete="off"
          disabled={remove.isPending}
          onChange={(event) => setConfirmation(event.target.value)}
        />
      </Field>
      <AlertDialogFooter>
        <AlertDialogCancel
          type="button"
          className="cursor-pointer"
          disabled={remove.isPending}
        >
          Cancel
        </AlertDialogCancel>
        <Button
          type="submit"
          variant="destructive"
          className="cursor-pointer"
          disabled={!confirmed}
          loading={remove.isPending}
        >
          Delete provider
        </Button>
      </AlertDialogFooter>
    </form>
  );
}

export function DeleteProviderDialog({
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
  const contentRef = useRef<HTMLDivElement>(null);

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent
        ref={contentRef}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          contentRef.current?.querySelector("input")?.focus();
        }}
      >
        {provider && (
          <DeleteForm
            workspaceId={workspaceId}
            provider={provider}
            onDeleted={() => onOpenChange(false)}
          />
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
