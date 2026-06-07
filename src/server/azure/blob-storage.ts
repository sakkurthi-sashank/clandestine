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

function createBlobUrl(blobName: string, permissions: BlobSASPermissions) {
  const { containerName, credential, blobClient } = getBlobClient(blobName);
  const startsOn = new Date(Date.now() - 60_000);
  const expiresOn = new Date(Date.now() + 60 * 60_000);
  const sas = generateBlobSASQueryParameters(
    {
      containerName,
      blobName,
      permissions,
      protocol: SASProtocol.Https,
      startsOn,
      expiresOn,
    },
    credential,
  ).toString();

  return `${blobClient.url}?${sas}`;
}

export function createUploadUrl(blobName: string) {
  return createBlobUrl(blobName, BlobSASPermissions.parse("cw"));
}

export function createReadUrl(blobName: string) {
  return createBlobUrl(blobName, BlobSASPermissions.parse("r"));
}

export async function getBlobProperties(blobName: string) {
  const { blobClient } = getBlobClient(blobName);
  return blobClient.getProperties();
}

export async function deleteBlob(blobName: string) {
  const { blobClient } = getBlobClient(blobName);
  await blobClient.deleteIfExists();
}
