"use client";

import { canUpdateWorkspace } from "@/lib/workspace";
import { api } from "@/trpc/react";

import { DangerZone } from "./_components/danger-zone";
import { SettingsSkeleton } from "./_components/settings-skeleton";
import { WorkspaceNameForm } from "./_components/workspace-name-form";

export default function GeneralSettingsPage() {
  const { data, isPending } = api.workspace.current.useQuery();

  if (isPending) return <SettingsSkeleton rows={1} />;
  if (!data) return null;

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
