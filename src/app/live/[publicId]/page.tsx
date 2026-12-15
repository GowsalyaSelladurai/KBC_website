"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useParams, useSearchParams } from "next/navigation";
import {
  Chat,
  LiveKitRoom,
  ParticipantTile,
  RoomAudioRenderer,
  useParticipants,
  useRoomContext,
  useTrackToggle,
  useTracks,
} from "@livekit/components-react";
import { Track } from "livekit-client";
import "@livekit/components-styles";
import {
  useCaptureGuard,
  useWindowObscured,
  type CaptureReason,
} from "@/shared/live-room/token/hooks/useCaptureGuard";

type MeetingDetails = {
  publicId: string;
  sessionPublicId: string;
  token: string;
  serverUrl: string;
  roomName: string;
  sessionTitle: string;
};

type RecordingState = "idle" | "recording" | "uploading";
type TrackRef = ReturnType<typeof useTracks>[number];
type PanelName = "chat" | "people" | null;

type ModerationAlert = {
  id: number;
  studentId: number;
  attemptCount: number;
  status: string;
  isPaused: boolean;
  lastReason: string | null;
  lastAttemptAt: string | null;
  pausedAt: string | null;
  student: {
    name: string;
    email: string;
  };
};

const REASON_LABELS: Record<string, string> = {
  "print-screen": "Print Screen key",
  "snipping-tool": "Snipping Tool (Win+Shift+S)",
  "mac-screenshot": "Mac screenshot shortcut",
  "screen-record": "Screen recording attempt",
  print: "Print / Save as PDF",
  unknown: "Unknown",
};

const GLASS_DARK =
  "rounded-3xl border border-[#C9A45C]/35 bg-[#FAF5ED]/[0.05] text-[#FAF5ED] shadow-[0_0_40px_rgba(201,164,92,0.14)] backdrop-blur-xl";

const IVORY_CARD =
  "border border-[#C9A45C]/60 bg-gradient-to-br from-[#FFFFFF] via-[#FAF5ED] to-[#E8D8C5]/70 shadow-[0_0_70px_rgba(201,164,92,0.32),0_30px_80px_rgba(0,0,0,0.55)]";

const GOLD_BTN =
  "border border-[#C9A45C] bg-gradient-to-br from-[#EFE8A8] via-[#EFE8A8] to-[#C9A45C] text-[#121414] shadow-[0_8px_24px_rgba(201,164,92,0.45),inset_0_1px_0_rgba(255,255,255,0.7)] transition hover:-translate-y-0.5 hover:shadow-[0_12px_34px_rgba(201,164,92,0.7)]";

const GLOBAL_CSS = `
@keyframes kbcPulse{0%,100%{box-shadow:0 0 0 0 rgba(201,164,92,.45)}50%{box-shadow:0 0 22px 5px rgba(201,164,92,.5)}}
.kbc-glow-pulse{animation:kbcPulse 2.4s ease-in-out infinite;}
@media (prefers-reduced-motion: reduce){.kbc-glow-pulse{animation:none!important;}}
.kbc-dust{
  opacity:.55;
  background-image:
    radial-gradient(rgba(201,164,92,.7) 1px,transparent 1.6px),
    radial-gradient(rgba(239,232,168,.5) 1px,transparent 1.6px);
  background-size:96px 96px,150px 150px;
  background-position:0 0,48px 64px;
  -webkit-mask-image:radial-gradient(ellipse at center,#000 25%,transparent 78%);
  mask-image:radial-gradient(ellipse at center,#000 25%,transparent 78%);
}
.kbc-tile{position:relative;overflow:hidden;border-radius:1rem;background:#121414;border:1px solid rgba(201,164,92,.35);}
.kbc-tile .lk-participant-tile{width:100%;height:100%;border-radius:1rem;}
.kbc-tile .lk-participant-media-video{object-fit:cover;}
.kbc-tile[data-share="true"] .lk-participant-media-video{object-fit:contain;background:#121414;}
.kbc-tile .lk-participant-metadata{left:.5rem;bottom:.5rem;right:auto;}
.kbc-tile .lk-participant-metadata-item{border-radius:9999px;background:rgba(250,245,237,.92);color:#121414;padding:.2rem .6rem;font-size:11px;font-weight:600;}
.kbc-tile .lk-participant-metadata-item svg{color:#121414;}
.kbc-tile .lk-participant-placeholder{background:#121414;}
.kbc-tile .lk-participant-placeholder svg{color:#C9A45C;opacity:.55;}
.kbc-tile.kbc-speaking{border-color:#C9A45C;box-shadow:0 0 0 2px #C9A45C,0 0 28px rgba(201,164,92,.65);}
.kbc-chat .lk-chat{background:transparent;border:0;height:100%;width:100%;color:#FAF5ED;--lk-bg2:transparent;--lk-fg:#FAF5ED;}
.kbc-chat .lk-chat-entry,.kbc-chat .lk-meta-data{color:rgba(250,245,237,.6);}
.kbc-chat .lk-message-body{background:rgba(250,245,237,.08);color:#FAF5ED;border-radius:.9rem;border:1px solid rgba(201,164,92,.2);}
.kbc-chat .lk-chat-header{display:none;}
.kbc-chat .lk-chat-messages{padding:.25rem .25rem 0;}
.kbc-chat .lk-chat-form{border-top:1px solid rgba(201,164,92,.35);padding:.6rem 0 0;}
.kbc-chat .lk-chat-form-input{border-radius:9999px;background:rgba(250,245,237,.08);border:1px solid rgba(201,164,92,.5);color:#FAF5ED;}
.kbc-chat .lk-chat-form-button{border-radius:9999px;background:linear-gradient(135deg,#EFE8A8,#C9A45C);color:#121414;font-weight:700;}
.kbc-scroll::-webkit-scrollbar{width:6px;height:6px;}
.kbc-scroll::-webkit-scrollbar-thumb{background:rgba(201,164,92,.6);border-radius:9999px;}
@media print{body *{visibility:hidden!important;}}
`;

function Backdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden bg-[#121414]">
      <div className="absolute -left-32 -top-20 h-[30rem] w-[30rem] rounded-full bg-[#C9A45C]/20 blur-[140px]" />
      <div className="absolute -right-24 top-1/3 h-[26rem] w-[26rem] rounded-full bg-[#EFE8A8]/10 blur-[150px]" />
      <div className="absolute -bottom-40 left-1/3 h-[28rem] w-[28rem] rounded-full bg-[#C9A45C]/15 blur-[150px]" />
      <div className="kbc-dust absolute inset-0" />
      <div className="absolute -left-20 top-[22%] h-px w-[150%] rotate-[24deg] bg-gradient-to-r from-transparent via-[#C9A45C]/50 to-transparent" />
      <div className="absolute -left-20 top-[24%] h-px w-[150%] rotate-[24deg] bg-gradient-to-r from-transparent via-[#EFE8A8]/20 to-transparent" />
    </div>
  );
}

type IconName =
  | "mic"
  | "micOff"
  | "video"
  | "videoOff"
  | "screen"
  | "users"
  | "chat"
  | "leave"
  | "record"
  | "stop"
  | "close"
  | "copy"
  | "grid"
  | "spotlight"
  | "left"
  | "right";

function Icon({
  name,
  className = "h-5 w-5",
}: {
  name: IconName;
  className?: string;
}) {
  const paths: Record<IconName, ReactNode> = {
    mic: (
      <>
        <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
        <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
        <line x1="12" x2="12" y1="19" y2="22" />
      </>
    ),
    micOff: (
      <>
        <line x1="2" x2="22" y1="2" y2="22" />
        <path d="M18.89 13.23A7.12 7.12 0 0 0 19 12v-2" />
        <path d="M5 10v2a7 7 0 0 0 12 5" />
        <path d="M15 9.34V5a3 3 0 0 0-5.68-1.33" />
        <path d="M9 9v3a3 3 0 0 0 5.12 2.12" />
        <line x1="12" x2="12" y1="19" y2="22" />
      </>
    ),
    video: (
      <>
        <path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5" />
        <rect x="2" y="6" width="14" height="12" rx="2" />
      </>
    ),
    videoOff: (
      <>
        <path d="M10.66 6H14a2 2 0 0 1 2 2v2.5l5.248-3.062A.5.5 0 0 1 22 7.87v8.196" />
        <path d="M16 16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h2" />
        <line x1="2" x2="22" y1="2" y2="22" />
      </>
    ),
    screen: (
      <>
        <rect width="20" height="14" x="2" y="3" rx="2" />
        <line x1="8" x2="16" y1="21" y2="21" />
        <line x1="12" x2="12" y1="17" y2="21" />
      </>
    ),
    users: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </>
    ),
    chat: (
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    ),
    leave: (
      <>
        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
        <polyline points="16 17 21 12 16 7" />
        <line x1="21" x2="9" y1="12" y2="12" />
      </>
    ),
    record: <circle cx="12" cy="12" r="6" fill="currentColor" />,
    stop: (
      <rect
        x="6"
        y="6"
        width="12"
        height="12"
        rx="2"
        fill="currentColor"
      />
    ),
    close: (
      <>
        <line x1="18" x2="6" y1="6" y2="18" />
        <line x1="6" x2="18" y1="6" y2="18" />
      </>
    ),
    copy: (
      <>
        <rect width="14" height="14" x="8" y="8" rx="2" />
        <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
      </>
    ),
    grid: (
      <>
        <rect width="7" height="7" x="3" y="3" rx="1" />
        <rect width="7" height="7" x="14" y="3" rx="1" />
        <rect width="7" height="7" x="14" y="14" rx="1" />
        <rect width="7" height="7" x="3" y="14" rx="1" />
      </>
    ),
    spotlight: (
      <>
        <rect width="13" height="18" x="2" y="3" rx="2" />
        <rect width="4" height="4" x="18" y="3" rx="1" />
        <rect width="4" height="4" x="18" y="10" rx="1" />
        <rect width="4" height="4" x="18" y="17" rx="1" />
      </>
    ),
    left: <polyline points="15 18 9 12 15 6" />,
    right: <polyline points="9 18 15 12 9 6" />,
  };

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

