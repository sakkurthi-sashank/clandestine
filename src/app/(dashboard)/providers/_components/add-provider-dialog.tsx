"use client";

import { useState } from "react";

import { Dialog, DialogContent } from "@/components/ui/dialog";
import { getErrorMessage } from "@/lib/errors";
import {
  type AgentId,
  PROVIDER_METHODS,
  type ProviderMethodId,
  defaultProviderValues,
} from "@/lib/providers";
import { api } from "@/trpc/react";

import { MethodPicker } from "./method-picker";
import { notifyProviderSaved } from "./notify-provider-result";
import { ProviderForm } from "./provider-form";
import type { Provider } from "./types";

function uniqueName(base: string, taken: string[]) {
  const names = new Set(taken.map((name) => name.toLowerCase()));
  let name = base;
  for (let index = 2; names.has(name.toLowerCase()); index++) {
    name = `${base} ${index}`;
  }
  return name;
}

function AddProviderFlow({
  workspaceId,
  initialAgent,
  providers,
  onBusyChange,
  onAdded,
}: {
  workspaceId: string;
  initialAgent: AgentId;
  providers: Provider[];
  onBusyChange: (busy: boolean) => void;
  onAdded: () => void;
}) {
  const utils = api.useUtils();
  const [agent, setAgent] = useState(initialAgent);
  const [methodId, setMethodId] = useState<ProviderMethodId | null>(null);

  const create = api.providers.create.useMutation({
    onMutate: () => onBusyChange(true),
    onSettled: () => onBusyChange(false),
    onSuccess: async (provider) => {
      onAdded();
      notifyProviderSaved(provider, "added");
      await Promise.all([
        utils.providers.list.invalidate(),
        utils.triggers.list.invalidate(),
        utils.dashboard.invalidate(),
      ]);
    },
  });

  if (!methodId) {
    return (
      <MethodPicker
        agent={agent}
        onAgentChange={setAgent}
        onSelect={setMethodId}
      />
    );
  }

  const method = PROVIDER_METHODS[methodId];

  return (
    <ProviderForm
      key={methodId}
      method={methodId}
      mode="create"
      defaultValues={{
        name: uniqueName(
          method.defaultName,
          providers.map(({ name }) => name),
        ),
        makeDefault: false,
        values: defaultProviderValues(method),
      }}
      showMakeDefault={providers.some(
        (provider) => provider.agent === method.agent,
      )}
      pending={create.isPending}
      error={
        create.error
          ? getErrorMessage(create.error, "Couldn't add the provider.")
          : null
      }
      onBack={() => {
        create.reset();
        setMethodId(null);
      }}
      onSubmit={(values) =>
        create.mutate({ workspaceId, method: methodId, ...values })
      }
    />
  );
}

export function AddProviderDialog({
  workspaceId,
  agent,
  providers,
  open,
  onOpenChange,
}: {
  workspaceId: string;
  agent: AgentId;
  providers: Provider[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [busy, setBusy] = useState(false);

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent className="max-h-[calc(100svh-2rem)] grid-rows-[minmax(0,1fr)_auto] gap-0 overflow-hidden p-0 sm:max-w-lg">
        <AddProviderFlow
          workspaceId={workspaceId}
          initialAgent={agent}
          providers={providers}
          onBusyChange={setBusy}
          onAdded={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
