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
  | "copy";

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

/* ADMIN-ONLY MAIN SCREEN */

function ParticipantStage({
  panelOpen,
}: {
  panelOpen: boolean;
}) {
  const narrow = useIsNarrow();

  const tracks = useTracks(
    [
      { source: Track.Source.Camera, withPlaceholder: true },
      { source: Track.Source.ScreenShare, withPlaceholder: false },
    ],
    { onlySubscribed: false }
  );

  // Admin identity must start with "admin-".
  const isAdminParticipant = (track: TrackRef) =>
    track.participant.identity.startsWith("admin-");

  const isStudentParticipant = (track: TrackRef) =>
    !isAdminParticipant(track);

  // Find admin screen share.
  const adminScreen = tracks.find(
    (track) =>
      isAdminParticipant(track) &&
      track.source === Track.Source.ScreenShare
  );

  // Find admin camera.
  const adminCamera = tracks.find(
    (track) =>
      isAdminParticipant(track) &&
      track.source === Track.Source.Camera
  );

  // Admin screen share has priority.
  // Otherwise admin camera is always the main screen.
  const mainTrack = adminScreen ?? adminCamera;

  // Only students are displayed in the side panel.
  // Student screen sharing or speaking cannot replace admin video.
  const studentTracks = tracks.filter(
    (track) =>
      isStudentParticipant(track) &&
      track.source === Track.Source.Camera
  );

  const keyOf = (track: TrackRef) =>
    `${track.participant.identity}-${track.source}`;

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 lg:flex-row">
      {/* MAIN ADMIN SCREEN */}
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

      {/* STUDENT SIDE TILES */}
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
  );
}

/* PEOPLE LIST */

