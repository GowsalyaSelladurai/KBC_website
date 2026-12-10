"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, Eye, Loader2, Sparkles, X } from "lucide-react";
import {
  createGeneratedCertificate,
  previewGeneratedCertificatePdf,
  type AdminCertificateItem,
  type AdminCourseOption,
  type AdminStudentOption,
} from "@/portals/admin/services/certificates/adminCertificateClient";
import StudentSearchPicker from "./StudentSearchPicker";

type CreateCertificateModalProps = {
  open: boolean;
  courses: AdminCourseOption[];
  onClose: () => void;
  onCreated: (cert: AdminCertificateItem) => void;
};

function todayInputValue(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function CreateCertificateModal({
  open,
  courses,
  onClose,
  onCreated,
}: CreateCertificateModalProps) {
  const [selectedStudent, setSelectedStudent] =
    useState<AdminStudentOption | null>(null);
  const [studentName, setStudentName] = useState("");
  const [courseId, setCourseId] = useState<string>("");
  const [courseTitle, setCourseTitle] = useState("");
  const [certificateNumber, setCertificateNumber] = useState("");
  const [issuedAt, setIssuedAt] = useState(todayInputValue());
  const [expiresAt, setExpiresAt] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [notes, setNotes] = useState("");

  const [step, setStep] = useState<"edit" | "preview">("edit");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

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

  const validateForm = (): string | null => {
    if (!selectedStudent) return "Please select an existing student.";
    if (!studentName.trim()) return "Student display name is required.";
    if (!courseTitle.trim()) return "Certificate title is required.";
    if (issuedAt && expiresAt && new Date(expiresAt) <= new Date(issuedAt)) {
      return "Expiry date must be after the issue date.";
    }
    return null;
  };

  const handlePreview = async () => {
    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setPreviewLoading(true);
    setError(null);
    try {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      const url = await previewGeneratedCertificatePdf({
        studentName: studentName.trim(),
        courseTitle: courseTitle.trim(),
        certificateNumber: certificateNumber.trim() || undefined,
        issuedAt: issuedAt ? `${issuedAt}T00:00:00.000Z` : undefined,
      });
      setPreviewUrl(url);
      setStep("preview");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to preview certificate.",
      );
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleSave = async () => {
    const validationError = validateForm();
    if (validationError || !selectedStudent) {
      setError(validationError || "Please select a student.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const created = await createGeneratedCertificate({
        userId: selectedStudent.id,
        courseId: courseId ? Number(courseId) : null,
        courseTitle: courseTitle.trim(),
        studentName: studentName.trim(),
        certificateNumber: certificateNumber.trim() || undefined,
        issuedAt: issuedAt ? `${issuedAt}T00:00:00.000Z` : undefined,
        expiresAt: expiresAt ? `${expiresAt}T23:59:59.000Z` : null,
        subtitle: subtitle.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      onCreated(created);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to assign certificate.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#171714]/55 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-cert-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-[24px] border border-[#C5A052]/45 bg-[#FFFCF8] text-[#171714] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#EFE6D8] bg-[#FAF5ED] px-6 py-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#9A742B]">
              Manual Generation
            </p>
            <h2
              id="create-cert-title"
              className="font-serif text-2xl font-semibold text-[#171714]"
            >
              {step === "edit"
                ? "Create Certificate"
                : "Preview Generated Certificate"}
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

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {error && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800"
            >
              {error}
            </div>
          )}

          {step === "edit" ? (
            <div className="space-y-5">
              <StudentSearchPicker
                selectedStudent={selectedStudent}
                onSelect={handleSelectStudent}
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-[#7D7364]">
                    Student Display Name{" "}
                    <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="Name printed on certificate"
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
                    placeholder="e.g. Professional Bridal Makeup"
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

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-[#7D7364]">
                  Subtitle / Distinction (Optional)
                </label>
                <input
                  type="text"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="e.g. Awarded with Honours"
                  className="w-full rounded-xl border border-[#DFD2BE] bg-white px-3.5 py-2.5 text-sm focus:border-[#C5A052] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-[#7D7364]">
                  Admin Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Internal notes for this certificate..."
                  className="w-full rounded-xl border border-[#DFD2BE] bg-white px-3.5 py-2.5 text-sm focus:border-[#C5A052] focus:outline-none"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {previewUrl && (
                <iframe
                  src={previewUrl}
                  title="Certificate PDF Preview"
                  className="h-[58vh] w-full rounded-2xl border border-[#DFD2BE] bg-[#F5F0E8]"
                />
              )}
              <p className="text-xs text-[#6B6255]">
                Review the generated layout above. Click{" "}
                <strong>Back to Edit</strong> to adjust details, or{" "}
                <strong>Assign Certificate</strong> to issue it to{" "}
                <strong>{selectedStudent?.name}</strong>.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EFE6D8] bg-[#FAF5ED] px-6 py-4">
          {step === "preview" ? (
            <button
              type="button"
              onClick={() => setStep("edit")}
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl border border-[#DFD2BE] bg-white px-4 py-2.5 text-xs font-semibold text-[#171714] transition hover:bg-[#EFE4CE]"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Edit
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              disabled={previewLoading || saving}
              className="rounded-xl border border-[#DFD2BE] bg-white px-4 py-2.5 text-xs font-semibold text-[#171714] transition hover:bg-[#EFE4CE]"
            >
              Cancel
            </button>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            {step === "edit" && (
              <button
                type="button"
                onClick={handlePreview}
                disabled={previewLoading || saving}
                className="inline-flex items-center gap-2 rounded-xl border border-[#C5A052] bg-white px-4 py-2.5 text-xs font-semibold text-[#171714] transition hover:bg-[#EFE4CE] disabled:opacity-60"
              >
                {previewLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Generating Preview...
                  </>
                ) : (
                  <>
                    <Eye className="h-4 w-4" />
                    Preview PDF
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={handleSave}
              disabled={saving || previewLoading}
              className="inline-flex items-center gap-2 rounded-xl bg-[#171714] px-5 py-2.5 text-xs font-semibold text-[#FAF5ED] transition hover:bg-[#C5A052] hover:text-[#171714] disabled:opacity-60"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Assigning...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Assign Certificate
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
