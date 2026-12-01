"use client";

import { useEffect, useRef } from "react";
import type { LessonProgressionItem } from "@/lib/learning/progression";

export type PlaybackPayload = {
  embedUrl: string;
  tokenProtected: boolean;
  expiresAt: string | null;
  securityNote?: string;
};

export type PlayerPlaybackState = {
  isPlaying: boolean;
  isSeeking: boolean;
};

const BUNNY_EMBED_ORIGIN = "https://iframe.mediadelivery.net";

export default function StudentVideoPlayer({
  lesson,
  playback,
  loading,
  error,
  onRetry,
  onPlaybackStateChange,
}: {
  lesson: LessonProgressionItem | null;
  playback: PlaybackPayload | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onPlaybackStateChange?: (state: PlayerPlaybackState) => void;
}) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const stateRef = useRef<PlayerPlaybackState>({
    isPlaying: false,
    isSeeking: false,
  });
  const seekTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    const updateState = (next: PlayerPlaybackState) => {
      if (
        stateRef.current.isPlaying === next.isPlaying &&
        stateRef.current.isSeeking === next.isSeeking
      ) {
        return;
      }
      stateRef.current = next;
      onPlaybackStateChange?.(next);
    };

    const clearSeekTimer = () => {
      if (seekTimeoutRef.current !== null) {
        window.clearTimeout(seekTimeoutRef.current);
        seekTimeoutRef.current = null;
      }
    };

    updateState({ isPlaying: false, isSeeking: false });

    if (!lesson || !playback?.embedUrl || !lesson.isEligible || !lesson.isUnlocked) {
      return;
    }

    const subscribeToPlayerEvents = () => {
      const targetWindow = iframeRef.current?.contentWindow;
      if (!targetWindow) return;
      for (const eventName of ["play", "pause", "ended", "seeked", "timeupdate"]) {
        targetWindow.postMessage(
          JSON.stringify({
            context: "player.js",
            version: "0.0.11",
            method: "addEventListener",
            value: eventName,
          }),
          BUNNY_EMBED_ORIGIN,
        );
      }
    };

    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== BUNNY_EMBED_ORIGIN) return;
      if (
        iframeRef.current?.contentWindow &&
        event.source !== iframeRef.current.contentWindow
      ) {
        return;
      }

      let data: Record<string, unknown> | null = null;
      if (typeof event.data === "string") {
        try {
          const parsed = JSON.parse(event.data);
          if (parsed && typeof parsed === "object") {
            data = parsed as Record<string, unknown>;
          }
        } catch {
          return;
        }
      } else if (event.data && typeof event.data === "object") {
        data = event.data as Record<string, unknown>;
      }

      if (!data) return;
      const eventName =
        typeof data.event === "string"
          ? data.event
          : typeof data.type === "string"
            ? data.type
            : null;

      if (!eventName) return;

      if (eventName === "ready") {
        subscribeToPlayerEvents();
      } else if (eventName === "play" || eventName === "playing") {
        clearSeekTimer();
        updateState({ isPlaying: true, isSeeking: false });
      } else if (eventName === "pause" || eventName === "ended") {
        clearSeekTimer();
        updateState({ isPlaying: false, isSeeking: false });
      } else if (eventName === "seeking") {
        clearSeekTimer();
        updateState({ ...stateRef.current, isSeeking: true });
      } else if (eventName === "seeked") {
        clearSeekTimer();
        updateState({ ...stateRef.current, isSeeking: true });
        seekTimeoutRef.current = window.setTimeout(() => {
          updateState({ ...stateRef.current, isSeeking: false });
          seekTimeoutRef.current = null;
        }, 1200);
      } else if (eventName === "timeupdate" && !stateRef.current.isSeeking) {
        if (!stateRef.current.isPlaying) {
          updateState({ isPlaying: true, isSeeking: false });
        }
      }
    };

    window.addEventListener("message", handleMessage);
    return () => {
      window.removeEventListener("message", handleMessage);
      clearSeekTimer();
      updateState({ isPlaying: false, isSeeking: false });
    };
  }, [
    lesson?.id,
    lesson?.isEligible,
    lesson?.isUnlocked,
    playback?.embedUrl,
    onPlaybackStateChange,
  ]);
  if (!lesson) {
    return (
      <div className="flex aspect-video w-full items-center justify-center rounded-2xl border border-[#D6AD65]/25 bg-[#090807] p-6 text-center shadow-[0_16px_40px_rgba(0,0,0,0.55)]">
        <div className="max-w-md space-y-2">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#D6AD65]/30 bg-[#1B1713] text-lg text-[#D6AD65]">
            ✦
          </div>
          <p className="font-serif text-lg font-medium text-white">
            No lesson available to play yet
          </p>
          <p className="text-sm text-[#BDB4A7]">
            Lessons will appear here once course videos are ready.
          </p>
        </div>
      </div>
    );
  }

  if (!lesson.isEligible) {
    return (
      <div className="flex aspect-video w-full items-center justify-center rounded-2xl border border-[#D6AD65]/25 bg-[#090807] p-6 text-center shadow-[0_16px_40px_rgba(0,0,0,0.55)]">
        <div className="max-w-md space-y-2.5">
          <span className="inline-block rounded-full border border-[#D6AD65]/35 bg-[#211A12] px-3 py-1 text-xs font-medium text-[#F1D69A]">
            Video Unavailable
          </span>
          <h3 className="font-serif text-xl font-medium text-white">
            {lesson.title}
          </h3>
          <p className="text-sm text-[#BDB4A7]">
            This lesson&apos;s video is currently{" "}
            {lesson.videoStatus === "PROCESSING"
              ? "processing"
              : "unavailable"}
            . Subsequent lessons remain locked until this lesson is ready and
            completed.
          </p>
        </div>
      </div>
    );
  }

  if (!lesson.isUnlocked) {
    return (
      <div className="flex aspect-video w-full items-center justify-center rounded-2xl border border-[#D6AD65]/25 bg-[#090807] p-6 text-center shadow-[0_16px_40px_rgba(0,0,0,0.55)]">
        <div className="max-w-md space-y-2.5">
          <span className="inline-block rounded-full border border-[#D6AD65]/25 bg-[#15120F] px-3 py-1 text-xs font-medium text-[#BDB4A7]">
            Lesson Locked
          </span>
          <h3 className="font-serif text-xl font-medium text-white">
            {lesson.title}
          </h3>
          <p className="text-sm text-[#BDB4A7]">
            Complete the preceding lessons in order to unlock this lesson.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex aspect-video w-full items-center justify-center rounded-2xl border border-[#D6AD65]/25 bg-[#090807] p-6 text-center shadow-[0_16px_40px_rgba(0,0,0,0.55)]">
        <div className="space-y-3">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#D6AD65] border-t-transparent" />
          <p className="text-sm text-[#BDB4A7]">Loading lesson player...</p>
        </div>
      </div>
    );
  }

  if (error || !playback?.embedUrl) {
    return (
      <div className="flex aspect-video w-full items-center justify-center rounded-2xl border border-rose-500/30 bg-[#090807] p-6 text-center shadow-[0_16px_40px_rgba(0,0,0,0.55)]">
        <div className="max-w-md space-y-3">
          <p className="text-sm text-rose-300">
            {error || "Unable to load lesson video right now."}
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="kbc-outline-btn !rounded-full"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-[#D6AD65]/30 bg-black shadow-[0_18px_48px_rgba(0,0,0,0.65)]">
      <div className="aspect-video w-full">
        <iframe
          ref={iframeRef}
          key={`${lesson.id}:${playback.embedUrl}`}
          src={playback.embedUrl}
          title={lesson.title}
          className="h-full w-full border-0"
          allow="accelerometer; gyroscope; encrypted-media; picture-in-picture"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
    </div>
  );
}
