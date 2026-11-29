"use client";

import { canUpdateWorkspace } from "@/lib/workspace";
import { api } from "@/trpc/react";

import { QueryError } from "../_components/query-error";
import { DangerZone } from "./_components/danger-zone";
import { SettingsSkeleton } from "./_components/settings-skeleton";
import { WorkspaceNameForm } from "./_components/workspace-name-form";

export default function GeneralSettingsPage() {
  const workspace = api.workspace.current.useQuery();
  const { data, isPending } = workspace;

  if (isPending) return <SettingsSkeleton rows={1} />;
  if (!data) {
    return workspace.error ? (
      <QueryError
        query={workspace}
        message="Couldn't load workspace settings."
      />
    ) : null;
  }

  return (
    <>
      <WorkspaceNameForm
        workspace={data.workspace}
        canEdit={canUpdateWorkspace(data.currentMember.role)}
      />
      <DangerZone data={data} />
    </>
  );
}
