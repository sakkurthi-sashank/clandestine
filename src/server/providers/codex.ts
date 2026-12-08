import { chatgptLoginSchema, parseJson } from "@/lib/providers";
import { HOME } from "@/server/sessions/sandbox";

import {
  PROBE_MODEL,
  checkCredentials,
  checkGateway,
  maskSecret,
} from "./check";
import type { ProviderHandlers, ProviderRuntime } from "./types";

const CODEX_AUTH_PATH = `${HOME}/.codex/auth.json`;

function readLogin(json: string) {
  return chatgptLoginSchema.parse(parseJson(json));
}

function loginEmail(idToken: string) {
  const claims = parseJson(
    Buffer.from(idToken.split(".")[1] ?? "", "base64url").toString(),
  );
  return typeof claims === "object" &&
    claims !== null &&
    "email" in claims &&
    typeof claims.email === "string"
    ? claims.email
    : null;
}

const responsesProbe = {
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ model: PROBE_MODEL, input: "." }),
};

function customProvider({
  id,
  name,
  baseUrl,
  apiKey,
  model,
}: Record<
  "id" | "name" | "baseUrl" | "apiKey" | "model",
  string
>): ProviderRuntime {
  const envKey = `${id.toUpperCase()}_API_KEY`;
  const provider = Object.entries({
    name,
    base_url: baseUrl,
    env_key: envKey,
    wire_api: "responses",
  })
    .map(([key, value]) => `${key}=${JSON.stringify(value)}`)
    .join(",");

  return {
    env: { [envKey]: apiKey },
    args: [
      "-c",
      `model_provider=${JSON.stringify(id)}`,
      "-c",
      `model_providers.${id}={${provider}}`,
      "-c",
      `model=${JSON.stringify(model)}`,
    ],
  };
}

export const codex: ProviderHandlers<
  | "openai-api-key"
  | "chatgpt-access-token"
  | "chatgpt-login"
  | "azure-openai"
  | "openai-gateway"
> = {
  "openai-api-key": {
    hint: ({ apiKey }) => maskSecret(apiKey),
    check: ({ apiKey }) =>
      checkCredentials("OpenAI", {
        url: "https://api.openai.com/v1/responses",
        headers: {
          ...responsesProbe.headers,
          authorization: `Bearer ${apiKey}`,
        },
        body: responsesProbe.body,
      }),
    runtime: ({ apiKey }) => ({ env: { CODEX_API_KEY: apiKey } }),
  },
  "chatgpt-access-token": {
    hint: ({ accessToken }) => maskSecret(accessToken),
    check: async () => ({
      status: "UNVERIFIED",
      message:
        "OpenAI has no way to check access tokens ahead of time, so this one is checked when a session first uses it.",
    }),
    runtime: ({ accessToken }) => ({
      env: { CODEX_ACCESS_TOKEN: accessToken },
    }),
  },
  "chatgpt-login": {
    hint: ({ authJson }) => {
      const { tokens } = readLogin(authJson);
      return loginEmail(tokens.id_token) ?? maskSecret(tokens.refresh_token);
    },
    check: async () => ({
      status: "UNVERIFIED",
      message:
        "ChatGPT logins only work inside Codex, so this one is checked when a session first uses it.",
    }),
    runtime: ({ authJson }) => ({
      env: {},
      files: [{ path: CODEX_AUTH_PATH, content: authJson }],
      args: ["-c", 'cli_auth_credentials_store="file"'],
    }),
    renew: {
      path: CODEX_AUTH_PATH,
      apply: (values, content) => {
        const next = chatgptLoginSchema.safeParse(parseJson(content));
        const current = readLogin(values.authJson).tokens;
        return next.success &&
          next.data.tokens.refresh_token !== current.refresh_token &&
          next.data.tokens.account_id === current.account_id
          ? { ...values, authJson: content.trim() }
          : null;
      },
    },
  },
  "azure-openai": {
    hint: ({ apiKey }) => maskSecret(apiKey),
    check: ({ resource, apiKey }) =>
      checkCredentials("Azure OpenAI", {
        url: `https://${resource}.openai.azure.com/openai/v1/responses`,
        headers: { ...responsesProbe.headers, "api-key": apiKey },
        body: responsesProbe.body,
      }),
    runtime: ({ resource, deployment, apiKey }) =>
      customProvider({
        id: "azure",
        name: "Azure OpenAI",
        baseUrl: `https://${resource}.openai.azure.com/openai/v1`,
        apiKey,
        model: deployment,
      }),
  },
  "openai-gateway": {
    hint: ({ apiKey }) => maskSecret(apiKey),
    check: ({ baseUrl, apiKey }) =>
      checkGateway({
        url: `${baseUrl}/responses`,
        ...responsesProbe,
        auth: { authorization: `Bearer ${apiKey}` },
      }),
    runtime: ({ baseUrl, apiKey, model }) =>
      customProvider({
        id: "gateway",
        name: "Gateway",
        baseUrl,
        apiKey,
        model,
      }),
  },
};
