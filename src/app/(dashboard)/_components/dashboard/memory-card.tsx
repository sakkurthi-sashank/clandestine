import { BrainIcon } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";

import { DashboardCard } from "./dashboard-card";
import type { Overview } from "./types";

export function MemoryCard({ memory }: { memory: Overview["memory"] }) {
  return (
    <DashboardCard
      title="Memory"
      description="What Clandestine keeps in mind in every session."
      href="/memory"
      linkLabel="Open"
    >
      <div className="flex flex-col gap-3 px-4 pb-4">
        <div className="flex items-center gap-3">
          <span className="bg-background text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-md border">
            <BrainIcon strokeWidth={1.75} className="size-4" />
          </span>
          <p className="text-[13px]">
            <span className="font-medium">
              {memory.active === 0
                ? "Nothing remembered yet"
                : `${memory.active} ${memory.active === 1 ? "thing" : "things"} remembered`}
            </span>
            {memory.suggested > 0 && (
              <span className="text-muted-foreground">
                {" "}
                · {memory.suggested}{" "}
                {memory.suggested === 1 ? "suggestion" : "suggestions"} to
                review
              </span>
            )}
          </p>
        </div>
        {memory.suggested > 0 ? (
          <Button
            variant="outline"
            size="sm"
            className="cursor-pointer self-start"
            asChild
          >
            <Link href="/memory">Review suggestions</Link>
          </Button>
        ) : (
          memory.active === 0 && (
            <p className="text-muted-foreground text-xs leading-5">
              Mention Clandestine with “remember …” in GitHub, Linear or Slack,
              or add something under Memory.
            </p>
          )
        )}
      </div>
    </DashboardCard>
  );
}
