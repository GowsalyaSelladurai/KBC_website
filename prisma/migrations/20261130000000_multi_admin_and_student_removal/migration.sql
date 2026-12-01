-- CreateEnum
CREATE TYPE "admin_role" AS ENUM ('super_admin', 'admin');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "admin_role" "admin_role";

-- Data: every admin that exists before this migration keeps full access (it was the only admin level).
UPDATE "users" SET "admin_role" = 'super_admin' WHERE "role" = 'admin' AND "admin_role" IS NULL;

-- CreateTable
CREATE TABLE "removed_credentials" (
    "id" SERIAL NOT NULL,
    "identifier_hash" TEXT NOT NULL,
    "removed_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "removed_by" INTEGER,

    CONSTRAINT "removed_credentials_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "removed_credentials_identifier_hash_key" ON "removed_credentials"("identifier_hash");

-- AddForeignKey
ALTER TABLE "removed_credentials" ADD CONSTRAINT "removed_credentials_removed_by_fkey" FOREIGN KEY ("removed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
