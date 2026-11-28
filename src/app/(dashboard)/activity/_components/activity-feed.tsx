"use client";

import { keepPreviousData } from "@tanstack/react-query";
import { ActivityIcon } from "lucide-react";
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
import { CONNECTORS, type ConnectorId } from "@/lib/connectors";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { api } from "@/trpc/react";

import { groupByDay } from "./activity-format";
import { summarizeThread } from "./activity-meta";
import { ActivitySkeleton } from "./activity-skeleton";
import { ActivityThreadItem } from "./activity-thread";
import { ActivityToolbar } from "./activity-toolbar";
import type { ActivityThread } from "./types";

const REFRESH_INTERVAL_MS = 15_000;
const RUNNING_REFRESH_INTERVAL_MS = 3_000;

const isRunning = (thread: ActivityThread) =>
  summarizeThread(thread).status === "RUNNING";

function EmptyActivity({ connector }: { connector: ConnectorId | null }) {
  const name = connector && CONNECTORS[connector].name;

  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <ActivityIcon strokeWidth={1.75} />
        </EmptyMedia>
        <EmptyTitle>
          {name ? `No ${name} activity yet` : "No activity yet"}
        </EmptyTitle>
        <EmptyDescription>
          {`Mention Clandestine in ${name ?? "Linear, GitHub or Slack"} and it shows up here as soon as the event arrives.`}
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button variant="outline" className="cursor-pointer" asChild>
          <Link href="/connectors">Manage connectors</Link>
        </Button>
      </EmptyContent>
    </Empty>
  );
}

export function ActivityFeed({
  connector: initialConnector,
}: {
  connector: ConnectorId | null;
}) {
  const [connector, setConnector] = useState(initialConnector);
  const activity = api.activity.list.useInfiniteQuery(
    { connector },
    {
      getNextPageParam: (page) => page.nextCursor,
      placeholderData: keepPreviousData,
      refetchInterval: (query) =>
        query.state.data?.pages.some((page) => page.items.some(isRunning))
          ? RUNNING_REFRESH_INTERVAL_MS
          : REFRESH_INTERVAL_MS,
    },
  );

  const changeConnector = (next: ConnectorId | null) => {
    setConnector(next);
    window.history.replaceState(
      null,
      "",
      next
        ? `?${new URLSearchParams({ connector: next })}`
        : window.location.pathname,
    );
  };

  const loadMore = async () => {
    const result = await activity.fetchNextPage();
    if (result.isFetchNextPageError) {
      toast.error(
        getErrorMessage(result.error, "Couldn't load older activity."),
      );
    }
  };

  const toolbar = (
    <ActivityToolbar
      connector={connector}
      live={!activity.isError}
      onConnectorChange={changeConnector}
    />
  );

  if (activity.isPending) {
    return (
      <div className="flex flex-col gap-4 pb-6">
        {toolbar}
        <ActivitySkeleton />
      </div>
    );
  }

  if (!activity.data) {
    return (
      <div className="flex flex-col gap-4 pb-6">
        {toolbar}
        <div className="border-destructive/30 bg-destructive/10 text-destructive flex flex-col gap-3 rounded-lg border p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          {getErrorMessage(activity.error, "Couldn't load activity.")}
          <Button
            variant="outline"
            size="sm"
            className="cursor-pointer self-start sm:self-auto"
            loading={activity.isRefetching}
            onClick={() => activity.refetch()}
          >
            Try again
          </Button>
        </div>
      </div>
    );
  }

  const now = activity.dataUpdatedAt;
  const items = activity.data.pages.flatMap((page) => page.items);

  return (
    <div className="flex flex-col gap-4 pb-6">
      {toolbar}
      {items.length === 0 ? (
        <EmptyActivity connector={connector} />
      ) : (
        <div
          className={cn(
            "flex flex-col gap-4 transition-opacity duration-150",
            activity.isPlaceholderData && "opacity-60",
          )}
        >
          {groupByDay(items, now).map((group) => (
            <section key={group.key} aria-label={group.label}>
              <h2 className="bg-layout text-muted-foreground sticky top-0 z-10 flex h-8 items-center text-xs font-medium">
                {group.label}
              </h2>
              <ul className="bg-card divide-y overflow-hidden rounded-xl border">
                {group.items.map((thread) => (
                  <ActivityThreadItem
                    key={thread.id}
                    thread={thread}
                    now={now}
                  />
                ))}
              </ul>
            </section>
          ))}
          {activity.hasNextPage && (
            <Button
              variant="outline"
              className="cursor-pointer self-center"
              loading={activity.isFetchingNextPage}
              onClick={loadMore}
            >
              Show older activity
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