function formatDuration(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;

  return [hours, minutes, remainingSeconds]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);

  if (parts.length === 0) return "?";

  return (parts[0][0] + (parts[1]?.[0] ?? "")).toUpperCase();
}

function useIsNarrow() {
  const [narrow, setNarrow] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");

    const update = () => setNarrow(mq.matches);

    update();
    mq.addEventListener("change", update);

    return () => mq.removeEventListener("change", update);
  }, []);

  return narrow;
}

function Tile({
  trackRef,
  speaking,
  className = "",
}: {
  trackRef: TrackRef;
  speaking?: boolean;
  className?: string;
}) {
  const isShare = trackRef.source === Track.Source.ScreenShare;

  return (
    <div
      className={`kbc-tile ${speaking ? "kbc-speaking" : ""} ${className}`}
      data-share={isShare ? "true" : "false"}
    >
      <ParticipantTile trackRef={trackRef} />
    </div>
  );
}

function CtrlBtn({
  label,
  onClick,
  off = false,
  danger = false,
  active = false,
  disabled = false,
  className = "",
  children,
}: {
  label: string;
  onClick: () => void;
  off?: boolean;
  danger?: boolean;
  active?: boolean;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const tone = danger
    ? "bg-[#FAF5ED] text-[#121414] hover:bg-[#EFE8A8] shadow-[0_0_18px_rgba(250,245,237,0.35)]"
    : off
      ? "border border-[#C9A45C]/70 bg-[#C9A45C]/20 text-[#EFE8A8] hover:bg-[#C9A45C]/30"
      : active
        ? "bg-gradient-to-br from-[#EFE8A8] to-[#C9A45C] text-[#121414] shadow-[0_0_20px_rgba(201,164,92,0.6)]"
        : "bg-[#FAF5ED]/10 text-[#FAF5ED] hover:bg-[#C9A45C]/30 hover:shadow-[0_0_18px_rgba(201,164,92,0.4)]";

  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      disabled={disabled}
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EFE8A8] disabled:cursor-not-allowed disabled:opacity-40 ${tone} ${className}`}
    >
      {children}
    </button>
  );
}

/* MAIN STAGE */

type StageLayout = "focus" | "gallery";

// Columns / rows for the equal-size grid (Teams style).
function gridShape(count: number, narrow: boolean) {
  const cols = narrow ? (count <= 1 ? 1 : 2) : count <= 1 ? 1 : count <= 4 ? 2 : 3;

  return { cols, rows: Math.max(1, Math.ceil(count / cols)) };
}

function PageArrow({
  dir,
  disabled,
  onClick,
}: {
  dir: "left" | "right";
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={dir === "left" ? "Previous page" : "Next page"}
      title={dir === "left" ? "Previous page" : "Next page"}
      onClick={onClick}
      disabled={disabled}
      className="flex h-10 w-10 shrink-0 items-center justify-center self-center rounded-full border border-[#C9A45C]/60 bg-[#121414] text-[#EFE8A8] shadow-[0_0_18px_rgba(201,164,92,0.35)] transition hover:bg-[#C9A45C]/30 disabled:cursor-not-allowed disabled:opacity-30"
    >
      <Icon name={dir} />
    </button>
  );
}

function ParticipantStage({
  panelOpen,
  isAdmin,
}: {
  panelOpen: boolean;
  isAdmin: boolean;
}) {
  const narrow = useIsNarrow();

  // Only the admin can switch to the gallery. It is local to the admin's own
  // screen; students always see the admin on the big stage.
  const [layout, setLayout] = useState<StageLayout>("focus");
  const [page, setPage] = useState(0);

  const tracks = useTracks(
    [
      { source: Track.Source.Camera, withPlaceholder: true },
      { source: Track.Source.ScreenShare, withPlaceholder: false },
    ],
    { onlySubscribed: false }
  );

  const isAdminParticipant = (track: TrackRef) =>
    track.participant.identity.startsWith("admin-");

  const isStudentParticipant = (track: TrackRef) =>
    !isAdminParticipant(track);

  const adminScreen = tracks.find(
    (track) =>
      isAdminParticipant(track) &&
      track.source === Track.Source.ScreenShare
  );

  const adminCamera = tracks.find(
    (track) =>
      isAdminParticipant(track) &&
      track.source === Track.Source.Camera
  );

  const mainTrack = adminScreen ?? adminCamera;

  const studentTracks = tracks.filter(
    (track) =>
      isStudentParticipant(track) &&
      track.source === Track.Source.Camera
  );

  const keyOf = (track: TrackRef) =>
    `${track.participant.identity}-${track.source}`;

  // GALLERY DATA: everyone in equal boxes, admin first, split into pages.
  const adminCameras = tracks.filter(
    (track) =>
      isAdminParticipant(track) && track.source === Track.Source.Camera
  );

  const gridTracks = [...adminCameras, ...studentTracks];
  const pageSize = narrow ? 4 : 9;
  const pageCount = Math.max(1, Math.ceil(gridTracks.length / pageSize));
  const safePage = Math.min(page, pageCount - 1);
  const pageTracks = gridTracks.slice(
    safePage * pageSize,
    (safePage + 1) * pageSize
  );
  const { cols, rows } = gridShape(pageTracks.length, narrow);

  // A shared screen always takes the big stage.
  const showGrid = isAdmin && layout === "gallery" && !adminScreen;

  return (
    <div className="relative h-full min-h-0">
      {isAdmin && (
        <div className="absolute left-1/2 top-3 z-20 flex -translate-x-1/2 items-center gap-1 rounded-full border border-[#C9A45C]/60 bg-[#121414]/85 p-1 backdrop-blur">
          {(
            [
              ["focus", "Focus", "spotlight"],
              ["gallery", "Gallery", "grid"],
            ] as [StageLayout, string, IconName][]
          ).map(([mode, label, icon]) => (
            <button
              key={mode}
              type="button"
              aria-pressed={layout === mode}
              title={`${label} view`}
              onClick={() => setLayout(mode)}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                layout === mode
                  ? "bg-gradient-to-br from-[#EFE8A8] to-[#C9A45C] text-[#121414]"
                  : "text-[#EFE8A8] hover:bg-[#C9A45C]/25"
              }`}
            >
              <Icon name={icon} className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{label}</span>
            </button>
          ))}
        </div>
      )}

      {showGrid ? (
        <div className="flex h-full min-h-0 gap-2">
          {pageCount > 1 && (
            <PageArrow
              dir="left"
              disabled={safePage === 0}
              onClick={() => setPage(Math.max(0, safePage - 1))}
            />
          )}

          <div
            className="grid min-h-0 min-w-0 flex-1 gap-3"
            style={{
              gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
            }}
          >
            {pageTracks.map((track) => (
              <Tile
                key={keyOf(track)}
                trackRef={track}
                speaking={track.participant.isSpeaking}
                className="h-full w-full"
              />
            ))}
          </div>

          {pageCount > 1 && (
            <PageArrow
              dir="right"
              disabled={safePage >= pageCount - 1}
              onClick={() => setPage(Math.min(pageCount - 1, safePage + 1))}
            />
          )}

          <div className="pointer-events-none absolute bottom-2 left-1/2 z-20 -translate-x-1/2 rounded-full border border-[#C9A45C]/60 bg-[#121414]/80 px-3 py-1 text-[11px] font-bold text-[#EFE8A8] backdrop-blur">
            {pageCount > 1 ? `${safePage + 1} / ${pageCount} · ` : ""}
            {gridTracks.length} {gridTracks.length === 1 ? "person" : "people"}
          </div>
        </div>
      ) : (
        <div className="flex h-full min-h-0 flex-col gap-3 lg:flex-row">
          <div className="relative min-h-0 min-w-0 flex-1">
            {mainTrack ? (
              <Tile
                trackRef={mainTrack}
                className="h-full min-h-[220px] w-full"
              />
            ) : (
              <div className="flex h-full min-h-[220px] w-full flex-col items-center justify-center rounded-2xl border border-dashed border-[#C9A45C]/60 bg-[#121414] text-center">
                <div className="flex h-20 w-20 items-center justify-center rounded-full border border-[#C9A45C]/60 bg-[#C9A45C]/15 font-serif text-3xl font-bold text-[#EFE8A8] shadow-[0_0_30px_rgba(201,164,92,0.2)]">
                  K
                </div>

                <p className="mt-4 font-serif text-lg font-semibold text-[#EFE8A8]">
                  Waiting for admin video...
                </p>

                <p className="mt-1 text-xs text-[#FAF5ED]/50">
                  The admin camera will appear here when enabled.
                </p>
              </div>
            )}

            <div className="absolute left-3 top-3 z-10 rounded-full border border-[#C9A45C]/60 bg-[#121414]/80 px-3 py-1.5 text-[11px] font-bold text-[#EFE8A8] backdrop-blur">
              {adminScreen ? "Admin Screen Sharing" : "KBC Admin"}
            </div>
          </div>

          {studentTracks.length > 0 && (
            <div
              className={`kbc-scroll flex shrink-0 gap-3 overflow-auto p-1 lg:flex-col ${
                narrow ? "h-24" : "h-28 lg:h-auto"
              } ${
                panelOpen ? "lg:w-[24%]" : "lg:w-[28%]"
              } lg:max-w-[320px]`}
            >
              {studentTracks.map((track) => (
                <Tile
                  key={keyOf(track)}
                  trackRef={track}
                  speaking={track.participant.isSpeaking}
                  className="aspect-video h-full shrink-0 lg:h-auto lg:w-full"
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* PEOPLE LIST (admin gets a Remove button for every student) */

function PeopleList({
  isAdmin,
  onRemove,
}: {
  isAdmin: boolean;
  onRemove: (studentId: number, name: string) => void;
}) {
  const participants = useParticipants();

  // identity format: student-<sessionId>-<userId>-<uuid>
  const studentIdOf = (identity: string) => {
    if (!identity.startsWith("student-")) return null;
    const id = Number(identity.split("-")[2]);
    return Number.isInteger(id) && id > 0 ? id : null;
  };

  return (
    <div className="kbc-scroll min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1">
      {participants.map((p) => {
        const studentId = studentIdOf(p.identity);
        const displayName = p.name || p.identity;

        return (
          <div
            key={p.identity}
            className="flex items-center gap-3 rounded-2xl border border-[#C9A45C]/25 bg-[#FAF5ED]/[0.06] px-3 py-2"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#EFE8A8] to-[#C9A45C] text-xs font-bold text-[#121414] shadow-[0_0_14px_rgba(201,164,92,0.45)]">
              {initials(displayName)}
            </span>

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-[#FAF5ED]">
                {displayName}

                {p.isLocal && (
                  <span className="font-normal text-[#FAF5ED]/55">
                    {" "} (You)
                  </span>
                )}
              </p>

              <p className="text-[11px] text-[#FAF5ED]/55">
                {p.isSpeaking
                  ? "Speaking"
                  : p.isMicrophoneEnabled
                    ? "Mic on"
                    : "Muted"}
              </p>
            </div>

            {isAdmin && studentId !== null ? (
              <button
                type="button"
                onClick={() => onRemove(studentId, displayName)}
                className="rounded-lg border border-red-400 bg-red-500/15 px-2.5 py-1 text-[11px] font-bold text-red-200 transition hover:bg-red-500/30"
              >
                Remove
              </button>
            ) : (
              <Icon
                name={p.isMicrophoneEnabled ? "mic" : "micOff"}
                className={`h-4 w-4 ${
                  p.isMicrophoneEnabled
                    ? "text-[#FAF5ED]/70"
                    : "text-[#C9A45C]"
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

/* CLASSROOM SHELL */

type ShellProps = {
  meeting: MeetingDetails;
  isAdmin: boolean;
  participantName: string;
  connected: boolean;
  recordingState: RecordingState;
  recordingSeconds: number;
  onRecordingStarted: () => void;
  onRecordingReady: (blob: Blob, durationSeconds: number) => Promise<void>;
  onRecordingError: (message: string) => void;
};

function ClassroomShell({
  meeting,
  isAdmin,
  participantName,
  connected,
  recordingState,
  recordingSeconds,
  onRecordingStarted,
  onRecordingReady,
  onRecordingError,
}: ShellProps) {
  const room = useRoomContext();
  const participants = useParticipants();

  const [panel, setPanel] = useState<PanelName>(null);
  const [copied, setCopied] = useState(false);
  const [ending, setEnding] = useState(false);
  const [endError, setEndError] = useState("");

  // Screen-capture warning and moderation states.
  const [captureMessage, setCaptureMessage] = useState("");
  const [moderationAlerts, setModerationAlerts] = useState<ModerationAlert[]>([]);
  const [moderationBusyId, setModerationBusyId] = useState<number | null>(null);
  const [moderationMessage, setModerationMessage] = useState("");

  // Student: paused by admin + window focus state.
  const [paused, setPaused] = useState(false);
  const wasPausedRef = useRef(false);
  const obscured = useWindowObscured(!isAdmin && connected);

  const roomRecorderRef = useRef<MediaRecorder | null>(null);
  const roomChunksRef = useRef<Blob[]>([]);
  const recordingCleanupRef = useRef<(() => Promise<void>) | null>(null);
  const recordingStartedAtRef = useRef(0);

  // STUDENT: REPORT CAPTURE ATTEMPTS TO API.
  const reportCapture = useCallback(
    async (reason: CaptureReason) => {
      // Show a warning immediately; the server response refines it.
      setCaptureMessage(
        "Warning: Screenshot / screen recording is not allowed in this class."
      );

      try {
        const response = await fetch(
          `/api/live/${encodeURIComponent(meeting.publicId)}/moderation`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "report", reason }),
          }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          console.error("Capture report failed:", response.status, result);
          return;
        }

        setCaptureMessage(result.message);
        if (result.action === "PAUSED") setPaused(true);
      } catch (error) {
        console.error("Capture detection error:", error);
      }
    },
    [meeting.publicId]
  );

  useCaptureGuard(!isAdmin && connected, reportCapture);

  // STUDENT: POLL OWN STATUS (paused / continued / removed).
  useEffect(() => {
    if (isAdmin || !connected) return;

    let active = true;

    const poll = async () => {
      try {
        const response = await fetch(
          `/api/live/${encodeURIComponent(meeting.publicId)}/moderation`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "status" }),
          }
        );

        const result = await response.json();
        if (!active || !result.success) return;

        setPaused(Boolean(result.isPaused));

        if (result.status === "REMOVED") {
          room.disconnect();
        }
      } catch {
        // ignore temporary network errors
      }
    };

    void poll();
    const interval = window.setInterval(() => void poll(), 3000);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [isAdmin, connected, meeting.publicId, room]);

  // STUDENT: WHEN ADMIN CLICKS CONTINUE, TURN MIC/CAMERA BACK ON.
  useEffect(() => {
    if (isAdmin) return;

    if (wasPausedRef.current && !paused) {
      void room.localParticipant
        .setMicrophoneEnabled(true)
        .catch(() => undefined);
      void room.localParticipant
        .setCameraEnabled(true)
        .catch(() => undefined);
      setCaptureMessage("Admin allowed you to continue the class.");
    }

    wasPausedRef.current = paused;
  }, [paused, room, isAdmin]);

  // CLEAR STUDENT WARNING MESSAGE.
  useEffect(() => {
    if (!captureMessage) return;

    const timeout = window.setTimeout(() => {
      setCaptureMessage("");
    }, 10000);

    return () => window.clearTimeout(timeout);
  }, [captureMessage]);

  // CLEAR ADMIN MODERATION MESSAGE.
  useEffect(() => {
    if (!moderationMessage) return;

    const timeout = window.setTimeout(() => {
      setModerationMessage("");
    }, 5000);

    return () => window.clearTimeout(timeout);
  }, [moderationMessage]);

  const loadModerationAlerts = useCallback(async () => {
    try {
      const response = await fetch(
        `/api/live/${encodeURIComponent(meeting.publicId)}/moderation`,
        { method: "GET", cache: "no-store" }
      );

      const result = await response.json();

      if (response.ok && result.success) {
        setModerationAlerts(result.alerts || []);
      } else {
        console.error("Moderation GET failed:", response.status, result);
      }
    } catch (error) {
      console.error("Unable to load moderation alerts:", error);
    }
  }, [meeting.publicId]);

  // ADMIN: POLL PENDING MODERATION ALERTS.
  useEffect(() => {
    if (!isAdmin || !connected) return;

    void loadModerationAlerts();

    const interval = window.setInterval(() => {
      void loadModerationAlerts();
    }, 3000);

    return () => window.clearInterval(interval);
  }, [isAdmin, connected, loadModerationAlerts]);

  // ADMIN: CONTINUE OR REMOVE STUDENT.
  const handleModerationAction = async (
    studentId: number,
    action: "continue" | "exit"
  ) => {
    if (moderationBusyId !== null) return;

    setModerationBusyId(studentId);
    setModerationMessage("");

    try {
      const response = await fetch(
        `/api/live/${encodeURIComponent(meeting.publicId)}/moderation`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, studentId }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          `${result.message || "Unable to process moderation action."} (${response.status})`
        );
      }

      setModerationMessage(
        action === "continue"
          ? "Student has been allowed to continue."
          : "Student has been removed from the live class."
      );

      await loadModerationAlerts();
    } catch (error) {
      setModerationMessage(
        error instanceof Error
          ? error.message
          : "Moderation action failed."
      );
    } finally {
      setModerationBusyId(null);
    }
  };

  const handleRemoveStudent = (studentId: number, name: string) => {
    if (window.confirm(`Remove ${name} from the class?`)) {
      void handleModerationAction(studentId, "exit");
    }
  };

  const startRoomRecording = async () => {
    if (!isAdmin || roomRecorderRef.current?.state === "recording") return;

    let audioContext: AudioContext | null = null;
    let canvasStream: MediaStream | null = null;
    let recorder: MediaRecorder | null = null;
    let refreshInterval: number | null = null;
    let animationFrame = 0;
    let isCleaned = false;

    const canvas = document.createElement("canvas");
    canvas.width = 1280;
    canvas.height = 720;
    const context = canvas.getContext("2d");

    type RecordingVideoEntry = {
      video: HTMLVideoElement;
      source: Track.Source;
      detach: () => void;
    };

    const videoElements = new Map<string, RecordingVideoEntry>();
    const audioSources = new Map<
      string,
      { source: MediaStreamAudioSourceNode; track: MediaStreamTrack }
    >();
    let isRefreshingTracks = false;

    const cleanup = async () => {
      if (isCleaned) return;
      isCleaned = true;

      if (refreshInterval !== null) window.clearInterval(refreshInterval);
      if (animationFrame) cancelAnimationFrame(animationFrame);

      videoElements.forEach(({ video, detach }) => {
        try {
          detach();
        } catch (error) {
          console.warn("Unable to detach recording video track:", error);
        }
        video.pause();
        video.srcObject = null;
        video.remove();
      });
      videoElements.clear();

      audioSources.forEach(({ source }) => {
        try {
          source.disconnect();
        } catch {}
      });
      audioSources.clear();

      canvasStream?.getTracks().forEach((track) => track.stop());
      audioContext?.close().catch(() => undefined);
      roomRecorderRef.current = null;
      recordingCleanupRef.current = null;
    };

    try {
      if (!context) throw new Error("Unable to initialize recording canvas.");
      if (typeof MediaRecorder === "undefined") {
        throw new Error("Recording is not supported in this browser.");
      }

      audioContext = new AudioContext();
      await audioContext.resume();
      const audioDestination = audioContext.createMediaStreamDestination();

      const refreshTracks = async () => {
        if (isCleaned || isRefreshingTracks) return;
        isRefreshingTracks = true;

        try {
          const roomParticipants = [
            room.localParticipant,
            ...Array.from(room.remoteParticipants.values()),
          ];

          const activeVideoKeys = new Set<string>();
          const activeAudioIds = new Set<string>();

          for (const participant of roomParticipants) {
            for (const publication of participant.videoTrackPublications.values()) {
              if (
                publication.source !== Track.Source.Camera &&
                publication.source !== Track.Source.ScreenShare
              ) {
                continue;
              }

              const liveKitTrack = publication.track;
              if (!liveKitTrack) continue;

              const mediaTrack = liveKitTrack.mediaStreamTrack;
              if (!mediaTrack || mediaTrack.readyState !== "live") continue;

              const key = `${participant.identity}:${mediaTrack.id}`;
              activeVideoKeys.add(key);

              if (!videoElements.has(key)) {
                const video = document.createElement("video");
                video.muted = true;
                video.autoplay = true;
                video.playsInline = true;
                video.setAttribute("playsinline", "true");

                liveKitTrack.attach(video);

                videoElements.set(key, {
                  video,
                  source: publication.source,
                  detach: () => liveKitTrack.detach(video),
                });

                await video.play().catch((error) => {
                  console.warn("Unable to play recording video track:", error);
                });
              }
            }

            for (const publication of participant.audioTrackPublications.values()) {
              if (
                (publication.source !== Track.Source.Microphone &&
                  publication.source !== Track.Source.ScreenShareAudio) ||
                publication.isMuted
              ) {
                continue;
              }

              const mediaTrack = publication.track?.mediaStreamTrack;
              if (!mediaTrack || mediaTrack.readyState !== "live") continue;

              activeAudioIds.add(mediaTrack.id);

              if (!audioSources.has(mediaTrack.id)) {
                const source = audioContext!.createMediaStreamSource(
                  new MediaStream([mediaTrack])
                );
                source.connect(audioDestination);
                audioSources.set(mediaTrack.id, {
                  source,
                  track: mediaTrack,
                });
              }
            }
          }

          for (const [key, entry] of videoElements) {
            if (!activeVideoKeys.has(key)) {
              try {
                entry.detach();
              } catch (error) {
                console.warn("Unable to detach inactive video track:", error);
              }
              entry.video.pause();
              entry.video.srcObject = null;
              entry.video.remove();
              videoElements.delete(key);
            }
          }

          for (const [id, entry] of audioSources) {
            if (
              !activeAudioIds.has(id) ||
              entry.track.readyState !== "live"
            ) {
              try {
                entry.source.disconnect();
              } catch {
                // The source may already be disconnected.
              }
              audioSources.delete(id);
            }
          }
        } finally {
          isRefreshingTracks = false;
        }
      };

      await refreshTracks();
      refreshInterval = window.setInterval(() => {
        void refreshTracks().catch((error) => {
          console.error("Unable to refresh recording tracks:", error);
        });
      }, 500);

      const drawFrame = () => {
        if (!context) return;
        context.fillStyle = "#121414";
        context.fillRect(0, 0, canvas.width, canvas.height);

        const videos = Array.from(videoElements.values()).filter(
          ({ video }) => video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA
        );

        if (videos.length === 0) {
          context.fillStyle = "#EFE8A8";
          context.font = "bold 34px Arial";
          context.textAlign = "center";
          context.fillText("KBC Saloon Academy", canvas.width / 2, canvas.height / 2);
          context.textAlign = "start";
        } else {
          const columns = videos.length === 1 ? 1 : 2;
          const rows = Math.ceil(videos.length / columns);
          const gap = 12;
          const tileWidth = (canvas.width - gap * (columns + 1)) / columns;
          const tileHeight = (canvas.height - gap * (rows + 1)) / rows;

          videos.forEach((entry, index) => {
            const { video, source } = entry;
            const column = index % columns;
            const row = Math.floor(index / columns);
            const x = gap + column * (tileWidth + gap);
            const y = gap + row * (tileHeight + gap);
            const videoWidth = video.videoWidth;
            const videoHeight = video.videoHeight;
            if (!videoWidth || !videoHeight) return;

            const videoRatio = videoWidth / videoHeight;
            const tileRatio = tileWidth / tileHeight;

            try {
              if (source === Track.Source.ScreenShare) {
                const scale = Math.min(
                  tileWidth / videoWidth,
                  tileHeight / videoHeight
                );
                const drawWidth = videoWidth * scale;
                const drawHeight = videoHeight * scale;
                const drawX = x + (tileWidth - drawWidth) / 2;
                const drawY = y + (tileHeight - drawHeight) / 2;
                context.fillStyle = "#000000";
                context.fillRect(x, y, tileWidth, tileHeight);
                context.drawImage(video, drawX, drawY, drawWidth, drawHeight);
              } else {
                let sx = 0;
                let sy = 0;
                let sw = videoWidth;
                let sh = videoHeight;
                if (videoRatio > tileRatio) {
                  sw = videoHeight * tileRatio;
                  sx = (videoWidth - sw) / 2;
                } else {
                  sh = videoWidth / tileRatio;
                  sy = (videoHeight - sh) / 2;
                }
                context.drawImage(
                  video,
                  sx,
                  sy,
                  sw,
                  sh,
                  x,
                  y,
                  tileWidth,
                  tileHeight
                );
              }
            } catch (error) {
              console.warn("Unable to draw recording video frame:", error);
            }
          });
        }

        animationFrame = requestAnimationFrame(drawFrame);
      };
      drawFrame();

      canvasStream = canvas.captureStream(25);
      const recordingStream = new MediaStream([
        ...canvasStream.getVideoTracks(),
        ...audioDestination.stream.getAudioTracks(),
      ]);

      const mimeType = [
        "video/webm;codecs=vp9,opus",
        "video/webm;codecs=vp8,opus",
        "video/webm",
      ].find((type) => MediaRecorder.isTypeSupported(type));
      if (!mimeType) throw new Error("This browser does not support WebM recording.");

      roomChunksRef.current = [];
      recordingStartedAtRef.current = Date.now();
      recorder = new MediaRecorder(recordingStream, { mimeType });
      roomRecorderRef.current = recorder;
      recordingCleanupRef.current = cleanup;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) roomChunksRef.current.push(event.data);
      };

      recorder.onerror = () => {
        void cleanup();
        onRecordingError("Recording stopped because of a browser recording error.");
      };

      recorder.onstop = async () => {
        const blob = new Blob(roomChunksRef.current, { type: mimeType });
        const durationSeconds = Math.max(
          1,
          Math.floor((Date.now() - recordingStartedAtRef.current) / 1000)
        );
        await cleanup();

        if (blob.size === 0) {
          onRecordingError("The recording is empty. Please try again.");
          return;
        }

        await onRecordingReady(blob, durationSeconds);
      };

      recorder.start(1000);
      onRecordingStarted();
    } catch (error) {
      if (recorder && recorder.state !== "inactive") {
        recorder.stop();
      } else {
        await cleanup();
      }
      onRecordingError(
        error instanceof Error ? error.message : "Unable to start recording."
      );
    }
  };

  const stopRoomRecording = () => {
    const recorder = roomRecorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
  };

  useEffect(() => {
    return () => {
      const recorder = roomRecorderRef.current;
      if (recorder && recorder.state !== "inactive") {
        recorder.stop();
      } else {
        void recordingCleanupRef.current?.();
      }
    };
  }, []);

  const mic = useTrackToggle({ source: Track.Source.Microphone });
  const cam = useTrackToggle({ source: Track.Source.Camera });
  const share = useTrackToggle({ source: Track.Source.ScreenShare });

  const copyLink = async () => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("admin");

      await navigator.clipboard.writeText(url.toString());

      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const togglePanel = (name: Exclude<PanelName, null>) =>
    setPanel((current) => (current === name ? null : name));

  // END CLASS (admin) / LEAVE (student)
  const handleLeave = async () => {
    if (ending) return;

    setEnding(true);
    setEndError("");

    if (isAdmin) {
      try {
        const response = await fetch(
          `/api/live/${encodeURIComponent(meeting.publicId)}/token`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "end" }),
          }
        );

        const result = await response.json();

        // 400 = "no active meeting": already ended, safe to leave.
        if (!response.ok && response.status !== 400) {
          throw new Error(
            `${result.message || "Unable to end class."} (${response.status})`
          );
        }
      } catch (error) {
        console.error("Unable to end live class:", error);
        setEndError(
          error instanceof Error ? error.message : "Unable to end class."
        );
        setEnding(false);
        return;
      }
    }

    room.disconnect();
  };

  const peopleDrawer = panel === "people";
  const chatOpen = panel === "chat";

  return (
    <div className="relative flex h-full flex-col gap-3">
      {/* ADMIN: END CLASS ERROR */}
      {isAdmin && endError && (
        <div
          role="alert"
          className="fixed left-1/2 top-5 z-[140] w-[90%] max-w-md -translate-x-1/2 rounded-2xl border border-red-400 bg-[#241313] px-5 py-4 text-center text-sm font-semibold text-white shadow-2xl"
        >
          <p>{endError}</p>

          <div className="mt-3 flex justify-center gap-2">
            <button
              type="button"
              onClick={() => setEndError("")}
              className="rounded-lg bg-white/15 px-4 py-1.5 text-xs hover:bg-white/25"
            >
              OK
            </button>

            <button
              type="button"
              onClick={() => room.disconnect()}
              className="rounded-lg border border-red-400 bg-red-500/15 px-4 py-1.5 text-xs text-red-200 hover:bg-red-500/30"
            >
              Leave anyway
            </button>
          </div>
        </div>
      )}

      {/* ADMIN: MODERATION RESULT TOAST */}
      {isAdmin && moderationMessage && (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 z-[140] w-[90%] max-w-md -translate-x-1/2 rounded-2xl border border-[#C9A45C]/70 bg-[#121414]/95 px-4 py-2.5 text-center text-xs text-[#EFE8A8] shadow-2xl"
        >
          {moderationMessage}
        </div>
      )}

      {/* STUDENT: PAUSED BY ADMIN */}
      {!isAdmin && paused && (
        <div className="fixed inset-0 z-[120] flex flex-col items-center justify-center bg-[#121414] px-6 text-center">
          <p className="font-serif text-2xl font-bold text-[#EFE8A8]">
            Your class is paused
          </p>
          <p className="mt-2 max-w-sm text-sm text-[#FAF5ED]/70">
            Screen capture was detected again. Your audio and video are off.
            Please wait for the admin to decide.
          </p>
        </div>
      )}

      {/* STUDENT: WINDOW NOT FOCUSED */}
      {!isAdmin && !paused && obscured && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-[#121414]/90 px-6 text-center text-sm font-semibold text-[#EFE8A8] backdrop-blur-2xl">
          Class is hidden while this window is not active. Click here to continue.
        </div>
      )}

      {/* STUDENT CAPTURE WARNING */}
      {!isAdmin && captureMessage && (
        <div
          role="alert"
          className="fixed left-1/2 top-5 z-[150] w-[90%] max-w-md -translate-x-1/2 rounded-2xl border border-red-400 bg-[#241313] px-5 py-4 text-center text-sm font-semibold text-white shadow-2xl"
        >
          <p>{captureMessage}</p>

          <button
            type="button"
            onClick={() => setCaptureMessage("")}
            className="mt-3 rounded-lg bg-white/15 px-4 py-1.5 text-xs hover:bg-white/25"
          >
            OK
          </button>
        </div>
      )}

      {/* ADMIN MODERATION ALERTS */}
      {isAdmin && moderationAlerts.length > 0 && (
        <div className="fixed right-4 top-5 z-[100] max-h-[75vh] w-[92%] max-w-md overflow-y-auto rounded-2xl border border-red-400/60 bg-[#171313]/95 p-4 text-white shadow-2xl backdrop-blur-xl">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="font-serif text-lg font-bold text-[#EFE8A8]">
                Student Moderation
              </h3>

              <p className="text-xs text-white/60">
                Students waiting for admin approval
              </p>
            </div>

            <span className="rounded-full bg-red-500 px-3 py-1 text-xs font-bold text-white">
              {moderationAlerts.length}
            </span>
          </div>

          <div className="space-y-3">
            {moderationAlerts.map((alert) => (
              <div
                key={alert.id}
                className="rounded-xl border border-[#C9A45C]/40 bg-white/[0.06] p-3"
              >
                <p className="font-semibold text-[#EFE8A8]">
                  {alert.student.name}
                </p>

                <p className="mt-1 text-xs text-white/60">
                  {alert.student.email}
                </p>

                <p className="mt-2 text-xs text-red-300">
                  Capture attempts: {alert.attemptCount}
                </p>

                <p className="mt-1 text-xs text-white/60">
                  Reason:{" "}
                  {REASON_LABELS[alert.lastReason ?? "unknown"] ?? "Unknown"}
                </p>

                <p className="mt-1 text-xs text-white/60">
                  Audio and video are paused.
                </p>

                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    disabled={moderationBusyId !== null}
                    onClick={() =>
                      void handleModerationAction(alert.studentId, "continue")
                    }
                    className="flex-1 rounded-lg bg-[#C9A45C] px-3 py-2 text-xs font-bold text-[#121414] transition hover:bg-[#EFE8A8] disabled:opacity-50"
                  >
                    {moderationBusyId === alert.studentId
                      ? "Processing..."
                      : "Continue"}
                  </button>

                  <button
                    type="button"
                    disabled={moderationBusyId !== null}
                    onClick={() =>
                      void handleModerationAction(alert.studentId, "exit")
                    }
                    className="flex-1 rounded-lg border border-red-400 bg-red-500/15 px-3 py-2 text-xs font-bold text-red-200 transition hover:bg-red-500/30 disabled:opacity-50"
                  >
                    Exit student
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div
        className={`${GLASS_DARK} flex shrink-0 items-center justify-between gap-3 !rounded-2xl px-4 py-2.5`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#C9A45C] bg-[#121414] font-serif text-lg font-bold text-[#C9A45C] shadow-[0_0_20px_rgba(201,164,92,0.55)]">
            K
          </span>

          <div className="min-w-0">
            <p className="truncate font-serif text-base font-bold tracking-wide text-[#EFE8A8] sm:text-lg">
              KBC SALOON ACADEMY
            </p>

            <p className="truncate text-[11px] text-[#FAF5ED]/55">
              {isAdmin
                ? "Admin Control Panel · Live Classroom"
                : "Live Classroom"}
            </p>
          </div>
        </div>

        <div
          className={`flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 ${
            connected
              ? "kbc-glow-pulse border-[#C9A45C] bg-[#C9A45C]/15 text-[#EFE8A8]"
              : "animate-pulse border-[#E8D8C5]/50 bg-[#E8D8C5]/10 text-[#E8D8C5]"
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              connected ? "bg-[#EFE8A8]" : "bg-[#E8D8C5]"
            }`}
          />

          <span className="text-[10px] font-bold uppercase tracking-[0.18em]">
            {connected ? "Live" : "Connecting"}
          </span>
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1 gap-4">
        <aside
          className={`${GLASS_DARK} ${
            peopleDrawer
              ? "fixed inset-y-3 left-3 z-40 flex w-[min(92vw,310px)] bg-[#121414]/95"
              : "hidden"
          } flex-col gap-4 p-4 xl:static xl:z-auto xl:flex xl:w-72 xl:shrink-0 xl:bg-[#FAF5ED]/[0.05]`}
        >
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-semibold text-[#EFE8A8]">
              People
            </h2>

            <div className="flex items-center gap-2">
              <span className="rounded-full border border-[#C9A45C]/60 bg-[#C9A45C]/15 px-2.5 py-0.5 text-xs font-semibold text-[#EFE8A8]">
                {participants.length}
              </span>

              <button
                type="button"
                aria-label="Close people panel"
                onClick={() => setPanel(null)}
                className="rounded-full p-1 text-[#FAF5ED]/70 hover:bg-[#C9A45C]/25 xl:hidden"
              >
                <Icon name="close" className="h-4 w-4" />
              </button>
            </div>
          </div>

          {isAdmin && (
            <div className="rounded-2xl border border-[#C9A45C]/25 bg-[#FAF5ED]/[0.06] p-3">
              <p className="text-sm font-semibold">Share class</p>

              <p className="mt-0.5 text-xs text-[#FAF5ED]/55">
                Students join with a link and their name.
              </p>

              <button
                type="button"
                onClick={copyLink}
                className={`${GOLD_BTN} mt-3 flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold`}
              >
                <Icon name="copy" className="h-4 w-4" />
                {copied ? "Link copied" : "Copy student link"}
              </button>
            </div>
          )}

          <PeopleList isAdmin={isAdmin} onRemove={handleRemoveStudent} />
        </aside>

        <section
          className={`${IVORY_CARD} relative flex min-w-0 flex-1 flex-col rounded-[28px] p-3 pb-10 sm:p-4 sm:pb-10 ${
            !isAdmin && (obscured || paused) ? "blur-2xl" : ""
          }`}
          onContextMenu={(e) => {
            if (!isAdmin) e.preventDefault();
          }}
        >
          <div className="pointer-events-none absolute inset-0 rounded-[28px] bg-[radial-gradient(circle_at_top_right,rgba(239,232,168,0.55),transparent_55%)]" />

          <header className="relative flex items-center justify-between gap-3 px-1 pb-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#C9A45C]/60 bg-[#EFE8A8]/60 text-[#121414] shadow-[0_0_18px_rgba(201,164,92,0.35)]">
                <Icon name="video" />
              </div>

              <div className="min-w-0">
                <h1 className="truncate font-serif text-lg font-bold leading-tight text-[#121414] sm:text-xl">
                  {meeting.sessionTitle}
                </h1>

                <p className="flex items-center gap-1.5 truncate text-xs text-[#121414]/55">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#C9A45C]" />

                  {isAdmin ? "Hosting as KBC Admin" : participantName}
                  {" · "}
                  {participants.length}{" "}
                  {participants.length === 1 ? "person" : "people"}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {isAdmin && recordingState === "idle" && (
                <button
                  type="button"
                  onClick={() => void startRoomRecording()}
                  disabled={!connected}
                  className={`${GOLD_BTN} flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-40`}
                >
                  <Icon name="record" className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Start recording</span>
                  <span className="sm:hidden">Rec</span>
                </button>
              )}

              {isAdmin && recordingState === "recording" && (
                <button
                  type="button"
                  onClick={stopRoomRecording}
                  className="flex items-center gap-1.5 rounded-full bg-[#121414] px-3.5 py-2 text-xs font-bold text-[#EFE8A8] shadow-[0_0_18px_rgba(201,164,92,0.5)] transition hover:bg-[#121414]/85"
                >
                  <Icon name="stop" className="h-3.5 w-3.5" />
                  Stop
                </button>
              )}

              {isAdmin && recordingState === "uploading" && (
                <span className="rounded-full bg-[#EFE8A8] px-3.5 py-2 text-xs font-bold text-[#121414]/60">
                  Saving…
                </span>
              )}

              <button
                type="button"
                onClick={handleLeave}
                disabled={ending}
                className="rounded-full bg-[#121414] px-4 py-2 text-xs font-bold text-[#FAF5ED] transition hover:bg-[#121414]/85 disabled:opacity-50 sm:px-5"
              >
                {ending ? "Ending..." : isAdmin ? "End class" : "Leave"}
              </button>
            </div>
          </header>

          <div className="relative min-h-0 flex-1">
            <ParticipantStage panelOpen={chatOpen} isAdmin={isAdmin} />

            {recordingState === "recording" && (
              <div className="pointer-events-none absolute left-3 top-3 z-10 flex items-center gap-1.5 rounded-full border border-[#C9A45C]/60 bg-[#FAF5ED]/90 px-3 py-1 text-[11px] font-bold text-[#121414] shadow-[0_0_18px_rgba(201,164,92,0.5)]">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[#C9A45C]" />
                Recording {formatDuration(recordingSeconds)}
              </div>
            )}
          </div>

          <div className="absolute -bottom-7 left-1/2 z-40 flex max-w-[96%] -translate-x-1/2 items-center gap-1.5 overflow-x-auto rounded-full border border-[#C9A45C]/70 bg-[#121414]/90 px-2.5 py-2 text-[#FAF5ED] shadow-[0_0_34px_rgba(201,164,92,0.4),0_12px_32px_rgba(0,0,0,0.5)] backdrop-blur-xl sm:gap-2 sm:px-3">
            <CtrlBtn
              label={mic.enabled ? "Mute microphone" : "Unmute microphone"}
              off={!mic.enabled}
              onClick={() => mic.toggle()}
              disabled={!isAdmin && paused}
            >
              <Icon name={mic.enabled ? "mic" : "micOff"} />
            </CtrlBtn>

            <CtrlBtn
              label={cam.enabled ? "Turn camera off" : "Turn camera on"}
              off={!cam.enabled}
              onClick={() => cam.toggle()}
              disabled={!isAdmin && paused}
            >
              <Icon name={cam.enabled ? "video" : "videoOff"} />
            </CtrlBtn>

            {/* Screen share: admin only */}
            {isAdmin && (
              <CtrlBtn
                label={share.enabled ? "Stop sharing screen" : "Share screen"}
                active={share.enabled}
                onClick={() => share.toggle()}
                className="hidden sm:flex"
              >
                <Icon name="screen" />
              </CtrlBtn>
            )}

            <span className="mx-0.5 h-6 w-px shrink-0 bg-[#C9A45C]/50" />

            <CtrlBtn
              label="People"
              active={peopleDrawer}
              onClick={() => togglePanel("people")}
              className="xl:hidden"
            >
              <Icon name="users" />
            </CtrlBtn>

            <CtrlBtn
              label="Chat"
              active={chatOpen}
              onClick={() => togglePanel("chat")}
            >
              <Icon name="chat" />
            </CtrlBtn>

            <CtrlBtn
              label={isAdmin ? "End class" : "Leave class"}
              danger
              onClick={handleLeave}
              disabled={ending}
            >
              <Icon name="leave" />
            </CtrlBtn>
          </div>
        </section>

        {chatOpen && (
          <aside
            className={`${GLASS_DARK} fixed inset-y-3 right-3 z-40 flex w-[min(92vw,360px)] flex-col bg-[#121414]/95 p-4 xl:static xl:z-auto xl:w-80 xl:shrink-0 xl:bg-[#FAF5ED]/[0.05]`}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-serif text-lg font-semibold text-[#EFE8A8]">
                Class chat
              </h2>

              <button
                type="button"
                aria-label="Close chat"
                onClick={() => setPanel(null)}
                className="rounded-full p-1 text-[#FAF5ED]/70 hover:bg-[#C9A45C]/25"
              >
                <Icon name="close" className="h-4 w-4" />
              </button>
            </div>

            <div className="kbc-chat min-h-0 flex-1">
              <Chat />
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}

/* JOIN LOBBY (camera preview + mic level + name + join) */

const BAR_COUNT = 44;

type JoinLobbyProps = {
  isAdmin: boolean;
  participantName: string;
  onNameChange: (value: string) => void;
  loading: boolean;
  error: string;
  waitingForHost: boolean;
  onJoin: () => void | Promise<void>;
  mic: boolean;
  cam: boolean;
  onMicChange: (value: boolean) => void;
  onCamChange: (value: boolean) => void;
};

function JoinLobby({
  isAdmin,
  participantName,
  onNameChange,
  loading,
  error,
  waitingForHost,
  onJoin,
  mic,
  cam,
  onMicChange,
  onCamChange,
}: JoinLobbyProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const micRef = useRef(mic);

  const [ready, setReady] = useState(false);
  const [mediaError, setMediaError] = useState("");
  const [bars, setBars] = useState<number[]>(() =>
    Array(BAR_COUNT).fill(6)
  );

  const displayName = isAdmin ? "KBC Admin" : participantName;

  useEffect(() => {
    micRef.current = mic;
  }, [mic]);

  // Start the local preview. Everything is stopped when the lobby closes,
  // so the camera is free for the live room.
  useEffect(() => {
    let cancelled = false;
    let interval: number | null = null;

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setMediaError("Camera preview is not supported in this browser.");
        return;
      }

      let stream: MediaStream;

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });
      } catch {
        setMediaError("Allow camera and microphone access to see your preview.");
        return;
      }

      if (cancelled) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }

      setReady(true);

      try {
        const audioContext = new AudioContext();
        audioContextRef.current = audioContext;
        void audioContext.resume().catch(() => undefined);

        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 128;

        audioContext
          .createMediaStreamSource(new MediaStream(stream.getAudioTracks()))
          .connect(analyser);

        const data = new Uint8Array(analyser.frequencyBinCount);

        interval = window.setInterval(() => {
          if (!micRef.current) {
            setBars(Array(BAR_COUNT).fill(6));
            return;
          }

          analyser.getByteFrequencyData(data);
          const half = BAR_COUNT / 2;

          setBars(
            Array.from({ length: BAR_COUNT }, (_, i) => {
              const bin = Math.min(
                data.length - 1,
                Math.floor(Math.abs(i - half + 0.5) * 1.4)
              );
              return 6 + Math.round((data[bin] / 255) * 94);
            })
          );
        }, 90);
      } catch {
        // The preview still works without the level meter.
      }
    };

    void start();

    return () => {
      cancelled = true;
      if (interval !== null) window.clearInterval(interval);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      void audioContextRef.current?.close().catch(() => undefined);
      audioContextRef.current = null;
    };
  }, []);

  useEffect(() => {
    streamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = mic;
    });
  }, [mic, ready]);

  useEffect(() => {
    streamRef.current?.getVideoTracks().forEach((track) => {
      track.enabled = cam;
    });
  }, [cam, ready]);

  const showAvatar = !cam || !ready;

  return (
    <main
      className="flex h-dvh flex-col gap-3 overflow-y-auto overflow-x-hidden bg-[#FAF5ED] bg-[radial-gradient(circle_at_85%_15%,rgba(239,232,168,0.5),transparent_55%)] p-3 text-[#121414] sm:p-5"
      onPointerDown={() => void audioContextRef.current?.resume()}
    >
      {/* TOP BAR */}
      <header className="flex shrink-0 items-center justify-between gap-3 rounded-2xl border border-[#C9A45C]/40 bg-white/70 px-4 py-2.5 shadow-[0_8px_30px_rgba(120,90,30,0.12)] backdrop-blur">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#C9A45C] bg-[#121414] font-serif text-base font-bold text-[#C9A45C]">
            K
          </span>

          <p className="truncate font-serif text-sm font-bold tracking-[0.2em] sm:text-base">
            KBC SALOON ACADEMY
          </p>
        </div>

        <div className="hidden rounded-xl bg-[#E8D8C5]/40 p-1 sm:block">
          <span className="flex items-center gap-2 rounded-lg bg-white px-4 py-1.5 text-sm font-semibold shadow-sm">
            <span className="h-2 w-2 rounded-full bg-[#C9A45C]" />
            Live Lobby
          </span>
        </div>

        <span className="flex shrink-0 items-center gap-2 rounded-full border border-[#C9A45C]/50 bg-[#EFE8A8]/40 px-3 py-1.5 text-xs font-bold text-[#8A6A2A]">
          <Icon name="users" className="h-4 w-4" />
          {isAdmin ? "Host" : "Student"}
        </span>
      </header>

      {/* BODY */}
      <div className="grid gap-4 lg:min-h-0 lg:flex-1 lg:grid-cols-[1.1fr_1fr] lg:gap-8 lg:px-4">
        {/* CAMERA PREVIEW */}
        <div className="h-[32vh] min-h-[200px] rounded-[28px] border border-[#C9A45C]/60 bg-gradient-to-br from-white via-[#FAF5ED] to-[#E8D8C5]/70 p-2 shadow-[0_20px_60px_rgba(120,90,30,0.2)] lg:h-full">
          <div className="relative h-full overflow-hidden rounded-[22px] bg-[#121414]">
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className="h-full w-full -scale-x-100 object-cover"
            />

            {showAvatar && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#121414] px-6 text-center">
                <div className="flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-[#EFE8A8] to-[#C9A45C] font-serif text-4xl font-bold text-[#121414] shadow-[0_0_40px_rgba(201,164,92,0.5)]">
                  {displayName.trim() ? initials(displayName) : "?"}
                </div>

                <p className="text-xs text-[#FAF5ED]/60">
                  {mediaError || (ready ? "Camera is off" : "Starting camera...")}
                </p>
              </div>
            )}

            <span className="absolute left-3 top-3 rounded-full bg-gradient-to-r from-[#EFE8A8] to-[#C9A45C] px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-[#121414]">
              Live room lobby
            </span>

            <span className="absolute right-3 top-3 max-w-[45%] truncate rounded-full bg-[#FAF5ED]/90 px-3 py-1 text-[11px] font-semibold">
              {displayName.trim() || "Your name"}
            </span>

            <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-2xl border border-[#C9A45C]/50 bg-[#FAF5ED]/80 p-2 backdrop-blur">
              <button
                type="button"
                aria-label={mic ? "Mute microphone" : "Unmute microphone"}
                aria-pressed={!mic}
                onClick={() => onMicChange(!mic)}
                className={`flex h-11 w-11 items-center justify-center rounded-full border border-[#C9A45C] transition hover:scale-105 ${
                  mic
                    ? "bg-[#121414] text-[#EFE8A8]"
                    : "bg-[#FAF5ED] text-[#121414]"
                }`}
              >
                <Icon name={mic ? "mic" : "micOff"} />
              </button>

              <button
                type="button"
                aria-label={cam ? "Turn camera off" : "Turn camera on"}
                aria-pressed={!cam}
                onClick={() => onCamChange(!cam)}
                className={`flex h-11 w-11 items-center justify-center rounded-full border border-[#C9A45C] transition hover:scale-105 ${
                  cam
                    ? "bg-[#121414] text-[#EFE8A8]"
                    : "bg-[#FAF5ED] text-[#121414]"
                }`}
              >
                <Icon name={cam ? "video" : "videoOff"} />
              </button>
            </div>
          </div>
        </div>

        {/* JOIN PANEL */}
        <div className="flex flex-col justify-center gap-3 pb-2">
          <div>
            <h1 className="font-serif text-3xl font-bold leading-tight lg:text-4xl">
              Ready to Join?
            </h1>

            <p className="mt-1 text-sm text-[#121414]/60">
              {isAdmin
                ? "Check your camera and mic, then start your class."
                : "Check your camera and mic, then enter your name."}
            </p>
          </div>

          {/* AUDIO + VIDEO STATUS */}
          <div className="rounded-2xl border border-[#C9A45C]/50 bg-gradient-to-br from-white to-[#FAF5ED] p-4 shadow-[0_10px_30px_rgba(120,90,30,0.12)]">
            <p className="text-xs font-bold uppercase tracking-wide">
              Audio &amp; video status
            </p>

            <div
              className="mt-2 flex h-14 items-center justify-between gap-[2px]"
              aria-hidden="true"
            >
              {bars.map((height, index) => (
                <span
                  key={index}
                  className="max-w-[4px] flex-1 rounded-full bg-gradient-to-t from-[#C9A45C] to-[#EFE8A8] transition-[height] duration-100"
                  style={{ height: `${height}%` }}
                />
              ))}
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onMicChange(!mic)}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition ${
                  mic
                    ? "border-[#C9A45C]/50 bg-[#FAF5ED] text-[#121414]"
                    : "border-[#C9A45C] bg-[#C9A45C]/25 text-[#8A6A2A]"
                }`}
              >
                <Icon name={mic ? "mic" : "micOff"} className="h-4 w-4" />
                {mic ? "Mic on" : "Mic off"}
              </button>

              <button
                type="button"
                onClick={() => onCamChange(!cam)}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition ${
                  cam
                    ? "border-[#C9A45C]/50 bg-[#FAF5ED] text-[#121414]"
                    : "border-[#C9A45C] bg-[#C9A45C]/25 text-[#8A6A2A]"
                }`}
              >
                <Icon name={cam ? "video" : "videoOff"} className="h-4 w-4" />
                {cam ? "Camera on" : "Camera off"}
              </button>
            </div>
          </div>

          {/* NAME */}
          <div className="flex items-center gap-3 rounded-2xl border border-[#C9A45C]/50 bg-gradient-to-br from-white to-[#FAF5ED] p-3 shadow-[0_10px_30px_rgba(120,90,30,0.12)]">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#EFE8A8] to-[#C9A45C] font-serif text-base font-bold">
              {displayName.trim() ? initials(displayName) : "?"}
            </span>

            <div className="min-w-0 flex-1">
              <label
                htmlFor="participant-name"
                className="block text-[10px] font-bold uppercase tracking-[0.15em] text-[#121414]/55"
              >
                {isAdmin ? "Joining as host" : "Your name"}
              </label>

              <input
                id="participant-name"
                value={displayName}
                readOnly={isAdmin}
                onChange={(event) => onNameChange(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !loading) {
                    void onJoin();
                  }
                }}
                placeholder="Enter your full name"
                maxLength={60}
                autoComplete="name"
                disabled={loading}
                className="w-full bg-transparent text-base font-semibold outline-none placeholder:font-normal placeholder:text-[#121414]/35"
              />
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-700"
            >
              {error}
            </p>
          )}

          {waitingForHost && (
            <div className="rounded-xl border border-[#C9A45C]/50 bg-[#EFE8A8]/50 p-3 text-center text-xs">
              <p className="font-bold">
                Waiting for the host to start the meeting...
              </p>

              <p className="mt-0.5">
                You will automatically join when the admin starts the class.
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={() => void onJoin()}
            disabled={loading || (!isAdmin && !participantName.trim())}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#121414] px-6 py-4 text-sm font-bold uppercase tracking-[0.12em] text-[#EFE8A8] shadow-[0_12px_30px_rgba(0,0,0,0.35)] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
          >
            {loading ? (
              <>
                <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-[#EFE8A8]/30 border-t-[#EFE8A8]" />

                {waitingForHost ? "Waiting for host..." : "Connecting..."}
              </>
            ) : (
              <>
                <Icon name="video" className="h-4 w-4" />
                {isAdmin ? "Start live class" : "Join live class"}
              </>
            )}
          </button>

          <p className="text-center text-xs text-[#121414]/55">
            You will join with mic {mic ? "on" : "off"} and camera{" "}
            {cam ? "on" : "off"}.
            {!isAdmin && " Screenshots and screen recording are not allowed."}
          </p>
        </div>
      </div>
    </main>
  );
}

/* MAIN PAGE */

export default function LiveClassPage() {
  const [mounted, setMounted] = useState(false);

  const params = useParams<{ publicId: string }>();
  const searchParams = useSearchParams();

  useEffect(() => {
    setMounted(true);
  }, []);

  const publicId = params.publicId;
  const isAdmin = searchParams.get("admin") === "1";

  const [participantName, setParticipantName] = useState("");
  const [meeting, setMeeting] = useState<MeetingDetails | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [connected, setConnected] = useState(false);
  const [waitingForHost, setWaitingForHost] = useState(false);

  // Mic / camera choices made in the lobby.
  const [lobbyMic, setLobbyMic] = useState(true);
  const [lobbyCam, setLobbyCam] = useState(true);

  const [recordingState, setRecordingState] =
    useState<RecordingState>("idle");

  const [recordingMessage, setRecordingMessage] = useState("");
  const [recordingSeconds, setRecordingSeconds] = useState(0);

  const recordingStartedAtRef = useRef<number>(0);
  const waitingCancelledRef = useRef(false);

  // JOIN MEETING WITH AUTOMATIC WAITING.
  const joinMeeting = async () => {
    const name = isAdmin ? "KBC Admin" : participantName.trim();

    if (!name) {
      setError("Please enter your name before joining.");
      return;
    }

    waitingCancelledRef.current = false;
    setLoading(true);
    setWaitingForHost(false);
    setError("");

    try {
      while (!waitingCancelledRef.current) {
        const response = await fetch(
          `/api/live/${encodeURIComponent(publicId)}/token`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              participantName: name,
              isAdmin,
              action: "join",
            }),
          }
        );

        const result = await response.json();

        if (response.status === 202 && result.waiting && !isAdmin) {
          setWaitingForHost(true);

          await new Promise((resolve) => window.setTimeout(resolve, 3000));

          continue;
        }

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Unable to join meeting.");
        }

        const resolvedSessionPublicId =
          typeof result.sessionPublicId === "string" &&
          result.sessionPublicId.trim()
            ? result.sessionPublicId
            : typeof result.publicId === "string" && result.publicId.trim()
              ? result.publicId
              : publicId;

        setWaitingForHost(false);

        setMeeting({
          publicId: result.publicId || publicId,
          sessionPublicId: resolvedSessionPublicId,
          token: result.token,
          serverUrl: result.serverUrl,
          roomName: result.roomName,
          sessionTitle: result.sessionTitle,
        });

        break;
      }
    } catch (err) {
      setWaitingForHost(false);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to connect to the meeting."
      );
    } finally {
      setLoading(false);
    }
  };

  // UPLOAD RECORDING.
  const uploadRecording = useCallback(
    async (blob: Blob, durationSeconds: number) => {
      setRecordingState("uploading");
      setRecordingMessage("Saving recording to your local server...");

      const downloadCopy = (fileName: string) => {
        const downloadUrl = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = downloadUrl;
        link.download = fileName;

        document.body.appendChild(link);
        link.click();
        link.remove();

        URL.revokeObjectURL(downloadUrl);
      };

      const sessionPublicId = meeting?.sessionPublicId;

      if (!sessionPublicId) {
        setRecordingMessage(
          "Session ID is missing. Recording cannot be uploaded."
        );

        downloadCopy(`kbc-live-${publicId}-${Date.now()}.webm`);
        setRecordingState("idle");
        setRecordingSeconds(0);
        return;
      }

      const fileName = `kbc-live-${sessionPublicId}-${Date.now()}.webm`;

      try {
        const formData = new FormData();

        formData.append("file", blob, fileName);
        formData.append("durationSeconds", String(durationSeconds));
        formData.append(
          "title",
          `${meeting?.sessionTitle || "Live Class"} Recording`
        );

        const response = await fetch(
          `/api/live/${encodeURIComponent(sessionPublicId)}/recordings`,
          {
            method: "POST",
            body: formData,
          }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Recording upload failed.");
        }

        downloadCopy(fileName);

        setRecordingMessage(
          "Recording saved successfully. A copy was also downloaded."
        );
      } catch (err) {
        setRecordingMessage(
          err instanceof Error
            ? `${err.message} The recording could not be saved to the server.`
            : "Unable to save recording."
        );

        downloadCopy(fileName);
      } finally {
        setRecordingState("idle");
        setRecordingSeconds(0);
      }
    },
    [meeting, publicId]
  );

  // RECORDING CALLBACKS.
  const handleRecordingStarted = useCallback(() => {
    recordingStartedAtRef.current = Date.now();
    setRecordingSeconds(0);
    setRecordingMessage("Recording is in progress.");
    setRecordingState("recording");
  }, []);

  const handleRecordingReady = useCallback(
    async (blob: Blob, durationSeconds: number) => {
      await uploadRecording(blob, durationSeconds);
    },
    [uploadRecording]
  );

  const handleRecordingError = useCallback((message: string) => {
    setRecordingMessage(message);
    setRecordingState("idle");
    setRecordingSeconds(0);
  }, []);

  // RECORDING TIMER.
  useEffect(() => {
    if (recordingState !== "recording") return;

    const interval = window.setInterval(() => {
      const seconds = Math.floor(
        (Date.now() - recordingStartedAtRef.current) / 1000
      );

      setRecordingSeconds(seconds);
    }, 1000);

    return () => window.clearInterval(interval);
  }, [recordingState]);

  // HIDE RECORDING MESSAGE.
  useEffect(() => {
    if (!recordingMessage || recordingState !== "idle") return;

    const timeout = window.setTimeout(() => setRecordingMessage(""), 6000);

    return () => window.clearTimeout(timeout);
  }, [recordingMessage, recordingState]);

  // DISCONNECT.
  const handleDisconnected = useCallback(() => {
    setMeeting(null);
    setConnected(false);
  }, []);

  useEffect(() => {
    return () => {
      waitingCancelledRef.current = true;
    };
  }, []);

  if (!mounted) {
    return null;
  }

  // LIVE CLASSROOM UI.
  if (meeting) {
    return (
      <main className="relative h-dvh min-h-[560px] overflow-hidden bg-[#121414] text-[#FAF5ED]">
        <style>{GLOBAL_CSS}</style>

        <Backdrop />

        <div className="relative h-full px-3 pb-11 pt-3 sm:px-4 sm:pt-4">
          <LiveKitRoom
            token={meeting.token}
            serverUrl={meeting.serverUrl}
            connect={true}
            audio={lobbyMic}
            video={lobbyCam}
            onConnected={() => setConnected(true)}
            onDisconnected={handleDisconnected}
            onError={(err) => console.warn("LiveKit error:", err)}
            onMediaDeviceFailure={(failure) =>
              console.warn("Media device failure:", failure)
            }
            data-lk-theme="default"
            style={{
              height: "100%",
              width: "100%",
              minHeight: 0,
            }}
            options={{
              publishDefaults: {
                audioPreset: undefined,
              },
            }}
          >
            <ClassroomShell
              meeting={meeting}
              isAdmin={isAdmin}
              participantName={participantName}
              connected={connected}
              recordingState={recordingState}
              recordingSeconds={recordingSeconds}
              onRecordingStarted={handleRecordingStarted}
              onRecordingReady={handleRecordingReady}
              onRecordingError={handleRecordingError}
            />

            <RoomAudioRenderer />
          </LiveKitRoom>
        </div>

        {recordingMessage && (
          <div
            role="status"
            className="pointer-events-none fixed left-1/2 top-4 z-50 w-[90%] max-w-md -translate-x-1/2 rounded-2xl border border-[#C9A45C]/70 bg-[#121414]/95 px-4 py-2.5 text-center text-xs text-[#EFE8A8] shadow-[0_0_30px_rgba(201,164,92,0.4)] backdrop-blur-xl"
          >
            {recordingMessage}
          </div>
        )}
      </main>
    );
  }

  // JOIN PAGE UI.
  return (
    <JoinLobby
      isAdmin={isAdmin}
      participantName={participantName}
      onNameChange={setParticipantName}
      loading={loading}
      error={error}
      waitingForHost={waitingForHost}
      onJoin={joinMeeting}
      mic={lobbyMic}
      cam={lobbyCam}
      onMicChange={setLobbyMic}
      onCamChange={setLobbyCam}
    />
  );
}