"use client";

import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { getErrorMessage } from "@/lib/errors";
import {
  INVITATION_EXPIRES_IN_DAYS,
  ROLE_DETAILS,
  assignableRoles,
  type WorkspaceRole,
} from "@/lib/workspace";
import { api } from "@/trpc/react";

import { EmailTagsInput } from "./email-tags-input";
import { RolePicker } from "./role-picker";

type Failure = { email: string; message: string };

export function InviteMembersDialog({
  workspace,
  actorRole,
  open,
  onOpenChange,
}: {
  workspace: { id: string; name: string };
  actorRole: WorkspaceRole;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const utils = api.useUtils();
  const [emails, setEmails] = useState<string[]>([]);
  const [role, setRole] = useState<WorkspaceRole>("member");
  const [inputError, setInputError] = useState<string | null>(null);
  const [failures, setFailures] = useState<Failure[]>([]);

  const reset = () => {
    setEmails([]);
    setRole("member");
    setInputError(null);
    setFailures([]);
  };

  const invite = api.workspace.invitations.create.useMutation({
    onSuccess: async ({ invited, failed }) => {
      await utils.workspace.current.invalidate();

      if (invited.length > 0) {
        toast.success(
          invited.length === 1
            ? `Invite sent to ${invited[0]}`
            : `${invited.length} invites sent`,
        );
      }

      if (failed.length === 0) {
        onOpenChange(false);
        reset();
        return;
      }

      setEmails(failed.map(({ email }) => email));
      setFailures(failed);
    },
    onError: (error) =>
      toast.error(
        getErrorMessage(error, "Couldn't send the invites. Please try again."),
      ),
  });

  const submit = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inputError || invite.isPending) return;
    if (emails.length === 0) {
      setInputError((current) => current ?? "Add at least one email address.");
      return;
    }
    setFailures([]);
    invite.mutate({ workspaceId: workspace.id, emails, role });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !invite.isPending) reset();
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={submit} noValidate className="flex flex-col gap-6">
          <DialogHeader>
            <DialogTitle>Invite to {workspace.name}</DialogTitle>
            <DialogDescription>
              Each person gets an email with a link to join. Invites expire
              after {INVITATION_EXPIRES_IN_DAYS} days.
            </DialogDescription>
          </DialogHeader>

          <FieldGroup>
            <Field data-invalid={!!inputError || failures.length > 0}>
              <FieldLabel htmlFor="invite-emails">Email addresses</FieldLabel>
              <EmailTagsInput
                id="invite-emails"
                value={emails}
                disabled={invite.isPending}
                invalid={!!inputError}
                errorEmails={failures.map(({ email }) => email)}
                onInvalid={setInputError}
                onChange={(next) => {
                  setEmails(next);
                  setFailures((current) =>
                    current.filter(({ email }) => next.includes(email)),
                  );
                }}
              />
              {inputError ? (
                <FieldError>{inputError}</FieldError>
              ) : failures.length > 0 ? (
                <ul className="text-destructive flex flex-col gap-1 text-sm">
                  {failures.map(({ email, message }) => (
                    <li key={email}>
                      <span className="font-medium">{email}</span>: {message}
                    </li>
                  ))}
                </ul>
              ) : (
                <FieldDescription>
                  Separate multiple addresses with commas or spaces.
                </FieldDescription>
              )}
            </Field>

            <Field>
              <FieldLabel htmlFor="invite-role">Role</FieldLabel>
              <RolePicker
                id="invite-role"
                value={role}
                roles={assignableRoles(actorRole)}
                onChange={setRole}
                disabled={invite.isPending}
                className="h-9 w-full"
              />
              <FieldDescription>
                {ROLE_DETAILS[role].description}
              </FieldDescription>
            </Field>
          </FieldGroup>

          <DialogFooter>
            <DialogClose asChild>
              <Button
                type="button"
                variant="outline"
                disabled={invite.isPending}
              >
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" loading={invite.isPending}>
              {emails.length > 1
                ? `Send ${emails.length} invites`
                : "Send invite"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
