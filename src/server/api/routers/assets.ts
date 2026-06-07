import { TRPCError } from "@trpc/server";
import { z } from "zod";

import {
  createReadUrl,
  createUploadUrl,
  deleteBlob,
  getBlobProperties,
} from "@/server/azure/blob-storage";
import { createTRPCRouter, privateProcedure } from "@/server/api/trpc";

const maxImageSize = 25 * 1024 * 1024;

const imageInput = z.object({
  fileName: z.string().trim().min(1).max(255),
  contentType: z.string().startsWith("image/"),
  size: z.number().int().positive().max(maxImageSize),
});

type AssetRecord = {
  id: string;
  fileName: string;
  contentType: string;
  size: number;
  userId: string;
  blobName: string;
  createdAt: Date;
  updatedAt: Date;
};

function createBlobName(userId: string, fileName: string) {
  const safeName = fileName
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);

  return `${userId}/${crypto.randomUUID()}-${safeName || "image"}`;
}

function assertUserBlob(userId: string, blobName: string) {
  if (!blobName.startsWith(`${userId}/`)) {
    throw new TRPCError({ code: "FORBIDDEN" });
  }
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
      fileName: asset.fileName,
      contentType: asset.contentType,
      size: asset.size,
      userId: asset.userId,
      blobName: asset.blobName,
      createdAt: asset.createdAt,
      updatedAt: asset.updatedAt,
      downloadUrl: createReadUrl(asset.blobName),
    }));
  }),

  createUpload: privateProcedure
    .input(imageInput)
    .mutation(({ ctx, input }) => {
      const blobName = createBlobName(ctx.session.user.id, input.fileName);

      return {
        blobName,
        uploadUrl: createUploadUrl(blobName),
      };
    }),

  completeUpload: privateProcedure
    .input(imageInput.extend({ blobName: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      assertUserBlob(ctx.session.user.id, input.blobName);

      const properties = await getBlobProperties(input.blobName);
      const storedType = properties.contentType ?? input.contentType;
      const storedSize = properties.contentLength ?? input.size;

      if (!storedType.startsWith("image/")) {
        await deleteBlob(input.blobName);
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Only image uploads are supported",
        });
      }

      return ctx.db.asset.create({
        data: {
          fileName: input.fileName,
          blobName: input.blobName,
          contentType: storedType,
          size: storedSize,
          userId: ctx.session.user.id,
        },
      });
    }),

  delete: privateProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const asset: Pick<AssetRecord, "id" | "blobName"> | null =
        await ctx.db.asset.findUnique({
          where: {
            id: input.id,
            userId: ctx.session.user.id,
          },
          select: {
            id: true,
            blobName: true,
          },
        });

      if (!asset) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      await deleteBlob(asset.blobName);

      return ctx.db.asset.delete({
        where: {
          id: asset.id,
          userId: ctx.session.user.id,
        },
      });
    }),
});
