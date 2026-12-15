"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  useCaptureGuard,
  useWindowObscured,
  type CaptureReason,
} from "@/portals/student/hooks/useCaptureGuard";
import type {
  CourseProgressionResult,
  LessonProgressionItem,
} from "@/shared/services/learning/progression";
import type { WatchVerificationState } from "@/shared/services/learning/watchVerification";
import { formatVideoDuration } from "@/shared/utils/videoDuration";
import CurriculumSidebar from "./CurriculumSidebar";
import EnrollmentExpiredModal from "./EnrollmentExpiredModal";
import StudentVideoPlayer, {
  type CaptureBlockView,
  type PlaybackPayload,
  type PlayerPlaybackState,
} from "./StudentVideoPlayer";

/** Client mirror of the server quiet period before a student may confirm. */
const CAPTURE_SIGNAL_QUIET_MS = 5000;
const WARNING_MESSAGE =
  "Stop screen recording to continue watching your lesson.";
const CAPTURE_REPORT_FAILED_MESSAGE =
  "The screen-capture incident could not be reported. Please contact support if this continues.";
const RESTRICTED_MESSAGE =
  "Repeated screen-recording attempts detected. Please contact the administrator.";

/** Reads a server moderation response (403 gate payload or capture-guard state). */
function readCaptureBlock(data: unknown): CaptureBlockView | null {
  const d = (data ?? {}) as { blockKind?: unknown; reason?: unknown };
  if (d.blockKind === "RESTRICTED" || d.reason === "CAPTURE_RESTRICTED") {
    return { kind: "RESTRICTED", message: RESTRICTED_MESSAGE };
  }
  if (d.blockKind === "WARNING" || d.reason === "CAPTURE_WARNING") {
    return { kind: "WARNING", message: WARNING_MESSAGE };
  }
  return null;
}

function getWatchStorageKey(courseId: string, lessonId: string): string {
  return `kbc_watch:${courseId}:${lessonId}`;
}

function readStoredWatchState(
  courseId: string,
  lessonId: string,
): WatchVerificationState | null {
  try {
    const raw = window.sessionStorage.getItem(
      getWatchStorageKey(courseId, lessonId),
    );
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<WatchVerificationState>;
    if (
      typeof parsed?.token === "string" &&
      parsed.token.length > 0 &&
      typeof parsed.watchedSeconds === "number" &&
      typeof parsed.requiredSeconds === "number" &&
      typeof parsed.canComplete === "boolean" &&
      typeof parsed.heartbeatIntervalSeconds === "number"
    ) {
      return parsed as WatchVerificationState;
    }
    return null;
  } catch {
    return null;
  }
}

