import { createAuthorizationURL } from "better-auth/oauth2";
import { z } from "zod";

import { env } from "@/env";
import { CONNECTORS } from "@/lib/connectors";

import { oauth2Tokens } from "./oauth2";
import type { OAuthConnector } from "./types";
import { isSigned, parseJson } from "./webhook";

const ATLASSIAN_API = "https://api.atlassian.com";

const WEBHOOK_EVENTS = [
  "jira:issue_created",
  "jira:issue_updated",
  "jira:issue_deleted",
  "comment_created",
  "comment_updated",
  "comment_deleted",
];

const sitesSchema = z.array(
  z.object({
    id: z.string(),
    name: z.string(),
    url: z.string(),
    avatarUrl: z.string().nullish(),
    scopes: z.array(z.string()),
  }),
);

const userSchema = z.object({ email: z.string().nullish() });

const projectsSchema = z.object({
  isLast: z.boolean(),
  values: z.array(z.object({ id: z.string() })),
});

const webhooksSchema = z.object({
  values: z.array(
    z.object({ id: z.number(), url: z.string(), jqlFilter: z.string() }),
  ),
});

const registrationSchema = z.object({
  webhookRegistrationResult: z.array(
    z.object({ errors: z.array(z.string()).optional() }),
  ),
});

const claimsSchema = z.object({ exp: z.number().optional() });

const webhookSchema = z.object({
  webhookEvent: z.string(),
  issue_event_type_name: z.string().optional(),
});

type JiraRequest = (
  path: string,
  init?: { method: "POST" | "PUT" | "DELETE"; body: unknown },
) => Promise<unknown>;

function atlassian(accessToken: string): JiraRequest {
  return async (path, init) => {
    const response = await fetch(`${ATLASSIAN_API}${path}`, {
      method: init?.method ?? "GET",
      headers: {
        accept: "application/json",
        authorization: `Bearer ${accessToken}`,
        ...(init && { "content-type": "application/json" }),
      },
      body: init && JSON.stringify(init.body),
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      throw new Error(
        `Jira ${init?.method ?? "GET"} ${path} failed (${response.status})`,
      );
    }

    return parseJson(await response.text());
  };
}

function jiraSite(accessToken: string, cloudId: string): JiraRequest {
  const request = atlassian(accessToken);
  return (path, init) => request(`/ex/jira/${cloudId}/rest/api/3${path}`, init);
}

function getWebhookURL(cloudId: string) {
  const url = new URL("/api/connectors/jira/webhook", env.NEXT_PUBLIC_BASE_URL);
  url.searchParams.set("cloudId", cloudId);
  return url.toString();
}

async function getProjectIds(request: JiraRequest) {
  const ids: string[] = [];
  let isLast = false;

  while (!isLast) {
    const page = projectsSchema.parse(
      await request(`/project/search?startAt=${ids.length}&maxResults=50`),
    );
    ids.push(...page.values.map(({ id }) => id));
    isLast = page.isLast || page.values.length === 0;
  }

  return ids;
}

async function getWebhooks(request: JiraRequest) {
  return webhooksSchema.parse(await request("/webhook?maxResults=100")).values;
}

async function deleteWebhooks(request: JiraRequest, webhookIds: number[]) {
  if (webhookIds.length === 0) return;
  await request("/webhook", { method: "DELETE", body: { webhookIds } });
}

function isAuthorized(authorization: string | null) {
  const [header, claims, signature] =
    authorization?.replace(/^Bearer /i, "").split(".") ?? [];

  if (
    !header ||
    !claims ||
    !isSigned(
      `${header}.${claims}`,
      signature,
      env.JIRA_CLIENT_SECRET,
      "base64url",
    )
  ) {
    return false;
  }

  const parsed = claimsSchema.safeParse(
    parseJson(Buffer.from(claims, "base64url").toString()),
  );
  if (!parsed.success) return false;

  const { exp } = parsed.data;
  return exp === undefined || exp * 1000 > Date.now();
}

export const jira: OAuthConnector = {
  id: "jira",
  ...oauth2Tokens({
    clientId: env.JIRA_CLIENT_ID,
    clientSecret: env.JIRA_CLIENT_SECRET,
    tokenEndpoint: "https://auth.atlassian.com/oauth/token",
    pkce: false,
  }),
  createAuthorizationURL({ state, redirectURI }) {
    return createAuthorizationURL({
      id: "jira",
      options: {
        clientId: env.JIRA_CLIENT_ID,
        clientSecret: env.JIRA_CLIENT_SECRET,
      },
      authorizationEndpoint: "https://auth.atlassian.com/authorize",
      redirectURI,
      scopes: [
        ...CONNECTORS.jira.access.map(({ scope }) => scope),
        "read:me",
        "offline_access",
      ],
      prompt: "consent",
      additionalParams: { audience: "api.atlassian.com" },
      state,
    });
  },
  async getAccount(accessToken) {
    const request = atlassian(accessToken);
    const [sites, user] = await Promise.all([
      request("/oauth/token/accessible-resources"),
      request("/me"),
    ]);

    const site = sitesSchema
      .parse(sites)
      .find(({ scopes }) => scopes.includes("read:jira-work"));
    if (!site) throw new Error("Jira returned no accessible site");

    return {
      id: site.id,
      name: site.name,
      url: site.url,
      image: site.avatarUrl ?? null,
      userEmail: userSchema.parse(user).email ?? null,
    };
  },
  async subscribe(accessToken, cloudId) {
    const request = jiraSite(accessToken, cloudId);
    const [projectIds, webhooks] = await Promise.all([
      getProjectIds(request),
      getWebhooks(request),
    ]);

    const url = getWebhookURL(cloudId);
    const jqlFilter = `project IN (${projectIds.join(", ")})`;
    const current =
      projectIds.length > 0
        ? webhooks.find(
            (webhook) => webhook.url === url && webhook.jqlFilter === jqlFilter,
          )
        : undefined;

    await deleteWebhooks(
      request,
      webhooks.filter((webhook) => webhook !== current).map(({ id }) => id),
    );

    if (current) {
      await request("/webhook/refresh", {
        method: "PUT",
        body: { webhookIds: [current.id] },
      });
      return;
    }

    if (projectIds.length === 0) return;

    const { webhookRegistrationResult } = registrationSchema.parse(
      await request("/webhook", {
        method: "POST",
        body: { url, webhooks: [{ events: WEBHOOK_EVENTS, jqlFilter }] },
      }),
    );
    const errors = webhookRegistrationResult.flatMap(
      ({ errors = [] }) => errors,
    );
    if (errors.length > 0) {
      throw new Error(`Jira webhook registration failed: ${errors.join("; ")}`);
    }
  },
  async revokeTokens({ accessToken }, cloudId) {
    const request = jiraSite(accessToken, cloudId);
    const webhooks = await getWebhooks(request);
    await deleteWebhooks(
      request,
      webhooks.map(({ id }) => id),
    );
    return false;
  },
  async parseWebhook(request) {
    if (!isAuthorized(request.headers.get("authorization"))) return null;

    const payload = webhookSchema.safeParse(parseJson(await request.text()));
    if (!payload.success) return null;

    return {
      accountId: new URL(request.url).searchParams.get("cloudId"),
      type: payload.data.webhookEvent,
      action: payload.data.issue_event_type_name ?? "",
      revoked: false,
    };
  },
};
