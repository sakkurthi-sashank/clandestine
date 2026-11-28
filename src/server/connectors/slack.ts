import { WebClient } from "@slack/web-api";
import { createAuthorizationURL } from "better-auth/oauth2";
import { z } from "zod";

import { env } from "@/env";
import { CONNECTORS } from "@/lib/connectors";

import { oauth2Tokens } from "./oauth2";
import type { OAuthConnector } from "./types";
import { isSigned, parseJson } from "./webhook";

const SLACK_API = "https://slack.com/api";
const WEBHOOK_MAX_AGE_SECONDS = 5 * 60;

const webhookSchema = z.object({
  type: z.string(),
  team_id: z.string().optional(),
  challenge: z.string().optional(),
  event: z
    .object({
      type: z.string(),
      channel: z.string().optional(),
      ts: z.string().optional(),
      tokens: z.object({ bot: z.array(z.string()).optional() }).optional(),
    })
    .optional(),
});

function slackClient(accessToken: string) {
  return new WebClient(accessToken, {
    timeout: 5000,
    retryConfig: { retries: 0 },
  });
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
    const { team } = await slackClient(accessToken).team.info();
    if (!team?.id || !team.name || !team.domain) {
      throw new Error("Slack returned no workspace");
    }

    return {
      id: team.id,
      name: team.name,
      url: `https://${team.domain}.slack.com`,
      image: team.icon?.image_default ? null : (team.icon?.image_132 ?? null),
    };
  },
  async revokeTokens({ accessToken }) {
    await slackClient(accessToken).auth.revoke();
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
        revoked: false,
        reply: { challenge: challenge ?? "" },
      };
    }

    const mention =
      event?.type === "app_mention" &&
      event.channel &&
      event.ts &&
      !request.headers.has("x-slack-retry-num")
        ? { channel: event.channel, timestamp: event.ts }
        : null;

    return {
      accountId: team_id ?? null,
      type: event?.type ?? type,
      revoked:
        event?.type === "app_uninstalled" ||
        (event?.type === "tokens_revoked" && !!event.tokens?.bot?.length),
      respond: mention
        ? async (accessToken) => {
            await slackClient(accessToken).reactions.add({
              ...mention,
              name: "eyes",
            });
          }
        : undefined,
    };
  },
};
