export default function Notice({
  msg,
  variant = "dark",
}: {
  msg: { ok: boolean; t: string } | null;
  variant?: "dark" | "light";
}) {
  if (!msg) return null;

  const toneClass =
    variant === "light"
      ? msg.ok
        ? "border border-[#C5A052]/45 bg-[#FFF9EB] text-[#6B501B]"
        : "border border-rose-200 bg-rose-50 text-rose-800"
      : msg.ok
        ? "bg-gold/10 text-gold"
        : "bg-red-400/10 text-red-400";

  return (
    <p role="status" className={`mb-3 rounded-xl p-3 text-sm ${toneClass}`}>
      {msg.t}
    </p>
  );
}
