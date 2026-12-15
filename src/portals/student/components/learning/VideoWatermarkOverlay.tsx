"use client";

import { useEffect, useMemo, useState } from "react";

const SAFE_POSITIONS = [
  "top-4 left-4",
  "top-4 right-4",
  "top-12 left-1/2 -translate-x-1/2",
  "bottom-14 left-4",
  "bottom-14 right-4",
  "top-1/3 right-5",
] as const;

const ROTATE_INTERVAL_MS = 14000;

function getInitialIndex(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return hash % SAFE_POSITIONS.length;
}

export default function VideoWatermarkOverlay({
  watermarkText = "KBC ACADEMY",
  active = true,
}: {
  watermarkText?: string | null;
  active?: boolean;
}) {
  const cleanText = watermarkText?.trim() || "KBC ACADEMY";
  const initialIndex = useMemo(
    () => (cleanText ? getInitialIndex(cleanText) : 0),
    [cleanText],
  );
  const [positionIndex, setPositionIndex] = useState(initialIndex);

  useEffect(() => {
    setPositionIndex(initialIndex);
  }, [initialIndex]);

  useEffect(() => {
    if (!active || !cleanText) return;

    const timer = window.setInterval(() => {
      setPositionIndex((prev) => (prev + 1) % SAFE_POSITIONS.length);
    }, ROTATE_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [active, cleanText]);

  if (!active || !cleanText) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute z-20 select-none transition-all duration-700 ease-in-out ${SAFE_POSITIONS[positionIndex]}`}
    >
      <span className="inline-block rounded-md border border-[#C9A45C]/30 bg-[#121414]/50 px-3 py-1 font-serif text-[11px] font-semibold tracking-[0.22em] text-[#EFE8A8]/85 shadow-sm backdrop-blur-[2px]">
        {cleanText}
      </span>
    </div>
  );
}