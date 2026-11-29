"use client";

import { useState } from "react";

import { Dialog, DialogContent } from "@/components/ui/dialog";
import { getErrorMessage } from "@/lib/errors";
import { PROVIDER_METHODS, defaultProviderValues } from "@/lib/providers";
import { api } from "@/trpc/react";

import { notifyProviderSaved } from "./notify-provider-result";
import { ProviderForm } from "./provider-form";
import type { Provider } from "./types";

function UpdateCredentialsForm({
  workspaceId,
  provider,
  onBusyChange,
  onUpdated,
}: {
  workspaceId: string;
  provider: Provider;
  onBusyChange: (busy: boolean) => void;
  onUpdated: () => void;
}) {
  const utils = api.useUtils();
  const update = api.providers.updateCredentials.useMutation({
    onMutate: () => onBusyChange(true),
    onSettled: () => onBusyChange(false),
    onSuccess: async (result) => {
      onUpdated();
      notifyProviderSaved(result, "updated");
      await Promise.all([
        utils.providers.list.invalidate(),
        utils.triggers.list.invalidate(),
      ]);
    },
  });

  return (
    <ProviderForm
      method={provider.method}
      mode="update"
      defaultValues={{
        name: provider.name,
        makeDefault: false,
        values: {
          ...defaultProviderValues(PROVIDER_METHODS[provider.method]),
          ...provider.settings,
        },
      }}
      secretHint={provider.secretHint}
      pending={update.isPending}
      error={
        update.error
          ? getErrorMessage(update.error, "Couldn't update the credentials.")
          : null
      }
      onSubmit={({ values }) =>
        update.mutate({ workspaceId, id: provider.id, values })
      }
    />
  );
}

export function UpdateCredentialsDialog({
  workspaceId,
  provider,
  open,
  onOpenChange,
}: {
  workspaceId: string;
  provider: Provider | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [busy, setBusy] = useState(false);

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent className="max-h-[calc(100svh-2rem)] grid-rows-[minmax(0,1fr)_auto] gap-0 overflow-hidden p-0 sm:max-w-lg">
        {provider && (
          <UpdateCredentialsForm
            workspaceId={workspaceId}
            provider={provider}
            onBusyChange={setBusy}
            onUpdated={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
