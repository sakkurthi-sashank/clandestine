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
import { CONNECTORS, type ConnectorId } from "@/lib/connectors";
import { getErrorMessage } from "@/lib/errors";
import { api } from "@/trpc/react";

export function StopSessionDialog({
  workspaceId,
  session,
  open,
  onOpenChange,
}: {
  workspaceId: string;
  session: { id: string; title: string; connector: ConnectorId | null };
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const utils = api.useUtils();
  const stop = api.sessions.cancel.useMutation({
    onSuccess: async () => {
      onOpenChange(false);
      toast.success("Session stopped");
      await Promise.all([
        utils.sessions.invalidate(),
        utils.dashboard.invalidate(),
      ]);
    },
    onError: (error) =>
      toast.error(getErrorMessage(error, "Couldn't stop the session.")),
  });
  const where = session.connector
    ? CONNECTORS[session.connector].name
    : "the thread";

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Stop this session?</AlertDialogTitle>
          <AlertDialogDescription>
            The agent stops right away and its sandbox is deleted. Clandestine
            replies in {where} that you stopped it. Changes it already pushed
            stay where they are.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={stop.isPending}>
            Keep running
          </AlertDialogCancel>
          <Button
            variant="destructive"
            loading={stop.isPending}
            onClick={() => stop.mutate({ workspaceId, id: session.id })}
          >
            Stop session
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
