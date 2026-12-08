import { z } from "zod";

import {
  type AgentId,
  PROVIDER_METHODS,
  type ProviderMethodId,
  providerMethodIdSchema,
} from "@/lib/providers";
import {
  decryptSecret,
  encryptSecret,
  fingerprintSecret,
} from "@/server/crypto";
import { db } from "@/server/db";

import { claudeCode } from "./claude-code";
import { codex } from "./codex";
import type { ProviderHandler, ProviderHandlers } from "./types";

export { ProviderCheckError } from "./check";

const HANDLERS: ProviderHandlers<ProviderMethodId> = {
  ...claudeCode,
  ...codex,
};

const storedValuesSchema = z.record(z.string(), z.string());

type ProviderValues = Record<string, string>;

export function getProviderHandler(method: ProviderMethodId): ProviderHandler {
  return HANDLERS[method];
}

export async function sealProviderValues(
  method: ProviderMethodId,
  values: ProviderValues,
) {
  const { fields } = PROVIDER_METHODS[method];
  const pick = (secret: boolean) =>
    Object.fromEntries(
      fields
        .filter((field) => Boolean(field.secret) === secret)
        .map((field) => [field.name, values[field.name] ?? ""]),
    );

  return {
    settings: pick(false),
    secrets: await encryptSecret(JSON.stringify(pick(true))),
    secretHint: getProviderHandler(method).hint(values),
    fingerprint: fingerprintSecret(
      JSON.stringify([method, ...fields.map(({ name }) => values[name] ?? "")]),
    ),
  };
}

export async function openProviderValues({
  settings,
  secrets,
}: {
  settings: unknown;
  secrets: string;
}): Promise<ProviderValues> {
  return {
    ...storedValuesSchema.parse(settings),
    ...storedValuesSchema.parse(JSON.parse(await decryptSecret(secrets))),
  };
}

async function findProvider(
  workspaceId: string,
  agent: AgentId,
  providerId?: string,
) {
  const provider = await db.provider.findFirst({
    where: providerId
      ? { id: providerId, workspaceId, agent }
      : { workspaceId, agent, isDefault: true },
    select: { id: true, method: true, settings: true, secrets: true },
  });
  const method = providerMethodIdSchema.safeParse(provider?.method);
  return provider && method.success
    ? { ...provider, method: method.data }
    : null;
}

export async function getProviderRuntime(
  workspaceId: string,
  agent: AgentId,
  providerId?: string,
) {
  const provider = await findProvider(workspaceId, agent, providerId);
  if (!provider) return null;

  return getProviderHandler(provider.method).runtime(
    await openProviderValues(provider),
  );
}

export async function renewProvider(
  workspaceId: string,
  agent: AgentId,
  providerId: string | undefined,
  readFile: (path: string) => Promise<string>,
) {
  const provider = await findProvider(workspaceId, agent, providerId);
  const renew = provider && getProviderHandler(provider.method).renew;
  if (!renew) return;

  const values = renew.apply(
    await openProviderValues(provider),
    await readFile(renew.path),
  );
  if (!values) return;

  const { secrets } = await sealProviderValues(provider.method, values);
  await db.provider.update({
    where: { id: provider.id },
    data: { secrets },
  });
}
