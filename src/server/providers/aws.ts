import { createHash, createHmac } from "node:crypto";

function sha256(data: string) {
  return createHash("sha256").update(data).digest("hex");
}

function hmac(key: string | Buffer, data: string) {
  return createHmac("sha256", key).update(data).digest();
}

export function signAwsRequest({
  url,
  method,
  headers,
  body,
  region,
  service,
  accessKeyId,
  secretAccessKey,
  now = new Date(),
}: {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string;
  region: string;
  service: string;
  accessKeyId: string;
  secretAccessKey: string;
  now?: Date;
}) {
  const { host, pathname } = new URL(url);
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const date = amzDate.slice(0, 8);
  const signed = Object.entries({
    ...Object.fromEntries(
      Object.entries(headers).map(([name, value]) => [
        name.toLowerCase(),
        value.trim(),
      ]),
    ),
    host,
    "x-amz-date": amzDate,
  }).sort(([a], [b]) => a.localeCompare(b));
  const signedHeaders = signed.map(([name]) => name).join(";");

  const canonicalRequest = [
    method,
    pathname,
    "",
    signed.map(([name, value]) => `${name}:${value}\n`).join(""),
    signedHeaders,
    sha256(body),
  ].join("\n");
  const scope = `${date}/${region}/${service}/aws4_request`;
  const signingKey = [date, region, service, "aws4_request"].reduce<
    string | Buffer
  >((key, part) => hmac(key, part), `AWS4${secretAccessKey}`);
  const signature = hmac(
    signingKey,
    ["AWS4-HMAC-SHA256", amzDate, scope, sha256(canonicalRequest)].join("\n"),
  ).toString("hex");

  return {
    ...Object.fromEntries(signed.filter(([name]) => name !== "host")),
    authorization: `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
}
