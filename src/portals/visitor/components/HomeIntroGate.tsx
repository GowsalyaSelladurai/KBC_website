
"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import KBCIntro from "@/shared/components/KBCIntro";

type HomeIntroGateProps = {
  children: ReactNode;
};

const INTRO_KEY = "kbc_home_intro_seen";

// Prevent replay during client-side navigation.
let introGateCheckedInThisDocument = false;

export default function HomeIntroGate({
  children,
}: HomeIntroGateProps) {
  // Render the intro immediately, including in the initial HTML.
  const [showIntro, setShowIntro] = useState(true);

  const initialized = useRef(false);

  useEffect(() => {
    // Prevent duplicate initialization in React Strict Mode.
    if (initialized.current) return;
    initialized.current = true;

    // Do not replay when navigating back to Home.
    if (introGateCheckedInThisDocument) {
      setShowIntro(false);
      return;
    }

    introGateCheckedInThisDocument = true;

    let shouldPlay = true;

    try {
      const navigationEntry = performance.getEntriesByType(
        "navigation"
      )[0] as PerformanceNavigationTiming | undefined;

      const isReload = navigationEntry?.type === "reload";

      const hasPlayedInSession =
        sessionStorage.getItem(INTRO_KEY) === "true";

      // Play on the first visit and browser reload.
      shouldPlay = !hasPlayedInSession || isReload;

      sessionStorage.setItem(INTRO_KEY, "true");
    } catch {
      // If browser storage is unavailable, show the intro.
      shouldPlay = true;
    }

    if (!shouldPlay) {
      setShowIntro(false);
    }
  }, []);

  const handleIntroComplete = useCallback(() => {
    setShowIntro(false);
  }, []);

  if (showIntro) {
    return <KBCIntro onComplete={handleIntroComplete} />;
  }

  return <>{children}</>;
}
