"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import * as tus from "tus-js-client";
import { detectVideoDuration, formatVideoDuration } from "@/lib/videoDuration";
import { useProcessingVideoPoller } from "@/lib/hooks/useProcessingVideoPoller";
import {
  countValidUploadedVideos,
  parseCourseDurationDays,
  type VideoStatusValue,
} from "@/lib/courses/validation";

export type EditorLesson = {
  clientId: string;
  id?: string;
  title: string;
  description: string | null;
  sortOrder: number;
  durationSeconds: number | null;
  isPreview: boolean;
  bunnyVideoId: string | null;
  videoStatus: VideoStatusValue;
};

export type EditorModule = {
  clientId: string;
  id?: string;
  title: string;
  sortOrder: number;
  lessons: EditorLesson[];
};

const STATUS_BADGE: Record<
  VideoStatusValue,
  { label: string; pillClass: string; dotClass: string }
> = {
  READY: {
    label: "Video ready",
    pillClass: "border-emerald-500/30 bg-emerald-50 text-emerald-800",
    dotClass: "bg-emerald-500",
  },
  PROCESSING: {
    label: "Preparing",
    pillClass: "border-amber-500/35 bg-amber-50 text-amber-800",
    dotClass: "bg-amber-500 animate-pulse",
  },
  FAILED: {
    label: "Upload failed",
    pillClass: "border-rose-300 bg-rose-50 text-rose-700",
    dotClass: "bg-rose-500",
  },
  NOT_UPLOADED: {
    label: "No video",
    pillClass: "border-[#C9A45C]/30 bg-[#FAF5ED] text-[#6B6153]",
    dotClass: "bg-[#8A7F70]",
  },
};

function makeClientId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

interface DraftCurriculumEditorProps {
  duration: string;
  courseImageUrl?: string | null;
  modules: EditorModule[];
  onChange: React.Dispatch<React.SetStateAction<EditorModule[]>>;
}

