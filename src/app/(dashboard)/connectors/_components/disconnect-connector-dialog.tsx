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

export function DisconnectConnectorDialog({
  id,
  workspaceId,
  accountName,
  open,
  onOpenChange,
  onDisconnected,
}: {
  id: ConnectorId;
  workspaceId: string;
  accountName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDisconnected: () => void;
}) {
  const utils = api.useUtils();
  const { name, accessSettings } = CONNECTORS[id];

  const disconnect = api.connectors.disconnect.useMutation({
    onSuccess: async ({ revoked }) => {
      onDisconnected();
      if (revoked) {
        toast.success(`${name} disconnected`);
      } else {
        toast.warning(`${name} disconnected`, {
          description: `We deleted the stored tokens but couldn't confirm ${name} revoked access. You can remove Clandestine in ${accessSettings}.`,
        });
      }
      await Promise.all([
        utils.connectors.list.invalidate(),
        utils.triggers.list.invalidate(),
        utils.dashboard.invalidate(),
      ]);
    },
    onError: (error) =>
      toast.error(getErrorMessage(error, `Couldn't disconnect ${name}.`)),
  });

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Disconnect {name}?</AlertDialogTitle>
          <AlertDialogDescription>
            Clandestine will lose access to {accountName} right away, and the
            stored tokens will be deleted. An owner or admin can reconnect at
            any time.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel
            className="cursor-pointer"
            disabled={disconnect.isPending}
          >
            Cancel
          </AlertDialogCancel>
          <Button
            variant="destructive"
            className="cursor-pointer"
            loading={disconnect.isPending}
            onClick={() => disconnect.mutate({ workspaceId, connector: id })}
          >
            Disconnect {name}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
