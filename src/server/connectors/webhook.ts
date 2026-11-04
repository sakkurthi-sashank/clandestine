import { createHmac, timingSafeEqual } from "node:crypto";

export function parseJson(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}

export function isSigned(
  body: string,
  signature: string | null | undefined,
  secret: string,
  encoding: "hex" | "base64url" = "hex",
) {
  if (!signature) return false;

  const expected = createHmac("sha256", secret).update(body).digest();
  const received = Buffer.from(signature, encoding);

  return (
    received.length === expected.length && timingSafeEqual(received, expected)
  );
}