function writeStoredWatchState(
  courseId: string,
  lessonId: string,
  state: WatchVerificationState,
): void {
  try {
    window.sessionStorage.setItem(
      getWatchStorageKey(courseId, lessonId),
      JSON.stringify(state),
    );
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
}

function clearStoredWatchState(courseId: string, lessonId: string): void {
  try {
    window.sessionStorage.removeItem(getWatchStorageKey(courseId, lessonId));
  } catch {
    // Ignore storage errors.
  }
}

export type LearningCourseMeta = {
  id: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  duration: string | null;
};

export type LearningCertificateInfo = {
  certificateNumber: string;
  studentName: string;
  courseTitle: string;
  issuedAt: string;
  status: string;
  revokeReason: string | null;
};

export default function CourseLearningWorkspace({
  course,
  initialCertificate = null,
  watermarkLabel = null,
}: {
  course: LearningCourseMeta;
  initialCertificate?: LearningCertificateInfo | null;
  watermarkLabel?: string | null;
}) {
  const router = useRouter();
  const [certificate, setCertificate] =
    useState<LearningCertificateInfo | null>(initialCertificate);

  useEffect(() => {
    setCertificate(initialCertificate);
  }, [initialCertificate]);
  const [progression, setProgression] =
    useState<CourseProgressionResult | null>(null);
  const [loadingProgression, setLoadingProgression] = useState(true);
  const [progressionError, setProgressionError] = useState<string | null>(null);

  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const [playback, setPlayback] = useState<PlaybackPayload | null>(null);
  const [loadingPlayback, setLoadingPlayback] = useState(false);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [enrollmentExpired, setEnrollmentExpired] = useState(false);

  const [watchState, setWatchState] = useState<WatchVerificationState | null>(
    null,
  );
  const [watchError, setWatchError] = useState<string | null>(null);
  const [playerState, setPlayerState] = useState<PlayerPlaybackState>({
    isPlaying: false,
    isSeeking: false,
  });

  const [completing, setCompleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  // Course-level capture block. Server is the source of truth; this only
  // mirrors it so the player can go black immediately.
  const [captureBlock, setCaptureBlock] = useState<CaptureBlockView | null>(
    null,
  );
  const [captureSignalActive, setCaptureSignalActive] = useState(false);
  const [captureResuming, setCaptureResuming] = useState(false);
  const [captureResumeError, setCaptureResumeError] = useState<string | null>(
    null,
  );
  const lastCaptureSignalRef = useRef(0);
  const playbackRequestIdRef = useRef(0);
  const heartbeatRequestIdRef = useRef(0);
  const watchTokenRef = useRef<string | null>(null);
  const watchSeqRef = useRef(0);
  const heartbeatInFlightRef = useRef(false);
  const queuedFlushLessonIdRef = useRef<string | null>(null);
  const selectedLessonIdRef = useRef<string | null>(null);
  const wasPlayingRef = useRef(false);

  useEffect(() => {
    selectedLessonIdRef.current = selectedLessonId;
  }, [selectedLessonId]);

  useEffect(() => {
    watchTokenRef.current = watchState?.token ?? null;
    if (typeof watchState?.seq === "number") {
      watchSeqRef.current = watchState.seq;
    }
  }, [watchState?.token, watchState?.seq]);

  const allLessons = useMemo(
    () => (progression ? progression.modules.flatMap((m) => m.lessons) : []),
    [progression],
  );

  const selectedLesson = useMemo<LessonProgressionItem | null>(() => {
    if (!selectedLessonId) return null;
    return allLessons.find((l) => l.id === selectedLessonId) ?? null;
  }, [allLessons, selectedLessonId]);

  const selectedIndex = useMemo(() => {
    if (!selectedLesson) return -1;
    return allLessons.findIndex((l) => l.id === selectedLesson.id);
  }, [allLessons, selectedLesson]);

  const previousLesson = useMemo<LessonProgressionItem | null>(() => {
    if (selectedIndex <= 0) return null;
    for (let i = selectedIndex - 1; i >= 0; i--) {
      if (allLessons[i].isEligible && allLessons[i].isUnlocked) {
        return allLessons[i];
      }
    }
    return null;
  }, [allLessons, selectedIndex]);

  const nextLesson = useMemo<LessonProgressionItem | null>(() => {
    if (selectedIndex < 0 || selectedIndex >= allLessons.length - 1) {
      return null;
    }
    const candidate = allLessons[selectedIndex + 1];
    return candidate ?? null;
  }, [allLessons, selectedIndex]);

  const canGoNext = Boolean(
    nextLesson && nextLesson.isEligible && nextLesson.isUnlocked,
  );

  const fetchProgression = useCallback(
    async (preserveSelection = true) => {
      setLoadingProgression(true);
      setProgressionError(null);

      try {
        const res = await fetch(
          `/api/learning/courses/${encodeURIComponent(course.id)}/progress`,
          { cache: "no-store" },
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setProgressionError(
            data?.error || "Unable to load course progression.",
          );
          setProgression(null);
          return null;
        }

        const nextProg = data as CourseProgressionResult;
        setProgression(nextProg);

        const flat = nextProg.modules.flatMap((m) => m.lessons);
        setSelectedLessonId((prev) => {
          if (preserveSelection && prev && flat.some((l) => l.id === prev)) {
            return prev;
          }
          if (nextProg.currentUnlockableLesson) {
            return nextProg.currentUnlockableLesson.id;
          }
          const firstPlayable = flat.find((l) => l.isEligible && l.isUnlocked);
          if (firstPlayable) return firstPlayable.id;
          return flat[0]?.id ?? null;
        });

        return nextProg;
      } catch {
        setProgressionError(
          "Network error while loading your course progress.",
        );
        return null;
      } finally {
        setLoadingProgression(false);
      }
    },
    [course.id],
  );

  useEffect(() => {
    fetchProgression(false);
  }, [fetchProgression]);

  const fetchPlayback = useCallback(
    async (lessonId: string, isEligible: boolean, isUnlocked: boolean) => {
      const requestId = ++playbackRequestIdRef.current;

      // Clear previous playback and watch state immediately when switching lessons.
      setPlayback(null);
      setPlaybackError(null);
      setWatchState(null);
      setWatchError(null);
      setPlayerState({ isPlaying: false, isSeeking: false });

      if (!isEligible || !isUnlocked) {
        setLoadingPlayback(false);
        return;
      }

      setLoadingPlayback(true);
      try {
        const stored = readStoredWatchState(course.id, lessonId);
        const sidParam = stored?.sessionId
          ? `?sid=${encodeURIComponent(stored.sessionId)}`
          : "";
        const res = await fetch(
          `/api/learning/courses/${encodeURIComponent(course.id)}/lessons/${encodeURIComponent(lessonId)}/playback${sidParam}`,
          { cache: "no-store" },
        );
        if (requestId !== playbackRequestIdRef.current) return;

        const data = await res.json().catch(() => ({}));
        if (requestId !== playbackRequestIdRef.current) return;

        if (!res.ok || !data?.playback?.embedUrl) {
          if (data?.reason === "ENROLLMENT_EXPIRED") {
            setPlayback(null);
            setEnrollmentExpired(true);
            return;
          }
          const blocked = readCaptureBlock(data);
          if (blocked) {
            setPlayback(null);
            setCaptureBlock(blocked);
            return;
          }
          if (res.status === 401 || res.status === 403) {
            setPlaybackError(
              data?.error ||
                "Your playback authorization has expired. Please click Try Again to refresh your session.",
            );
            return;
          }
          if (res.status === 404 || res.status === 409) {
            setPlaybackError(
              data?.error ||
                "This lesson video is currently unavailable for playback.",
            );
            return;
          }
          setPlaybackError(
            data?.error || "Unable to load playback for this lesson.",
          );
          return;
        }
        setCaptureBlock(null);
        setPlayback(data.playback as PlaybackPayload);

        const serverWatch = data.watchVerification as
          | WatchVerificationState
          | undefined;
        if (serverWatch?.token) {
          watchSeqRef.current = serverWatch.seq ?? 0;
          watchTokenRef.current = serverWatch.token;
          writeStoredWatchState(course.id, lessonId, serverWatch);
          setWatchState(serverWatch);
        }
      } catch {
        if (requestId !== playbackRequestIdRef.current) return;
        setPlaybackError(
          "Network error while loading lesson playback. Please check your internet connection and try again.",
        );
      } finally {
        if (requestId === playbackRequestIdRef.current) {
          setLoadingPlayback(false);
        }
      }
    },
    [course.id],
  );

  const selectedCanPlay = Boolean(
    selectedLesson?.isEligible && selectedLesson?.isUnlocked,
  );

  useEffect(() => {
    if (!selectedLessonId) {
      playbackRequestIdRef.current++;
      setPlayback(null);
      setPlaybackError(null);
      setWatchState(null);
      setWatchError(null);
      setPlayerState({ isPlaying: false, isSeeking: false });
      setLoadingPlayback(false);
      return;
    }
    fetchPlayback(
      selectedLessonId,
      Boolean(selectedLesson?.isEligible),
      Boolean(selectedLesson?.isUnlocked),
    );
    // Intentionally keyed on ID and playability so marking complete doesn't reload the iframe.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedLessonId, selectedCanPlay, fetchPlayback]);

  const sendWatchHeartbeat = useCallback(
    async (lessonId: string, options?: { queueIfBusy?: boolean }) => {
      const currentToken = watchTokenRef.current;
      if (!currentToken) return;
      if (heartbeatInFlightRef.current) {
        if (options?.queueIfBusy) {
          queuedFlushLessonIdRef.current = lessonId;
        }
        return;
      }

      const reqId = ++heartbeatRequestIdRef.current;
      heartbeatInFlightRef.current = true;
      let allowQueuedFlush = true;
      try {
        const res = await fetch(
          `/api/learning/courses/${encodeURIComponent(course.id)}/lessons/${encodeURIComponent(lessonId)}/watch-heartbeat`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              watchToken: currentToken,
              isPlaying: true,
              isSeeking: false,
            }),
          },
        );
        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
          const blocked = readCaptureBlock(data);
          if (blocked) {
            allowQueuedFlush = false;
            queuedFlushLessonIdRef.current = null;
            setPlayback(null);
            setPlayerState({ isPlaying: false, isSeeking: false });
            setCaptureBlock(blocked);
            return;
          }
          if (res.status === 409) {
            if (data?.code === "SESSION_SUPERSEDED") {
              allowQueuedFlush = false;
              queuedFlushLessonIdRef.current = null;
              clearStoredWatchState(course.id, lessonId);
              setPlayerState({ isPlaying: false, isSeeking: false });
              setWatchError(
                data?.error ||
                  "A newer playback session is active for this lesson. Please reload.",
              );
            }
            return;
          }
          if (res.status === 401 || res.status === 403) {
            allowQueuedFlush = false;
            queuedFlushLessonIdRef.current = null;
            if (
              data?.code === "WATCH_TOKEN_EXPIRED" ||
              data?.code === "WATCH_TOKEN_INVALID"
            ) {
              setWatchError(
                data?.error ||
                  "Watch session expired. Reloading lesson verification...",
              );
              fetchPlayback(lessonId, true, true);
            } else {
              setPlayerState({ isPlaying: false, isSeeking: false });
              setWatchError(data?.error || "Unable to verify watch progress.");
            }
            return;
          }
          setWatchError(data?.error || "Unable to verify watch progress.");
          return;
        }

        if (data?.token) {
          if (
            reqId < heartbeatRequestIdRef.current ||
            (typeof data.seq === "number" && data.seq <= watchSeqRef.current)
          ) {
            return;
          }

          const nextWatch: WatchVerificationState = {
            token: data.token,
            watchedSeconds: data.watchedSeconds,
            requiredSeconds: data.requiredSeconds,
            canComplete: Boolean(data.canComplete),
            heartbeatIntervalSeconds: data.heartbeatIntervalSeconds || 10,
            sessionId: data.sessionId,
            seq: data.seq,
          };
          watchSeqRef.current =
            typeof data.seq === "number" ? data.seq : watchSeqRef.current + 1;
          watchTokenRef.current = data.token;
          setWatchError(null);
          writeStoredWatchState(course.id, lessonId, nextWatch);
          setWatchState(nextWatch);
        }
      } catch {
        setWatchError("Network error while verifying watch progress.");
      } finally {
        heartbeatInFlightRef.current = false;
        const queuedLessonId = queuedFlushLessonIdRef.current;
        queuedFlushLessonIdRef.current = null;
        if (
          allowQueuedFlush &&
          queuedLessonId &&
          queuedLessonId === selectedLessonIdRef.current &&
          watchTokenRef.current
        ) {
          void sendWatchHeartbeat(queuedLessonId);
        }
      }
    },
    [course.id, fetchPlayback],
  );

  const selectedLessonCompleted = Boolean(selectedLesson?.isCompleted);
  const hasWatchToken = Boolean(watchState?.token);
  const heartbeatIntervalSeconds = watchState?.heartbeatIntervalSeconds || 10;

  useEffect(() => {
    if (
      !selectedLessonId ||
      selectedLessonCompleted ||
      !selectedCanPlay ||
      Boolean(captureBlock) ||
      !hasWatchToken
    ) {
      wasPlayingRef.current = false;
      queuedFlushLessonIdRef.current = null;
      return;
    }

    if (playerState.isSeeking) {
      wasPlayingRef.current = false;
      queuedFlushLessonIdRef.current = null;
      return;
    }

    if (!playerState.isPlaying) {
      if (wasPlayingRef.current) {
        wasPlayingRef.current = false;
        void sendWatchHeartbeat(selectedLessonId, { queueIfBusy: true });
      }
      return;
    }

    wasPlayingRef.current = true;
    const intervalMs = Math.min(
      5000,
      Math.max(3000, heartbeatIntervalSeconds * 1000),
    );

    const timer = window.setInterval(() => {
      void sendWatchHeartbeat(selectedLessonId);
    }, intervalMs);

    return () => {
      window.clearInterval(timer);
      if (wasPlayingRef.current) {
        wasPlayingRef.current = false;
        void sendWatchHeartbeat(selectedLessonId, { queueIfBusy: true });
      }
    };
  }, [
    selectedLessonId,
    selectedLessonCompleted,
    selectedCanPlay,
    captureBlock,
    hasWatchToken,
    heartbeatIntervalSeconds,
    playerState.isPlaying,
    playerState.isSeeking,
    sendWatchHeartbeat,
  ]);

  const captureUrl = useCallback(
    (lessonId: string) =>
      `/api/learning/courses/${encodeURIComponent(course.id)}/lessons/${encodeURIComponent(lessonId)}/capture-guard`,
    [course.id],
  );

  const handleCaptureAttempt = useCallback(
    async (reason: CaptureReason) => {
      if (!selectedLesson || !selectedCanPlay || enrollmentExpired) return;

      // Fail closed IMMEDIATELY, before the network round trip: pause, unmount
      // the Bunny iframe (playback = null) and show the black screen.
      lastCaptureSignalRef.current = Date.now();
      setCaptureSignalActive(true);
      setCaptureResumeError(null);
      setPlayerState({ isPlaying: false, isSeeking: false });
      setPlayback(null);
      setCaptureBlock((prev) =>
        prev?.kind === "RESTRICTED"
          ? prev
          : { kind: "WARNING", message: WARNING_MESSAGE },
      );

      try {
        const res = await fetch(captureUrl(selectedLesson.id), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason }),
        });
        const data = await res.json().catch(() => ({}));
        const blocked = readCaptureBlock(data);
        if (!res.ok) {
          console.error(
            `Capture incident report failed: HTTP ${res.status} ${res.statusText}`,
          );
        }
        if (blocked?.kind === "RESTRICTED") {
          setCaptureBlock(blocked);
        } else if (!res.ok) {
          // Not recorded as a successful report: tell the student, keep the
          // local black warning (fail closed).
          setCaptureResumeError(CAPTURE_REPORT_FAILED_MESSAGE);
        }
      } catch (error) {
        console.error(
          "Capture incident report request failed:",
          error instanceof Error ? error.message : "unknown error",
        );
        // Keep the local black warning (fail closed) and surface the failure.
        setCaptureResumeError(CAPTURE_REPORT_FAILED_MESSAGE);
      }
    },
    [captureUrl, selectedLesson, selectedCanPlay, enrollmentExpired],
  );

  // Keep the guard armed during the warning so a continuing capture signal is
  // seen. Only a server-confirmed restriction turns it off.
  const captureGuardEnabled = Boolean(
    selectedLesson &&
    selectedCanPlay &&
    !enrollmentExpired &&
    captureBlock?.kind !== "RESTRICTED",
  );

  useCaptureGuard(captureGuardEnabled, handleCaptureAttempt);

  const captureWarningActive = captureBlock?.kind === "WARNING";
  const windowObscured = useWindowObscured(captureWarningActive);

  // "Capture signal active" = a hook signal in the last few seconds, or the
  // page is hidden / not focused (snipping and recording tools steal focus).
  useEffect(() => {
    if (!captureWarningActive) {
      setCaptureSignalActive(false);
      return;
    }
    const tick = () =>
      setCaptureSignalActive(
        windowObscured ||
          Date.now() - lastCaptureSignalRef.current < CAPTURE_SIGNAL_QUIET_MS,
      );
    tick();
    const timer = window.setInterval(tick, 500);
    return () => window.clearInterval(timer);
  }, [captureWarningActive, windowObscured]);

  const handleConfirmCaptureStopped = useCallback(async () => {
    if (!selectedLesson || captureResuming || captureSignalActive) return;
    setCaptureResuming(true);
    setCaptureResumeError(null);
    try {
      const res = await fetch(captureUrl(selectedLesson.id), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "acknowledge" }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setCaptureBlock(null);
        fetchPlayback(
          selectedLesson.id,
          selectedLesson.isEligible,
          selectedLesson.isUnlocked,
        );
        return;
      }
      const blocked = readCaptureBlock(data);
      if (blocked?.kind === "RESTRICTED" || data?.reason === "RESTRICTED") {
        setCaptureBlock({ kind: "RESTRICTED", message: RESTRICTED_MESSAGE });
        return;
      }
      if (typeof data?.retryAfterMs === "number") {
        lastCaptureSignalRef.current =
          Date.now() - (CAPTURE_SIGNAL_QUIET_MS - data.retryAfterMs);
      }
      setCaptureResumeError(
        data?.error || "Unable to resume yet. Please try again in a moment.",
      );
    } catch {
      setCaptureResumeError("Network error. Please try again.");
    } finally {
      setCaptureResuming(false);
    }
  }, [
    captureUrl,
    captureResuming,
    captureSignalActive,
    fetchPlayback,
    selectedLesson,
  ]);

  // Re-sync with the server: picks up an admin Resume (restricted -> clear)
  // and an admin Restrict (playing -> black) without a page refresh.
  const selectedLessonEligible = Boolean(selectedLesson?.isEligible);
  const selectedLessonUnlocked = Boolean(selectedLesson?.isUnlocked);
  const captureBlockKind = captureBlock?.kind ?? null;

  useEffect(() => {
    if (!selectedLessonId || !selectedCanPlay || enrollmentExpired) return;
    if (captureBlockKind === "WARNING") return;

    const restricted = captureBlockKind === "RESTRICTED";
    const timer = window.setInterval(
      async () => {
        try {
          const res = await fetch(captureUrl(selectedLessonId), {
            cache: "no-store",
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) return;
          const blocked = readCaptureBlock(data);
          if (blocked) {
            if (blocked.kind !== captureBlockKind) {
              setPlayback(null);
              setPlayerState({ isPlaying: false, isSeeking: false });
              setCaptureBlock(blocked);
            }
          } else if (restricted) {
            setCaptureBlock(null);
            fetchPlayback(
              selectedLessonId,
              selectedLessonEligible,
              selectedLessonUnlocked,
            );
          }
        } catch {
          // Ignore transient polling errors.
        }
      },
      restricted ? 5000 : 15000,
    );

    return () => window.clearInterval(timer);
  }, [
    captureUrl,
    captureBlockKind,
    enrollmentExpired,
    fetchPlayback,
    selectedCanPlay,
    selectedLessonEligible,
    selectedLessonId,
    selectedLessonUnlocked,
  ]);

  const handleSelectLesson = (lesson: LessonProgressionItem) => {
    if (!lesson.isEligible || !lesson.isUnlocked) return;
    setActionError(null);
    setActionNotice(null);
    setSelectedLessonId(lesson.id);
  };

  const handleMarkComplete = async () => {
    if (!selectedLesson || completing) return;
    if (!selectedLesson.isEligible || !selectedLesson.isUnlocked) return;
    if (selectedLesson.isCompleted) return;
    if (!watchState?.token || !watchState.canComplete) {
      setActionError(
        "Please watch the required lesson duration before marking it complete.",
      );
      return;
    }

    setCompleting(true);
    setActionError(null);
    setActionNotice(null);

    try {
      const res = await fetch(
        `/api/learning/courses/${encodeURIComponent(course.id)}/lessons/${encodeURIComponent(selectedLesson.id)}/complete`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ watchToken: watchState.token }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const blocked = readCaptureBlock(data);
        if (blocked) {
          setPlayback(null);
          setPlayerState({ isPlaying: false, isSeeking: false });
          setCaptureBlock(blocked);
          return;
        }
        setActionError(data?.error || "Could not mark lesson as complete.");
        return;
      }

      clearStoredWatchState(course.id, selectedLesson.id);
      const refreshed = await fetchProgression(true);
      if (data?.certificate?.certificateNumber) {
        router.refresh();
      }
      if (refreshed?.summary.completionPercentage === 100) {
        setActionNotice(
          "Congratulations! You have completed all available lessons in this course.",
        );
      } else if (data?.nextUnlockableLesson) {
        setActionNotice(
          `Lesson marked complete. Next up: ${data.nextUnlockableLesson.title}`,
        );
      } else {
        setActionNotice("Lesson marked complete.");
      }
    } catch {
      setActionError("Network error while saving lesson completion.");
    } finally {
      setCompleting(false);
    }
  };

  const summary = progression?.summary;
  const isCourseCompleted =
    Boolean(summary) &&
    summary!.totalEligibleLessons > 0 &&
    summary!.completedLessons === summary!.totalEligibleLessons &&
    summary!.totalEligibleLessons === summary!.totalLessons;

  const completionPct = summary?.completionPercentage ?? 0;
  const completedCount = summary?.completedLessons ?? 0;
  const totalEligible = summary?.totalEligibleLessons ?? 0;
  const remainingCount = Math.max(0, totalEligible - completedCount);

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
      {/* Compact Luxury Learning Header */}
      <header className="mb-6 rounded-[22px] border border-[#E8DDCE] bg-[#FFFCF8] px-4 py-3.5 shadow-[0_8px_28px_rgba(75,55,30,.05)] sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <Link
              href={`/courses/${course.id}`}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#E5D6BC] bg-[#FAF5ED] px-3.5 py-2 text-xs font-semibold text-[#292522] transition hover:border-[#B89970] hover:bg-[#F4E7CE]"
            >
              <span aria-hidden="true">←</span>
              <span>Back to Course</span>
            </Link>

            <div className="hidden h-7 w-px bg-[#E8DDCE] sm:block" />

            <div className="flex min-w-0 items-center gap-2.5">
              <div className="relative hidden h-9 w-9 shrink-0 overflow-hidden rounded-xl border border-[#C9A45C]/50 bg-[#FAF5ED] sm:block">
                <Image
                  src="/logo.jpeg"
                  alt="Kavyas Beauty Centre"
                  fill
                  sizes="36px"
                  className="object-cover"
                />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#B89970]">
                  Kavyas Beauty Centre · Student Learning
                </p>
                <h2 className="truncate font-serif text-base font-semibold text-[#292522] sm:text-lg">
                  {course.title}
                </h2>
              </div>
            </div>
          </div>

          {summary && (
            <div className="flex items-center gap-3">
              <div className="hidden text-right sm:block">
                <p className="text-[11px] font-semibold text-[#292522]">
                  {completedCount} / {totalEligible} Lessons
                </p>
                <p className="text-[10px] text-[#777067]">
                  {remainingCount} remaining
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B89970]/40 bg-[#F7E8C7] px-3.5 py-1.5 text-xs font-semibold text-[#94651F]">
                <span>{completionPct}%</span>
                <span className="hidden sm:inline">Complete</span>
              </span>
            </div>
          )}
        </div>
      </header>

      {loadingProgression && !progression ? (
        <div className="rounded-[24px] border border-[#E8DDCE] bg-[#FFFCF8] py-20 text-center shadow-[0_12px_35px_rgba(75,55,30,.05)]">
          <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-[#B89970] border-t-transparent" />
          <p className="text-sm text-[#777067]">
            Loading your course curriculum...
          </p>
        </div>
      ) : progressionError ? (
        <div className="space-y-3 rounded-[24px] border border-[#E8DDCE] bg-[#FFFCF8] py-12 text-center shadow-[0_12px_35px_rgba(75,55,30,.05)]">
          <p className="text-sm text-rose-700">{progressionError}</p>
          <button
            type="button"
            onClick={() => fetchProgression(false)}
            className="rounded-full border border-[#E8DDCE] bg-white px-5 py-2 text-xs font-semibold text-[#292522] transition hover:border-[#B89970] hover:bg-[#FAF5ED]"
          >
            Retry
          </button>
        </div>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2.25fr)_minmax(320px,1fr)] lg:gap-7">
          {/* Left Column (~70%): Video Player + Lesson Info + Navigation */}
          <div className="min-w-0 space-y-5">
            {isCourseCompleted && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#B89970]/45 bg-[#FAF2E2] px-5 py-3.5 text-sm text-[#292522]">
                <span>
                  <strong className="font-semibold text-[#94651F]">
                    Course Completed
                  </strong>{" "}
                  — All {completedCount} eligible lessons finished.
                </span>
                {certificate && certificate.status === "ACTIVE" && (
                  <Link
                    href={`/student/certificates/${encodeURIComponent(course.id)}`}
                    className="rounded-full bg-[#292522] px-4 py-1.5 text-xs font-semibold text-[#F5F0E8] transition hover:bg-[#B89970] hover:text-[#292522]"
                  >
                    View Certificate →
                  </Link>
                )}
              </div>
            )}

            <StudentVideoPlayer
              lesson={selectedLesson}
              playback={playback}
              loading={loadingPlayback}
              error={playbackError}
              watermarkLabel={watermarkLabel}
              captureBlock={captureBlock}
              captureSignalActive={captureSignalActive}
              captureResuming={captureResuming}
              captureResumeError={captureResumeError}
              onConfirmCaptureStopped={handleConfirmCaptureStopped}
              onPlaybackStateChange={setPlayerState}
              onRetry={() => {
                if (selectedLesson) {
                  fetchPlayback(
                    selectedLesson.id,
                    selectedLesson.isEligible,
                    selectedLesson.isUnlocked,
                  );
                }
              }}
            />

            {selectedLesson && (
              <div className="space-y-5 rounded-[24px] border border-[#E8DDCE] bg-[#FFFCF8] p-5 shadow-[0_12px_35px_rgba(75,55,30,.05)] sm:p-7">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#B89970]">
                      <span>{selectedLesson.moduleTitle}</span>
                      {selectedLesson.durationSeconds ? (
                        <>
                          <span className="text-[#DCCBB7]">•</span>
                          <span className="text-[#777067]">
                            {formatVideoDuration(
                              selectedLesson.durationSeconds,
                              "--",
                            )}
                          </span>
                        </>
                      ) : null}
                    </div>
                    <h1 className="font-serif text-2xl font-semibold leading-snug text-[#292522] sm:text-3xl">
                      {selectedIndex >= 0
                        ? `Lesson ${selectedIndex + 1} – ${selectedLesson.title}`
                        : selectedLesson.title}
                    </h1>
                  </div>

                  <span
                    className={`shrink-0 rounded-full border px-3.5 py-1 text-xs font-semibold ${
                      selectedLesson.isCompleted
                        ? "border-[#B89970]/45 bg-[#F4E7CE] text-[#94651F]"
                        : "border-[#E8DDCE] bg-[#FAF5ED] text-[#777067]"
                    }`}
                  >
                    {selectedLesson.isCompleted ? "✓ Completed" : "In Progress"}
                  </span>
                </div>

                {selectedLesson.description && (
                  <p className="whitespace-pre-line text-sm leading-relaxed text-[#777067]">
                    {selectedLesson.description}
                  </p>
                )}

                {watchError && (
                  <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
                    {watchError}
                  </p>
                )}

                {!selectedLesson.isCompleted &&
                  selectedCanPlay &&
                  watchState && (
                    <div className="rounded-2xl border border-[#E8DDCE] bg-[#FAF5ED]/80 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-[#777067]">
                          {watchState.canComplete
                            ? "Watch requirement met — ready to mark as completed."
                            : `Watch progress: ${watchState.watchedSeconds}s / ${watchState.requiredSeconds}s required`}
                        </span>
                        <span className="font-semibold text-[#94651F]">
                          {Math.min(
                            100,
                            Math.round(
                              (watchState.watchedSeconds /
                                Math.max(1, watchState.requiredSeconds)) *
                                100,
                            ),
                          )}
                          %
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#EAE0D0]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#B89970] to-[#A77B32] transition-all duration-300"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.round(
                                (watchState.watchedSeconds /
                                  Math.max(1, watchState.requiredSeconds)) *
                                  100,
                              ),
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                  )}

                {actionError && (
                  <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
                    {actionError}
                  </p>
                )}
                {actionNotice && (
                  <p className="rounded-xl border border-[#B89970]/40 bg-[#FAF2E2] px-4 py-2.5 text-xs font-medium text-[#715528]">
                    {actionNotice}
                  </p>
                )}

                {/* Lesson Navigation Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EFE5D5] pt-5">
                  <button
                    type="button"
                    disabled={!previousLesson}
                    onClick={() => {
                      if (previousLesson) handleSelectLesson(previousLesson);
                    }}
                    className="rounded-full border border-[#E5D6BC] bg-white px-5 py-2.5 text-xs font-semibold text-[#292522] transition hover:border-[#B89970] hover:bg-[#FAF5ED] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    ← Previous Lesson
                  </button>

                  {selectedLesson.isCompleted ? (
                    <span className="inline-flex items-center gap-2 rounded-full border border-[#B89970]/45 bg-[#F4E7CE] px-5 py-2.5 text-xs font-semibold text-[#94651F]">
                      <span>✓</span>
                      <span>Lesson Completed</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={
                        completing ||
                        Boolean(captureBlock) ||
                        !selectedLesson.isEligible ||
                        !selectedLesson.isUnlocked ||
                        !watchState?.canComplete
                      }
                      onClick={handleMarkComplete}
                      className="inline-flex items-center gap-2 rounded-full bg-[#292522] px-6 py-2.5 text-xs font-semibold text-[#F5F0E8] shadow-sm transition hover:bg-[#B89970] hover:text-[#292522] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <span>
                        {completing ? "Saving..." : "Mark as Completed"}
                      </span>
                      {!completing && <span>✓</span>}
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={!canGoNext}
                    onClick={() => {
                      if (nextLesson && canGoNext) {
                        handleSelectLesson(nextLesson);
                      }
                    }}
                    className="rounded-full border border-[#E5D6BC] bg-white px-5 py-2.5 text-xs font-semibold text-[#292522] transition hover:border-[#B89970] hover:bg-[#FAF5ED] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Next Lesson →
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right Column (~30%): Course Content Sidebar + Certificate */}
          <CurriculumSidebar
            courseId={course.id}
            modules={progression?.modules ?? []}
            summary={summary}
            selectedLessonId={selectedLessonId}
            onSelectLesson={handleSelectLesson}
            isCourseCompleted={isCourseCompleted}
            certificate={certificate}
          />
        </div>
      )}

      {enrollmentExpired && <EnrollmentExpiredModal courseId={course.id} />}
    </div>
  );
}
