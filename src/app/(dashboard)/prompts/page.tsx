"use client";

import { Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getErrorMessage } from "@/lib/errors";
import { api } from "@/trpc/react";

import { PromptCard } from "./_components/prompt-card";
import { PromptFormDialog } from "./_components/prompt-form-dialog";
import { PromptListSkeleton } from "./_components/prompt-list-skeleton";
import type { Prompt } from "@/generated/prisma/browser";

type PromptFormValues = Pick<Prompt, "name" | "content">;

function matchesSearch(prompt: Prompt, query: string) {
  const value = query.trim().toLowerCase();
  return (
    prompt.name.toLowerCase().includes(value) ||
    prompt.content.toLowerCase().includes(value)
  );
}

export default function PromptsPage() {
  const utils = api.useUtils();
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editingPrompt, setEditingPrompt] = useState<Prompt | null>(null);

  const trimmedSearch = search.trim();
  const listQuery = api.prompts.list.useQuery();
  const prompts = useMemo(() => {
    const items = listQuery.data ?? [];
    if (!trimmedSearch) return items;
    return items.filter((prompt) => matchesSearch(prompt, trimmedSearch));
  }, [listQuery.data, trimmedSearch]);
  const isLoading = listQuery.isPending;
  const error = listQuery.error
    ? getErrorMessage(
        listQuery.error,
        "We couldn't load your prompts. Please try again.",
      )
    : undefined;

  const createPrompt = api.prompts.create.useMutation({
    onError: () => {
      toast.error("Prompt creation failed");
    },
    onSuccess: () => toast.success("Prompt created"),
    onSettled: async () => {
      await utils.prompts.list.invalidate();
    },
  });

  const updatePrompt = api.prompts.update.useMutation({
    onError: () => {
      toast.error("Prompt update failed");
    },
    onSuccess: () => toast.success("Prompt updated"),
    onSettled: async () => {
      await utils.prompts.list.invalidate();
    },
  });

  const deletePrompt = api.prompts.delete.useMutation({
    onError: () => {
      toast.error("Prompt deletion failed");
    },
    onSuccess: () => toast.success("Prompt deleted"),
    onSettled: async () => {
      await utils.prompts.list.invalidate();
    },
  });

  async function handleCreate(values: PromptFormValues) {
    await createPrompt.mutateAsync(values);
    setCreateOpen(false);
  }

  async function handleUpdate(values: PromptFormValues) {
    if (!editingPrompt) return;
    await updatePrompt.mutateAsync({ id: editingPrompt.id, ...values });
    setEditingPrompt(null);
  }

  async function handleDelete(id: string) {
    await deletePrompt.mutateAsync({ id });
  }

  return (
    <main className="flex flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 md:px-6">
        <header>
          <h1 className="text-3xl font-semibold tracking-tight">
            Prompt Library
          </h1>
          <p className="text-muted-foreground max-w-2xl text-base leading-7">
            Create predefined prompts, keep them organized, and reuse them
            whenever you need.
          </p>
        </header>

        <div className="flex w-full flex-col items-center justify-between gap-3 sm:flex-row">
          <div className="relative w-full sm:max-w-md">
            <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
            <Input
              value={search}
              placeholder="Search prompts"
              className="pl-9"
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Button
            onClick={() => {
              createPrompt.reset();
              setCreateOpen(true);
            }}
            className="w-full sm:w-auto"
          >
            <Plus className="size-4" />
            Create Prompt
          </Button>
        </div>

        {isLoading ? (
          <PromptListSkeleton />
        ) : error ? (
          <div className="border-destructive/30 bg-destructive/10 text-destructive rounded-lg border p-4 text-sm">
            {error}
          </div>
        ) : prompts.length ? (
          <div className="grid w-full grid-cols-1 gap-4 pb-6 sm:grid-cols-2">
            {prompts.map((prompt) => (
              <PromptCard
                key={prompt.id}
                prompt={prompt}
                isDeleting={
                  deletePrompt.isPending &&
                  deletePrompt.variables?.id === prompt.id
                }
                onEdit={(p) => {
                  updatePrompt.reset();
                  setEditingPrompt(p);
                }}
                onDelete={handleDelete}
              />
            ))}
          </div>
        ) : (
          <div className="text-muted-foreground rounded-lg border p-8 text-center text-sm">
            {trimmedSearch
              ? "No prompts match your search."
              : "No prompts yet. Create your first reusable prompt."}
          </div>
        )}
      </div>

      <PromptFormDialog
        open={createOpen}
        isSubmitting={createPrompt.isPending}
        error={
          createPrompt.error
            ? getErrorMessage(
                createPrompt.error,
                "We couldn't create this prompt. Please try again.",
              )
            : undefined
        }
        onOpenChange={(open) => {
          if (!open) createPrompt.reset();
          setCreateOpen(open);
        }}
        onSubmit={handleCreate}
      />

      <PromptFormDialog
        open={Boolean(editingPrompt)}
        prompt={editingPrompt}
        isSubmitting={updatePrompt.isPending}
        error={
          updatePrompt.error
            ? getErrorMessage(
                updatePrompt.error,
                "We couldn't update this prompt. Please try again.",
              )
            : undefined
        }
        onOpenChange={(open) => {
          if (!open) {
            updatePrompt.reset();
            setEditingPrompt(null);
          }
        }}
        onSubmit={handleUpdate}
      />
    </main>
  );
}
