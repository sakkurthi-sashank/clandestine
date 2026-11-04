import { createAuthorizationURL } from "better-auth/oauth2";
import { z } from "zod";

import { env } from "@/env";
import { CONNECTORS } from "@/lib/connectors";

import { oauth2Tokens } from "./oauth2";
import type { OAuthConnector } from "./types";
import { isSigned, parseJson } from "./webhook";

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

export const linear: OAuthConnector = {
  id: "linear",
  ...oauth2Tokens({
    clientId: env.LINEAR_CLIENT_ID,
    clientSecret: env.LINEAR_CLIENT_SECRET,
    tokenEndpoint: `${LINEAR_API}/oauth/token`,
    pkce: true,
  }),
  createAuthorizationURL({ state, codeVerifier, redirectURI }) {
    return createAuthorizationURL({
      id: "linear",
      options: {
        clientId: env.LINEAR_CLIENT_ID,
        clientSecret: env.LINEAR_CLIENT_SECRET,
      },
      authorizationEndpoint: "https://linear.app/oauth/authorize",
      redirectURI,
      scopes: CONNECTORS.linear.access.map(({ scope }) => scope),
      scopeJoiner: ",",
      additionalParams: { prompt: "consent" },
      state,
      codeVerifier,
    });
  },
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
  async revokeTokens({ accessToken, refreshToken }) {
    const [token, hint] = refreshToken
      ? [refreshToken, "refresh_token"]
      : [accessToken, "access_token"];

    const response = await fetch(`${LINEAR_API}/oauth/revoke`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token, token_type_hint: hint }),
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      throw new Error(`Linear revocation failed (${response.status})`);
    }
    return true;
  },
  async parseWebhook(request) {
    const body = await request.text();
    const signature = request.headers.get("linear-signature");
    if (!isSigned(body, signature, env.LINEAR_WEBHOOK_SECRET)) return null;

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
