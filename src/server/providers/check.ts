import { lookup } from "node:dns/promises";
import { BlockList } from "node:net";
import { z } from "zod";

import { parseJson } from "@/lib/providers";

import type { ProviderCheck } from "./types";

const TIMEOUT_MS = 10_000;

export const PROBE_MODEL = "clandestine-credential-check";

export const VERIFIED: ProviderCheck = { status: "VERIFIED", message: null };

export class ProviderCheckError extends Error {}

export type ProbeRequest = {
  url: string;
  method?: "GET" | "POST";
  headers: Record<string, string>;
  body?: string;
};

const privateNetworks = new BlockList();
for (const [address, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.168.0.0", 16],
] as const) {
  privateNetworks.addSubnet(address, prefix, "ipv4");
}
for (const [address, prefix] of [
  ["::", 127],
  ["fc00::", 7],
  ["fe80::", 10],
] as const) {
  privateNetworks.addSubnet(address, prefix, "ipv6");
}

const errorBodySchema = z.object({
  error: z.union([z.string(), z.object({ message: z.string() })]).optional(),
  error_description: z.string().optional(),
  message: z.string().optional(),
  Message: z.string().optional(),
});

export async function readError(response: Response) {
  const body = errorBodySchema.safeParse(parseJson(await response.text()));
  if (!body.success) return null;

  const { error, error_description, message, Message } = body.data;
  const text =
    error_description ??
    (typeof error === "string" ? error : error?.message) ??
    message ??
    Message;

  return text ? text.trim().slice(0, 240) : null;
}

export function rejected(vendor: string, detail: string | null): ProviderCheck {
  return {
    status: "INVALID",
    message: detail
      ? `${vendor} rejected these credentials: “${detail}”`
      : `${vendor} rejected these credentials.`,
  };
}

function isAuthError(response: Response) {
  return response.status === 401 || response.status === 403;
}

export async function send({
  url,
  method = "POST",
  headers,
  body,
}: ProbeRequest) {
  const { host } = new URL(url);
  let response: Response;

  try {
    response = await fetch(url, {
      method,
      headers,
      body,
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new ProviderCheckError(
      `Couldn't reach ${host}. Check the address and try again.`,
    );
  }

  if (response.status >= 300 && response.status < 400) {
    throw new ProviderCheckError(
      `${host} redirected the request. Use the address it redirects to.`,
    );
  }
  if (response.status >= 500) {
    throw new ProviderCheckError(
      `${host} couldn't check these credentials right now. Try again in a moment.`,
    );
  }

  return response;
}

export async function checkCredentials(
  vendor: string,
  request: ProbeRequest,
): Promise<ProviderCheck> {
  const response = await send(request);

  if (isAuthError(response)) return rejected(vendor, await readError(response));

  if (response.status === 429) {
    const detail = await readError(response);
    return {
      status: "UNVERIFIED",
      message: `${vendor} accepted the key but limited the request${detail ? `: “${detail}”` : "."}`,
    };
  }

  return VERIFIED;
}

async function assertPublicHost({ hostname, host }: URL) {
  const addresses = await lookup(hostname, { all: true }).catch(() => {
    throw new ProviderCheckError(`Couldn't find ${host}. Check the address.`);
  });

  if (
    addresses.some(({ address, family }) =>
      privateNetworks.check(address, family === 6 ? "ipv6" : "ipv4"),
    )
  ) {
    throw new ProviderCheckError(
      `${host} points to a private network, which sessions can't reach.`,
    );
  }
}

export async function checkGateway({
  auth,
  ...request
}: ProbeRequest & { auth: Record<string, string> }): Promise<ProviderCheck> {
  const url = new URL(request.url);
  await assertPublicHost(url);

  const check = await checkCredentials(url.host, {
    ...request,
    headers: { ...request.headers, ...auth },
  });
  if (check.status !== "VERIFIED") return check;

  const anonymous = await send(request);
  if (isAuthError(anonymous)) return VERIFIED;

  return {
    status: "UNVERIFIED",
    message:
      anonymous.status === 404
        ? `${url.host} has nothing at ${url.pathname}. Check the base URL.`
        : `${url.host} answered without a key, so this one couldn't be checked.`,
  };
}

export function maskSecret(value: string) {
  if (value.length < 12) return "••••";

  const prefix = /^([a-z0-9]+-){1,3}/i.exec(value)?.[0];
  return `${prefix && prefix.length <= 14 ? prefix : value.slice(0, 4)}…${value.slice(-4)}`;
}
