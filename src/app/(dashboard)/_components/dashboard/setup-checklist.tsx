"use client";

import { CheckIcon, XIcon } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  type WorkspaceRole,
  canManageConnectors,
  canManageProviders,
  canManageTriggers,
} from "@/lib/workspace";

import type { Overview } from "./types";

export function setupSteps(setup: Overview["setup"]) {
  return [
    {
      key: "connect",
      title: "Connect GitHub, Linear or Slack",
      detail: "So Clandestine can hear when someone needs it.",
      done: setup.connected.length > 0,
      href: "/connectors",
      action: "Connect",
      allowed: canManageConnectors,
    },
    {
      key: "provider",
      title: "Add a provider",
      detail: "The Claude Code or Codex account sessions run with.",
      done: setup.hasProvider,
      href: "/settings/providers",
      action: "Add provider",
      allowed: canManageProviders,
    },
    {
      key: "trigger",
      title: "Turn on a trigger",
      detail: "Built-in triggers cover mentions, reviews and delegated issues.",
      done: setup.activeTriggers > 0,
      href: "/triggers",
      action: "Review triggers",
      allowed: canManageTriggers,
    },
    {
      key: "session",
      title: "Start your first session",
      detail:
        "Mention Clandestine on an issue or in Slack, or assign it a Linear issue.",
      done: setup.hasSession,
      href: "/sessions",
      action: "Open sessions",
      allowed: () => true,
    },
  ];
}

export function SetupChecklist({
  setup,
  role,
  onDismiss,
}: {
  setup: Overview["setup"];
  role: WorkspaceRole;
  onDismiss?: () => void;
}) {
  const steps = setupSteps(setup);
  const done = steps.filter((step) => step.done).length;
  const next = steps.find((step) => !step.done);

  return (
    <section
      aria-labelledby="dashboard-setup"
      className="bg-card relative flex flex-col gap-4 rounded-xl border p-4"
    >
      <div className="flex items-start justify-between gap-3 pr-8">
        <div className="flex flex-col gap-1">
          <h2 id="dashboard-setup" className="text-sm font-medium">
            Get Clandestine working
          </h2>
          <p className="text-muted-foreground text-[13px]">
            {done} of {steps.length} done. Once it&apos;s set up, this page
            shows what it&apos;s working on and how it&apos;s going.
          </p>
        </div>
      </div>
      {onDismiss && (
        <Button
          variant="ghost"
          size="icon-sm"
          className="absolute top-3 right-3 cursor-pointer"
          aria-label="Hide setup steps"
          onClick={onDismiss}
        >
          <XIcon strokeWidth={1.75} />
        </Button>
      )}
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={steps.length}
        aria-valuenow={done}
        aria-label="Setup progress"
        className="bg-primary/15 h-1.5 overflow-hidden rounded-full"
      >
        <div
          className="bg-primary h-full rounded-full transition-[width] duration-150"
          style={{ width: `${(done / steps.length) * 100}%` }}
        />
      </div>
      <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((step, index) => (
          <li
            key={step.key}
            className={cn(
              "flex flex-col gap-3 rounded-lg border p-3",
              step.key === next?.key && "border-primary/40 bg-primary/5",
            )}
          >
            <div className="flex items-start gap-2.5">
              <span
                className={cn(
                  "mt-px flex size-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-medium tabular-nums",
                  step.done
                    ? "bg-primary border-primary text-primary-foreground"
                    : "text-muted-foreground",
                )}
              >
                {step.done ? (
                  <CheckIcon strokeWidth={2.5} className="size-3" />
                ) : (
                  index + 1
                )}
                <span className="sr-only">{step.done ? "Done" : "To do"}</span>
              </span>
              <div className="flex min-w-0 flex-col gap-0.5">
                <p
                  className={cn(
                    "text-[13px] font-medium",
                    step.done && "text-muted-foreground line-through",
                  )}
                >
                  {step.title}
                </p>
                <p className="text-muted-foreground text-xs leading-4">
                  {step.detail}
                </p>
              </div>
            </div>
            {!step.done && step.allowed(role) && (
              <Button
                variant={step.key === next?.key ? "default" : "outline"}
                size="sm"
                className="mt-auto cursor-pointer self-start"
                asChild
              >
                <Link href={step.href}>{step.action}</Link>
              </Button>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
