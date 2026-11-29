export const WORKSPACE_ROLES = ["owner", "admin", "member"] as const;

export const INVITATION_EXPIRES_IN_DAYS = 7;

export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];

export const ROLE_DETAILS: Record<
  WorkspaceRole,
  { label: string; description: string }
> = {
  owner: {
    label: "Owner",
    description:
      "Full access, including managing owners and deleting the workspace.",
  },
  admin: {
    label: "Admin",
    description: "Can manage members, invitations and workspace settings.",
  },
  member: {
    label: "Member",
    description: "Can use the workspace, but can't manage members or settings.",
  },
};

export function roleWithArticle(role: WorkspaceRole) {
  const { label } = ROLE_DETAILS[role];
  return `${/^[aeiou]/i.test(label) ? "an" : "a"} ${label}`;
}

export function toWorkspaceRole(
  role: string | null | undefined,
): WorkspaceRole {
  const roles = (role ?? "").split(",").map((value) => value.trim());
  return WORKSPACE_ROLES.find((value) => roles.includes(value)) ?? "member";
}

export function canManageMembers(role: WorkspaceRole) {
  return role === "owner" || role === "admin";
}

export function canUpdateWorkspace(role: WorkspaceRole) {
  return role === "owner" || role === "admin";
}

export function canManageConnectors(role: WorkspaceRole) {
  return role === "owner" || role === "admin";
}

export function canManageProviders(role: WorkspaceRole) {
  return role === "owner" || role === "admin";
}

export function canManageTriggers(role: WorkspaceRole) {
  return role === "owner" || role === "admin";
}

export function canDeleteWorkspace(role: WorkspaceRole) {
  return role === "owner";
}

export function assignableRoles(role: WorkspaceRole): WorkspaceRole[] {
  if (role === "owner") return ["owner", "admin", "member"];
  if (role === "admin") return ["admin", "member"];
  return [];
}

export function canChangeRole({
  actorRole,
  targetRole,
  isSelf,
}: {
  actorRole: WorkspaceRole;
  targetRole: WorkspaceRole;
  isSelf: boolean;
}) {
  if (isSelf || !canManageMembers(actorRole)) return false;
  return targetRole !== "owner" || actorRole === "owner";
}

export function canRemoveMember({
  actorRole,
  targetRole,
  ownerCount,
}: {
  actorRole: WorkspaceRole;
  targetRole: WorkspaceRole;
  ownerCount: number;
}) {
  if (!canManageMembers(actorRole)) return false;
  if (targetRole === "owner") return actorRole === "owner" && ownerCount > 1;
  return true;
}

export function canLeaveWorkspace(role: WorkspaceRole, ownerCount: number) {
  return role !== "owner" || ownerCount > 1;
}
