import { ArrowRightIcon, BookmarkIcon, PlusIcon } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";

import { DashboardCard } from "./dashboard-card";
import type { Overview } from "./types";

export function MemoryCard({ memory }: { memory: Overview["memory"] }) {
  const hasMemories = memory.active > 0;
  const hasSuggestions = memory.suggested > 0;

  return (
    <DashboardCard
      title="Memory"
      href={hasMemories || hasSuggestions ? "/settings/memory" : undefined}
      linkLabel="View all"
    >
      <div className="flex flex-1 flex-col gap-5 px-4 pb-4">
        <div className="flex items-start gap-3">
          <span className="bg-muted text-muted-foreground flex size-10 shrink-0 items-center justify-center rounded-lg">
            <BookmarkIcon aria-hidden strokeWidth={1.75} className="size-5" />
          </span>
          <div className="flex min-w-0 flex-col gap-1">
            <p className="text-sm font-medium">
              {hasMemories
                ? `${memory.active} saved ${memory.active === 1 ? "memory" : "memories"}`
                : "Context worth keeping"}
            </p>
            <p className="text-muted-foreground text-[13px] leading-5">
              {hasMemories
                ? "Your team’s context, ready for future sessions."
                : "Save preferences and conventions for Clandestine to remember."}
            </p>
          </div>
        </div>
        {hasSuggestions ? (
          <Link
            href="/settings/memory?view=suggestions"
            className="bg-muted/50 hover:bg-accent focus-visible:ring-ring/50 mt-auto flex items-center justify-between gap-3 rounded-md px-3 py-2.5 transition-colors duration-150 outline-none focus-visible:ring-3"
          >
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="text-[13px] font-medium">
                {memory.suggested}{" "}
                {memory.suggested === 1 ? "suggestion" : "suggestions"} to
                review
              </span>
              <span className="text-muted-foreground text-xs">
                Choose what to remember
              </span>
            </span>
            <ArrowRightIcon
              aria-hidden
              strokeWidth={1.75}
              className="text-muted-foreground size-4 shrink-0"
            />
          </Link>
        ) : (
          <Button
            variant="outline"
            size="sm"
            className="mt-auto cursor-pointer self-start"
            asChild
          >
            <Link href="/settings/memory?add=true">
              <PlusIcon data-icon="inline-start" strokeWidth={1.75} />
              Add memory
            </Link>
          </Button>
        )}
      </div>
    </DashboardCard>
  );
}
