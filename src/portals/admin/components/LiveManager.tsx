"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";

/* ================================================================== */
/* Types                                                               */
/* ================================================================== */

type Frequency = "ONE_TIME" | "WEEKLY" | "MONTHLY_TWICE" | "CUSTOM_DAYS";

type Recording = {
  id: number;
  title: string;
  status: string;
  visibility: "PRIVATE" | "PUBLISHED";
  publishedAt?: string | null;
  course?: { id: number; name: string } | null;
  session?: { scheduledAt: string } | null;
};

type Session = {
  id: number;
  publicId: string;
  title: string;
  scheduledAt: string;
  durationMinutes: number;
  status: string;
  roomName: string;
  recordings: Recording[];
};

type LiveClass = {
  id: number;
  publicId: string; // Permanent series meeting URL ID
  title: string;
  description?: string | null;
  frequency: Frequency;
  startsOn: string;
  endsOn?: string | null;
  startTimeMinutes: number;
  durationMinutes: number;
  weeklyDayOfWeek?: number | null;
  monthlyFirstDay?: number | null;
  monthlySecondDay?: number | null;
  customWeekdays?: number[];
  isActive: boolean;
  course?: { id: number; name: string } | null;
  sessions: Session[];
};

type CourseOption = { id: number; name: string };

type ConfirmState = {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
} | null;

/* ================================================================== */
/* Constants & helpers                                                 */
/* ================================================================== */

const weekdays = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const monthlyDays = Array.from({ length: 31 }, (_, i) => i + 1);

const frequencyOptions: {
  value: Frequency;
  title: string;
  detail: string;
  icon: string;
}[] = [
  { value: "ONE_TIME", title: "One-time", detail: "A single class", icon: "◷" },
  { value: "WEEKLY", title: "Weekly", detail: "Repeats every week", icon: "▦" },
  {
    value: "MONTHLY_TWICE",
    title: "Monthly twice",
    detail: "Two dates every month",
    icon: "◫",
  },
  {
    value: "CUSTOM_DAYS",
    title: "Custom days",
    detail: "Choose your own weekdays",
    icon: "▧",
  },
];

function getOrdinal(day: number) {
  if (day >= 11 && day <= 13) return "th";
  switch (day % 10) {
    case 1:
      return "st";
    case 2:
      return "nd";
    case 3:
      return "rd";
    default:
      return "th";
  }
}

function getFrequencyLabel(frequency: Frequency) {
  if (frequency === "ONE_TIME") return "One-time";
  if (frequency === "WEEKLY") return "Weekly";
  if (frequency === "MONTHLY_TWICE") return "Monthly twice";
  return "Custom days";
}

function getScheduleDetails(item: LiveClass) {
  if (item.frequency === "ONE_TIME") return "One-time class";

  if (item.frequency === "WEEKLY") {
    return `Every ${weekdays[item.weeklyDayOfWeek ?? 0]}`;
  }

  if (item.frequency === "CUSTOM_DAYS") {
    const selectedDays = (item.customWeekdays ?? [])
      .filter((day) => Number.isInteger(day) && day >= 0 && day <= 6)
      .sort((a, b) => a - b)
      .map((day) => weekdays[day]);

    return selectedDays.length
      ? `Every ${selectedDays.join(", ")}`
      : "Custom days";
  }

  const first = item.monthlyFirstDay ?? 0;
  const second = item.monthlySecondDay ?? 0;

  return `Monthly on ${first}${getOrdinal(first)} and ${second}${getOrdinal(second)}`;
}

function formatDate(value?: string | null) {
  if (!value) return "Date to be announced";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}

// Permanent URL is generated from the LiveClassSeries publicId.
function getMeetingUrl(publicId: string) {
  if (typeof window === "undefined" || !publicId) return "";
  return `${window.location.origin}/live/${encodeURIComponent(publicId)}`;
}

// Clipboard API needs HTTPS; fall back for plain-http intranets / older browsers.
async function copyText(text: string) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.cssText = "position:fixed;top:0;left:0;opacity:0;";
  document.body.appendChild(area);
  area.select();
  area.setSelectionRange(0, text.length);
  const ok = document.execCommand("copy");
  document.body.removeChild(area);

  if (!ok) throw new Error("copy failed");
}

/* ================================================================== */
/* Clock time picker                                                   */
/* ================================================================== */

const pad2 = (n: number) => String(n).padStart(2, "0");

function parseTime(value: string) {
  const [h, m] = (value || "").split(":").map(Number);
  const h24 = Number.isFinite(h) ? h : 10;
  const minute = Number.isFinite(m) ? m : 0;
  return {
    hour12: h24 % 12 === 0 ? 12 : h24 % 12,
    minute,
    pm: h24 >= 12,
  };
}

function formatTimeDisplay(value: string) {
  if (!value) return "Select time";
  const { hour12, minute, pm } = parseTime(value);
  return `${hour12}:${pad2(minute)} ${pm ? "PM" : "AM"}`;
}

const CLOCK_CENTER = 120;
const CLOCK_RADIUS = 88;

