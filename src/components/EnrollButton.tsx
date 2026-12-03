
"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";

export type EnrollStudentProfile = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
};

const loadRazorpay = () =>
  new Promise<boolean>((resolve) => {
    if ((window as any).Razorpay) return resolve(true);
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });

// steps: 1 details → 2 payment → 3 success → 4 payment failed
export default function EnrollButton({
  course,
  student = null,
}: {
  course: { id: number; name: string; days: number; price: number };
  student?: EnrollStudentProfile | null;
}) {
  const router = useRouter();
  const isAuthenticatedStudent = Boolean(student && student.id > 0);
  const studentPhoneDigits = (student?.phone ?? "").replace(/\D/g, "");
  const hasValidStudentPhone =
    studentPhoneDigits.length >= 8 && studentPhoneDigits.length <= 15;

  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ name: "", email: "", phone: "" });
  const [err, setErr] = useState<string | null>(null);
  const [order, setOrder] = useState<any>(null);
  const [res, setRes] = useState<any>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const close = () => {
    if (busy) return;
    setOpen(false);
    setStep(1);
    setErr(null);
    setOrder(null);
    setRes(null);
  };

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) close();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, busy]);

  const validEmail = /^\S+@\S+\.\S+$/.test(f.email.trim());
  const phoneDigits = f.phone.replace(/\D/g, "");
  const validPhone = phoneDigits.length >= 8 && phoneDigits.length <= 15;
  const valid = isAuthenticatedStudent
    ? hasValidStudentPhone || validPhone
    : f.name.trim().length >= 2 && validEmail && validPhone;

  // Step 1 → create payment order on the server.
  const startPayment = async () => {
    setBusy(true);
    setErr(null);
    try {
      const payload = isAuthenticatedStudent
        ? {
            courseId: course.id,
            ...(hasValidStudentPhone ? {} : { phone: f.phone }),
          }
        : {
            ...f,
            courseId: course.id,
          };
      setOrder(await api("/api/enroll/checkout", "POST", payload));
      setStep(2);
    } catch (e: any) {
      setErr(e.message);
    }
    setBusy(false);
  };

  const handleOpen = () => {
    setOpen(true);
    setErr(null);
    setOrder(null);
    setRes(null);
    if (isAuthenticatedStudent && hasValidStudentPhone) {
      setStep(2);
      void startPayment();
    } else {
      setStep(1);
    }
  };

  const finish = (r: any) => {
    setRes(r);
    setStep(3);
    if (r.account?.activationRequired) {
      sessionStorage.setItem(
        "kbc_activate_id",
        (isAuthenticatedStudent ? student?.phone : null) || f.phone.trim(),
      );
    } else if (isAuthenticatedStudent) {
      router.refresh();
    }
  };

  const confirm = async (extra: Record<string, any>) => {
    try {
      finish(
        await api("/api/enroll/confirm", "POST", {
          paymentId: order.paymentId,
          ...extra,
        }),
      );
    } catch (e: any) {
      setErr(e.message);
      setStep(e.code === "PAYMENT_FAILED" ? 4 : 2);
    }
    setBusy(false);
  };

  const pay = async (outcome: "success" | "failure" = "success") => {
    setBusy(true);
    setErr(null);
    if (order.mode === "mock") return confirm({ outcome });

    if (!(await loadRazorpay())) {
      setErr(
        "Could not load the payment window. Check your connection and try again.",
      );
      setBusy(false);
      return;
    }

    const rz = new (window as any).Razorpay({
      key: order.keyId,
      order_id: order.orderId,
      amount: order.amountPaise,
      currency: order.currency,
      name: "KBC Saloon Academy",
      description: order.course.name,
      prefill: {
        name: isAuthenticatedStudent ? student?.name : f.name,
        email: isAuthenticatedStudent ? student?.email : f.email,
        contact: isAuthenticatedStudent ? student?.phone || f.phone : f.phone,
      },
      handler: (r: any) =>
        confirm({
          razorpay_payment_id: r.razorpay_payment_id,
          razorpay_signature: r.razorpay_signature,
        }),
      modal: { ondismiss: () => setBusy(false) },
    });

    rz.on("payment.failed", async (r: any) => {
      await api("/api/enroll/fail", "POST", {
        paymentId: order.paymentId,
        reason: r?.error?.description,
      }).catch(() => {});
      setErr(r?.error?.description || "Payment failed.");
      setStep(4);
      setBusy(false);
    });

    rz.open();
  };

  const acct = res?.account;

  const inputClass =
    "w-full rounded-xl border border-[#E5D6BC] bg-white px-3.5 py-3 text-sm text-[#211C17] placeholder:text-[#968875] outline-none transition focus:border-[#C9A45C] focus:ring-2 focus:ring-[#C9A45C]/20";

  const labelClass =
    "mb-1.5 block text-xs font-semibold capitalize tracking-wide text-[#716758]";

  const primaryClass =
    "w-full rounded-2xl bg-[#24221C] px-5 py-3.5 text-center text-sm font-semibold text-[#F5E8C8] shadow-sm transition hover:bg-[#A77B32] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A45C] disabled:cursor-not-allowed disabled:opacity-50";

  const errorBox = err ? (
    <div
      role="alert"
      className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm leading-relaxed text-red-800"
    >
      {err}
    </div>
  ) : null;

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className="w-full rounded-2xl border border-[#C9A45C]/40 bg-[#24221C] px-5 py-4 text-center text-sm font-semibold text-[#F5E8C8] shadow-[0_8px_20px_rgba(36,34,28,0.16)] transition duration-200 hover:border-[#A77B32] hover:bg-[#A77B32] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A45C] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF5ED] active:scale-[0.99]"
      >
        Enroll Now
      </button>

      {open &&
        mounted &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto bg-[#211C17]/55 p-4 backdrop-blur-[6px]"
            onClick={close}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="enroll-modal-title"
              className="relative my-auto max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-[#C9A45C]/45 bg-[#FAF5ED] p-6 text-[#211C17] shadow-[0_24px_60px_rgba(33,28,23,0.28)] sm:p-7"
              onClick={(e) => e.stopPropagation()}
            >
            {/* Modal header */}
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#B17A32]">
                  KBC Saloon Academy
                </p>
                <p className="mt-1 text-xs text-[#716758]">
                  {step === 1
                    ? "Student details"
                    : step === 2
                      ? "Secure payment"
                      : step === 3
                        ? "Enrollment confirmation"
                        : "Payment status"}
                </p>
              </div>

              <button
                type="button"
                onClick={close}
                disabled={busy}
                aria-label="Close enrollment"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E5D6BC] bg-white text-[#716758] transition hover:bg-[#F0E4D2] hover:text-[#211C17] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span className="text-xl leading-none">&times;</span>
              </button>
            </div>

            {/* Progress */}
            <div className="mb-6 flex items-center gap-2">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className={`h-1.5 flex-1 rounded-full transition-colors ${
                    (step === 4 ? n <= 2 : n <= step)
                      ? "bg-[#C9A45C]"
                      : "bg-[#E5D6BC]"
                  }`}
                />
              ))}
            </div>

            {/* Step 1: Student details */}
            {step === 1 && (
              <>
                <h3
                  id="enroll-modal-title"
                  className="font-serif text-2xl font-semibold leading-snug tracking-tight text-[#211C17]"
                >
                  Enroll in {course.name}
                </h3>

                <p className="mt-2 text-sm text-[#716758]">
                  Complete your details to get started with your course.
                </p>

                <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-[#E5D6BC] bg-white/90 p-4">
                  <div>
                    <p className="text-xs text-[#716758]">Course duration</p>
                    <p className="mt-1 font-medium text-[#211C17]">
                      {course.days} days
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-[#716758]">Course fee</p>
                    <p className="mt-1 font-serif text-xl font-bold text-[#B17A32]">
                      ₹{course.price}
                    </p>
                  </div>
                </div>

                <div className="mt-5 space-y-4">
                  {isAuthenticatedStudent ? (
                    <>
                      <div className="rounded-2xl border border-[#E5D6BC] bg-white p-4 text-xs text-[#716758]">
                        <p className="font-semibold text-[#211C17]">
                          {student?.name}
                        </p>
                        <p className="mt-0.5">{student?.email}</p>
                      </div>
                      <div>
                        <label htmlFor="enroll-phone" className={labelClass}>
                          Mobile number
                        </label>
                        <input
                          id="enroll-phone"
                          className={inputClass}
                          type="tel"
                          autoComplete="tel"
                          placeholder="Enter your mobile number"
                          value={f.phone}
                          onChange={(e) =>
                            setF({ ...f, phone: e.target.value })
                          }
                        />
                      </div>
                    </>
                  ) : (
                    (["name", "email", "phone"] as const).map((k) => (
                      <div key={k}>
                        <label
                          htmlFor={`enroll-${k}`}
                          className={labelClass}
                        >
                          {k === "phone" ? "Mobile number" : k}
                        </label>
                        <input
                          id={`enroll-${k}`}
                          className={inputClass}
                          type={
                            k === "email"
                              ? "email"
                              : k === "phone"
                                ? "tel"
                                : "text"
                          }
                          autoComplete={
                            k === "name"
                              ? "name"
                              : k === "email"
                                ? "email"
                                : "tel"
                          }
                          placeholder={
                            k === "name"
                              ? "Enter your full name"
                              : k === "email"
                                ? "Enter your email address"
                                : "Enter your mobile number"
                          }
                          value={f[k]}
                          onChange={(e) =>
                            setF({ ...f, [k]: e.target.value })
                          }
                        />
                      </div>
                    ))
                  )}
                </div>

                {errorBox}

                <button
                  type="button"
                  className={`${primaryClass} mt-5`}
                  disabled={!valid || busy}
                  onClick={startPayment}
                >
                  {busy ? "Please wait…" : "Continue to Payment"}
                </button>

                {!valid && (f.email || f.phone) && (
                  <p className="mt-3 text-xs leading-relaxed text-[#716758]">
                    Enter a valid email and a mobile number containing 8–15
                    digits.
                  </p>
                )}
              </>
            )}

            {/* Step 2: Preparing order for authenticated student */}
            {step === 2 && !order && (
              <div className="py-4 text-center">
                <h3
                  id="enroll-modal-title"
                  className="font-serif text-2xl font-semibold tracking-tight text-[#211C17]"
                >
                  {busy ? "Preparing payment…" : "Unable to start payment"}
                </h3>
                {busy && (
                  <p className="mt-2 text-sm text-[#716758]">
                    Connecting to secure checkout for your account.
                  </p>
                )}
                {errorBox}
                {!busy && (
                  <div className="mt-5 flex flex-col gap-2">
                    <button
                      type="button"
                      className={primaryClass}
                      onClick={startPayment}
                    >
                      Try Again
                    </button>
                    <button
                      type="button"
                      onClick={close}
                      className="w-full rounded-2xl border border-[#E5D6BC] bg-white px-5 py-3 text-sm font-medium text-[#716758] transition hover:bg-[#F0E4D2] hover:text-[#211C17]"
                    >
                      Close
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Step 2: Payment */}
            {step === 2 && order && (
              <>
                <h3
                  id="enroll-modal-title"
                  className="font-serif text-2xl font-semibold tracking-tight text-[#211C17]"
                >
                  Complete your payment
                </h3>

                <p className="mt-2 text-sm leading-relaxed text-[#716758]">
                  Review your course details before proceeding.
                </p>

                {order.mode === "mock" && (
                  <div className="mt-4 rounded-xl border border-[#C9A45C]/40 bg-[#F4E8D2] px-4 py-3 text-xs leading-relaxed text-[#715528]">
                    Test mode — no real money is charged.
                  </div>
                )}

                <div className="mt-5 rounded-2xl border border-[#E5D6BC] bg-white p-5 shadow-sm">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#716758]">
                    Course summary
                  </p>

                  <div className="mt-3 flex items-start justify-between gap-4">
                    <div>
                      <p className="font-medium leading-relaxed text-[#211C17]">
                        {order.course.name}
                      </p>
                      <p className="mt-1 text-xs text-[#716758]">
                        {course.days}-day course
                      </p>
                    </div>

                    <p className="shrink-0 font-serif text-xl font-bold text-[#B17A32]">
                      ₹{order.amount}
                    </p>
                  </div>

                  <div className="mt-4 border-t border-[#E5D6BC] pt-3">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-[#716758]">Total amount</span>
                      <span className="font-semibold text-[#211C17]">
                        ₹{order.amount}
                      </span>
                    </div>
                  </div>
                </div>

                {errorBox}

                <button
                  type="button"
                  className={`${primaryClass} mt-5`}
                  disabled={busy}
                  onClick={() => pay("success")}
                >
                  {busy ? "Processing…" : `Pay ₹${order.amount}`}
                </button>

                {order.mode === "mock" && (
                  <button
                    type="button"
                    className="mt-3 w-full rounded-xl py-2.5 text-xs font-medium text-[#716758] underline underline-offset-4 transition hover:text-[#A77B32] disabled:opacity-40"
                    disabled={busy}
                    onClick={() => pay("failure")}
                  >
                    Simulate a failed payment
                  </button>
                )}

                <p className="mt-4 text-center text-[11px] leading-relaxed text-[#968875]">
                  Your enrollment will be confirmed after payment verification.
                </p>
              </>
            )}

            {/* Step 3: Success */}
            {step === 3 && res && (
              <>
                <div className="flex justify-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700">
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      className="h-8 w-8"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M20 6 9 17l-5-5" />
                    </svg>
                  </div>
                </div>

                <h3
                  id="enroll-modal-title"
                  className="mt-4 text-center font-serif text-2xl font-semibold text-[#211C17]"
                >
                  Enrollment Successful!
                </h3>

                <p className="mt-2 text-center text-sm leading-relaxed text-[#716758]">
                  Your course enrollment is confirmed.
                </p>

                <div className="mt-5 rounded-2xl border border-[#E5D6BC] bg-white p-4">
                  <p className="text-xs text-[#716758]">Enrolled course</p>
                  <p className="mt-1 font-medium text-[#211C17]">
                    {course.name}
                  </p>
                </div>

                {acct.activationRequired ? (
                  <>
                    <p className="mt-4 text-sm leading-relaxed text-[#716758]">
                      {acct.created
                        ? "Your account has been created."
                        : "Your account is awaiting activation."}
                    </p>

                    <p className="mt-2 text-sm leading-relaxed text-[#716758]">
                      Please verify your mobile number to activate your account.
                    </p>

                    {res.activation?.sent && (
                      <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs leading-relaxed text-emerald-800">
                        A verification code was sent to{" "}
                        {res.activation.destination}.
                      </div>
                    )}

                    {res.activation &&
                      !res.activation.sent &&
                      !res.activation.throttled && (
                        <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs leading-relaxed text-red-800">
                          We could not send the code automatically — use “Resend
                          code” on the next screen.
                        </p>
                      )}

                    <Link
                      href="/activate"
                      className={`${primaryClass} mt-5 block`}
                    >
                      Verify &amp; Activate Account
                    </Link>
                  </>
                ) : isAuthenticatedStudent &&
                  res.enrollment &&
                  (!res.enrollment.expiresAt ||
                    new Date(res.enrollment.expiresAt).getTime() >
                      Date.now()) ? (
                  <>
                    <p className="mt-4 text-sm leading-relaxed text-[#716758]">
                      This course has been added to your account and your
                      learning access is active.
                    </p>

                    <div className="mt-5 space-y-2.5">
                      <Link
                        href={`/learn/${course.id}`}
                        className={`${primaryClass} block`}
                      >
                        Start / Continue Learning →
                      </Link>
                      <Link
                        href="/student"
                        className="block w-full rounded-2xl border border-[#E5D6BC] bg-white px-5 py-3 text-center text-sm font-medium text-[#211C17] transition hover:border-[#C9A45C] hover:bg-[#F5EFE6]"
                      >
                        My Dashboard
                      </Link>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="mt-4 text-sm leading-relaxed text-[#716758]">
                      {acct.created
                        ? "Your account has been created."
                        : "This course has been added to your existing account."}
                    </p>

                    <Link
                      href="/login"
                      className={`${primaryClass} mt-5 block`}
                    >
                      Go to Login
                    </Link>
                  </>
                )}
              </>
            )}

            {/* Step 4: Payment failed */}
            {step === 4 && (
              <>
                <div className="flex justify-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full border border-red-200 bg-red-50 text-red-600">
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      className="h-8 w-8"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M18 6 6 18M6 6l12 12" />
                    </svg>
                  </div>
                </div>

                <h3
                  id="enroll-modal-title"
                  className="mt-4 text-center font-serif text-2xl font-semibold text-[#211C17]"
                >
                  Payment failed
                </h3>

                <p className="mt-3 text-center text-sm leading-relaxed text-[#716758]">
                  Your payment did not go through, so no enrollment was created
                  and you have not been charged.
                </p>

                {errorBox}

                <button
                  type="button"
                  className={`${primaryClass} mt-5`}
                  onClick={() => {
                    setErr(null);
                    setStep(2);
                  }}
                >
                  Try again
                </button>
              </>
            )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
