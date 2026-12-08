import { NetworkIcon } from "lucide-react";
import type { ComponentType, SVGProps } from "react";
import { z } from "zod";

import { AWSIcon } from "@/components/ui/icons/aws";
import { AzureIcon } from "@/components/ui/icons/azure";
import { ClaudeIcon } from "@/components/ui/icons/claude";
import { GoogleCloudIcon } from "@/components/ui/icons/google-cloud";
import { OpenAIIcon } from "@/components/ui/icons/openai";

export const AGENT_IDS = ["claude-code", "codex"] as const;

export type AgentId = (typeof AGENT_IDS)[number];

type Icon = ComponentType<SVGProps<SVGSVGElement>>;

export type Agent = {
  name: string;
  vendor: string;
  icon: Icon;
};

export const AGENTS: Record<AgentId, Agent> = {
  "claude-code": {
    name: "Claude Code",
    vendor: "Anthropic",
    icon: ClaudeIcon,
  },
  codex: {
    name: "Codex",
    vendor: "OpenAI",
    icon: OpenAIIcon,
  },
};

export type ProviderField = {
  name: string;
  label: string;
  type?: "text" | "multiline" | "choice";
  secret?: boolean;
  optional?: boolean;
  placeholder?: string;
  description?: string;
  defaultValue?: string;
  options?: readonly { value: string; label: string }[];
  showWhen?: { field: string; value: string };
  upload?: string;
  summary?: boolean;
  schema?: z.ZodType<string, string>;
};

export type ProviderMethod = {
  agent: AgentId;
  name: string;
  summary: string;
  icon: Icon;
  defaultName: string;
  issuer: string;
  help: string;
  helpLink: { label: string; href: string };
  fields: readonly ProviderField[];
};

export type ProviderValues<M extends ProviderMethod = ProviderMethod> = Record<
  M["fields"][number]["name"],
  string
>;

function defineMethod<const F extends readonly ProviderField[]>(
  method: ProviderMethod & { fields: F },
) {
  return method;
}

function rejectPrefixes(prefixes: readonly (readonly [string, string])[]) {
  return z.string().superRefine((value, ctx) => {
    const match = prefixes.find(([prefix]) => value.startsWith(prefix));
    if (match) ctx.addIssue({ code: "custom", message: match[1] });
  });
}

const SUBSCRIPTION_TOKEN = [
  "sk-ant-oat",
  "This is a Claude subscription token. Choose Claude subscription instead.",
] as const;

const ANTHROPIC_KEY = [
  "sk-ant-api",
  "This is an Anthropic API key. Choose Anthropic API key under Claude Code instead.",
] as const;

const OPENAI_KEYS = [
  ["sk-proj-", "This is an OpenAI key. Add it under Codex instead."],
  ["sk-svcacct-", "This is an OpenAI key. Add it under Codex instead."],
] as const;

const OPENROUTER_KEY = [
  "sk-or-",
  "This is an OpenRouter key. Choose Custom endpoint instead.",
] as const;

export const chatgptLoginSchema = z.object({
  auth_mode: z.literal("chatgpt").optional(),
  tokens: z.object({
    id_token: z.string().min(1),
    access_token: z.string().min(1),
    refresh_token: z.string().min(1),
    account_id: z.string().optional(),
  }),
});

const httpsUrl = z
  .url({
    protocol: /^https$/,
    hostname: z.regexes.domain,
    error: "Enter an https:// address.",
    abort: true,
  })
  .refine((value) => {
    const url = new URL(value);
    return !url.username && !url.password && !url.search && !url.hash;
  }, "Use a base URL without credentials, a query string or a fragment.")
  .transform((value) => value.replace(/\/+$/, ""));

const awsRegion = z
  .string()
  .regex(/^[a-z]{2}(-gov)?-[a-z]+-\d$/, "Enter a region like us-east-1.");

const azureResource = z
  .string()
  .transform((value) => {
    const host = URL.canParse(value) ? new URL(value).hostname : value;
    return host.split(".")[0] ?? "";
  })
  .pipe(
    z
      .string()
      .regex(
        /^[a-z0-9][a-z0-9-]{0,62}$/i,
        "Enter the resource name, or paste its endpoint.",
      ),
  );

