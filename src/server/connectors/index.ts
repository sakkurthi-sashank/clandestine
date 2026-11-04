import {
  constantTimeEqual,
  generateRandomString,
  symmetricDecodeJWT,
  symmetricDecrypt,
  symmetricEncodeJWT,
  symmetricEncrypt,
} from "better-auth/crypto";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { env } from "@/env";
import {
  CONNECTOR_CHANNEL,
  type ConnectorCallbackStatus,
  type ConnectorId,
  connectorIdSchema,
} from "@/lib/connectors";
import { toWorkspaceRole } from "@/lib/workspace";
import { db } from "@/server/db";

import { github } from "./github";
import { jira } from "./jira";
import { linear } from "./linear";
import { sentry } from "./sentry";
import { slack } from "./slack";
import type { ConnectorEvent, OAuthConnector } from "./types";

const OAUTH_CONNECTORS: Partial<Record<ConnectorId, OAuthConnector>> = {
  linear,
  github,
  slack,
  jira,
  sentry,
};

export const AVAILABLE_CONNECTORS = Object.keys(
  OAUTH_CONNECTORS,
) as ConnectorId[];

const STATE_COOKIE = "connector_oauth_state";
const STATE_COOKIE_PATH = "/api/connectors";
const STATE_SALT = "connector-oauth-state";
const STATE_MAX_AGE_SECONDS = 10 * 60;
const REFRESH_BEFORE_EXPIRY_MS = 5 * 60 * 1000;

const invalidGrantSchema = z.object({ error: z.literal("invalid_grant") });

type StoredConnection = {
  externalAccountId: string;
  accessToken: string;
  refreshToken: string | null;
  accessTokenExpiresAt: Date | null;
};

type AuthorizationState = {
  state: string;
  codeVerifier: string;
  connector: ConnectorId;
  workspaceId: string;
  userId: string;
};

export function getOAuthConnector(id: string) {
  const parsed = connectorIdSchema.safeParse(id);
  return parsed.success ? OAUTH_CONNECTORS[parsed.data] : undefined;
}

export async function getWorkspaceRole(workspaceId: string, userId: string) {
  const member = await db.member.findFirst({
    where: { organizationId: workspaceId, userId },
    select: { role: true },
  });
  return member ? toWorkspaceRole(member.role) : null;
}

function encryptToken(data: string) {
  return symmetricEncrypt({ key: env.BETTER_AUTH_SECRET, data });
}

function decryptToken(data: string) {
  return symmetricDecrypt({ key: env.BETTER_AUTH_SECRET, data });
}

function getRedirectURI(id: ConnectorId) {
  return `${env.NEXT_PUBLIC_BASE_URL}/api/connectors/${id}/callback`;
}

