-- CreateEnum
CREATE TYPE "session_status" AS ENUM ('QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED', 'CANCELLED');

-- CreateTable
CREATE TABLE "trigger" (
    "id" TEXT NOT NULL,
    "workspace_id" TEXT NOT NULL,
    "builtin_key" TEXT,
    "name" TEXT,
    "event" TEXT,
    "filters" JSONB,
    "options" JSONB,
    "instructions" TEXT,
    "access" TEXT,
    "repository" TEXT,
    "max_minutes" INTEGER,
    "agent" TEXT,
    "provider_id" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "trigger_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agent_session" (
    "id" TEXT NOT NULL,
    "workspace_id" TEXT NOT NULL,
    "trigger_id" TEXT,
    "trigger_key" TEXT NOT NULL,
    "trigger" JSONB NOT NULL,
    "connector" TEXT NOT NULL,
    "event" TEXT NOT NULL,
    "subject_key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "context" TEXT,
    "url" TEXT,
    "reply_to" JSONB NOT NULL,
    "actor_name" TEXT,
    "actor_image" TEXT,
    "agent" TEXT NOT NULL,
    "provider_id" TEXT,
    "status" "session_status" NOT NULL DEFAULT 'QUEUED',
    "prompt" TEXT NOT NULL,
    "result" TEXT,
    "error" TEXT,
    "sandbox_id" TEXT,
    "resume_id" TEXT,
    "pending" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "turns" INTEGER NOT NULL DEFAULT 0,
    "cost_usd" DECIMAL(10,4),
    "input_tokens" INTEGER,
    "output_tokens" INTEGER,
    "activity_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "started_at" TIMESTAMP(3),
    "finished_at" TIMESTAMP(3),
    "deadline_at" TIMESTAMP(3),

    CONSTRAINT "agent_session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "webhook_delivery" (
    "connector" TEXT NOT NULL,
    "delivery_id" TEXT NOT NULL,
    "received_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "webhook_delivery_pkey" PRIMARY KEY ("connector","delivery_id")
);

-- CreateIndex
CREATE INDEX "trigger_workspace_id_event_idx" ON "trigger"("workspace_id", "event");

-- CreateIndex
CREATE INDEX "trigger_provider_id_idx" ON "trigger"("provider_id");

-- CreateIndex
CREATE INDEX "trigger_created_by_id_idx" ON "trigger"("created_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "trigger_workspace_id_builtin_key_key" ON "trigger"("workspace_id", "builtin_key");

-- CreateIndex
CREATE INDEX "agent_session_workspace_id_created_at_idx" ON "agent_session"("workspace_id", "created_at");

-- CreateIndex
CREATE INDEX "agent_session_workspace_id_subject_key_created_at_idx" ON "agent_session"("workspace_id", "subject_key", "created_at");

-- CreateIndex
CREATE INDEX "agent_session_workspace_id_trigger_key_created_at_idx" ON "agent_session"("workspace_id", "trigger_key", "created_at");

-- CreateIndex
CREATE INDEX "agent_session_trigger_id_idx" ON "agent_session"("trigger_id");

-- CreateIndex
CREATE INDEX "agent_session_provider_id_idx" ON "agent_session"("provider_id");

-- CreateIndex
CREATE INDEX "agent_session_status_deadline_at_idx" ON "agent_session"("status", "deadline_at");

-- CreateIndex
CREATE INDEX "agent_session_sandbox_id_finished_at_idx" ON "agent_session"("sandbox_id", "finished_at");

-- CreateIndex
CREATE INDEX "webhook_delivery_received_at_idx" ON "webhook_delivery"("received_at");

-- AddForeignKey
ALTER TABLE "trigger" ADD CONSTRAINT "trigger_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trigger" ADD CONSTRAINT "trigger_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "provider"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trigger" ADD CONSTRAINT "trigger_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_session" ADD CONSTRAINT "agent_session_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_session" ADD CONSTRAINT "agent_session_trigger_id_fkey" FOREIGN KEY ("trigger_id") REFERENCES "trigger"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_session" ADD CONSTRAINT "agent_session_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "provider"("id") ON DELETE SET NULL ON UPDATE CASCADE;

