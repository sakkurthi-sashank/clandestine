"use client";

import { RefreshCwIcon } from "lucide-react";
import { useEffect } from "react";

import { ErrorState } from "@/components/error-state";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { api } from "@/trpc/react";

import { WorkspaceOnboarding } from "./workspace-onboarding";

export function WorkspaceGate({ children }: { children: React.ReactNode }) {
  const utils = api.useUtils();
  const workspaces = api.workspace.list.useQuery();
  const setActive = api.workspace.setActive.useMutation({
    onSuccess: () => utils.invalidate(),
  });

  const fallbackId =
    workspaces.data && !workspaces.data.activeWorkspaceId
      ? workspaces.data.workspaces[0]?.id
      : undefined;

  useEffect(() => {
    if (fallbackId && setActive.isIdle) {
      setActive.mutate({ workspaceId: fallbackId });
    }
  }, [fallbackId, setActive]);

  if (workspaces.isError || setActive.isError) {
    return (
      <ErrorState
        icon={RefreshCwIcon}
        title="Couldn't load your workspace"
        description="Something went wrong on our end. Please try again."
      >
        <Button onClick={() => window.location.reload()}>Try again</Button>
      </ErrorState>
    );
  }

  if (workspaces.isPending || fallbackId) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Spinner className="size-8" />
      </div>
    );
  }

  if (workspaces.data.workspaces.length === 0) {
    return <WorkspaceOnboarding />;
  }

  return children;
}
