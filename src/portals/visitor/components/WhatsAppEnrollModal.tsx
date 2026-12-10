"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  CheckCircle2,
  Clock3,
  Copy,
  MessageCircle,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { api } from "@/shared/utils/client";

export type EnrollableCourse = {
  id: number;
  name: string;
  courseCode: string | null;
  days: number;
  price: number;
};

export type EnrollStudentInfo = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
};

type SubmittedResult = {
  request: {
    id: number;
    referenceCode: string;
    studentName: string;
    studentEmail: string;
    studentPhone: string;
    totalAmount: number;
  };
  items: {
    id: number;
    courseId: number;
    courseTitle: string;
    courseCode: string | null;
    durationDays: number;
    price: number;
  }[];
  whatsappMessage: string;
  whatsappUrl: string | null;
  whatsappConfigured: boolean;
};

export default function WhatsAppEnrollModal({
  open,
  onClose,
  primaryCourse,
  otherEligibleCourses = [],
  student = null,
}: {
  open: boolean;
  onClose: () => void;
  primaryCourse: EnrollableCourse;
  otherEligibleCourses?: EnrollableCourse[];
  student?: EnrollStudentInfo | null;
}) {
  const [mounted, setMounted] = useState(false);
  const [selectedCourses, setSelectedCourses] = useState<EnrollableCourse[]>([
    primaryCourse,
  ]);
  const [exploring, setExploring] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [name, setName] = useState(student?.name ?? "");
  const [email, setEmail] = useState(student?.email ?? "");
  const [phone, setPhone] = useState(student?.phone ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<SubmittedResult | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    setSelectedCourses([primaryCourse]);
    setExploring(false);
    setSearchQuery("");
    setName(student?.name ?? "");
    setEmail(student?.email ?? "");
    setPhone(student?.phone ?? "");
    setErr(null);
    setSubmitted(null);
    setCopied(false);
  }, [open, primaryCourse, student]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, busy, onClose]);

  const selectedIds = useMemo(
    () => new Set(selectedCourses.map((c) => c.id)),
    [selectedCourses],
  );

  const availableToAdd = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return otherEligibleCourses.filter((c) => {
      if (selectedIds.has(c.id)) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.courseCode ?? "").toLowerCase().includes(q)
      );
    });
  }, [otherEligibleCourses, selectedIds, searchQuery]);

  const hasOtherEligibleCourses = otherEligibleCourses.length > 0;
  const totalAmount = selectedCourses.reduce((sum, c) => sum + c.price, 0);

  const validEmail = /^\S+@\S+\.\S+$/.test(email.trim());
  const phoneDigits = phone.replace(/\D/g, "");
  const validPhone = phoneDigits.length >= 8 && phoneDigits.length <= 15;
  const validForm =
    selectedCourses.length >= 1 &&
    name.trim().length >= 2 &&
    validEmail &&
    validPhone;

  const addCourse = (course: EnrollableCourse) => {
    setSelectedCourses((prev) =>
      prev.some((c) => c.id === course.id) ? prev : [...prev, course],
    );
  };

  const removeCourse = (courseId: number) => {
    setSelectedCourses((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((c) => c.id !== courseId);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validForm || busy) return;

    setBusy(true);
    setErr(null);
    try {
      const res = await api<SubmittedResult>("/api/enrollment-requests", "POST", {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        courseIds: selectedCourses.map((c) => c.id),
      });
      setSubmitted(res);
      if (res.whatsappUrl) {
        window.open(res.whatsappUrl, "_blank", "noopener,noreferrer");
      }
    } catch (error: any) {
      setErr(error?.message || "Could not submit your enrollment request.");
    } finally {
      setBusy(false);
    }
  };

  const copyMessage = async () => {
    if (!submitted) return;
    try {
      await navigator.clipboard.writeText(submitted.whatsappMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setErr("Could not copy message. Please select and copy it manually.");
    }
  };

  if (!open || !mounted) return null;

  const inputClass =
    "w-full rounded-xl border border-[#E5D6BC] bg-white px-3.5 py-2.5 text-sm text-[#211C17] placeholder:text-[#968875] outline-none transition focus:border-[#C9A45C] focus:ring-2 focus:ring-[#C9A45C]/20";
  const labelClass =
    "mb-1.5 block text-xs font-semibold tracking-wide text-[#716758]";

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto bg-[#211C17]/60 p-4 backdrop-blur-[6px]"
      onClick={() => !busy && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="wa-enroll-title"
        className="relative my-auto max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-[#C9A45C]/45 bg-[#FAF5ED] p-6 text-[#211C17] shadow-[0_24px_60px_rgba(33,28,23,0.28)] sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#B17A32]">
              KBC Salon Academy
            </p>
            <h3
              id="wa-enroll-title"
              className="mt-1 font-serif text-2xl font-semibold tracking-tight text-[#211C17]"
            >
              {submitted ? "Enrollment Request Ready" : "Course Enrollment Request"}
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close enrollment"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E5D6BC] bg-white text-[#716758] transition hover:bg-[#F0E4D2] hover:text-[#211C17] disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!submitted ? (
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Selected Courses */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#716758]">
                  Selected Course{selectedCourses.length > 1 ? "s" : ""} (
                  {selectedCourses.length})
                </span>
                {hasOtherEligibleCourses && (
                  <button
                    type="button"
                    onClick={() => setExploring((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#C9A45C]/50 bg-white px-3 py-1 text-xs font-semibold text-[#9A742B] transition hover:bg-[#F4E8D2]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {exploring ? "Hide Other Courses" : "Explore Other Courses"}
                  </button>
                )}
              </div>

              <div className="space-y-2.5">
                {selectedCourses.map((course, idx) => (
                  <div
                    key={course.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[#E5D6BC] bg-white p-3.5 shadow-sm"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold text-[#211C17]">
                          {course.name}
                        </p>
                        {course.courseCode && (
                          <span className="rounded-md bg-[#F4E8D2] px-2 py-0.5 text-[10px] font-semibold text-[#8C6A27]">
                            {course.courseCode}
                          </span>
                        )}
                        {idx === 0 && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-[#C9A45C]/40 bg-[#FAF5ED] px-2 py-0.5 text-[10px] font-medium text-[#795936]">
                            <Sparkles className="h-2.5 w-2.5" />
                            Selected
                          </span>
                        )}
                      </div>

                      <div className="mt-1 flex items-center gap-3 text-xs text-[#716758]">
                        <span className="inline-flex items-center gap-1">
                          <Clock3 className="h-3 w-3 text-[#B17A32]" />
                          {course.days === 1 ? "1 Day" : `${course.days} Days`}
                        </span>
                        <span>•</span>
                        <span className="font-semibold text-[#211C17]">
                          ₹{course.price.toLocaleString("en-IN")}
                        </span>
                      </div>
                    </div>

                    {selectedCourses.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeCourse(course.id)}
                        aria-label={`Remove ${course.name}`}
                        className="rounded-xl border border-[#E5D6BC] p-2 text-[#716758] transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {/* Explore Other Courses Drawer */}
              {exploring && hasOtherEligibleCourses && (
                <div className="mt-3 rounded-2xl border border-[#C9A45C]/40 bg-white/95 p-3.5">
                  <div className="relative mb-2.5">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#968875]" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search courses by name or code..."
                      className="w-full rounded-xl border border-[#E5D6BC] bg-[#FAF5ED] py-2 pl-9 pr-3 text-xs text-[#211C17] outline-none focus:border-[#C9A45C]"
                    />
                  </div>

                  {availableToAdd.length > 0 ? (
                    <div className="max-h-44 space-y-2 overflow-y-auto pr-1">
                      {availableToAdd.map((course) => (
                        <div
                          key={course.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-[#EFE5D5] bg-[#FAF5ED]/60 px-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-[#211C17]">
                              {course.name}
                            </p>
                            <p className="text-[11px] text-[#716758]">
                              {course.courseCode ? `${course.courseCode} · ` : ""}
                              {course.days === 1 ? "1 Day" : `${course.days} Days`} · ₹
                              {course.price.toLocaleString("en-IN")}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => addCourse(course)}
                            className="shrink-0 rounded-lg bg-[#24221C] px-2.5 py-1.5 text-[11px] font-semibold text-[#F5E8C8] transition hover:bg-[#A77B32] hover:text-white"
                          >
                            + Add
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="py-2 text-center text-xs text-[#716758]">
                      All available courses are already selected.
                    </p>
                  )}
                </div>
              )}

              {/* Total */}
              <div className="mt-3 flex items-center justify-between rounded-2xl border border-[#C9A45C]/35 bg-[#F4E8D2]/55 px-4 py-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#715528]">
                  Total Course Fee
                </span>
                <span className="font-serif text-xl font-bold text-[#211C17]">
                  ₹{totalAmount.toLocaleString("en-IN")}
                </span>
              </div>
            </div>

            {/* Student Details */}
            <div className="space-y-3 border-t border-[#E5D6BC] pt-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#716758]">
                Your Contact Details
              </p>

              <div>
                <label htmlFor="wa-name" className={labelClass}>
                  Full Name
                </label>
                <input
                  id="wa-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your full name"
                  className={inputClass}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="wa-phone" className={labelClass}>
                    WhatsApp / Mobile Number
                  </label>
                  <input
                    id="wa-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. 9876543210"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="wa-email" className={labelClass}>
                    Email Address
                  </label>
                  <input
                    id="wa-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className={inputClass}
                  />
                </div>
              </div>
            </div>

            {err && (
              <div
                role="alert"
                className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs leading-relaxed text-red-800"
              >
                {err}
              </div>
            )}

            <button
              type="submit"
              disabled={!validForm || busy}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#24221C] px-5 py-3.5 text-sm font-semibold text-[#F5E8C8] shadow-sm transition hover:bg-[#A77B32] hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              <MessageCircle className="h-4 w-4" />
              {busy ? "Creating Request…" : "Continue to WhatsApp"}
            </button>

            <p className="text-center text-[11px] leading-relaxed text-[#777064]">
              Your enrollment reference will be generated and pre-filled in WhatsApp.
              Our team will share payment QR details to complete enrollment.
            </p>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
              <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-700" />
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                  Reference Number
                </p>
                <p className="font-mono text-lg font-bold">
                  {submitted.request.referenceCode}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E5D6BC] bg-white p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#716758]">
                Requested Courses ({submitted.items.length})
              </p>
              <ul className="mt-2 space-y-1.5 text-sm">
                {submitted.items.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2"
                  >
                    <span className="truncate font-medium text-[#211C17]">
                      {item.courseTitle}
                      {item.courseCode ? ` (${item.courseCode})` : ""}
                    </span>
                    <span className="shrink-0 font-semibold text-[#B17A32]">
                      ₹{item.price.toLocaleString("en-IN")}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex items-center justify-between border-t border-[#EFE5D5] pt-2.5 text-sm font-bold">
                <span>Total Amount</span>
                <span>
                  ₹{submitted.request.totalAmount.toLocaleString("en-IN")}
                </span>
              </div>
            </div>

            {submitted.whatsappUrl ? (
              <a
                href={submitted.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#25D366] px-5 py-3.5 text-sm font-bold text-[#0F2417] shadow-sm transition hover:brightness-95"
              >
                <MessageCircle className="h-4 w-4" />
                Open WhatsApp to Send Request
              </a>
            ) : (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                The academy WhatsApp number is not configured yet. Copy the
                enrollment message below and send it to KBC Salon Academy.
              </div>
            )}

            <button
              type="button"
              onClick={copyMessage}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[#E5D6BC] bg-white px-4 py-3 text-xs font-semibold text-[#211C17] transition hover:bg-[#F4E8D2]"
            >
              <Copy className="h-3.5 w-3.5" />
              {copied ? "Copied Request Message!" : "Copy Request Message"}
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
