"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Award,
  Check,
  ChevronDown,
  ExternalLink,
  Lock,
  Play,
  Printer,
  Sparkles,
} from "lucide-react";
import type {
  LessonProgressionItem,
  ModuleProgressionItem,
  ProgressionSummary,
} from "@/shared/services/learning/progression";
import { formatVideoDuration } from "@/shared/utils/videoDuration";
import type { LearningCertificateInfo } from "./CourseLearningWorkspace";

function getUnavailableLabel(lesson: LessonProgressionItem): string {
  if (lesson.videoStatus === "PROCESSING") return "Video processing";
  if (lesson.videoStatus === "FAILED") return "Video unavailable";
  return "Not uploaded yet";
}

export default function CurriculumSidebar({
  courseId,
  modules,
  summary,
  selectedLessonId,
  onSelectLesson,
  isCourseCompleted,
  certificate,
}: {
  courseId: string;
  modules: ModuleProgressionItem[];
  summary: ProgressionSummary | undefined;
  selectedLessonId: string | null;
  onSelectLesson: (lesson: LessonProgressionItem) => void;
  isCourseCompleted: boolean;
  certificate: LearningCertificateInfo | null;
}) {
  const [expandedModules, setExpandedModules] = useState<string[]>([]);
  const [mobileOpen, setMobileOpen] = useState(false);
  const hasInitializedModulesRef = useRef(false);

  useEffect(() => {
    if (!hasInitializedModulesRef.current && modules.length > 0) {
      hasInitializedModulesRef.current = true;
      setExpandedModules(modules.map((m) => m.id));
    }
  }, [modules]);

  const toggleModule = (moduleId: string) => {
    setExpandedModules((prev) =>
      prev.includes(moduleId)
        ? prev.filter((id) => id !== moduleId)
        : [...prev, moduleId],
    );
  };

  const completionPct = summary?.completionPercentage ?? 0;
  const completedCount = summary?.completedLessons ?? 0;
  const totalEligible = summary?.totalEligibleLessons ?? 0;

  const formattedIssuedDate =
    certificate?.issuedAt && !Number.isNaN(Date.parse(certificate.issuedAt))
      ? new Intl.DateTimeFormat("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }).format(new Date(certificate.issuedAt))
      : null;

  return (
    <aside
      className="overflow-hidden rounded-[24px] border border-[#E8DDCE] bg-[#FFFCF8] shadow-[0_12px_35px_rgba(75,55,30,.06)] lg:sticky lg:top-24"
      aria-label="Course Content"
    >
      {/* Mobile Collapsible Drawer Toggle */}
      <button
        type="button"
        onClick={() => setMobileOpen((prev) => !prev)}
        aria-expanded={mobileOpen}
        className="flex w-full items-center justify-between gap-3 border-b border-[#E8DDCE] bg-[#FAF5ED] px-5 py-4 text-left lg:hidden"
      >
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#B89970]">
            Curriculum &amp; Certificate
          </p>
          <p className="mt-0.5 font-serif text-lg font-semibold text-[#292522]">
            Course Content ({completionPct}%)
          </p>
        </div>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#E8DDCE] bg-white text-[#94651F]">
          <ChevronDown
            className={`h-4 w-4 transition-transform duration-200 ${
              mobileOpen ? "rotate-180" : ""
            }`}
          />
        </span>
      </button>

      {/* Sidebar Body (always visible on lg+, collapsible on mobile) */}
      <div className={`${mobileOpen ? "block" : "hidden"} lg:block`}>
        {/* Sidebar Header + Progress Bar */}
        <div className="border-b border-[#E8DDCE] bg-[#FAF5ED]/80 p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif text-xl font-semibold text-[#292522]">
              Course Content
            </h2>
            {summary && (
              <span className="rounded-full border border-[#B89970]/40 bg-[#F7E8C7] px-2.5 py-0.5 text-xs font-semibold text-[#94651F]">
                {completionPct}%
              </span>
            )}
          </div>

          {summary && (
            <>
              <p className="mt-1.5 text-xs text-[#777067]">
                {completedCount} of {totalEligible}{" "}
                {totalEligible === 1 ? "lesson" : "lessons"} completed
              </p>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#EAE0D0]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#B89970] via-[#D4B47C] to-[#A77B32] transition-all duration-300"
                  style={{ width: `${completionPct}%` }}
                />
              </div>
            </>
          )}
        </div>

        {/* Modules & Lessons (Independent Scroll) */}
        {modules.length === 0 ? (
          <div className="p-6 text-center text-sm text-[#777067]">
            No modules or lessons have been added to this course yet.
          </div>
        ) : (
          <div className="max-h-[420px] divide-y divide-[#EFE5D5] overflow-y-auto">
            {modules.map((mod, mIdx) => {
              const isExpanded = expandedModules.includes(mod.id);
              const completedInModule = mod.lessons.filter(
                (l) => l.isCompleted,
              ).length;

              return (
                <div key={mod.id} className="bg-[#FFFCF8]">
                  <button
                    type="button"
                    onClick={() => toggleModule(mod.id)}
                    aria-expanded={isExpanded}
                    aria-label={`${isExpanded ? "Collapse" : "Expand"} ${mod.title}`}
                    className="group flex w-full items-center justify-between gap-3 bg-[#FAF5ED]/55 px-5 py-3.5 text-left transition hover:bg-[#FAF5ED] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#B89970]/60"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-serif text-xs font-bold text-[#B89970]">
                          {String(mIdx + 1).padStart(2, "0")}.
                        </span>
                        <h3 className="truncate text-sm font-semibold text-[#292522]">
                          {mod.title}
                        </h3>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#777067]">
                        {completedInModule} / {mod.lessons.length}{" "}
                        {mod.lessons.length === 1 ? "Lesson" : "Lessons"}
                      </p>
                    </div>

                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#E8DDCE] bg-white text-[#777067] transition-colors group-hover:border-[#B89970] group-hover:text-[#94651F]">
                      <ChevronDown
                        aria-hidden="true"
                        className={`h-4 w-4 transition-transform duration-200 ${
                          isExpanded ? "rotate-180 text-[#94651F]" : ""
                        }`}
                      />
                    </span>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-[#EFE5D5] bg-white">
                      {mod.lessons.length === 0 ? (
                        <div className="px-5 py-3 text-xs text-[#777067]">
                          No lessons in this module.
                        </div>
                      ) : (
                        <ul className="divide-y divide-[#F4ECE0]">
                          {mod.lessons.map((lesson, lIdx) => {
                            const isSelected = lesson.id === selectedLessonId;
                            const canSelect =
                              lesson.isEligible && lesson.isUnlocked;
                            const durationText = formatVideoDuration(
                              lesson.durationSeconds,
                              "",
                            );

                            return (
                              <li key={lesson.id}>
                                <button
                                  type="button"
                                  disabled={!canSelect}
                                  onClick={() => {
                                    if (canSelect) {
                                      onSelectLesson(lesson);
                                      setMobileOpen(false);
                                    }
                                  }}
                                  aria-current={isSelected ? "step" : undefined}
                                  className={`flex w-full items-center gap-3 px-5 py-3 text-left transition ${
                                    isSelected
                                      ? "bg-[#FAF2E2] ring-1 ring-inset ring-[#B89970]/45"
                                      : canSelect
                                        ? "hover:bg-[#FAF5ED]"
                                        : "cursor-not-allowed opacity-65"
                                  }`}
                                >
                                  <span
                                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold transition ${
                                      lesson.isCompleted
                                        ? "border border-[#B89970]/50 bg-[#F4E7CE] text-[#94651F]"
                                        : isSelected
                                          ? "bg-[#292522] text-[#F5F0E8]"
                                          : canSelect
                                            ? "border border-[#E5D6BC] bg-[#FAF5ED] text-[#94651F]"
                                            : "border border-[#EAE0D0] bg-[#FAF5ED] text-[#968875]"
                                    }`}
                                    aria-hidden="true"
                                  >
                                    {lesson.isCompleted ? (
                                      <Check className="h-3.5 w-3.5" />
                                    ) : !lesson.isEligible ? (
                                      "!"
                                    ) : canSelect ? (
                                      <Play className="ml-0.5 h-3 w-3 fill-current" />
                                    ) : (
                                      <Lock className="h-3 w-3" />
                                    )}
                                  </span>

                                  <div className="min-w-0 flex-1">
                                    <p
                                      className={`truncate text-xs font-medium sm:text-[13px] ${
                                        isSelected
                                          ? "font-semibold text-[#292522]"
                                          : canSelect
                                            ? "text-[#292522]"
                                            : "text-[#777067]"
                                      }`}
                                    >
                                      {lIdx + 1}. {lesson.title}
                                    </p>

                                    {!lesson.isEligible && (
                                      <p className="mt-0.5 text-[10px] font-medium text-[#94651F]">
                                        {getUnavailableLabel(lesson)}
                                      </p>
                                    )}
                                    {lesson.isEligible && !lesson.isUnlocked && (
                                      <p className="mt-0.5 text-[10px] text-[#968875]">
                                        Locked
                                      </p>
                                    )}
                                  </div>

                                  {durationText && (
                                    <span className="shrink-0 text-[11px] text-[#777067]">
                                      {durationText}
                                    </span>
                                  )}
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Certificate Card */}
        <div className="border-t border-[#E8DDCE] bg-[#FAF5ED]/90 p-5">
          <div className="rounded-2xl border border-[#DCCBB7] bg-[#FFFCF8] p-4 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#B89970]/40 bg-[#F7E8C7] text-[#94651F]">
                {certificate && certificate.status === "ACTIVE" ? (
                  <Award className="h-5 w-5" />
                ) : isCourseCompleted && !certificate ? (
                  <Sparkles className="h-5 w-5" />
                ) : (
                  <Lock className="h-4 w-4" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#B89970]">
                  Your Certificate
                </p>

                {/* State 4: Certificate Unavailable / Revoked */}
                {certificate && certificate.status !== "ACTIVE" ? (
                  <>
                    <h3 className="mt-1 font-serif text-base font-semibold text-[#292522]">
                      Certificate Unavailable
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#777067]">
                      {certificate.revokeReason ||
                        "This certificate is currently unavailable. Please contact Kavyas Beauty Centre."}
                    </p>
                  </>
                ) : certificate && certificate.status === "ACTIVE" ? (
                  /* State 3: Certificate Successfully Issued */
                  <>
                    <h3 className="mt-1 font-serif text-base font-semibold text-[#292522]">
                      Certificate Available
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#777067]">
                      Issued to{" "}
                      <span className="font-semibold text-[#292522]">
                        {certificate.studentName}
                      </span>{" "}
                      for{" "}
                      <span className="font-medium text-[#292522]">
                        {certificate.courseTitle}
                      </span>
                      .
                    </p>
                    <div className="mt-2.5 space-y-1 rounded-xl border border-[#EFE5D5] bg-[#FAF5ED]/75 px-3 py-2 text-[11px] text-[#777067]">
                      <div className="flex items-center justify-between gap-2">
                        <span>Certificate ID</span>
                        <span className="font-mono font-semibold text-[#292522]">
                          {certificate.certificateNumber}
                        </span>
                      </div>
                      {formattedIssuedDate && (
                        <div className="flex items-center justify-between gap-2">
                          <span>Issued on</span>
                          <span className="font-medium text-[#292522]">
                            {formattedIssuedDate}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                      <Link
                        href={`/student/certificates/${encodeURIComponent(courseId)}`}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#292522] px-3.5 py-2.5 text-xs font-semibold text-[#F5F0E8] transition hover:bg-[#B89970] hover:text-[#292522]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>View Certificate</span>
                      </Link>
                      <Link
                        href={`/student/certificates/${encodeURIComponent(courseId)}`}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E5D6BC] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#292522] transition hover:border-[#B89970] hover:bg-[#FAF5ED]"
                      >
                        <Printer className="h-3.5 w-3.5 text-[#94651F]" />
                        <span>Download</span>
                      </Link>
                    </div>
                  </>
                ) : isCourseCompleted ? (
                  /* State 2: Course Completed, Certificate Not Yet Issued */
                  <>
                    <h3 className="mt-1 font-serif text-base font-semibold text-[#292522]">
                      Certificate Eligibility
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#777067]">
                      You have completed all required lessons. Your certificate
                      is awaiting issuance or processing.
                    </p>
                  </>
                ) : (
                  /* State 1: Course Not Completed */
                  <>
                    <h3 className="mt-1 font-serif text-base font-semibold text-[#292522]">
                      Certificate Locked
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#777067]">
                      Complete all {totalEligible} eligible{" "}
                      {totalEligible === 1 ? "lesson" : "lessons"} to unlock
                      your official course certificate.
                    </p>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
