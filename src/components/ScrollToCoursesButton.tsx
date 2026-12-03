"use client";

import { ArrowDown } from "lucide-react";

export default function ScrollToCoursesButton({
  targetId = "courses-section",
}: {
  targetId?: string;
}) {
  const handleScroll = () => {
    const target = document.getElementById(targetId);
    if (!target) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    target.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "start",
    });
  };

  return (
    <button
      type="button"
      onClick={handleScroll}
      aria-label="Scroll down to explore courses"
      className="group inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#C9A45C]/70 bg-gradient-to-br from-[#F7E8C7] via-[#E4C988] to-[#C9A45C] text-[#24221C] shadow-[0_6px_18px_rgba(168,121,50,0.20)] transition-all duration-300 hover:-translate-y-0.5 hover:brightness-105 hover:shadow-[0_10px_24px_rgba(168,121,50,0.30)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A77B32] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF5ED] active:scale-95"
    >
      <ArrowDown
        className="h-5 w-5 motion-safe:animate-bounce"
        aria-hidden="true"
      />
    </button>
  );
}
