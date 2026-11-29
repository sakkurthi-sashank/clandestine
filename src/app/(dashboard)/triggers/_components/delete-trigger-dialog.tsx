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

export function DeleteTriggerDialog({
  workspaceId,
  trigger,
  open,
  onOpenChange,
}: {
  workspaceId: string;
  trigger: { id: string; name: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const utils = api.useUtils();
  const [confirmation, setConfirmation] = useState("");

  const remove = api.triggers.delete.useMutation({
    onSuccess: async () => {
      onOpenChange(false);
      toast.success(`${trigger.name} was deleted`);
      router.push("/triggers");
      await utils.triggers.list.invalidate();
    },
    onError: (error) =>
      toast.error(getErrorMessage(error, "Couldn't delete the trigger.")),
  });

  const confirmed = confirmation.trim() === trigger.name.trim();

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
            if (confirmed) remove.mutate({ workspaceId, id: trigger.id });
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {trigger.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              It stops starting sessions right away. Sessions it already started
              keep running and stay in Sessions. This can&apos;t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Field>
            <FieldLabel htmlFor="delete-trigger-confirmation">
              <span>
                Type <span className="font-semibold">{trigger.name}</span> to
                confirm
              </span>
            </FieldLabel>
            <Input
              id="delete-trigger-confirmation"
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
              Delete trigger
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
