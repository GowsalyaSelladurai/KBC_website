"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import LessonVideoUploader from "./LessonVideoUploader";
import { detectVideoDuration, formatVideoDuration } from "@/lib/videoDuration";
import { useProcessingVideoPoller } from "@/lib/hooks/useProcessingVideoPoller";

type Lesson = {
  id: string;
  title: string;
  description: string | null;
  sortOrder: number;
  durationSeconds: number | null;
  isPreview: boolean;
  bunnyVideoId: string | null;
  videoStatus: "NOT_UPLOADED" | "PROCESSING" | "READY" | "FAILED";
};

type Module = {
  id: string;
  title: string;
  sortOrder: number;
  lessons: Lesson[];
};

type LessonForm = {
  title: string;
  description: string;
  isPreview: boolean;
};

const emptyLessonForm: LessonForm = {
  title: "",
  description: "",
  isPreview: false,
};

const VIDEO_STATUS_META: Record<
  Lesson["videoStatus"],
  {
    label: string;
    pillClass: string;
    dotClass: string;
    actionLabel: string;
    actionClass: string;
  }
> = {
  READY: {
    label: "Video ready",
    pillClass: "border-emerald-500/30 bg-emerald-50 text-emerald-800",
    dotClass: "bg-emerald-500",
    actionLabel: "Preview Video",
    actionClass:
      "border-emerald-500/30 bg-emerald-50 text-emerald-800 hover:bg-emerald-100",
  },
  PROCESSING: {
    label: "Preparing",
    pillClass: "border-amber-500/35 bg-amber-50 text-amber-800",
    dotClass: "bg-amber-500 animate-pulse",
    actionLabel: "View Status",
    actionClass:
      "border-amber-500/35 bg-amber-50 text-amber-800 hover:bg-amber-100",
  },
  FAILED: {
    label: "Needs retry",
    pillClass: "border-rose-300 bg-rose-50 text-rose-700",
    dotClass: "bg-rose-500",
    actionLabel: "Retry Video",
    actionClass: "border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100",
  },
  NOT_UPLOADED: {
    label: "No video",
    pillClass: "border-[#C9A45C]/30 bg-[#FAF5ED] text-[#6B6153]",
    dotClass: "bg-[#8A7F70]",
    actionLabel: "Upload Video",
    actionClass:
      "border-[#C9A45C]/45 bg-[#EFE8A8]/55 text-[#5D4218] hover:bg-[#EFE8A8]",
  },
};

