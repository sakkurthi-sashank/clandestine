import { signAwsRequest } from "./aws";
import {
  PROBE_MODEL,
  VERIFIED,
  checkCredentials,
  checkGateway,
  maskSecret,
  readError,
  rejected,
  send,
} from "./check";
import { checkServiceAccount, readServiceAccount } from "./google";
import type { ProviderCheck, ProviderHandlers } from "./types";

const ANTHROPIC_VERSION = "2023-06-01";
const GOOGLE_CREDENTIALS_PATH = "/tmp/clandestine/google-credentials.json";

const messagesProbe = {
  headers: {
    "anthropic-version": ANTHROPIC_VERSION,
    "content-type": "application/json",
  },
  body: JSON.stringify({
    model: PROBE_MODEL,
    max_tokens: 1,
    messages: [{ role: "user", content: "." }],
  }),
};

async function checkBedrock({
  region,
  credentials,
  apiKey,
  accessKeyId,
  secretAccessKey,
}: Record<
  "region" | "credentials" | "apiKey" | "accessKeyId" | "secretAccessKey",
  string
>): Promise<ProviderCheck> {
  const url = `https://bedrock-runtime.${region}.amazonaws.com/model/${PROBE_MODEL}/converse`;
  const body = JSON.stringify({
    messages: [{ role: "user", content: [{ text: "." }] }],
  });
  const headers = { "content-type": "application/json" };

  const response = await send({
    url,
    body,
    headers:
      credentials === "access-keys"
        ? signAwsRequest({
            url,
            method: "POST",
            headers,
            body,
            region,
            service: "bedrock",
            accessKeyId,
            secretAccessKey,
          })
        : { ...headers, authorization: `Bearer ${apiKey}` },
  });

  if (response.status !== 401 && response.status !== 403) return VERIFIED;

  const detail = await readError(response);
  if (detail?.includes("is not authorized to perform")) {
    return {
      status: "UNVERIFIED",
      message: `AWS accepted these credentials, but they may not be allowed to use Claude in ${region}${detail ? `: “${detail}”` : "."}`,
    };
  }

  return rejected("AWS", detail);
}

export const claudeCode: ProviderHandlers<
  | "anthropic-api-key"
  | "claude-subscription"
  | "amazon-bedrock"
  | "google-vertex"
  | "microsoft-foundry"
  | "anthropic-gateway"
> = {
  "anthropic-api-key": {
    hint: ({ apiKey }) => maskSecret(apiKey),
    check: ({ apiKey }) =>
      checkCredentials("Anthropic", {
        url: "https://api.anthropic.com/v1/models?limit=1",
        method: "GET",
        headers: {
          "x-api-key": apiKey,
          "anthropic-version": ANTHROPIC_VERSION,
        },
      }),
    runtime: ({ apiKey }) => ({ env: { ANTHROPIC_API_KEY: apiKey } }),
  },
  "claude-subscription": {
    hint: ({ oauthToken }) => maskSecret(oauthToken),
    check: async () => ({
      status: "UNVERIFIED",
      message:
        "Subscription tokens only work inside Claude Code, so this one is checked when a session first uses it.",
    }),
    runtime: ({ oauthToken }) => ({
      env: { CLAUDE_CODE_OAUTH_TOKEN: oauthToken },
    }),
  },
  "amazon-bedrock": {
    hint: ({ credentials, apiKey, accessKeyId }) =>
      maskSecret(credentials === "access-keys" ? accessKeyId : apiKey),
    check: checkBedrock,
    runtime: ({
      region,
      credentials,
      apiKey,
      accessKeyId,
      secretAccessKey,
    }) => ({
      env: {
        CLAUDE_CODE_USE_BEDROCK: "1",
        AWS_REGION: region,
        ...(credentials === "access-keys"
          ? {
              AWS_ACCESS_KEY_ID: accessKeyId,
              AWS_SECRET_ACCESS_KEY: secretAccessKey,
            }
          : { AWS_BEARER_TOKEN_BEDROCK: apiKey }),
      },
    }),
  },
  "google-vertex": {
    hint: ({ serviceAccount }) =>
      readServiceAccount(serviceAccount).client_email,
    check: ({ serviceAccount }) => checkServiceAccount(serviceAccount),
    runtime: ({ serviceAccount, region, projectId }) => ({
      env: {
        CLAUDE_CODE_USE_VERTEX: "1",
        CLOUD_ML_REGION: region,
        ANTHROPIC_VERTEX_PROJECT_ID:
          projectId || (readServiceAccount(serviceAccount).project_id ?? ""),
        GOOGLE_APPLICATION_CREDENTIALS: GOOGLE_CREDENTIALS_PATH,
      },
      files: [{ path: GOOGLE_CREDENTIALS_PATH, content: serviceAccount }],
    }),
  },
  "microsoft-foundry": {
    hint: ({ apiKey }) => maskSecret(apiKey),
    check: ({ resource, apiKey }) =>
      checkCredentials("Microsoft Foundry", {
        url: `https://${resource}.services.ai.azure.com/anthropic/v1/messages`,
        headers: { ...messagesProbe.headers, "x-api-key": apiKey },
        body: messagesProbe.body,
      }),
    runtime: ({ resource, apiKey }) => ({
      env: {
        CLAUDE_CODE_USE_FOUNDRY: "1",
        ANTHROPIC_FOUNDRY_RESOURCE: resource,
        ANTHROPIC_FOUNDRY_API_KEY: apiKey,
      },
    }),
  },
  "anthropic-gateway": {
    hint: ({ authToken }) => maskSecret(authToken),
    check: ({ baseUrl, authToken }) =>
      checkGateway({
        url: `${baseUrl}/v1/messages`,
        ...messagesProbe,
        auth: { authorization: `Bearer ${authToken}` },
      }),
    runtime: ({ baseUrl, authToken, model }) => ({
      env: {
        ANTHROPIC_BASE_URL: baseUrl,
        ANTHROPIC_AUTH_TOKEN: authToken,
        ANTHROPIC_API_KEY: "",
        ...(model && { ANTHROPIC_MODEL: model }),
      },
    }),
  },
};
