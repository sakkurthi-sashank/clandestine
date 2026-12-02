"use client";

import { CpuIcon, PlusIcon, ShieldIcon } from "lucide-react";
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
import { Skeleton } from "@/components/ui/skeleton";
import { getErrorMessage } from "@/lib/errors";
import { AGENT_IDS, AGENTS, type AgentId } from "@/lib/providers";
import { api } from "@/trpc/react";

import { SettingsSection } from "../../_components/settings-section";
import { AddProviderDialog } from "./add-provider-dialog";
import { DeleteProviderDialog } from "./delete-provider-dialog";
import { notifyProviderChecked } from "./notify-provider-result";
import { type ProviderAction, ProviderRow } from "./provider-row";
import { ProvidersSkeleton } from "./providers-skeleton";
import { RenameProviderDialog } from "./rename-provider-dialog";
import type { Provider } from "./types";
import { UpdateCredentialsDialog } from "./update-credentials-dialog";

type ProviderDialog = {
  type: Exclude<ProviderAction, "default" | "check">;
  provider: Provider;
};

function ProviderSection({
  agent,
  providers,
  canManage,
  checkingId,
  onAdd,
  onAction,
}: {
  agent: AgentId;
  providers: Provider[];
  canManage: boolean;
  checkingId: string | null;
  onAdd: () => void;
  onAction: (provider: Provider, action: ProviderAction) => void;
}) {
  const { name, icon: Icon } = AGENTS[agent];
  const headingId = `providers-${agent}`;

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <div className="flex h-8 items-center gap-2">
        <Icon className="size-4 shrink-0" />
        <h2 id={headingId} className="text-sm font-medium">
          {name}
        </h2>
        <span className="text-muted-foreground text-[13px] tabular-nums">
          {providers.length}
        </span>
        {canManage && (
          <Button
            variant="ghost"
            size="sm"
            className="text-muted-foreground ml-auto cursor-pointer"
            aria-label={`Add a ${name} provider`}
            onClick={onAdd}
          >
            <PlusIcon strokeWidth={1.75} />
            Add
          </Button>
        )}
      </div>
      {providers.length > 0 ? (
        <ul className="bg-card divide-y overflow-hidden rounded-xl border">
          {providers.map((provider) => (
            <ProviderRow
              key={provider.id}
              provider={provider}
              canManage={canManage}
              checking={checkingId === provider.id}
              onAction={(action) => onAction(provider, action)}
            />
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground flex h-15 items-center rounded-xl border border-dashed px-4 text-[13px]">
          No {name} providers yet.
        </p>
      )}
    </section>
  );
}

function EmptyProviders({
  canManage,
  onAdd,
}: {
  canManage: boolean;
  onAdd: (agent: AgentId) => void;
}) {
  return (
    <Empty className="flex-none border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <CpuIcon strokeWidth={1.75} />
        </EmptyMedia>
        <EmptyTitle>No providers yet</EmptyTitle>
        <EmptyDescription>
          {canManage
            ? "Add the account Claude Code or Codex should use, like an API key or your cloud provider. Sessions can't start without one."
            : "Sessions can't start until a workspace owner or admin adds a provider."}
        </EmptyDescription>
      </EmptyHeader>
      {canManage && (
        <EmptyContent className="flex-row flex-wrap justify-center gap-2">
          {AGENT_IDS.map((agent) => {
            const { name, icon: Icon } = AGENTS[agent];
            return (
              <Button
                key={agent}
                variant="outline"
                className="cursor-pointer"
                onClick={() => onAdd(agent)}
              >
                <Icon />
                Add {name}
              </Button>
            );
          })}
        </EmptyContent>
      )}
    </Empty>
  );
}

export function ProvidersView() {
  const utils = api.useUtils();
  const list = api.providers.list.useQuery();
  const [adding, setAdding] = useState<{ open: boolean; agent: AgentId }>({
    open: false,
    agent: "claude-code",
  });
  const [dialog, setDialog] = useState<ProviderDialog | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const setDefault = api.providers.setDefault.useMutation({
    onSuccess: async (_, { id }) => {
      const provider = list.data?.providers.find((item) => item.id === id);
      if (provider) {
        toast.success(
          `${provider.name} is now the default for ${AGENTS[provider.agent].name}`,
        );
      }
      await Promise.all([
        utils.providers.list.invalidate(),
        utils.triggers.list.invalidate(),
      ]);
    },
    onError: (error) =>
      toast.error(getErrorMessage(error, "Couldn't change the default.")),
  });

  const check = api.providers.check.useMutation({
    onSuccess: async (result) => {
      notifyProviderChecked(result);
      await Promise.all([
        utils.providers.list.invalidate(),
        utils.triggers.list.invalidate(),
      ]);
    },
    onError: (error) =>
      toast.error(getErrorMessage(error, "Couldn't check the provider.")),
  });

  const data = list.data;
  const openAdd = (agent: AgentId) => setAdding({ open: true, agent });

  const section = (children: React.ReactNode) => (
    <SettingsSection
      title="Providers"
      description="The accounts your coding agents use to reach their models. Choose a default for each agent."
      actions={
        list.isPending ? (
          <Skeleton className="h-8 w-28" />
        ) : (
          data?.canManage && (
            <Button
              size="sm"
              className="cursor-pointer"
              onClick={() => openAdd("claude-code")}
            >
              <PlusIcon data-icon="inline-start" strokeWidth={1.75} />
              Add provider
            </Button>
          )
        )
      }
    >
      {children}
    </SettingsSection>
  );

  if (list.isPending) return section(<ProvidersSkeleton />);

  if (list.error) {
    return section(
      <div className="border-destructive/30 bg-destructive/10 text-destructive flex flex-col gap-3 rounded-lg border p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
        {getErrorMessage(list.error, "Couldn't load your providers.")}
        <Button
          variant="outline"
          size="sm"
          className="cursor-pointer self-start sm:self-auto"
          loading={list.isRefetching}
          onClick={() => list.refetch()}
        >
          Try again
        </Button>
      </div>,
    );
  }

  if (!data) return section(null);

  const handleAction = (provider: Provider, action: ProviderAction) => {
    const input = { workspaceId: data.workspaceId, id: provider.id };
    if (action === "default") {
      setDefault.mutate(input);
    } else if (action === "check") {
      check.mutate(input);
    } else {
      setDialog({ type: action, provider });
      setDialogOpen(true);
    }
  };

  const dialogProps = (type: ProviderDialog["type"]) => ({
    workspaceId: data.workspaceId,
    provider: dialog?.type === type ? dialog.provider : null,
    open: dialogOpen && dialog?.type === type,
    onOpenChange: setDialogOpen,
  });

  return section(
    <>
      {data.providers.length === 0 ? (
        <EmptyProviders canManage={data.canManage} onAdd={openAdd} />
      ) : (
        <div className="flex flex-col gap-6">
          {AGENT_IDS.map((agent) => (
            <ProviderSection
              key={agent}
              agent={agent}
              providers={data.providers.filter(
                (provider) => provider.agent === agent,
              )}
              canManage={data.canManage}
              checkingId={check.isPending ? check.variables.id : null}
              onAdd={() => openAdd(agent)}
              onAction={handleAction}
            />
          ))}
        </div>
      )}

      {!data.canManage && (
        <Note icon={ShieldIcon}>
          Only workspace owners and admins can add or change providers.
        </Note>
      )}

      {data.canManage && (
        <>
          <AddProviderDialog
            workspaceId={data.workspaceId}
            agent={adding.agent}
            providers={data.providers}
            open={adding.open}
            onOpenChange={(open) =>
              setAdding((current) => ({ ...current, open }))
            }
          />
          <UpdateCredentialsDialog {...dialogProps("credentials")} />
          <RenameProviderDialog {...dialogProps("rename")} />
          <DeleteProviderDialog {...dialogProps("delete")} />
        </>
      )}
    </>,
  );
}
