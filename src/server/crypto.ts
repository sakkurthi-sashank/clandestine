import { symmetricDecrypt, symmetricEncrypt } from "better-auth/crypto";
import { createHmac } from "node:crypto";

import { env } from "@/env";

export function encryptSecret(data: string) {
  return symmetricEncrypt({ key: env.BETTER_AUTH_SECRET, data });
}

export function decryptSecret(data: string) {
  return symmetricDecrypt({ key: env.BETTER_AUTH_SECRET, data });
}

export function fingerprintSecret(data: string) {
  return createHmac("sha256", env.BETTER_AUTH_SECRET)
    .update(data)
    .digest("base64url");
}
