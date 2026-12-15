"use client";

import { useEffect, useRef, useState } from "react";

export type CaptureReason =
  | "print-screen"
  | "snipping-tool"
  | "mac-screenshot"
  | "screen-record"
  | "print";

export function useCaptureGuard(
  enabled: boolean,
  onAttempt: (reason: CaptureReason) => void
) {
  const callbackRef = useRef(onAttempt);
  callbackRef.current = onAttempt;

  const lastFiredRef = useRef(0);
  const lastMetaShiftRef = useRef(0);

  useEffect(() => {
    if (!enabled) return;

    const fire = (reason: CaptureReason) => {
      const now = Date.now();
      if (now - lastFiredRef.current < 2000) return;
      lastFiredRef.current = now;
      callbackRef.current(reason);
    };

    const onKey = (event: KeyboardEvent) => {
      // Windows fires PrintScreen only on keyup, so listen to both.
      if (event.key === "PrintScreen" || event.code === "PrintScreen") {
        event.preventDefault();
        try {
          void navigator.clipboard?.writeText("");
        } catch {
          // ignore
        }
        fire("print-screen");
        return;
      }

      // Windows: Win + Shift + S (Snipping Tool)
      if (event.metaKey && event.shiftKey) {
        lastMetaShiftRef.current = Date.now();

        if (event.code === "KeyS") {
          fire("snipping-tool");
          return;
        }
      }

      // Windows Game Bar: Win + G, Win + Alt + R (record), Win + Alt + PrintScreen
      if (event.metaKey && event.code === "KeyG") {
        fire("screen-record");
        return;
      }

      if (event.metaKey && event.altKey && event.code === "KeyR") {
        fire("screen-record");
        return;
      }

      // macOS: Cmd + Shift + 3 / 4 / 5 / 6
      if (
        event.metaKey &&
        event.shiftKey &&
        ["Digit3", "Digit4", "Digit5", "Digit6"].includes(event.code)
      ) {
        fire("mac-screenshot");
        return;
      }

      // Ctrl/Cmd + P (print / save as PDF)
      if ((event.ctrlKey || event.metaKey) && event.code === "KeyP") {
        event.preventDefault();
        fire("print");
      }
    };

    // Snipping Tool steals focus. If Win+Shift was pressed just before
    // the window lost focus, treat it as a snipping attempt.
    const onBlur = () => {
      if (Date.now() - lastMetaShiftRef.current < 1500) {
        fire("snipping-tool");
      }
    };

    const onBeforePrint = () => fire("print");

    // Block + report screen capture started from this page.
    const mediaDevices = navigator.mediaDevices;
    const originalGetDisplayMedia = mediaDevices?.getDisplayMedia;

    if (mediaDevices && originalGetDisplayMedia) {
      mediaDevices.getDisplayMedia = async () => {
        fire("screen-record");
        throw new DOMException(
          "Screen capture is not allowed in this class.",
          "NotAllowedError"
        );
      };
    }

    window.addEventListener("keydown", onKey, true);
    window.addEventListener("keyup", onKey, true);
    window.addEventListener("blur", onBlur);
    window.addEventListener("beforeprint", onBeforePrint);

    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("keyup", onKey, true);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("beforeprint", onBeforePrint);

      if (mediaDevices && originalGetDisplayMedia) {
        mediaDevices.getDisplayMedia = originalGetDisplayMedia;
      }
    };
  }, [enabled]);
}

/**
 * True when the tab is hidden or the window lost focus.
 */
export function useWindowObscured(enabled: boolean) {
  const [obscured, setObscured] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setObscured(false);
      return;
    }

    const update = () =>
      setObscured(document.hidden || !document.hasFocus());

    update();
    window.addEventListener("blur", update);
    window.addEventListener("focus", update);
    document.addEventListener("visibilitychange", update);

    return () => {
      window.removeEventListener("blur", update);
      window.removeEventListener("focus", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [enabled]);

  return obscured;
}