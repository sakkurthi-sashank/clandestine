"use client";

import { Images, Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supportedAssetImageTypeSet } from "@/lib/assets";
import { getErrorMessage } from "@/lib/errors";
import { api } from "@/trpc/react";

import { AssetCard } from "./_components/asset-card";
import { AssetListSkeleton } from "./_components/asset-list-skeleton";
import {
  AssetUploadDialog,
  type UploadAsset,
  type UploadProgress,
} from "./_components/asset-upload-dialog";
import type { RouterOutputs } from "@/trpc/react";

const originalCompressionThreshold = 2 * 1024 * 1024;
const originalTargetSize = 1.5 * 1024 * 1024;
const previewTargetSize = 100 * 1024;

type AssetListItem = RouterOutputs["assets"]["list"][number];

function matchesSearch(asset: AssetListItem, query: string) {
  return asset.fileName.toLowerCase().includes(query.trim().toLowerCase());
}

async function createMainUploadFile(file: File) {
  if (
    file.size <= originalCompressionThreshold ||
    !supportedAssetImageTypeSet.has(file.type)
  ) {
    return file;
  }

  try {
    const { default: imageCompression } =
      await import("browser-image-compression");
    const compressedFile = await imageCompression(file, {
      fileType: "image/webp",
      initialQuality: 0.82,
      maxIteration: 12,
      maxSizeMB: originalTargetSize / 1024 / 1024,
      maxWidthOrHeight: 2400,
      useWebWorker: true,
    });

    return compressedFile.size < file.size ? compressedFile : file;
  } catch {
    return file;
  }
}

async function createPreviewFile(file: File) {
  if (
    file.size <= previewTargetSize ||
    !supportedAssetImageTypeSet.has(file.type)
  ) {
    return {
      file,
      matchesOriginal: true,
    };
  }

  try {
    const { default: imageCompression } =
      await import("browser-image-compression");
    const compressedFile = await imageCompression(file, {
      fileType: "image/webp",
      initialQuality: 0.72,
      maxIteration: 12,
      maxSizeMB: previewTargetSize / 1024 / 1024,
      maxWidthOrHeight: 1280,
      useWebWorker: true,
    });

    if (
      compressedFile.size > previewTargetSize ||
      compressedFile.size >= file.size
    ) {
      return {
        file,
        matchesOriginal: true,
      };
    }

    return {
      file: compressedFile,
      matchesOriginal: false,
    };
  } catch {
    return {
      file,
      matchesOriginal: true,
    };
  }
}

