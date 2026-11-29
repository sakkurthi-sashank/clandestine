import { WebClient } from "@slack/web-api";
import { createAuthorizationURL } from "better-auth/oauth2";
import { z } from "zod";

import { env } from "@/env";
import { CONNECTORS } from "@/lib/connectors";

import { oauth2Tokens } from "./oauth2";
import type {
  ConnectorActivity,
  IncomingTrigger,
  OAuthConnector,
} from "./types";
import { isSigned, parseJson } from "./webhook";

const SLACK_API = "https://slack.com/api";
const WEBHOOK_MAX_AGE_SECONDS = 5 * 60;
const MARKDOWN_MAX_LENGTH = 12_000;
const TITLE_MAX_LENGTH = 80;

const webhookSchema = z.object({
  type: z.string(),
  team_id: z.string().optional(),
  event_id: z.string().optional(),
  challenge: z.string().optional(),
  authorizations: z.array(z.object({ user_id: z.string() })).optional(),
  event: z
    .object({
      type: z.string(),
      channel: z.string().optional(),
      ts: z.string().optional(),
      thread_ts: z.string().optional(),
      text: z.string().optional(),
      bot_id: z.string().optional(),
      user_team: z.string().optional(),
      tokens: z.object({ bot: z.array(z.string()).optional() }).optional(),
    })
    .optional(),
});

const replyToSchema = z.object({
  channel: z.string(),
  ts: z.string(),
  threadTs: z.string(),
});

type Mention = {
  team: string;
  channel: string;
  ts: string;
  threadTs: string;
  trusted: boolean;
};

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">" };

function formatText(text: string, botUserId: string | undefined) {
  return text
    .replace(/<([^>]+)>/g, (_, token: string) => {
      const [target = "", label] = token.split("|");
      if (target.startsWith("@")) {
        return target.slice(1) === botUserId
          ? "@Clandestine"
          : `@${label ?? "someone"}`;
      }
      if (target.startsWith("#")) return `#${label ?? "channel"}`;
      if (target.startsWith("!")) {
        return label ?? `@${target.slice(1).split("^")[0]}`;
      }
      return label ?? target;
    })
    .replace(/&(amp|lt|gt);/g, (_, entity: string) => ENTITIES[entity] ?? "");
}

function slackClient(accessToken: string) {
  return new WebClient(accessToken, {
    timeout: 5000,
    retryConfig: { retries: 0 },
  });
}

function channelUrl(team: string, channel: string) {
  return `https://slack.com/app_redirect?${new URLSearchParams({ team, channel })}`;
}

function truncate(text: string, length: number) {
  return text.length > length ? `${text.slice(0, length - 1)}…` : text;
}

async function getTrigger(
  accessToken: string,
  { team, channel, ts, threadTs, trusted }: Mention,
  text: string,
): Promise<IncomingTrigger> {
  const info = await slackClient(accessToken)
    .conversations.info({ channel })
    .catch(() => null);
  const name = info?.channel?.name;
  const firstLine = text.trim().split("\n")[0] ?? "";

  return {
    event: "slack.app_mention",
    subject: {
      key: `slack:${team}:${channel}:${threadTs}`,
      title: firstLine
        ? truncate(firstLine, TITLE_MAX_LENGTH)
        : "Slack request",
      context: name ? `#${name}` : null,
      url: channelUrl(team, channel),
    },
    actor: null,
    summary: "Clandestine was mentioned",
    trusted,
    continues: true,
    values: { channel: name ?? channel, message: text },
    request: text,
    details: `Slack message in ${name ? `#${name}` : "a channel"}${threadTs === ts ? "" : ", in a thread"}.`,
    repository: null,
    replyTo: { channel, ts, threadTs },
  };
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
      !Number.isFinite(Number(timestamp)) ||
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

    const { type, team_id, challenge, authorizations, event } = payload.data;

    if (type === "url_verification") {
      return {
        accountId: null,
        deliveryId: null,
        type,
        revoked: false,
        reply: { challenge: challenge ?? "" },
      };
    }

    const mention: Mention | null =
      event?.type === "app_mention" && event.channel && event.ts
        ? {
            team: team_id ?? "",
            channel: event.channel,
            ts: event.ts,
            threadTs: event.thread_ts ?? event.ts,
            trusted:
              !event.bot_id &&
              (!event.user_team || event.user_team === team_id),
          }
        : null;
    const text = formatText(event?.text ?? "", authorizations?.[0]?.user_id);

    const uninstalled = event?.type === "app_uninstalled";
    const revoked =
      uninstalled ||
      (event?.type === "tokens_revoked" && !!event.tokens?.bot?.length);

    const activity: ConnectorActivity | undefined = revoked
      ? {
          summary: uninstalled
            ? "Clandestine was uninstalled"
            : "Access was revoked",
        }
      : mention
        ? {
            summary: "Clandestine was mentioned",
            body: text,
            url: channelUrl(mention.team, mention.channel),
          }
        : undefined;

    return {
      accountId: team_id ?? null,
      deliveryId: payload.data.event_id ?? null,
      type: event?.type ?? type,
      revoked,
      activity,
      trigger: mention
        ? (accessToken) => getTrigger(accessToken, mention, text)
        : undefined,
    };
  },
  async acknowledge(accessToken, replyTo) {
    const { channel, ts } = replyToSchema.parse(replyTo);
    await slackClient(accessToken).reactions.add({
      channel,
      timestamp: ts,
      name: "eyes",
    });
  },
  async postReply(accessToken, replyTo, { body }) {
    const { channel, threadTs } = replyToSchema.parse(replyTo);
    const text = truncate(body, MARKDOWN_MAX_LENGTH);
    await slackClient(accessToken).chat.postMessage({
      channel,
      thread_ts: threadTs,
      text,
      blocks: [{ type: "markdown", text }],
    });
  },
};
