import { App, Octokit, RequestError } from "octokit";
import { z } from "zod";

import { env } from "@/env";

import type {
  ConnectorActivity,
  ConnectorTokenSet,
  OAuthConnector,
} from "./types";
import { isSigned, parseJson } from "./webhook";

const REVOKED_INSTALLATION_ACTIONS = ["deleted", "suspend"];
const BOT_LOGIN = `${env.GITHUB_APP_SLUG}[bot]`;
const MENTION = new RegExp(`(^|[^\\w-])@${env.GITHUB_APP_SLUG}(?![\\w-])`, "i");

const GitHubClient = Octokit.defaults({
  request: {
    fetch: (url: string, init: RequestInit) =>
      fetch(url, { ...init, signal: AbortSignal.timeout(5000) }),
  },
  retry: { enabled: false },
  throttle: { enabled: false },
});

const app = new App({
  appId: env.GITHUB_CLIENT_ID,
  privateKey: env.GITHUB_PRIVATE_KEY,
  oauth: {
    clientId: env.GITHUB_CLIENT_ID,
    clientSecret: env.GITHUB_CLIENT_SECRET,
  },
  Octokit: GitHubClient,
});

const threadSchema = z.object({
  number: z.number(),
  title: z.string(),
  html_url: z.string(),
  body: z.string().nullable(),
});

const webhookSchema = z.object({
  action: z.string().optional(),
  installation: z.object({ id: z.number() }).optional(),
  sender: z
    .object({ login: z.string(), avatar_url: z.string().optional() })
    .optional(),
  repository: z.object({ full_name: z.string() }).optional(),
  comment: z
    .object({
      url: z.string(),
      html_url: z.string(),
      body: z.string().nullable(),
    })
    .optional(),
  issue: threadSchema.extend({ url: z.string() }).optional(),
  pull_request: threadSchema.extend({ issue_url: z.string() }).optional(),
});

type Webhook = z.infer<typeof webhookSchema>;

function isNotFound(error: unknown) {
  return error instanceof RequestError && error.status === 404;
}

function getInstallationId(callback: URLSearchParams) {
  const installationId = Number(callback.get("installation_id"));
  if (!installationId) throw new Error("GitHub returned no installation");
  return installationId;
}

async function createInstallationToken(
  installationId: number,
): Promise<ConnectorTokenSet> {
  const { data } = await app.octokit.rest.apps.createInstallationAccessToken({
    installation_id: installationId,
  });
  return {
    accessToken: data.token,
    accessTokenExpiresAt: new Date(data.expires_at),
  };
}

function getSubject(
  type: string,
  { action, comment, issue, pull_request }: Webhook,
) {
  if (
    action === "created" &&
    (type === "issue_comment" || type === "pull_request_review_comment")
  ) {
    return comment;
  }
  if (action !== "opened") return undefined;
  if (type === "issues") return issue;
  if (type === "pull_request" && pull_request) {
    return { ...pull_request, url: pull_request.issue_url };
  }
  return undefined;
}

type Subject = NonNullable<ReturnType<typeof getSubject>>;

function getActivity(
  { action, sender, repository, issue, pull_request }: Webhook,
  revoked: boolean,
  mention: Subject | undefined,
): ConnectorActivity | undefined {
  const actor = sender && {
    name: sender.login,
    image: sender.avatar_url ?? null,
  };
  const thread = issue ?? pull_request;

  if (revoked) {
    return {
      summary: `${action === "deleted" ? "uninstalled" : "suspended"} Clandestine`,
      actor,
    };
  }
  if (!mention || !thread) return undefined;

  return {
    title: thread.title,
    context: repository && `${repository.full_name}#${thread.number}`,
    summary: "mentioned Clandestine",
    body: mention.body,
    actor,
    url: mention.html_url,
  };
}

export const github: OAuthConnector = {
  id: "github",
  async createAuthorizationURL({ state }) {
    const url = new URL(
      `https://github.com/apps/${env.GITHUB_APP_SLUG}/installations/new`,
    );
    url.searchParams.set("state", state);
    return url;
  },
  async exchangeCode({ code, callback }) {
    const installationId = getInstallationId(callback);
    const { authentication } = await app.oauth.createToken({ code });

    const user = new GitHubClient({ auth: authentication.token });
    const installations = await user
      .paginate(user.rest.apps.listInstallationsForAuthenticatedUser, {
        per_page: 100,
      })
      .finally(() => app.oauth.deleteToken({ token: authentication.token }));

    if (!installations.some(({ id }) => id === installationId)) {
      throw new Error(`GitHub installation ${installationId} isn't available`);
    }

    return createInstallationToken(installationId);
  },
  async refreshTokens(_refreshToken, installationId) {
    return createInstallationToken(Number(installationId)).catch(
      (error: unknown) => {
        if (isNotFound(error)) return {};
        throw error;
      },
    );
  },
  async getAccount(_accessToken, callback) {
    const { data } = await app.octokit.rest.apps.getInstallation({
      installation_id: getInstallationId(callback),
    });
    if (!data.account) throw new Error("GitHub installation has no account");

    return {
      id: String(data.id),
      name: "login" in data.account ? data.account.login : data.account.name,
      url: data.account.html_url,
      image: data.account.avatar_url,
      scopes: Object.entries(data.permissions).map(
        ([permission, level]) => `${permission}:${level}`,
      ),
    };
  },
  async revokeTokens(_tokens, installationId) {
    await app.octokit.rest.apps
      .deleteInstallation({ installation_id: Number(installationId) })
      .catch((error: unknown) => {
        if (!isNotFound(error)) throw error;
      });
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

    const { action = "", installation, sender } = event.data;
    const revoked =
      type === "installation" && REVOKED_INSTALLATION_ACTIONS.includes(action);
    const subject =
      sender?.login === BOT_LOGIN ? undefined : getSubject(type, event.data);
    const mention =
      subject?.body && MENTION.test(subject.body) ? subject : undefined;

    return {
      accountId: installation ? String(installation.id) : null,
      type: action ? `${type}.${action}` : type,
      revoked,
      activity: getActivity(event.data, revoked, mention),
      respond: mention
        ? async (accessToken) => {
            await new GitHubClient({ auth: accessToken }).request(
              `POST ${mention.url}/reactions`,
              { content: "eyes" },
            );
          }
        : undefined,
    };
  },
};
