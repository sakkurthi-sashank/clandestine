ALTER TABLE "asset" ADD COLUMN "preview_id" TEXT;

CREATE UNIQUE INDEX "asset_preview_id_key" ON "asset"("preview_id");
