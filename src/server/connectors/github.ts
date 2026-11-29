import { App, Octokit, RequestError } from "octokit";
import { z } from "zod";

import { env } from "@/env";
import type { TriggerAccess, TriggerEventId } from "@/lib/triggers";

import type {
  ConnectorActivity,
  ConnectorTokenSet,
  IncomingTrigger,
  OAuthConnector,
} from "./types";
import { isSigned, parseJson } from "./webhook";

const REVOKED_INSTALLATION_ACTIONS = ["deleted", "suspend"];
const OPENED_PULL_REQUEST_ACTIONS = ["opened", "reopened", "ready_for_review"];
const COMMENT_MAX_LENGTH = 65_000;
const DESCRIPTION_MAX_LENGTH = 4000;
const GITHUB_API = "https://api.github.com";
export const BOT_LOGIN = `${env.GITHUB_APP_SLUG}[bot]`;
const MENTION = new RegExp(`(^|[^\\w-])@${env.GITHUB_APP_SLUG}(?![\\w-])`, "i");
const REVIEW_COMMAND = new RegExp(
  `(^|[^\\w-])@${env.GITHUB_APP_SLUG}\\s+review\\b`,
  "i",
);

const ACCESS_PERMISSIONS: Record<
  TriggerAccess,
  Record<string, "read" | "write">
> = {
  read: { contents: "read", issues: "read", pull_requests: "read" },
  comment: { contents: "read", issues: "write", pull_requests: "write" },
  push: { contents: "write", issues: "write", pull_requests: "write" },
};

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

const userSchema = z.object({
  login: z.string(),
  avatar_url: z.string().optional(),
  type: z.string().optional(),
});

const threadSchema = z.object({
  number: z.number(),
  title: z.string(),
  html_url: z.string(),
  body: z.string().nullable(),
  user: userSchema.optional(),
  author_association: z.string().optional(),
  labels: z.array(z.object({ name: z.string() })).optional(),
});

const pullRequestSchema = threadSchema.extend({
  issue_url: z.string(),
  draft: z.boolean().optional(),
  base: z.object({ ref: z.string() }),
  head: z.object({ ref: z.string() }),
});

const webhookSchema = z.object({
  action: z.string().optional(),
  installation: z.object({ id: z.number() }).optional(),
  sender: userSchema.optional(),
  repository: z.object({ full_name: z.string() }).optional(),
  label: z.object({ name: z.string() }).optional(),
  comment: z
    .object({
      url: z.string(),
      html_url: z.string(),
      body: z.string().nullable(),
      user: userSchema.optional(),
      author_association: z.string().optional(),
    })
    .optional(),
  issue: threadSchema
    .extend({ url: z.string(), pull_request: z.object({}).optional() })
    .optional(),
  pull_request: pullRequestSchema.optional(),
});

type Webhook = z.infer<typeof webhookSchema>;

type PullRequest = z.infer<typeof pullRequestSchema>;

const repositoriesSchema = z.object({
  repositories: z.array(z.object({ full_name: z.string() })),
});

const replyToSchema = z.object({
  commentsUrl: z.string(),
  reactionUrl: z.string(),
});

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

function getTriggerEvent(
  type: string,
  action: string,
  mention: Subject | undefined,
  isPullRequest: boolean,
): TriggerEventId | null {
  if (mention) {
    return isPullRequest && REVIEW_COMMAND.test(mention.body ?? "")
      ? "github.review_requested"
      : "github.mention";
  }
  if (type === "pull_request" && OPENED_PULL_REQUEST_ACTIONS.includes(action)) {
    return "github.pull_request.opened";
  }
  if (type === "pull_request" && action === "synchronize") {
    return "github.pull_request.synchronize";
  }
  if (type === "issues" && action === "opened") return "github.issues.opened";
  if ((type === "issues" || type === "pull_request") && action === "labeled") {
    return "github.labeled";
  }
  return null;
}

async function fetchPullRequest(
  accessToken: string,
  repository: string,
  number: number,
) {
  const { data } = await new GitHubClient({ auth: accessToken }).request(
    "GET /repos/{owner}/{repo}/pulls/{pull_number}",
    {
      owner: repository.split("/")[0] ?? "",
      repo: repository.split("/")[1] ?? "",
      pull_number: number,
    },
  );
  return pullRequestSchema.parse(data);
}

function summarize(
  event: TriggerEventId,
  action: string,
  kind: string,
  label: string | undefined,
) {
  if (event === "github.review_requested")
    return "asked Clandestine for a review";
  if (event === "github.mention") return "mentioned Clandestine";
  if (event === "github.pull_request.synchronize") {
    return "pushed to a pull request";
  }
  if (event === "github.labeled")
    return `added the label “${label}” to a ${kind}`;
  if (action === "ready_for_review") {
    return "marked a pull request ready for review";
  }
  return `${action} ${kind === "issue" ? "an issue" : "a pull request"}`;
}

function truncate(text: string, length: number) {
  return text.length > length ? `${text.slice(0, length - 1)}…` : text;
}

