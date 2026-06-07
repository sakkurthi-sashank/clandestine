export const maxAssetImageSize = 25 * 1024 * 1024;
export const maxAssetPreviewSize = 100 * 1024;

export const supportedAssetImageTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type SupportedAssetImageType = (typeof supportedAssetImageTypes)[number];

export const supportedAssetImageTypeSet: ReadonlySet<string> = new Set(
  supportedAssetImageTypes,
);

export const supportedAssetDropzoneTypes = {
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
} satisfies Record<SupportedAssetImageType, string[]>;

export const supportedAssetImageTypeLabel = "JPEG, PNG, or WebP";
