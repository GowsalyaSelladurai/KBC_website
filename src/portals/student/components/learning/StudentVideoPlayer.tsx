"use client";

import { useEffect, useRef, useState } from "react";
import { Maximize2, Minimize2, ShieldAlert, ShieldCheck } from "lucide-react";
import type { LessonProgressionItem } from "@/shared/services/learning/progression";
import VideoWatermarkOverlay from "./VideoWatermarkOverlay";

export type PlaybackPayload = {
  embedUrl: string;
  tokenProtected: boolean;
  expiresAt: string | null;
  securityNote?: string;
};

export type CaptureBlockView = {
  kind: "WARNING" | "RESTRICTED";
  message: string;
};

export type PlayerPlaybackState = {
  isPlaying: boolean;
  isSeeking: boolean;
};

const ALLOWED_BUNNY_EMBED_ORIGINS = new Set([
  "https://player.mediadelivery.net",
  "https://iframe.mediadelivery.net",
]);

function resolveAllowedEmbedOrigin(embedUrl: string | undefined): string | null {
  if (!embedUrl) return null;
  try {
    const origin = new URL(embedUrl).origin;
    return ALLOWED_BUNNY_EMBED_ORIGINS.has(origin) ? origin : null;
  } catch {
    return null;
  }
}

function mapPlayerErrorMessage(rawMessage: string): string {
  const lower = rawMessage.toLowerCase();
  if (
    lower.includes("drm") ||
    lower.includes("eme") ||
    lower.includes("license") ||
    lower.includes("keysystem") ||
    lower.includes("encrypted")
  ) {
    return "Protected video playback failed to initialize. Please use an updated Chrome, Safari, Edge, or Firefox browser with protected content enabled, and disable private/incognito restrictions if applicable.";
  }
  if (lower.includes("token") || lower.includes("expire") || lower.includes("403")) {
    return "Your playback authorization expired. Click Try Again to refresh your secure video session.";
  }
  if (lower.includes("network") || lower.includes("fetch") || lower.includes("timeout")) {
    return "Network interruption while streaming this lesson. Check your connection and click Try Again.";
  }
  return "Unable to play this protected video right now. Click Try Again to reload the lesson.";
}

