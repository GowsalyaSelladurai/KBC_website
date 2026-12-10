"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, X } from "lucide-react";

export type PublishModalLessonStatus =
  | "NOT_UPLOADED"
  | "PROCESSING"
  | "READY"
  | "FAILED";

export type PublishModalCourse = {
  id: string;
  courseCode: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  duration: string | null;
  price: string | number;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  modules: {
    id: string;
    title: string;
    lessons: {
      id: string;
      title: string;
      bunnyVideoId?: string | null;
      videoStatus: PublishModalLessonStatus;
    }[];
  }[];
};

function formatPrice(value: string | number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value));
}

interface PublishCourseModalProps {
  course: PublishModalCourse;
  onClose: () => void;
  onCourseSynced?: (updatedCourse: PublishModalCourse) => void;
  onPublished: () => void;
}

export default function PublishCourseModal({
  course: initialCourse,
  onClose,
  onCourseSynced,
  onPublished,
}: PublishCourseModalProps) {
  const [mounted, setMounted] = useState(false);
  const [course, setCourse] = useState<PublishModalCourse>(initialCourse);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setCourse(initialCourse);
  }, [initialCourse]);

  useEffect(() => {
    setMounted(true);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !publishing) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [publishing, onClose]);

  const totalModules = course.modules?.length ?? 0;
  const allLessons = (course.modules ?? []).flatMap((m) =>
    (m.lessons ?? []).map((lesson) => ({
      ...lesson,
      moduleTitle: m.title,
      effectiveStatus: (
        lesson.bunnyVideoId?.trim() ? lesson.videoStatus : "NOT_UPLOADED"
      ) as PublishModalLessonStatus,
    })),
  );
  const totalLessons = allLessons.length;
  const readyCount = allLessons.filter(
    (l) => l.effectiveStatus === "READY",
  ).length;
  const processingCount = allLessons.filter(
    (l) => l.effectiveStatus === "PROCESSING",
  ).length;
  const failedCount = allLessons.filter(
    (l) => l.effectiveStatus === "FAILED",
  ).length;
  const notUploadedCount = allLessons.filter(
    (l) => l.effectiveStatus === "NOT_UPLOADED",
  ).length;
  const allVideosReady =
    totalModules > 0 && totalLessons > 0 && readyCount === totalLessons;

  useEffect(() => {
    if (processingCount === 0) return;

    let isCancelled = false;
    let isInFlight = false;
    let activeController: AbortController | null = null;

    const timer = window.setInterval(async () => {
      if (isCancelled || isInFlight) return;

      isInFlight = true;
      activeController = new AbortController();
      try {
        const response = await fetch(`/api/admin/courses/${course.id}`, {
          cache: "no-store",
          signal: activeController.signal,
        });
        if (!response.ok || isCancelled) return;
        const data = (await response.json()) as PublishModalCourse;
        if (!isCancelled) {
          setCourse(data);
          onCourseSynced?.(data);
        }
      } catch {
        // Keep current state on abort or transient polling errors
      } finally {
        isInFlight = false;
        activeController = null;
      }
    }, 6000);

    return () => {
      isCancelled = true;
      window.clearInterval(timer);
      activeController?.abort();
    };
  }, [course.id, processingCount, onCourseSynced]);

  async function handleConfirmPublish() {
    if (publishing || !allVideosReady) return;
    setPublishing(true);
    setError("");

    try {
      const response = await fetch(`/api/admin/courses/${course.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "PUBLISHED" }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || "Failed to publish course.");
      }

      onPublished();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to publish course.",
      );
      setPublishing(false);
    }
  }

  if (!mounted) return null;

  return createPortal(
    <div
      className="animate-kbc-backdrop fixed inset-0 z-50 flex items-end justify-center bg-[#121414]/65 p-0 backdrop-blur-[5px] sm:items-center sm:p-4"
      onClick={() => !publishing && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="publish-course-modal-title"
    >
      <div
        className="animate-kbc-modal flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[24px] border border-[#C9A45C]/65 bg-[#FAF5ED] text-[#121414] shadow-[0_24px_70px_rgba(18,20,20,0.32),0_0_24px_rgba(201,164,92,0.18)] sm:rounded-[24px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E8D8C5] bg-white/85 px-6 py-5">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#C9A45C]/60 bg-gradient-to-br from-[#FFF4CE] to-[#E8D39A] text-[#5D4218] shadow-sm">
              <Check className="h-5 w-5" strokeWidth={2.5} />
            </div>
            <div>
              <h2
                id="publish-course-modal-title"
                className="font-serif text-2xl font-semibold text-[#242018]"
              >
                Ready to Publish?
              </h2>
              <p className="mt-0.5 text-xs text-[#777064]">
                {allVideosReady
                  ? "Your course is ready to go live."
                  : "Review course details and video readiness before going live."}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={publishing}
            onClick={onClose}
            aria-label="Close publish confirmation modal"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E5D9C6] bg-white text-[#777064] transition hover:border-[#C9A45C] hover:bg-[#EFE8A8]/25 hover:text-[#242018] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
              {error}
            </div>
          )}

          {/* Course Summary */}
          <div className="rounded-2xl border border-[#E5D9C6] bg-white p-4 shadow-sm">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="h-24 w-full shrink-0 overflow-hidden rounded-xl border border-[#E8D8C5] bg-[#F5EFE6] sm:w-36">
                {course.imageUrl ? (
                  <img
                    src={course.imageUrl}
                    alt={course.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-2xl text-[#C9A45C]">
                    💄
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-[#C9A45C]/45 bg-[#FAF5ED] px-2.5 py-0.5 text-[11px] font-medium text-[#7A5E2B]">
                    {course.courseCode}
                  </span>
                  <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800">
                    {course.status === "PUBLISHED" ? "Published" : "Draft"}
                  </span>
                </div>

                <h3 className="truncate font-serif text-xl font-semibold text-[#242018]">
                  {course.title}
                </h3>

                <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-[#6F6658] sm:grid-cols-4">
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-[#9A8F7D]">
                      Duration
                    </span>
                    <span className="font-medium text-[#242018]">
                      {course.duration || "Not set"}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-[#9A8F7D]">
                      Price
                    </span>
                    <span className="font-semibold text-[#242018]">
                      {formatPrice(course.price)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-[#9A8F7D]">
                      Modules
                    </span>
                    <span className="font-medium text-[#242018]">
                      {totalModules}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-[#9A8F7D]">
                      Lessons
                    </span>
                    <span className="font-medium text-[#242018]">
                      {totalLessons}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Video Readiness */}
          <div className="rounded-2xl border border-[#E5D9C6] bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE6D8] pb-3">
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#5D4218]">
                  Video Readiness
                </h4>
                <p className="mt-0.5 text-xs text-[#777064]">
                  {allVideosReady
                    ? "All required lesson videos are confirmed ready."
                    : "Publishing is blocked until every required lesson video is READY."}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-emerald-700">
                  {readyCount} Ready
                </span>
                {processingCount > 0 && (
                  <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-amber-700">
                    {processingCount} Preparing
                  </span>
                )}
                {failedCount > 0 && (
                  <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-rose-700">
                    {failedCount} Unavailable
                  </span>
                )}
                {notUploadedCount > 0 && (
                  <span className="rounded-full border border-[#E5D9C6] bg-[#FAF5ED] px-2.5 py-0.5 text-[#777064]">
                    {notUploadedCount} Not Uploaded
                  </span>
                )}
              </div>
            </div>

            {totalLessons === 0 ? (
              <p className="pt-3 text-xs text-rose-700">
                Add at least one module and lesson video before publishing.
              </p>
            ) : (
              <ul className="mt-3 max-h-52 space-y-2 overflow-y-auto pr-1">
                {allLessons.map((lesson) => {
                  const badge =
                    lesson.effectiveStatus === "READY"
                      ? {
                          label: "Ready",
                          cls: "border-emerald-200 bg-emerald-50 text-emerald-700",
                        }
                      : lesson.effectiveStatus === "PROCESSING"
                        ? {
                            label: "Preparing",
                            cls: "border-amber-200 bg-amber-50 text-amber-700",
                          }
                        : lesson.effectiveStatus === "FAILED"
                          ? {
                              label: "Video Unavailable",
                              cls: "border-rose-200 bg-rose-50 text-rose-700",
                            }
                          : {
                              label: "Not Uploaded",
                              cls: "border-[#E5D9C6] bg-[#FAF5ED] text-[#777064]",
                            };

                  return (
                    <li
                      key={lesson.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#EFE6D8] bg-[#FCF9F4] px-3.5 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[#242018]">
                          {lesson.title}
                        </p>
                        <p className="truncate text-[11px] text-[#8A8070]">
                          {lesson.moduleTitle}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Important Notice */}
          <div className="flex items-start gap-3 rounded-2xl border border-[#C9A45C]/45 bg-[#FFF9EB] p-4">
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#C9A45C]/20 text-xs font-bold text-[#5D4218]">
              i
            </div>
            <div>
              <h5 className="text-xs font-semibold text-[#5D4218]">
                Important Notice
              </h5>
              <p className="mt-0.5 text-xs leading-relaxed text-[#776A53]">
                Once published, students can enroll and access this course on
                the website immediately.
              </p>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-col-reverse gap-2.5 border-t border-[#E8D8C5] bg-white/90 px-6 py-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={publishing}
            onClick={onClose}
            className="w-full rounded-xl border border-[#E5D9C6] bg-white px-5 py-2.5 text-xs font-medium text-[#6F6658] transition hover:border-[#C9A45C] hover:bg-[#FAF5ED] hover:text-[#242018] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={publishing || !allVideosReady}
            onClick={handleConfirmPublish}
            className="w-full rounded-xl bg-gradient-to-r from-[#c9a45c] to-[#e8d3a0] px-6 py-2.5 text-xs font-semibold text-[#29231a] shadow-md shadow-[#c9a45c]/25 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            {publishing ? "Publishing..." : "Confirm & Publish"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
