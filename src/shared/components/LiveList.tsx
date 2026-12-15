"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type LiveSession = {
  id: number;
  title: string;
  scheduledAt: string;
  durationMinutes: number;
  status: "SCHEDULED" | "LIVE" | "COMPLETED" | "CANCELLED";
};

type LiveClass = {
  id: number;
  publicId: string; // Permanent series URL ID -> /live/[publicId]
  title: string;
  description: string | null;
  frequency: string;
  course: {
    id: number;
    title: string;
  } | null;
  sessions: LiveSession[];
};

// Students can join exactly at the scheduled start time.
const JOIN_EARLY_MINUTES = 0;
const REFRESH_INTERVAL_MS = 15000;

function canJoinSession(session: LiveSession, now: number) {
  if (session.status === "LIVE") return true;
  if (session.status !== "SCHEDULED") return false;

  const startsAt = new Date(session.scheduledAt).getTime();
  if (Number.isNaN(startsAt)) return false;

  const endsAt = startsAt + session.durationMinutes * 60 * 1000;

  return now >= startsAt - JOIN_EARLY_MINUTES * 60 * 1000 && now <= endsAt;
}

// A session stays on screen while it is LIVE, or until its end time passes.
function isSessionVisible(session: LiveSession, now: number) {
  if (session.status === "LIVE") return true;
  if (session.status !== "SCHEDULED") return false;

  const startsAt = new Date(session.scheduledAt).getTime();
  if (Number.isNaN(startsAt)) return false;

  return now <= startsAt + session.durationMinutes * 60 * 1000;
}

// LIVE session first, then by date (earliest first).
function sortSessions(a: LiveSession, b: LiveSession) {
  const aLive = a.status === "LIVE" ? 0 : 1;
  const bLive = b.status === "LIVE" ? 0 : 1;
  if (aLive !== bLive) return aLive - bLive;
  return (
    new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime()
  );
}

