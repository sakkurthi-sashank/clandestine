import { createHmac, timingSafeEqual } from "node:crypto";

import { z } from "zod";

import { env } from "@/env";

import type { OAuthConnector } from "./types";

const LINEAR_API = "https://api.linear.app";
const WEBHOOK_MAX_AGE_MS = 60 * 1000;

const ACCOUNT_QUERY = `query {
  viewer { email }
  organization { id name urlKey logoUrl }
}`;

type AccountResponse = {
  data?: {
    viewer: { email: string };
    organization: {
      id: string;
      name: string;
      urlKey: string;
      logoUrl: string | null;
    };
  };
};

const webhookSchema = z.object({
  type: z.string(),
  action: z.string(),
  organizationId: z.string(),
  webhookTimestamp: z.number(),
});

function parseJson(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}

function isSigned(body: string, signature: string | null) {
  if (!signature) return false;

  const expected = createHmac("sha256", env.LINEAR_WEBHOOK_SECRET)
    .update(body)
    .digest();
  const received = Buffer.from(signature, "hex");

  return (
    received.length === expected.length && timingSafeEqual(received, expected)
  );
}

export const linear: OAuthConnector = {
  id: "linear",
  clientId: env.LINEAR_CLIENT_ID,
  clientSecret: env.LINEAR_CLIENT_SECRET,
  authorizationEndpoint: "https://linear.app/oauth/authorize",
  tokenEndpoint: `${LINEAR_API}/oauth/token`,
  revocationEndpoint: `${LINEAR_API}/oauth/revoke`,
  scopeJoiner: ",",
  authorizationParams: { prompt: "consent" },
  async getAccount(accessToken) {
    const response = await fetch(`${LINEAR_API}/graphql`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ query: ACCOUNT_QUERY }),
      signal: AbortSignal.timeout(5000),
    });

    const { data } = (await response.json()) as AccountResponse;

    if (!response.ok || !data) {
      throw new Error(`Linear account lookup failed (${response.status})`);
    }

    return {
      id: data.organization.id,
      name: data.organization.name,
      url: `https://linear.app/${data.organization.urlKey}`,
      image: data.organization.logoUrl,
      userEmail: data.viewer.email,
    };
  },
  async parseWebhook(request) {
    const body = await request.text();
    if (!isSigned(body, request.headers.get("linear-signature"))) return null;

    const event = webhookSchema.safeParse(parseJson(body));
    if (!event.success) return null;

    const { type, action, organizationId, webhookTimestamp } = event.data;
    if (Math.abs(Date.now() - webhookTimestamp) > WEBHOOK_MAX_AGE_MS) {
      return null;
    }

    return {
      accountId: organizationId,
      type,
      action,
      revoked: type === "OAuthApp" && action === "revoked",
    };
  },
};
