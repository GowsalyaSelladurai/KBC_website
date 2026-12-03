"use client";

import Link from "next/link";
import { useEffect, useId, useRef } from "react";

type EnrollmentExpiredModalProps = {
  courseId: string | number;
};

export default function EnrollmentExpiredModal({
  courseId,
}: EnrollmentExpiredModalProps) {
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const primaryRef = useRef<HTMLAnchorElement>(null);
  const secondaryRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previousActive = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";

    // Move keyboard focus into the dialog on open
    primaryRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      // Never allow Escape to dismiss the gate and bypass enrollment restrictions
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        if (
          dialogRef.current &&
          !dialogRef.current.contains(document.activeElement)
        ) {
          primaryRef.current?.focus();
        }
        return;
      }

      if (event.key === "Tab") {
        const focusables = [primaryRef.current, secondaryRef.current].filter(
          (el): el is HTMLAnchorElement => Boolean(el),
        );
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;

        if (event.shiftKey) {
          if (active === first || !dialogRef.current?.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (active === last || !dialogRef.current?.contains(active)) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown, true);

    return () => {
      document.removeEventListener("keydown", handleKeyDown, true);
      document.body.style.overflow = previousOverflow;
      if (previousActive && typeof previousActive.focus === "function") {
        previousActive.focus();
      }
    };
  }, []);

  const reEnrollHref = `/courses/${encodeURIComponent(String(courseId))}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#171714]/45 p-4 backdrop-blur-[3px] sm:p-6"
      role="presentation"
      onMouseDown={(event) => {
        // Keep focus inside the modal if user clicks the backdrop
        if (event.target === event.currentTarget) {
          event.preventDefault();
          primaryRef.current?.focus();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        tabIndex={-1}
        className="w-full max-w-md space-y-4 rounded-[24px] border border-[#E8DDCE] bg-[#FFFCF8] p-6 text-center shadow-[0_24px_60px_rgba(23,23,20,0.22)] outline-none sm:max-w-lg sm:p-10"
      >
        <div
          aria-hidden="true"
          className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#B89970]/40 bg-[#FAF5ED] text-xl text-[#B89970]"
        >
          ✦
        </div>

        <h1
          id={titleId}
          className="font-serif text-2xl font-semibold text-[#292522] sm:text-[28px]"
        >
          Enrollment Expired
        </h1>

        <p
          id={descriptionId}
          className="text-sm leading-relaxed text-[#777067]"
        >
          Your enrollment for this course has ended. Re-enroll to continue
          learning.
        </p>

        <div className="flex flex-col items-stretch justify-center gap-3 pt-2 sm:flex-row sm:items-center">
          <Link
            ref={primaryRef}
            href={reEnrollHref}
            className="inline-flex items-center justify-center rounded-full bg-[#292522] px-6 py-2.5 text-sm font-semibold text-[#F5F0E8] transition hover:bg-[#B89970] hover:text-[#292522] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B89970]"
          >
            Re-enroll
          </Link>

          <Link
            ref={secondaryRef}
            href="/student"
            className="inline-flex items-center justify-center rounded-full border border-[#E8DDCE] bg-white px-5 py-2.5 text-sm font-medium text-[#292522] transition hover:border-[#B89970] hover:bg-[#FAF5ED] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B89970]"
          >
            My Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