export default function AssetsPage() {
  const utils = api.useUtils();
  const [search, setSearch] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress>({});

  const trimmedSearch = search.trim();
  const listQuery = api.assets.list.useQuery();
  const assets = useMemo(() => {
    const items = listQuery.data ?? [];
    if (!trimmedSearch) return items;
    return items.filter((asset) => matchesSearch(asset, trimmedSearch));
  }, [listQuery.data, trimmedSearch]);

  const createUpload = api.assets.createUpload.useMutation();
  const completeUpload = api.assets.completeUpload.useMutation();
  const deleteAsset = api.assets.delete.useMutation({
    onError: () => {
      toast.error("Asset deletion failed");
    },
    onSuccess: () => toast.success("Asset deleted"),
    onSettled: async () => {
      await utils.assets.list.invalidate();
    },
  });

  function setAssetProgress(id: string, value: number) {
    setUploadProgress((current) => ({
      ...current,
      [id]: Math.max(0, Math.min(100, value)),
    }));
  }

  async function uploadFile({ id, file }: UploadAsset) {
    setAssetProgress(id, 0);

    const mainFile = await createMainUploadFile(file);
    const uploadContentType = mainFile.type || file.type;
    const preview = await createPreviewFile(mainFile);
    setAssetProgress(id, 3);

    const [
      { id: assetId, previewId, uploadUrl, previewUploadUrl },
      { BlockBlobClient },
    ] = await Promise.all([
      createUpload.mutateAsync({
        fileName: file.name,
        contentType: uploadContentType,
        size: mainFile.size,
        previewContentType: preview.file.type || uploadContentType,
        previewMatchesOriginal: preview.matchesOriginal,
        previewSize: preview.file.size,
      }),
      import("@azure/storage-blob"),
    ]);
    setAssetProgress(id, 5);

    const blobClient = new BlockBlobClient(uploadUrl);
    const previewBlobClient = previewUploadUrl
      ? new BlockBlobClient(previewUploadUrl)
      : null;
    const totalUploadBytes =
      mainFile.size + (preview.matchesOriginal ? 0 : preview.file.size);
    let originalLoadedBytes = 0;
    let previewLoadedBytes = 0;

    function updateUploadProgress() {
      const loadedBytes = originalLoadedBytes + previewLoadedBytes;
      setAssetProgress(id, 5 + (loadedBytes / totalUploadBytes) * 90);
    }

    await blobClient.uploadData(mainFile, {
      blobHTTPHeaders: {
        blobContentType: uploadContentType,
      },
      onProgress: ({ loadedBytes }) => {
        originalLoadedBytes = loadedBytes;
        updateUploadProgress();
      },
    });

    if (previewBlobClient) {
      await previewBlobClient.uploadData(preview.file, {
        blobHTTPHeaders: {
          blobContentType: preview.file.type || uploadContentType,
        },
        onProgress: ({ loadedBytes }) => {
          previewLoadedBytes = loadedBytes;
          updateUploadProgress();
        },
      });
    }
    setAssetProgress(id, 95);

    await completeUpload.mutateAsync({
      id: assetId,
      previewId,
      fileName: file.name,
      contentType: uploadContentType,
      size: mainFile.size,
      previewContentType: preview.file.type || uploadContentType,
      previewMatchesOriginal: preview.matchesOriginal,
      previewSize: preview.file.size,
    });
    setAssetProgress(id, 100);
  }

  async function handleUpload(assets: UploadAsset[]) {
    setUploading(true);
    setUploadProgress(Object.fromEntries(assets.map((asset) => [asset.id, 0])));

    try {
      const results = await Promise.allSettled(assets.map(uploadFile));
      const failedCount = results.filter(
        (result) => result.status === "rejected",
      ).length;
      const uploadedCount = assets.length - failedCount;

      if (failedCount > 0) {
        if (uploadedCount > 0) {
          toast.error(
            `${failedCount} image${failedCount === 1 ? "" : "s"} failed; ${uploadedCount} uploaded`,
          );
          setUploadOpen(false);
          await utils.assets.list.invalidate();
          return;
        }

        const firstFailure = results.find(
          (result) => result.status === "rejected",
        );
        const reason =
          firstFailure?.status === "rejected" ? firstFailure.reason : null;
        throw reason instanceof Error ? reason : new Error("Upload failed");
      }

      toast.success(
        `${assets.length} image${assets.length === 1 ? "" : "s"} uploaded`,
      );
      setUploadOpen(false);
      await utils.assets.list.invalidate();
    } catch (error) {
      toast.error(getErrorMessage(error, "Upload failed. Please try again."));
      throw error;
    } finally {
      setUploading(false);
      setUploadProgress({});
    }
  }

  async function handleDelete(id: string) {
    await deleteAsset.mutateAsync({ id });
  }

  return (
    <main className="flex flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 md:px-6">
        <header>
          <h1 className="text-3xl font-semibold tracking-tight">Assets</h1>
          <p className="text-muted-foreground max-w-2xl text-base leading-7">
            Organize reusable assets and keep them ready for future workflows.
          </p>
        </header>

        <div className="flex w-full flex-col items-center justify-between gap-3 sm:flex-row">
          <div className="relative w-full sm:max-w-md">
            <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
            <Input
              value={search}
              placeholder="Search assets"
              className="pl-9"
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Button
            className="w-full sm:w-auto"
            onClick={() => setUploadOpen(true)}
          >
            <Plus className="size-4" />
            Add Assets
          </Button>
        </div>

        {listQuery.isPending ? (
          <AssetListSkeleton />
        ) : listQuery.error ? (
          <div className="border-destructive/30 bg-destructive/10 text-destructive rounded-lg border p-4 text-sm">
            {getErrorMessage(
              listQuery.error,
              "We couldn't load your assets. Please try again.",
            )}
          </div>
        ) : assets.length ? (
          <div className="grid w-full grid-cols-1 gap-4 pb-6 sm:grid-cols-2 lg:grid-cols-3">
            {assets.map((asset) => (
              <AssetCard
                key={asset.id}
                asset={asset}
                isDeleting={
                  deleteAsset.isPending &&
                  deleteAsset.variables?.id === asset.id
                }
                onDelete={handleDelete}
              />
            ))}
          </div>
        ) : (
          <div className="text-muted-foreground flex flex-col items-center justify-center gap-3 rounded-lg border p-8 text-center text-sm">
            <div className="bg-muted text-muted-foreground flex size-10 items-center justify-center rounded-md">
              <Images className="size-5" />
            </div>
            <p>
              {trimmedSearch
                ? "No assets match your search."
                : "No assets yet. Add your first reusable image."}
            </p>
          </div>
        )}
      </div>

      <AssetUploadDialog
        open={uploadOpen}
        isUploading={uploading}
        progress={uploadProgress}
        onOpenChange={setUploadOpen}
        onUpload={handleUpload}
      />
    </main>
  );
}
