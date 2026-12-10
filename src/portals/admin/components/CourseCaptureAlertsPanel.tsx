"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Ban,
  CheckCircle2,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";

type CourseCaptureAlert = {
  id: number;
  userId: number;
  studentName: string;
  studentEmail: string;
  courseId: number;
  courseTitle: string;
  lessonId: number;
  lessonTitle: string;
  attemptCount: number;
  status: string;
  isPaused: boolean;
  lastReason: string;
  lastAttemptAt: string;
  pausedAt: string | null;
  resolvedAt: string | null;
  restrictedAt?: string | null;
  lessonIncidentCount?: number;
};

function formatTimestamp(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function StatusPill({ status }: { status: string }) {
  if (status === "RESUMED") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
        Resumed
      </span>
    );
  }
  if (status === "RESTRICTED") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-300 bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-800">
        Restricted
      </span>
    );
  }
  if (status === "PAUSED") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
        Paused
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
      Warning
    </span>
  );
}

export default function CourseCaptureAlertsPanel() {
  const [alerts, setAlerts] = useState<CourseCaptureAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  const loadAlerts = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setRefreshing(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/course-capture-alerts", {
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || "Unable to load course capture alerts.");
        return;
      }
      setAlerts(Array.isArray(data.alerts) ? data.alerts : []);
    } catch {
      setError("Network error while loading course capture alerts.");
    } finally {
      inFlightRef.current = false;
      setRefreshing(false);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAlerts();

    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") {
        void loadAlerts();
      }
    };

    const intervalId = window.setInterval(refreshIfVisible, 15_000);
    window.addEventListener("focus", refreshIfVisible);
    document.addEventListener("visibilitychange", refreshIfVisible);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refreshIfVisible);
      document.removeEventListener("visibilitychange", refreshIfVisible);
    };
  }, [loadAlerts]);

  const handleAction = async (id: number, action: "resume" | "restrict") => {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch("/api/admin/course-capture-alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || "Unable to update moderation status.");
        return;
      }
      await loadAlerts();
    } catch {
      setError("Network error while updating moderation status.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="rounded-2xl border border-[#E6D7BE] bg-white p-5 shadow-[0_10px_28px_rgba(18,20,20,0.05)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFE5D5] pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#98702E]">
            <ShieldAlert className="h-4 w-4" />
            Recorded Course Protection
          </div>
          <h2 className="mt-1 font-serif text-xl font-semibold text-[#17140D]">
            Course Video Capture Alerts
          </h2>
          <p className="mt-0.5 text-xs text-[#6B6255]">
            Review screenshot and screen-recording attempts on recorded lessons.
            Resume or Restrict applies to the student&apos;s whole course.
          </p>
        </div>

        <button
          type="button"
          disabled={refreshing}
          onClick={() => void loadAlerts()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8D5B4] bg-[#FAF5ED] px-3.5 py-2 text-xs font-semibold text-[#17140D] transition hover:border-[#C9A45C] disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {error && (
        <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </p>
      )}

      {loading ? (
        <p className="py-8 text-center text-xs text-[#6B6255]">
          Loading capture alerts...
        </p>
      ) : alerts.length === 0 ? (
        <p className="py-8 text-center text-xs text-[#6B6255]">
          No recorded-course capture alerts detected.
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full table-auto text-left text-xs">
            <thead className="border-b border-[#EADCC4] bg-[#FBF6EE] text-[11px] font-semibold uppercase tracking-wider text-[#777064]">
              <tr>
                <th className="px-3 py-3">Student</th>
                <th className="px-3 py-3">Course &amp; Lesson</th>
                <th className="px-3 py-3">Attempts &amp; Reason</th>
                <th className="px-3 py-3">Timestamp</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE5D5]">
              {alerts.map((alert) => (
                <tr key={alert.id} className="align-top">
                  <td className="px-3 py-3">
                    <p className="font-semibold text-[#17140D]">
                      {alert.studentName}
                    </p>
                    <p className="text-[11px] text-[#6B6255]">
                      {alert.studentEmail}
                    </p>
                  </td>
                  <td className="px-3 py-3">
                    <p className="font-medium text-[#17140D]">
                      {alert.courseTitle}
                    </p>
                    <p className="text-[11px] text-[#6B6255]">
                      Last lesson: {alert.lessonTitle}
                    </p>
                  </td>
                  <td className="px-3 py-3">
                    <p className="font-semibold text-[#17140D]">
                      {alert.attemptCount} attempt
                      {alert.attemptCount === 1 ? "" : "s"}
                    </p>
                    <p className="font-mono text-[11px] text-[#98702E]">
                      {alert.lastReason}
                    </p>
                  </td>
                  <td className="px-3 py-3 text-[#6B6255]">
                    <p>{formatTimestamp(alert.lastAttemptAt)}</p>
                    {alert.restrictedAt && alert.isPaused && (
                      <p className="text-[11px] text-rose-700">
                        Restricted {formatTimestamp(alert.restrictedAt)}
                      </p>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <StatusPill status={alert.status} />
                  </td>
                  <td className="px-3 py-3 text-right">
                    <div className="inline-flex flex-wrap justify-end gap-1.5">
                      {(alert.isPaused || alert.status === "WARNING") && (
                        <button
                          type="button"
                          disabled={busyId === alert.id}
                          onClick={() => void handleAction(alert.id, "resume")}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Resume course
                        </button>
                      )}
                      {alert.status !== "RESTRICTED" && (
                        <button
                          type="button"
                          disabled={busyId === alert.id}
                          onClick={() =>
                            void handleAction(alert.id, "restrict")
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                        >
                          <Ban className="h-3.5 w-3.5" />
                          Restrict course
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
