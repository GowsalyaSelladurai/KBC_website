
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import {
  LiveKitRoom,
  VideoConference,
  RoomAudioRenderer,
} from "@livekit/components-react";
import "@livekit/components-styles";

type MeetingDetails = {
  token: string;
  serverUrl: string;
  roomName: string;
  sessionTitle: string;
};

type RecordingState = "idle" | "recording" | "uploading";

export default function LiveClassPage() {
  const params = useParams<{ publicId: string }>();
  const searchParams = useSearchParams();

  const publicId = params.publicId;
  const isAdmin = searchParams.get("admin") === "1";

  const [participantName, setParticipantName] = useState("");
  const [meeting, setMeeting] = useState<MeetingDetails | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [connected, setConnected] = useState(false);

  const [recordingState, setRecordingState] =
    useState<RecordingState>("idle");
  const [recordingMessage, setRecordingMessage] = useState("");
  const [recordingSeconds, setRecordingSeconds] = useState(0);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordingStartedAtRef = useRef<number>(0);

  // JOIN MEETING
  const joinMeeting = async () => {
    const name = isAdmin ? "KBC Admin" : participantName.trim();

    if (!name) {
      setError("Please enter your name before joining.");
      return;
    }

    setLoading(true);
    setError("");

    try {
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
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to join meeting.");
      }

      setMeeting({
        token: result.token,
        serverUrl: result.serverUrl,
        roomName: result.roomName,
        sessionTitle: result.sessionTitle,
      });
    } catch (err) {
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

      try {
        const formData = new FormData();
        const fileName = `kbc-live-${publicId}-${Date.now()}.webm`;

        formData.append("file", blob, fileName);
        formData.append("durationSeconds", String(durationSeconds));
        formData.append(
          "title",
          `${meeting?.sessionTitle || "Live Class"} Recording`
        );

        const response = await fetch(
          `/api/live/${encodeURIComponent(publicId)}/recordings`,
          {
            method: "POST",
            body: formData,
          }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Recording upload failed.");
        }

        const downloadUrl = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = downloadUrl;
        link.download = fileName;

        document.body.appendChild(link);
        link.click();
        link.remove();

        URL.revokeObjectURL(downloadUrl);

        setRecordingMessage(
          "Recording saved successfully. A copy was also downloaded."
        );
      } catch (err) {
        setRecordingMessage(
          err instanceof Error
            ? `${err.message} The recording could not be saved to the server.`
            : "Unable to save recording."
        );

        const downloadUrl = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = downloadUrl;
        link.download = `kbc-live-${publicId}-${Date.now()}.webm`;

        document.body.appendChild(link);
        link.click();
        link.remove();

        URL.revokeObjectURL(downloadUrl);
      } finally {
        setRecordingState("idle");
        setRecordingSeconds(0);
      }
    },
    [meeting?.sessionTitle, publicId]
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
          setRecordingMessage("The recording is empty. Please try again.");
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
      if (err instanceof DOMException && err.name === "NotAllowedError") {
        setRecordingMessage(
          "Screen sharing was cancelled. Allow screen sharing to record."
        );
      } else {
        setRecordingMessage(
          err instanceof Error ? err.message : "Unable to start recording."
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
      if (recorderRef.current?.state === "recording") {
        recorderRef.current.stop();
      }
    };
  }, []);

  const formatDuration = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainingSeconds = seconds % 60;

    return [hours, minutes, remainingSeconds]
      .map((value) => String(value).padStart(2, "0"))
      .join(":");
  };

  // ==========================================
  // LIVE CLASSROOM UI
  // ==========================================

  if (meeting) {
    return (
      <main className="h-dvh min-h-[560px] overflow-hidden bg-[#F7F1E7] p-2.5 text-[#29231B] sm:p-3">

        <div className="mx-auto grid h-full max-w-[1800px] grid-rows-[auto_auto_minmax(0,1fr)] gap-2.5">

          {/* HEADER CARD */}
          <header className="flex min-h-[70px] items-center justify-between gap-3 rounded-xl border border-[#D9C49A] bg-[#FFFCF5] px-4 py-2 shadow-sm sm:px-5">

            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#C9A45C] bg-[#F2E5C5]">
                <span className="font-serif text-3xl font-bold text-[#98702F]">
                  K
                </span>
              </div>

              <div className="min-w-0">
                <p className="text-[9px] font-bold uppercase tracking-[0.25em] text-[#A17A32]">
                  KBC Saloon Academy
                </p>

                <h1 className="truncate font-serif text-lg font-bold leading-tight sm:text-xl">
                  {meeting.sessionTitle}
                </h1>

                <p className="text-[11px] text-[#82786B]">
                  {isAdmin
                    ? "Host · KBC Admin"
                    : `Student · ${participantName}`}
                </p>
              </div>
            </div>

            <div
              className={`flex shrink-0 items-center gap-2 rounded-full border px-3 py-2 ${
                connected
                  ? "border-green-200 bg-green-50 text-green-700"
                  : "border-amber-200 bg-amber-50 text-amber-700"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  connected
                    ? "bg-green-500"
                    : "animate-pulse bg-amber-500"
                }`}
              />

              <span className="text-[10px] font-bold uppercase tracking-wider">
                {connected ? "Live Connected" : "Connecting"}
              </span>
            </div>
          </header>

          {/* RECORDING CARD - ADMIN ONLY */}
          {isAdmin && (
            <section className="flex min-h-[58px] items-center justify-between gap-3 rounded-xl border border-[#D9C49A] bg-[#FFFCF5] px-4 py-2 shadow-sm sm:px-5">

              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F2E5C5] text-lg text-[#98702F]">
                  ◉
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#A17A32]">
                      Class Recording
                    </p>

                    {recordingState === "recording" && (
                      <span className="flex items-center gap-1.5 rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-600">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
                        REC {formatDuration(recordingSeconds)}
                      </span>
                    )}

                    {recordingState === "uploading" && (
                      <span className="text-[10px] font-semibold text-[#A17A32]">
                        Saving...
                      </span>
                    )}
                  </div>

                  <p className="truncate text-[10px] text-[#82786B]">
                    {recordingState === "idle"
                      ? "Share this browser tab and enable tab audio"
                      : recordingState === "recording"
                      ? "Your live class is being recorded"
                      : "Uploading recording to server..."}
                  </p>
                </div>
              </div>

              <div className="shrink-0">
                {recordingState === "idle" ? (
                  <button
                    type="button"
                    onClick={startRecording}
                    disabled={!connected}
                    className="rounded-lg bg-[#A77B32] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#896126] disabled:cursor-not-allowed disabled:opacity-40 sm:px-5"
                  >
                    <span className="mr-1.5">●</span>
                    Start Recording
                  </button>
                ) : recordingState === "recording" ? (
                  <button
                    type="button"
                    onClick={stopRecording}
                    className="rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-red-700 sm:px-5"
                  >
                    ■ Stop Recording
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="rounded-lg bg-[#E8DCC6] px-4 py-2 text-xs font-bold text-[#82786B]"
                  >
                    Saving...
                  </button>
                )}
              </div>

              {recordingMessage &&
                recordingState !== "recording" &&
                recordingState !== "uploading" && (
                  <span
                    className="hidden max-w-[260px] truncate text-[10px] text-[#716454] lg:block"
                    title={recordingMessage}
                  >
                    {recordingMessage}
                  </span>
                )}
            </section>
          )}

          {/* VIRTUAL CLASSROOM */}
          <section className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-[#B18B49] bg-[#171713] shadow-[0_10px_30px_rgba(55,42,20,0.15)]">

            {/* CLASSROOM HEADER */}
            <div className="flex shrink-0 items-center justify-between border-b border-[#B18B49]/30 px-4 py-2 sm:px-5">
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[0.25em] text-[#C9A45C]">
                  Virtual Classroom
                </p>

                <h2 className="font-serif text-base font-semibold text-[#FFF8E9]">
                  {meeting.sessionTitle}
                </h2>
              </div>

              <span className="rounded-full border border-red-400/30 bg-red-500/10 px-3 py-1 text-[9px] font-bold uppercase tracking-wider text-red-400">
                ● Live Session
              </span>
            </div>

            {/* LIVEKIT VIDEO AREA */}
            <div className="min-h-0 flex-1 p-1.5 sm:p-2">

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
                <VideoConference />
                <RoomAudioRenderer />
              </LiveKitRoom>

            </div>
          </section>

        </div>

        {/* RECORDING NOTIFICATION */}
        {recordingMessage && (
          <div
            role="status"
            className="pointer-events-none fixed bottom-3 left-1/2 z-50 w-[90%] max-w-md -translate-x-1/2 rounded-lg border border-[#D9C49A] bg-[#FFFCF5] px-4 py-2 text-center text-[11px] text-[#716454] shadow-lg"
          >
            {recordingMessage}
          </div>
        )}
      </main>
    );
  }

  // ==========================================
  // JOIN PAGE UI
  // ==========================================

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#FAF5ED] px-4 py-10 text-[#121414]">

      <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-[#EFE8A8]/60 blur-[100px]" />

      <div className="pointer-events-none absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-[#E8D8C5]/80 blur-[110px]" />

      <section className="relative w-full max-w-xl overflow-hidden rounded-[30px] border border-[#C9A45C]/60 bg-white shadow-[0_25px_80px_rgba(18,20,20,0.12),0_10px_30px_rgba(201,164,92,0.18)]">

        <div className="h-1.5 bg-gradient-to-r from-[#E8D8C5] via-[#EFE8A8] to-[#C9A45C]" />

        <div className="p-7 sm:p-10">

          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-[25px] border border-[#C9A45C]/50 bg-gradient-to-br from-[#EFE8A8] to-[#E8D8C5] shadow-lg">
            <span className="font-serif text-5xl italic text-[#A17A32]">
              K
            </span>
          </div>

          <div className="mt-6 text-center">
            <p className="text-[10px] font-bold uppercase tracking-[0.35em] text-[#C9A45C]">
              KBC Saloon Academy
            </p>

            <h1 className="mt-3 font-serif text-3xl sm:text-4xl">
              Live <span className="italic text-[#C9A45C]">Classroom</span>
            </h1>

            <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-[#121414]/55">
              {isAdmin
                ? "Welcome, Admin. You can enter the live classroom directly."
                : "Welcome to your live learning session. Enter your name below to join the classroom."}
            </p>
          </div>

          <div className="mt-9">
            {isAdmin ? (
              <div className="rounded-xl border border-[#C9A45C]/40 bg-[#FAF5ED] p-4 text-center">
                <p className="text-xs font-semibold text-[#121414]/50">
                  Joining as
                </p>

                <p className="mt-1 font-serif text-xl font-bold text-[#A17A32]">
                  KBC Admin
                </p>
              </div>
            ) : (
              <>
                <label className="mb-2 block text-xs font-bold">
                  Your Name
                </label>

                <input
                  value={participantName}
                  onChange={(event) =>
                    setParticipantName(event.target.value)
                  }
                  onKeyDown={(event) => {
                    if (event.key === "Enter") joinMeeting();
                  }}
                  placeholder="Enter your name"
                  maxLength={60}
                  className="w-full rounded-xl border border-[#C9A45C]/50 bg-[#FAF5ED] px-4 py-4 text-sm outline-none transition focus:border-[#C9A45C] focus:ring-4 focus:ring-[#EFE8A8]/50"
                />
              </>
            )}

            {error && (
              <p
                role="alert"
                className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-600"
              >
                {error}
              </p>
            )}

            <button
              type="button"
              onClick={joinMeeting}
              disabled={loading || (!isAdmin && !participantName.trim())}
              className="mt-5 flex w-full items-center justify-center gap-3 rounded-xl border border-[#C9A45C] bg-gradient-to-br from-[#EFE8A8] via-[#EFE8A8] to-[#C9A45C] px-6 py-4 text-sm font-bold text-[#121414] shadow-[0_8px_22px_rgba(201,164,92,0.3)] transition hover:-translate-y-1 hover:shadow-[0_12px_28px_rgba(201,164,92,0.4)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? (
                <>
                  <span className="animate-spin">◌</span>
                  Connecting...
                </>
              ) : (
                <>
                  <span>▶</span>
                  Join Live Class
                </>
              )}
            </button>
          </div>

          <div className="mt-7 grid grid-cols-3 gap-3 border-t border-[#C9A45C]/20 pt-6">
            {[
              { icon: "🎙", label: "Audio" },
              { icon: "📹", label: "Video" },
              { icon: "💬", label: "Chat" },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-[#C9A45C]/25 bg-[#FAF5ED] p-3 text-center"
              >
                <span className="text-xl">{item.icon}</span>

                <p className="mt-1 text-[10px] font-semibold text-[#121414]/60">
                  {item.label}
                </p>
              </div>
            ))}
          </div>

          <p className="mt-6 text-center text-[10px] text-[#121414]/40">
            Beauty · Education · Excellence
          </p>

        </div>
      </section>
    </main>
  );
}
