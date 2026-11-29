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
import { api } from "@/trpc/react";

import type { Memory } from "./types";

export function DeleteMemoryDialog({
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
  const remove = api.memory.delete.useMutation({
    onSuccess: async () => {
      onOpenChange(false);
      toast.success("Clandestine forgot that");
      await utils.memory.list.invalidate();
      await utils.dashboard.invalidate();
    },
    onError: (error) =>
      toast.error(getErrorMessage(error, "Couldn't delete the memory.")),
  });

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this memory?</AlertDialogTitle>
          <AlertDialogDescription>
            Sessions that start from now on won&apos;t see it. This can&apos;t
            be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {memory && (
          <p className="bg-muted/40 text-muted-foreground rounded-md border px-3 py-2 text-[13px] leading-5 wrap-break-word whitespace-pre-line">
            {memory.content}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={remove.isPending}>
            Cancel
          </AlertDialogCancel>
          <Button
            variant="destructive"
            loading={remove.isPending}
            onClick={() =>
              memory && remove.mutate({ workspaceId, id: memory.id })
            }
          >
            Delete memory
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
