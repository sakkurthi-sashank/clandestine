import { constantTimeEqual } from "better-auth/crypto";
import type { NextRequest } from "next/server";

import { env } from "@/env";
import { refreshSubscriptions } from "@/server/connectors";

export async function GET(request: NextRequest) {
  const authorization = request.headers.get("authorization") ?? "";
  if (!constantTimeEqual(authorization, `Bearer ${env.CRON_SECRET}`)) {
    return new Response(null, { status: 401 });
  }

  return Response.json(await refreshSubscriptions());
}
