"use client";

import { useState } from "react";
import { FileUp, Loader2, Upload, X } from "lucide-react";
import {
  uploadAdminCertificate,
  type AdminCertificateItem,
  type AdminCourseOption,
  type AdminStudentOption,
} from "@/portals/admin/services/certificates/adminCertificateClient";
import StudentSearchPicker from "./StudentSearchPicker";

type UploadCertificateModalProps = {
  open: boolean;
  courses: AdminCourseOption[];
  onClose: () => void;
  onUploaded: (cert: AdminCertificateItem) => void;
};

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
]);

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function todayInputValue(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function UploadCertificateModal({
  open,
  courses,
  onClose,
  onUploaded,
}: UploadCertificateModalProps) {
  const [selectedStudent, setSelectedStudent] =
    useState<AdminStudentOption | null>(null);
  const [studentName, setStudentName] = useState("");
  const [courseId, setCourseId] = useState("");
  const [courseTitle, setCourseTitle] = useState("");
  const [certificateNumber, setCertificateNumber] = useState("");
  const [issuedAt, setIssuedAt] = useState(todayInputValue());
  const [expiresAt, setExpiresAt] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSelectStudent = (student: AdminStudentOption) => {
    setSelectedStudent(student);
    setStudentName(student.name);
    setError(null);
  };

  const handleCourseChange = (val: string) => {
    setCourseId(val);
    if (val) {
      const found = courses.find((c) => String(c.id) === val);
      if (found && !courseTitle.trim()) {
        setCourseTitle(found.title);
      }
    }
  };

  const handleFileChange = (selected: File | null) => {
    setError(null);
    if (!selected) {
      setFile(null);
      return;
    }

    const ext = selected.name.split(".").pop()?.toLowerCase() || "";
    const extAllowed = ["pdf", "png", "jpg", "jpeg", "webp"].includes(ext);
    const typeAllowed = !selected.type || ALLOWED_MIME_TYPES.has(selected.type);

    if (!extAllowed || !typeAllowed) {
      setError("Only PDF, PNG, JPEG, and WebP files are supported.");
      setFile(null);
      return;
    }

    if (selected.size === 0) {
      setError("Selected file is empty.");
      setFile(null);
      return;
    }

    if (selected.size > MAX_FILE_BYTES) {
      setError("File size must not exceed 10 MB.");
      setFile(null);
      return;
    }

    setFile(selected);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) {
      setError("Please select an existing student.");
      return;
    }
    if (!studentName.trim()) {
      setError("Student display name is required.");
      return;
    }
    if (!courseTitle.trim()) {
      setError("Certificate title is required.");
      return;
    }
    if (!file) {
      setError("Please select a certificate PDF or image file.");
      return;
    }
    if (issuedAt && expiresAt && new Date(expiresAt) <= new Date(issuedAt)) {
      setError("Expiry date must be after the issue date.");
      return;
    }

    setUploading(true);
    setError(null);
    try {
      const uploaded = await uploadAdminCertificate({
        userId: selectedStudent.id,
        courseId: courseId ? Number(courseId) : null,
        courseTitle: courseTitle.trim(),
        studentName: studentName.trim(),
        certificateNumber: certificateNumber.trim() || undefined,
        issuedAt: issuedAt ? `${issuedAt}T00:00:00.000Z` : undefined,
        expiresAt: expiresAt ? `${expiresAt}T23:59:59.000Z` : null,
        subtitle: subtitle.trim() || undefined,
        notes: notes.trim() || undefined,
        file,
      });
      onUploaded(uploaded);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to upload certificate.",
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#171714]/55 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-cert-title"
    >
      <form
        onSubmit={handleSubmit}
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-[24px] border border-[#C5A052]/45 bg-[#FFFCF8] text-[#171714] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#EFE6D8] bg-[#FAF5ED] px-6 py-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#9A742B]">
              Private Document Upload
            </p>
            <h2
              id="upload-cert-title"
              className="font-serif text-2xl font-semibold text-[#171714]"
            >
              Upload Certificate
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-2 text-[#6B6255] transition hover:bg-[#EFE4CE] hover:text-[#171714]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800"
            >
              {error}
            </div>
          )}

          <StudentSearchPicker
            selectedStudent={selectedStudent}
            onSelect={handleSelectStudent}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-[#7D7364]">
                Student Display Name <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="Student name"
                className="w-full rounded-xl border border-[#DFD2BE] bg-white px-3.5 py-2.5 text-sm focus:border-[#C5A052] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-[#7D7364]">
                Certificate Title <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={courseTitle}
                onChange={(e) => setCourseTitle(e.target.value)}
                placeholder="e.g. Advanced Hair Styling Diploma"
                className="w-full rounded-xl border border-[#DFD2BE] bg-white px-3.5 py-2.5 text-sm focus:border-[#C5A052] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-[#7D7364]">
                Linked Course (Optional)
              </label>
              <select
                value={courseId}
                onChange={(e) => handleCourseChange(e.target.value)}
                className="w-full rounded-xl border border-[#DFD2BE] bg-white px-3.5 py-2.5 text-sm focus:border-[#C5A052] focus:outline-none"
              >
                <option value="">No linked course (Standalone)</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-[#7D7364]">
                Certificate Number (Optional)
              </label>
              <input
                type="text"
                value={certificateNumber}
                onChange={(e) => setCertificateNumber(e.target.value)}
                placeholder="Auto-generated if left blank"
                className="w-full rounded-xl border border-[#DFD2BE] bg-white px-3.5 py-2.5 text-sm focus:border-[#C5A052] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-[#7D7364]">
                Issue Date <span className="text-rose-600">*</span>
              </label>
              <input
                type="date"
                value={issuedAt}
                onChange={(e) => setIssuedAt(e.target.value)}
                className="w-full rounded-xl border border-[#DFD2BE] bg-white px-3.5 py-2.5 text-sm focus:border-[#C5A052] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-[#7D7364]">
                Expiry Date (Optional)
              </label>
              <input
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="w-full rounded-xl border border-[#DFD2BE] bg-white px-3.5 py-2.5 text-sm focus:border-[#C5A052] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-[#7D7364]">
                Subtitle (Optional)
              </label>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="Optional distinction note"
                className="w-full rounded-xl border border-[#DFD2BE] bg-white px-3.5 py-2.5 text-sm focus:border-[#C5A052] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-[#7D7364]">
                Admin Notes (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Internal notes"
                className="w-full rounded-xl border border-[#DFD2BE] bg-white px-3.5 py-2.5 text-sm focus:border-[#C5A052] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-[#7D7364]">
              Certificate File (PDF, PNG, JPEG, WebP · Max 10 MB){" "}
              <span className="text-rose-600">*</span>
            </label>
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#C5A052]/55 bg-[#FAF5ED]/70 px-6 py-6 text-center transition hover:border-[#C5A052] hover:bg-[#FAF5ED]">
              <FileUp className="h-7 w-7 text-[#9A742B]" />
              <span className="mt-2 text-sm font-semibold text-[#171714]">
                {file ? file.name : "Click to choose certificate file"}
              </span>
              <span className="mt-1 text-xs text-[#7D7364]">
                {file
                  ? `${formatFileSize(file.size)} · Stored privately (authenticated access only)`
                  : "Supports PDF, PNG, JPG/JPEG, and WebP up to 10 MB"}
              </span>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
              />
            </label>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-[#EFE6D8] bg-[#FAF5ED] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={uploading}
            className="rounded-xl border border-[#DFD2BE] bg-white px-4 py-2.5 text-xs font-semibold text-[#171714] transition hover:bg-[#EFE4CE]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={uploading}
            className="inline-flex items-center gap-2 rounded-xl bg-[#171714] px-5 py-2.5 text-xs font-semibold text-[#FAF5ED] transition hover:bg-[#C5A052] hover:text-[#171714] disabled:opacity-60"
          >
            {uploading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Uploading & Assigning...
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" />
                Upload & Assign
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
