-- AlterTable
ALTER TABLE "video_progress" ADD COLUMN     "last_heartbeat_at" TIMESTAMPTZ,
ADD COLUMN     "last_heartbeat_credited_seconds" INTEGER,
ADD COLUMN     "last_heartbeat_is_playing" BOOLEAN,
ADD COLUMN     "last_heartbeat_is_seeking" BOOLEAN,
ADD COLUMN     "last_heartbeat_seq" INTEGER,
ADD COLUMN     "last_heartbeat_tick_ms" BIGINT,
ADD COLUMN     "watch_seq" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "watch_session_id" TEXT,
ADD COLUMN     "watched_seconds" INTEGER NOT NULL DEFAULT 0;