export default function CurriculumManager({
  courseId,
  courseImageUrl = null,
}: {
  courseId: string;
  courseImageUrl?: string | null;
}) {
  const [modules, setModules] = useState<Module[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [expandedModules, setExpandedModules] = useState<string[]>([]);

  const [newModuleTitle, setNewModuleTitle] = useState("");
  const [editingModuleId, setEditingModuleId] = useState<string | null>(null);
  const [editingModuleTitle, setEditingModuleTitle] = useState("");

  // Focused Lesson Editor Modal state
  const [lessonModuleId, setLessonModuleId] = useState<string | null>(null);
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [lessonForm, setLessonForm] = useState<LessonForm>(emptyLessonForm);
  const [pendingVideoFile, setPendingVideoFile] = useState<File | null>(null);
  const [pendingVideoDuration, setPendingVideoDuration] = useState<
    number | null
  >(null);
  const [detectingPendingDuration, setDetectingPendingDuration] =
    useState(false);
  const [pendingDragOver, setPendingDragOver] = useState(false);
  const [autoStartUploadLessonId, setAutoStartUploadLessonId] = useState<
    string | null
  >(null);
  const [modalError, setModalError] = useState("");
  const isSubmittingLessonRef = useRef(false);

  const loadModules = useCallback(async () => {
    setError("");
    try {
      const response = await fetch(`/api/admin/courses/${courseId}/modules`, {
        cache: "no-store",
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load curriculum.");
      }

      setModules(data);
      setExpandedModules((prev) =>
        prev.length === 0 ? data.map((m: Module) => m.id) : prev,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load curriculum.",
      );
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    loadModules();
  }, [loadModules]);

  function toggleModule(moduleId: string) {
    setExpandedModules((previous) =>
      previous.includes(moduleId)
        ? previous.filter((id) => id !== moduleId)
        : [...previous, moduleId],
    );
  }

  async function addModule() {
    const title = newModuleTitle.trim();
    if (!title) {
      setError("Please enter a module title.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const response = await fetch(`/api/admin/courses/${courseId}/modules`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Unable to add module.");
      }

      setNewModuleTitle("");
      setExpandedModules((previous) => [...previous, data.id]);
      await loadModules();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to add module.");
    } finally {
      setSaving(false);
    }
  }

  async function saveModule(moduleId: string) {
    const title = editingModuleTitle.trim();
    if (!title) {
      setError("Module title cannot be empty.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const response = await fetch(
        `/api/admin/courses/${courseId}/modules/${moduleId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title }),
        },
      );

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Unable to rename module.");
      }

      setEditingModuleId(null);
      setEditingModuleTitle("");
      await loadModules();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to rename module.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteModule(moduleId: string) {
    if (!confirm("Delete this module and all of its lessons?")) {
      return;
    }

    setSaving(true);
    setError("");

    try {
      const response = await fetch(
        `/api/admin/courses/${courseId}/modules/${moduleId}`,
        { method: "DELETE" },
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Unable to delete module.");
      }

      setExpandedModules((previous) =>
        previous.filter((id) => id !== moduleId),
      );
      await loadModules();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete module.");
    } finally {
      setSaving(false);
    }
  }

  function openAddLesson(moduleId: string) {
    setLessonModuleId(moduleId);
    setEditingLessonId(null);
    setLessonForm(emptyLessonForm);
    setPendingVideoFile(null);
    setPendingVideoDuration(null);
    setAutoStartUploadLessonId(null);
    setModalError("");
  }

  function openEditLesson(moduleId: string, lesson: Lesson) {
    setLessonModuleId(moduleId);
    setEditingLessonId(lesson.id);
    setLessonForm({
      title: lesson.title,
      description: lesson.description || "",
      isPreview: lesson.isPreview,
    });
    setPendingVideoFile(null);
    setPendingVideoDuration(null);
    setAutoStartUploadLessonId(null);
    setModalError("");
  }

  function closeLessonModal() {
    setLessonModuleId(null);
    setEditingLessonId(null);
    setLessonForm(emptyLessonForm);
    setPendingVideoFile(null);
    setPendingVideoDuration(null);
    setAutoStartUploadLessonId(null);
    setModalError("");
  }

  async function handleSelectPendingVideo(file: File | null) {
    setPendingVideoFile(file);
    setPendingVideoDuration(null);
    if (!file) return;
    setDetectingPendingDuration(true);
    const secs = await detectVideoDuration(file);
    setPendingVideoDuration(secs);
    setDetectingPendingDuration(false);
  }

  function syncLessonStatusInState(
    moduleId: string,
    lessonId: string,
    newStatus: Lesson["videoStatus"],
    newVideoId: string | null,
    newDuration?: number | null,
  ) {
    setModules((prevModules) =>
      prevModules.map((m) =>
        m.id === moduleId
          ? {
              ...m,
              lessons: m.lessons.map((l) =>
                l.id === lessonId
                  ? {
                      ...l,
                      videoStatus: newStatus,
                      bunnyVideoId: newVideoId,
                      durationSeconds:
                        newDuration !== undefined
                          ? newDuration
                          : l.durationSeconds,
                    }
                  : l,
              ),
            }
          : m,
      ),
    );
  }

  async function saveLesson() {
    if (!lessonModuleId || isSubmittingLessonRef.current || saving) return;

    const title = lessonForm.title.trim();
    if (!title) {
      setModalError("Please enter a lesson title.");
      return;
    }

    isSubmittingLessonRef.current = true;
    setSaving(true);
    setModalError("");

    try {
      const baseUrl = `/api/admin/courses/${courseId}/modules/${lessonModuleId}/lessons`;

      if (editingLessonId) {
        const response = await fetch(`${baseUrl}/${editingLessonId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title,
            description: lessonForm.description.trim() || null,
            isPreview: lessonForm.isPreview,
          }),
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "Unable to update lesson.");
        }

        closeLessonModal();
        await loadModules();
      } else {
        const createResponse = await fetch(baseUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title,
            description: lessonForm.description.trim() || null,
          }),
        });

        const createdLesson = await createResponse.json();
        if (!createResponse.ok) {
          throw new Error(createdLesson.message || "Unable to create lesson.");
        }

        const updateResponse = await fetch(`${baseUrl}/${createdLesson.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title,
            description: lessonForm.description.trim() || null,
            durationSeconds: pendingVideoDuration ?? null,
            isPreview: lessonForm.isPreview,
          }),
        });

        const updatedData = await updateResponse.json();
        if (!updateResponse.ok) {
          throw new Error(
            updatedData.error ||
              "Lesson created, but settings could not be saved.",
          );
        }

        await loadModules();

        if (pendingVideoFile) {
          setEditingLessonId(createdLesson.id);
          setAutoStartUploadLessonId(createdLesson.id);
        } else {
          closeLessonModal();
        }
      }
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : "Unable to save lesson.",
      );
    } finally {
      isSubmittingLessonRef.current = false;
      setSaving(false);
    }
  }

  async function deleteLesson(moduleId: string, lessonId: string) {
    if (!confirm("Delete this lesson?")) return;

    setSaving(true);
    setError("");

    try {
      const response = await fetch(
        `/api/admin/courses/${courseId}/modules/${moduleId}/lessons/${lessonId}`,
        { method: "DELETE" },
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Unable to delete lesson.");
      }

      await loadModules();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete lesson.");
    } finally {
      setSaving(false);
    }
  }

  const summary = useMemo(() => {
    const allLessons = modules.flatMap((m) => m.lessons);
    const ready = allLessons.filter((l) => l.videoStatus === "READY").length;
    const processing = allLessons.filter(
      (l) => l.videoStatus === "PROCESSING",
    ).length;
    const totalSeconds = allLessons.reduce(
      (sum, l) =>
        sum +
        (l.durationSeconds && l.durationSeconds > 0 ? l.durationSeconds : 0),
      0,
    );

    return {
      modulesCount: modules.length,
      lessonsCount: allLessons.length,
      ready,
      processing,
      totalSeconds,
    };
  }, [modules]);

  const activeEditingLesson = useMemo(() => {
    if (!editingLessonId) return null;
    for (const m of modules) {
      const found = m.lessons.find((l) => l.id === editingLessonId);
      if (found) return found;
    }
    return null;
  }, [editingLessonId, modules]);

  const activeModuleTitle = useMemo(() => {
    if (!lessonModuleId) return "";
    return modules.find((m) => m.id === lessonModuleId)?.title || "";
  }, [lessonModuleId, modules]);

  const processingTargets = useMemo(() => {
    const targets: Array<{ key: string; statusUrl: string }> = [];
    for (const mod of modules) {
      for (const lesson of mod.lessons) {
        if (
          lesson.videoStatus === "PROCESSING" &&
          lesson.bunnyVideoId?.trim() &&
          lesson.id !== editingLessonId
        ) {
          targets.push({
            key: `${mod.id}:${lesson.id}`,
            statusUrl: `/api/admin/courses/${courseId}/modules/${mod.id}/lessons/${lesson.id}/video/status`,
          });
        }
      }
    }
    return targets;
  }, [courseId, modules, editingLessonId]);

  useProcessingVideoPoller({
    targets: processingTargets,
    onStatusUpdate: (key, update) => {
      const [modId, lesId] = key.split(":");
      if (!modId || !lesId) return;
      setModules((prevModules) =>
        prevModules.map((m) =>
          m.id === modId
            ? {
                ...m,
                lessons: m.lessons.map((l) =>
                  l.id === lesId
                    ? {
                        ...l,
                        videoStatus: update.videoStatus,
                        durationSeconds:
                          update.durationSeconds !== undefined
                            ? update.durationSeconds
                            : l.durationSeconds,
                      }
                    : l,
                ),
              }
            : m,
        ),
      );
    },
  });

  if (loading) {
    return (
      <div className="rounded-2xl border border-[#C9A45C]/30 bg-white/80 p-8 text-center text-sm text-[#6B6153] shadow-sm backdrop-blur-xl">
        Loading curriculum...
      </div>
    );
  }

  return (
    <section className="space-y-5 text-[#121414]">
      {/* Compact Header & Add Module Bar */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[#C9A45C]/35 bg-white/80 p-5 shadow-[0_8px_24px_rgba(18,20,20,0.05)] backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-serif text-xl font-semibold text-[#121414]">
            Course Curriculum
          </h2>
          <p className="mt-1 text-xs text-[#6B6153]">
            {summary.modulesCount}{" "}
            {summary.modulesCount === 1 ? "Module" : "Modules"} ·{" "}
            {summary.lessonsCount}{" "}
            {summary.lessonsCount === 1 ? "Lesson" : "Lessons"}
            {summary.lessonsCount > 0 && (
              <>
                {" · "}
                <span className="font-medium text-emerald-700">
                  {summary.ready} Ready
                </span>
                {summary.processing > 0 && (
                  <>
                    {" · "}
                    <span className="font-medium text-amber-700">
                      {summary.processing} Preparing
                    </span>
                  </>
                )}
                {summary.totalSeconds > 0 && (
                  <> · {formatVideoDuration(summary.totalSeconds)} total</>
                )}
              </>
            )}
          </p>
        </div>

        <div className="flex w-full gap-2 sm:w-auto sm:min-w-[340px]">
          <input
            value={newModuleTitle}
            onChange={(e) => setNewModuleTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") addModule();
            }}
            placeholder="New module title..."
            className="flex-1 rounded-xl border border-[#C9A45C]/30 bg-white/90 px-3.5 py-2 text-xs text-[#121414] outline-none transition placeholder:text-[#8A7F70] focus:border-[#C9A45C] focus:ring-2 focus:ring-[#EFE8A8]/50"
          />
          <button
            type="button"
            disabled={saving}
            onClick={addModule}
            className="shrink-0 rounded-[10px] border border-[#C9A45C] bg-gradient-to-br from-[#C9A45C] to-[#EFE8A8] px-4 py-2 text-xs font-bold text-[#121414] shadow-[0_3px_10px_rgba(201,164,92,0.18)] transition hover:from-[#EFE8A8] hover:to-white active:scale-[0.98] disabled:opacity-50"
          >
            + Add Module
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
          {error}
        </div>
      )}

      {/* Module List */}
      {modules.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#C9A45C]/45 bg-white/70 p-10 text-center backdrop-blur-xl">
          <p className="text-sm font-medium text-[#121414]">No modules yet</p>
          <p className="mt-1 text-xs text-[#6B6153]">
            Add your first module above to begin organizing lessons and videos.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {modules.map((module, moduleIndex) => {
            const isExpanded = expandedModules.includes(module.id);
            const modLessons = module.lessons.length;
            const modReady = module.lessons.filter(
              (l) => l.videoStatus === "READY",
            ).length;
            const modProcessing = module.lessons.filter(
              (l) => l.videoStatus === "PROCESSING",
            ).length;
            const modMissing = modLessons - modReady - modProcessing;
            const readyPercent =
              modLessons > 0 ? Math.round((modReady / modLessons) * 100) : 0;

            return (
              <div
                key={module.id}
                className="overflow-hidden rounded-2xl border border-[#C9A45C]/35 bg-white/80 shadow-[0_6px_20px_rgba(18,20,20,0.04)] backdrop-blur-xl transition-colors hover:border-[#C9A45C]/65"
              >
                {/* Module Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
                  <button
                    type="button"
                    onClick={() => toggleModule(module.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#C9A45C]/40 bg-[#EFE8A8]/55 text-xs font-bold text-[#5D4218]">
                      {String(moduleIndex + 1).padStart(2, "0")}
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[#121414]">
                        {module.title}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-[#6B6153]">
                        <span>
                          {modLessons} {modLessons === 1 ? "Lesson" : "Lessons"}
                        </span>
                        {modLessons > 0 && (
                          <>
                            <span>·</span>
                            <span className="font-medium text-emerald-700">
                              {modReady} Ready
                            </span>
                            {modProcessing > 0 && (
                              <>
                                <span>·</span>
                                <span className="font-medium text-amber-700">
                                  {modProcessing} Preparing
                                </span>
                              </>
                            )}
                            {modMissing > 0 && (
                              <>
                                <span>·</span>
                                <span>{modMissing} Missing</span>
                              </>
                            )}
                          </>
                        )}
                      </div>
                      {modLessons > 0 && (
                        <div className="mt-1.5 h-1.5 w-full max-w-[200px] overflow-hidden rounded-full bg-[#E8D8C5]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#C9A45C] to-emerald-500 transition-all duration-500"
                            style={{ width: `${readyPercent}%` }}
                          />
                        </div>
                      )}
                    </div>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openAddLesson(module.id)}
                      className="rounded-lg border border-[#C9A45C]/45 bg-[#FAF5ED] px-2.5 py-1.5 text-xs font-semibold text-[#5D4218] transition hover:bg-[#EFE8A8]/60"
                    >
                      + Lesson
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingModuleId(module.id);
                        setEditingModuleTitle(module.title);
                      }}
                      className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#6B6153] transition hover:bg-[#FAF5ED] hover:text-[#121414]"
                    >
                      Rename
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => deleteModule(module.id)}
                      className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleModule(module.id)}
                      aria-label={
                        isExpanded ? "Collapse module" : "Expand module"
                      }
                      className="ml-1 flex h-7 w-7 items-center justify-center rounded-lg text-xs text-[#6B6153] transition hover:bg-[#FAF5ED] hover:text-[#121414]"
                    >
                      {isExpanded ? "−" : "+"}
                    </button>
                  </div>
                </div>

                {/* Inline Rename Module */}
                {editingModuleId === module.id && (
                  <div className="animate-kbc-in border-t border-[#E8D8C5] bg-[#FAF5ED] px-4 py-3 sm:px-5">
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        autoFocus
                        value={editingModuleTitle}
                        onChange={(e) => setEditingModuleTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") saveModule(module.id);
                        }}
                        className="flex-1 rounded-xl border border-[#C9A45C]/35 bg-white px-3 py-2 text-xs text-[#121414] outline-none focus:border-[#C9A45C]"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => saveModule(module.id)}
                          disabled={saving}
                          className="rounded-[10px] border border-[#C9A45C] bg-gradient-to-br from-[#C9A45C] to-[#EFE8A8] px-3.5 py-2 text-xs font-bold text-[#121414] disabled:opacity-50"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingModuleId(null);
                            setEditingModuleTitle("");
                          }}
                          className="rounded-xl border border-[#C9A45C]/35 bg-white px-3.5 py-2 text-xs font-medium text-[#6B6153] hover:text-[#121414]"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Lessons List */}
                {isExpanded && (
                  <div className="border-t border-[#E8D8C5] bg-[#FAF5ED]/55">
                    {module.lessons.length === 0 ? (
                      <div className="px-5 py-6 text-center">
                        <p className="text-xs text-[#6B6153]">
                          No lessons in this module yet.
                        </p>
                      </div>
                    ) : (
                      <div className="divide-y divide-[#E8D8C5]">
                        {module.lessons.map((lesson, lessonIndex) => {
                          const videoMeta =
                            VIDEO_STATUS_META[lesson.videoStatus];

                          return (
                            <div
                              key={lesson.id}
                              className="flex flex-col gap-3 px-4 py-3.5 transition hover:bg-white/65 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                            >
                              <div className="flex min-w-0 flex-1 items-start gap-3">
                                <span className="mt-0.5 font-mono text-xs text-[#8A6526]">
                                  {moduleIndex + 1}.{lessonIndex + 1}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <p className="text-sm font-medium text-[#121414]">
                                      {lesson.title}
                                    </p>
                                    {lesson.isPreview && (
                                      <span className="rounded-full border border-emerald-500/25 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-800">
                                        Free preview
                                      </span>
                                    )}
                                  </div>
                                  {lesson.description && (
                                    <p className="mt-0.5 line-clamp-1 text-xs text-[#6B6153]">
                                      {lesson.description}
                                    </p>
                                  )}
                                  <div className="mt-1.5 flex flex-wrap items-center gap-2.5 text-[11px]">
                                    <span
                                      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-medium ${videoMeta.pillClass}`}
                                    >
                                      <span
                                        className={`h-1.5 w-1.5 rounded-full ${videoMeta.dotClass}`}
                                      />
                                      {videoMeta.label}
                                    </span>
                                    {lesson.durationSeconds &&
                                      lesson.durationSeconds > 0 && (
                                        <span className="text-[#6B6153]">
                                          {formatVideoDuration(
                                            lesson.durationSeconds,
                                          )}
                                        </span>
                                      )}
                                  </div>
                                </div>
                              </div>

                              <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    openEditLesson(module.id, lesson)
                                  }
                                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${videoMeta.actionClass}`}
                                >
                                  {videoMeta.actionLabel}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    openEditLesson(module.id, lesson)
                                  }
                                  className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#6B6153] transition hover:bg-white hover:text-[#121414]"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() =>
                                    deleteLesson(module.id, lesson.id)
                                  }
                                  className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
                                >
                                  Delete
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <div className="border-t border-[#E8D8C5] px-4 py-2.5 sm:px-5">
                      <button
                        type="button"
                        onClick={() => openAddLesson(module.id)}
                        className="text-xs font-semibold text-[#8A6526] transition hover:text-[#121414]"
                      >
                        + Add Lesson
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* FULL PAGE FROSTED LESSON EDITOR */}
      {lessonModuleId && (
        <div
          className="animate-kbc-backdrop fixed inset-0 z-[100] flex items-center justify-center bg-[#FAF5ED]/65 p-3 backdrop-blur-[12px] sm:p-6 lg:p-8"
          onClick={closeLessonModal}
        >
          {/* LARGE GLASS EDITOR */}
          <div
            className="animate-kbc-modal relative flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-[28px] border border-[#E8D8C5]/90 bg-white/90 text-[#121414] shadow-[0_20px_80px_rgba(100,75,35,0.12)] backdrop-blur-2xl sm:rounded-[32px]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* HEADER */}
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#E8D8C5]/80 bg-white/60 px-5 py-5 sm:px-8 sm:py-6">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#98702E] sm:text-xs">
                  {activeModuleTitle}
                </p>

                <h3 className="mt-2 font-serif text-2xl font-semibold tracking-tight text-[#121414] sm:text-3xl">
                  {editingLessonId ? "Edit Lesson" : "Create New Lesson"}
                </h3>

                <p className="mt-1 text-xs text-[#777064] sm:text-sm">
                  Organize your learning content and video lesson.
                </p>
              </div>

              <button
                type="button"
                onClick={closeLessonModal}
                aria-label="Close lesson editor"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E8D8C5] bg-[#FAF5ED] text-[#6B6153] transition hover:bg-[#EFE8A8]/60 hover:text-[#121414]"
              >
                ✕
              </button>
            </div>

            {/* SCROLLABLE CONTENT */}
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-8 sm:py-8">
              {modalError && (
                <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
                  {modalError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-8">
                {/* LEFT SECTION - LESSON DETAILS */}
                <div className="space-y-5">
                  <div className="rounded-2xl border border-[#E8D8C5]/80 bg-[#FAF5ED]/65 p-5 sm:p-6">
                    <div className="mb-5">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#98702E]">
                        Lesson Information
                      </p>
                      <h4 className="mt-1 font-serif text-lg font-semibold text-[#121414]">
                        Basic Details
                      </h4>
                    </div>

                    {/* TITLE */}
                    <div>
                      <label className="mb-2 block text-xs font-semibold text-[#5C5346]">
                        Lesson Title <span className="text-rose-600">*</span>
                      </label>

                      <input
                        autoFocus
                        value={lessonForm.title}
                        onChange={(e) =>
                          setLessonForm((prev) => ({
                            ...prev,
                            title: e.target.value,
                          }))
                        }
                        placeholder="e.g. Introduction to Hair Styling"
                        className="w-full rounded-xl border border-[#E8D8C5] bg-white/90 px-4 py-3 text-sm text-[#121414] outline-none transition placeholder:text-[#8A7F70] focus:border-[#C9A45C] focus:ring-[3px] focus:ring-[#C9A45C]/15"
                      />
                    </div>

                    {/* DESCRIPTION */}
                    <div className="mt-5">
                      <label className="mb-2 block text-xs font-semibold text-[#5C5346]">
                        Description
                      </label>

                      <textarea
                        rows={4}
                        value={lessonForm.description}
                        onChange={(e) =>
                          setLessonForm((prev) => ({
                            ...prev,
                            description: e.target.value,
                          }))
                        }
                        placeholder="Brief overview of what students will learn..."
                        className="w-full resize-none rounded-xl border border-[#E8D8C5] bg-white/90 px-4 py-3 text-sm leading-relaxed text-[#121414] outline-none transition placeholder:text-[#8A7F70] focus:border-[#C9A45C] focus:ring-[3px] focus:ring-[#C9A45C]/15"
                      />
                    </div>

                    {/* FREE PREVIEW */}
                    <label className="mt-5 flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-[#E8D8C5]/80 bg-white/75 p-4 transition hover:bg-[#EFE8A8]/15">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#121414]">
                          Free Preview
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-[#777064]">
                          Allow students to watch this lesson before enrolling.
                        </p>
                      </div>

                      <input
                        type="checkbox"
                        checked={lessonForm.isPreview}
                        onChange={(e) =>
                          setLessonForm((prev) => ({
                            ...prev,
                            isPreview: e.target.checked,
                          }))
                        }
                        className="h-5 w-5 shrink-0 accent-[#C9A45C]"
                      />
                    </label>
                  </div>
                </div>

                {/* RIGHT SECTION - VIDEO */}
                <div className="min-w-0">
                  <div className="h-full rounded-2xl border border-[#E8D8C5]/80 bg-[#FAF5ED]/65 p-5 sm:p-6">
                    <div className="mb-5">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#98702E]">
                        Media Content
                      </p>

                      <h4 className="mt-1 font-serif text-lg font-semibold text-[#121414]">
                        Lesson Video
                      </h4>

                      <p className="mt-1 text-xs text-[#777064]">
                        {!editingLessonId
                          ? "Upload a video for this lesson. Video upload is optional."
                          : "Manage or replace the lesson video."}
                      </p>
                    </div>

                    {/* VIDEO DURATION */}
                    {(editingLessonId
                      ? activeEditingLesson?.durationSeconds
                      : pendingVideoFile) && (
                      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E8D8C5]/80 bg-white/80 px-4 py-3">
                        <span className="text-xs font-medium text-[#6B6153]">
                          Video Duration
                        </span>

                        <span className="text-xs font-semibold text-[#98702E]">
                          {editingLessonId
                            ? formatVideoDuration(
                                activeEditingLesson?.durationSeconds,
                              )
                            : detectingPendingDuration
                              ? "Detecting..."
                              : formatVideoDuration(pendingVideoDuration)}
                        </span>
                      </div>
                    )}

                    {/* EXISTING LESSON VIDEO */}
                    {editingLessonId && activeEditingLesson ? (
                      <LessonVideoUploader
                        courseId={courseId}
                        moduleId={lessonModuleId}
                        lessonId={editingLessonId}
                        initialVideoId={activeEditingLesson.bunnyVideoId}
                        initialStatus={activeEditingLesson.videoStatus}
                        initialDuration={activeEditingLesson.durationSeconds}
                        courseImageUrl={courseImageUrl}
                        autoStartFile={
                          autoStartUploadLessonId === editingLessonId
                            ? pendingVideoFile
                            : null
                        }
                        autoStartDuration={pendingVideoDuration}
                        onStatusChange={(newStatus, newVideoId, newDuration) =>
                          syncLessonStatusInState(
                            lessonModuleId,
                            editingLessonId,
                            newStatus,
                            newVideoId,
                            newDuration,
                          )
                        }
                      />
                    ) : (
                      <div className="space-y-4">
                        {/* DROP ZONE */}
                        <div
                          onDragOver={(e) => {
                            e.preventDefault();
                            setPendingDragOver(true);
                          }}
                          onDragLeave={() => setPendingDragOver(false)}
                          onDrop={(e) => {
                            e.preventDefault();
                            setPendingDragOver(false);

                            const dropped = e.dataTransfer.files?.[0];

                            if (dropped) {
                              handleSelectPendingVideo(dropped);
                            }
                          }}
                          className={`flex min-h-[250px] flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition ${
                            pendingDragOver
                              ? "border-[#C9A45C] bg-[#EFE8A8]/30"
                              : "border-[#E8D8C5] bg-white/70 hover:border-[#C9A45C] hover:bg-[#EFE8A8]/10"
                          }`}
                        >
                          <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[#E8D8C5] bg-[#FAF5ED] text-[#98702E]">
                            <svg
                              className="h-8 w-8"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                              strokeWidth={1.5}
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M3 16.5V18a2.25 2.25 0 002.25 2.25h13.5A2.25 2.25 0 0021 18v-1.5M16.5 7.5L12 3m0 0L7.5 7.5M12 3v13.5"
                              />
                            </svg>
                          </div>

                          <p className="mt-4 text-sm font-semibold text-[#121414]">
                            Drag and drop your video here
                          </p>

                          <p className="mt-1 text-xs text-[#777064]">
                            or browse files from your computer
                          </p>

                          <label className="mt-4 inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#C9A45C] bg-gradient-to-br from-[#C9A45C] to-[#EFE8A8] px-5 py-3 text-xs font-bold text-[#121414] shadow-[0_3px_10px_rgba(201,164,92,0.15)] transition hover:-translate-y-0.5 hover:shadow-md">
                            Choose Video
                            <input
                              type="file"
                              accept="video/mp4,video/quicktime,video/webm"
                              onChange={(e) =>
                                handleSelectPendingVideo(
                                  e.target.files?.[0] ?? null,
                                )
                              }
                              className="hidden"
                            />
                          </label>

                          <p className="mt-4 text-[11px] text-[#8A7F70]">
                            MP4, MOV, WebM · Max 500MB
                          </p>
                        </div>

                        {/* SELECTED FILE */}
                        {pendingVideoFile && (
                          <div className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-[#E8D8C5] bg-white/85 p-4">
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold text-[#121414]">
                                {pendingVideoFile.name}
                              </p>

                              <p className="mt-1 text-xs text-[#777064]">
                                {(
                                  pendingVideoFile.size /
                                  (1024 * 1024)
                                ).toFixed(1)}{" "}
                                MB ·{" "}
                                {detectingPendingDuration
                                  ? "Detecting duration..."
                                  : formatVideoDuration(pendingVideoDuration)}
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleSelectPendingVideo(null)}
                              className="shrink-0 rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-50"
                            >
                              Remove
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* FOOTER */}
            <div className="flex shrink-0 flex-col-reverse gap-3 border-t border-[#E8D8C5]/80 bg-white/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8 sm:py-5">
              <p className="hidden text-xs text-[#777064] sm:block">
                <span className="text-[#98702E]">*</span> Lesson title is
                required.
              </p>

              <div className="flex w-full items-center justify-end gap-3 sm:w-auto">
                <button
                  type="button"
                  onClick={closeLessonModal}
                  className="flex-1 rounded-xl border border-[#E8D8C5] bg-white px-5 py-3 text-xs font-semibold text-[#6B6153] transition hover:bg-[#FAF5ED] sm:flex-none"
                >
                  {editingLessonId ? "Done" : "Cancel"}
                </button>

                <button
                  type="button"
                  disabled={saving || detectingPendingDuration}
                  onClick={saveLesson}
                  className="flex-1 rounded-xl border border-[#C9A45C] bg-gradient-to-br from-[#C9A45C] to-[#EFE8A8] px-6 py-3 text-xs font-bold text-[#121414] shadow-[0_4px_12px_rgba(201,164,92,0.16)] transition hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
                >
                  {saving
                    ? "Saving..."
                    : editingLessonId
                      ? "Save Changes"
                      : pendingVideoFile
                        ? "Create & Upload Video"
                        : "Create Lesson"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
