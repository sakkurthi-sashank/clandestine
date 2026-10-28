"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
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
import { api } from "@/trpc/react";

export function DeleteWorkspaceDialog({
  workspace,
  open,
  onOpenChange,
}: {
  workspace: { id: string; name: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const utils = api.useUtils();
  const [confirmation, setConfirmation] = useState("");

  const remove = api.workspace.delete.useMutation({
    onSuccess: async () => {
      onOpenChange(false);
      toast.success(`${workspace.name} was deleted`);
      router.push("/");
      await utils.invalidate();
    },
    onError: (error) =>
      toast.error(getErrorMessage(error, "Couldn't delete the workspace.")),
  });

  const confirmed = confirmation.trim() === workspace.name.trim();

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setConfirmation("");
        onOpenChange(next);
      }}
    >
      <AlertDialogContent>
        <form
          className="contents"
          onSubmit={(event) => {
            event.preventDefault();
            if (confirmed) remove.mutate({ workspaceId: workspace.id });
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {workspace.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes the workspace and its pending
              invitations, and removes everyone from it. This can&apos;t be
              undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Field>
            <FieldLabel htmlFor="delete-workspace-confirmation">
              <span>
                Type <span className="font-semibold">{workspace.name}</span> to
                confirm
              </span>
            </FieldLabel>
            <Input
              id="delete-workspace-confirmation"
              value={confirmation}
              autoComplete="off"
              autoFocus
              disabled={remove.isPending}
              onChange={(event) => setConfirmation(event.target.value)}
            />
          </Field>
          <AlertDialogFooter>
            <AlertDialogCancel type="button" disabled={remove.isPending}>
              Cancel
            </AlertDialogCancel>
            <Button
              type="submit"
              variant="destructive"
              disabled={!confirmed}
              loading={remove.isPending}
            >
              Delete workspace
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
