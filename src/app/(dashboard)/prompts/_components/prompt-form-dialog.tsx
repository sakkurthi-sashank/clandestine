"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Prompt } from "@/generated/prisma/browser";

export function PromptFormDialog({
  open,
  prompt,
  isSubmitting,
  error,
  onOpenChange,
  onSubmit,
}: {
  open: boolean;
  prompt?: Prompt | null;
  isSubmitting: boolean;
  error?: string;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: { name: string; content: string }) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [content, setContent] = useState("");
  const isEditing = Boolean(prompt);

  useEffect(() => {
    if (!open) return;
    setName(prompt?.name ?? "");
    setContent(prompt?.content ?? "");
  }, [open, prompt]);

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    await onSubmit({
      name,
      content,
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-hidden sm:max-w-2xl">
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <DialogHeader>
            <DialogTitle>
              {isEditing ? "Edit Prompt" : "Create Prompt"}
            </DialogTitle>
            <DialogDescription>
              Save a reusable prompt with a clear name and prompt content.
            </DialogDescription>
          </DialogHeader>

          <div className="min-h-0 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="prompt-name">Name</Label>
              <Input
                id="prompt-name"
                value={name}
                maxLength={120}
                placeholder="Summarize transcript"
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="prompt-content">Prompt content</Label>
              <Textarea
                id="prompt-content"
                value={content}
                maxLength={8000}
                rows={10}
                placeholder="Write the prompt users can reuse later."
                onChange={(e) => setContent(e.target.value)}
              />
              <p className="text-muted-foreground text-xs">
                Use [] or {} for fields, like [job title] or {"{company}"}, to
                insert custom data later.
              </p>
            </div>
            {error && <p className="text-destructive text-sm">{error}</p>}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!name.trim() || !content.trim()}
              loading={isSubmitting}
            >
              Save Prompt
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
