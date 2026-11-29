import { createSign } from "node:crypto";

import { parseJson, serviceAccountSchema } from "@/lib/providers";

import { VERIFIED, readError, rejected, send } from "./check";
import type { ProviderCheck } from "./types";

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SCOPE = "https://www.googleapis.com/auth/cloud-platform";

export function readServiceAccount(json: string) {
  return serviceAccountSchema.parse(parseJson(json));
}

function encode(value: object) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function signAssertion(clientEmail: string, privateKey: string) {
  const issuedAt = Math.floor(Date.now() / 1000);
  const unsigned = [
    encode({ alg: "RS256", typ: "JWT" }),
    encode({
      iss: clientEmail,
      scope: SCOPE,
      aud: TOKEN_URL,
      iat: issuedAt,
      exp: issuedAt + 3600,
    }),
  ].join(".");

  try {
    const signature = createSign("RSA-SHA256")
      .update(unsigned)
      .sign(privateKey, "base64url");
    return `${unsigned}.${signature}`;
  } catch {
    return null;
  }
}

export async function checkServiceAccount(
  json: string,
): Promise<ProviderCheck> {
  const { client_email, private_key } = readServiceAccount(json);
  const assertion = signAssertion(client_email, private_key);

  if (!assertion) {
    return {
      status: "INVALID",
      message:
        "The private key in this file is damaged. Download a new key and paste it again.",
    };
  }

  const response = await send({
    url: TOKEN_URL,
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }).toString(),
  });

  return response.ok
    ? VERIFIED
    : rejected("Google Cloud", await readError(response));
}