function ClockTimePicker({
  value,
  onChange,
  className = "",
}: {
  /** 24-hour "HH:MM" (same format as <input type="time">) */
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"hour" | "minute">("hour");
  const [hour12, setHour12] = useState(10);
  const [minute, setMinute] = useState(0);
  const [pm, setPm] = useState(false);

  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);

  const openPicker = () => {
    const p = parseTime(value);
    setHour12(p.hour12);
    setMinute(p.minute);
    setPm(p.pm);
    setMode("hour");
    setOpen(true);
  };

  const close = () => setOpen(false);

  const confirm = () => {
    const h24 = (hour12 % 12) + (pm ? 12 : 0);
    onChange(`${pad2(h24)}:${pad2(minute)}`);
    close();
  };

  // Escape closes; page scroll is locked while the picker is open
  useEffect(() => {
    if (!open) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);

    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return;

    const rect = svg.getBoundingClientRect();
    const x = e.clientX - (rect.left + rect.width / 2);
    const y = e.clientY - (rect.top + rect.height / 2);

    let deg = (Math.atan2(x, -y) * 180) / Math.PI;
    if (deg < 0) deg += 360;

    if (mode === "hour") {
      const h = Math.round(deg / 30) % 12;
      setHour12(h === 0 ? 12 : h);
    } else {
      setMinute(Math.round(deg / 6) % 60);
    }
  };

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    dragging.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    pick(e);
  };

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragging.current) pick(e);
  };

  const onPointerUp = () => {
    dragging.current = false;
    if (mode === "hour") setMode("minute"); // auto-advance to minutes
  };

  const angle = mode === "hour" ? (hour12 % 12) * 30 : minute * 6;
  const rad = (angle * Math.PI) / 180;
  const tipX = CLOCK_CENTER + CLOCK_RADIUS * Math.sin(rad);
  const tipY = CLOCK_CENTER - CLOCK_RADIUS * Math.cos(rad);

  const labels =
    mode === "hour"
      ? Array.from({ length: 12 }, (_, i) => ({
          text: String(i === 0 ? 12 : i),
          deg: i * 30,
          active: (i === 0 ? 12 : i) === hour12,
        }))
      : Array.from({ length: 12 }, (_, i) => ({
          text: pad2(i * 5),
          deg: i * 30,
          active: i * 5 === minute,
        }));

  const segment = (active: boolean) =>
    `rounded-xl px-2 py-1 font-serif text-3xl tabular-nums leading-none transition min-[380px]:px-2.5 min-[380px]:text-4xl sm:px-3 sm:text-5xl ${
      active
        ? "bg-[#EFE8A8]/70 text-[#806326]"
        : "bg-[#FAF5ED] text-[#121414]/55 hover:bg-[#EFE8A8]/35"
    }`;

  return (
    <>
      <button
        type="button"
        onClick={openPicker}
        aria-haspopup="dialog"
        className={`${className} flex items-center justify-between gap-2 text-left`}
      >
        <span className={value ? "" : "text-[#121414]/35"}>
          {formatTimeDisplay(value)}
        </span>
        <span aria-hidden className="text-lg text-[#A17B36]">
          ◷
        </span>
      </button>

      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-[10001] flex items-end justify-center bg-[#121414]/45 p-0 backdrop-blur-sm sm:items-center sm:p-6"
            onClick={close}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Select class time"
              onClick={(e) => e.stopPropagation()}
              className="lm-pop flex max-h-[92dvh] w-full max-w-sm flex-col overflow-hidden rounded-t-3xl text-[#121414] border border-[#C9A45C]/50 bg-white shadow-[0_25px_70px_rgba(18,20,20,0.3)] sm:rounded-3xl"
            >
              {/* Scrollable body */}
              <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#A17B36]">
                Select time
              </p>

              {/* Digital readout */}
              <div className="mt-3 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setMode("hour")}
                  className={segment(mode === "hour")}
                >
                  {pad2(hour12)}
                </button>
                <span className="font-serif text-3xl text-[#121414]/40 min-[380px]:text-4xl sm:text-5xl">:</span>
                <button
                  type="button"
                  onClick={() => setMode("minute")}
                  className={segment(mode === "minute")}
                >
                  {pad2(minute)}
                </button>

                <div className="ml-2 flex flex-col gap-1.5">
                  {(["AM", "PM"] as const).map((p) => {
                    const active = (p === "PM") === pm;
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPm(p === "PM")}
                        aria-pressed={active}
                        className={`min-h-9 rounded-lg border px-3 text-xs font-bold transition ${
                          active
                            ? "border-[#C9A45C] bg-[#EFE8A8]/70 text-[#806326]"
                            : "border-[#C9A45C]/30 bg-white text-[#121414]/55 hover:bg-[#FAF5ED]"
                        }`}
                      >
                        {p}
                      </button>
                    );
                  })}
                </div>
              </div>

              <p className="mt-2 text-center text-[11px] text-[#121414]/50">
                {mode === "hour"
                  ? "Tap or drag to choose the hour"
                  : "Tap or drag to choose the minute"}
              </p>

              {/* Analog clock — scales with the screen */}
              <div className="mx-auto mt-2 aspect-square w-[min(44vw,24dvh,11rem)] sm:mt-3 sm:w-[16rem]">
                <svg
                  ref={svgRef}
                  viewBox="0 0 240 240"
                  className="h-full w-full select-none rounded-full bg-[#FAF5ED] [touch-action:none]"
                  onPointerDown={onPointerDown}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={onPointerUp}
                >
                  <circle
                    cx={CLOCK_CENTER}
                    cy={CLOCK_CENTER}
                    r="116"
                    fill="#FAF5ED"
                    stroke="#C9A45C"
                    strokeOpacity="0.35"
                  />

                  <line
                    x1={CLOCK_CENTER}
                    y1={CLOCK_CENTER}
                    x2={tipX}
                    y2={tipY}
                    stroke="#C9A45C"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                  <circle cx={CLOCK_CENTER} cy={CLOCK_CENTER} r="4.5" fill="#C9A45C" />
                  <circle cx={tipX} cy={tipY} r="19" fill="#C9A45C" />
                  {mode === "minute" && minute % 5 !== 0 && (
                    <circle cx={tipX} cy={tipY} r="3" fill="#fff" />
                  )}

                  {labels.map((l) => {
                    const r = (l.deg * Math.PI) / 180;
                    const x = CLOCK_CENTER + CLOCK_RADIUS * Math.sin(r);
                    const y = CLOCK_CENTER - CLOCK_RADIUS * Math.cos(r);

                    return (
                      <text
                        key={l.text}
                        x={x}
                        y={y}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize="16"
                        fontWeight={l.active ? 700 : 500}
                        fill="#121414"
                        fillOpacity={l.active ? 1 : 0.75}
                        pointerEvents="none"
                      >
                        {l.text}
                      </text>
                    );
                  })}
                </svg>
              </div>
              </div>

              {/* Pinned footer: always visible */}
              <div className="flex shrink-0 gap-2.5 border-t border-[#C9A45C]/25 bg-[#FAF5ED]/80 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:justify-end sm:p-4">
                <button
                  type="button"
                  onClick={close}
                  className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border border-[#C9A45C]/40 bg-white px-5 text-sm font-semibold text-[#121414] sm:flex-none hover:bg-[#FAF5ED] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#EFE8A8]/70"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={confirm}
                  className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border border-[#C9A45C] bg-gradient-to-br from-[#EFE8A8] to-[#C9A45C] px-6 text-sm font-bold text-[#121414] sm:flex-none focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#EFE8A8]/70"
                >
                  OK
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

/* ================================================================== */
/* Small presentational pieces                                         */
/* ================================================================== */

function StatusBadge({ status }: { status: string }) {
  const live = status === "LIVE";
  const cancelled = status === "CANCELLED";
  const completed = status === "COMPLETED";

  return (
    <span
      className={`inline-flex w-fit shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-bold uppercase tracking-wider ${
        live
          ? "border-red-200 bg-red-50 text-red-600"
          : cancelled
            ? "border-red-200 bg-red-50 text-red-500"
            : completed
              ? "border-[#C9A45C]/40 bg-[#EFE8A8]/40 text-[#806326]"
              : "border-[#C9A45C]/40 bg-[#FAF5ED] text-[#806326]"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          live
            ? "animate-pulse bg-red-500 motion-reduce:animate-none"
            : cancelled
              ? "bg-red-400"
              : "bg-[#C9A45C]"
        }`}
      />
      {status.replaceAll("_", " ")}
    </span>
  );
}

function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={`animate-pulse rounded-xl bg-[#E8D8C5]/50 motion-reduce:animate-none ${className}`}
    />
  );
}

function ClassSkeleton() {
  return (
    <div className="rounded-2xl border border-[#C9A45C]/30 bg-white p-4 sm:p-6">
      <div className="flex gap-4">
        <Skeleton className="h-12 w-12 shrink-0 sm:h-14 sm:w-14" />
        <div className="flex-1 space-y-3">
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-3 w-1/3" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      </div>
    </div>
  );
}

