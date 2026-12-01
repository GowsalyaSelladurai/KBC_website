"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

interface DeleteCourseModalProps {
  courseId: string;
  courseTitle: string;
  onClose: () => void;
  onDeleted: () => void;
}

export default function DeleteCourseModal({
  courseId,
  courseTitle,
  onClose,
  onDeleted,
}: DeleteCourseModalProps) {
  const [mounted, setMounted] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setMounted(true);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !deleting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [deleting, onClose]);

  async function handleConfirmDelete() {
    if (deleting) return;
    setDeleting(true);
    setError("");

    try {
      const response = await fetch(`/api/admin/courses/${courseId}`, {
        method: "DELETE",
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Failed to delete course.");
      }

      onDeleted();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete course.",
      );
      setDeleting(false);
    }
  }

  if (!mounted) return null;

  return createPortal(
    <div
      className="animate-kbc-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[#121414]/60 p-4 backdrop-blur-[5px]"
      onClick={() => !deleting && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-course-title"
    >
      <div
        className="animate-kbc-modal max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-[20px] border border-[#C9A45C] bg-white p-6 text-[#121414] shadow-[0_20px_60px_rgba(18,20,20,0.25),0_0_22px_rgba(201,164,92,0.18)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-rose-300 bg-rose-50 text-base text-rose-700">
            !
          </div>
          <div>
            <h3
              id="delete-course-title"
              className="font-serif text-[22px] font-semibold text-[#242018]"
            >
              Delete Course?
            </h3>
            <p className="mt-1 text-xs text-[#777064]">
              This action cannot be undone.
            </p>
          </div>
        </div>

        <p className="rounded-[9px] border border-[#C9A45C]/45 bg-[#FAF5ED] p-3.5 text-xs leading-relaxed text-[#777064]">
          Are you sure you want to delete{" "}
          <span className="font-semibold text-[#121414]">
            &ldquo;{courseTitle}&rdquo;
          </span>
          ? All modules, lessons, and learning outcomes in this course will be
          removed.
        </p>

        {error && (
          <div className="rounded-[9px] border border-rose-300 bg-rose-50 p-3 text-xs font-medium text-rose-800">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={deleting}
            onClick={onClose}
            className="rounded-[9px] border border-[#C9A45C]/55 bg-white px-4 py-2 text-xs font-semibold text-[#765A2A] transition hover:border-[#C9A45C] hover:bg-[#FAF5ED] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={handleConfirmDelete}
            className="rounded-[10px] border border-rose-700 bg-rose-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-50"
          >
            {deleting ? "Deleting..." : "Delete Course"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
