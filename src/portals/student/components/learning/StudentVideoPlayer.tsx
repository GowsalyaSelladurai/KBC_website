"use client";

import { useEffect, useRef } from "react";
import type { LessonProgressionItem } from "@/shared/services/learning/progression";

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

    if (
      !lesson ||
      !playback?.embedUrl ||
      !lesson.isEligible ||
      lesson.videoStatus !== "READY" ||
      !lesson.isUnlocked
    ) {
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
      <div className="flex aspect-video w-full items-center justify-center rounded-[24px] border border-[#E8DDCE] bg-[#FFFCF8] p-6 text-center shadow-[0_14px_38px_rgba(75,55,30,.08)]">
        <div className="max-w-md space-y-2.5">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#B89970]/40 bg-[#FAF5ED] text-lg text-[#B89970]">
            ✦
          </div>
          <p className="font-serif text-xl font-semibold text-[#292522]">
            No lesson available to play yet
          </p>
          <p className="text-sm text-[#777067]">
            Lessons will appear here once course videos are ready.
          </p>
        </div>
      </div>
    );
  }

  if (!lesson.isEligible || lesson.videoStatus !== "READY") {
    const isProcessing = lesson.videoStatus === "PROCESSING";
    return (
      <div className="flex aspect-video w-full items-center justify-center rounded-[24px] border border-[#E8DDCE] bg-[#FFFCF8] p-6 text-center shadow-[0_14px_38px_rgba(75,55,30,.08)]">
        <div className="max-w-md space-y-2.5">
          <span className="inline-block rounded-full border border-[#B89970]/40 bg-[#F7E8C7] px-3 py-1 text-xs font-semibold text-[#94651F]">
            {isProcessing ? "Preparing Video" : "Video Unavailable"}
          </span>
          <h3 className="font-serif text-xl font-semibold text-[#292522]">
            {lesson.title}
          </h3>
          <p className="text-sm leading-relaxed text-[#777067]">
            {isProcessing
              ? "This lesson's video is currently being prepared for playback. Please check back in a moment."
              : "This lesson's video is currently unavailable. Subsequent lessons remain locked until this lesson is ready and completed."}
          </p>
        </div>
      </div>
    );
  }

  if (!lesson.isUnlocked) {
    return (
      <div className="flex aspect-video w-full items-center justify-center rounded-[24px] border border-[#E8DDCE] bg-[#FFFCF8] p-6 text-center shadow-[0_14px_38px_rgba(75,55,30,.08)]">
        <div className="max-w-md space-y-2.5">
          <span className="inline-block rounded-full border border-[#E8DDCE] bg-[#FAF5ED] px-3 py-1 text-xs font-medium text-[#777067]">
            Lesson Locked
          </span>
          <h3 className="font-serif text-xl font-semibold text-[#292522]">
            {lesson.title}
          </h3>
          <p className="text-sm leading-relaxed text-[#777067]">
            Complete the preceding lessons in order to unlock this lesson.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex aspect-video w-full items-center justify-center rounded-[24px] border border-[#E8DDCE] bg-[#FFFCF8] p-6 text-center shadow-[0_14px_38px_rgba(75,55,30,.08)]">
        <div className="space-y-3">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#B89970] border-t-transparent" />
          <p className="text-sm text-[#777067]">Loading lesson player...</p>
        </div>
      </div>
    );
  }

  if (error || !playback?.embedUrl) {
    return (
      <div className="flex aspect-video w-full items-center justify-center rounded-[24px] border border-rose-200 bg-[#FFFCF8] p-6 text-center shadow-[0_14px_38px_rgba(75,55,30,.08)]">
        <div className="max-w-md space-y-3">
          <p className="text-sm text-rose-700">
            {error || "Unable to load lesson video right now."}
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="rounded-full border border-[#E8DDCE] bg-white px-5 py-2 text-xs font-semibold text-[#292522] transition hover:border-[#B89970] hover:bg-[#FAF5ED]"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-[24px] border border-[#DCCBB7] bg-[#1C1814] shadow-[0_18px_46px_rgba(75,55,30,.14)]">
      <div className="aspect-video w-full">
        <iframe
          ref={iframeRef}
          key={`${lesson.id}:${playback.embedUrl}`}
          src={playback.embedUrl}
          title={lesson.title}
          className="h-full w-full border-0"
          allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
    </div>
  );
}