function ConfirmDialog({
  state,
  onClose,
}: {
  state: ConfirmState;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!state) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [state, onClose]);

  if (!state) return null;

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-end justify-center bg-[#121414]/45 p-3 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-message"
        onClick={(e) => e.stopPropagation()}
        className="lm-pop w-full max-w-md rounded-2xl border border-[#C9A45C]/50 bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_25px_70px_rgba(18,20,20,0.3)] sm:rounded-3xl sm:p-7"
      >
        <h2 id="confirm-title" className="font-serif text-xl sm:text-2xl">
          {state.title}
        </h2>
        <p
          id="confirm-message"
          className="mt-2 text-base leading-6 text-[#121414]/65"
        >
          {state.message}
        </p>

        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end sm:gap-3">
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#C9A45C]/40 bg-white px-5 text-base font-semibold hover:bg-[#FAF5ED] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#EFE8A8]/70"
          >
            Keep it
          </button>
          <button
            type="button"
            onClick={() => {
              const run = state.onConfirm;
              onClose();
              run();
            }}
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-red-600 px-5 text-base font-bold text-white hover:bg-red-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-200"
          >
            {state.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ================================================================== */
/* Main component                                                      */
/* ================================================================== */

export default function LiveManager() {
  const [courseOptions, setCourseOptions] = useState<CourseOption[]>([]);
  const [coursesLoading, setCoursesLoading] = useState(true);

  const [live, setLive] = useState<LiveClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [copiedClassId, setCopiedClassId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [frequency, setFrequency] = useState<Frequency>("ONE_TIME");

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [startTime, setStartTime] = useState("10:00");
  const [duration, setDuration] = useState("60");

  const [weeklyDay, setWeeklyDay] = useState("Monday");
  const [firstDay, setFirstDay] = useState("5");
  const [secondDay, setSecondDay] = useState("20");
  const [customWeekdays, setCustomWeekdays] = useState<number[]>([]);
  const [selectedCourse, setSelectedCourse] = useState("");

  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<"Upcoming" | "Recordings">(
    "Upcoming"
  );
  const [showForm, setShowForm] = useState(false);
  const [showDetails, setShowDetails] = useState<number | null>(null);

  /* ---------------------------------------------------------------- */
  /* Style tokens                                                      */
  /* - text-base on mobile stops iOS Safari zoom-on-focus              */
  /* - min-h-11 (44px) = comfortable touch / mouse targets             */
  /* ---------------------------------------------------------------- */
  const focusRing =
    "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#EFE8A8]/70";

  const inputClass =
    "block w-full min-w-0 max-w-full min-h-11 appearance-none rounded-xl border border-[#C9A45C]/35 bg-white px-3.5 py-2.5 text-base text-[#121414] outline-none transition placeholder:text-[#121414]/35 focus:border-[#C9A45C] focus:ring-4 focus:ring-[#EFE8A8]/40 disabled:opacity-60 sm:px-4 sm:text-sm";

  const primaryButton = `inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#C9A45C] bg-gradient-to-br from-[#EFE8A8] to-[#C9A45C] px-5 py-3 text-base font-bold text-[#121414] shadow-[0_5px_16px_rgba(201,164,92,0.2)] transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none sm:px-6 lm-lift ${focusRing}`;

  const secondaryButton = `inline-flex min-h-11 items-center justify-center rounded-xl border border-[#C9A45C]/35 bg-white px-4 py-2.5 text-base font-semibold text-[#121414] transition active:scale-[0.98] hover:border-[#C9A45C] hover:bg-[#FAF5ED] disabled:opacity-50 ${focusRing}`;

  const glassCard =
    "overflow-hidden rounded-2xl border border-[#C9A45C]/35 bg-white shadow-[0_8px_28px_rgba(18,20,20,0.045)] sm:rounded-[24px]";

  const sectionLabel =
    "text-[13px] font-bold uppercase tracking-[0.18em] text-[#A17B36] sm:tracking-[0.28em]";

  const chip =
    "rounded-lg border border-[#C9A45C]/20 bg-[#FAF5ED] px-3 py-2 text-sm font-medium text-[#121414]/65";

  const panelBox =
    "mt-4 rounded-2xl border border-[#C9A45C]/30 bg-[#FAF5ED]/65 p-3.5 sm:p-5";

  const miniBadge =
    "whitespace-nowrap rounded-full border border-[#C9A45C]/35 bg-[#EFE8A8]/50 px-3 py-1.5 text-[13px] font-bold uppercase tracking-wider text-[#806326]";

  /* ---------------------------------------------------------------- */
  /* Effects & data                                                    */
  /* ---------------------------------------------------------------- */

  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => setSuccess(""), 3500);
    return () => window.clearTimeout(timer);
  }, [success]);

  useEffect(() => {
    if (!error) return;
    const timer = window.setTimeout(() => setError(""), 5000);
    return () => window.clearTimeout(timer);
  }, [error]);

  const fetchCourses = useCallback(async () => {
    try {
      setCoursesLoading(true);

      const response = await fetch("/api/admin/courses", {
        method: "GET",
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to load courses.");
      }

      const courses = Array.isArray(result)
        ? result
        : Array.isArray(result.data)
          ? result.data
          : [];

      const formattedCourses: CourseOption[] = courses
        .filter(
          (course: any) =>
            course.active === true && course.status === "PUBLISHED"
        )
        .map((course: any) => ({ id: course.id, name: course.title }));

      setCourseOptions(formattedCourses);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load courses.");
    } finally {
      setCoursesLoading(false);
    }
  }, []);

  const fetchClasses = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/live-classes", {
        method: "GET",
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to load live classes.");
      }

      setLive(Array.isArray(result.data) ? result.data : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load live classes."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchClasses();
    fetchCourses();
  }, [fetchClasses, fetchCourses]);

  useEffect(() => {
    if (!showForm) return;

    const timer = window.setTimeout(() => {
      document.getElementById("schedule-form")?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
        block: "start",
      });
    }, 100);

    return () => window.clearTimeout(timer);
  }, [showForm]);

  /* ---------------------------------------------------------------- */
  /* Actions                                                           */
  /* ---------------------------------------------------------------- */

  const openScheduleForm = () => {
    setError("");
    setSuccess("");
    setShowForm(true);
  };

  const toggleCustomWeekday = (dayIndex: number) => {
    setCustomWeekdays((current) =>
      current.includes(dayIndex)
        ? current.filter((day) => day !== dayIndex)
        : [...current, dayIndex].sort((a, b) => a - b)
    );
  };

  const copyMeetingLink = async (publicId: string, classId: number) => {
    const meetingUrl = getMeetingUrl(publicId);

    if (!meetingUrl) {
      setError("Permanent meeting link is not available.");
      return;
    }

    try {
      await copyText(meetingUrl);
      setCopiedClassId(classId);
      setSuccess("Permanent meeting link copied successfully.");

      window.setTimeout(() => {
        setCopiedClassId((current) => (current === classId ? null : current));
      }, 2500);
    } catch {
      setError("Unable to copy the link. Please copy it manually.");
    }
  };

  const joinLiveClass = (publicId: string) => {
    if (!publicId) {
      setError("Permanent meeting link is not available.");
      return;
    }

    const meetingUrl = getMeetingUrl(publicId);

    if (!meetingUrl) {
      setError("Unable to generate the meeting URL.");
      return;
    }

    window.open(`${meetingUrl}?admin=1`, "_blank", "noopener,noreferrer");
  };

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setFrequency("ONE_TIME");
    setStartDate("");
    setEndDate("");
    setStartTime("10:00");
    setDuration("60");
    setWeeklyDay("Monday");
    setFirstDay("5");
    setSecondDay("20");
    setCustomWeekdays([]);
    setSelectedCourse("");
  };

  const closeForm = () => {
    resetForm();
    setShowForm(false);
    setError("");

    // Go back up to the top, same way the form scrolled down when it opened
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  };

  const formatSchedule = () => {
    if (frequency === "ONE_TIME") return "One-time class";
    if (frequency === "WEEKLY") return `Every ${weeklyDay}`;

    if (frequency === "CUSTOM_DAYS") {
      const selectedDays = customWeekdays
        .slice()
        .sort((a, b) => a - b)
        .map((day) => weekdays[day]);

      return selectedDays.length ? selectedDays.join(", ") : "No days selected";
    }

    return `Monthly on ${firstDay}${getOrdinal(Number(firstDay))} and ${secondDay}${getOrdinal(Number(secondDay))}`;
  };

  const scheduleClass = async () => {
    setError("");
    setSuccess("");

    const missingFields: string[] = [];

    if (!title.trim()) missingFields.push("Class Title");
    if (!startDate) missingFields.push("Start Date");
    if (!startTime) missingFields.push("Class Time");
    if (!duration || Number(duration) <= 0) missingFields.push("Class Duration");
    if (frequency === "WEEKLY" && !weeklyDay) missingFields.push("Repeat Day");

    if (frequency === "MONTHLY_TWICE") {
      if (!firstDay) missingFields.push("First Class Date");
      if (!secondDay) missingFields.push("Second Class Date");
    }

    if (frequency === "CUSTOM_DAYS") {
      if (!endDate) missingFields.push("Schedule Until Date");
      if (customWeekdays.length === 0) {
        missingFields.push("At least one Custom Weekday");
      }
    }

    if (missingFields.length > 0) {
      setError(`Please fill in: ${missingFields.join(", ")}.`);
      return;
    }

    if (endDate && endDate < startDate) {
      setError("End date cannot be earlier than the starting date.");
      return;
    }

    if (frequency === "MONTHLY_TWICE" && firstDay === secondDay) {
      setError("Please select two different dates for monthly classes.");
      return;
    }

    if (
      !Number.isInteger(Number(duration)) ||
      Number(duration) < 1 ||
      Number(duration) > 600
    ) {
      setError("Please select a valid class duration.");
      return;
    }

    if (
      frequency === "CUSTOM_DAYS" &&
      customWeekdays.some((day) => !Number.isInteger(day) || day < 0 || day > 6)
    ) {
      setError("Please select valid weekdays.");
      return;
    }

    if (
      selectedCourse &&
      !courseOptions.some((course) => course.id === Number(selectedCourse))
    ) {
      setError("Please select a valid course.");
      return;
    }

    const payload = {
      title: title.trim(),
      description: description.trim(),
      frequency,
      startDate,
      endDate: endDate || undefined,
      startTime,
      duration: Number(duration),
      weeklyDay:
        frequency === "WEEKLY" ? weekdays.indexOf(weeklyDay) : undefined,
      firstDay: frequency === "MONTHLY_TWICE" ? Number(firstDay) : undefined,
      secondDay: frequency === "MONTHLY_TWICE" ? Number(secondDay) : undefined,
      customWeekdays: frequency === "CUSTOM_DAYS" ? customWeekdays : undefined,
      selectedCourse: selectedCourse ? Number(selectedCourse) : null,
    };

    try {
      setSaving(true);

      const response = await fetch("/api/admin/live-classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to schedule class.");
      }

      await fetchClasses();
      resetForm();
      setShowForm(false);
      setActiveTab("Upcoming");
      setSearch("");

      setSuccess(
        "Live class created successfully. Your permanent meeting link is ready in Class Details."
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to schedule class."
      );
    } finally {
      setSaving(false);
    }
  };

  const performCancel = async (id: number) => {
    setError("");
    setSuccess("");

    try {
      const response = await fetch(`/api/admin/live-classes/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "CANCEL" }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to cancel class.");
      }

      await fetchClasses();
      setSuccess("Class cancelled successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to cancel class.");
    }
  };

  const performDelete = async (id: number) => {
    setError("");
    setSuccess("");
    setDeletingId(id);

    try {
      const response = await fetch(`/api/admin/live-classes/${id}`, {
        method: "DELETE",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to delete this class.");
      }

      await fetchClasses();
      setShowDetails((current) => (current === id ? null : current));
      setSuccess(result.message || "Cancelled class deleted successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete class.");
    } finally {
      setDeletingId(null);
    }
  };

  // In-page dialogs replace window.confirm (consistent look on every device).
  const removeClass = (id: number) =>
    setConfirm({
      title: "Cancel this class?",
      message:
        "The class and all of its future scheduled sessions will be cancelled.",
      confirmLabel: "Cancel class",
      onConfirm: () => performCancel(id),
    });

  const deleteClass = (id: number) =>
    setConfirm({
      title: "Delete this class?",
      message:
        "This cancelled class will be permanently deleted. This action cannot be undone.",
      confirmLabel: "Delete class",
      onConfirm: () => performDelete(id),
    });

  /* ---------------------------------------------------------------- */
  /* Derived data                                                      */
  /* ---------------------------------------------------------------- */

  const allRecordings = useMemo(
    () =>
      live.flatMap((item) =>
        item.sessions.flatMap((session) =>
          session.recordings.map((recording) => ({
            ...recording,
            session,
            sessionTitle: item.title,
          }))
        )
      ),
    [live]
  );

  const filteredClasses = useMemo(
    () =>
      live.filter((item) =>
        item.title.toLowerCase().includes(search.toLowerCase())
      ),
    [live, search]
  );

  const filteredRecordings = useMemo(
    () =>
      allRecordings.filter((item) =>
        item.title.toLowerCase().includes(search.toLowerCase())
      ),
    [allRecordings, search]
  );

  const upcomingSessions = live.reduce(
    (total, item) =>
      total +
      item.sessions.filter(
        (session) =>
          session.status === "SCHEDULED" &&
          new Date(session.scheduledAt).getTime() >= Date.now()
      ).length,
    0
  );

  const liveSessions = live.reduce(
    (total, item) =>
      total + item.sessions.filter((session) => session.status === "LIVE").length,
    0
  );

  const stats = [
    { label: "Total classes", value: live.length, detail: "Across your academy", icon: "▤" },
    { label: "Upcoming sessions", value: upcomingSessions, detail: "Scheduled sessions", icon: "◷" },
    { label: "Live sessions", value: liveSessions, detail: "Currently streaming", icon: "◉" },
    { label: "Recordings", value: allRecordings.length, detail: "Recorded sessions", icon: "▷" },
  ];

  const featuredClass = [...live]
    .flatMap((item) =>
      item.sessions
        .filter((session) => session.status === "SCHEDULED")
        .map((session) => ({
          ...session,
          seriesTitle: item.title,
          frequency: item.frequency,
          courseName: item.course?.name,
        }))
    )
    .sort(
      (a, b) =>
        new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime()
    )[0];

  /* ---------------------------------------------------------------- */
  /* Form helpers                                                      */
  /* ---------------------------------------------------------------- */

  const formField = (label: string, child: ReactNode, hint?: string) => (
    <label className="block min-w-0">
      <span className="mb-2 block text-base font-semibold text-[#121414]/85 sm:text-sm">
        {label}
      </span>
      {child}
      {hint && (
        <span className="mt-2 block text-sm leading-5 text-[#121414]/50">
          {hint}
        </span>
      )}
    </label>
  );

  // Clock-style time picker (replaces <input type="time">)
  const timeField = (label = "Class Time *") =>
    formField(
      label,
      <ClockTimePicker
        value={startTime}
        onChange={setStartTime}
        className={inputClass}
      />
    );

  const startDateField = (label: string, clearEndIfBefore = false) =>
    formField(
      label,
      <input
        type="date"
        value={startDate}
        onChange={(e) => {
          setStartDate(e.target.value);
          if (clearEndIfBefore && endDate && e.target.value > endDate) {
            setEndDate("");
          }
        }}
        className={inputClass}
      />
    );

  const endDateField = (label: string) =>
    formField(
      label,
      <input
        type="date"
        value={endDate}
        min={startDate || undefined}
        onChange={(e) => setEndDate(e.target.value)}
        className={inputClass}
      />
    );

  const stepHeader = (num: string, heading: string, sub: string) => (
    <div className="mb-4 flex items-center gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EFE8A8]/65 text-base font-bold text-[#806326]">
        {num}
      </span>
      <div className="min-w-0">
        <h3 className="text-base font-bold sm:text-base">{heading}</h3>
        <p className="text-sm text-[#121414]/45">{sub}</p>
      </div>
    </div>
  );

  const scheduleBox =
    "mt-4 rounded-2xl border border-[#C9A45C]/35 bg-gradient-to-br from-[#FAF5ED] via-white to-[#E8D8C5]/35 p-3.5 sm:p-5";

  const sortedCustomDays = customWeekdays.slice().sort((a, b) => a - b);

  /* ================================================================ */
  /* Render                                                            */
  /* ================================================================ */

  return (
    <div className="lm-root relative min-h-[100vh] min-h-[100dvh] w-full overflow-x-hidden bg-[#FAF5ED] px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] pt-[max(1rem,env(safe-area-inset-top))] text-[#121414] antialiased [-webkit-tap-highlight-color:transparent] [text-size-adjust:100%] sm:px-5 sm:py-6 lg:px-8 2xl:px-12">
      {/* Cross-device polish: Windows scrollbars, hover-only lift, forced colors, dialog motion */}
      <style>{`
        .lm-root { color-scheme: light; }
        .lm-root .lm-scroll { scrollbar-width: thin; scrollbar-color: rgba(201,164,92,.55) transparent; }
        .lm-root .lm-scroll::-webkit-scrollbar { width: 8px; height: 8px; }
        .lm-root .lm-scroll::-webkit-scrollbar-thumb { background: rgba(201,164,92,.55); border-radius: 999px; }
        .lm-root .lm-scroll::-webkit-scrollbar-track { background: transparent; }
        @media (hover: hover) and (pointer: fine) {
          .lm-lift { transition: transform .2s ease, box-shadow .2s ease; }
          .lm-lift:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 0 10px 24px rgba(201,164,92,.28); }
        }
        @keyframes lm-pop { from { opacity: 0; transform: translateY(12px) scale(.98); } to { opacity: 1; transform: none; } }
        .lm-pop { animation: lm-pop .18s ease-out; }
        @media (prefers-reduced-motion: reduce) { .lm-pop { animation: none; } .lm-lift { transition: none !important; transform: none !important; } }
        @media (forced-colors: active) {
          .lm-root button, .lm-root input, .lm-root select, .lm-root textarea { border: 1px solid ButtonText; }
        }
        @media print { .lm-root { background: #fff; } .lm-root button { display: none; } }
      `}</style>

      <ConfirmDialog state={confirm} onClose={() => setConfirm(null)} />

      {/* TOAST — full width on phones, bottom-right on larger screens */}
      {(success || error) && (
        <div
          role={error ? "alert" : "status"}
          aria-live="polite"
          className="lm-pop fixed inset-x-3 bottom-[max(1rem,env(safe-area-inset-bottom))] z-[9999] mx-auto max-w-[440px] overflow-hidden rounded-2xl border border-[#C9A45C]/60 bg-white shadow-[0_15px_45px_rgba(18,20,20,0.18)] sm:inset-x-auto sm:bottom-6 sm:right-6 sm:mx-0"
        >
          <div className="flex items-start gap-3 p-3.5 sm:p-4">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xl font-bold sm:h-10 sm:w-10 ${
                error
                  ? "bg-red-50 text-red-600"
                  : "bg-gradient-to-br from-[#EFE8A8] to-[#C9A45C] text-[#121414]"
              }`}
            >
              {error ? "!" : "✓"}
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-base font-bold">
                {error ? "Something went wrong" : "Done"}
              </p>
              <p className="mt-1 break-words text-sm leading-5 text-[#121414]/65">
                {error || success}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setSuccess("");
                setError("");
              }}
              aria-label="Close notification"
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xl text-[#121414]/45 hover:bg-[#FAF5ED] ${focusRing}`}
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* Decorative glows — desktop only */}
      <div className="pointer-events-none fixed -left-40 top-20 hidden h-80 w-80 rounded-full bg-[#EFE8A8]/40 blur-[100px] lg:block" />
      <div className="pointer-events-none fixed -right-40 top-60 hidden h-80 w-80 rounded-full bg-[#E8D8C5]/60 blur-[110px] lg:block" />

      <div className="relative mx-auto w-full max-w-[1600px] space-y-5 sm:space-y-7 lg:space-y-8">
        {/* HEADER */}
        <header className="relative overflow-hidden rounded-2xl border border-[#C9A45C]/50 bg-gradient-to-br from-white via-[#FAF5ED] to-[#E8D8C5]/65 p-4 shadow-[0_12px_35px_rgba(201,164,92,0.14)] sm:rounded-[28px] sm:p-8 lg:p-10">
          <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-[#EFE8A8]/65 blur-3xl" />

          <div className="relative flex flex-col justify-between gap-5 md:flex-row md:items-center md:gap-8">
            <div className="min-w-0">
              <div className="mb-3 flex items-center gap-3 sm:mb-4">
                <span className="h-px w-8 shrink-0 bg-[#C9A45C]" />
                <span className={sectionLabel}>KBC Saloon Academy</span>
              </div>

              <h1 className="font-serif text-[clamp(2rem,6vw,3.75rem)] font-medium leading-[1.05] tracking-tight">
                Live <span className="italic text-[#C9A45C]">Classes</span>
              </h1>

              <p className="mt-3 max-w-xl text-base leading-6 text-[#121414]/60 sm:mt-4 sm:text-sm sm:leading-7">
                Schedule classes, run live sessions and keep every recording in
                one place.
              </p>
            </div>

            {/* Toggles: Schedule a class  <->  Close form */}
            <button
              type="button"
              onClick={showForm ? closeForm : openScheduleForm}
              aria-expanded={showForm}
              aria-controls="schedule-form"
              className={`${primaryButton} w-full shrink-0 md:w-auto`}
            >
              <span aria-hidden className="text-xl leading-none">
                {showForm ? "×" : "+"}
              </span>
              {showForm ? "Close form" : "Schedule a class"}
            </button>
          </div>
        </header>

        {/* STATS — 2 cols phones, 4 cols from lg */}
        <section aria-labelledby="overview-heading">
          <div className="mb-3 flex flex-col gap-1 sm:mb-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className={sectionLabel}>Overview</p>
              <h2
                id="overview-heading"
                className="mt-1 font-serif text-xl sm:text-2xl md:text-3xl"
              >
                Academy overview
              </h2>
            </div>
            <p className="text-sm text-[#121414]/50 sm:text-xs">
              Your live class activity
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
            {stats.map((item) => (
              <div
                key={item.label}
                className="relative min-w-0 overflow-hidden rounded-2xl border border-[#C9A45C]/35 bg-white p-3.5 shadow-[0_6px_20px_rgba(18,20,20,0.04)] sm:rounded-[22px] sm:p-5 lg:p-6"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 text-sm font-semibold leading-4 text-[#121414]/60 sm:text-xs">
                    {item.label}
                  </p>
                  <span
                    aria-hidden
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#EFE8A8] to-[#E8D8C5] text-base text-[#806326] sm:h-10 sm:w-10 sm:text-xl"
                  >
                    {item.icon}
                  </span>
                </div>

                {loading ? (
                  <Skeleton className="mt-4 h-8 w-14 sm:mt-6 sm:h-10" />
                ) : (
                  <p className="mt-3 font-serif text-3xl font-medium tabular-nums sm:mt-6 sm:text-4xl">
                    {item.value.toString().padStart(2, "0")}
                  </p>
                )}
                <p className="mt-1 text-sm text-[#121414]/45 sm:text-xs">
                  {item.detail}
                </p>

                <div className="absolute bottom-0 left-0 h-[3px] w-full bg-gradient-to-r from-[#E8D8C5] via-[#EFE8A8] to-[#C9A45C]" />
              </div>
            ))}
          </div>
        </section>

        {/* NEXT CLASS */}
        {featuredClass && (
          <section className="relative overflow-hidden rounded-2xl border border-[#C9A45C]/45 bg-gradient-to-br from-white via-[#FAF5ED] to-[#E8D8C5]/55 p-4 shadow-[0_8px_25px_rgba(201,164,92,0.12)] sm:rounded-[26px] sm:p-7 lg:p-8">
            <div className="relative flex flex-col justify-between gap-5 md:flex-row md:items-center md:gap-8">
              <div className="min-w-0 flex-1">
                <p className={sectionLabel}>Next in your academy</p>
                <h2 className="mt-2 font-serif text-2xl sm:text-3xl md:text-4xl">
                  Upcoming{" "}
                  <span className="italic text-[#C9A45C]">masterclass</span>
                </h2>

                <div className="mt-4 rounded-xl border border-[#C9A45C]/25 bg-white/80 p-3.5 sm:mt-6 sm:p-5">
                  <h3 className="break-words text-base font-bold sm:text-xl">
                    {featuredClass.seriesTitle}
                  </h3>

                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm text-[#121414]/60 sm:text-xs">
                    <span>◷ {formatDate(featuredClass.scheduledAt)}</span>
                    <span>{getFrequencyLabel(featuredClass.frequency)}</span>
                    <span>{featuredClass.durationMinutes} minutes</span>
                    {featuredClass.courseName && (
                      <span>{featuredClass.courseName}</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="hidden h-36 w-44 shrink-0 items-center justify-center rounded-2xl border border-[#C9A45C]/35 bg-white p-4 min-[480px]:flex md:h-40 lg:h-48 lg:w-52">
                <img
                  src="/KBC logo.png"
                  alt="K Beauty Academy Logo"
                  className="h-full w-full object-contain"
                />
              </div>
            </div>
          </section>
        )}

        {/* SCHEDULE FORM */}
        {showForm && (
          <section id="schedule-form" className={`${glassCard} scroll-mt-4`}>
            <div className="border-b border-[#C9A45C]/25 bg-gradient-to-r from-[#EFE8A8]/55 via-white to-[#E8D8C5]/45 p-4 sm:p-7">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-serif text-2xl sm:text-3xl">
                    Schedule a class
                  </h2>
                  <p className="mt-2 text-base leading-5 text-[#121414]/55 sm:text-sm">
                    Fields marked * are required.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  aria-label="Close form"
                  className={`inline-flex min-h-11 shrink-0 items-center rounded-full border border-[#C9A45C]/35 px-4 text-base font-semibold text-[#121414]/60 hover:bg-white ${focusRing}`}
                >
                  ✕<span className="ml-1.5 hidden sm:inline">Close</span>
                </button>
              </div>
            </div>

            <div className="space-y-6 p-3.5 sm:space-y-7 sm:p-6 lg:p-8">
              {/* DETAILS */}
              <div>
                {stepHeader("01", "Class details", "Basic class information")}

                <div className="grid min-w-0 gap-4 sm:grid-cols-2 sm:gap-5">
                  {formField(
                    "Class Title *",
                    <input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Bridal Makeup Masterclass"
                      autoComplete="off"
                      className={inputClass}
                    />
                  )}

                  {formField(
                    "Related Course",
                    <select
                      value={selectedCourse}
                      onChange={(e) => setSelectedCourse(e.target.value)}
                      className={inputClass}
                      disabled={coursesLoading}
                    >
                      <option value="">
                        {coursesLoading
                          ? "Loading courses..."
                          : "No course selected"}
                      </option>
                      {courseOptions.map((course) => (
                        <option key={course.id} value={String(course.id)}>
                          {course.name}
                        </option>
                      ))}
                    </select>
                  )}

                  <div className="sm:col-span-2">
                    {formField(
                      "Class Description",
                      <textarea
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        rows={3}
                        placeholder="Describe what students will learn..."
                        className={`${inputClass} lm-scroll resize-y`}
                      />
                    )}
                  </div>
                </div>

                {!coursesLoading && courseOptions.length === 0 && (
                  <p className="mt-3 text-sm text-[#806326]">
                    No active courses found. You can create a class without
                    assigning a course.
                  </p>
                )}
              </div>

              <div className="h-px bg-[#C9A45C]/20" />

              {/* FREQUENCY */}
              <div>
                {stepHeader("02", "Class schedule", "Choose how often it runs")}

                <div
                  role="radiogroup"
                  aria-label="Class frequency"
                  className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4"
                >
                  {frequencyOptions.map((option) => {
                    const active = frequency === option.value;

                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setFrequency(option.value)}
                        className={`min-h-11 min-w-0 rounded-2xl border p-3 text-left transition active:scale-[0.98] sm:p-4 ${focusRing} ${
                          active
                            ? "border-[#C9A45C] bg-gradient-to-br from-[#EFE8A8]/65 to-[#E8D8C5]/35 shadow-[0_5px_15px_rgba(201,164,92,0.12)]"
                            : "border-[#C9A45C]/25 bg-white hover:bg-[#FAF5ED]"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            aria-hidden
                            className="text-xl text-[#A17B36] sm:text-2xl"
                          >
                            {option.icon}
                          </span>
                          <span
                            aria-hidden
                            className={`h-4 w-4 rounded-full border ${
                              active
                                ? "border-[#C9A45C] bg-[#C9A45C] shadow-[inset_0_0_0_3px_white]"
                                : "border-[#C9A45C]/45"
                            }`}
                          />
                        </div>
                        <h4 className="mt-2 text-base font-bold sm:mt-3 sm:text-sm">
                          {option.title}
                        </h4>
                        <p className="mt-1 text-sm leading-4 text-[#121414]/50 sm:text-xs">
                          {option.detail}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {frequency === "ONE_TIME" && (
                  <div className={panelBox}>
                    <div className="grid gap-4 sm:grid-cols-2">
                      {startDateField("Class Date *")}
                      {timeField()}
                    </div>
                  </div>
                )}

                {frequency === "WEEKLY" && (
                  <div className={panelBox}>
                    <div className="grid gap-4 sm:grid-cols-2">
                      {formField(
                        "Repeat Every *",
                        <select
                          value={weeklyDay}
                          onChange={(e) => setWeeklyDay(e.target.value)}
                          className={inputClass}
                        >
                          {weekdays.map((day) => (
                            <option key={day}>{day}</option>
                          ))}
                        </select>
                      )}
                      {startDateField("First Class Date *")}
                      {timeField()}
                      {endDateField("Schedule Until (Optional)")}
                    </div>
                  </div>
                )}

                {frequency === "MONTHLY_TWICE" && (
                  <div className={scheduleBox}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-serif text-xl sm:text-2xl">
                        Choose two dates
                      </h4>
                      <span className={miniBadge}>2 classes / month</span>
                    </div>

                    <p className="mt-2 text-sm leading-5 text-[#121414]/50">
                      Dates such as the 30th or 31st are skipped in months
                      where they do not exist.
                    </p>

                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      {formField(
                        "First Class Date *",
                        <select
                          value={firstDay}
                          onChange={(e) => setFirstDay(e.target.value)}
                          className={inputClass}
                        >
                          {monthlyDays.map((day) => (
                            <option key={day} value={day}>
                              {day}
                              {getOrdinal(day)} of every month
                            </option>
                          ))}
                        </select>
                      )}
                      {formField(
                        "Second Class Date *",
                        <select
                          value={secondDay}
                          onChange={(e) => setSecondDay(e.target.value)}
                          className={inputClass}
                        >
                          {monthlyDays.map((day) => (
                            <option key={day} value={day}>
                              {day}
                              {getOrdinal(day)} of every month
                            </option>
                          ))}
                        </select>
                      )}
                      {startDateField("Starting Month / Date *")}
                      {timeField()}
                      <div className="sm:col-span-2">
                        {endDateField("Schedule Until (Optional)")}
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3">
                      <div className="rounded-xl bg-[#EFE8A8]/40 p-3">
                        <p className="font-serif text-xl sm:text-2xl">
                          {firstDay}
                          {getOrdinal(Number(firstDay))}
                        </p>
                        <p className="text-sm text-[#121414]/50">
                          First class
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#E8D8C5]/45 p-3">
                        <p className="font-serif text-xl sm:text-2xl">
                          {secondDay}
                          {getOrdinal(Number(secondDay))}
                        </p>
                        <p className="text-sm text-[#121414]/50">
                          Second class
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {frequency === "CUSTOM_DAYS" && (
                  <div className={scheduleBox}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-serif text-xl sm:text-2xl">
                        Choose your class days
                      </h4>
                      <span className={miniBadge}>Flexible schedule</span>
                    </div>

                    <p className="mt-2 text-sm leading-5 text-[#121414]/55">
                      Classes are created only on the selected weekdays between
                      your start and end date.
                    </p>

                    <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {startDateField("Starting Date *", true)}
                      {endDateField("Schedule Until *")}
                      {timeField()}
                    </div>

                    <fieldset className="mt-6 min-w-0">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <legend className="text-base font-bold">
                          Select weekdays *
                        </legend>
                        <span className="rounded-full border border-[#C9A45C]/35 bg-[#EFE8A8]/45 px-3 py-1.5 text-sm font-bold text-[#806326]">
                          {customWeekdays.length} selected
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 min-[480px]:grid-cols-3 md:grid-cols-4">
                        {weekdays.map((day, index) => {
                          const checked = customWeekdays.includes(index);

                          return (
                            <label
                              key={day}
                              className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border p-3 transition focus-within:ring-4 focus-within:ring-[#EFE8A8]/70 ${
                                checked
                                  ? "border-[#C9A45C] bg-gradient-to-br from-[#EFE8A8]/60 to-[#E8D8C5]/40 shadow-sm"
                                  : "border-[#C9A45C]/25 bg-white hover:bg-[#FAF5ED]"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleCustomWeekday(index)}
                                className="h-4 w-4 shrink-0 accent-[#A17B36]"
                              />
                              <span
                                className={`min-w-0 truncate text-base font-semibold ${
                                  checked
                                    ? "text-[#806326]"
                                    : "text-[#121414]/70"
                                }`}
                              >
                                {day}
                              </span>
                            </label>
                          );
                        })}
                      </div>

                      {customWeekdays.length === 0 && (
                        <p className="mt-3 text-sm font-medium text-[#A16207]">
                          Select at least one weekday.
                        </p>
                      )}
                    </fieldset>
                  </div>
                )}
              </div>

              <div className="h-px bg-[#C9A45C]/20" />

              {/* SETTINGS */}
              <div>
                {stepHeader("03", "Class settings", "Duration and meeting")}

                <div className="grid gap-4 sm:grid-cols-2">
                  {formField(
                    "Class Duration",
                    <select
                      value={duration}
                      onChange={(e) => setDuration(e.target.value)}
                      className={inputClass}
                    >
                      <option value="30">30 minutes</option>
                      <option value="45">45 minutes</option>
                      <option value="60">1 hour</option>
                      <option value="90">1 hour 30 minutes</option>
                      <option value="120">2 hours</option>
                      <option value="180">3 hours</option>
                    </select>
                  )}

                  <div className="flex min-w-0 items-end">
                    <div className="flex w-full items-center gap-3 rounded-xl border border-[#C9A45C]/35 bg-[#FAF5ED] p-3 sm:p-4">
                      <span
                        aria-hidden
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#EFE8A8] to-[#E8D8C5] text-xl"
                      >
                        ◉
                      </span>
                      <div className="min-w-0">
                        <p className="text-base font-bold">Video meeting</p>
                        <p className="mt-1 text-sm leading-4 text-[#121414]/50">
                          Unique room for every session
                        </p>
                      </div>
                      <span className="ml-auto rounded-full bg-[#EFE8A8]/60 px-2 py-1 text-[13px] font-bold text-[#806326]">
                        READY
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-[#C9A45C]/35 bg-gradient-to-br from-[#FAF5ED] to-white p-3.5 sm:p-5">
                  <span
                    aria-hidden
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#EFE8A8] to-[#E8D8C5] text-xl"
                  >
                    ↗
                  </span>
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="text-base font-bold">Permanent meeting link</p>
                    <p className="mt-1 text-sm leading-5 text-[#121414]/50">
                      One student joining URL is generated for this class and
                      reused for every scheduled session.
                    </p>
                  </div>
                  <span className="rounded-full bg-[#EFE8A8]/60 px-3 py-1.5 text-[13px] font-bold text-[#806326]">
                    AUTOMATIC
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-3 rounded-2xl border border-[#C9A45C]/30 bg-[#FAF5ED] p-3.5 sm:p-4">
                  <span
                    aria-hidden
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-xl"
                  >
                    ▷
                  </span>
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="text-base font-bold">Automatic recording</p>
                    <p className="mt-1 text-sm leading-5 text-[#121414]/50">
                      Recording will use the configured storage once it is
                      enabled.
                    </p>
                  </div>
                  <span className={miniBadge}>PLANNED</span>
                </div>
              </div>

              {/* SUMMARY */}
              <div className="rounded-2xl border border-[#C9A45C]/30 bg-gradient-to-r from-[#EFE8A8]/35 via-white to-[#E8D8C5]/35 p-3.5 sm:p-5">
                <p className={sectionLabel}>Configuration summary</p>
                <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
                  {[
                    ["Frequency", getFrequencyLabel(frequency)],
                    ["Time", formatTimeDisplay(startTime)],
                    ["Schedule", formatSchedule()],
                    ["Duration", `${duration} minutes`],
                  ].map(([label, value]) => (
                    <div key={label} className="min-w-0">
                      <p className="text-sm text-[#121414]/45">{label}</p>
                      <p className="mt-1 break-words text-base font-bold sm:text-sm">
                        {value}
                      </p>
                    </div>
                  ))}
                </div>

                {frequency === "CUSTOM_DAYS" && (
                  <div className="mt-4 border-t border-[#C9A45C]/20 pt-4">
                    <p className="text-sm text-[#121414]/45">
                      Selected weekdays
                    </p>
                    {sortedCustomDays.length === 0 ? (
                      <p className="mt-1 text-base text-[#121414]/45">
                        No days selected
                      </p>
                    ) : (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {sortedCustomDays.map((day) => (
                          <span
                            key={day}
                            className="rounded-full border border-[#C9A45C]/40 bg-[#EFE8A8]/45 px-3 py-1.5 text-sm font-bold text-[#806326]"
                          >
                            ✓ {weekdays[day]}
                          </span>
                        ))}
                      </div>
                    )}
                    <p className="mt-2 text-sm text-[#121414]/45">
                      {startDate || "Start date not selected"} to{" "}
                      {endDate || "end date not selected"}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Action bar: sticky on phones so "Create class" is always reachable */}
            <div className="sticky bottom-0 z-10 flex flex-col-reverse gap-2.5 border-t border-[#C9A45C]/25 bg-[#FAF5ED]/95 p-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] backdrop-blur sm:static sm:flex-row sm:justify-end sm:gap-3 sm:bg-[#FAF5ED]/65 sm:p-5 sm:backdrop-blur-none">
              <button
                type="button"
                onClick={closeForm}
                className={`${secondaryButton} w-full sm:w-auto`}
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={scheduleClass}
                className={`${primaryButton} w-full sm:w-auto`}
                disabled={saving || coursesLoading}
              >
                {saving ? "Saving class..." : "Create class"}
              </button>
            </div>
          </section>
        )}

        {/* CLASS LIBRARY */}
        <section className={glassCard}>
          <div className="flex flex-col gap-4 border-b border-[#C9A45C]/25 bg-gradient-to-r from-white to-[#FAF5ED] p-4 sm:p-7 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0">
              <h2 className="font-serif text-2xl sm:text-3xl">Class library</h2>
              <p className="mt-1 text-base leading-5 text-[#121414]/55 sm:text-sm">
                Manage your upcoming sessions and recordings.
              </p>
            </div>

            <div className="w-full md:max-w-[320px]">
              <input
                type="search"
                inputMode="search"
                enterKeyHint="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label={
                  activeTab === "Upcoming" ? "Search classes" : "Search recordings"
                }
                placeholder={
                  activeTab === "Upcoming"
                    ? "Search classes..."
                    : "Search recordings..."
                }
                className={inputClass}
              />
            </div>
          </div>

          {/* TABS */}
          <div
            role="tablist"
            className="lm-scroll flex overflow-x-auto border-b border-[#C9A45C]/25 bg-[#FAF5ED]/70 px-3 sm:px-7"
          >
            {(["Upcoming", "Recordings"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={activeTab === tab}
                onClick={() => {
                  setActiveTab(tab);
                  setSearch("");
                }}
                className={`relative min-h-12 flex-1 whitespace-nowrap px-4 py-3.5 text-base font-bold transition sm:mr-4 sm:flex-none sm:px-5 ${focusRing} ${
                  activeTab === tab
                    ? "text-[#806326]"
                    : "text-[#121414]/45 hover:text-[#121414]"
                }`}
              >
                {tab}
                <span className="ml-2 rounded-full bg-[#EFE8A8]/55 px-2 py-0.5 text-sm tabular-nums text-[#806326]">
                  {loading
                    ? "–"
                    : tab === "Upcoming"
                      ? live.length
                      : allRecordings.length}
                </span>
                <span
                  className={`absolute bottom-0 left-0 h-[3px] w-full rounded-full ${
                    activeTab === tab
                      ? "bg-gradient-to-r from-[#C9A45C] to-[#EFE8A8]"
                      : "bg-transparent"
                  }`}
                />
              </button>
            ))}
          </div>

          {/* UPCOMING */}
          {activeTab === "Upcoming" && (
            <div className="space-y-4 bg-[#FAF5ED]/50 p-2.5 sm:space-y-5 sm:p-5 lg:p-7">
              {loading ? (
                <>
                  <ClassSkeleton />
                  <ClassSkeleton />
                </>
              ) : filteredClasses.length === 0 ? (
                <div className="rounded-2xl border-2 border-dashed border-[#C9A45C]/40 bg-white px-4 py-12 text-center sm:py-14">
                  <span
                    aria-hidden
                    className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EFE8A8]/60 text-2xl"
                  >
                    ◷
                  </span>
                  <h3 className="mt-4 font-serif text-xl sm:text-2xl">
                    {search ? "No matching classes" : "No classes yet"}
                  </h3>
                  <p className="mt-2 text-base text-[#121414]/50 sm:text-sm">
                    {search
                      ? "Try a different search."
                      : "Classes you schedule will appear here."}
                  </p>
                  {!search && (
                    <button
                      type="button"
                      onClick={openScheduleForm}
                      className={`mt-4 min-h-11 rounded-xl px-4 text-base font-bold text-[#9A762F] ${focusRing}`}
                    >
                      + Schedule your first class
                    </button>
                  )}
                </div>
              ) : (
                filteredClasses.map((item) => {
                  const now = Date.now();

                  const liveSession = item.sessions.find(
                    (session) => session.status === "LIVE"
                  );

                  const nextSession = item.sessions
                    .filter(
                      (session) =>
                        session.status === "SCHEDULED" &&
                        new Date(session.scheduledAt).getTime() >= now
                    )
                    .sort(
                      (a, b) =>
                        new Date(a.scheduledAt).getTime() -
                        new Date(b.scheduledAt).getTime()
                    )[0];

                  const joinableSession = liveSession || nextSession;
                  const permanentMeetingUrl = getMeetingUrl(item.publicId);
                  const detailsOpen = showDetails === item.id;

                  return (
                    <article
                      key={item.id}
                      className="relative isolate overflow-hidden rounded-2xl border border-[#C9A45C]/60 bg-gradient-to-br from-white/95 via-[#FAF5ED]/90 to-[#E8D8C5]/65 shadow-[0_12px_35px_rgba(18,20,20,0.07),0_5px_18px_rgba(201,164,92,0.12)] sm:rounded-[26px]"
                    >
                      <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-transparent via-[#EFE8A8] to-transparent" />

                      <div className="relative p-3.5 sm:p-5 lg:p-6">
                        {/* 1 col to tablets; info + actions side by side from lg */}
                        <div className="grid w-full grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-start">
                          {/* LEFT */}
                          <div className="flex min-w-0 items-start gap-3 sm:gap-4">
                            <div
                              aria-hidden
                              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#C9A45C]/40 bg-gradient-to-br from-white via-[#EFE8A8] to-[#E8D8C5] text-xl text-[#806326] shadow-sm sm:h-14 sm:w-14 sm:rounded-2xl sm:text-2xl"
                            >
                              ◷
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                                <h3 className="min-w-0 break-words font-serif text-xl font-semibold leading-tight tracking-tight sm:text-2xl">
                                  {item.title}
                                </h3>

                                <span
                                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-bold uppercase tracking-wider ${
                                    item.isActive
                                      ? "bg-[#EFE8A8]/60 text-[#806326]"
                                      : "bg-red-50 text-red-600"
                                  }`}
                                >
                                  <span
                                    className={`h-1.5 w-1.5 rounded-full ${
                                      item.isActive
                                        ? "bg-[#C9A45C]"
                                        : "bg-red-500"
                                    }`}
                                  />
                                  {item.isActive ? "Active" : "Cancelled"}
                                </span>
                              </div>

                              <p className="mt-2 text-base leading-5 text-[#121414]/55">
                                {liveSession
                                  ? "Live session in progress"
                                  : nextSession
                                    ? formatDate(nextSession.scheduledAt)
                                    : "No upcoming session"}
                              </p>

                              <p className="mt-3 break-words text-base font-semibold leading-6 text-[#121414]/80 sm:mt-4 sm:text-sm">
                                {getScheduleDetails(item)}
                              </p>

                              <div className="mt-3 flex flex-wrap gap-2 sm:mt-4">
                                <span className={chip}>
                                  ◷ {item.durationMinutes} minutes
                                </span>
                                <span className={chip}>
                                  ▤ {item.sessions.length} sessions
                                </span>
                                {item.course && (
                                  <span className={`${chip} max-w-full break-words`}>
                                    {item.course.name}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* RIGHT: ACTIONS */}
                          <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-[#C9A45C]/25 bg-white/85 p-3.5 shadow-sm sm:p-4">
                            <div className="grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-2 lg:grid-cols-1">
                              <button
                                type="button"
                                aria-expanded={detailsOpen}
                                onClick={() =>
                                  setShowDetails(detailsOpen ? null : item.id)
                                }
                                className={`flex min-h-11 w-full items-center justify-center rounded-xl border border-[#C9A45C]/40 bg-white px-3 py-2.5 text-base font-semibold transition hover:bg-[#FAF5ED] ${focusRing}`}
                              >
                                {detailsOpen ? "Hide details ↑" : "View details ↓"}
                              </button>

                              {item.isActive && joinableSession && (
                                <button
                                  type="button"
                                  onClick={() => joinLiveClass(item.publicId)}
                                  disabled={!item.publicId}
                                  className={`lm-lift flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#C9A45C] bg-gradient-to-r from-[#EFE8A8] to-[#C9A45C] px-3 py-3 text-base font-bold shadow-sm disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
                                >
                                  ▶{" "}
                                  {joinableSession.status === "LIVE"
                                    ? "Join live session"
                                    : "Join class"}
                                </button>
                              )}
                            </div>

                            {item.isActive ? (
                              <button
                                type="button"
                                onClick={() => removeClass(item.id)}
                                className={`min-h-11 w-full border-t border-[#C9A45C]/15 pt-3 text-center text-sm font-semibold text-red-500 transition hover:text-red-700 ${focusRing}`}
                              >
                                Cancel class
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => deleteClass(item.id)}
                                disabled={deletingId === item.id}
                                className={`min-h-11 w-full border-t border-[#C9A45C]/15 pt-3 text-center text-sm font-semibold text-red-500 transition hover:text-red-700 disabled:opacity-50 ${focusRing}`}
                              >
                                {deletingId === item.id
                                  ? "Deleting..."
                                  : "Delete class"}
                              </button>
                            )}
                          </div>
                        </div>

                        {/* DETAILS */}
                        {detailsOpen && (
                          <div className="lm-pop mt-4 space-y-4 rounded-2xl border border-[#C9A45C]/25 bg-white/65 p-3.5 shadow-inner sm:mt-5 sm:space-y-5 sm:p-5">
                            <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
                              <div className="rounded-xl bg-[#FAF5ED]/70 p-3.5 sm:p-4">
                                <p className={sectionLabel}>Description</p>
                                <p className="mt-2 break-words text-base leading-6 text-[#121414]/65">
                                  {item.description || "No description added."}
                                </p>
                              </div>

                              <div className="rounded-xl bg-[#FAF5ED]/70 p-3.5 sm:p-4">
                                <p className={sectionLabel}>Meeting access</p>
                                <p className="mt-2 text-base leading-6 text-[#121414]/65">
                                  One permanent student meeting URL is shared
                                  across all scheduled sessions. The same link
                                  becomes active whenever the next session
                                  starts.
                                </p>
                              </div>
                            </div>

                            {/* PERMANENT URL */}
                            <div className="rounded-xl border border-[#C9A45C]/25 bg-white p-3 sm:p-4">
                              <label
                                htmlFor={`meeting-url-${item.id}`}
                                className="mb-2 block text-sm font-bold uppercase tracking-wider text-[#A17B36]"
                              >
                                Permanent student meeting URL
                              </label>

                              <div className="flex min-w-0 flex-col gap-2 md:flex-row">
                                <input
                                  id={`meeting-url-${item.id}`}
                                  readOnly
                                  value={permanentMeetingUrl}
                                  onFocus={(e) => e.currentTarget.select()}
                                  className="min-h-11 min-w-0 flex-1 truncate rounded-lg border border-[#C9A45C]/25 bg-[#FAF5ED] px-3 py-2.5 text-base text-[#121414]/70 outline-none sm:text-[12px]"
                                />

                                <div className="grid grid-cols-2 gap-2 md:flex">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      copyMeetingLink(item.publicId, item.id)
                                    }
                                    disabled={!item.publicId}
                                    className={`min-h-11 rounded-lg border border-[#C9A45C]/45 bg-[#EFE8A8]/40 px-4 py-2.5 text-base font-bold text-[#806326] hover:bg-[#EFE8A8]/70 disabled:opacity-40 ${focusRing}`}
                                  >
                                    {copiedClassId === item.id
                                      ? "✓ Copied"
                                      : "▣ Copy link"}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => joinLiveClass(item.publicId)}
                                    disabled={!item.isActive || !item.publicId}
                                    className={`min-h-11 rounded-lg border border-[#C9A45C] bg-gradient-to-br from-[#EFE8A8] to-[#C9A45C] px-4 py-2.5 text-base font-bold disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`}
                                  >
                                    ▶ Join
                                  </button>
                                </div>
                              </div>

                              <p className="mt-2 text-sm leading-5 text-[#121414]/40">
                                Share this URL with students. It is reused for
                                every scheduled session in this class.
                              </p>
                            </div>

                            {/* SESSIONS */}
                            <div>
                              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                <p className={sectionLabel}>Scheduled sessions</p>
                                <span className="text-sm text-[#121414]/45">
                                  {item.sessions.length} total
                                </span>
                              </div>

                              {item.sessions.length === 0 ? (
                                <p className="rounded-xl bg-[#FAF5ED] p-4 text-base text-[#121414]/55">
                                  No sessions generated.
                                </p>
                              ) : (
                                <div className="lm-scroll grid max-h-[28rem] gap-2.5 overflow-y-auto overscroll-contain pr-1 sm:gap-3 xl:grid-cols-2">
                                  {item.sessions.map((session) => (
                                    <div
                                      key={session.id}
                                      className="min-w-0 rounded-xl border border-[#C9A45C]/25 bg-white p-3 sm:p-4"
                                    >
                                      <div className="flex flex-col gap-2.5 min-[420px]:flex-row min-[420px]:items-center min-[420px]:justify-between">
                                        <div className="min-w-0">
                                          <p className="break-words text-base font-bold sm:text-sm">
                                            {formatDate(session.scheduledAt)}
                                          </p>
                                          <p className="mt-1 text-sm text-[#121414]/45">
                                            {session.durationMinutes} minutes ·
                                            Session #{session.id}
                                          </p>
                                        </div>
                                        <StatusBadge status={session.status} />
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          )}

          {/* RECORDINGS */}
          {activeTab === "Recordings" && (
            <div className="grid gap-3 bg-[#FAF5ED]/50 p-2.5 sm:gap-4 sm:p-5 lg:p-7 xl:grid-cols-2">
              {loading ? (
                <>
                  <ClassSkeleton />
                  <ClassSkeleton />
                </>
              ) : filteredRecordings.length === 0 ? (
                <div className="rounded-2xl border-2 border-dashed border-[#C9A45C]/40 bg-white px-4 py-12 text-center sm:py-14 xl:col-span-2">
                  <span
                    aria-hidden
                    className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EFE8A8]/60 text-2xl"
                  >
                    ▷
                  </span>
                  <h3 className="mt-4 font-serif text-xl sm:text-2xl">
                    {search ? "No matching recordings" : "No recordings yet"}
                  </h3>
                  <p className="mx-auto mt-2 max-w-md text-base leading-6 text-[#121414]/50 sm:text-sm">
                    Recordings appear here after a live session has been
                    recorded.
                  </p>
                </div>
              ) : (
                filteredRecordings.map((recording) => (
                  <article
                    key={recording.id}
                    className="min-w-0 rounded-2xl border border-[#C9A45C]/35 bg-white p-3.5 shadow-sm sm:p-5"
                  >
                    <div className="flex min-w-0 flex-col gap-3 sm:gap-4">
                      <div className="flex min-w-0 items-start gap-3 sm:gap-4">
                        <span
                          aria-hidden
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#EFE8A8] to-[#E8D8C5] text-xl sm:h-14 sm:w-14 sm:rounded-2xl sm:text-xl"
                        >
                          ▶
                        </span>
                        <div className="min-w-0 flex-1">
                          <h3 className="break-words text-base font-bold sm:text-base">
                            {recording.title}
                          </h3>
                          <p className="mt-1 text-sm text-[#121414]/50 sm:text-xs">
                            {formatDate(recording.session?.scheduledAt)}
                          </p>
                          <p className="mt-2 break-words text-sm text-[#A17B36]">
                            Course: {recording.course?.name || "Not assigned"}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <StatusBadge status={recording.status} />
                        <span className="rounded-full border border-[#C9A45C]/35 bg-[#EFE8A8]/35 px-3 py-1.5 text-sm font-bold uppercase text-[#806326]">
                          {recording.visibility}
                        </span>
                      </div>
                    </div>

                    <p className="mt-4 border-t border-[#C9A45C]/15 pt-3 text-sm leading-5 text-[#121414]/45 sm:text-xs">
                      Course assignment and publishing controls will be enabled
                      in the recording-management API step.
                    </p>
                  </article>
                ))
              )}
            </div>
          )}
        </section>

        {/* FOOTER */}
        <footer className="flex flex-col gap-2 border-t border-[#C9A45C]/25 py-5 text-center sm:flex-row sm:items-center sm:justify-between sm:py-6 sm:text-left">
          <p className="text-sm text-[#121414]/45 sm:text-xs">
            © 2026 KBC Saloon Academy (Kavyas Beauty Centre)
          </p>
          <p className="text-sm font-semibold text-[#A17B36]">
            Beauty • Education • Excellence
          </p>
        </footer>
      </div>
    </div>
  );
}