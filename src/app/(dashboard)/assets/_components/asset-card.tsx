"use client";

import { Download, ExternalLink, MoreHorizontal, Trash2 } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { RouterOutputs } from "@/trpc/react";

type Asset = RouterOutputs["assets"]["list"][number];

function formatDate(date: Date | string) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(date));
}

function formatSize(size: number) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  if (size < 1024 * 1024 * 1024) {
    return `${(size / 1024 / 1024).toFixed(1)} MB`;
  }
  return `${(size / 1024 / 1024 / 1024).toFixed(1)} GB`;
}

export function AssetCard({
  asset,
  isDeleting,
  onDelete,
}: {
  asset: Asset;
  isDeleting: boolean;
  onDelete: (id: string) => Promise<void>;
}) {
  const [deleteOpen, setDeleteOpen] = useState(false);

  async function handleDelete() {
    await onDelete(asset.id);
    setDeleteOpen(false);
  }

  return (
    <>
      <Card size="sm" className="data-[size=sm]:gap-0 data-[size=sm]:py-0">
        <a
          href={asset.downloadUrl}
          target="_blank"
          rel="noreferrer"
          className="group/image relative block aspect-video overflow-hidden"
        >
          <Image
            src={asset.downloadUrl}
            alt={asset.fileName}
            fill
            unoptimized
            className="object-cover"
          />
        </a>
        <div className="p-3">
          <div className="flex min-w-0 items-start gap-2">
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium">{asset.fileName}</p>
              <p className="text-muted-foreground mt-0.5 text-[11px]">
                Added {formatDate(asset.createdAt)} | {formatSize(asset.size)}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon-sm" asChild>
                    <a href={asset.downloadUrl} download={asset.fileName}>
                      <Download className="size-4" />
                      <span className="sr-only">Download asset</span>
                    </a>
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Download</TooltipContent>
              </Tooltip>
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon-sm">
                    <MoreHorizontal className="size-4" />
                    <span className="sr-only">Open asset menu</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem asChild>
                    <a
                      href={asset.downloadUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <ExternalLink className="size-4" />
                      Open
                    </a>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <a href={asset.downloadUrl} download={asset.fileName}>
                      <Download className="size-4" />
                      Download
                    </a>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={() => setDeleteOpen(true)}
                  >
                    <Trash2 className="size-4" />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>
      </Card>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete asset?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes this image permanently.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isDeleting}
              onClick={handleDelete}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
