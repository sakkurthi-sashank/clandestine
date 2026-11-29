-- CreateEnum
CREATE TYPE "memory_status" AS ENUM ('ACTIVE', 'SUGGESTED');

-- AlterEnum
ALTER TYPE "activity_type" ADD VALUE 'MEMORY';

-- CreateTable
CREATE TABLE "memory" (
    "id" TEXT NOT NULL,
    "workspace_id" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "repository" TEXT,
    "status" "memory_status" NOT NULL DEFAULT 'ACTIVE',
    "source" TEXT NOT NULL,
    "source_url" TEXT,
    "connector" TEXT,
    "author_name" TEXT,
    "session_id" TEXT,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "memory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "memory_workspace_id_status_created_at_idx" ON "memory"("workspace_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "memory_session_id_idx" ON "memory"("session_id");

-- CreateIndex
CREATE INDEX "memory_created_by_id_idx" ON "memory"("created_by_id");

-- AddForeignKey
ALTER TABLE "memory" ADD CONSTRAINT "memory_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "memory" ADD CONSTRAINT "memory_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "agent_session"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "memory" ADD CONSTRAINT "memory_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

