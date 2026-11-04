import { z } from "zod";

import { env } from "@/env";
import { CONNECTORS } from "@/lib/connectors";

import type { ConnectorTokenSet, OAuthConnector } from "./types";
import { isSigned, parseJson } from "./webhook";

const SENTRY_API = "https://sentry.io/api/0";

const tokenSchema = z.object({
  token: z.string(),
  refreshToken: z.string(),
  expiresAt: z.string(),
  scopes: z.array(z.string()).optional(),
});

const organizationSchema = z.object({
  slug: z.string(),
  name: z.string(),
  avatar: z
    .object({ avatarType: z.string(), avatarUrl: z.string().nullish() })
    .optional(),
  links: z.object({ organizationUrl: z.string() }).optional(),
});

const webhookSchema = z.object({
  action: z.string(),
  installation: z.object({ uuid: z.string() }),
});

function getInstallation(callback: URLSearchParams) {
  const installationId = callback.get("installationId");
  const orgSlug = callback.get("orgSlug");
  if (!installationId || !orgSlug) {
    throw new Error("Sentry returned no installation");
  }
  return { installationId, orgSlug };
}

async function requestTokens(
  installationId: string,
  grant: Record<string, string>,
): Promise<ConnectorTokenSet> {
  const response = await fetch(
    `${SENTRY_API}/sentry-app-installations/${encodeURIComponent(installationId)}/authorizations/`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...grant,
        client_id: env.SENTRY_CLIENT_ID,
        client_secret: env.SENTRY_CLIENT_SECRET,
      }),
      signal: AbortSignal.timeout(5000),
    },
  );

  if (response.status >= 400 && response.status < 500) return {};
  if (!response.ok) {
    throw new Error(`Sentry token request failed (${response.status})`);
  }

  const { token, refreshToken, expiresAt, scopes } = tokenSchema.parse(
    await response.json(),
  );

  return {
    accessToken: token,
    refreshToken,
    accessTokenExpiresAt: new Date(expiresAt),
    scopes: scopes ?? CONNECTORS.sentry.access.map(({ scope }) => scope),
  };
}

export const sentry: OAuthConnector = {
  id: "sentry",
  async createAuthorizationURL({ state }) {
    const url = new URL(
      `https://sentry.io/sentry-apps/${env.SENTRY_APP_SLUG}/external-install/`,
    );
    url.searchParams.set("state", state);
    return url;
  },
  async exchangeCode({ code, callback }) {
    const { installationId } = getInstallation(callback);
    return requestTokens(installationId, {
      grant_type: "authorization_code",
      code,
    });
  },
  async refreshTokens(refreshToken, installationId) {
    return requestTokens(installationId, {
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    });
  },
  async getAccount(accessToken, callback) {
    const { installationId, orgSlug } = getInstallation(callback);

    const response = await fetch(
      `${SENTRY_API}/organizations/${encodeURIComponent(orgSlug)}/`,
      {
        headers: { authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(5000),
      },
    );

    if (!response.ok) {
      throw new Error(`Sentry organization lookup failed (${response.status})`);
    }

    const { slug, name, avatar, links } = organizationSchema.parse(
      await response.json(),
    );

    return {
      id: installationId,
      name,
      url: links?.organizationUrl ?? `https://${slug}.sentry.io`,
      image:
        avatar?.avatarType === "upload" ? (avatar.avatarUrl ?? null) : null,
      userEmail: null,
    };
  },
  async revokeTokens() {
    return false;
  },
  async parseWebhook(request) {
    const body = await request.text();
    const signature = request.headers.get("sentry-hook-signature");
    if (!isSigned(body, signature, env.SENTRY_CLIENT_SECRET)) return null;

    const resource = request.headers.get("sentry-hook-resource");
    const event = webhookSchema.safeParse(parseJson(body));
    if (!resource || !event.success) return null;

    const { action, installation } = event.data;

    return {
      accountId: installation.uuid,
      type: resource,
      action,
      revoked: resource === "installation" && action === "deleted",
    };
  },
};
