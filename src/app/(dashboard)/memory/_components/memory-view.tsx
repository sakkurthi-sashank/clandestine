"use client";

import {
  BrainIcon,
  PlusIcon,
  SearchIcon,
  ShieldCheckIcon,
  SparklesIcon,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Note } from "@/components/note";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Skeleton } from "@/components/ui/skeleton";
import { getErrorMessage } from "@/lib/errors";
import { MEMORY_BUDGET } from "@/lib/memory";
import { cn } from "@/lib/utils";
import { api } from "@/trpc/react";

import { PageHeader } from "../../_components/page-header";
import { DeleteMemoryDialog } from "./delete-memory-dialog";
import { MemoryDialog } from "./memory-dialog";
import { type MemoryAction, MemoryRow } from "./memory-row";
import { MemorySkeleton } from "./memory-skeleton";
import type { Memory, MemoryData } from "./types";

function MemorySection({
  title,
  description,
  memories,
  onAction,
}: {
  title: string;
  description?: string;
  memories: Memory[];
  onAction: (memory: Memory, action: MemoryAction) => void;
}) {
  const headingId = `memory-${title.toLowerCase().replace(/\W+/g, "-")}`;

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <div className="flex min-h-8 flex-wrap items-center gap-x-2 gap-y-1">
        <h2 id={headingId} className="text-sm font-medium">
          {title}
        </h2>
        <span className="text-muted-foreground text-[13px] tabular-nums">
          {memories.length}
        </span>
        {description && (
          <p className="text-muted-foreground basis-full text-[13px] sm:basis-auto sm:before:mr-2 sm:before:content-['·']">
            {description}
          </p>
        )}
      </div>
      <ul className="bg-card divide-y overflow-hidden rounded-xl border">
        {memories.map((memory) => (
          <MemoryRow
            key={memory.id}
            memory={memory}
            onAction={(action) => onAction(memory, action)}
          />
        ))}
      </ul>
    </section>
  );
}

function BudgetMeter({ memories }: { memories: Memory[] }) {
  const used = memories
    .filter((memory) => memory.status === "ACTIVE" && !memory.repository)
    .reduce((total, memory) => total + memory.content.length + 3, 0);
  const share = Math.min(used / MEMORY_BUDGET, 1);
  const full = used >= MEMORY_BUDGET;

  return (
    <div className="flex items-center gap-3">
      <div
        role="meter"
        aria-valuemin={0}
        aria-valuemax={MEMORY_BUDGET}
        aria-valuenow={Math.min(used, MEMORY_BUDGET)}
        aria-label="Memory space used in each session"
        className={cn(
          "h-1.5 w-24 shrink-0 overflow-hidden rounded-full",
          full ? "bg-destructive/15" : "bg-primary/15",
        )}
      >
        <div
          className={cn(
            "h-full rounded-full",
            full ? "bg-destructive" : "bg-primary",
          )}
          style={{ width: `${share * 100}%` }}
        />
      </div>
      <p className="text-muted-foreground text-xs">
        {full
          ? "Full. The oldest memories are left out of sessions."
          : `${Math.round(share * 100)}% of the space each session has for memory`}
      </p>
    </div>
  );
}

function EmptyMemory({ data, onAdd }: { data: MemoryData; onAdd: () => void }) {
  const examples = [
    `${data.githubHandle} remember we use pnpm, never npm`,
    `${data.githubHandle} what do you remember?`,
    `${data.githubHandle} forget pnpm`,
  ];

  return (
    <Empty className="flex-none border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <BrainIcon strokeWidth={1.75} />
        </EmptyMedia>
        <EmptyTitle>Nothing remembered yet</EmptyTitle>
        <EmptyDescription>
          Teach Clandestine your team&apos;s conventions, preferences and
          decisions once, and it keeps them in mind in every session. Add them
          here, or mention it anywhere it works.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent className="max-w-md gap-4">
        <ul className="flex w-full flex-col gap-1.5">
          {examples.map((example) => (
            <li
              key={example}
              className="bg-muted/40 text-muted-foreground truncate rounded-md border px-3 py-1.5 text-left font-mono text-xs"
            >
              {example}
            </li>
          ))}
        </ul>
        <Button className="cursor-pointer" onClick={onAdd}>
          <PlusIcon strokeWidth={1.75} />
          Add a memory
        </Button>
      </EmptyContent>
    </Empty>
  );
}

