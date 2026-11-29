import { toWorkspaceRole } from "@/lib/workspace";
import { db } from "@/server/db";

export async function getWorkspaceRole(workspaceId: string, userId: string) {
  const member = await db.member.findFirst({
    where: { organizationId: workspaceId, userId },
    select: { role: true },
  });
  return member ? toWorkspaceRole(member.role) : null;
}