export default function LiveList() {
  const [liveClasses, setLiveClasses] = useState<LiveClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => Date.now());
  // Which recurring classes are expanded (by LiveClass id)
  const [expanded, setExpanded] = useState<Set<number>>(new Set());

  useEffect(() => {
    let cancelled = false;

    async function fetchLiveClasses(showLoader: boolean) {
      try {
        const response = await fetch("/api/student/live-classes", {
          cache: "no-store",
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Unable to load live classes.");
        }

        if (!cancelled) {
          setLiveClasses(result.data ?? []);
          setError("");
          setNow(Date.now());
        }
      } catch (err) {
        // Keep showing old data if a background refresh fails.
        if (!cancelled && showLoader) {
          setError(
            err instanceof Error ? err.message : "Something went wrong."
          );
        }
      } finally {
        if (!cancelled && showLoader) setLoading(false);
      }
    }

    fetchLiveClasses(true);

    // Auto-refresh so the Join button enables as soon as the class goes live.
    const interval = window.setInterval(
      () => fetchLiveClasses(false),
      REFRESH_INTERVAL_MS
    );

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, []);

  // Tick every second so the Join button enables exactly at class time.
  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(tick);
  }, []);

  const toggleExpanded = (id: number) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const formatDate = (date: string) =>
    new Date(date).toLocaleDateString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "long",
      year: "numeric",
    });

  const formatDay = (date: string) =>
    new Date(date).toLocaleDateString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
    });

  const formatMonth = (date: string) =>
    new Date(date).toLocaleDateString("en-IN", {
      timeZone: "Asia/Kolkata",
      month: "short",
    });

  const formatTime = (date: string) =>
    new Date(date).toLocaleTimeString("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });

  const statusStyles = {
    SCHEDULED: "bg-[#F5EBD2] text-[#856020] border-[#DCC38C]",
    LIVE: "bg-[#E2F3E7] text-[#287A42] border-[#B6DCC0]",
    COMPLETED: "bg-[#ECEAE5] text-[#777064] border-[#D8D3C8]",
    CANCELLED: "bg-[#FBE7E4] text-[#B34A3D] border-[#EBC3BD]",
  };

  const statusLabels = {
    SCHEDULED: "Upcoming",
    LIVE: "Live Now",
    COMPLETED: "Completed",
    CANCELLED: "Cancelled",
  };

  const joinButtonBase =
    "inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#A77B32] to-[#C9A45C] px-5 py-3 text-xs font-bold text-white shadow-md";

  const visibleClasses = liveClasses
    .map((item) => ({
      ...item,
      sessions: item.sessions
        .filter((session) => isSessionVisible(session, now))
        .sort(sortSessions),
    }))
    .filter((item) => item.sessions.length > 0);

  // One session card (same design as before)
  const renderSession = (liveClass: LiveClass, session: LiveSession) => {
    const joinable =
      Boolean(liveClass.publicId) && canJoinSession(session, now);

    const isLive = session.status === "LIVE";

    return (
      <div
        key={session.id}
        className="rounded-2xl border border-[#E9DFC9] bg-[#FBF7EE] p-4 sm:p-5"
      >
        {/* Session status */}
        <div className="mb-4 flex items-center justify-between gap-2">
          <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#A17A35]">
            Class Schedule
          </span>

          <span
            className={`rounded-full border px-3 py-1 text-[10px] font-bold ${
              statusStyles[session.status]
            }`}
          >
            {statusLabels[session.status]}
          </span>
        </div>

        {/* Date and time */}
        <div className="grid grid-cols-2 gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl border border-[#E3D0A9] bg-[#F2E6CD]">
              <span className="text-[9px] font-bold uppercase text-[#99732F]">
                {formatMonth(session.scheduledAt)}
              </span>
              <span className="text-lg font-bold leading-none text-[#4A3820]">
                {formatDay(session.scheduledAt)}
              </span>
            </div>

            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#A18D6C]">
                Date
              </p>
              <p className="mt-1 text-xs font-bold text-[#443725]">
                {formatDate(session.scheduledAt)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E3D0A9] bg-[#F2E6CD] text-lg text-[#866329]">
              ◷
            </div>

            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#A18D6C]">
                Time
              </p>
              <p className="mt-1 text-xs font-bold text-[#443725]">
                {formatTime(session.scheduledAt)}
              </p>
            </div>
          </div>
        </div>

        {/* Duration and join */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5D9C1] pt-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#A18D6C]">
              Duration
            </p>
            <p className="mt-1 text-sm font-bold text-[#443725]">
              ◷ {session.durationMinutes} minutes
            </p>
          </div>

          {joinable ? (
            <Link
              href={`/live/${encodeURIComponent(liveClass.publicId)}`}
              className={`${joinButtonBase} transition hover:-translate-y-0.5 hover:brightness-110 hover:shadow-lg`}
            >
              <span>▶</span>
              {isLive ? "Join Live Class" : "Join Waiting Room"}
            </Link>
          ) : (
            <button
              type="button"
              disabled
              title={
                session.status === "SCHEDULED"
                  ? "Joining opens at the scheduled class time."
                  : "This session is no longer available to join."
              }
              className={`${joinButtonBase} cursor-not-allowed opacity-50`}
            >
              <span>▶</span>
              Join Live Class
            </button>
          )}
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="rounded-[24px] border border-[#E4D3B2] bg-[#FFFDF8] p-8 text-center shadow-sm">
        <div className="mx-auto mb-3 h-10 w-10 animate-spin rounded-full border-4 border-[#E9DDBF] border-t-[#A77B32]" />
        <p className="text-sm font-medium text-[#75664D]">
          Loading your live classes...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-[24px] border border-red-200 bg-[#FFF8F6] p-6 text-center">
        <p className="mb-2 text-2xl">!</p>
        <p className="font-semibold text-red-700">
          Unable to load live classes
        </p>
        <p className="mt-1 text-sm text-red-500">{error}</p>
      </div>
    );
  }

  if (visibleClasses.length === 0) {
    return (
      <div className="rounded-[24px] border border-[#E5D4B5] bg-[#FFFDF8] px-6 py-12 text-center shadow-[0_8px_30px_rgba(89,65,28,0.05)]">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F4E9D1] text-3xl">
          🎥
        </div>
        <h3 className="font-serif text-xl font-bold text-[#30271C]">
          No Live Classes Yet
        </h3>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[#887B65]">
          Your upcoming live learning sessions will appear here once they are
          scheduled.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Section heading */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.28em] text-[#A77B32]">
            Live Learning
          </p>
          <h2 className="font-serif text-2xl font-bold text-[#30271C] sm:text-3xl">
            Your Live Classes
          </h2>
          <p className="mt-2 text-sm text-[#887B65]">
            Learn, interact and grow with your beauty experts.
          </p>
        </div>

        <div className="rounded-full border border-[#E3D0A9] bg-[#FFF9EB] px-4 py-2 text-xs font-semibold text-[#866329]">
          {visibleClasses.reduce(
            (total, item) => total + item.sessions.length,
            0
          )}{" "}
          Sessions
        </div>
      </div>

      {/* Live class cards */}
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
        {visibleClasses.map((liveClass) => {
          const [firstSession, ...moreSessions] = liveClass.sessions;
          const isOpen = expanded.has(liveClass.id);
          const panelId = `more-sessions-${liveClass.id}`;

          return (
            <div
              key={liveClass.id}
              className="group overflow-hidden rounded-[24px] border border-[#E4D3B2] bg-[#FFFDF8] shadow-[0_8px_30px_rgba(89,65,28,0.06)] transition-all duration-300 hover:border-[#C9A45C] hover:shadow-[0_14px_35px_rgba(89,65,28,0.12)]"
            >
              {/* Card header */}
              <div className="relative overflow-hidden bg-gradient-to-br from-[#29241A] via-[#211D16] to-[#11100D] p-5 sm:p-6">
                <div className="absolute -right-8 -top-10 h-36 w-36 rounded-full border border-[#C9A45C]/20" />
                <div className="absolute -right-2 -top-4 h-24 w-24 rounded-full border border-[#C9A45C]/20" />

                <div className="relative flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#C9A45C]/40 bg-[#C9A45C]/10 text-2xl">
                    🎥
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="mb-2 text-[9px] font-bold uppercase tracking-[0.24em] text-[#C9A45C]">
                      KBC Beauty Academy
                    </p>

                    <h3 className="font-serif text-lg font-bold leading-snug text-[#F5E6C2] sm:text-xl">
                      {liveClass.title}
                    </h3>

                    <p className="mt-1.5 text-sm text-[#D0C3A9]">
                      {liveClass.course?.title ?? "Beauty Course"}
                    </p>
                  </div>

                  <div className="hidden shrink-0 text-2xl text-[#C9A45C] sm:block">
                    ✦
                  </div>
                </div>

                {liveClass.description && (
                  <p className="relative mt-4 border-t border-white/10 pt-3 text-xs leading-5 text-[#C5B99F]">
                    {liveClass.description}
                  </p>
                )}
              </div>

              {/* Sessions */}
              <div className="space-y-4 p-5 sm:p-6">
                {/* Always show the live / next session */}
                {renderSession(liveClass, firstSession)}

                {/* Remaining sessions only after expand */}
                {moreSessions.length > 0 && (
                  <>
                    <div
                      id={panelId}
                      hidden={!isOpen}
                      className="space-y-4"
                    >
                      {isOpen &&
                        moreSessions.map((session) =>
                          renderSession(liveClass, session)
                        )}
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleExpanded(liveClass.id)}
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#E3D0A9] bg-[#FFF9EB] px-4 py-2.5 text-xs font-bold text-[#866329] transition hover:bg-[#F8EDD0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A77B32]"
                    >
                      {isOpen
                        ? "Show less"
                        : `Show ${moreSessions.length} more ${
                            moreSessions.length === 1 ? "session" : "sessions"
                          }`}
                      <span
                        aria-hidden
                        className={`transition-transform ${
                          isOpen ? "rotate-180" : ""
                        }`}
                      >
                        ▾
                      </span>
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}