export function MemoryView() {
  const utils = api.useUtils();
  const list = api.memory.list.useQuery();
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<{
    open: boolean;
    memory: Memory | null;
  }>({ open: false, memory: null });
  const [deleting, setDeleting] = useState<{
    open: boolean;
    memory: Memory | null;
  }>({ open: false, memory: null });

  const refresh = async () => {
    await utils.memory.list.invalidate();
    await utils.dashboard.invalidate();
  };

  const approve = api.memory.approve.useMutation({
    onSuccess: async () => {
      toast.success("Clandestine will remember that");
      await refresh();
    },
    onError: (error) =>
      toast.error(getErrorMessage(error, "Couldn't save the memory.")),
  });
  const dismiss = api.memory.delete.useMutation({
    onSuccess: async () => {
      toast.success("Suggestion dismissed");
      await refresh();
    },
    onError: (error) =>
      toast.error(getErrorMessage(error, "Couldn't dismiss the suggestion.")),
  });

  const data = list.data;

  const header = (
    <PageHeader
      title="Memory"
      description="What Clandestine keeps in mind in every session, like your conventions, preferences and past decisions."
      action={
        list.isPending ? (
          <Skeleton className="h-9 w-32" />
        ) : (
          data && (
            <Button
              className="cursor-pointer"
              onClick={() => setEditing({ open: true, memory: null })}
            >
              <PlusIcon strokeWidth={1.75} />
              Add memory
            </Button>
          )
        )
      }
    />
  );

  if (list.isPending) {
    return (
      <>
        {header}
        <MemorySkeleton />
      </>
    );
  }

  if (list.error) {
    return (
      <>
        {header}
        <div className="border-destructive/30 bg-destructive/10 text-destructive flex flex-col gap-3 rounded-lg border p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          {getErrorMessage(list.error, "Couldn't load memory.")}
          <Button
            variant="outline"
            size="sm"
            className="cursor-pointer self-start sm:self-auto"
            loading={list.isRefetching}
            onClick={() => list.refetch()}
          >
            Try again
          </Button>
        </div>
      </>
    );
  }

  if (!data) return header;

  const needle = query.trim().toLowerCase();
  const matches = (memory: Memory) =>
    !needle ||
    [memory.content, memory.repository, memory.authorName]
      .filter(Boolean)
      .some((value) => value?.toLowerCase().includes(needle));
  const suggested = data.memories.filter(
    (memory) => memory.status === "SUGGESTED" && matches(memory),
  );
  const active = data.memories.filter(
    (memory) => memory.status === "ACTIVE" && matches(memory),
  );

  const handleAction = (memory: Memory, action: MemoryAction) => {
    const input = { workspaceId: data.workspaceId, id: memory.id };
    if (action === "approve") approve.mutate(input);
    else if (action === "dismiss") dismiss.mutate(input);
    else if (action === "edit") setEditing({ open: true, memory });
    else setDeleting({ open: true, memory });
  };

  return (
    <>
      {header}

      {data.memories.length === 0 ? (
        <EmptyMemory
          data={data}
          onAdd={() => setEditing({ open: true, memory: null })}
        />
      ) : (
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <InputGroup className="sm:w-80">
              <InputGroupAddon>
                <SearchIcon strokeWidth={1.75} />
              </InputGroupAddon>
              <InputGroupInput
                value={query}
                placeholder="Search memory"
                aria-label="Search memory"
                onChange={(event) => setQuery(event.target.value)}
              />
            </InputGroup>
            <BudgetMeter memories={data.memories} />
          </div>

          {suggested.length > 0 && (
            <MemorySection
              title="Suggested"
              description="Clandestine noticed these while working. They're only used once you approve them."
              memories={suggested}
              onAction={handleAction}
            />
          )}

          {active.length > 0 ? (
            <MemorySection
              title="Remembered"
              memories={active}
              onAction={handleAction}
            />
          ) : (
            <p className="text-muted-foreground flex h-15 items-center rounded-xl border border-dashed px-4 text-[13px]">
              {needle
                ? `Nothing remembered matches “${query.trim()}”.`
                : "Nothing remembered yet. Approve a suggestion or add a memory."}
            </p>
          )}
        </div>
      )}

      <div className="flex flex-col gap-2">
        <Note icon={SparklesIcon}>
          Mention {data.githubHandle} with “remember …” in GitHub, or
          @Clandestine in Linear and Slack, to save something right away. From
          GitHub it applies to that repository. “forget …” and “what do you
          remember?” work the same way.
        </Note>
        <Note icon={ShieldCheckIcon}>
          Memories guide how Clandestine works but never change what it&apos;s
          allowed to do. Anything that looks like a key or token is refused.
        </Note>
      </div>

      <MemoryDialog
        workspaceId={data.workspaceId}
        memory={editing.memory}
        open={editing.open}
        onOpenChange={(open) => setEditing((current) => ({ ...current, open }))}
      />
      <DeleteMemoryDialog
        workspaceId={data.workspaceId}
        memory={deleting.memory}
        open={deleting.open}
        onOpenChange={(open) =>
          setDeleting((current) => ({ ...current, open }))
        }
      />
    </>
  );
}
