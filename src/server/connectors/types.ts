import type { ConnectorId } from "@/lib/connectors";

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

export type ConnectorEvent = {
  accountId: string | null;
  type: string;
  revoked: boolean;
  reply?: Record<string, string>;
  respond?: (accessToken: string) => Promise<void>;
};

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
};
