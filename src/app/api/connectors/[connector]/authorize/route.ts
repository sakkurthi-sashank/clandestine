import type { NextRequest } from "next/server";

import { auth } from "@/lib/auth";
import { canManageConnectors } from "@/lib/workspace";
import {
  getOAuthConnector,
  returnToConnectors,
  startAuthorization,
} from "@/server/connectors";
import { getWorkspaceRole } from "@/server/workspace";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ connector: string }> },
) {
  const { connector: id } = await params;
  const connector = getOAuthConnector(id);
  const workspaceId = request.nextUrl.searchParams.get("workspaceId");
  const session = await auth.api.getSession({ headers: request.headers });

  if (!connector || !workspaceId || !session) {
    return returnToConnectors(id, "failed");
  }

  const role = await getWorkspaceRole(workspaceId, session.user.id);

  if (!role || !canManageConnectors(role)) {
    return returnToConnectors(id, "forbidden");
  }

  return startAuthorization(connector, {
    workspaceId,
    userId: session.user.id,
  });
}