export default function StudentVideoPlayer({
  lesson,
  playback,
  loading,
  error,
  watermarkLabel = null,
  captureBlock = null,
  captureSignalActive = false,
  captureResuming = false,
  captureResumeError = null,
  onConfirmCaptureStopped,
  onRetry,
  onPlaybackStateChange,
}: {
  lesson: LessonProgressionItem | null;
  playback: PlaybackPayload | null;
  loading: boolean;
  error: string | null;
  watermarkLabel?: string | null;
  captureBlock?: CaptureBlockView | null;
  /** True while a capture signal is still active or the page is hidden/unfocused. */
  captureSignalActive?: boolean;
  captureResuming?: boolean;
  captureResumeError?: string | null;
  onConfirmCaptureStopped?: () => void;
  onRetry: () => void;
  onPlaybackStateChange?: (state: PlayerPlaybackState) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const stateRef = useRef<PlayerPlaybackState>({
    isPlaying: false,
    isSeeking: false,
  });
  const seekTimeoutRef = useRef<number | null>(null);
  const hasPlayerEventRef = useRef(false);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [supportsWrapperFullscreen, setSupportsWrapperFullscreen] =
    useState(false);
  const [drmUnsupportedBrowser, setDrmUnsupportedBrowser] = useState(false);
  const [playerError, setPlayerError] = useState<string | null>(null);
  const hasLesson = Boolean(lesson);
  const lessonId = lesson?.id;
  const lessonEligible = lesson?.isEligible;
  const lessonUnlocked = lesson?.isUnlocked;
  const lessonVideoStatus = lesson?.videoStatus;

  useEffect(() => {
    setPlayerError(null);
  }, [lesson?.id, playback?.embedUrl]);

  useEffect(() => {
    if (typeof navigator !== "undefined") {
      setDrmUnsupportedBrowser(
        typeof navigator.requestMediaKeySystemAccess !== "function",
      );
    }

    const el = containerRef.current as
      | (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> })
      | null;
    const doc = document as Document & {
      webkitFullscreenEnabled?: boolean;
      webkitFullscreenElement?: Element | null;
    };

    const enabled = Boolean(
      document.fullscreenEnabled || doc.webkitFullscreenEnabled,
    );
    const canRequest = Boolean(
      el &&
        (typeof el.requestFullscreen === "function" ||
          typeof el.webkitRequestFullscreen === "function"),
    );
    setSupportsWrapperFullscreen(enabled && canRequest);

    const handleFullscreenChange = () => {
      const current =
        document.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
      setIsFullscreen(Boolean(current && containerRef.current && current === containerRef.current));
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener(
        "webkitfullscreenchange",
        handleFullscreenChange,
      );
    };
  }, [playback?.embedUrl]);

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
      !hasLesson ||
      !playback?.embedUrl ||
      !lessonEligible ||
      lessonVideoStatus !== "READY" ||
      !lessonUnlocked
    ) {
      return;
    }

    const expectedOrigin = resolveAllowedEmbedOrigin(playback.embedUrl);
    if (!expectedOrigin) {
      return;
    }

    hasPlayerEventRef.current = false;

    const subscribeToPlayerEvents = () => {
      const targetWindow = iframeRef.current?.contentWindow;
      if (!targetWindow) return;
      for (const eventName of [
        "play",
        "playing",
        "pause",
        "ended",
        "seeking",
        "seeked",
        "timeupdate",
        "error",
      ]) {
        targetWindow.postMessage(
          JSON.stringify({
            context: "player.js",
            version: "0.0.11",
            method: "addEventListener",
            value: eventName,
          }),
          expectedOrigin,
        );
      }
    };

    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== expectedOrigin) return;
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
      hasPlayerEventRef.current = true;

      if (eventName === "ready") {
        subscribeToPlayerEvents();
      } else if (eventName === "play" || eventName === "playing") {
        const wasPlaying = stateRef.current.isPlaying;
        clearSeekTimer();
        setPlayerError(null);
        updateState({ isPlaying: true, isSeeking: false });
        if (!wasPlaying && document.activeElement === iframeRef.current) {
          containerRef.current?.focus({ preventScroll: true });
        }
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
      } else if (eventName === "error") {
        clearSeekTimer();
        updateState({ isPlaying: false, isSeeking: false });
        const rawErr =
          typeof data.message === "string"
            ? data.message
            : typeof data.value === "string"
              ? data.value
              : "";
        setPlayerError(mapPlayerErrorMessage(rawErr));
      }
    };

    window.addEventListener("message", handleMessage);
    subscribeToPlayerEvents();
    let retryCount = 0;
    const handshakeTimer = window.setInterval(() => {
      if (hasPlayerEventRef.current || retryCount >= 6) {
        window.clearInterval(handshakeTimer);
        return;
      }
      retryCount++;
      subscribeToPlayerEvents();
    }, 1000);

    return () => {
      window.clearInterval(handshakeTimer);
      window.removeEventListener("message", handleMessage);
      clearSeekTimer();
      updateState({ isPlaying: false, isSeeking: false });
    };
  }, [
    hasLesson,
    lessonId,
    lessonEligible,
    lessonUnlocked,
    lessonVideoStatus,
    playback?.embedUrl,
    onPlaybackStateChange,
  ]);

  const toggleWrapperFullscreen = async () => {
    const el = containerRef.current as
      | (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> })
      | null;
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void>;
    };

    if (!el) return;

    try {
      const active = document.fullscreenElement ?? doc.webkitFullscreenElement;
      if (active) {
        if (typeof document.exitFullscreen === "function") {
          await document.exitFullscreen();
        } else if (typeof doc.webkitExitFullscreen === "function") {
          await doc.webkitExitFullscreen();
        }
      } else if (typeof el.requestFullscreen === "function") {
        await el.requestFullscreen();
      } else if (typeof el.webkitRequestFullscreen === "function") {
        await el.webkitRequestFullscreen();
      }
    } catch {
      // Ignore user-cancelled fullscreen requests
    }
  };

  // Capture block: the iframe is never rendered on this path, so Bunny playback
  // is unmounted and cannot keep playing underneath the warning.
  if (captureBlock) {
    const isRestricted = captureBlock.kind === "RESTRICTED";
    return (
      <div
        role="alert"
        aria-live="assertive"
        data-testid="capture-block-screen"
        className="flex aspect-video min-h-[280px] w-full items-center justify-center rounded-[24px] bg-black p-6 text-center"
      >
        <div className="max-w-xl space-y-4">
          <ShieldAlert className="mx-auto h-14 w-14 text-red-500" />
          {isRestricted ? (
            <>
              <h3 className="text-3xl font-extrabold uppercase tracking-wide text-red-500 sm:text-4xl">
                Access Restricted
              </h3>
              <p className="text-lg font-semibold text-white">
                Repeated screen-recording attempts detected.
              </p>
              <p className="text-base text-white/80">
                Please contact the administrator.
              </p>
            </>
          ) : (
            <>
              <h3 className="text-3xl font-extrabold uppercase tracking-wide text-red-500 sm:text-4xl">
                Screen Recording Detected
              </h3>
              <p className="text-lg font-semibold text-white">
                Stop screen recording to continue watching your lesson.
              </p>
              <button
                type="button"
                onClick={onConfirmCaptureStopped}
                disabled={captureSignalActive || captureResuming}
                className="mt-2 inline-flex items-center justify-center rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-black transition hover:bg-white/90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {captureResuming
                  ? "Checking..."
                  : "I have stopped recording - resume lesson"}
              </button>
              {captureSignalActive && (
                <p className="text-xs text-white/60">
                  Waiting for the recording signal to stop and this window to be
                  visible and focused...
                </p>
              )}
              {captureResumeError && (
                <p className="text-xs text-red-300">{captureResumeError}</p>
              )}
            </>
          )}
        </div>
      </div>
    );
  }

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

  const displayedError = error || playerError;

  if (displayedError || !playback?.embedUrl) {
    return (
      <div className="flex aspect-video w-full items-center justify-center rounded-[24px] border border-rose-200 bg-[#FFFCF8] p-6 text-center shadow-[0_14px_38px_rgba(75,55,30,.08)]">
        <div className="max-w-md space-y-3">
          <p className="text-sm text-rose-700">
            {displayedError || "Unable to load lesson video right now."}
          </p>
          <button
            type="button"
            onClick={() => {
              setPlayerError(null);
              onRetry();
            }}
            className="rounded-full border border-[#E8DDCE] bg-white px-5 py-2 text-xs font-semibold text-[#292522] transition hover:border-[#B89970] hover:bg-[#FAF5ED]"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div
        ref={containerRef}
        tabIndex={-1}
        onContextMenu={(e) => e.preventDefault()}
        className={`relative flex flex-col overflow-hidden border border-[#DCCBB7] bg-[#1C1814] shadow-[0_18px_46px_rgba(75,55,30,.14)] focus:outline-none ${
          isFullscreen ? "h-screen w-screen rounded-none border-0" : "rounded-[24px]"
        }`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#14120F] px-4 py-2 text-[11px] text-[#E6DAC8]">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <ShieldCheck className="h-3.5 w-3.5 text-[#C9A45C]" />
            Protected Academy Stream
          </span>

          {supportsWrapperFullscreen && (
            <button
              type="button"
              onClick={toggleWrapperFullscreen}
              aria-label={
                isFullscreen ? "Exit protected fullscreen" : "Enter protected fullscreen"
              }
              className="inline-flex items-center gap-1.5 rounded-full border border-[#C9A45C]/40 bg-white/5 px-3 py-1 text-[11px] font-medium text-[#FAF5ED] transition hover:border-[#C9A45C] hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A45C]"
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="h-3.5 w-3.5 text-[#C9A45C]" />
                  Exit Fullscreen
                </>
              ) : (
                <>
                  <Maximize2 className="h-3.5 w-3.5 text-[#C9A45C]" />
                  Fullscreen
                </>
              )}
            </button>
          )}
        </div>

        <div
          className={`relative w-full ${isFullscreen ? "min-h-0 flex-1" : "aspect-video"}`}
        >
          <iframe
            ref={iframeRef}
            key={`${lesson.id}:${playback.embedUrl}`}
            src={playback.embedUrl}
            title={lesson.title}
            onLoad={() => {
              const expectedOrigin = resolveAllowedEmbedOrigin(playback.embedUrl);
              const targetWindow = iframeRef.current?.contentWindow;
              if (!expectedOrigin || !targetWindow) return;
              for (const eventName of [
                "play",
                "playing",
                "pause",
                "ended",
                "seeking",
                "seeked",
                "timeupdate",
                "error",
              ]) {
                targetWindow.postMessage(
                  JSON.stringify({
                    context: "player.js",
                    version: "0.0.11",
                    method: "addEventListener",
                    value: eventName,
                  }),
                  expectedOrigin,
                );
              }
            }}
            className="h-full w-full border-0"
            allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />

          <VideoWatermarkOverlay watermarkText={watermarkLabel} active />

        </div>
      </div>

      {drmUnsupportedBrowser && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-900">
          Your browser may not support protected (DRM) video playback. For the
          best experience, use an updated version of Chrome, Safari, Edge, or
          Firefox.
        </p>
      )}
    </div>
  );
}