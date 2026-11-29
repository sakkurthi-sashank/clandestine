"use client";

import {
  BookmarkIcon,
  CheckIcon,
  PlusIcon,
  SearchIcon,
  XIcon,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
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
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getErrorMessage } from "@/lib/errors";
import { MEMORY_BUDGET } from "@/lib/memory";
import { api } from "@/trpc/react";

import { PageHeader } from "../../_components/page-header";
import { DeleteMemoryDialog } from "./delete-memory-dialog";
import { MemoryDialog } from "./memory-dialog";
import { type MemoryAction, MemoryRow } from "./memory-row";
import { MemorySkeleton } from "./memory-skeleton";
import type { Memory } from "./types";

export function MemoryView({
  initialView = "saved",
  initialAdd = false,
}: {
  initialView?: "saved" | "suggestions";
  initialAdd?: boolean;
}) {
  const utils = api.useUtils();
  const list = api.memory.list.useQuery();
  const [view, setView] = useState(initialView);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<{
    open: boolean;
    memory: Memory | null;
  }>({ open: initialAdd, memory: null });
  const [deleting, setDeleting] = useState<{
    open: boolean;
    memory: Memory | null;
  }>({ open: false, memory: null });

  const approve = api.memory.approve.useMutation({
    onSuccess: async () => {
      toast.success("Memory saved");
      await Promise.all([
        utils.memory.list.invalidate(),
        utils.dashboard.invalidate(),
      ]);
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, "Couldn't save the memory."));
      void utils.memory.list.invalidate();
    },
  });

  const data = list.data;
  const addMemory = () => setEditing({ open: true, memory: null });
  const header = (
    <PageHeader
      title="Memory"
      description="Give Clandestine context to carry into future sessions."
      action={
        list.isPending ? (
          <Skeleton className="h-9 w-32" />
        ) : (
          data && (
            <Button className="cursor-pointer" onClick={addMemory}>
              <PlusIcon data-icon="inline-start" strokeWidth={1.75} />
              Add memory
            </Button>
          )
        )
      }
    />
  );

  if (list.isPending)
    return (
      <>
        {header}
        <MemorySkeleton />
      </>
    );
  if (list.error && !data)
    return (
      <>
        {header}
        <Alert variant="destructive">
          <AlertTitle>Couldn&apos;t load memories</AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-3">
            {getErrorMessage(list.error, "Please try again.")}
            <Button
              variant="outline"
              size="sm"
              className="cursor-pointer"
              loading={list.isRefetching}
              onClick={() => list.refetch()}
            >
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      </>
    );
  if (!data) return header;

  const saved = data.memories.filter((memory) => memory.status === "ACTIVE");
  const suggestions = data.memories.filter(
    (memory) => memory.status === "SUGGESTED",
  );
  const needle = query.trim().toLowerCase();
  const matches = (memory: Memory) =>
    !needle ||
    [
      memory.content,
      memory.repository,
      memory.authorName,
      memory.createdBy?.name,
    ].some((value) => value?.toLowerCase().includes(needle));
  const handleAction = (memory: Memory, action: MemoryAction) => {
    if (action === "approve")
      approve.mutate({ workspaceId: data.workspaceId, id: memory.id });
    else if (action === "edit") setEditing({ open: true, memory });
    else setDeleting({ open: true, memory });
  };
  const sharedMemorySize = saved
    .filter((memory) => !memory.repository)
    .reduce(
      (total, memory) => total + memory.content.replace(/\s+/g, " ").length + 2,
      0,
    );

  return (
    <>
      {header}
      <Tabs
        value={view}
        onValueChange={(value) => {
          if (value === "saved" || value === "suggestions") setView(value);
        }}
        className="gap-5"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <TabsList variant="line" aria-label="Memory status">
            <TabsTrigger value="saved" className="cursor-pointer gap-2 px-3">
              Saved <Badge variant="secondary">{saved.length}</Badge>
            </TabsTrigger>
            <TabsTrigger
              value="suggestions"
              className="cursor-pointer gap-2 px-3"
            >
              Suggestions{" "}
              <Badge variant="secondary">{suggestions.length}</Badge>
            </TabsTrigger>
          </TabsList>
          {data.memories.length > 0 && (
            <InputGroup className="sm:w-64">
              <InputGroupAddon>
                <SearchIcon aria-hidden strokeWidth={1.75} />
              </InputGroupAddon>
              <InputGroupInput
                value={query}
                placeholder="Search memories…"
                aria-label="Search memories"
                onChange={(event) => setQuery(event.target.value)}
              />
              {query && (
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    size="icon-xs"
                    aria-label="Clear search"
                    className="cursor-pointer"
                    onClick={() => setQuery("")}
                  >
                    <XIcon />
                  </InputGroupButton>
                </InputGroupAddon>
              )}
            </InputGroup>
          )}
        </div>
        {(["saved", "suggestions"] as const).map((tab) => {
          const isSaved = tab === "saved";
          const memories = (isSaved ? saved : suggestions).filter(matches);
          return (
            <TabsContent key={tab} value={tab} className="flex flex-col gap-4">
              <p className="text-muted-foreground text-[13px] leading-5">
                {isSaved
                  ? "Your team’s preferences, conventions, and decisions. Shared across this workspace."
                  : "Suggested from sessions. Review and save the ones you want Clandestine to remember."}
              </p>
              {memories.length > 0 ? (
                <ul
                  className="bg-card divide-y overflow-hidden rounded-xl border"
                  aria-label={isSaved ? "Saved memories" : "Suggested memories"}
                >
                  {memories.map((memory) => (
                    <MemoryRow
                      key={memory.id}
                      memory={memory}
                      disabled={approve.isPending}
                      saving={
                        approve.isPending && approve.variables?.id === memory.id
                      }
                      onAction={(action) => handleAction(memory, action)}
                    />
                  ))}
                </ul>
              ) : (
                <Empty className="min-h-72 flex-none border px-6">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      {needle ? (
                        <SearchIcon strokeWidth={1.75} />
                      ) : isSaved ? (
                        <BookmarkIcon strokeWidth={1.75} />
                      ) : (
                        <CheckIcon strokeWidth={1.75} />
                      )}
                    </EmptyMedia>
                    <EmptyTitle>
                      {needle
                        ? "No matching memories"
                        : isSaved
                          ? "A little context goes a long way"
                          : "No suggestions to review"}
                    </EmptyTitle>
                    <EmptyDescription>
                      {needle
                        ? "Try another keyword, repository, or teammate’s name."
                        : isSaved
                          ? "Save a preference or convention once, so you don’t have to repeat it. For example, “Use pnpm for all packages.”"
                          : "When Clandestine learns something useful during a session, it will appear here for your review."}
                    </EmptyDescription>
                  </EmptyHeader>
                  {(needle || isSaved) && (
                    <EmptyContent>
                      <Button
                        variant="outline"
                        className="cursor-pointer"
                        onClick={needle ? () => setQuery("") : addMemory}
                      >
                        {!needle && (
                          <PlusIcon
                            data-icon="inline-start"
                            strokeWidth={1.75}
                          />
                        )}
                        {needle ? "Clear search" : "Add your first memory"}
                      </Button>
                      {!needle && suggestions.length > 0 && (
                        <Button
                          variant="ghost"
                          className="cursor-pointer"
                          onClick={() => setView("suggestions")}
                        >
                          Review suggestions
                        </Button>
                      )}
                    </EmptyContent>
                  )}
                </Empty>
              )}
            </TabsContent>
          );
        })}
      </Tabs>
      {sharedMemorySize > MEMORY_BUDGET && (
        <Alert>
          <AlertTitle>Some older memories may be left out</AlertTitle>
          <AlertDescription>
            Each session has limited space for memory. Shorten or remove
            outdated entries to make room.
          </AlertDescription>
        </Alert>
      )}
      <Accordion type="single" collapsible>
        <AccordionItem value="about">
          <AccordionTrigger className="cursor-pointer gap-3">
            How memory works
          </AccordionTrigger>
          <AccordionContent>
            <div className="text-muted-foreground flex max-w-2xl flex-col gap-3 text-[13px] leading-6">
              <p>
                Saved memories are available to future sessions. Choose all
                repositories for team-wide context, or a specific repository for
                project conventions. Suggestions are only used after you save
                them.
              </p>
              <p>
                You can also mention {data.githubHandle} in GitHub, or
                @Clandestine in Linear and Slack, with “remember …”. In GitHub,
                the memory applies to that repository. Use “what do you
                remember?” to review or “forget …” to remove a memory.
              </p>
              <p>
                Memories guide Clandestine without changing its permissions.
                Keep passwords, API keys, and tokens out of memory. When space
                is limited, newer memories take priority.
              </p>
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
      {editing.open && (
        <MemoryDialog
          workspaceId={data.workspaceId}
          memory={editing.memory}
          open
          onCreated={() => {
            setQuery("");
            setView("saved");
          }}
          onOpenChange={(open) =>
            setEditing((current) => ({ ...current, open }))
          }
        />
      )}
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
