import {
  BookmarkIcon,
  CableIcon,
  CircleCheckIcon,
  CircleXIcon,
  CpuIcon,
  type LucideIcon,
  ServerIcon,
} from "lucide-react";
import Link from "next/link";

import { CONNECTORS } from "@/lib/connectors";
import { cn } from "@/lib/utils";
import { canManageConnectors, canManageProviders } from "@/lib/workspace";

import { DashboardCard } from "./dashboard-card";
import type { Overview } from "./types";

type Item = {
  key: string;
  icon: LucideIcon;
  title: string;
  detail: string;
  href?: string;
  action?: string;
  tone: "bad" | "neutral";
};

function attentionItems(overview: Overview): Item[] {
  const { setup, failures, memory, role } = overview;
  return [
    ...setup.expired.map((connector) => ({
      key: `expired-${connector}`,
      icon: CableIcon,
      title: `${CONNECTORS[connector].name} needs reconnecting`,
      detail: "Its access expired, so its triggers can't run.",
      ...(canManageConnectors(role) && {
        href: "/connectors",
        action: "Reconnect",
      }),
      tone: "bad" as const,
    })),
    ...(setup.sandboxesReady
      ? []
      : [
          {
            key: "sandboxes",
            icon: ServerIcon,
            title: "Sessions can't run yet",
            detail: "Add an E2B API key to this deployment to start sandboxes.",
            tone: "bad" as const,
          },
        ]),
    ...(setup.hasProvider
      ? []
      : [
          {
            key: "provider",
            icon: CpuIcon,
            title: "No provider for the agents",
            detail: "Sessions fail until there's an account to run them with.",
            ...(canManageProviders(role) && {
              href: "/settings/providers",
              action: "Add one",
            }),
            tone: "bad" as const,
          },
        ]),
    ...failures.map((session) => ({
      key: session.id,
      icon: CircleXIcon,
      title: session.title,
      detail: session.error ?? `${session.triggerName} failed`,
      href: `/sessions?session=${session.id}`,
      action: "Open",
      tone: "bad" as const,
    })),
    ...(memory.suggested
      ? [
          {
            key: "memory",
            icon: BookmarkIcon,
            title: `${memory.suggested} memory ${memory.suggested === 1 ? "suggestion" : "suggestions"} to review`,
            detail: "Clandestine noticed things it could remember next time.",
            href: "/settings/memory?view=suggestions",
            action: "Review",
            tone: "neutral" as const,
          },
        ]
      : []),
  ];
}

export function AttentionCard({ overview }: { overview: Overview }) {
  const items = attentionItems(overview);

  return (
    <DashboardCard title="Needs attention">
      {items.length === 0 ? (
        <div className="text-muted-foreground flex items-center gap-2 border-t px-4 py-4 text-[13px]">
          <CircleCheckIcon
            aria-hidden
            strokeWidth={2}
            className="text-primary dark:text-chart-2 size-4 shrink-0"
          />
          All clear. Nothing failed in this period.
        </div>
      ) : (
        <ul className="divide-y border-t">
          {items.map(
            ({ key, icon: Icon, title, detail, href, action, tone }) => {
              const body = (
                <>
                  <Icon
                    aria-hidden
                    strokeWidth={1.75}
                    className={cn(
                      "mt-0.5 size-4 shrink-0",
                      tone === "bad"
                        ? "text-destructive"
                        : "text-muted-foreground",
                    )}
                  />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate text-[13px] font-medium">
                      {title}
                    </span>
                    <span className="text-muted-foreground line-clamp-2 text-xs leading-4">
                      {detail}
                    </span>
                  </span>
                  {action && (
                    <span className="text-muted-foreground shrink-0 text-xs font-medium">
                      {action}
                    </span>
                  )}
                </>
              );
              return (
                <li key={key}>
                  {href ? (
                    <Link
                      href={href}
                      className="hover:bg-accent/60 focus-visible:ring-ring/50 flex items-start gap-3 px-4 py-3 transition-colors duration-150 outline-none focus-visible:ring-3 focus-visible:ring-inset"
                    >
                      {body}
                    </Link>
                  ) : (
                    <div className="flex items-start gap-3 px-4 py-3">
                      {body}
                    </div>
                  )}
                </li>
              );
            },
          )}
        </ul>
      )}
    </DashboardCard>
  );
}
