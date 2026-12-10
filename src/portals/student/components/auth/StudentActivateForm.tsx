"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  LockKeyhole,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { api } from "@/shared/utils/client";
import Notice from "@/shared/components/ui/Notice";

type Step = "otp" | "password" | "done";
const OTP_LENGTH = 6;

export default function StudentActivateForm() {
  const [step, setStep] = useState<Step>("otp");
  const [identifier, setIdentifier] = useState("");
  const [code, setCode] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [showPw2, setShowPw2] = useState(false);
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);

  const otpInputsRef = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    const id = sessionStorage.getItem("kbc_activate_id");
    if (id) {
      setIdentifier(id);
    }
  }, []);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
    } catch (e: unknown) {
      const err = e as { message?: string };
      setMsg({ ok: false, t: err?.message || "Something went wrong." });
    }
    setBusy(false);
  };

  const verify = () =>
    run(async () => {
      const d = await api<{ setupToken: string }>(
        "/api/auth/activation/verify",
        "POST",
        { identifier: identifier.trim(), code },
      );
      setToken(d.setupToken);
      setStep("password");
    });

  const complete = () =>
    run(async () => {
      if (pw !== pw2) throw new Error("Passwords do not match");
      try {
        await api("/api/auth/activation/complete", "POST", {
          setupToken: token,
          password: pw,
        });
      } catch (e: unknown) {
        const err = e as { code?: string };
        if (err?.code === "SETUP_EXPIRED") {
          setStep("otp");
          setCode("");
          setToken("");
        }
        throw e;
      }
      sessionStorage.removeItem("kbc_activate_id");
      setPw("");
      setPw2("");
      setToken("");
      setStep("done");
    });

  const strong = pw.length >= 8 && /[A-Za-z]/.test(pw) && /\d/.test(pw);
  const validEmail = /^\S+@\S+\.\S+$/.test(identifier.trim());

  const otpDigits = Array.from({ length: OTP_LENGTH }, (_, idx) =>
    code[idx] ?? "",
  );

  function handleOtpChange(index: number, raw: string) {
    const cleaned = raw.replace(/\D/g, "");
    if (!cleaned) {
      const next = otpDigits.map((d, i) => (i === index ? "" : d)).join("");
      setCode(next);
      return;
    }

    if (cleaned.length > 1) {
      const pasted = cleaned.slice(0, OTP_LENGTH);
      setCode(pasted);
      const focusIndex = Math.min(pasted.length, OTP_LENGTH - 1);
      otpInputsRef.current[focusIndex]?.focus();
      return;
    }

    const nextDigits = [...otpDigits];
    nextDigits[index] = cleaned;
    setCode(nextDigits.join(""));
    if (index < OTP_LENGTH - 1) {
      otpInputsRef.current[index + 1]?.focus();
    }
  }

  function handleOtpKeyDown(
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>,
  ) {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpInputsRef.current[index - 1]?.focus();
    } else if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      otpInputsRef.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < OTP_LENGTH - 1) {
      e.preventDefault();
      otpInputsRef.current[index + 1]?.focus();
    }
  }

  function handleOtpPaste(e: React.ClipboardEvent<HTMLInputElement>) {
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, OTP_LENGTH);
    if (!pasted) return;
    e.preventDefault();
    setCode(pasted);
    const focusIndex = Math.min(pasted.length, OTP_LENGTH - 1);
    otpInputsRef.current[focusIndex]?.focus();
  }

  const stepsMeta: Array<{ key: "account" | "password" | "done"; label: string }> = [
    { key: "account", label: "Account" },
    { key: "password", label: "Password" },
    { key: "done", label: "Ready" },
  ];
  const currentStepIndex = step === "done" ? 2 : step === "password" ? 1 : 0;

  return (
    <main className="relative flex min-h-[calc(100vh-4rem)] items-center justify-center overflow-hidden bg-[#F7F1E8] px-4 py-10 text-[#171714] sm:px-6 lg:py-14">
      <div className="pointer-events-none absolute -left-28 top-12 h-80 w-80 rounded-full bg-[#C5A052]/12 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 bottom-8 h-80 w-80 rounded-full bg-[#C5A052]/10 blur-3xl" />

      <section className="relative grid w-full max-w-5xl overflow-hidden rounded-[28px] border border-[#C5A052]/40 bg-white shadow-[0_24px_70px_rgba(23,23,20,0.08)] lg:grid-cols-[0.95fr_1.05fr]">
        {/* Left Luxury Editorial Column */}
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
            <h2 className="mt-3 font-serif text-4xl font-semibold leading-tight text-[#F7F1E8]">
              Begin your
              <br />
              learning journey.
            </h2>
            <p className="mt-4 max-w-sm text-sm leading-7 text-[#CFC7B8]">
              Enter your registered email and the 6-digit activation OTP sent to
              your WhatsApp, then create your personal password.
            </p>
          </div>

          <div className="relative rounded-2xl border border-[#C5A052]/30 bg-white/[0.03] p-4">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#C5A052]/15 text-[#C5A052]">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#F7F1E8]">
                  Verified Student Access
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#BEB5A4]">
                  One-time activation codes expire after 2 hours to keep your
                  enrolled courses secure.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Activation Flow Column */}
        <div className="flex items-center bg-[#FFFDF9] px-6 py-9 sm:px-10 lg:px-12">
          <div className="mx-auto w-full max-w-md">
            {/* Mobile Brand */}
            <div className="mb-6 flex items-center gap-3 lg:hidden">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C5A052]/45 bg-[#F7F1E8] text-[#9A742B]">
                <GraduationCap className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#9A742B]">
                  Kavyas Beauty Centre
                </p>
                <p className="text-xs text-[#6F685D]">Account Activation</p>
              </div>
            </div>

            {/* Step Progress Bar */}
            <div className="mb-7 flex items-center gap-2">
              {stepsMeta.map((item, idx) => {
                const isDone = idx < currentStepIndex || step === "done";
                const isCurrent = idx === currentStepIndex && step !== "done";
                return (
                  <div key={item.key} className="flex flex-1 flex-col gap-1.5">
                    <div
                      className={`h-1.5 w-full rounded-full transition-colors ${
                        isDone
                          ? "bg-[#C5A052]"
                          : isCurrent
                            ? "bg-[#171714]"
                            : "bg-[#E6DAC7]"
                      }`}
                    />
                    <span
                      className={`text-[10px] font-semibold uppercase tracking-wider ${
                        isDone || isCurrent
                          ? "text-[#171714]"
                          : "text-[#9C9283]"
                      }`}
                    >
                      {item.label}
                    </span>
                  </div>
                );
              })}
            </div>

            <Notice variant="light" msg={msg} />

            {/* STEP 1: REGISTERED EMAIL + 6-DIGIT OTP */}
            {step === "otp" && (
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C5A052]/40 bg-[#F7F1E8] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8C6A27]">
                  <KeyRound className="h-3 w-3" />
                  Step 1 of 2
                </span>
                <h1 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-[#171714]">
                  Activate Your Account
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-[#6F685D]">
                  Enter your registered email address and the 6-digit OTP shared
                  with you on WhatsApp.
                </p>

                <div className="mt-6 space-y-5">
                  <div>
                    <label
                      className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-[#4C473F]"
                      htmlFor="act-email"
                    >
                      Registered Email Address
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8E8577]" />
                      <input
                        id="act-email"
                        type="email"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        autoComplete="email"
                        placeholder="Enter your registered email address"
                        className="w-full rounded-xl border border-[#DFD3C0] bg-white py-3 pl-10 pr-4 text-sm text-[#171714] outline-none transition placeholder:text-[#A49B8D] focus:border-[#C5A052] focus:ring-2 focus:ring-[#C5A052]/20"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      className="mb-2 block text-xs font-semibold uppercase tracking-[0.12em] text-[#4C473F]"
                      htmlFor="act-otp-0"
                    >
                      6-Digit Activation OTP
                    </label>
                    <div className="grid grid-cols-6 gap-2 sm:gap-2.5">
                      {otpDigits.map((digit, index) => (
                        <input
                          key={index}
                          id={`act-otp-${index}`}
                          ref={(el) => {
                            otpInputsRef.current[index] = el;
                          }}
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          autoComplete={index === 0 ? "one-time-code" : "off"}
                          value={digit}
                          onChange={(e) => handleOtpChange(index, e.target.value)}
                          onKeyDown={(e) => handleOtpKeyDown(index, e)}
                          onPaste={handleOtpPaste}
                          aria-label={`Verification digit ${index + 1}`}
                          className="h-12 w-full rounded-xl border border-[#DFD3C0] bg-white text-center font-serif text-xl font-semibold text-[#171714] outline-none transition focus:border-[#C5A052] focus:ring-2 focus:ring-[#C5A052]/20 sm:h-14"
                        />
                      ))}
                    </div>
                    <p className="mt-2 text-xs text-[#7D7568]">
                      Codes expire after 2 hours. Need a new code? Contact KBC
                      Academy on WhatsApp.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busy || !validEmail || code.length !== OTP_LENGTH}
                  onClick={verify}
                  className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#C5A052] px-5 py-3.5 text-sm font-semibold text-[#171714] shadow-[0_8px_22px_rgba(197,160,82,0.28)] transition hover:bg-[#B89242] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span>{busy ? "Verifying…" : "Verify OTP"}</span>
                  {!busy && <ArrowRight className="h-4 w-4" />}
                </button>
              </div>
            )}

            {/* STEP 2: CREATE PASSWORD */}
            {step === "password" && (
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C5A052]/40 bg-[#F7F1E8] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8C6A27]">
                  <LockKeyhole className="h-3 w-3" />
                  Step 2 of 2
                </span>
                <h1 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-[#171714]">
                  Create Your Password
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-[#6F685D]">
                  Your contact is verified. Set a password to finish activating
                  your student account.
                </p>

                <div className="mt-6 space-y-4">
                  <div>
                    <label
                      className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-[#4C473F]"
                      htmlFor="act-pw"
                    >
                      New password
                    </label>
                    <div className="relative">
                      <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8E8577]" />
                      <input
                        id="act-pw"
                        type={showPw ? "text" : "password"}
                        autoComplete="new-password"
                        value={pw}
                        onChange={(e) => setPw(e.target.value)}
                        placeholder="Create a strong password"
                        className="w-full rounded-xl border border-[#DFD3C0] bg-white py-3 pl-10 pr-11 text-sm text-[#171714] outline-none transition placeholder:text-[#A49B8D] focus:border-[#C5A052] focus:ring-2 focus:ring-[#C5A052]/20"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPw((prev) => !prev)}
                        aria-label={showPw ? "Hide password" : "Show password"}
                        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#8E8577] transition hover:text-[#171714]"
                      >
                        {showPw ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    <p
                      className={`mt-1.5 text-xs ${
                        strong || !pw ? "text-[#7D7568]" : "text-rose-700"
                      }`}
                    >
                      At least 8 characters, with a letter and a number.
                    </p>
                  </div>

                  <div>
                    <label
                      className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-[#4C473F]"
                      htmlFor="act-pw2"
                    >
                      Confirm password
                    </label>
                    <div className="relative">
                      <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8E8577]" />
                      <input
                        id="act-pw2"
                        type={showPw2 ? "text" : "password"}
                        autoComplete="new-password"
                        value={pw2}
                        onChange={(e) => setPw2(e.target.value)}
                        placeholder="Re-enter your password"
                        className="w-full rounded-xl border border-[#DFD3C0] bg-white py-3 pl-10 pr-11 text-sm text-[#171714] outline-none transition placeholder:text-[#A49B8D] focus:border-[#C5A052] focus:ring-2 focus:ring-[#C5A052]/20"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPw2((prev) => !prev)}
                        aria-label={
                          showPw2
                            ? "Hide confirm password"
                            : "Show confirm password"
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#8E8577] transition hover:text-[#171714]"
                      >
                        {showPw2 ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busy || !strong || !pw2}
                  onClick={complete}
                  className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#C5A052] px-5 py-3.5 text-sm font-semibold text-[#171714] shadow-[0_8px_22px_rgba(197,160,82,0.28)] transition hover:bg-[#B89242] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span>{busy ? "Activating…" : "Activate Account"}</span>
                  {!busy && <ArrowRight className="h-4 w-4" />}
                </button>
              </div>
            )}

            {/* STEP 4: SUCCESS */}
            {step === "done" && (
              <div className="py-2 text-center">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-[#C5A052]/60 bg-[#F7F1E8] text-[#8C6A27] shadow-sm">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <h1 className="mt-4 font-serif text-3xl font-semibold text-[#171714]">
                  Account Activated
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-[#6F685D]">
                  Your student account is ready. Sign in with your enrolled
                  mobile number or email and your new password.
                </p>
                <Link
                  href="/login?activated=1"
                  className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#C5A052] px-5 py-3.5 text-sm font-semibold text-[#171714] shadow-[0_8px_22px_rgba(197,160,82,0.28)] transition hover:bg-[#B89242]"
                >
                  <span>Go to Login</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            )}

            {step !== "done" && (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[#ECE2D3] pt-5 text-xs text-[#6F685D]">
                <span>Already activated?</span>
                <Link
                  href="/login"
                  className="font-semibold text-[#8C6A27] transition hover:text-[#171714]"
                >
                  Back to Student Login →
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}