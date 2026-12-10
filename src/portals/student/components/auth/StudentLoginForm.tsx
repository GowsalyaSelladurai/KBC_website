"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Eye,
  EyeOff,
  GraduationCap,
  LockKeyhole,
  Mail,
  MessageCircle,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { api } from "@/shared/utils/client";
import Notice from "@/shared/components/ui/Notice";
import { buildWhatsappClickToChatUrl } from "@/shared/utils/whatsappUrl";

export default function StudentLoginForm({
  adminWhatsappNumber = null,
}: {
  adminWhatsappNumber?: string | null;
}) {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [activated, setActivated] = useState(false);

  useEffect(() => {
    setActivated(
      new URLSearchParams(window.location.search).get("activated") === "1",
    );
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setErrorCode(null);

    try {
      const data = await api<{ role: string }>("/api/auth/login", "POST", {
        identifier,
        password,
        expectedRole: "student",
      });
      router.push(data.role === "admin" ? "/admin" : "/student");
      router.refresh();
    } catch (err: unknown) {
      const e = err as { message?: string; code?: string };
      setError(e?.message || "Unable to sign in.");
      setErrorCode(e?.code ?? null);
      setBusy(false);
    }
  }

  return (
    <main className="relative flex min-h-[calc(100vh-4rem)] items-center justify-center overflow-hidden bg-[#F7F1E8] px-4 py-10 text-[#171714] sm:px-6 lg:py-14">
      <div className="pointer-events-none absolute -left-28 top-12 h-80 w-80 rounded-full bg-[#C5A052]/12 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 bottom-8 h-80 w-80 rounded-full bg-[#C5A052]/10 blur-3xl" />

      <section className="relative grid w-full max-w-5xl overflow-hidden rounded-[28px] border border-[#C5A052]/40 bg-white shadow-[0_24px_70px_rgba(23,23,20,0.08)] lg:grid-cols-[1.02fr_0.98fr]">
        {/* Left Editorial Column */}
        <div className="relative hidden flex-col justify-between overflow-hidden bg-[#171714] p-10 text-[#F7F1E8] lg:flex xl:p-12">
          <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full border border-[#C5A052]/20" />
          <div className="pointer-events-none absolute -bottom-20 -left-16 h-72 w-72 rounded-full border border-[#C5A052]/15" />

          <div className="relative">
            <div className="mb-10 inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-[#C5A052]/45 bg-[#C5A052]/10 text-[#C5A052]">
              <GraduationCap className="h-6 w-6" />
            </div>

            <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#C5A052]">
              Kavyas Beauty Centre
            </p>
            <h1 className="mt-3 font-serif text-4xl font-semibold leading-tight text-[#F7F1E8] xl:text-[42px]">
              Your craft.
              <br />
              Your sanctuary.
            </h1>
            <p className="mt-4 max-w-sm text-sm leading-7 text-[#CFC7B8]">
              Sign in to access your enrolled beauty courses, track lesson
              progress, and download verified certificates.
            </p>
          </div>

          <div className="relative space-y-3 rounded-2xl border border-[#C5A052]/30 bg-white/[0.03] p-4">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#C5A052]/15 text-[#C5A052]">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#F7F1E8]">
                  Single-Device Protection
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#BEB5A4]">
                  Videos play on one device at a time. Logging in here signs you
                  out of other devices.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Login Form Column */}
        <div className="flex items-center bg-[#FFFDF9] px-6 py-10 sm:px-10 lg:px-12">
          <form onSubmit={submit} className="mx-auto w-full max-w-md">
            {/* Mobile Brand Header */}
            <div className="mb-7 flex items-center gap-3 lg:hidden">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#C5A052]/45 bg-[#F7F1E8] text-[#9A742B]">
                <GraduationCap className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#9A742B]">
                  Kavyas Beauty Centre
                </p>
                <p className="text-xs text-[#6F685D]">Student Portal</p>
              </div>
            </div>

            <div className="mb-7">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C5A052]/40 bg-[#F7F1E8] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8C6A27]">
                <Sparkles className="h-3 w-3" />
                Student Sign In
              </span>
              <h2 className="mt-3.5 font-serif text-3xl font-semibold tracking-tight text-[#171714] sm:text-4xl">
                Welcome back
              </h2>
              <p className="mt-2 text-sm text-[#6F685D]">
                Enter your enrolled email or mobile number to continue learning.
              </p>
            </div>

            <Notice
              variant="light"
              msg={
                error
                  ? { ok: false, t: error }
                  : activated
                    ? {
                        ok: true,
                        t: "Your account is activated. Please log in.",
                      }
                    : null
              }
            />

            {errorCode === "ACCOUNT_BLOCKED" && (
              <div className="mb-4 space-y-2.5 rounded-xl border border-rose-200 bg-rose-50/80 px-4 py-3 text-xs text-rose-900">
                <p className="font-semibold">
                  Your account access is currently restricted.
                </p>
                {(() => {
                  const whatsappUrl = buildWhatsappClickToChatUrl(
                    adminWhatsappNumber,
                    `Hello KBC Salon Academy Admin, my student account access is currently restricted${identifier.trim() ? ` (${identifier.trim()})` : ""}. Please assist me with restoring my account.`,
                  );
                  return whatsappUrl ? (
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-lg bg-[#25D366] px-3.5 py-2 text-xs font-bold text-[#0F2417] transition hover:brightness-95"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Contact Admin on WhatsApp
                    </a>
                  ) : (
                    <p className="text-rose-800">
                      Please contact the KBC Academy administration desk directly
                      for account-access assistance.
                    </p>
                  );
                })()}
              </div>
            )}

            {errorCode === "NOT_ACTIVATED" && (
              <div className="mb-4 rounded-xl border border-[#C5A052]/45 bg-[#F7F1E8] px-4 py-3 text-xs text-[#171714]">
                <Link
                  href="/activate"
                  className="inline-flex items-center gap-1.5 font-semibold text-[#8C6A27] underline-offset-4 hover:underline"
                >
                  Verify &amp; Activate Account
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="student-identifier"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-[#4C473F]"
                >
                  Email or phone
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8E8577]" />
                  <input
                    id="student-identifier"
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    autoComplete="username"
                    placeholder="Enter your email or mobile number"
                    required
                    className="w-full rounded-xl border border-[#DFD3C0] bg-white py-3 pl-10 pr-4 text-sm text-[#171714] outline-none transition placeholder:text-[#A49B8D] focus:border-[#C5A052] focus:ring-2 focus:ring-[#C5A052]/20"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="student-password"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-[#4C473F]"
                >
                  Password
                </label>
                <div className="relative">
                  <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8E8577]" />
                  <input
                    id="student-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    required
                    className="w-full rounded-xl border border-[#DFD3C0] bg-white py-3 pl-10 pr-11 text-sm text-[#171714] outline-none transition placeholder:text-[#A49B8D] focus:border-[#C5A052] focus:ring-2 focus:ring-[#C5A052]/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#8E8577] transition hover:text-[#171714]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <p className="mt-4 flex items-center gap-2 text-xs text-[#7D7568] lg:hidden">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#9A742B]" />
              <span>
                Videos play on one device at a time. Logging in signs out other
                devices.
              </span>
            </p>

            <button
              type="submit"
              disabled={busy}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#C5A052] px-5 py-3.5 text-sm font-semibold text-[#171714] shadow-[0_8px_22px_rgba(197,160,82,0.28)] transition hover:bg-[#B89242] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span>{busy ? "Signing in…" : "Sign In"}</span>
              {!busy && <ArrowRight className="h-4 w-4" />}
            </button>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[#ECE2D3] pt-5 text-xs text-[#6F685D]">
              <span>New enrolled student?</span>
              <Link
                href="/activate"
                className="font-semibold text-[#8C6A27] transition hover:text-[#171714]"
              >
                Activate your account →
              </Link>
            </div>
          </form>
        </div>
      </section>
    </main>
  );
}