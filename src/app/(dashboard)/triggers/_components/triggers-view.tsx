"use client";

import { PlusIcon, ShieldIcon } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

import { Note } from "@/components/note";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getErrorMessage } from "@/lib/errors";
import { api } from "@/trpc/react";

import { PageHeader } from "../../_components/page-header";
import { TriggerRow } from "./trigger-row";
import { TriggersSkeleton } from "./triggers-skeleton";
import type { Trigger, TriggersData } from "./types";

function TriggerSection({
  title,
  triggers,
  data,
  empty,
  onToggle,
}: {
  title: string;
  triggers: Trigger[];
  data: TriggersData;
  empty: React.ReactNode;
  onToggle: (trigger: Trigger, enabled: boolean) => void;
}) {
  const headingId = `triggers-${title.toLowerCase()}`;

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <div className="flex h-8 items-center gap-2">
        <h2 id={headingId} className="text-sm font-medium">
          {title}
        </h2>
        <span className="text-muted-foreground text-[13px] tabular-nums">
          {triggers.length}
        </span>
      </div>
      {triggers.length > 0 ? (
        <ul className="bg-card divide-y overflow-hidden rounded-xl border">
          {triggers.map((trigger) => (
            <TriggerRow
              key={trigger.key}
              trigger={trigger}
              connected={data.connected.includes(trigger.connector)}
              canManage={data.canManage}
              onToggle={(enabled) => onToggle(trigger, enabled)}
            />
          ))}
        </ul>
      ) : (
        empty
      )}
    </section>
  );
}

export function TriggersView() {
  const utils = api.useUtils();
  const list = api.triggers.list.useQuery();

  const setEnabled = api.triggers.setEnabled.useMutation({
    onMutate: async ({ key, enabled }) => {
      await utils.triggers.list.cancel();
      const previous = utils.triggers.list.getData();
      utils.triggers.list.setData(undefined, (data) =>
        data
          ? {
              ...data,
              triggers: data.triggers.map((trigger) =>
                trigger.key === key ? { ...trigger, enabled } : trigger,
              ),
            }
          : data,
      );
      return { previous };
    },
    onSuccess: (_, { key, enabled }) => {
      const trigger = list.data?.triggers.find((item) => item.key === key);
      if (trigger) {
        toast.success(`${trigger.name} is ${enabled ? "on" : "off"}`);
      }
    },
    onError: (error, _, context) => {
      utils.triggers.list.setData(undefined, context?.previous);
      toast.error(getErrorMessage(error, "Couldn't change the trigger."));
    },
    onSettled: () => utils.triggers.list.invalidate(),
  });

  const data = list.data;

  const header = (
    <PageHeader
      title="Triggers"
      description="Decide when Clandestine starts a session and what it does. Built-in triggers handle mentions and reviews, and you can add your own for anything else."
      action={
        list.isPending ? (
          <Skeleton className="h-9 w-32" />
        ) : (
          data?.canManage && (
            <Button className="cursor-pointer" asChild>
              <Link href="/triggers/new">
                <PlusIcon strokeWidth={1.75} />
                New trigger
              </Link>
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
        <TriggersSkeleton />
      </>
    );
  }

  if (list.error) {
    return (
      <>
        {header}
        <div className="border-destructive/30 bg-destructive/10 text-destructive flex flex-col gap-3 rounded-lg border p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          {getErrorMessage(list.error, "Couldn't load your triggers.")}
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

  const toggle = (trigger: Trigger, enabled: boolean) =>
    setEnabled.mutate({
      workspaceId: data.workspaceId,
      key: trigger.key,
      enabled,
    });

  return (
    <>
      {header}

      <div className="flex flex-col gap-6">
        <TriggerSection
          title="Built-in"
          triggers={data.triggers.filter((trigger) => trigger.builtinKey)}
          data={data}
          empty={null}
          onToggle={toggle}
        />
        <TriggerSection
          title="Custom"
          triggers={data.triggers.filter((trigger) => !trigger.builtinKey)}
          data={data}
          empty={
            <div className="text-muted-foreground flex min-h-15 flex-col justify-center gap-3 rounded-xl border border-dashed px-4 py-3 text-[13px] sm:flex-row sm:items-center sm:justify-between">
              <span>
                No custom triggers yet. Add one to start sessions when issues
                are opened, labels change or pull requests get new commits.
              </span>
              {data.canManage && (
                <Button
                  variant="outline"
                  size="sm"
                  className="shrink-0 cursor-pointer self-start sm:self-auto"
                  asChild
                >
                  <Link href="/triggers/new">
                    <PlusIcon strokeWidth={1.75} />
                    New trigger
                  </Link>
                </Button>
              )}
            </div>
          }
          onToggle={toggle}
        />
      </div>

      {!data.canManage && (
        <Note icon={ShieldIcon}>
          Only workspace owners and admins can change triggers.
        </Note>
      )}
    </>
  );
}
