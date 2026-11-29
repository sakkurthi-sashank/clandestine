import type { ConnectorId } from "@/lib/connectors";
import type { TriggerEventId, TriggerFieldId } from "@/lib/triggers";
import type { ActivityInput } from "@/server/activity";

export type ConnectorAccount = {
  id: string;
  name: string;
  url: string | null;
  image: string | null;
  scopes?: string[];
};

export type ConnectorTokens = {
  accessToken: string;
  refreshToken: string | null;
};

export type ConnectorTokenSet = {
  accessToken?: string;
  refreshToken?: string;
  accessTokenExpiresAt?: Date;
  scopes?: string[];
};

export type ConnectorActivity = Pick<
  ActivityInput,
  "context" | "summary" | "body" | "actor" | "url"
> & { title?: string };

export type ReplyTarget = Record<string, string>;

export type TriggerValues = Partial<
  Record<TriggerFieldId, string | string[] | boolean>
>;

export type IncomingTrigger = {
  event: TriggerEventId;
  subject: {
    key: string;
    title: string;
    context: string | null;
    url: string;
  };
  actor: { name: string; image: string | null } | null;
  summary: string;
  trusted: boolean;
  continues: boolean;
  stop?: boolean;
  values: TriggerValues;
  request: string | null;
  details: string;
  repository: string | null;
  replyTo: ReplyTarget;
};

export type ConnectorEvent = {
  accountId: string | null;
  deliveryId: string | null;
  type: string;
  revoked: boolean;
  activity?: ConnectorActivity;
  reply?: Record<string, string>;
  trigger?: (accessToken: string) => Promise<IncomingTrigger | null>;
};

export type ConnectorMessage = { body: string; error?: boolean };

export type OAuthConnector = {
  id: ConnectorId;
  createAuthorizationURL: (request: {
    state: string;
    codeVerifier: string;
    redirectURI: string;
  }) => Promise<URL>;
  exchangeCode: (request: {
    code: string;
    codeVerifier: string;
    redirectURI: string;
    callback: URLSearchParams;
  }) => Promise<ConnectorTokenSet>;
  refreshTokens: (
    refreshToken: string | null,
    accountId: string,
  ) => Promise<ConnectorTokenSet>;
  getAccount: (
    accessToken: string,
    callback: URLSearchParams,
  ) => Promise<ConnectorAccount>;
  revokeTokens: (
    tokens: ConnectorTokens,
    accountId: string,
  ) => Promise<boolean>;
  parseWebhook: (request: Request) => Promise<ConnectorEvent | null>;
  acknowledge: (accessToken: string, replyTo: ReplyTarget) => Promise<void>;
  postReply: (
    accessToken: string,
    replyTo: ReplyTarget,
    message: ConnectorMessage,
  ) => Promise<void>;
};
