import { z } from "zod";

import { WORKSPACE_ROLES } from "@/lib/workspace";

export const WORKSPACE_NAME_MAX_LENGTH = 48;
export const MAX_INVITES_PER_REQUEST = 20;

export const workspaceNameSchema = z
  .string()
  .trim()
  .min(2, "Use at least 2 characters.")
  .max(
    WORKSPACE_NAME_MAX_LENGTH,
    `Keep it under ${WORKSPACE_NAME_MAX_LENGTH} characters.`,
  );

export const workspaceRoleSchema = z.enum(WORKSPACE_ROLES);

export const createWorkspaceSchema = z.object({ name: workspaceNameSchema });

export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>;

export const inviteMembersSchema = z.object({
  emails: z
    .array(z.email("Enter a valid email address.").toLowerCase())
    .min(1, "Add at least one email address.")
    .max(
      MAX_INVITES_PER_REQUEST,
      `You can invite up to ${MAX_INVITES_PER_REQUEST} people at a time.`,
    ),
  role: workspaceRoleSchema,
});

export type InviteMembersInput = z.infer<typeof inviteMembersSchema>;
