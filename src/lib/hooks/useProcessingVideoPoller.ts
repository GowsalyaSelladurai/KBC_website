"use client";

import { useEffect, useRef } from "react";

export type VideoStatusValue =
  | "NOT_UPLOADED"
  | "PROCESSING"
  | "READY"
  | "FAILED";

export type ProcessingPollTarget = {
  key: string;
  statusUrl: string;
};

export type ProcessingPollUpdate = {
  videoStatus: VideoStatusValue;
  durationSeconds?: number | null;
};

/**
 * Polls Bunny video readiness endpoints in the background for lessons currently
 * in PROCESSING state, pausing when the tab is hidden and stopping automatically
 * once every target reaches a terminal state (READY or FAILED).
 */
export function useProcessingVideoPoller({
  targets,
  onStatusUpdate,
  intervalMs = 5000,
}: {
  targets: ProcessingPollTarget[];
  onStatusUpdate: (key: string, update: ProcessingPollUpdate) => void;
  intervalMs?: number;
}) {
  const onStatusUpdateRef = useRef(onStatusUpdate);
  onStatusUpdateRef.current = onStatusUpdate;

  const targetsRef = useRef(targets);
  targetsRef.current = targets;

  const targetSignature = targets
    .map((t) => `${t.key}:${t.statusUrl}`)
    .join("|");

  useEffect(() => {
    if (targetsRef.current.length === 0) return;

    let cancelled = false;
    let inFlight = false;
    let timerId: number | null = null;
    let controller: AbortController | null = null;

    async function pollOnce() {
      if (cancelled || inFlight) return;
      if (
        typeof document !== "undefined" &&
        document.visibilityState === "hidden"
      ) {
        return;
      }

      const currentTargets = targetsRef.current;
      if (currentTargets.length === 0) return;

      inFlight = true;
      controller = new AbortController();

      try {
        const concurrency = 3;
        for (let i = 0; i < currentTargets.length; i += concurrency) {
          if (cancelled) break;
          const chunk = currentTargets.slice(i, i + concurrency);

          await Promise.all(
            chunk.map(async (target) => {
              try {
                const res = await fetch(target.statusUrl, {
                  cache: "no-store",
                  signal: controller?.signal,
                });
                if (cancelled) return;

                if (res.status === 404) {
                  onStatusUpdateRef.current(target.key, {
                    videoStatus: "FAILED",
                  });
                  return;
                }

                if (!res.ok) return;

                const data = (await res.json()) as {
                  videoStatus?: VideoStatusValue;
                  durationSeconds?: number | null;
                };

                if (
                  !cancelled &&
                  data.videoStatus &&
                  data.videoStatus !== "PROCESSING"
                ) {
                  onStatusUpdateRef.current(target.key, {
                    videoStatus: data.videoStatus,
                    durationSeconds: data.durationSeconds,
                  });
                }
              } catch {
                // Ignore abort or transient network errors; retry on next tick
              }
            }),
          );
        }
      } finally {
        inFlight = false;
        controller = null;
      }
    }

    function scheduleInterval() {
      if (timerId !== null) window.clearInterval(timerId);
      timerId = window.setInterval(() => {
        void pollOnce();
      }, intervalMs);
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "hidden") {
        if (timerId !== null) {
          window.clearInterval(timerId);
          timerId = null;
        }
        controller?.abort();
      } else {
        void pollOnce();
        scheduleInterval();
      }
    }

    scheduleInterval();
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      cancelled = true;
      if (timerId !== null) {
        window.clearInterval(timerId);
      }
      controller?.abort();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [targetSignature, intervalMs]);
}
