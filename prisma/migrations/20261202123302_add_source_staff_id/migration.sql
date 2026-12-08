/*
  Warnings:

  - A unique constraint covering the columns `[source_staff_id]` on the table `salon_staff` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "salon_staff" ADD COLUMN     "source_staff_id" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "salon_staff_source_staff_id_key" ON "salon_staff"("source_staff_id");


