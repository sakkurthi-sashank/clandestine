"use client";

import { format } from "date-fns";
import { LogOutIcon, MoreHorizontalIcon, UserMinusIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { getErrorMessage } from "@/lib/errors";
import {
  ROLE_DETAILS,
  assignableRoles,
  canChangeRole,
  canLeaveWorkspace,
  canRemoveMember,
} from "@/lib/workspace";
import { api } from "@/trpc/react";

import { LeaveWorkspaceDialog } from "./leave-workspace-dialog";
import { RolePicker } from "./role-picker";
import { SettingsCard } from "./settings-section";
import type { CurrentWorkspace, WorkspaceMember } from "./types";

function initials(name: string) {
  return name
    .split(/\s+/)
    .map((part) => part.charAt(0))
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

type PendingAction =
  | { type: "remove"; member: WorkspaceMember }
  | { type: "leave" };

export function MembersList({
  data,
  members,
}: {
  data: CurrentWorkspace;
  members: WorkspaceMember[];
}) {
  const utils = api.useUtils();
  const [pending, setPending] = useState<PendingAction | null>(null);
  const actor = data.currentMember;
  const workspaceId = data.workspace.id;
  const canLeave = canLeaveWorkspace(actor.role, data.ownerCount);

  const updateRole = api.workspace.members.updateRole.useMutation({
    onSuccess: async (_, { role, memberId }) => {
      const member = data.members.find(({ id }) => id === memberId);
      await utils.workspace.current.invalidate();
      toast.success(
        `${member?.name ?? "Member"} is now ${role === "admin" ? "an" : "a"} ${ROLE_DETAILS[role].label}`,
      );
    },
    onError: (error) =>
      toast.error(getErrorMessage(error, "Couldn't update the role.")),
  });

  const removeMember = api.workspace.members.remove.useMutation({
    onSuccess: async (_, { memberId }) => {
      const member = data.members.find(({ id }) => id === memberId);
      setPending(null);
      await utils.workspace.current.invalidate();
      toast.success(`${member?.name ?? "Member"} was removed`);
    },
    onError: (error) =>
      toast.error(getErrorMessage(error, "Couldn't remove the member.")),
  });

  if (members.length === 0) {
    return (
      <SettingsCard className="text-muted-foreground px-4 py-10 text-center text-sm">
        No members match your search.
      </SettingsCard>
    );
  }

  return (
    <>
      <SettingsCard>
        <ul className="divide-y">
          {members.map((member) => {
            const isSelf = member.id === actor.id;
            const roleEditable = canChangeRole({
              actorRole: actor.role,
              targetRole: member.role,
              isSelf,
            });
            const removable =
              !isSelf &&
              canRemoveMember({
                actorRole: actor.role,
                targetRole: member.role,
                ownerCount: data.ownerCount,
              });

            return (
              <li key={member.id} className="flex items-center gap-3 px-4 py-3">
                <Avatar>
                  {member.image && (
                    <AvatarImage src={member.image} alt={member.name} />
                  )}
                  <AvatarFallback>{initials(member.name)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {member.name}
                    {isSelf && (
                      <span className="text-muted-foreground font-normal">
                        {" "}
                        (you)
                      </span>
                    )}
                  </p>
                  <p className="text-muted-foreground truncate text-sm">
                    {member.email}
                  </p>
                </div>
                <p className="text-muted-foreground hidden shrink-0 text-sm md:block">
                  Joined {format(member.joinedAt, "MMM d, yyyy")}
                </p>
                {roleEditable ? (
                  <RolePicker
                    value={member.role}
                    roles={assignableRoles(actor.role)}
                    disabled={
                      updateRole.isPending &&
                      updateRole.variables.memberId === member.id
                    }
                    aria-label={`Role for ${member.name}`}
                    onChange={(role) =>
                      role !== member.role &&
                      updateRole.mutate({
                        workspaceId,
                        memberId: member.id,
                        role,
                      })
                    }
                  />
                ) : (
                  <span className="text-muted-foreground w-24 shrink-0 px-2.5 text-sm">
                    {ROLE_DETAILS[member.role].label}
                  </span>
                )}
                {isSelf || removable ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Actions for ${member.name}`}
                      >
                        <MoreHorizontalIcon />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-60">
                      {isSelf ? (
                        <>
                          <DropdownMenuItem
                            variant="destructive"
                            className="cursor-pointer"
                            disabled={!canLeave}
                            onSelect={() => setPending({ type: "leave" })}
                          >
                            <LogOutIcon />
                            Leave workspace
                          </DropdownMenuItem>
                          {!canLeave && (
                            <p className="text-muted-foreground px-2 pt-0.5 pb-1.5 text-xs leading-snug">
                              You&apos;re the only owner. Make someone else an
                              owner before you leave.
                            </p>
                          )}
                        </>
                      ) : (
                        <DropdownMenuItem
                          variant="destructive"
                          className="cursor-pointer"
                          onSelect={() =>
                            setPending({ type: "remove", member })
                          }
                        >
                          <UserMinusIcon />
                          Remove from workspace
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : (
                  <span aria-hidden className="size-8 shrink-0" />
                )}
              </li>
            );
          })}
        </ul>
      </SettingsCard>

      <AlertDialog
        open={pending?.type === "remove"}
        onOpenChange={(open) => !open && setPending(null)}
      >
        <AlertDialogContent>
          {pending?.type === "remove" && (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  Remove {pending.member.name}?
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {pending.member.name} will lose access to{" "}
                  {data.workspace.name} right away. You can invite them again
                  later.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={removeMember.isPending}>
                  Cancel
                </AlertDialogCancel>
                <Button
                  variant="destructive"
                  loading={removeMember.isPending}
                  onClick={() =>
                    removeMember.mutate({
                      workspaceId,
                      memberId: pending.member.id,
                    })
                  }
                >
                  Remove member
                </Button>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>

      <LeaveWorkspaceDialog
        workspace={data.workspace}
        open={pending?.type === "leave"}
        onOpenChange={(open) => !open && setPending(null)}
      />
    </>
  );
}
