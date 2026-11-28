-- DropForeignKey
ALTER TABLE "prompt" DROP CONSTRAINT "prompt_user_id_fkey";

-- DropTable
DROP TABLE "prompt";
