import { LinearClient } from "@linear/sdk";
import {
  type AgentSessionEventWebhookPayload,
  LINEAR_WEBHOOK_SIGNATURE_HEADER,
  LinearWebhookClient,
  type LinearWebhookPayload,
} from "@linear/sdk/webhooks";
import { createAuthorizationURL } from "better-auth/oauth2";

import { env } from "@/env";
import { CONNECTORS } from "@/lib/connectors";

import { oauth2Tokens } from "./oauth2";
import type { OAuthConnector } from "./types";

const LINEAR_API = "https://api.linear.app";
const SETTLED_STATE_TYPES = ["started", "completed", "canceled"];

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
      type,
      revoked: type === "OAuthApp" && action === "revoked",
      respond: session
        ? (accessToken) => startSession(accessToken, session)
        : undefined,
    };
  },
};
