import { LinearClient } from "@linear/sdk";
import {
  type AgentSessionEventWebhookPayload,
  LINEAR_WEBHOOK_SIGNATURE_HEADER,
  LinearWebhookClient,
  type LinearWebhookPayload,
} from "@linear/sdk/webhooks";
import { createAuthorizationURL } from "better-auth/oauth2";
import { z } from "zod";

import { env } from "@/env";
import { CONNECTORS } from "@/lib/connectors";

import { oauth2Tokens } from "./oauth2";
import type { ConnectorActivity, OAuthConnector } from "./types";

const LINEAR_API = "https://api.linear.app";
const SETTLED_STATE_TYPES = ["started", "completed", "canceled"];
const NOTIFICATION_SUMMARIES: Record<string, string> = {
  issueStatusChanged: "changed the status",
  issueUnassignedFromYou: "unassigned Clandestine",
};

const promptSchema = z.object({ body: z.string() });

const webhooks = new LinearWebhookClient(env.LINEAR_WEBHOOK_SECRET);

async function startSession(
  accessToken: string,
  { agentSession, appUserId }: AgentSessionEventWebhookPayload,
) {
  const client = new LinearClient({ accessToken });

  await client.createAgentActivity({
    agentSessionId: agentSession.id,
    content: { type: "thought", body: "Picked this up." },
  });

  if (!agentSession.issueId) return;

  const issue = await client.issue(agentSession.issueId);
  if (issue.delegateId !== appUserId) return;

  const [state, team] = await Promise.all([issue.state, issue.team]);
  if (!state || !team || SETTLED_STATE_TYPES.includes(state.type)) return;

  const { nodes } = await team.states({ filter: { type: { eq: "started" } } });
  const [started] = nodes.sort((a, b) => a.position - b.position);
  if (started) await client.updateIssue(issue.id, { stateId: started.id });
}

function toActor(user?: { name: string; avatarUrl?: string | null } | null) {
  return user ? { name: user.name, image: user.avatarUrl ?? null } : undefined;
}

function toIssue(
  issue?: { identifier: string; title: string; url: string } | null,
) {
  return issue
    ? { title: issue.title, context: issue.identifier, url: issue.url }
    : {};
}

function toTeamAccess(added: number, removed: number) {
  const teams = (count: number) => `${count} ${count === 1 ? "team" : "teams"}`;
  if (added && removed) return "Clandestine's team access changed";
  return added
    ? `Clandestine gained access to ${teams(added)}`
    : `Clandestine lost access to ${teams(removed)}`;
}

function getActivity(
  payload: LinearWebhookPayload,
): ConnectorActivity | undefined {
  if (payload.type === "OAuthApp") {
    return payload.action === "revoked"
      ? { summary: "Access was revoked" }
      : undefined;
  }

  if ("addedTeamIds" in payload) {
    const { addedTeamIds, removedTeamIds } = payload;
    if (!addedTeamIds.length && !removedTeamIds.length) return undefined;
    return {
      summary: toTeamAccess(addedTeamIds.length, removedTeamIds.length),
    };
  }

  if ("notification" in payload) {
    const summary = NOTIFICATION_SUMMARIES[payload.action];
    const { issue, actor } = payload.notification;
    if (!summary || !issue) return undefined;
    return { ...toIssue(issue), summary, actor: toActor(actor) };
  }

  if (!("agentSession" in payload)) return undefined;
  const { agentSession, agentActivity } = payload;

  if (payload.action === "created") {
    const { comment, creatorId } = agentSession;
    return {
      ...toIssue(agentSession.issue),
      summary: "brought in Clandestine",
      body: comment && comment.userId === creatorId ? comment.body : null,
      actor: toActor(agentSession.creator),
    };
  }

  const prompt = promptSchema.safeParse(agentActivity?.content);
  if (payload.action !== "prompted" || !prompt.success) return undefined;

  return {
    ...toIssue(agentSession.issue),
    summary: "replied to Clandestine",
    body: prompt.data.body,
    actor: toActor(agentActivity?.user),
  };
}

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
      additionalParams: { prompt: "consent", actor: "app" },
      state,
      codeVerifier,
    });
  },
  async getAccount(accessToken) {
    const organization = await new LinearClient({ accessToken }).organization;

    return {
      id: organization.id,
      name: organization.name,
      url: `https://linear.app/${organization.urlKey}`,
      image: organization.logoUrl ?? null,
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
    const signature = request.headers.get(LINEAR_WEBHOOK_SIGNATURE_HEADER);
    if (!signature) return null;

    let payload: LinearWebhookPayload;
    try {
      payload = webhooks.parseData(
        Buffer.from(await request.arrayBuffer()),
        signature,
      );
    } catch {
      return null;
    }

    const { type, action, organizationId } = payload;
    const session =
      "agentSession" in payload && action === "created" ? payload : null;

    return {
      accountId: organizationId,
      type: `${type}.${action}`,
      revoked: type === "OAuthApp" && action === "revoked",
      activity: getActivity(payload),
      respond: session
        ? (accessToken) => startSession(accessToken, session)
        : undefined,
    };
  },
};
