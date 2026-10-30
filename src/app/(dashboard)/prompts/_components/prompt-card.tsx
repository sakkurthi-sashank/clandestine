"use client";

import { countTokens } from "gpt-tokenizer/model/gpt-4o";
import { Check, Copy, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { type KeyboardEvent, type MouseEvent, useState } from "react";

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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { Prompt } from "@/generated/prisma/browser";

function formatCount(value: number, label: string) {
  return `${value.toLocaleString()} ${label}${value === 1 ? "" : "s"}`;
}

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
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const fieldCount = new Set(
    prompt.content.match(/\[[^\]]+\]|\{[^}]+\}/g) ?? [],
  ).size;
  const tokenCount = countTokens(prompt.content);
  const wordCount = prompt.content.trim().split(/\s+/).filter(Boolean).length;

  async function handleDelete() {
    await onDelete(prompt.id);
    setDeleteOpen(false);
  }

  function handleOpen(event: MouseEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement;
    if (!event.currentTarget.contains(target) || target.closest("button")) {
      return;
    }
    onEdit(prompt);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onEdit(prompt);
    }
  }

  async function handleCopy() {
    await navigator.clipboard.writeText(prompt.content);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }

  return (
    <>
      <Card
        size="sm"
        role="button"
        tabIndex={0}
        aria-label={`Edit ${prompt.name}`}
        onClick={handleOpen}
        onKeyDown={handleKeyDown}
        className="hover:border-ring/40 focus-visible:border-ring focus-visible:ring-ring/50 dark:hover:bg-accent/50 w-full cursor-pointer py-4 transition-colors duration-150 outline-none focus-visible:ring-3 data-[size=sm]:gap-1"
      >
        <CardHeader className="gap-2 px-4">
          <div className="min-w-0 space-y-1">
            <div className="flex min-w-0 items-center gap-2">
              <CardTitle className="truncate text-base">
                {prompt.name}
              </CardTitle>
              {fieldCount > 0 ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Badge variant="secondary">
                      {formatCount(fieldCount, "field")}
                    </Badge>
                  </TooltipTrigger>
                  <TooltipContent>
                    Fields use [] or {} for custom data later.
                  </TooltipContent>
                </Tooltip>
              ) : null}
            </div>
            <p className="text-muted-foreground text-xs">
              {formatCount(tokenCount, "token")} |{" "}
              {formatCount(wordCount, "word")}
            </p>
          </div>
          <CardAction className="flex items-center gap-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={handleCopy}
                >
                  {copied ? (
                    <Check className="size-4" />
                  ) : (
                    <Copy className="size-4" />
                  )}
                  <span className="sr-only">Copy prompt</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent>Copy prompt</TooltipContent>
            </Tooltip>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-sm">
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

        <CardContent className="px-4">
          <HoverCard openDelay={150} closeDelay={100}>
            <HoverCardTrigger asChild>
              <CardDescription
                data-slot="card-description"
                className="[display:-webkit-box] overflow-hidden border-l pl-3 text-sm leading-6 wrap-break-word whitespace-pre-wrap [-webkit-box-orient:vertical] [-webkit-line-clamp:3]"
              >
                {prompt.content}
              </CardDescription>
            </HoverCardTrigger>
            <HoverCardContent
              side="top"
              align="start"
              sideOffset={8}
              className="w-full max-w-md p-0"
            >
              <ScrollArea className="overflow-hidden **:data-[slot=scroll-area-viewport]:h-auto! **:data-[slot=scroll-area-viewport]:max-h-60">
                <div className="text-popover-foreground p-3 text-sm leading-7 wrap-break-word whitespace-pre-wrap">
                  {prompt.content}
                </div>
              </ScrollArea>
            </HoverCardContent>
          </HoverCard>
        </CardContent>
      </Card>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete prompt?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes this prompt permanently.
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
