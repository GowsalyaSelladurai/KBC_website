"use client";

export default function VideoPlayer(_props: {
  videos?: unknown;
  doneIds?: unknown;
  watermark?: string;
}) {
  return (
    <div className="card p-8 text-center text-sm text-mute">
      No video available for playback.
    </div>
  );
}
