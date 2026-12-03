/*
  Warnings:

  - You are about to drop the `live_attendance` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `live_class_series` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `live_recordings` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `live_sessions` table. If the table is not empty, all the data it contains will be lost.

*/
-- CreateEnum
CREATE TYPE "admin_role" AS ENUM ('super_admin', 'admin');

-- AlterEnum
ALTER TYPE "LiveRecordingProvider" ADD VALUE 'BUNNY_STREAM';

-- DropForeignKey
ALTER TABLE "live_attendance" DROP CONSTRAINT "live_attendance_session_id_fkey";

-- DropForeignKey
ALTER TABLE "live_class_series" DROP CONSTRAINT "live_class_series_course_id_fkey";

-- DropForeignKey
ALTER TABLE "live_recordings" DROP CONSTRAINT "live_recordings_course_id_fkey";

-- DropForeignKey
ALTER TABLE "live_recordings" DROP CONSTRAINT "live_recordings_session_id_fkey";

-- DropForeignKey
ALTER TABLE "live_sessions" DROP CONSTRAINT "live_sessions_series_id_fkey";

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "admin_role" "admin_role";

-- DropTable
DROP TABLE "live_attendance";

-- DropTable
DROP TABLE "live_class_series";

-- DropTable
DROP TABLE "live_recordings";

-- DropTable
DROP TABLE "live_sessions";

-- CreateTable
CREATE TABLE "LiveClassSeries" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "frequency" "LiveClassFrequency" NOT NULL DEFAULT 'ONE_TIME',
    "startsOn" TIMESTAMPTZ NOT NULL,
    "endsOn" TIMESTAMPTZ,
    "startTimeMinutes" INTEGER NOT NULL,
    "durationMinutes" INTEGER NOT NULL DEFAULT 60,
    "weeklyDayOfWeek" INTEGER,
    "monthlyFirstDay" INTEGER,
    "monthlySecondDay" INTEGER,
    "customWeekdays" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "courseId" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "LiveClassSeries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LiveSession" (
    "id" SERIAL NOT NULL,
    "publicId" TEXT NOT NULL,
    "seriesId" INTEGER,
    "title" TEXT NOT NULL,
    "scheduledAt" TIMESTAMPTZ NOT NULL,
    "durationMinutes" INTEGER NOT NULL,
    "roomName" TEXT NOT NULL,
    "status" "LiveSessionStatus" NOT NULL DEFAULT 'SCHEDULED',
    "startedAt" TIMESTAMPTZ,
    "endedAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "LiveSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LiveRecording" (
    "id" SERIAL NOT NULL,
    "sessionId" INTEGER,
    "title" TEXT NOT NULL,
    "status" "LiveRecordingStatus" NOT NULL DEFAULT 'PENDING',
    "visibility" "LiveRecordingVisibility" NOT NULL DEFAULT 'PRIVATE',
    "provider" "LiveRecordingProvider" NOT NULL DEFAULT 'LIVEKIT_EGRESS',
    "bunny_video_id" TEXT,
    "egressId" TEXT,
    "storageKey" TEXT,
    "fileSizeBytes" BIGINT,
    "durationSeconds" INTEGER,
    "mimeType" TEXT,
    "courseId" INTEGER,
    "publishedAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "LiveRecording_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LiveAttendance" (
    "id" SERIAL NOT NULL,
    "sessionId" INTEGER,
    "studentId" INTEGER,
    "studentName" TEXT,
    "studentEmail" TEXT,
    "joinedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leftAt" TIMESTAMPTZ,

    CONSTRAINT "LiveAttendance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "removed_credentials" (
    "id" SERIAL NOT NULL,
    "identifier_hash" TEXT NOT NULL,
    "removed_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "removed_by" INTEGER,

    CONSTRAINT "removed_credentials_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LiveClassSeries_frequency_isActive_idx" ON "LiveClassSeries"("frequency", "isActive");

-- CreateIndex
CREATE INDEX "LiveClassSeries_courseId_idx" ON "LiveClassSeries"("courseId");

-- CreateIndex
CREATE UNIQUE INDEX "LiveSession_publicId_key" ON "LiveSession"("publicId");

-- CreateIndex
CREATE UNIQUE INDEX "LiveSession_roomName_key" ON "LiveSession"("roomName");

-- CreateIndex
CREATE INDEX "LiveSession_scheduledAt_status_idx" ON "LiveSession"("scheduledAt", "status");

-- CreateIndex
CREATE INDEX "LiveSession_seriesId_idx" ON "LiveSession"("seriesId");

-- CreateIndex
CREATE UNIQUE INDEX "LiveRecording_bunny_video_id_key" ON "LiveRecording"("bunny_video_id");

-- CreateIndex
CREATE UNIQUE INDEX "LiveRecording_egressId_key" ON "LiveRecording"("egressId");

-- CreateIndex
CREATE UNIQUE INDEX "LiveRecording_storageKey_key" ON "LiveRecording"("storageKey");

-- CreateIndex
CREATE INDEX "LiveRecording_sessionId_idx" ON "LiveRecording"("sessionId");

-- CreateIndex
CREATE INDEX "LiveRecording_courseId_visibility_idx" ON "LiveRecording"("courseId", "visibility");

-- CreateIndex
CREATE INDEX "LiveRecording_status_idx" ON "LiveRecording"("status");

-- CreateIndex
CREATE INDEX "LiveAttendance_sessionId_idx" ON "LiveAttendance"("sessionId");

-- CreateIndex
CREATE INDEX "LiveAttendance_studentId_idx" ON "LiveAttendance"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "removed_credentials_identifier_hash_key" ON "removed_credentials"("identifier_hash");

-- AddForeignKey
ALTER TABLE "LiveClassSeries" ADD CONSTRAINT "LiveClassSeries_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveSession" ADD CONSTRAINT "LiveSession_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "LiveClassSeries"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveRecording" ADD CONSTRAINT "LiveRecording_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "LiveSession"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveRecording" ADD CONSTRAINT "LiveRecording_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveAttendance" ADD CONSTRAINT "LiveAttendance_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "LiveSession"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "removed_credentials" ADD CONSTRAINT "removed_credentials_removed_by_fkey" FOREIGN KEY ("removed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
