"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { canDeleteWorkspace, canLeaveWorkspace } from "@/lib/workspace";

import { DeleteWorkspaceDialog } from "./delete-workspace-dialog";
import { LeaveWorkspaceDialog } from "./leave-workspace-dialog";
import { SettingsCard, SettingsSection } from "./settings-section";
import type { CurrentWorkspace } from "./types";

function DangerRow({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium">{title}</p>
        <p className="text-muted-foreground text-sm">{description}</p>
      </div>
      <div className="shrink-0">{action}</div>
    </div>
  );
}

export function DangerZone({ data }: { data: CurrentWorkspace }) {
  const [dialog, setDialog] = useState<"leave" | "delete" | null>(null);
  const role = data.currentMember.role;
  const canLeave = canLeaveWorkspace(role, data.ownerCount);

  return (
    <SettingsSection title="Danger zone">
      <SettingsCard className="border-destructive/40 divide-destructive/20 divide-y divide-dashed border-dashed">
        <DangerRow
          title="Leave workspace"
          description={
            canLeave
              ? "You'll lose access right away. You can only rejoin if someone invites you again."
              : "You're the only owner. Make someone else an owner before you leave, or delete the workspace."
          }
          action={
            <Button
              variant="outline"
              size="sm"
              disabled={!canLeave}
              onClick={() => setDialog("leave")}
            >
              Leave workspace
            </Button>
          }
        />
        {canDeleteWorkspace(role) && (
          <DangerRow
            title="Delete workspace"
            description="Permanently delete this workspace and remove everyone from it. This can't be undone."
            action={
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setDialog("delete")}
              >
                Delete workspace
              </Button>
            }
          />
        )}
      </SettingsCard>

      <LeaveWorkspaceDialog
        workspace={data.workspace}
        open={dialog === "leave"}
        onOpenChange={(open) => setDialog(open ? "leave" : null)}
      />
      <DeleteWorkspaceDialog
        workspace={data.workspace}
        open={dialog === "delete"}
        onOpenChange={(open) => setDialog(open ? "delete" : null)}
      />
    </SettingsSection>
  );
}
