-- CreateEnum
CREATE TYPE "connection_status" AS ENUM ('ACTIVE', 'EXPIRED');

-- CreateTable
CREATE TABLE "connection" (
    "id" TEXT NOT NULL,
    "workspace_id" TEXT NOT NULL,
    "connector" TEXT NOT NULL,
    "status" "connection_status" NOT NULL DEFAULT 'ACTIVE',
    "external_account_id" TEXT NOT NULL,
    "external_account_name" TEXT NOT NULL,
    "external_account_url" TEXT,
    "external_account_image" TEXT,
    "external_user_email" TEXT,
    "scopes" TEXT[],
    "access_token" TEXT NOT NULL,
    "refresh_token" TEXT,
    "access_token_expires_at" TIMESTAMP(3),
    "webhook_event_at" TIMESTAMP(3),
    "connected_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "connection_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "connection_connector_external_account_id_idx" ON "connection"("connector", "external_account_id");

-- CreateIndex
CREATE INDEX "connection_connected_by_id_idx" ON "connection"("connected_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "connection_workspace_id_connector_key" ON "connection"("workspace_id", "connector");

-- AddForeignKey
ALTER TABLE "connection" ADD CONSTRAINT "connection_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "connection" ADD CONSTRAINT "connection_connected_by_id_fkey" FOREIGN KEY ("connected_by_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

