
"use client";

import { useEffect, useState } from "react";
import { formatVideoDuration } from "@/shared/utils/videoDuration";

export type PublicPreviewLesson = {
  id: string;
  title: string;
  description: string | null;
  durationSeconds: number | null;
  canPreview: boolean;
};

export type PublicPreviewModule = {
  id: string;
  title: string;
  lessons: PublicPreviewLesson[];
};

export default function PublicCurriculumPreview({
  courseId,
  modules,
}: {
  courseId: string;
  modules: PublicPreviewModule[];
}) {
  const [activeLesson, setActiveLesson] = useState<PublicPreviewLesson | null>(
    null,
  );
  const [embedUrl, setEmbedUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [openModules, setOpenModules] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(modules.map((mod, index) => [mod.id, index === 0])),
  );

  const toggleModule = (moduleId: string) => {
    setOpenModules((prev) => ({
      ...prev,
      [moduleId]: !prev[moduleId],
    }));
  };

  const closePreview = () => {
    setActiveLesson(null);
    setEmbedUrl(null);
    setLoading(false);
    setError(null);
  };

  useEffect(() => {
    if (!activeLesson) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closePreview();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeLesson]);

  const openPreview = async (lesson: PublicPreviewLesson) => {
    if (!lesson.canPreview) return;

    setActiveLesson(lesson);
    setEmbedUrl(null);
    setError(null);
    setLoading(true);

    try {
      const res = await fetch(
        `/api/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lesson.id)}/preview`,
      );

      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data?.embedUrl) {
        setError(data?.error || "Unable to load preview video.");
        return;
      }

      setEmbedUrl(data.embedUrl);
    } catch {
      setError("Network error while loading preview video.");
    } finally {
      setLoading(false);
    }
  };

  if (modules.length === 0) {
    return (
      <div className="rounded-2xl border border-[#E5D6BC] bg-white/80 p-6 text-sm text-[#716758] shadow-sm">
        Curriculum details will be published soon.
      </div>
    );
  }

  return (
    <>
      <div className="space-y-4">
        {modules.map((mod, mIdx) => {
          const isOpen = !!openModules[mod.id];

          return (
            <div
              key={mod.id}
              className="overflow-hidden rounded-2xl border border-[#E5D6BC] bg-white/85 shadow-[0_6px_20px_rgba(100,75,35,0.04)] backdrop-blur-sm"
            >
              {/* Module Header */}
              <button
                type="button"
                onClick={() => toggleModule(mod.id)}
                aria-expanded={isOpen}
                className="flex w-full items-center justify-between gap-3 bg-[#FAF5ED]/75 px-4 py-4 text-left transition hover:bg-[#F5EBDD] sm:px-5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#C9A45C]/40 bg-[#F4E7CE] text-xs font-semibold text-[#A77B32]">
                    {mIdx + 1}
                  </span>

                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold leading-snug text-[#211C17] sm:text-base">
                      {mod.title}
                    </h3>
                    <p className="mt-1 text-xs text-[#716758]">
                      {mod.lessons.length}{" "}
                      {mod.lessons.length === 1 ? "lesson" : "lessons"}
                    </p>
                  </div>
                </div>

                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#E5D6BC] bg-white text-[#94651F] transition-transform duration-200 ${
                    isOpen ? "rotate-180" : ""
                  }`}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4"
                    aria-hidden="true"
                  >
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </span>
              </button>

              {/* Module Content */}
              {isOpen && (
                <>
                  {mod.lessons.length === 0 ? (
                    <div className="px-5 py-5 text-sm text-[#716758]">
                      No lessons added to this module yet.
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#EFE5D5]">
                      {mod.lessons.map((lesson, lIdx) => {
                        const durationLabel = formatVideoDuration(
                          lesson.durationSeconds,
                          "--",
                        );

                        if (lesson.canPreview) {
                          return (
                            <li key={lesson.id}>
                              <button
                                type="button"
                                onClick={() => openPreview(lesson)}
                                aria-label={`Play free preview: ${lesson.title}`}
                                className="group flex w-full items-center justify-between gap-3 px-4 py-4 text-left transition hover:bg-[#FAF5ED]/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#C9A45C]/60 sm:px-5"
                              >
                                <div className="flex min-w-0 items-center gap-3">
                                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#C9A45C]/50 bg-[#F7E8C7] text-[#94651F] transition group-hover:bg-[#A77B32] group-hover:text-white">
                                    <svg
                                      viewBox="0 0 24 24"
                                      fill="currentColor"
                                      className="ml-0.5 h-3.5 w-3.5"
                                      aria-hidden="true"
                                    >
                                      <path d="M8 5.14v14l11-7-11-7z" />
                                    </svg>
                                  </span>

                                  <div className="min-w-0 flex-1">
                                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                                      <span className="text-sm font-medium leading-snug text-[#211C17] transition group-hover:text-[#94651F]">
                                        {lIdx + 1}. {lesson.title}
                                      </span>

                                      <span className="shrink-0 rounded-full border border-[#C9A45C]/40 bg-[#F7E8C7]/80 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#94651F]">
                                        Free Preview
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                <span className="shrink-0 text-xs font-medium text-[#716758]">
                                  {durationLabel}
                                </span>
                              </button>
                            </li>
                          );
                        }

                        return (
                          <li
                            key={lesson.id}
                            className="flex items-center justify-between gap-3 px-4 py-4 sm:px-5"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E5D6BC] bg-[#FAF5ED] text-[#968875]">
                                <svg
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="1.8"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                >
                                  <rect
                                    x="5"
                                    y="11"
                                    width="14"
                                    height="9"
                                    rx="2"
                                  />
                                  <path d="M8 11V7a4 4 0 1 1 8 0v4" />
                                </svg>
                              </span>

                              <span className="min-w-0 text-sm leading-snug text-[#51483D]">
                                {lIdx + 1}. {lesson.title}
                              </span>
                            </div>

                            <span className="shrink-0 text-xs text-[#968875]">
                              {durationLabel}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* Free Preview Modal */}
      {activeLesson && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#211C17]/70 p-3 backdrop-blur-sm sm:p-5"
          onClick={closePreview}
          role="dialog"
          aria-modal="true"
          aria-label={`Free Preview: ${activeLesson.title}`}
        >
          <div
            className="w-full max-w-3xl overflow-hidden rounded-2xl border border-[#C9A45C]/40 bg-[#FAF5ED] shadow-2xl sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-4 border-b border-[#E5D6BC] bg-white/80 px-4 py-4 sm:px-5">
              <div className="min-w-0">
                <span className="inline-block rounded-full border border-[#C9A45C]/40 bg-[#F7E8C7] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#94651F]">
                  Free Preview
                </span>

                <h4 className="mt-2 text-sm font-semibold leading-snug text-[#211C17] sm:text-base">
                  {activeLesson.title}
                </h4>
              </div>

              <button
                type="button"
                onClick={closePreview}
                aria-label="Close preview"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E5D6BC] bg-white text-[#716758] transition hover:border-[#C9A45C] hover:text-[#211C17] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A45C]"
              >
                ✕
              </button>
            </div>

            {/* Video */}
            <div className="aspect-video w-full bg-black">
              {loading && (
                <div className="flex h-full items-center justify-center text-sm text-[#E5D6BC]">
                  Loading preview video...
                </div>
              )}

              {!loading && error && (
                <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
                  <p className="text-sm text-red-400">{error}</p>

                  <button
                    type="button"
                    onClick={closePreview}
                    className="rounded-xl border border-[#E5D6BC] bg-white px-4 py-2 text-xs font-medium text-[#211C17] transition hover:border-[#C9A45C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A45C]"
                  >
                    Close
                  </button>
                </div>
              )}

              {!loading && !error && embedUrl && (
                <iframe
                  src={embedUrl}
                  title={activeLesson.title}
                  className="h-full w-full border-0"
                  allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
