-- CreateEnum
CREATE TYPE "provider_status" AS ENUM ('VERIFIED', 'UNVERIFIED', 'INVALID');

-- CreateTable
CREATE TABLE "provider" (
    "id" TEXT NOT NULL,
    "workspace_id" TEXT NOT NULL,
    "agent" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "status" "provider_status" NOT NULL,
    "status_message" TEXT,
    "settings" JSONB NOT NULL,
    "secrets" TEXT NOT NULL,
    "secret_hint" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "checked_at" TIMESTAMP(3) NOT NULL,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "provider_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "provider_workspace_id_agent_idx" ON "provider"("workspace_id", "agent");

-- CreateIndex
CREATE INDEX "provider_created_by_id_idx" ON "provider"("created_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "provider_workspace_id_name_key" ON "provider"("workspace_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "provider_workspace_id_fingerprint_key" ON "provider"("workspace_id", "fingerprint");

-- AddForeignKey
ALTER TABLE "provider" ADD CONSTRAINT "provider_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "provider" ADD CONSTRAINT "provider_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