function toScriptValue(value: unknown) {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

export function returnToConnectors(
  connector: string,
  status: ConnectorCallbackStatus,
) {
  const url = new URL("/connectors", env.NEXT_PUBLIC_BASE_URL);
  url.searchParams.set("connector", connector);
  url.searchParams.set("status", status);

  const script = [
    `new BroadcastChannel(${toScriptValue(CONNECTOR_CHANNEL)}).postMessage(${toScriptValue({ connector, status })});`,
    "window.close();",
    `if (!window.closed) location.replace(${toScriptValue(url.toString())});`,
  ].join("");

  const response = new NextResponse(
    `<!doctype html><meta name="color-scheme" content="light dark"><title>Connecting…</title><script>${script}</script>`,
    { headers: { "content-type": "text/html; charset=utf-8" } },
  );
  response.cookies.delete({ name: STATE_COOKIE, path: STATE_COOKIE_PATH });
  return response;
}

export async function startAuthorization(
  connector: OAuthConnector,
  { workspaceId, userId }: { workspaceId: string; userId: string },
) {
  const state = generateRandomString(32, "a-z", "A-Z", "0-9");
  const codeVerifier = generateRandomString(64, "a-z", "A-Z", "0-9", "-_");

  const url = await connector.createAuthorizationURL({
    state,
    codeVerifier,
    redirectURI: getRedirectURI(connector.id),
  });

  const payload: AuthorizationState = {
    state,
    codeVerifier,
    connector: connector.id,
    workspaceId,
    userId,
  };

  const response = NextResponse.redirect(url);
  response.cookies.set(
    STATE_COOKIE,
    await symmetricEncodeJWT(
      payload,
      env.BETTER_AUTH_SECRET,
      STATE_SALT,
      STATE_MAX_AGE_SECONDS,
    ),
    {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "lax",
      path: STATE_COOKIE_PATH,
      maxAge: STATE_MAX_AGE_SECONDS,
    },
  );
  return response;
}

export async function readAuthorizationState(
  request: NextRequest,
  connector: OAuthConnector,
) {
  const state = request.nextUrl.searchParams.get("state");
  const stored = await symmetricDecodeJWT<AuthorizationState>(
    request.cookies.get(STATE_COOKIE)?.value ?? "",
    env.BETTER_AUTH_SECRET,
    STATE_SALT,
  );

  if (
    !state ||
    stored?.connector !== connector.id ||
    !constantTimeEqual(state, stored.state)
  ) {
    return null;
  }

  return stored;
}

export async function completeAuthorization(
  connector: OAuthConnector,
  {
    code,
    codeVerifier,
    workspaceId,
    userId,
  }: AuthorizationState & { code: string },
  callback: URLSearchParams,
) {
  const tokens = await connector.exchangeCode({
    code,
    codeVerifier,
    redirectURI: getRedirectURI(connector.id),
    callback,
  });

  if (!tokens.accessToken) {
    throw new Error(`${connector.id} returned no access token`);
  }

  const account = await connector.getAccount(tokens.accessToken, callback);
  await connector.subscribe?.(tokens.accessToken, account.id);

  const data = {
    externalAccountId: account.id,
    externalAccountName: account.name,
    externalAccountUrl: account.url,
    externalAccountImage: account.image,
    externalUserEmail: account.userEmail,
    scopes:
      account.scopes ??
      (tokens.scopes ?? []).flatMap((scope) => scope.split(",")),
    accessToken: await encryptToken(tokens.accessToken),
    refreshToken: tokens.refreshToken
      ? await encryptToken(tokens.refreshToken)
      : null,
    accessTokenExpiresAt: tokens.accessTokenExpiresAt ?? null,
    webhookEventAt: null,
    status: "ACTIVE" as const,
    connectedById: userId,
  };

  await db.connection.upsert({
    where: {
      workspaceId_connector: { workspaceId, connector: connector.id },
    },
    create: { workspaceId, connector: connector.id, ...data },
    update: data,
  });
}

export async function revokeTokens(id: string, connection: StoredConnection) {
  const connector = getOAuthConnector(id);
  if (!connector) return false;

  try {
    const refreshToken = connection.refreshToken
      ? await decryptToken(connection.refreshToken)
      : null;
    const refreshed =
      refreshToken && isExpiring(connection.accessTokenExpiresAt)
        ? await connector.refreshTokens(
            refreshToken,
            connection.externalAccountId,
          )
        : null;

    return await connector.revokeTokens(
      {
        accessToken:
          refreshed?.accessToken ??
          (await decryptToken(connection.accessToken)),
        refreshToken: refreshed?.refreshToken ?? refreshToken,
      },
      connection.externalAccountId,
    );
  } catch (error) {
    console.error(`Couldn't revoke ${id} tokens`, error);
    return false;
  }
}

export async function revokeWorkspaceConnections(workspaceId: string) {
  const connections = await db.connection.findMany({
    where: { workspaceId, status: "ACTIVE" },
    select: {
      connector: true,
      externalAccountId: true,
      accessToken: true,
      refreshToken: true,
      accessTokenExpiresAt: true,
    },
  });

  await Promise.all(
    connections.map(({ connector, ...connection }) =>
      revokeTokens(connector, connection),
    ),
  );
}

function isExpiring(expiresAt: Date | null) {
  return (
    expiresAt !== null &&
    expiresAt.getTime() - Date.now() < REFRESH_BEFORE_EXPIRY_MS
  );
}

export async function getAccessToken(workspaceId: string, id: ConnectorId) {
  const connector = OAUTH_CONNECTORS[id];
  if (!connector) return null;

  return db.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM "connection" WHERE "workspace_id" = ${workspaceId} AND "connector" = ${id} FOR UPDATE`;

      const where = { workspaceId_connector: { workspaceId, connector: id } };
      const connection = await tx.connection.findUnique({
        where,
        select: {
          status: true,
          externalAccountId: true,
          accessToken: true,
          refreshToken: true,
          accessTokenExpiresAt: true,
        },
      });

      if (connection?.status !== "ACTIVE") return null;

      if (!isExpiring(connection.accessTokenExpiresAt)) {
        return decryptToken(connection.accessToken);
      }

      if (!connection.refreshToken) {
        await tx.connection.update({ where, data: { status: "EXPIRED" } });
        return null;
      }

      const tokens = await connector
        .refreshTokens(
          await decryptToken(connection.refreshToken),
          connection.externalAccountId,
        )
        .catch((error: unknown) => {
          if (invalidGrantSchema.safeParse(error).success) return null;
          throw error;
        });

      if (!tokens?.accessToken) {
        await tx.connection.update({ where, data: { status: "EXPIRED" } });
        return null;
      }

      await tx.connection.update({
        where,
        data: {
          accessToken: await encryptToken(tokens.accessToken),
          refreshToken: tokens.refreshToken
            ? await encryptToken(tokens.refreshToken)
            : connection.refreshToken,
          accessTokenExpiresAt: tokens.accessTokenExpiresAt ?? null,
        },
      });

      return tokens.accessToken;
    },
    { timeout: 15_000 },
  );
}

export async function receiveWebhook(
  connector: OAuthConnector,
  event: ConnectorEvent,
) {
  if (!event.accountId) return;

  const where = { connector: connector.id, externalAccountId: event.accountId };

  if (event.revoked) {
    await db.connection.updateMany({ where, data: { status: "EXPIRED" } });
    return;
  }

  await db.connection.updateMany({
    where: { ...where, status: "ACTIVE" },
    data: { webhookEventAt: new Date() },
  });
}

export async function refreshSubscriptions() {
  const subscribed = AVAILABLE_CONNECTORS.filter(
    (id) => OAUTH_CONNECTORS[id]?.subscribe,
  );
  const connections = await db.connection.findMany({
    where: { status: "ACTIVE", connector: { in: subscribed } },
    select: { workspaceId: true, connector: true, externalAccountId: true },
  });

  const results = await Promise.all(
    connections.map(
      async ({ workspaceId, connector: id, externalAccountId }) => {
        const connector = getOAuthConnector(id);
        if (!connector?.subscribe) return true;

        try {
          const accessToken = await getAccessToken(workspaceId, connector.id);
          if (accessToken)
            await connector.subscribe(accessToken, externalAccountId);
          return true;
        } catch (error) {
          console.error(
            `Couldn't refresh ${id} webhooks for ${workspaceId}`,
            error,
          );
          return false;
        }
      },
    ),
  );

  return {
    connections: results.length,
    failed: results.filter((ok) => !ok).length,
  };
}
