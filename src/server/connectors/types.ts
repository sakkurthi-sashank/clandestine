import type { ConnectorId } from "@/lib/connectors";

export type ConnectorAccount = {
  id: string;
  name: string;
  url: string | null;
  image: string | null;
  userEmail: string | null;
};

export type ConnectorEvent = {
  accountId: string;
  type: string;
  action: string;
  revoked: boolean;
};

export type OAuthConnector = {
  id: ConnectorId;
  clientId: string;
  clientSecret: string;
  authorizationEndpoint: string;
  tokenEndpoint: string;
  revocationEndpoint: string;
  scopeJoiner: string;
  authorizationParams: Record<string, string>;
  getAccount: (accessToken: string) => Promise<ConnectorAccount>;
  parseWebhook: (request: Request) => Promise<ConnectorEvent | null>;
};