function PeopleList() {
  const participants = useParticipants();

  return (
    <div className="kbc-scroll min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1">
      {participants.map((p) => (
        <div
          key={p.identity}
          className="flex items-center gap-3 rounded-2xl border border-[#C9A45C]/25 bg-[#FAF5ED]/[0.06] px-3 py-2"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#EFE8A8] to-[#C9A45C] text-xs font-bold text-[#121414] shadow-[0_0_14px_rgba(201,164,92,0.45)]">
            {initials(p.name || p.identity)}
          </span>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-[#FAF5ED]">
              {p.name || p.identity}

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

          <Icon
            name={p.isMicrophoneEnabled ? "mic" : "micOff"}
            className={`h-4 w-4 ${
              p.isMicrophoneEnabled
                ? "text-[#FAF5ED]/70"
                : "text-[#C9A45C]"
            }`}
          />
        </div>
      ))}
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
  recordingMessage: string;
  onStartRecording: () => void;
  onStopRecording: () => void;
};

function ClassroomShell({
  meeting,
  isAdmin,
  participantName,
  connected,
  recordingState,
  recordingSeconds,
  onStartRecording,
  onStopRecording,
}: ShellProps) {
  const room = useRoomContext();
  const participants = useParticipants();

  const [panel, setPanel] = useState<PanelName>(null);
  const [copied, setCopied] = useState(false);
  const [ending, setEnding] = useState(false);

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

  const handleLeave = async () => {
    if (ending) return;

    setEnding(true);

    if (isAdmin) {
      try {
        const response = await fetch(
          `/api/live/${encodeURIComponent(meeting.publicId)}/token`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              isAdmin: true,
              participantName: "KBC Admin",
              action: "end",
            }),
          }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Unable to end class.");
        }
      } catch (error) {
        console.error("Unable to end live class:", error);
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

          <PeopleList />
        </aside>

        <section
          className={`${IVORY_CARD} relative flex min-w-0 flex-1 flex-col rounded-[28px] p-3 pb-10 sm:p-4 sm:pb-10`}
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
                  onClick={onStartRecording}
                  disabled={!connected}
                  className={`${GOLD_BTN} flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-40`}
                >
                  <Icon name="record" className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">
                    Start recording
                  </span>
                  <span className="sm:hidden">Rec</span>
                </button>
              )}

              {isAdmin && recordingState === "recording" && (
                <button
                  type="button"
                  onClick={onStopRecording}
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
                {ending
                  ? "Ending..."
                  : isAdmin
                    ? "End class"
                    : "Leave"}
              </button>
            </div>
          </header>

          <div className="relative min-h-0 flex-1">
            <ParticipantStage panelOpen={chatOpen} />

            {recordingState === "recording" && (
              <div className="pointer-events-none absolute left-3 top-3 z-10 flex items-center gap-1.5 rounded-full border border-[#C9A45C]/60 bg-[#FAF5ED]/90 px-3 py-1 text-[11px] font-bold text-[#121414] shadow-[0_0_18px_rgba(201,164,92,0.5)]">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[#C9A45C]" />
                Recording {formatDuration(recordingSeconds)}
              </div>
            )}
          </div>

          <div className="absolute -bottom-7 left-1/2 z-20 flex max-w-[96%] -translate-x-1/2 items-center gap-1.5 overflow-x-auto rounded-full border border-[#C9A45C]/70 bg-[#121414]/90 px-2.5 py-2 text-[#FAF5ED] shadow-[0_0_34px_rgba(201,164,92,0.4),0_12px_32px_rgba(0,0,0,0.5)] backdrop-blur-xl sm:gap-2 sm:px-3">
            <CtrlBtn
              label={mic.enabled ? "Mute microphone" : "Unmute microphone"}
              off={!mic.enabled}
              onClick={() => mic.toggle()}
            >
              <Icon name={mic.enabled ? "mic" : "micOff"} />
            </CtrlBtn>

            <CtrlBtn
              label={cam.enabled ? "Turn camera off" : "Turn camera on"}
              off={!cam.enabled}
              onClick={() => cam.toggle()}
            >
              <Icon name={cam.enabled ? "video" : "videoOff"} />
            </CtrlBtn>

            <CtrlBtn
              label={share.enabled ? "Stop sharing screen" : "Share screen"}
              active={share.enabled}
              onClick={() => share.toggle()}
              className="hidden sm:flex"
            >
              <Icon name="screen" />
            </CtrlBtn>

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

  const [recordingState, setRecordingState] =
    useState<RecordingState>("idle");

  const [recordingMessage, setRecordingMessage] = useState("");
  const [recordingSeconds, setRecordingSeconds] = useState(0);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordingStartedAtRef = useRef<number>(0);
  const waitingCancelledRef = useRef(false);

  // JOIN MEETING WITH AUTOMATIC WAITING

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
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              participantName: name,
              isAdmin,
              action: "join",
            }),
          }
        );

        const result = await response.json();

        if (
          response.status === 202 &&
          result.waiting &&
          !isAdmin
        ) {
          setWaitingForHost(true);

          await new Promise((resolve) =>
            window.setTimeout(resolve, 3000)
          );

          continue;
        }

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Unable to join meeting."
          );
        }

        if (!result.sessionPublicId) {
          throw new Error(
            "Meeting session ID was not returned by the server."
          );
        }

        setWaitingForHost(false);

        setMeeting({
          publicId: result.publicId || publicId,
          sessionPublicId: result.sessionPublicId,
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

  // UPLOAD RECORDING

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
          throw new Error(
            result.message || "Recording upload failed."
          );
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

  // STOP RECORDING

  const stopRecording = useCallback(() => {
    const recorder = recorderRef.current;

    if (!recorder || recorder.state === "inactive") return;

    recorder.stop();
  }, []);

  // START RECORDING

  const startRecording = async () => {
    if (!isAdmin) return;

    if (!navigator.mediaDevices?.getDisplayMedia) {
      setRecordingMessage(
        "Screen recording is not supported. Please use Chrome or Edge."
      );
      return;
    }

    try {
      setRecordingMessage("");

      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
        // @ts-expect-error Chromium browser option
        preferCurrentTab: true,
      });

      const audioTracks = stream.getAudioTracks();

      if (audioTracks.length === 0) {
        stream.getTracks().forEach((track) => track.stop());

        setRecordingMessage(
          "No tab audio was shared. Please enable Share tab audio."
        );
        return;
      }

      const mimeType = [
        "video/webm;codecs=vp9,opus",
        "video/webm;codecs=vp8,opus",
        "video/webm",
      ].find((type) => MediaRecorder.isTypeSupported(type));

      if (!mimeType) {
        stream.getTracks().forEach((track) => track.stop());

        setRecordingMessage(
          "This browser does not support the required WebM format."
        );
        return;
      }

      chunksRef.current = [];
      recordingStartedAtRef.current = Date.now();
      setRecordingSeconds(0);

      const recorder = new MediaRecorder(stream, { mimeType });

      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, {
          type: mimeType,
        });

        const durationSeconds = Math.max(
          1,
          Math.floor(
            (Date.now() - recordingStartedAtRef.current) / 1000
          )
        );

        stream.getTracks().forEach((track) => track.stop());
        recorderRef.current = null;

        if (blob.size === 0) {
          setRecordingMessage(
            "The recording is empty. Please try again."
          );

          setRecordingState("idle");
          return;
        }

        await uploadRecording(blob, durationSeconds);
      };

      stream.getVideoTracks()[0]?.addEventListener(
        "ended",
        () => {
          if (recorder.state !== "inactive") {
            recorder.stop();
          }
        },
        { once: true }
      );

      recorder.start(1000);

      setRecordingState("recording");
      setRecordingMessage("Recording is in progress.");
    } catch (err) {
      if (
        err instanceof DOMException &&
        err.name === "NotAllowedError"
      ) {
        setRecordingMessage(
          "Screen sharing was cancelled. Allow screen sharing to record."
        );
      } else {
        setRecordingMessage(
          err instanceof Error
            ? err.message
            : "Unable to start recording."
        );
      }
    }
  };

  // RECORDING TIMER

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

  // HIDE RECORDING MESSAGE

  useEffect(() => {
    if (!recordingMessage || recordingState !== "idle") return;

    const timeout = window.setTimeout(
      () => setRecordingMessage(""),
      6000
    );

    return () => window.clearTimeout(timeout);
  }, [recordingMessage, recordingState]);

  // DISCONNECT

  const handleDisconnected = useCallback(() => {
    if (recorderRef.current?.state === "recording") {
      recorderRef.current.stop();
    }

    setMeeting(null);
    setConnected(false);
  }, []);

  useEffect(() => {
    return () => {
      waitingCancelledRef.current = true;

      if (recorderRef.current?.state === "recording") {
        recorderRef.current.stop();
      }
    };
  }, []);

  if (!mounted) {
    return null;
  }

  // LIVE CLASSROOM UI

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
            audio={true}
            video={true}
            onConnected={() => setConnected(true)}
            onDisconnected={handleDisconnected}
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
              recordingMessage={recordingMessage}
              onStartRecording={startRecording}
              onStopRecording={stopRecording}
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

  // JOIN PAGE UI

  const previewName = isAdmin ? "KBC Admin" : participantName;

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-[#121414] px-4 py-10 text-[#FAF5ED]">
      <style>{GLOBAL_CSS}</style>

      <Backdrop />

      <div
        className={`${GLASS_DARK} absolute left-[5%] top-[16%] hidden w-60 p-4 lg:block`}
        aria-hidden="true"
      >
        <p className="font-serif text-base font-semibold text-[#EFE8A8]">
          Live class
        </p>

        <p className="mt-0.5 text-xs text-[#FAF5ED]/55">
          KBC Saloon Academy
        </p>

        <div className="mt-3 flex -space-x-2">
          {["A", "S", "R", "M"].map((letter, index) => (
            <span
              key={letter}
              className={`flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#121414] text-[11px] font-bold text-[#121414] ${
                [
                  "bg-[#EFE8A8]",
                  "bg-[#E8D8C5]",
                  "bg-[#C9A45C]",
                  "bg-[#FFFFFF]",
                ][index]
              }`}
            >
              {letter}
            </span>
          ))}
        </div>
      </div>

      <div
        className={`${GLASS_DARK} absolute bottom-[12%] right-[5%] hidden w-64 p-4 lg:block`}
        aria-hidden="true"
      >
        <p className="font-serif text-base font-semibold text-[#EFE8A8]">
          Before you join
        </p>

        <ul className="mt-2 space-y-1.5 text-xs text-[#FAF5ED]/65">
          <li>Use Chrome or Edge for best results</li>
          <li>Allow camera and microphone access</li>
          <li>Find a quiet, well-lit spot</li>
        </ul>
      </div>

      <section
        className={`${IVORY_CARD} relative w-full max-w-lg overflow-hidden rounded-[30px] p-6 text-[#121414] sm:p-8`}
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(239,232,168,0.65),transparent_55%)]" />

        <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#E8D8C5] via-[#EFE8A8] to-[#C9A45C]" />

        <div className="relative">
          <div className="flex items-center gap-3">
            <span className="h-px w-8 bg-[#C9A45C]" />

            <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#C9A45C]">
              KBC Saloon Academy
            </p>
          </div>

          <h1 className="mt-3 font-serif text-4xl font-medium leading-tight sm:text-5xl">
            Live <span className="italic text-[#C9A45C]">Classroom</span>
          </h1>

          <p className="mt-3 max-w-sm text-sm leading-6 text-[#121414]/60">
            {isAdmin
              ? "Welcome, Admin. Start your live session and teach your students in real time."
              : "Your live learning session is ready. Enter your name to join the classroom."}
          </p>

          <div className="kbc-tile relative mt-6 flex aspect-video items-center justify-center shadow-[0_0_30px_rgba(201,164,92,0.25)]">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-[#EFE8A8] to-[#C9A45C] font-serif text-3xl font-bold text-[#121414] shadow-[0_0_30px_rgba(201,164,92,0.6)]">
              {previewName.trim()
                ? initials(previewName)
                : "?"}
            </div>

            <span className="absolute bottom-3 left-3 rounded-full bg-[#FAF5ED]/90 px-3 py-1 text-[11px] font-semibold text-[#121414]">
              {previewName.trim() || "Your name"}
            </span>

            <span className="absolute right-3 top-3 flex items-center gap-1.5 rounded-full border border-[#C9A45C]/50 bg-[#121414]/60 px-2.5 py-1 text-[11px] font-semibold text-[#EFE8A8] backdrop-blur">
              <Icon name="mic" className="h-3.5 w-3.5" />
              <Icon name="video" className="h-3.5 w-3.5" />
            </span>
          </div>

          <div className="mt-5">
            {isAdmin ? (
              <div className="rounded-2xl border border-[#C9A45C]/50 bg-[#EFE8A8]/50 p-4 text-center">
                <p className="text-xs text-[#121414]/55">
                  Joining as host
                </p>

                <p className="mt-0.5 font-serif text-lg font-bold text-[#121414]">
                  KBC Admin
                </p>
              </div>
            ) : (
              <>
                <label
                  htmlFor="participant-name"
                  className="mb-1.5 block text-xs font-bold"
                >
                  Your name
                </label>

                <input
                  id="participant-name"
                  value={participantName}
                  onChange={(event) =>
                    setParticipantName(event.target.value)
                  }
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !loading) {
                      joinMeeting();
                    }
                  }}
                  placeholder="Enter your full name"
                  maxLength={60}
                  autoComplete="name"
                  disabled={loading}
                  className="w-full rounded-2xl border border-[#C9A45C]/50 bg-[#FFFFFF]/80 px-4 py-3.5 text-sm outline-none transition focus:border-[#C9A45C] focus:shadow-[0_0_0_4px_rgba(239,232,168,0.6),0_0_24px_rgba(201,164,92,0.35)]"
                />
              </>
            )}

            {error && (
              <p
                role="alert"
                className="mt-3 rounded-xl border border-[#C9A45C] bg-[#EFE8A8]/50 p-3 text-xs text-[#121414]"
              >
                {error}
              </p>
            )}

            {waitingForHost && (
              <div className="mt-3 rounded-xl border border-[#C9A45C]/50 bg-[#EFE8A8]/50 p-3 text-center text-xs text-[#121414]">
                <p className="font-bold">
                  Waiting for the host to start the meeting...
                </p>

                <p className="mt-1">
                  You will automatically join when the admin starts the class.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={joinMeeting}
              disabled={
                loading ||
                (!isAdmin && !participantName.trim())
              }
              className={`${GOLD_BTN} mt-4 flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none disabled:hover:translate-y-0`}
            >
              {loading ? (
                <>
                  <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-[#121414]/30 border-t-[#121414]" />

                  {waitingForHost
                    ? "Waiting for host..."
                    : "Connecting..."}
                </>
              ) : (
                <>
                  <Icon name="video" className="h-4 w-4" />

                  {isAdmin
                    ? "Start Live Class"
                    : "Join Live Class"}
                </>
              )}
            </button>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#C9A45C]/40 pt-4 text-xs text-[#121414]/55">
            <span className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#C9A45C] shadow-[0_0_8px_rgba(201,164,92,0.9)]" />
              Audio
            </span>

            <span>Video</span>
            <span>Chat</span>
            <span>Class Recording</span>
          </div>
        </div>
      </section>
    </main>
  );
}