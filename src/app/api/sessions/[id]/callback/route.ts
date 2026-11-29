import { after, type NextRequest } from "next/server";

import { db } from "@/server/db";
import { finishTurn, verifyCallbackToken } from "@/server/sessions";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
  const session = await db.agentSession.findUnique({
    where: { id },
    select: { turns: true },
  });

  if (!session || !token || !verifyCallbackToken(id, session.turns, token)) {
    return new Response(null, { status: 401 });
  }

  after(() => finishTurn(id, session.turns));
  return new Response(null, { status: 202 });
}
