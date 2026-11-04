import { z } from "zod";

import { env } from "@/env";

import { oauth2Tokens } from "./oauth2";
import type { OAuthConnector } from "./types";
import { isSigned, parseJson } from "./webhook";

const GITHUB_API = "https://api.github.com";
const REVOKED_INSTALLATION_ACTIONS = ["deleted", "suspend"];

const API_HEADERS = {
  accept: "application/vnd.github+json",
  "user-agent": "Clandestine",
  "x-github-api-version": "2022-11-28",
};

const userSchema = z.object({ email: z.string().nullable() });

const installationsSchema = z.object({
  installations: z.array(
    z.object({
      id: z.number(),
      account: z.object({
        login: z.string(),
        html_url: z.string(),
        avatar_url: z.string(),
      }),
      permissions: z.record(z.string(), z.string()),
    }),
  ),
});

const webhookSchema = z.object({
  action: z.string().optional(),
  installation: z.object({ id: z.number() }).optional(),
});

async function getJson<T extends z.ZodType>(
  path: string,
  accessToken: string,
  schema: T,
): Promise<z.infer<T>> {
  const response = await fetch(`${GITHUB_API}${path}`, {
    headers: { ...API_HEADERS, authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(5000),
  });

  if (!response.ok) {
    throw new Error(`GitHub ${path} lookup failed (${response.status})`);
  }

  return schema.parse(await response.json());
}

export const github: OAuthConnector = {
  id: "github",
  ...oauth2Tokens({
    clientId: env.GITHUB_CLIENT_ID,
    clientSecret: env.GITHUB_CLIENT_SECRET,
    tokenEndpoint: "https://github.com/login/oauth/access_token",
    pkce: false,
  }),
  async createAuthorizationURL({ state }) {
    const url = new URL(
      `https://github.com/apps/${env.GITHUB_APP_SLUG}/installations/new`,
    );
    url.searchParams.set("state", state);
    return url;
  },
  async getAccount(accessToken, callback) {
    const installationId = Number(callback.get("installation_id"));

    const [user, { installations }] = await Promise.all([
      getJson("/user", accessToken, userSchema),
      getJson(
        "/user/installations?per_page=100",
        accessToken,
        installationsSchema,
      ),
    ]);

    const installation = installations.find(({ id }) => id === installationId);
    if (!installation) {
      throw new Error(`GitHub installation ${installationId} isn't available`);
    }

    return {
      id: String(installation.id),
      name: installation.account.login,
      url: installation.account.html_url,
      image: installation.account.avatar_url,
      userEmail: user.email,
      scopes: Object.entries(installation.permissions).map(
        ([permission, level]) => `${permission}:${level}`,
      ),
    };
  },
  async revokeTokens({ accessToken }) {
    const credentials = Buffer.from(
      `${env.GITHUB_CLIENT_ID}:${env.GITHUB_CLIENT_SECRET}`,
    ).toString("base64");

    const response = await fetch(
      `${GITHUB_API}/applications/${env.GITHUB_CLIENT_ID}/token`,
      {
        method: "DELETE",
        headers: {
          ...API_HEADERS,
          authorization: `Basic ${credentials}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ access_token: accessToken }),
        signal: AbortSignal.timeout(5000),
      },
    );

    if (!response.ok) {
      throw new Error(`GitHub revocation failed (${response.status})`);
    }
    return true;
  },
  async parseWebhook(request) {
    const body = await request.text();
    const signature = request.headers
      .get("x-hub-signature-256")
      ?.replace(/^sha256=/, "");
    if (!isSigned(body, signature, env.GITHUB_WEBHOOK_SECRET)) return null;

    const type = request.headers.get("x-github-event");
    const event = webhookSchema.safeParse(parseJson(body));
    if (!type || !event.success) return null;

    const { action = "", installation } = event.data;

    return {
      accountId: installation ? String(installation.id) : null,
      type,
      action,
      revoked:
        type === "installation" &&
        REVOKED_INSTALLATION_ACTIONS.includes(action),
    };
  },
};
