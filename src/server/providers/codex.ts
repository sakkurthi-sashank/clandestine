import {
  PROBE_MODEL,
  checkCredentials,
  checkGateway,
  maskSecret,
} from "./check";
import type { ProviderHandlers, ProviderRuntime } from "./types";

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
  "openai-api-key" | "chatgpt-access-token" | "azure-openai" | "openai-gateway"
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