async function getTrigger(
  accessToken: string,
  event: TriggerEventId,
  data: Webhook,
  mention: Subject | undefined,
): Promise<IncomingTrigger | null> {
  const { action = "", repository, issue, sender, label } = data;
  const thread = data.pull_request ?? issue;
  if (!repository || !thread) return null;

  const isPullRequest = Boolean(data.pull_request ?? issue?.pull_request);
  const pullRequest: PullRequest | undefined =
    data.pull_request ??
    (isPullRequest
      ? await fetchPullRequest(accessToken, repository.full_name, thread.number)
      : undefined);

  const author =
    mention?.user ??
    (event === "github.labeled" ? sender : thread.user) ??
    sender;
  const [owner = "", repo = ""] = repository.full_name.split("/");
  const permission =
    author && author.type !== "Bot"
      ? await new GitHubClient({ auth: accessToken }).rest.repos
          .getCollaboratorPermissionLevel({
            owner,
            repo,
            username: author.login,
          })
          .then(({ data }) => data.permission)
          .catch((error: unknown) => {
            if (isNotFound(error)) return "none";
            throw error;
          })
      : "none";
  const trusted = ["admin", "maintain", "write"].includes(permission);
  const kind = isPullRequest ? "pull request" : "issue";
  const reference = `${repository.full_name}#${thread.number}`;
  const issueUrl = `${GITHUB_API}/repos/${repository.full_name}/issues/${thread.number}`;

  return {
    event,
    subject: {
      key: `github:${reference}`,
      title: thread.title,
      context: reference,
      url: mention?.html_url ?? thread.html_url,
    },
    actor: author
      ? { name: author.login, image: author.avatar_url ?? null }
      : null,
    summary: summarize(event, action, kind, label?.name),
    trusted,
    continues: event === "github.mention",
    values: {
      repository: repository.full_name,
      baseBranch: pullRequest?.base.ref,
      author: author?.login,
      collaborator: trusted,
      bot: author?.type === "Bot",
      draft: pullRequest?.draft ?? false,
      labels: (pullRequest?.labels ?? thread.labels ?? []).map(
        ({ name }) => name,
      ),
      label: label?.name,
      kind,
      message: mention?.body ?? thread.body ?? "",
    },
    request: mention?.body ?? null,
    details: [
      `GitHub ${kind} ${reference}: ${thread.title}`,
      thread.html_url,
      pullRequest &&
        `Base branch: ${pullRequest.base.ref}. Head branch: ${pullRequest.head.ref}.`,
      label && `Label added: ${label.name}`,
      thread.body &&
        `Description:\n${truncate(thread.body, DESCRIPTION_MAX_LENGTH)}`,
      mention && `Requested in ${mention.html_url}`,
    ]
      .filter(Boolean)
      .join("\n"),
    repository: repository.full_name,
    replyTo: {
      commentsUrl: `${issueUrl}/comments`,
      reactionUrl: `${mention?.url ?? issueUrl}/reactions`,
    },
  };
}

export async function createSessionToken(
  installationId: string,
  access: TriggerAccess,
  repository: string | null,
) {
  const { data } = await app.octokit.rest.apps.createInstallationAccessToken({
    installation_id: Number(installationId),
    permissions: ACCESS_PERMISSIONS[access],
    ...(repository && { repositories: [repository.split("/")[1] ?? ""] }),
  });
  return data.token;
}

export async function listRepositories(accessToken: string) {
  const { data } = await new GitHubClient({ auth: accessToken }).request(
    "GET /installation/repositories",
    { per_page: 100 },
  );
  return repositoriesSchema
    .parse(data)
    .repositories.map(({ full_name }) => full_name);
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
    const { authentication } = await app.oauth
      .createToken({ code })
      .catch((error: unknown) => {
        throw new Error(
          `GitHub rejected the code: ${error instanceof Error ? error.message : String(error)}`,
        );
      });

    const user = new GitHubClient({ auth: authentication.token });
    const installations = await user
      .paginate(user.rest.apps.listInstallationsForAuthenticatedUser, {
        per_page: 100,
      })
      .finally(() =>
        app.oauth
          .deleteToken({ token: authentication.token })
          .catch(() => undefined),
      );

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

    const {
      action = "",
      installation,
      sender,
      issue,
      pull_request,
    } = event.data;
    const revoked =
      type === "installation" && REVOKED_INSTALLATION_ACTIONS.includes(action);
    const fromSelf = sender?.login === BOT_LOGIN;
    const subject = fromSelf ? undefined : getSubject(type, event.data);
    const mention =
      subject?.body && MENTION.test(subject.body) ? subject : undefined;
    const triggerEvent = fromSelf
      ? null
      : getTriggerEvent(
          type,
          action,
          mention,
          Boolean(pull_request ?? issue?.pull_request),
        );

    return {
      accountId: installation ? String(installation.id) : null,
      deliveryId: request.headers.get("x-github-delivery"),
      type: action ? `${type}.${action}` : type,
      revoked,
      activity: getActivity(event.data, revoked, mention),
      trigger: triggerEvent
        ? (accessToken) =>
            getTrigger(accessToken, triggerEvent, event.data, mention)
        : undefined,
    };
  },
  async acknowledge(accessToken, replyTo) {
    const { reactionUrl } = replyToSchema.parse(replyTo);
    await new GitHubClient({ auth: accessToken }).request(
      `POST ${reactionUrl}`,
      { content: "eyes" },
    );
  },
  async postReply(accessToken, replyTo, { body }) {
    const { commentsUrl } = replyToSchema.parse(replyTo);
    await new GitHubClient({ auth: accessToken }).request(
      `POST ${commentsUrl}`,
      { body: truncate(body, COMMENT_MAX_LENGTH) },
    );
  },
};
