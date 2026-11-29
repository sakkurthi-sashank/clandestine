"use client";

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
import { getErrorMessage } from "@/lib/errors";
import type { BuiltinTriggerKey } from "@/lib/triggers";
import { api } from "@/trpc/react";

export function ResetTriggerDialog({
  workspaceId,
  trigger,
  open,
  onOpenChange,
}: {
  workspaceId: string;
  trigger: { key: BuiltinTriggerKey; name: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const utils = api.useUtils();
  const reset = api.triggers.reset.useMutation({
    onSuccess: async () => {
      onOpenChange(false);
      toast.success(`${trigger.name} is back to its defaults`);
      await utils.triggers.list.invalidate();
    },
    onError: (error) =>
      toast.error(getErrorMessage(error, "Couldn't reset the trigger.")),
  });

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Reset {trigger.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            Its conditions, additional instructions and settings go back to the
            defaults. Whether it&apos;s on or off stays the same.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={reset.isPending}>
            Cancel
          </AlertDialogCancel>
          <Button
            loading={reset.isPending}
            onClick={() => reset.mutate({ workspaceId, key: trigger.key })}
          >
            Reset to default
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
