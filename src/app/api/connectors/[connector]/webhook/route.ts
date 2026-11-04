import type { NextRequest } from "next/server";

import { getOAuthConnector, receiveWebhook } from "@/server/connectors";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ connector: string }> },
) {
  const { connector: id } = await params;
  const connector = getOAuthConnector(id);
  if (!connector) return new Response(null, { status: 404 });

  const event = await connector.parseWebhook(request);
  if (!event) return new Response(null, { status: 401 });

  await receiveWebhook(connector, event);

  return event.reply
    ? Response.json(event.reply)
    : new Response(null, { status: 200 });
}
