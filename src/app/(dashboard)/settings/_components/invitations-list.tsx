"use client";

import { formatDistanceToNowStrict } from "date-fns";
import {
  LinkIcon,
  MailIcon,
  MoreHorizontalIcon,
  SendIcon,
  XCircleIcon,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { getErrorMessage } from "@/lib/errors";
import { ROLE_DETAILS } from "@/lib/workspace";
import { api } from "@/trpc/react";

import { SettingsCard, SettingsSection } from "./settings-section";
import type { CurrentWorkspace } from "./types";

export function InvitationsList({ data }: { data: CurrentWorkspace }) {
  const utils = api.useUtils();
  const workspaceId = data.workspace.id;

  const resend = api.workspace.invitations.resend.useMutation({
    onSuccess: async () => {
      await utils.workspace.current.invalidate();
      toast.success("Invite sent again");
    },
    onError: (error) =>
      toast.error(getErrorMessage(error, "Couldn't resend the invite.")),
  });

  const cancel = api.workspace.invitations.cancel.useMutation({
    onSuccess: async () => {
      await utils.workspace.current.invalidate();
      toast.success("Invite revoked");
    },
    onError: (error) =>
      toast.error(getErrorMessage(error, "Couldn't revoke the invite.")),
  });

  const copyLink = async (invitationId: string) => {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/invite/${invitationId}`,
      );
      toast.success("Invite link copied");
    } catch {
      toast.error("Couldn't copy the link.");
    }
  };

  if (data.invitations.length === 0) return null;

  return (
    <SettingsSection
      title="Pending invites"
      description="People who haven't accepted their invitation yet."
    >
      <SettingsCard>
        <ul className="divide-y">
          {data.invitations.map((invitation) => {
            const busy =
              (resend.isPending &&
                resend.variables.invitationId === invitation.id) ||
              (cancel.isPending &&
                cancel.variables.invitationId === invitation.id);

            return (
              <li
                key={invitation.id}
                className="flex items-center gap-3 px-4 py-3"
              >
                <span className="bg-muted text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-full">
                  <MailIcon className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {invitation.email}
                  </p>
                  <p className="text-muted-foreground truncate text-sm">
                    {invitation.isExpired ? (
                      <span className="text-destructive">Expired</span>
                    ) : (
                      `Expires in ${formatDistanceToNowStrict(invitation.expiresAt)}`
                    )}
                    {invitation.invitedBy &&
                      ` · Invited by ${invitation.invitedBy}`}
                  </p>
                </div>
                <Badge variant="outline" className="shrink-0">
                  {ROLE_DETAILS[invitation.role].label}
                </Badge>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      disabled={busy}
                      aria-label={`Actions for ${invitation.email}`}
                    >
                      <MoreHorizontalIcon />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    {!invitation.isExpired && (
                      <DropdownMenuItem
                        className="cursor-pointer"
                        onSelect={() => copyLink(invitation.id)}
                      >
                        <LinkIcon />
                        Copy invite link
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem
                      className="cursor-pointer"
                      onSelect={() =>
                        resend.mutate({
                          workspaceId,
                          invitationId: invitation.id,
                        })
                      }
                    >
                      <SendIcon />
                      Resend invite
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      variant="destructive"
                      className="cursor-pointer"
                      onSelect={() =>
                        cancel.mutate({ invitationId: invitation.id })
                      }
                    >
                      <XCircleIcon />
                      Revoke invite
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            );
          })}
        </ul>
      </SettingsCard>
    </SettingsSection>
  );
}
