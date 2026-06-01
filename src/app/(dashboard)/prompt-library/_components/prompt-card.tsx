"use client";

import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { type KeyboardEvent, useState } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { type RouterOutputs } from "@/trpc/react";

type Prompt = RouterOutputs["promptLibrary"]["list"][number];

export function PromptCard({
  prompt,
  isDeleting,
  onEdit,
  onDelete,
}: {
  prompt: Prompt;
  isDeleting: boolean;
  onEdit: (prompt: Prompt) => void;
  onDelete: (id: string) => Promise<void>;
}) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  async function handleDelete() {
    await onDelete(prompt.id);
    setDeleteOpen(false);
  }

  function handleCardKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    setDetailsOpen(true);
  }

  return (
    <>
      <Card
        role="button"
        tabIndex={0}
        aria-label={`View ${prompt.name}`}
        className="min-h-36 w-full cursor-pointer gap-3 py-4"
        onClick={() => setDetailsOpen(true)}
        onKeyDown={handleCardKeyDown}
      >
        <CardHeader>
          <CardTitle className="truncate text-base">{prompt.name}</CardTitle>
          <CardDescription className="text-muted-foreground [display:-webkit-box] overflow-hidden text-sm leading-6 wrap-break-word whitespace-pre-wrap [-webkit-box-orient:vertical] [-webkit-line-clamp:3]">
            {prompt.content}
          </CardDescription>
          <CardAction
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => event.stopPropagation()}
          >
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="size-8">
                  <MoreHorizontal className="size-4" />
                  <span className="sr-only">Open prompt menu</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => onEdit(prompt)}>
                  <Pencil className="size-4" />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem
                  variant="destructive"
                  onClick={() => setDeleteOpen(true)}
                >
                  <Trash2 className="size-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </CardAction>
        </CardHeader>
      </Card>

      <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
        <DialogContent className="overflow-hidden sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{prompt.name}</DialogTitle>
          </DialogHeader>
          <ScrollArea className="bg-muted/40 max-h-[56vh] rounded-lg">
            <div className="text-foreground/90 p-4 text-sm leading-7 wrap-break-word whitespace-pre-wrap sm:p-5">
              {prompt.content}
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete prompt?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes this prompt from your prompt library.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isDeleting}
              onClick={handleDelete}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
