import {
  constantTimeEqual,
  generateRandomString,
  symmetricDecodeJWT,
  symmetricEncodeJWT,
} from "better-auth/crypto";
import { after, type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { env } from "@/env";
import {
  CONNECTOR_CHANNEL,
  type ConnectorCallbackStatus,
  type ConnectorId,
  connectorIdSchema,
} from "@/lib/connectors";
import { recordActivity } from "@/server/activity";
import { decryptSecret, encryptSecret } from "@/server/crypto";
import { db } from "@/server/db";
import { reconcileSessions } from "@/server/sessions";
import { dispatchTrigger } from "@/server/sessions/dispatch";

import { github } from "./github";
import { linear } from "./linear";
import { slack } from "./slack";
import type { ConnectorEvent, OAuthConnector } from "./types";

const OAUTH_CONNECTORS: Partial<Record<ConnectorId, OAuthConnector>> = {
  linear,
  github,
  slack,
};

export const AVAILABLE_CONNECTORS = Object.keys(
  OAUTH_CONNECTORS,
) as ConnectorId[];

const stateCookie = (connector: string) => `connector_oauth_state_${connector}`;
const STATE_COOKIE_PATH = "/api/connectors";
const STATE_SALT = "connector-oauth-state";
const STATE_MAX_AGE_SECONDS = 10 * 60;
const REFRESH_BEFORE_EXPIRY_MS = 5 * 60 * 1000;

const invalidGrantSchema = z.object({ error: z.literal("invalid_grant") });

type StoredConnection = {
  workspaceId: string;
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
  response.cookies.delete({
    name: stateCookie(connector),
    path: STATE_COOKIE_PATH,
  });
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
    stateCookie(connector.id),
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
    request.cookies.get(stateCookie(connector.id))?.value ?? "",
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
): Promise<ConnectorCallbackStatus> {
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

  const taken = await db.connection.count({
    where: {
      connector: connector.id,
      externalAccountId: account.id,
      workspaceId: { not: workspaceId },
      status: "ACTIVE",
    },
  });
  if (taken) return "taken";

  const data = {
    externalAccountId: account.id,
    externalAccountName: account.name,
    externalAccountUrl: account.url,
    externalAccountImage: account.image,
    scopes:
      account.scopes ??
      (tokens.scopes ?? []).flatMap((scope) => scope.split(",")),
    accessToken: await encryptSecret(tokens.accessToken),
    refreshToken: tokens.refreshToken
      ? await encryptSecret(tokens.refreshToken)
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
  return "connected";
}

export async function revokeTokens(id: string, connection: StoredConnection) {
  const connector = getOAuthConnector(id);
  if (!connector) return false;

  try {
    const shared = await db.connection.count({
      where: {
        connector: connector.id,
        externalAccountId: connection.externalAccountId,
        workspaceId: { not: connection.workspaceId },
        status: "ACTIVE",
      },
    });
    if (shared > 0) return false;

    const refreshToken = connection.refreshToken
      ? await decryptSecret(connection.refreshToken)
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
          (await decryptSecret(connection.accessToken)),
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
      workspaceId: true,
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
        return decryptSecret(connection.accessToken);
      }

      const tokens = await connector
        .refreshTokens(
          connection.refreshToken
            ? await decryptSecret(connection.refreshToken)
            : null,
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
          accessToken: await encryptSecret(tokens.accessToken),
          refreshToken: tokens.refreshToken
            ? await encryptSecret(tokens.refreshToken)
            : connection.refreshToken,
          accessTokenExpiresAt: tokens.accessTokenExpiresAt ?? null,
        },
      });

      return tokens.accessToken;
    },
    { timeout: 15_000 },
  );
}

async function claimDelivery(connector: ConnectorId, deliveryId: string) {
  const { count } = await db.webhookDelivery.createMany({
    data: [{ connector, deliveryId }],
    skipDuplicates: true,
  });
  return count > 0;
}

export function receiveWebhook(
  connector: OAuthConnector,
  { accountId, deliveryId, type, revoked, activity, trigger }: ConnectorEvent,
) {
  if (!accountId) return;

  const logError = (error: unknown) =>
    console.error(`Couldn't handle ${connector.id} ${type} webhook`, error);

  after(async () => {
    try {
      if (deliveryId && !(await claimDelivery(connector.id, deliveryId))) {
        return;
      }

      const connections = await db.connection.updateManyAndReturn({
        where: {
          connector: connector.id,
          externalAccountId: accountId,
          status: "ACTIVE",
        },
        data: revoked ? { status: "EXPIRED" } : { webhookEventAt: new Date() },
        select: { workspaceId: true, externalAccountName: true },
      });
      const [connection] = connections;
      if (!connection) return;

      const recorded = activity
        ? await recordActivity(
            connections.map(({ workspaceId, externalAccountName }) => ({
              ...activity,
              workspaceId,
              type: "WEBHOOK",
              connector: connector.id,
              event: type,
              title: activity.title ?? externalAccountName,
            })),
          ).catch((error: unknown) => {
            logError(error);
            return [];
          })
        : [];

      if (revoked || !trigger) return;

      const { workspaceId } = connection;
      const accessToken = await getAccessToken(workspaceId, connector.id);
      const incoming = accessToken ? await trigger(accessToken) : null;
      if (!incoming) return;

      await dispatchTrigger({
        connector,
        workspaceId,
        type,
        activityId:
          recorded.find((row) => row.workspaceId === workspaceId)?.id ?? null,
        incoming,
      });
    } catch (error) {
      logError(error);
    } finally {
      await reconcileSessions().catch((error: unknown) =>
        console.error("Couldn't reconcile sessions", error),
      );
    }
  });
}