export default function DraftCurriculumEditor({
  duration,
  courseImageUrl = null,
  modules,
  onChange,
}: DraftCurriculumEditorProps) {
  const [expandedModules, setExpandedModules] = useState<string[]>([]);
  const [renamingModuleId, setRenamingModuleId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");

  // Portal mounting state
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Modal state
  const [modalModuleClientId, setModalModuleClientId] = useState<string | null>(
    null,
  );
  const [editingLessonClientId, setEditingLessonClientId] = useState<
    string | null
  >(null);
  const [lessonTitle, setLessonTitle] = useState("");
  const [lessonDescription, setLessonDescription] = useState("");
  const [lessonIsPreview, setLessonIsPreview] = useState(false);
  const [lessonVideoId, setLessonVideoId] = useState<string | null>(null);
  const [lessonVideoStatus, setLessonVideoStatus] =
    useState<VideoStatusValue>("NOT_UPLOADED");
  const [lessonDurationSeconds, setLessonDurationSeconds] = useState<
    number | null
  >(null);
  const [embedUrl, setEmbedUrl] = useState<string | null>(null);

  // Upload state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [detectingDuration, setDetectingDuration] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadMessage, setUploadMessage] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [modalError, setModalError] = useState("");

  const tusRef = useRef<tus.Upload | null>(null);
  const pollRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!selectedFile) {
      setLocalPreviewUrl(null);
      return;
    }

    const url = URL.createObjectURL(selectedFile);
    setLocalPreviewUrl(url);

    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  useEffect(() => {
    return () => {
      if (pollRef.current) clearTimeout(pollRef.current);
      if (tusRef.current) tusRef.current.abort();
    };
  }, []);

  // Auto-expand modules
  useEffect(() => {
    if (modules.length > 0 && expandedModules.length === 0) {
      setExpandedModules(modules.map((m) => m.clientId));
    }
  }, [modules, expandedModules.length]);

  const requiredVideos = parseCourseDurationDays(duration);
  const uploadedCount = countValidUploadedVideos(modules);

  const modulesRef = useRef(modules);
  modulesRef.current = modules;

  const backgroundProcessingTargets = useMemo(() => {
    const targets: Array<{ key: string; statusUrl: string }> = [];
    for (const mod of modules) {
      for (const lesson of mod.lessons) {
        if (
          lesson.videoStatus === "PROCESSING" &&
          lesson.bunnyVideoId?.trim() &&
          lesson.clientId !== editingLessonClientId
        ) {
          targets.push({
            key: `${mod.clientId}:${lesson.clientId}`,
            statusUrl: `/api/admin/videos/${encodeURIComponent(lesson.bunnyVideoId)}/status?afterUpload=1`,
          });
        }
      }
    }
    return targets;
  }, [modules, editingLessonClientId]);

  useProcessingVideoPoller({
    targets: backgroundProcessingTargets,
    onStatusUpdate: (key, update) => {
      const [modClientId, lesClientId] = key.split(":");
      if (!modClientId || !lesClientId) return;
      const nextModules = modulesRef.current.map((m) =>
        m.clientId === modClientId
          ? {
              ...m,
              lessons: m.lessons.map((l) =>
                l.clientId === lesClientId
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
      );
      modulesRef.current = nextModules;
      onChange(nextModules);
    },
  });

  function stopPolling() {
    if (pollRef.current) {
      clearTimeout(pollRef.current);
      pollRef.current = null;
    }
  }

  function handleAddModule() {
    const nextNumber = modules.length + 1;

    const newMod: EditorModule = {
      clientId: makeClientId("mod"),
      title: `Module ${nextNumber}`,
      sortOrder: modules.length,
      lessons: [],
    };

    onChange((prev) => [...prev, newMod]);
    setExpandedModules((prev) => [...prev, newMod.clientId]);
    setRenamingModuleId(newMod.clientId);
    setRenameText(newMod.title);
  }

  function handleConfirmRename(clientId: string) {
    const trimmed = renameText.trim();
    if (!trimmed) return;

    onChange((prev) =>
      prev.map((m) => (m.clientId === clientId ? { ...m, title: trimmed } : m)),
    );

    setRenamingModuleId(null);
    setRenameText("");
  }

  function handleDeleteModule(clientId: string) {
    onChange((prev) =>
      prev
        .filter((m) => m.clientId !== clientId)
        .map((m, idx) => ({ ...m, sortOrder: idx })),
    );
  }

  function openNewLessonModal(moduleClientId: string) {
    stopPolling();

    setModalModuleClientId(moduleClientId);
    setEditingLessonClientId(null);
    setLessonTitle("");
    setLessonDescription("");
    setLessonIsPreview(false);
    setLessonVideoId(null);
    setLessonVideoStatus("NOT_UPLOADED");
    setLessonDurationSeconds(null);
    setEmbedUrl(null);
    setSelectedFile(null);
    setUploading(false);
    setUploadProgress(0);
    setUploadMessage("");
    setUploadError("");
    setModalError("");
  }

  function openEditLessonModal(moduleClientId: string, lesson: EditorLesson) {
    stopPolling();

    setModalModuleClientId(moduleClientId);
    setEditingLessonClientId(lesson.clientId);
    setLessonTitle(lesson.title);
    setLessonDescription(lesson.description || "");
    setLessonIsPreview(lesson.isPreview);
    setLessonVideoId(lesson.bunnyVideoId);
    setLessonVideoStatus(lesson.videoStatus);
    setLessonDurationSeconds(lesson.durationSeconds);
    setEmbedUrl(null);
    setSelectedFile(null);
    setUploading(false);
    setUploadProgress(0);
    setUploadMessage("");
    setUploadError("");
    setModalError("");

    if (lesson.bunnyVideoId) {
      fetch(`/api/admin/videos/${lesson.bunnyVideoId}/status`, {
        cache: "no-store",
      })
        .then(async (r) => {
          const data = await r.json().catch(() => null);
          return { ok: r.ok, status: r.status, data };
        })
        .then(({ ok, data }) => {
          if (!data) return;

          if (!ok || data.exists === false) {
            setEmbedUrl(null);
            setUploadError(
              data.error ||
                "Video is unavailable or no longer exists in Bunny Stream.",
            );
            return;
          }

          if (data.embedUrl) setEmbedUrl(data.embedUrl);
          if (data.videoStatus) setLessonVideoStatus(data.videoStatus);

          if (typeof data.durationSeconds === "number") {
            setLessonDurationSeconds(data.durationSeconds);
          }
        })
        .catch(() => {});
    }
  }

  function closeModal() {
    if (uploading && tusRef.current) {
      tusRef.current.abort();
    }

    stopPolling();
    setModalModuleClientId(null);
    setEditingLessonClientId(null);
    setUploading(false);
  }

  async function handleFileSelect(file: File | null) {
    setSelectedFile(file);
    setUploadError("");
    setUploadMessage("");

    if (!file) return;

    setDetectingDuration(true);

    const secs = await detectVideoDuration(file);

    if (secs && secs > 0) {
      setLessonDurationSeconds(secs);
    }

    setDetectingDuration(false);
  }

  function startStatusPoll(videoId: string) {
    stopPolling();
    let attempts = 0;

    async function tick() {
      attempts++;

      try {
        const res = await fetch(
          `/api/admin/videos/${videoId}/status?afterUpload=1`,
          { cache: "no-store" },
        );

        if (res.ok) {
          const data = await res.json();

          if (data.embedUrl) setEmbedUrl(data.embedUrl);

          if (data.durationSeconds) {
            setLessonDurationSeconds(data.durationSeconds);
          }

          if (data.videoStatus === "READY") {
            setLessonVideoStatus("READY");
            setUploadMessage("Video is ready for playback.");
            stopPolling();
            return;
          }

          if (data.videoStatus === "FAILED") {
            setLessonVideoStatus("FAILED");
            setUploadError(
              "This video could not be prepared. Please try uploading again.",
            );
            stopPolling();
            return;
          }
        }
      } catch {
        // Continue polling
      }

      if (attempts < 40) {
        pollRef.current = setTimeout(tick, 4000);
      }
    }

    pollRef.current = setTimeout(tick, 3500);
  }

  async function handleUploadSelectedVideo() {
    if (!selectedFile || uploading) return;

    if (selectedFile.size > 500 * 1024 * 1024) {
      setUploadError("File exceeds maximum allowed size (500MB).");
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    setUploadError("");
    setUploadMessage("Starting upload...");

    try {
      const prepRes = await fetch("/api/admin/videos/prepare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: lessonTitle.trim() || selectedFile.name,
        }),
      });

      const creds = await prepRes.json();

      if (!prepRes.ok) {
        throw new Error(
          creds.error || "Could not start video upload. Please try again.",
        );
      }

      const upload = new tus.Upload(selectedFile, {
        endpoint: creds.endpoint,
        headers: {
          AuthorizationSignature: creds.signature,
          AuthorizationExpire: String(creds.expirationTime),
          VideoId: creds.videoId,
          LibraryId: creds.libraryId,
        },
        metadata: {
          filetype: selectedFile.type || "video/mp4",
          title: selectedFile.name,
        },
        retryDelays: [0, 3000, 5000, 10000],

        onProgress(uploaded, total) {
          const pct = Math.round((uploaded / total) * 100);
          setUploadProgress(pct);
          setUploadMessage(`Uploading video: ${pct}%`);
        },

        onError() {
          setUploading(false);
          setLessonVideoStatus("FAILED");
          setUploadError("Upload was interrupted. Click Retry to try again.");
        },

        onSuccess() {
          setUploading(false);
          setUploadProgress(100);
          setLessonVideoId(creds.videoId);
          setLessonVideoStatus("PROCESSING");
          setEmbedUrl(creds.embedUrl || null);
          setSelectedFile(null);
          setUploadMessage("Upload complete! Video is being prepared...");
          startStatusPoll(creds.videoId);
        },
      });

      tusRef.current = upload;
      upload.start();
    } catch (err) {
      setUploading(false);

      setUploadError(
        err instanceof Error
          ? err.message
          : "Could not start video upload. Please try again.",
      );
    }
  }

  function handleSaveLessonInState() {
    if (!modalModuleClientId) return;

    const trimmedTitle = lessonTitle.trim();

    if (!trimmedTitle) {
      setModalError("Please enter a lesson title.");
      return;
    }

    if (uploading) {
      setModalError("Please wait for the video upload to finish.");
      return;
    }

    onChange((prev) =>
      prev.map((mod) => {
        if (mod.clientId !== modalModuleClientId) return mod;

        if (editingLessonClientId) {
          return {
            ...mod,
            lessons: mod.lessons.map((l) =>
              l.clientId === editingLessonClientId
                ? {
                    ...l,
                    title: trimmedTitle,
                    description: lessonDescription.trim() || null,
                    isPreview: lessonIsPreview,
                    bunnyVideoId: lessonVideoId,
                    videoStatus: lessonVideoStatus,
                    durationSeconds: lessonDurationSeconds,
                  }
                : l,
            ),
          };
        }

        const newLesson: EditorLesson = {
          clientId: makeClientId("les"),
          title: trimmedTitle,
          description: lessonDescription.trim() || null,
          sortOrder: mod.lessons.length,
          durationSeconds: lessonDurationSeconds,
          isPreview: lessonIsPreview,
          bunnyVideoId: lessonVideoId,
          videoStatus: lessonVideoStatus,
        };

        return {
          ...mod,
          lessons: [...mod.lessons, newLesson],
        };
      }),
    );

    closeModal();
  }

  function handleDeleteLesson(moduleClientId: string, lessonClientId: string) {
    onChange((prev) =>
      prev.map((mod) =>
        mod.clientId === moduleClientId
          ? {
              ...mod,
              lessons: mod.lessons
                .filter((l) => l.clientId !== lessonClientId)
                .map((l, idx) => ({ ...l, sortOrder: idx })),
            }
          : mod,
      ),
    );
  }

  return (
    <section className="space-y-4 rounded-2xl border border-[#C9A45C]/35 bg-white/80 p-5 text-[#121414] shadow-[0_10px_28px_rgba(18,20,20,0.05)] backdrop-blur-xl sm:p-6">
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-3">
            <span className="flex h-7 w-7 items-center justify-center rounded-full border border-[#C9A45C]/50 bg-[#EFE8A8]/70 text-xs font-bold text-[#5D4218]">
              3
            </span>
            <h2 className="font-serif text-lg font-semibold text-[#121414]">
              Course Curriculum
            </h2>
          </div>

          <p className="mt-1 text-xs text-[#6B6153]">
            Organize your course into modules and lessons
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {requiredVideos !== null && (
            <div
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-semibold ${
                uploadedCount >= requiredVideos
                  ? "border-emerald-500/30 bg-emerald-50 text-emerald-800"
                  : "border-[#C9A45C]/45 bg-[#FAF5ED] text-[#5D4218]"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  uploadedCount >= requiredVideos
                    ? "bg-emerald-500"
                    : "bg-[#C9A45C]"
                }`}
              />

              <span>
                Videos: {uploadedCount} / {requiredVideos} videos
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={handleAddModule}
            className="inline-flex items-center justify-center gap-2 rounded-[10px] border border-[#C9A45C] bg-gradient-to-br from-[#C9A45C] to-[#EFE8A8] px-4 py-2 text-xs font-bold text-[#121414] shadow-[0_3px_10px_rgba(201,164,92,0.18)] transition hover:from-[#EFE8A8] hover:to-white"
          >
            <span>+</span>
            <span>Add Module</span>
          </button>
        </div>
      </div>

      {/* Modules List */}
      {modules.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#C9A45C]/45 bg-[#FAF5ED]/75 p-8 text-center">
          <p className="text-sm font-medium text-[#121414]">
            No modules added yet
          </p>

          <p className="mt-1 text-xs text-[#6B6153]">
            Add a module to start building your course lessons and videos.
          </p>

          <button
            type="button"
            onClick={handleAddModule}
            className="mt-4 inline-flex items-center justify-center gap-2 rounded-[10px] border border-[#C9A45C] bg-gradient-to-br from-[#C9A45C] to-[#EFE8A8] px-4 py-2 text-xs font-bold text-[#121414] shadow-[0_3px_10px_rgba(201,164,92,0.18)] transition hover:from-[#EFE8A8] hover:to-white"
          >
            + Add Module
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {modules.map((mod, modIndex) => {
            const isExpanded = expandedModules.includes(mod.clientId);
            const modUploaded = countValidUploadedVideos([mod]);

            return (
              <div
                key={mod.clientId}
                className="overflow-hidden rounded-xl border border-[#C9A45C]/30 bg-white/85 shadow-sm transition-colors"
              >
                {/* Module Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FAF5ED]/80 px-4 py-3">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedModules((prev) =>
                        prev.includes(mod.clientId)
                          ? prev.filter((id) => id !== mod.clientId)
                          : [...prev, mod.clientId],
                      )
                    }
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <svg
                      className={`h-4 w-4 shrink-0 text-[#8A6526] transition-transform duration-200 ${
                        isExpanded ? "rotate-90" : ""
                      }`}
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M9 5l7 7-7 7"
                      />
                    </svg>

                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#C9A45C]/40 bg-[#EFE8A8]/60 text-[11px] font-bold text-[#5D4218]">
                      {String(modIndex + 1).padStart(2, "0")}
                    </span>

                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#121414]">
                        {mod.title}
                      </p>

                      <p className="text-[11px] text-[#6B6153]">
                        {mod.lessons.length}{" "}
                        {mod.lessons.length === 1 ? "Lesson" : "Lessons"} ·{" "}
                        <span className="font-medium text-emerald-700">
                          {modUploaded} Uploaded
                        </span>
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openNewLessonModal(mod.clientId)}
                      className="rounded-lg border border-[#C9A45C]/45 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#5D4218] transition hover:border-[#C9A45C] hover:bg-[#EFE8A8]/50"
                    >
                      + Add Lesson
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setRenamingModuleId(mod.clientId);
                        setRenameText(mod.title);
                      }}
                      className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#6B6153] transition hover:bg-white hover:text-[#121414]"
                    >
                      Rename
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteModule(mod.clientId)}
                      className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-50"
                    >
                      Delete
                    </button>
                  </div>
                </div>

                {/* Inline Rename */}
                {renamingModuleId === mod.clientId && (
                  <div className="border-t border-[#E8D8C5] bg-[#FAF5ED] px-4 py-3 sm:px-5">
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        autoFocus
                        value={renameText}
                        onChange={(e) => setRenameText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleConfirmRename(mod.clientId);
                          }
                        }}
                        className="flex-1 rounded-xl border border-[#C9A45C]/35 bg-white px-3 py-2 text-xs text-[#121414] outline-none focus:border-[#C9A45C]"
                      />

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleConfirmRename(mod.clientId)}
                          className="rounded-[10px] border border-[#C9A45C] bg-gradient-to-br from-[#C9A45C] to-[#EFE8A8] px-3.5 py-2 text-xs font-bold text-[#121414]"
                        >
                          Apply
                        </button>

                        <button
                          type="button"
                          onClick={() => setRenamingModuleId(null)}
                          className="rounded-xl border border-[#C9A45C]/35 bg-white px-3.5 py-2 text-xs font-medium text-[#6B6153] hover:text-[#121414]"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Lessons */}
                {isExpanded && (
                  <div className="border-t border-[#E8D8C5] bg-white/70">
                    {mod.lessons.length === 0 ? (
                      <div className="px-5 py-6 text-center text-xs text-[#6B6153]">
                        No lessons in this module yet. Click{" "}
                        <button
                          type="button"
                          onClick={() => openNewLessonModal(mod.clientId)}
                          className="font-semibold text-[#8A6526] underline"
                        >
                          + Add Lesson
                        </button>{" "}
                        to add a lesson and upload its video.
                      </div>
                    ) : (
                      <div className="divide-y divide-[#E8D8C5]">
                        {mod.lessons.map((lesson, lessonIndex) => {
                          const badge = STATUS_BADGE[lesson.videoStatus];

                          return (
                            <div
                              key={lesson.clientId}
                              className="flex flex-col gap-3 px-4 py-3.5 transition hover:bg-[#FAF5ED]/60 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                            >
                              <div className="flex min-w-0 flex-1 items-start gap-3">
                                <div className="relative aspect-video w-16 shrink-0 overflow-hidden rounded-lg border border-[#C9A45C]/30 bg-[#FAF5ED]">
                                  {lesson.bunnyVideoId ? (
                                    <img
                                      src={
                                        courseImageUrl ||
                                        `/api/admin/videos/${lesson.bunnyVideoId}/thumbnail`
                                      }
                                      alt={lesson.title}
                                      className="h-full w-full object-cover"
                                    />
                                  ) : courseImageUrl ? (
                                    <img
                                      src={courseImageUrl}
                                      alt={lesson.title}
                                      className="h-full w-full object-cover opacity-80"
                                    />
                                  ) : (
                                    <div className="flex h-full w-full items-center justify-center text-xs text-[#C9A45C]">
                                      ✦
                                    </div>
                                  )}
                                </div>

                                <span className="mt-0.5 font-mono text-xs text-[#8A6526]">
                                  {modIndex + 1}.{lessonIndex + 1}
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
                                      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-medium ${badge.pillClass}`}
                                    >
                                      <span
                                        className={`h-1.5 w-1.5 rounded-full ${badge.dotClass}`}
                                      />
                                      {badge.label}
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

                              <div className="flex shrink-0 items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    openEditLessonModal(mod.clientId, lesson)
                                  }
                                  className="rounded-lg border border-[#C9A45C]/45 bg-[#FAF5ED] px-2.5 py-1.5 text-xs font-semibold text-[#5D4218] transition hover:bg-[#EFE8A8]/55"
                                >
                                  {lesson.bunnyVideoId
                                    ? "Edit / Video"
                                    : "Upload Video"}
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDeleteLesson(
                                      mod.clientId,
                                      lesson.clientId,
                                    )
                                  }
                                  className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-50"
                                >
                                  Remove
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {/* Add Module */}
          <button
            type="button"
            onClick={handleAddModule}
            className="w-full rounded-2xl border border-dashed border-[#C9A45C]/50 bg-[#FAF5ED]/75 py-3.5 text-xs font-semibold text-[#5D4218] transition hover:border-[#C9A45C] hover:bg-[#EFE8A8]/45"
          >
            + Add Another Module
          </button>
        </div>
      )}

      {/* Lesson Modal - rendered outside parent using Portal */}
      {mounted &&
        modalModuleClientId &&
        createPortal(
          <div
            className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/25 p-4 backdrop-blur-[2px]"
            onClick={closeModal}
          >
            <div
              className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#C9A45C]/50 bg-[#FFFCF7] p-6 text-[#121414] shadow-[0_25px_80px_rgba(0,0,0,0.35)] sm:p-7"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="flex items-start justify-between gap-3 border-b border-[#E8D8C5] pb-4">
                <div>
                  <h3 className="font-serif text-xl font-semibold text-[#121414]">
                    {editingLessonClientId ? "Edit Lesson" : "Add Lesson"}
                  </h3>

                  <p className="mt-0.5 text-xs text-[#6B6153]">
                    Configure lesson details and upload your lesson video.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeModal}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#C9A45C]/30 bg-[#FAF5ED] text-xs text-[#6B6153] hover:text-[#121414]"
                >
                  ✕
                </button>
              </div>

              {modalError && (
                <div className="mt-4 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                  {modalError}
                </div>
              )}

              <div className="mt-5 space-y-4">
                {/* Lesson Title */}
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#5C5346]">
                    Lesson Title <span className="text-rose-600">*</span>
                  </label>

                  <input
                    autoFocus
                    value={lessonTitle}
                    onChange={(e) => setLessonTitle(e.target.value)}
                    placeholder="e.g. Foundation & Base Techniques"
                    className="w-full rounded-xl border border-[#C9A45C]/30 bg-white px-3.5 py-2.5 text-xs text-[#121414] outline-none placeholder:text-[#8A7F70] focus:border-[#C9A45C] focus:ring-2 focus:ring-[#EFE8A8]/50"
                  />
                </div>

                {/* Description */}
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#5C5346]">
                    Description
                  </label>

                  <textarea
                    rows={2}
                    value={lessonDescription}
                    onChange={(e) => setLessonDescription(e.target.value)}
                    placeholder="Brief summary of this lesson..."
                    className="w-full resize-none rounded-xl border border-[#C9A45C]/30 bg-white p-3 text-xs text-[#121414] outline-none placeholder:text-[#8A7F70] focus:border-[#C9A45C] focus:ring-2 focus:ring-[#EFE8A8]/50"
                  />
                </div>

                {/* Preview Toggle */}
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#C9A45C]/30 bg-[#FAF5ED] px-3.5 py-2.5">
                  <span className="text-xs font-medium text-[#121414]">
                    Allow free preview for this lesson
                  </span>

                  <input
                    type="checkbox"
                    checked={lessonIsPreview}
                    onChange={(e) => setLessonIsPreview(e.target.checked)}
                    className="h-4 w-4 accent-[#C9A45C]"
                  />
                </label>

                {/* Video Upload & Preview */}
                <div className="space-y-3 border-t border-[#E8D8C5] pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[#121414]">
                      Lesson Video
                    </p>

                    <span className="text-[11px] font-medium text-[#8A6526]">
                      {detectingDuration
                        ? "Detecting duration..."
                        : lessonDurationSeconds
                          ? `Duration: ${formatVideoDuration(lessonDurationSeconds)}`
                          : "Duration auto-detected on upload"}
                    </span>
                  </div>

                  {/* Upload Error */}
                  {uploadError && (
                    <div className="flex items-center justify-between rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs font-medium text-rose-800">
                      <span>{uploadError}</span>

                      {selectedFile && (
                        <button
                          type="button"
                          onClick={handleUploadSelectedVideo}
                          className="ml-3 underline hover:text-rose-950"
                        >
                          Retry
                        </button>
                      )}
                    </div>
                  )}

                  {/* Upload Message */}
                  {uploadMessage && !uploadError && (
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
                      {uploadMessage}
                    </div>
                  )}

                  {/* Existing Video */}
                  {lessonVideoId &&
                  (lessonVideoStatus === "READY" ||
                    lessonVideoStatus === "PROCESSING") &&
                  !selectedFile ? (
                    <div className="space-y-3 rounded-xl border border-[#C9A45C]/30 bg-[#FAF5ED] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${STATUS_BADGE[lessonVideoStatus].pillClass}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${STATUS_BADGE[lessonVideoStatus].dotClass}`}
                          />
                          {STATUS_BADGE[lessonVideoStatus].label}
                        </span>

                        <div className="flex items-center gap-2">
                          <label className="cursor-pointer rounded-lg border border-[#C9A45C]/45 bg-white px-2.5 py-1 text-xs font-medium text-[#5D4218] hover:bg-[#EFE8A8]/50">
                            Replace Video
                            <input
                              type="file"
                              accept="video/mp4,video/quicktime,video/webm"
                              onChange={(e) =>
                                handleFileSelect(e.target.files?.[0] ?? null)
                              }
                              className="hidden"
                            />
                          </label>

                          <button
                            type="button"
                            onClick={() => {
                              setLessonVideoId(null);
                              setLessonVideoStatus("NOT_UPLOADED");
                              setEmbedUrl(null);
                              setUploadMessage("");
                            }}
                            className="rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100"
                          >
                            Remove
                          </button>
                        </div>
                      </div>

                      {/* Video Player */}
                      {lessonVideoStatus === "READY" && embedUrl && (
                        <div className="aspect-video overflow-hidden rounded-xl border border-[#C9A45C]/30 bg-black">
                          <iframe
                            src={embedUrl}
                            loading="lazy"
                            referrerPolicy="strict-origin-when-cross-origin"
                            className="h-full w-full border-0"
                            allow="accelerometer;gyroscope;autoplay;encrypted-media;picture-in-picture;"
                            allowFullScreen
                          />
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {/* File Drop */}
                      {!uploading && (
                        <div
                          onDragOver={(e) => {
                            e.preventDefault();
                            setDragOver(true);
                          }}
                          onDragLeave={() => setDragOver(false)}
                          onDrop={(e) => {
                            e.preventDefault();
                            setDragOver(false);
                            const dropped = e.dataTransfer.files?.[0];
                            if (dropped) handleFileSelect(dropped);
                          }}
                          className={`flex flex-col items-center justify-center rounded-xl border border-dashed px-4 py-6 text-center transition ${
                            dragOver
                              ? "border-[#C9A45C] bg-[#EFE8A8]/35"
                              : "border-[#C9A45C]/45 bg-[#FAF5ED] hover:border-[#C9A45C]"
                          }`}
                        >
                          <p className="text-xs text-[#6B6153]">
                            Drag &amp; drop a video file here, or
                          </p>

                          <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] border border-[#C9A45C] bg-gradient-to-br from-[#C9A45C] to-[#EFE8A8] px-4 py-1.5 text-xs font-bold text-[#121414] transition hover:from-[#EFE8A8] hover:to-white">
                            <span>Choose Video</span>

                            <input
                              type="file"
                              accept="video/mp4,video/quicktime,video/webm"
                              onChange={(e) =>
                                handleFileSelect(e.target.files?.[0] ?? null)
                              }
                              className="hidden"
                            />
                          </label>

                          <p className="mt-2 text-[11px] text-[#8A7F70]">
                            MP4, MOV, WebM · Max 500MB
                          </p>
                        </div>
                      )}

                      {/* Selected File */}
                      {selectedFile && (
                        <div className="space-y-3 rounded-xl border border-[#C9A45C]/30 bg-[#FAF5ED] p-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-xs font-medium text-[#121414]">
                                {selectedFile.name}
                              </p>

                              <p className="text-[11px] text-[#6B6153]">
                                {(selectedFile.size / (1024 * 1024)).toFixed(1)}{" "}
                                MB ·{" "}
                                {detectingDuration
                                  ? "Detecting..."
                                  : lessonDurationSeconds
                                    ? formatVideoDuration(lessonDurationSeconds)
                                    : "Duration unavailable"}
                              </p>
                            </div>

                            {!uploading && (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={handleUploadSelectedVideo}
                                  className="rounded-[10px] border border-[#C9A45C] bg-gradient-to-br from-[#C9A45C] to-[#EFE8A8] px-3.5 py-1.5 text-xs font-bold text-[#121414]"
                                >
                                  Upload Video
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleFileSelect(null)}
                                  className="rounded-xl border border-[#C9A45C]/35 bg-white px-2.5 py-1.5 text-xs font-medium text-[#6B6153]"
                                >
                                  Cancel
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Local Video Preview */}
                          {localPreviewUrl && !uploading && (
                            <video
                              src={localPreviewUrl}
                              poster={courseImageUrl || undefined}
                              controls
                              controlsList="nodownload"
                              disablePictureInPicture
                              onContextMenu={(e) => e.preventDefault()}
                              className="aspect-video w-full rounded-lg border border-[#C9A45C]/30 bg-black"
                            />
                          )}

                          {/* Upload Progress */}
                          {uploading && (
                            <div className="space-y-1.5">
                              <div className="h-2 w-full overflow-hidden rounded-full bg-[#E8D8C5]">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-[#C9A45C] to-emerald-500 transition-all duration-300"
                                  style={{ width: `${uploadProgress}%` }}
                                />
                              </div>

                              <p className="text-[11px] text-[#6B6153]">
                                {uploadProgress}% uploaded
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Modal Footer */}
              <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-[#E8D8C5] pt-4">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-xl border border-[#C9A45C]/40 bg-[#FAF5ED] px-4 py-2 text-xs font-semibold text-[#121414] hover:bg-[#EFE8A8]/50"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  disabled={uploading}
                  onClick={handleSaveLessonInState}
                  className="rounded-[10px] border border-[#C9A45C] bg-gradient-to-br from-[#C9A45C] to-[#EFE8A8] px-5 py-2 text-xs font-bold text-[#121414] shadow-[0_3px_10px_rgba(201,164,92,0.18)] transition hover:from-[#EFE8A8] hover:to-white disabled:opacity-50"
                >
                  {editingLessonClientId ? "Update Lesson" : "Save Lesson"}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </section>
  );
}
