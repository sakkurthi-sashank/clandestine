import type { RouterOutputs } from "@/trpc/react";

export type CurrentWorkspace = NonNullable<
  RouterOutputs["workspace"]["current"]
>;

export type WorkspaceMember = CurrentWorkspace["members"][number];

export type WorkspaceInvitation = CurrentWorkspace["invitations"][number];
