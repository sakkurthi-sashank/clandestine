import { createAuthorizationURL } from "better-auth/oauth2";
import { z } from "zod";

import { env } from "@/env";
import { CONNECTORS } from "@/lib/connectors";

import { oauth2Tokens } from "./oauth2";
import type { OAuthConnector } from "./types";
import { isSigned, parseJson } from "./webhook";

const SLACK_API = "https://slack.com/api";
const WEBHOOK_MAX_AGE_SECONDS = 5 * 60;

const teamSchema = z.object({
  ok: z.literal(true),
  team: z.object({
    id: z.string(),
    name: z.string(),
    domain: z.string(),
    icon: z
      .object({
        image_132: z.string().optional(),
        image_default: z.boolean().optional(),
      })
      .optional(),
  }),
});

const resultSchema = z.object({
  ok: z.boolean(),
  error: z.string().optional(),
});

const webhookSchema = z.object({
  type: z.string(),
  team_id: z.string().optional(),
  challenge: z.string().optional(),
  event: z
    .object({
      type: z.string(),
      subtype: z.string().optional(),
      tokens: z.object({ bot: z.array(z.string()).optional() }).optional(),
    })
    .optional(),
});

async function callSlack(method: string, accessToken: string) {
  const response = await fetch(`${SLACK_API}/${method}`, {
    method: "POST",
    headers: { authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(5000),
  });

  const data: unknown = await response.json();
  const result = resultSchema.safeParse(data);

  if (!response.ok || !result.success || !result.data.ok) {
    throw new Error(
      `Slack ${method} failed (${result.data?.error ?? response.status})`,
    );
  }

  return data;
}

export const slack: OAuthConnector = {
  id: "slack",
  ...oauth2Tokens({
    clientId: env.SLACK_CLIENT_ID,
    clientSecret: env.SLACK_CLIENT_SECRET,
    tokenEndpoint: `${SLACK_API}/oauth.v2.access`,
    pkce: false,
  }),
  createAuthorizationURL({ state, redirectURI }) {
    return createAuthorizationURL({
      id: "slack",
      options: {
        clientId: env.SLACK_CLIENT_ID,
        clientSecret: env.SLACK_CLIENT_SECRET,
      },
      authorizationEndpoint: "https://slack.com/oauth/v2/authorize",
      redirectURI,
      scopes: CONNECTORS.slack.access.map(({ scope }) => scope),
      scopeJoiner: ",",
      state,
    });
  },
  async getAccount(accessToken) {
    const { team } = teamSchema.parse(
      await callSlack("team.info", accessToken),
    );

    return {
      id: team.id,
      name: team.name,
      url: `https://${team.domain}.slack.com`,
      image: team.icon?.image_default ? null : (team.icon?.image_132 ?? null),
      userEmail: null,
    };
  },
  async revokeTokens({ accessToken }) {
    await callSlack("auth.revoke", accessToken);
    return true;
  },
  async parseWebhook(request) {
    const body = await request.text();
    const timestamp = request.headers.get("x-slack-request-timestamp");
    const signature = request.headers
      .get("x-slack-signature")
      ?.replace(/^v0=/, "");

    if (
      !timestamp ||
      Math.abs(Date.now() / 1000 - Number(timestamp)) > WEBHOOK_MAX_AGE_SECONDS
    ) {
      return null;
    }
    if (
      !isSigned(`v0:${timestamp}:${body}`, signature, env.SLACK_SIGNING_SECRET)
    ) {
      return null;
    }

    const payload = webhookSchema.safeParse(parseJson(body));
    if (!payload.success) return null;

    const { type, team_id, challenge, event } = payload.data;

    if (type === "url_verification") {
      return {
        accountId: null,
        type,
        action: "",
        revoked: false,
        reply: { challenge: challenge ?? "" },
      };
    }

    return {
      accountId: team_id ?? null,
      type: event?.type ?? type,
      action: event?.subtype ?? "",
      revoked:
        event?.type === "app_uninstalled" ||
        (event?.type === "tokens_revoked" && !!event.tokens?.bot?.length),
    };
  },
};