export const serviceAccountSchema = z.object({
  type: z.literal("service_account"),
  project_id: z.string().optional(),
  client_email: z.string().min(1),
  private_key: z.string().min(1),
});

export function parseJson(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

const chatgptLogin = z
  .string()
  .refine(
    (value) => chatgptLoginSchema.safeParse(parseJson(value)).success,
    "Paste the whole auth.json from a Codex signed in with ChatGPT, including the braces.",
  );

const serviceAccountKey = z
  .string()
  .refine(
    (value) => serviceAccountSchema.safeParse(parseJson(value)).success,
    "Paste the whole JSON key file for a service account, including the braces.",
  );

export const PROVIDER_METHODS = {
  "anthropic-api-key": defineMethod({
    agent: "claude-code",
    name: "Anthropic API key",
    summary: "Pay per token with a key from the Claude Console.",
    icon: ClaudeIcon,
    defaultName: "Anthropic",
    issuer: "the Claude Console",
    help: "Create a key in the Claude Console under Settings → API keys. Usage is billed to that Console organization.",
    helpLink: {
      label: "Open the Claude Console",
      href: "https://platform.claude.com/settings/keys",
    },
    fields: [
      {
        name: "apiKey",
        label: "API key",
        secret: true,
        placeholder: "sk-ant-api03-…",
        schema: rejectPrefixes([
          SUBSCRIPTION_TOKEN,
          [
            "sk-ant-admin",
            "This is an Admin API key. Create a regular API key instead.",
          ],
          ...OPENAI_KEYS,
          OPENROUTER_KEY,
        ]),
      },
    ],
  }),
  "claude-subscription": defineMethod({
    agent: "claude-code",
    name: "Claude subscription",
    summary: "Use a Pro, Max, Team or Enterprise plan's Claude Code usage.",
    icon: ClaudeIcon,
    defaultName: "Claude",
    issuer: "your Claude account",
    help: "Run claude setup-token on your computer and paste the token it prints. It lasts a year, and sessions count against the plan limits of whoever created it.",
    helpLink: {
      label: "Long-lived token guide",
      href: "https://code.claude.com/docs/en/authentication",
    },
    fields: [
      {
        name: "oauthToken",
        label: "OAuth token",
        secret: true,
        placeholder: "sk-ant-oat01-…",
        schema: z
          .string()
          .refine(
            (value) => !value.startsWith("sk-ant-api"),
            "This is an API key. Choose Anthropic API key instead.",
          )
          .pipe(
            z
              .string()
              .startsWith(
                "sk-ant-oat",
                "Tokens from claude setup-token start with sk-ant-oat.",
              ),
          ),
      },
    ],
  }),
  "amazon-bedrock": defineMethod({
    agent: "claude-code",
    name: "Amazon Bedrock",
    summary: "Claude models in your AWS account.",
    icon: AWSIcon,
    defaultName: "Bedrock",
    issuer: "AWS",
    help: "Use a long-term Bedrock API key, or access keys for an IAM user that can invoke Claude models. Turn on model access in the Bedrock console first.",
    helpLink: {
      label: "Bedrock setup guide",
      href: "https://code.claude.com/docs/en/amazon-bedrock",
    },
    fields: [
      {
        name: "region",
        summary: true,
        label: "Region",
        placeholder: "us-east-1",
        defaultValue: "us-east-1",
        schema: awsRegion,
      },
      {
        name: "credentials",
        label: "Credentials",
        type: "choice",
        defaultValue: "api-key",
        options: [
          { value: "api-key", label: "API key" },
          { value: "access-keys", label: "Access keys" },
        ],
      },
      {
        name: "apiKey",
        label: "Bedrock API key",
        secret: true,
        placeholder: "ABSK…",
        description:
          "Short-term keys expire within 12 hours, so use a long-term key.",
        showWhen: { field: "credentials", value: "api-key" },
      },
      {
        name: "accessKeyId",
        label: "Access key ID",
        placeholder: "AKIA…",
        showWhen: { field: "credentials", value: "access-keys" },
        schema: z
          .string()
          .refine(
            (value) => !value.startsWith("ASIA"),
            "Temporary keys (ASIA…) expire within hours. Use an IAM user's access key instead.",
          )
          .pipe(
            z
              .string()
              .regex(
                /^AKIA[A-Z0-9]{16}$/,
                "Access key IDs start with AKIA and are 20 characters long.",
              ),
          ),
      },
      {
        name: "secretAccessKey",
        label: "Secret access key",
        secret: true,
        showWhen: { field: "credentials", value: "access-keys" },
      },
    ],
  }),
  "google-vertex": defineMethod({
    agent: "claude-code",
    name: "Google Vertex AI",
    summary: "Claude models in your Google Cloud project.",
    icon: GoogleCloudIcon,
    defaultName: "Vertex AI",
    issuer: "Google Cloud",
    help: "Create a service account with the Vertex AI User role and download a JSON key. Turn on the Claude models in Model Garden first.",
    helpLink: {
      label: "Vertex AI setup guide",
      href: "https://code.claude.com/docs/en/google-vertex-ai",
    },
    fields: [
      {
        name: "serviceAccount",
        label: "Service account key",
        type: "multiline",
        secret: true,
        placeholder: '{\n  "type": "service_account",\n  …\n}',
        upload: ".json,application/json",
        schema: serviceAccountKey,
      },
      {
        name: "region",
        summary: true,
        label: "Region",
        placeholder: "global",
        defaultValue: "global",
        description:
          "Use global, or a region like us-east5 to keep data there.",
        schema: z
          .string()
          .regex(
            /^(global|us|eu|[a-z]+-[a-z]+\d+)$/,
            "Enter global, or a region like us-east5.",
          ),
      },
      {
        name: "projectId",
        label: "Project ID",
        optional: true,
        placeholder: "From the key file",
        description: "Only needed if Claude runs in a different project.",
        schema: z
          .string()
          .regex(
            /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/,
            "Enter a project ID like my-project-123.",
          ),
      },
    ],
  }),
  "microsoft-foundry": defineMethod({
    agent: "claude-code",
    name: "Microsoft Foundry",
    summary: "Claude models in your Azure subscription.",
    icon: AzureIcon,
    defaultName: "Foundry",
    issuer: "Azure",
    help: "Deploy Claude models in a Foundry resource, then copy the resource name and a key from Keys and Endpoint.",
    helpLink: {
      label: "Foundry setup guide",
      href: "https://code.claude.com/docs/en/microsoft-foundry",
    },
    fields: [
      {
        name: "resource",
        summary: true,
        label: "Resource",
        placeholder: "my-resource",
        description: "The name before .services.ai.azure.com.",
        schema: azureResource,
      },
      {
        name: "apiKey",
        label: "API key",
        secret: true,
      },
    ],
  }),
  "anthropic-gateway": defineMethod({
    agent: "claude-code",
    name: "Custom endpoint",
    summary: "OpenRouter, LiteLLM or any Anthropic-compatible gateway.",
    icon: NetworkIcon,
    defaultName: "Gateway",
    issuer: "your gateway",
    help: "Any endpoint that speaks the Anthropic Messages API. For OpenRouter, use https://openrouter.ai/api.",
    helpLink: {
      label: "Gateway guide",
      href: "https://code.claude.com/docs/en/llm-gateway",
    },
    fields: [
      {
        name: "baseUrl",
        summary: true,
        label: "Base URL",
        placeholder: "https://openrouter.ai/api",
        description: "Without /v1. Claude Code adds it.",
        schema: httpsUrl.transform((value) =>
          value.replace(/\/v1(\/messages)?$/, ""),
        ),
      },
      {
        name: "authToken",
        label: "API key",
        secret: true,
        schema: rejectPrefixes([SUBSCRIPTION_TOKEN, ANTHROPIC_KEY]),
      },
      {
        name: "model",
        summary: true,
        label: "Model",
        optional: true,
        placeholder: "Claude Code's default",
        description: "Only needed if your endpoint names models differently.",
      },
    ],
  }),
  "openai-api-key": defineMethod({
    agent: "codex",
    name: "OpenAI API key",
    summary: "Pay per token with a key from the OpenAI platform.",
    icon: OpenAIIcon,
    defaultName: "OpenAI",
    issuer: "the OpenAI platform",
    help: "Create a key on the OpenAI platform under API keys. Usage is billed to that key's project.",
    helpLink: {
      label: "Open OpenAI API keys",
      href: "https://platform.openai.com/api-keys",
    },
    fields: [
      {
        name: "apiKey",
        label: "API key",
        secret: true,
        placeholder: "sk-proj-…",
        schema: rejectPrefixes([
          [
            "sk-ant-",
            "This is an Anthropic key. Add it under Claude Code instead.",
          ],
          OPENROUTER_KEY,
          [
            "at-",
            "This is a Codex access token. Choose ChatGPT access token instead.",
          ],
        ]),
      },
    ],
  }),
  "chatgpt-access-token": defineMethod({
    agent: "codex",
    name: "ChatGPT access token",
    summary: "Use a Business or Enterprise workspace's Codex plan.",
    icon: OpenAIIcon,
    defaultName: "ChatGPT",
    issuer: "ChatGPT",
    help: "A workspace owner has to allow Codex access tokens first. Tokens expire on the date you choose when creating one.",
    helpLink: {
      label: "Access token guide",
      href: "https://learn.chatgpt.com/docs/enterprise/access-tokens",
    },
    fields: [
      {
        name: "accessToken",
        label: "Access token",
        secret: true,
        placeholder: "at-…",
        schema: z
          .string()
          .refine(
            (value) => !value.startsWith("sk-"),
            "This is an API key. Choose OpenAI API key instead.",
          )
          .pipe(
            z.string().startsWith("at-", "Codex access tokens start with at-."),
          ),
      },
    ],
  }),
  "chatgpt-login": defineMethod({
    agent: "codex",
    name: "ChatGPT login",
    summary: "Use a Plus or Pro plan by signing in to Codex.",
    icon: OpenAIIcon,
    defaultName: "ChatGPT",
    issuer: "your ChatGPT account",
    help: "Run CODEX_HOME=~/.codex-clandestine codex login --device-auth on your computer, then paste ~/.codex-clandestine/auth.json. A separate login keeps your own Codex signed in, and sessions save refreshed tokens back here.",
    helpLink: {
      label: "Codex auth in CI guide",
      href: "https://learn.chatgpt.com/docs/auth/ci-cd-auth",
    },
    fields: [
      {
        name: "authJson",
        label: "auth.json",
        type: "multiline",
        secret: true,
        placeholder: '{\n  "auth_mode": "chatgpt",\n  …\n}',
        upload: ".json,application/json",
        schema: chatgptLogin,
      },
    ],
  }),
  "azure-openai": defineMethod({
    agent: "codex",
    name: "Azure OpenAI",
    summary: "OpenAI models deployed in your Azure subscription.",
    icon: AzureIcon,
    defaultName: "Azure OpenAI",
    issuer: "Azure",
    help: "Deploy a model in Azure OpenAI, then copy the endpoint and a key from Keys and Endpoint.",
    helpLink: {
      label: "Azure OpenAI guide",
      href: "https://learn.microsoft.com/azure/foundry/openai/how-to/codex",
    },
    fields: [
      {
        name: "resource",
        summary: true,
        label: "Resource",
        placeholder: "my-resource",
        description: "The name before .openai.azure.com.",
        schema: azureResource,
      },
      {
        name: "deployment",
        summary: true,
        label: "Deployment",
        placeholder: "gpt-5-codex",
        description: "The deployment name, which can differ from the model.",
        schema: z
          .string()
          .regex(/^[\w.-]{1,64}$/, "Enter the deployment name."),
      },
      {
        name: "apiKey",
        label: "API key",
        secret: true,
      },
    ],
  }),
  "openai-gateway": defineMethod({
    agent: "codex",
    name: "Custom endpoint",
    summary: "OpenRouter, LiteLLM or any OpenAI-compatible gateway.",
    icon: NetworkIcon,
    defaultName: "Gateway",
    issuer: "your gateway",
    help: "Any endpoint that supports the OpenAI Responses API. For OpenRouter, use https://openrouter.ai/api/v1.",
    helpLink: {
      label: "Custom provider guide",
      href: "https://learn.chatgpt.com/docs/config-file/config-advanced",
    },
    fields: [
      {
        name: "baseUrl",
        summary: true,
        label: "Base URL",
        placeholder: "https://openrouter.ai/api/v1",
        schema: httpsUrl.transform((value) =>
          value.replace(/\/(responses|chat\/completions)$/, ""),
        ),
      },
      {
        name: "apiKey",
        label: "API key",
        secret: true,
        schema: rejectPrefixes([ANTHROPIC_KEY, SUBSCRIPTION_TOKEN]),
      },
      {
        name: "model",
        summary: true,
        label: "Model",
        placeholder: "openai/gpt-5-codex",
        description: "The model name as your endpoint knows it.",
      },
    ],
  }),
} satisfies Record<string, ProviderMethod>;

export type ProviderMethodId = keyof typeof PROVIDER_METHODS;

export const PROVIDER_METHOD_IDS = Object.keys(
  PROVIDER_METHODS,
) as ProviderMethodId[];

export const providerMethodIdSchema = z.enum(
  PROVIDER_METHOD_IDS as [ProviderMethodId, ...ProviderMethodId[]],
);

export function methodsFor(agent: AgentId) {
  return PROVIDER_METHOD_IDS.filter(
    (id) => PROVIDER_METHODS[id].agent === agent,
  );
}

export const PROVIDER_NAME_MAX_LENGTH = 48;

export const providerNameSchema = z
  .string()
  .trim()
  .min(1, "Enter a name.")
  .max(
    PROVIDER_NAME_MAX_LENGTH,
    `Keep it under ${PROVIDER_NAME_MAX_LENGTH} characters.`,
  );

export function isFieldVisible(
  field: ProviderField,
  values: Partial<Record<string, string>>,
) {
  return (
    !field.showWhen || values[field.showWhen.field] === field.showWhen.value
  );
}

function normalize(field: ProviderField, value: string) {
  if (!field.secret || field.type === "multiline") return value.trim();

  return value
    .trim()
    .replace(/^(export\s+)?[A-Z][A-Z0-9_]*=/, "")
    .replace(/^(["'])(.*)\1$/, "$2")
    .replace(/\s+/g, "");
}

export function providerValuesSchema(method: ProviderMethod) {
  return z
    .record(z.string(), z.string().max(20_000))
    .transform((input, ctx) => {
      const values: Record<string, string> = {};

      for (const field of method.fields) {
        values[field.name] = "";
        if (!isFieldVisible(field, values)) continue;

        const value = normalize(field, input[field.name] ?? "");
        if (!value) {
          if (!field.optional) {
            ctx.addIssue({
              code: "custom",
              path: [field.name],
              message: `${field.label} is required.`,
            });
          }
          continue;
        }

        if (
          field.options &&
          !field.options.some((option) => option.value === value)
        ) {
          ctx.addIssue({
            code: "custom",
            path: [field.name],
            message: `Choose a valid ${field.label.toLowerCase()}.`,
          });
          continue;
        }

        const result = (field.schema ?? z.string()).safeParse(value);
        if (result.success) {
          values[field.name] = result.data;
        } else {
          ctx.addIssue({
            code: "custom",
            path: [field.name],
            message: result.error.issues[0]?.message ?? "Check this value.",
          });
        }
      }

      return values;
    });
}

export function defaultProviderValues(method: ProviderMethod) {
  return Object.fromEntries(
    method.fields.map((field) => [field.name, field.defaultValue ?? ""]),
  );
}
