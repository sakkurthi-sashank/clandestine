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
  const suggested = memory?.status === "SUGGESTED";
  const remove = api.memory.delete.useMutation({
    onSuccess: async () => {
      onOpenChange(false);
      toast.success(suggested ? "Suggestion dismissed" : "Memory deleted");
      await utils.memory.list.invalidate();
      await utils.dashboard.invalidate();
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, "Couldn't delete the memory."));
      void utils.memory.list.invalidate();
    },
  });

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!remove.isPending) onOpenChange(next);
      }}
    >
      <AlertDialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle>
            {suggested ? "Dismiss this suggestion?" : "Delete this memory?"}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {suggested
              ? "This suggestion will be removed without being saved. This can’t be undone."
              : "This memory will be removed for everyone in the workspace. Future sessions won’t use it. This can’t be undone."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {memory && (
          <p className="bg-muted/40 text-muted-foreground max-h-48 overflow-y-auto rounded-md border px-3 py-2 text-[13px] leading-5 wrap-anywhere whitespace-pre-line">
            {memory.content}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={remove.isPending}>
            Cancel
          </AlertDialogCancel>
          <Button
            variant="destructive"
            className="cursor-pointer"
            loading={remove.isPending}
            onClick={() =>
              memory && remove.mutate({ workspaceId, id: memory.id })
            }
          >
            {suggested ? "Dismiss suggestion" : "Delete memory"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
