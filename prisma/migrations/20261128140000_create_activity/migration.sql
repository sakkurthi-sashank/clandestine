-- CreateEnum
CREATE TYPE "activity_type" AS ENUM ('WEBHOOK', 'TRIGGER');

-- CreateEnum
CREATE TYPE "activity_status" AS ENUM ('RUNNING', 'SUCCEEDED', 'FAILED');

-- CreateTable
CREATE TABLE "activity" (
    "id" TEXT NOT NULL,
    "workspace_id" TEXT NOT NULL,
    "parent_id" TEXT,
    "type" "activity_type" NOT NULL,
    "status" "activity_status",
    "connector" TEXT,
    "event" TEXT,
    "title" TEXT NOT NULL,
    "context" TEXT,
    "summary" TEXT NOT NULL,
    "body" TEXT,
    "actor_name" TEXT,
    "actor_image" TEXT,
    "url" TEXT,
    "details" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMP(3),

    CONSTRAINT "activity_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "activity_workspace_id_parent_id_created_at_idx" ON "activity"("workspace_id", "parent_id", "created_at");

-- CreateIndex
CREATE INDEX "activity_parent_id_created_at_idx" ON "activity"("parent_id", "created_at");

-- AddForeignKey
ALTER TABLE "activity" ADD CONSTRAINT "activity_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity" ADD CONSTRAINT "activity_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "activity"("id") ON DELETE CASCADE ON UPDATE CASCADE;
