import type { NextRequest } from "next/server";

import { auth } from "@/lib/auth";
import { canManageConnectors } from "@/lib/workspace";
import {
  completeAuthorization,
  getOAuthConnector,
  readAuthorizationState,
  returnToConnectors,
} from "@/server/connectors";
import { getWorkspaceRole } from "@/server/workspace";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ connector: string }> },
) {
  const { connector: id } = await params;
  const connector = getOAuthConnector(id);
  const { searchParams } = request.nextUrl;

  if (!connector) return returnToConnectors(id, "failed");

  const error = searchParams.get("error");
  if (error) {
    return returnToConnectors(
      id,
      error === "access_denied" ? "cancelled" : "failed",
    );
  }

  if (searchParams.get("setup_action") === "request") {
    return returnToConnectors(id, "requested");
  }

  const code = searchParams.get("code");
  const state = await readAuthorizationState(request, connector);
  if (!code || !state) return returnToConnectors(id, "expired");

  const session = await auth.api.getSession({ headers: request.headers });
  if (session?.user.id !== state.userId) {
    return returnToConnectors(id, "failed");
  }

  const role = await getWorkspaceRole(state.workspaceId, state.userId);
  if (!role || !canManageConnectors(role)) {
    return returnToConnectors(id, "forbidden");
  }

  try {
    return returnToConnectors(
      id,
      await completeAuthorization(connector, { ...state, code }, searchParams),
    );
  } catch (error) {
    console.error(`Couldn't connect ${id}`, error);
    return returnToConnectors(id, "failed");
  }
}
