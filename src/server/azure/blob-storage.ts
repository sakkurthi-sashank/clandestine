import "server-only";

import {
  BlobSASPermissions,
  BlobServiceClient,
  generateBlobSASQueryParameters,
  SASProtocol,
  StorageSharedKeyCredential,
} from "@azure/storage-blob";
import { TRPCError } from "@trpc/server";

import { env } from "@/env";

type ReadUrlOptions = {
  contentDisposition?: "inline" | "attachment";
  contentType?: string;
  fileName?: string;
};

const uploadUrlExpiryMs = 10 * 60_000;
const readUrlExpiryMs = 60 * 60_000;

function getAzureStorageConfig() {
  if (!env.AZURE_STORAGE_ACCOUNT_NAME || !env.AZURE_STORAGE_ACCOUNT_KEY) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Azure Blob Storage is not configured",
    });
  }

  return {
    accountName: env.AZURE_STORAGE_ACCOUNT_NAME,
    accountKey: env.AZURE_STORAGE_ACCOUNT_KEY,
    containerName: env.AZURE_STORAGE_CONTAINER_NAME,
  };
}

function getBlobClient(blobName: string) {
  const { accountName, accountKey, containerName } = getAzureStorageConfig();
  const credential = new StorageSharedKeyCredential(accountName, accountKey);
  const serviceClient = new BlobServiceClient(
    `https://${accountName}.blob.core.windows.net`,
    credential,
  );

  return {
    containerName,
    credential,
    blobClient: serviceClient
      .getContainerClient(containerName)
      .getBlockBlobClient(blobName),
  };
}

function createContentDisposition(
  disposition: ReadUrlOptions["contentDisposition"],
  fileName: string | undefined,
) {
  if (!disposition) return undefined;
  if (!fileName) return disposition;

  const safeFileName = fileName.replace(/[\u0000-\u001f\u007f"\\]/g, "_");
  const encodedFileName = encodeURIComponent(safeFileName);

  return `${disposition}; filename="${safeFileName}"; filename*=UTF-8''${encodedFileName}`;
}

function createBlobUrl(
  blobName: string,
  permissions: BlobSASPermissions,
  options: ReadUrlOptions = {},
  expiresInMs = readUrlExpiryMs,
) {
  const { containerName, credential, blobClient } = getBlobClient(blobName);
  const startsOn = new Date(Date.now() - 60_000);
  const expiresOn = new Date(Date.now() + expiresInMs);
  const sas = generateBlobSASQueryParameters(
    {
      containerName,
      blobName,
      permissions,
      protocol: SASProtocol.Https,
      startsOn,
      expiresOn,
      contentDisposition: createContentDisposition(
        options.contentDisposition,
        options.fileName,
      ),
      contentType: options.contentType,
    },
    credential,
  ).toString();

  return `${blobClient.url}?${sas}`;
}

export function createUploadUrl(blobName: string) {
  return createBlobUrl(
    blobName,
    BlobSASPermissions.parse("cw"),
    {},
    uploadUrlExpiryMs,
  );
}

export function createReadUrl(blobName: string, options?: ReadUrlOptions) {
  return createBlobUrl(blobName, BlobSASPermissions.parse("r"), options);
}

export async function getBlobProperties(blobName: string) {
  const { blobClient } = getBlobClient(blobName);
  return blobClient.getProperties();
}
