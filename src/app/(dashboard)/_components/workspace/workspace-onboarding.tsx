"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import { FieldSeparator } from "@/components/ui/field";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { WorkspaceAvatar } from "@/components/workspace-avatar";
import { authClient } from "@/lib/auth-client";
import { getErrorMessage } from "@/lib/errors";
import { api } from "@/trpc/react";

import { CreateWorkspaceForm } from "./create-workspace-form";

export function WorkspaceOnboarding() {
  const router = useRouter();
  const utils = api.useUtils();
  const { data: session } = authClient.useSession();
  const { data: invitations = [] } = api.invitation.listMine.useQuery();

  const accept = api.invitation.accept.useMutation({
    onSuccess: async (_, { id }) => {
      const workspace = invitations.find((invitation) => invitation.id === id)
        ?.workspace.name;
      await utils.invalidate();
      toast.success(
        workspace ? `You joined ${workspace}` : "Invitation accepted",
      );
    },
    onError: (error) =>
      toast.error(getErrorMessage(error, "Couldn't accept the invitation.")),
  });

  const signOut = async () => {
    await authClient.signOut();
    router.push("/signin");
  };

  return (
    <main className="bg-background flex min-h-svh flex-col">
      <div className="p-6">
        <BrandLogo />
      </div>
      <div className="flex flex-1 items-center justify-center px-6 pt-6 pb-16">
        <div className="flex w-full max-w-sm flex-col gap-8">
          <header className="flex flex-col gap-1">
            <h1 className="text-2xl font-semibold tracking-tight">
              {invitations.length > 0
                ? "Join or create a workspace"
                : "Create your workspace"}
            </h1>
            <p className="text-muted-foreground text-sm leading-6">
              Workspaces keep your team&apos;s work in one place. You can invite
              people once it&apos;s set up.
            </p>
          </header>

          {invitations.length > 0 && (
            <>
              <ItemGroup className="gap-2">
                {invitations.map((invitation) => (
                  <Item key={invitation.id} variant="outline" size="sm">
                    <ItemMedia>
                      <WorkspaceAvatar
                        id={invitation.workspace.id}
                        name={invitation.workspace.name}
                        className="size-8 text-sm"
                      />
                    </ItemMedia>
                    <ItemContent className="min-w-0">
                      <ItemTitle className="truncate">
                        {invitation.workspace.name}
                      </ItemTitle>
                      <ItemDescription className="truncate">
                        Invited by {invitation.inviterName}
                      </ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <Button
                        size="sm"
                        loading={
                          accept.isPending &&
                          accept.variables.id === invitation.id
                        }
                        disabled={accept.isPending}
                        onClick={() => accept.mutate({ id: invitation.id })}
                      >
                        Join
                      </Button>
                    </ItemActions>
                  </Item>
                ))}
              </ItemGroup>
              <FieldSeparator className="*:data-[slot=field-separator-content]:bg-background">
                Or create a new one
              </FieldSeparator>
            </>
          )}

          <CreateWorkspaceForm
            onCreated={({ name }) => toast.success(`Welcome to ${name}`)}
          />

          {session && (
            <p className="text-muted-foreground text-center text-sm">
              Signed in as {session.user.email}.{" "}
              <button
                type="button"
                onClick={signOut}
                className="hover:text-foreground cursor-pointer underline underline-offset-4"
              >
                Sign out
              </button>
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
