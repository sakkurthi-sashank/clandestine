"use client";

import { ArrowUpRightIcon, ChevronDownIcon } from "lucide-react";
import { useState } from "react";
import { Streamdown } from "streamdown";

import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { CONNECTORS } from "@/lib/connectors";
import { getErrorMessage } from "@/lib/errors";
import { AGENTS } from "@/lib/providers";
import { api } from "@/trpc/react";

import { formatDuration, formatTimestamp, formatCurrency } from "@/lib/format";
import { SESSION_STATUSES, isActive } from "./session-meta";
import { SessionStatusIcon } from "./session-status";
import { StopSessionDialog } from "./stop-session-dialog";
import type { SessionDetail } from "./types";

const RUNNING_REFRESH_INTERVAL_MS = 3_000;

function Details({ session }: { session: SessionDetail }) {
  const duration = formatDuration(
    session.startedAt ?? session.createdAt,
    session.finishedAt,
  );
  const cost =
    session.costUsd === null ? null : formatCurrency(session.costUsd);
  const tokens =
    session.inputTokens !== null || session.outputTokens !== null
      ? `${(session.inputTokens ?? 0).toLocaleString()} in, ${(session.outputTokens ?? 0).toLocaleString()} out`
      : null;

  const rows = [
    {
      label: "Status",
      value: (
        <span className="flex items-center gap-1.5">
          <SessionStatusIcon status={session.status} className="size-3.5" />
          {SESSION_STATUSES[session.status].label}
          {duration && ` in ${duration}`}
        </span>
      ),
    },
    { label: "Trigger", value: session.triggerName },
    { label: "Agent", value: AGENTS[session.agent].name },
    ...(session.repository
      ? [{ label: "Repository", value: session.repository }]
      : []),
    { label: "Started", value: formatTimestamp(session.createdAt) },
    ...(session.turns > 1
      ? [{ label: "Turns", value: String(session.turns) }]
      : []),
    ...(cost ? [{ label: "Cost", value: cost }] : []),
    ...(tokens ? [{ label: "Tokens", value: tokens }] : []),
  ];

  return (
    <dl className="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-6 gap-y-1.5 text-[13px] leading-5">
      {rows.map(({ label, value }) => (
        <div key={label} className="contents">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="flex min-w-0 items-center truncate">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Prompt({ text }: { text: string }) {
  const [open, setOpen] = useState(false);

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 flex h-8 cursor-pointer items-center gap-1.5 rounded-md text-xs font-medium transition-colors duration-150 outline-none focus-visible:ring-3">
        <ChevronDownIcon
          strokeWidth={1.75}
          data-open={open}
          className="size-4 transition-transform duration-150 data-[open=true]:rotate-180"
        />
        What the agent was asked
      </CollapsibleTrigger>
      <CollapsibleContent>
        <pre className="bg-muted/40 text-muted-foreground mt-1 max-h-96 overflow-auto rounded-md border px-3 py-2 font-mono text-xs leading-5 whitespace-pre-wrap">
          {text}
        </pre>
      </CollapsibleContent>
    </Collapsible>
  );
}

function SheetBody({ session }: { session: SessionDetail }) {
  return (
    <div className="flex flex-col gap-5 overflow-y-auto px-4 pb-4">
      <Details session={session} />
      {session.error && (
        <p
          className={
            session.status === "FAILED"
              ? "border-destructive/30 bg-destructive/10 text-destructive rounded-md border px-3 py-2 text-[13px] leading-5 wrap-break-word whitespace-pre-line"
              : "bg-muted/40 text-muted-foreground rounded-md border px-3 py-2 text-[13px] leading-5 whitespace-pre-line"
          }
        >
          {session.error}
        </p>
      )}
      <section className="flex flex-col gap-2">
        <h3 className="text-muted-foreground text-xs font-medium">Result</h3>
        {session.result ? (
          <div className="bg-background rounded-md border px-3 py-2 text-[13px] leading-6 wrap-break-word">
            <Streamdown className="[&_:is(h1,h2,h3,h4)]:mt-4 [&_:is(h1,h2,h3,h4)]:mb-1 [&_:is(h1,h2,h3,h4)]:font-semibold [&_:is(h1,h2,h3,h4):first-child]:mt-0 [&_h1]:text-[15px] [&_h2]:text-sm [&_h3]:text-[13px] [&_h4]:text-[13px]">
              {session.result}
            </Streamdown>
          </div>
        ) : (
          <p className="text-muted-foreground rounded-md border border-dashed px-3 py-2 text-[13px]">
            {isActive(session)
              ? "The agent is still working. Its reply shows up here and in the thread when it's done."
              : session.status === "CANCELLED"
                ? "Stopped before the agent replied."
                : "The agent didn't reply."}
          </p>
        )}
      </section>
      <Prompt text={session.prompt} />
    </div>
  );
}

export function SessionSheet({
  workspaceId,
  sessionId,
  onOpenChange,
}: {
  workspaceId: string;
  sessionId: string | null;
  onOpenChange: (open: boolean) => void;
}) {
  const [stopping, setStopping] = useState(false);
  const [shownId, setShownId] = useState(sessionId);
  if (sessionId && sessionId !== shownId) setShownId(sessionId);
  const detail = api.sessions.get.useQuery(
    { workspaceId, id: shownId ?? "" },
    {
      enabled: Boolean(sessionId),
      refetchInterval: (query) =>
        query.state.data && isActive(query.state.data)
          ? RUNNING_REFRESH_INTERVAL_MS
          : false,
    },
  );
  const session = detail.data;
  const connector = session?.connector ? CONNECTORS[session.connector] : null;

  return (
    <Sheet open={Boolean(sessionId)} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 sm:max-w-xl">
        <SheetHeader className="gap-1 pr-12">
          <SheetTitle className="truncate">
            {session?.title ??
              (detail.isPending ? "Loading session…" : "Session")}
          </SheetTitle>
          <SheetDescription className="truncate">
            {session
              ? [session.context, session.triggerName]
                  .filter(Boolean)
                  .join(" · ")
              : " "}
          </SheetDescription>
        </SheetHeader>

        {detail.isPending && shownId ? (
          <div className="flex flex-col gap-3 px-4" aria-busy="true">
            {Array.from({ length: 5 }, (_, row) => (
              <Skeleton key={row} className="h-4 w-full" />
            ))}
            <Skeleton className="mt-2 h-32 w-full" />
          </div>
        ) : session ? (
          <SheetBody session={session} />
        ) : (
          <p className="text-destructive px-4 text-sm">
            {getErrorMessage(detail.error, "Couldn't load this session.")}
          </p>
        )}

        {session && (
          <SheetFooter className="flex-row justify-end gap-2 border-t">
            {session.url && (
              <Button
                variant="outline"
                size="sm"
                className="cursor-pointer"
                asChild
              >
                <a href={session.url} target="_blank" rel="noreferrer">
                  {connector ? `Open in ${connector.name}` : "Open link"}
                  <ArrowUpRightIcon strokeWidth={1.75} />
                </a>
              </Button>
            )}
            {isActive(session) && (
              <Button
                variant="destructive"
                size="sm"
                className="cursor-pointer"
                onClick={() => setStopping(true)}
              >
                Stop session
              </Button>
            )}
          </SheetFooter>
        )}

        {session && (
          <StopSessionDialog
            workspaceId={workspaceId}
            session={session}
            open={stopping}
            onOpenChange={setStopping}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}
