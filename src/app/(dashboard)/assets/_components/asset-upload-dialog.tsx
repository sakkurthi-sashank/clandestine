"use client";

import { ImagePlus, Upload, X } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDropzone } from "react-dropzone";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

type PendingAsset = {
  id: string;
  file: File;
  previewUrl: string;
};

export type UploadAsset = Pick<PendingAsset, "id" | "file">;
export type UploadProgress = Record<string, number>;

const maxImageSize = 25 * 1024 * 1024;
const acceptedImageTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "image/avif",
  "image/bmp",
]);
const acceptedDropzoneTypes = {
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/gif": [".gif"],
  "image/webp": [".webp"],
  "image/avif": [".avif"],
  "image/bmp": [".bmp"],
};

function formatSize(size: number) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

function UploadProgressOverlay({ value }: { value: number }) {
  const progressValue = Math.max(0, Math.min(100, Math.round(value)));

  return (
    <div className="bg-background/90 absolute inset-x-2 bottom-2 rounded-md p-2 shadow-sm backdrop-blur">
      <Progress value={progressValue} className="bg-background/70 h-1.5" />
    </div>
  );
}

export function AssetUploadDialog({
  open,
  isUploading,
  progress,
  onOpenChange,
  onUpload,
}: {
  open: boolean;
  isUploading: boolean;
  progress: UploadProgress;
  onOpenChange: (open: boolean) => void;
  onUpload: (assets: UploadAsset[]) => Promise<void>;
}) {
  const [pendingAssets, setPendingAssets] = useState<PendingAsset[]>([]);
  const pendingAssetsRef = useRef<PendingAsset[]>([]);
  const hasFiles = pendingAssets.length > 0;

  const addFiles = useCallback((files: File[]) => {
    const images = files.filter(
      (file) => acceptedImageTypes.has(file.type) && file.size <= maxImageSize,
    );
    const rejectedCount = files.length - images.length;

    if (rejectedCount > 0) {
      toast.error("Only image files up to 25 MB are supported.");
    }

    setPendingAssets((current) => [
      ...current,
      ...images.map((file) => ({
        id: crypto.randomUUID(),
        file,
        previewUrl: URL.createObjectURL(file),
      })),
    ]);
  }, []);

  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      addFiles(acceptedFiles);
    },
    [addFiles],
  );

  const {
    getRootProps,
    getInputProps,
    isDragActive,
    open: openFileDialog,
  } = useDropzone({
    accept: acceptedDropzoneTypes,
    maxSize: maxImageSize,
    noClick: true,
    onDrop,
    onDropRejected: () => {
      toast.error("Only image files up to 25 MB are supported.");
    },
  });

  const totalSize = useMemo(
    () => pendingAssets.reduce((sum, item) => sum + item.file.size, 0),
    [pendingAssets],
  );

  useEffect(() => {
    pendingAssetsRef.current = pendingAssets;
  }, [pendingAssets]);

  useEffect(() => {
    return () => {
      pendingAssetsRef.current.forEach((item) =>
        URL.revokeObjectURL(item.previewUrl),
      );
    };
  }, []);

  function removeAsset(id: string) {
    setPendingAssets((current) => {
      const asset = current.find((item) => item.id === id);
      if (asset) URL.revokeObjectURL(asset.previewUrl);
      return current.filter((item) => item.id !== id);
    });
  }

  function clearAssets() {
    pendingAssets.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    setPendingAssets([]);
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      if (isUploading) return;
      clearAssets();
    }

    onOpenChange(nextOpen);
  }

  async function handleUpload() {
    if (!hasFiles) return;

    try {
      await onUpload(
        pendingAssets.map((asset) => ({
          id: asset.id,
          file: asset.file,
        })),
      );
      clearAssets();
    } catch {
      return;
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col overflow-hidden p-0 sm:max-w-3xl">
        <DialogHeader className="px-6 pt-6 pr-14">
          <DialogTitle>Add assets</DialogTitle>
          <DialogDescription>
            Select images now, then upload them when the set looks right.
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 overflow-y-auto px-6">
          <div className="grid gap-4 py-5 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <div
              {...getRootProps()}
              className={cn(
                "bg-muted/30 flex h-64 flex-col items-center justify-center rounded-lg border border-dashed p-6 text-center md:h-80",
                isDragActive && "border-primary bg-primary/5",
              )}
            >
              <input {...getInputProps()} />
              <div className="bg-background mb-4 flex size-12 items-center justify-center rounded-lg border">
                <ImagePlus className="text-muted-foreground size-6" />
              </div>
              <p className="text-sm font-medium">
                {isDragActive ? "Drop images here" : "Drag images here"}
              </p>
              <p className="text-muted-foreground mt-1 max-w-56 text-sm">
                Image files up to 25 MB
              </p>
              <Button
                type="button"
                variant="outline"
                className="mt-4"
                disabled={isUploading}
                onClick={openFileDialog}
              >
                Choose Images
              </Button>
            </div>

            <div className="flex h-64 flex-col rounded-lg border md:h-80">
              <div className="flex h-11 items-center justify-between border-b px-3">
                <p className="text-sm font-medium">Selected images</p>
                {hasFiles && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    disabled={isUploading}
                    onClick={clearAssets}
                  >
                    Clear
                  </Button>
                )}
              </div>

              {hasFiles ? (
                <ScrollArea className="min-h-0 flex-1 overflow-hidden">
                  <div className="grid grid-cols-2 gap-3 p-3 sm:grid-cols-3">
                    {pendingAssets.map((asset) => (
                      <div
                        key={asset.id}
                        className="group relative overflow-hidden rounded-lg border"
                      >
                        <div className="relative aspect-square w-full">
                          <Image
                            src={asset.previewUrl}
                            alt={asset.file.name}
                            fill
                            unoptimized
                            sizes="160px"
                            className={cn(
                              "object-cover",
                              isUploading && "brightness-75",
                            )}
                          />
                          {isUploading && (
                            <UploadProgressOverlay
                              value={progress[asset.id] ?? 0}
                            />
                          )}
                        </div>
                        <Button
                          type="button"
                          variant="secondary"
                          size="icon-xs"
                          className="absolute top-1.5 right-1.5 z-10 rounded-full"
                          disabled={isUploading}
                          onClick={() => removeAsset(asset.id)}
                        >
                          <X className="size-3.5" />
                          <span className="sr-only">Remove image</span>
                        </Button>
                        <div className="bg-background p-2">
                          <p className="truncate text-xs font-medium">
                            {asset.file.name}
                          </p>
                          <p className="text-muted-foreground text-xs">
                            {formatSize(asset.file.size)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              ) : (
                <div className="text-muted-foreground flex min-h-0 flex-1 items-center justify-center p-6 text-center text-sm">
                  Selected images will appear here before upload.
                </div>
              )}
            </div>
          </div>
        </div>

        <DialogFooter className="flex-col gap-3 border-t px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-muted-foreground text-sm">
            {hasFiles
              ? `${pendingAssets.length} image${pendingAssets.length === 1 ? "" : "s"} selected | ${formatSize(totalSize)}`
              : "Only raster image files can be uploaded."}
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              disabled={isUploading}
              onClick={() => handleOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!hasFiles}
              loading={isUploading}
              onClick={handleUpload}
            >
              {!isUploading && <Upload className="size-4" />}
              Upload Images
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
