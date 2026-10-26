import { TRPCError } from "@trpc/server";
import { z } from "zod";

import {
  createReadUrl,
  createUploadUrl,
  getBlobProperties,
} from "@/server/azure/blob-storage";
import { createTRPCRouter, privateProcedure } from "@/server/api/trpc";
import {
  maxAssetImageSize,
  maxAssetPreviewSize,
  supportedAssetImageTypeLabel,
  supportedAssetImageTypeSet,
} from "@/lib/assets";

const unsupportedAssetMessage = `Only ${supportedAssetImageTypeLabel} images are supported`;
const contentTypeSchema = z
  .string()
  .refine((contentType) => supportedAssetImageTypeSet.has(contentType), {
    message: unsupportedAssetMessage,
  });

const imageInput = z.object({
  fileName: z
    .string()
    .trim()
    .min(1)
    .max(255)
    .regex(/^[^\u0000-\u001f\u007f]+$/),
  contentType: contentTypeSchema,
  size: z.number().int().positive().max(maxAssetImageSize),
});

const uploadInput = imageInput.extend({
  previewContentType: contentTypeSchema,
  previewMatchesOriginal: z.boolean(),
  previewSize: z.number().int().positive().max(maxAssetImageSize),
});

type AssetRecord = {
  id: string;
  previewId: string | null;
  fileName: string;
  contentType: string;
  size: number;
  userId: string;
  blobName: string;
  createdAt: Date;
  updatedAt: Date;
};

function createBlobName(blobId: string) {
  return blobId;
}

export const assetsRouter = createTRPCRouter({
  list: privateProcedure.query(async ({ ctx }) => {
    const assets: AssetRecord[] = await ctx.db.asset.findMany({
      where: {
        userId: ctx.session.user.id,
      },
      orderBy: {
        updatedAt: "desc",
      },
      select: {
        id: true,
        previewId: true,
        fileName: true,
        contentType: true,
        size: true,
        userId: true,
        blobName: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return assets.map((asset) => ({
      id: asset.id,
      previewId: asset.previewId,
      fileName: asset.fileName,
      contentType: asset.contentType,
      size: asset.size,
      userId: asset.userId,
      blobName: asset.blobName,
      createdAt: asset.createdAt,
      updatedAt: asset.updatedAt,
      previewUrl: createReadUrl(
        asset.previewId ? createBlobName(asset.previewId) : asset.blobName,
      ),
      viewUrl: createReadUrl(asset.blobName, {
        contentDisposition: "inline",
        contentType: asset.contentType,
        fileName: asset.fileName,
      }),
      downloadUrl: createReadUrl(asset.blobName, {
        contentDisposition: "attachment",
        contentType: asset.contentType,
        fileName: asset.fileName,
      }),
    }));
  }),

  createUpload: privateProcedure.input(uploadInput).mutation(({ input }) => {
    const id = crypto.randomUUID();
    const previewId = input.previewMatchesOriginal ? id : crypto.randomUUID();
    const blobName = createBlobName(id);
    const previewBlobName = createBlobName(previewId);

    return {
      id,
      previewId,
      blobName,
      previewBlobName,
      uploadUrl: createUploadUrl(blobName),
      previewUploadUrl: input.previewMatchesOriginal
        ? null
        : createUploadUrl(previewBlobName),
    };
  }),

  completeUpload: privateProcedure
    .input(
      uploadInput.extend({
        id: z.string().uuid(),
        previewId: z.string().uuid(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const blobName = createBlobName(input.id);
      const previewBlobName = createBlobName(input.previewId);

      const properties = await getBlobProperties(blobName);
      const previewProperties =
        input.previewId === input.id
          ? properties
          : await getBlobProperties(previewBlobName);
      const storedType = properties.contentType ?? input.contentType;
      const storedSize = properties.contentLength ?? input.size;
      const previewStoredType =
        previewProperties.contentType ?? input.previewContentType;
      const previewStoredSize =
        previewProperties.contentLength ?? input.previewSize;

      function rejectUpload(message: string) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message,
        });
      }

      if (
        !supportedAssetImageTypeSet.has(storedType) ||
        !supportedAssetImageTypeSet.has(previewStoredType)
      ) {
        rejectUpload(unsupportedAssetMessage);
      }

      if (
        storedSize > maxAssetImageSize ||
        previewStoredSize > maxAssetImageSize
      ) {
        rejectUpload("Only images up to 25 MB are supported");
      }

      if (
        input.previewId !== input.id &&
        previewStoredSize > maxAssetPreviewSize
      ) {
        rejectUpload("Image previews must be 100 KB or smaller");
      }

      const existingAsset = await ctx.db.asset.findFirst({
        where: {
          OR: [
            { id: input.id },
            { previewId: input.previewId },
            { blobName },
            { blobName: previewBlobName },
          ],
        },
        select: {
          id: true,
        },
      });

      if (existingAsset) {
        rejectUpload("Asset upload already exists");
      }

      return ctx.db.asset.create({
        data: {
          id: input.id,
          previewId: input.previewId,
          fileName: input.fileName,
          blobName,
          contentType: storedType,
          size: storedSize,
          userId: ctx.session.user.id,
        },
      });
    }),

  delete: privateProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const asset: Pick<AssetRecord, "id"> | null =
        await ctx.db.asset.findUnique({
          where: {
            id: input.id,
            userId: ctx.session.user.id,
          },
          select: {
            id: true,
          },
        });

      if (!asset) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Asset not found." });
      }

      return ctx.db.asset.delete({
        where: {
          id: asset.id,
          userId: ctx.session.user.id,
        },
      });
    }),
});
