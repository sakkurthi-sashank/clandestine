"use client";

import { SquareTerminal } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { getErrorMessage } from "@/lib/errors";
import { api } from "@/trpc/react";

import { groupByDay } from "../../activity/_components/activity-format";
import { isActive } from "./session-meta";
import { SessionRow } from "./session-row";
import { SessionSheet } from "./session-sheet";
import { SessionsSkeleton } from "./sessions-skeleton";

const REFRESH_INTERVAL_MS = 15_000;
const RUNNING_REFRESH_INTERVAL_MS = 3_000;

export function SessionsView({
  initialSessionId,
}: {
  initialSessionId: string | null;
}) {
  const [openId, setOpenId] = useState(initialSessionId);
  const sessions = api.sessions.list.useInfiniteQuery(
    {},
    {
      getNextPageParam: (page) => page.nextCursor,
      refetchInterval: (query) =>
        query.state.data?.pages.some((page) => page.items.some(isActive))
          ? RUNNING_REFRESH_INTERVAL_MS
          : REFRESH_INTERVAL_MS,
    },
  );

  const open = (id: string | null) => {
    setOpenId(id);
    window.history.replaceState(
      null,
      "",
      id
        ? `?${new URLSearchParams({ session: id })}`
        : window.location.pathname,
    );
  };

  const loadMore = async () => {
    const result = await sessions.fetchNextPage();
    if (result.isFetchNextPageError) {
      toast.error(
        getErrorMessage(result.error, "Couldn't load older sessions."),
      );
    }
  };

  if (sessions.isPending) return <SessionsSkeleton />;

  if (!sessions.data) {
    return (
      <div className="border-destructive/30 bg-destructive/10 text-destructive flex flex-col gap-3 rounded-lg border p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
        {getErrorMessage(sessions.error, "Couldn't load sessions.")}
        <Button
          variant="outline"
          size="sm"
          className="cursor-pointer self-start sm:self-auto"
          loading={sessions.isRefetching}
          onClick={() => sessions.refetch()}
        >
          Try again
        </Button>
      </div>
    );
  }

  const workspaceId = sessions.data.pages[0]?.workspaceId ?? null;
  const items = sessions.data.pages.flatMap((page) => page.items);
  const now = sessions.dataUpdatedAt;

  if (!items.length || !workspaceId) {
    return (
      <Empty className="flex-none border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <SquareTerminal strokeWidth={1.75} />
          </EmptyMedia>
          <EmptyTitle>No sessions yet</EmptyTitle>
          <EmptyDescription>
            Mention or assign Clandestine in Linear, GitHub or Slack, or set up
            a trigger, and each request becomes a session here.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent className="flex-row flex-wrap justify-center gap-2">
          <Button variant="outline" className="cursor-pointer" asChild>
            <Link href="/triggers">Set up triggers</Link>
          </Button>
          <Button variant="outline" className="cursor-pointer" asChild>
            <Link href="/connectors">Manage connectors</Link>
          </Button>
        </EmptyContent>
      </Empty>
    );
  }

  return (
    <div className="flex flex-col gap-4 pb-6">
      {groupByDay(items, now).map((group) => (
        <section key={group.key} aria-label={group.label}>
          <h2 className="bg-layout text-muted-foreground sticky top-0 z-10 flex h-8 items-center text-xs font-medium">
            {group.label}
          </h2>
          <ul className="bg-card divide-y overflow-hidden rounded-xl border">
            {group.items.map((session) => (
              <SessionRow
                key={session.id}
                session={session}
                now={now}
                onOpen={() => open(session.id)}
              />
            ))}
          </ul>
        </section>
      ))}
      {sessions.hasNextPage && (
        <Button
          variant="outline"
          className="cursor-pointer self-center"
          loading={sessions.isFetchingNextPage}
          onClick={loadMore}
        >
          Show older sessions
        </Button>
      )}
      <SessionSheet
        workspaceId={workspaceId}
        sessionId={openId}
        onOpenChange={(next) => !next && open(null)}
      />
    </div>
  );
}
