"use client";

import { useRouter } from "next/navigation";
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
import { api } from "@/trpc/react";

export function LeaveWorkspaceDialog({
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

  const leave = api.workspace.leave.useMutation({
    onSuccess: async () => {
      onOpenChange(false);
      toast.success(`You left ${workspace.name}`);
      router.push("/");
      await utils.invalidate();
    },
    onError: (error) =>
      toast.error(getErrorMessage(error, "Couldn't leave the workspace.")),
  });

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Leave {workspace.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            You&apos;ll lose access right away. To come back, someone in the
            workspace will need to invite you again.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={leave.isPending}>
            Cancel
          </AlertDialogCancel>
          <Button
            variant="destructive"
            loading={leave.isPending}
            onClick={() => leave.mutate({ workspaceId: workspace.id })}
          >
            Leave workspace
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
