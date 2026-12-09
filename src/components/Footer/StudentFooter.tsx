
"use client";

import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  GraduationCap,
  Headphones,
  Home,
  MessageCircle,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

const WHATSAPP_LINK =
  "https://wa.me/91YOURNUMBER?text=Hello%20KBC%20Academy%2C%20I%20need%20student%20support.";

const studentLinks = [
  { label: "Dashboard", href: "/student/dashboard" },
  { label: "My Learning", href: "/student/learning" },
  { label: "My Courses", href: "/student/courses" },
  { label: "My Certificates", href: "/student/certificates" },
];

const supportLinks = [
  { label: "Privacy Policy", href: "/privacy-policy" },
  { label: "Terms & Conditions", href: "/terms" },
];

export default function StudentFooter() {
  return (
    <>
      <footer className="relative z-0 isolate overflow-hidden border-t border-[#C9A45C]/20 bg-[#090908] text-[#BDB7AA]">
        {/* BACKGROUND GLOW */}
        <div className="pointer-events-none absolute -right-20 top-0 h-48 w-48 rounded-full bg-[#C9A45C]/[0.04] blur-[80px]" />

        <div className="relative mx-auto max-w-7xl px-5 py-7 sm:px-8 lg:px-10">
          {/* STUDENT QUICK ACTIONS */}
          <div className="mb-7 flex flex-col gap-4 rounded-2xl border border-[#C9A45C]/20 bg-gradient-to-r from-[#19160F] to-[#11100D] p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="mb-1 flex items-center gap-2">
                <Sparkles size={16} className="text-[#D9B76E]" />
                <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D9B76E]">
                  KBC Learning Studio
                </span>
              </div>

              <h3 className="font-serif text-xl text-[#F1E4C9]">
                Your Beauty Learning Journey
              </h3>

              <p className="mt-1 text-xs text-[#928A7D]">
                Keep learning, improving and creating beautiful things.
              </p>
            </div>

            <Link
              href="/student/learning"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#A98242] via-[#D9B76E] to-[#B18A48] px-5 py-3 text-xs font-bold text-[#17130D] shadow-[0_4px_15px_rgba(201,164,92,0.12)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_6px_22px_rgba(201,164,92,0.25)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F1E4C9]"
            >
              <BookOpen size={16} />
              Continue Learning
              <ArrowRight size={15} />
            </Link>
          </div>

          {/* FOOTER CONTENT */}
          <div className="grid grid-cols-2 gap-7 border-b border-[#C9A45C]/15 pb-7 md:grid-cols-4">
            {/* BRAND */}
            <div className="col-span-2 md:col-span-1">
              <Link href="/" className="inline-flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#C9A45C]/35 bg-[#C9A45C]/10">
                  <GraduationCap size={19} className="text-[#D9B76E]" />
                </div>

                <div>
                  <h3 className="font-serif text-lg font-semibold text-[#D9B76E]">
                    KBC Academy
                  </h3>
                  <p className="text-[8px] uppercase tracking-[0.25em] text-[#A99B7F]">
                    Learning Studio
                  </p>
                </div>
              </Link>

              <p className="mt-3 max-w-xs text-xs leading-6 text-[#928A7D]">
                Learn professional beauty skills and transform your passion
                into creativity and confidence.
              </p>

              <Link
                href="/"
                className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-[#D9B76E] transition-colors hover:text-[#F1E4C9]"
              >
                <Home size={13} />
                Visit Academy Website
              </Link>
            </div>

            {/* LEARNING */}
            <div>
              <h4 className="mb-3 flex items-center gap-2 font-serif text-base text-[#E8D5AC]">
                <BookOpen size={15} className="text-[#C9A45C]" />
                My Learning
              </h4>

              <div className="space-y-1.5">
                {studentLinks.map((item) => (
                  <Link
                    key={item.label}
                    href={item.href}
                    className="block w-fit text-[12px] text-[#AAA397] transition-all duration-300 hover:translate-x-1 hover:text-[#D9B76E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A45C]"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </div>

            {/* RESOURCES */}
            <div>
              <h4 className="mb-3 flex items-center gap-2 font-serif text-base text-[#E8D5AC]">
                <ShieldCheck size={15} className="text-[#C9A45C]" />
                Resources
              </h4>

              <div className="space-y-1.5">
                {supportLinks.map((item) => (
                  <Link
                    key={item.label}
                    href={item.href}
                    className="block w-fit text-[12px] text-[#AAA397] transition-all duration-300 hover:translate-x-1 hover:text-[#D9B76E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A45C]"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </div>

            {/* STUDENT SUPPORT */}
            <div>
              <h4 className="mb-3 flex items-center gap-2 font-serif text-base text-[#E8D5AC]">
                <Headphones size={15} className="text-[#C9A45C]" />
                Student Support
              </h4>

              <p className="mb-3 text-xs leading-5 text-[#928A7D]">
                Need help with your course or lessons? Contact our academy
                team.
              </p>

              <a
                href={WHATSAPP_LINK}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Contact student support through WhatsApp"
                className="inline-flex items-center gap-2 rounded-lg border border-[#C9A45C]/40 bg-[#C9A45C]/10 px-3 py-2.5 text-[11px] font-semibold text-[#E8D5AC] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#C9A45C] hover:bg-[#C9A45C]/20 hover:shadow-[0_0_18px_rgba(201,164,92,0.15)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A45C]"
              >
                <MessageCircle size={15} className="text-[#25D366]" />
                Contact Support
              </a>
            </div>
          </div>

          {/* BOTTOM BAR */}
          <div className="flex flex-col items-center justify-between gap-3 pt-5 text-center sm:flex-row sm:text-left">
            <p className="text-[10px] text-[#827A6E]">
              © {new Date().getFullYear()}{" "}
              <span className="font-semibold text-[#C9A45C]">
                Kavyas Beauty Centre.
              </span>{" "}
              All Rights Reserved.
            </p>

            <p className="flex items-center gap-2 text-[10px] text-[#827A6E]">
              <Award size={13} className="text-[#C9A45C]" />
              Learn. Practice. Master.
            </p>
          </div>
        </div>
      </footer>

      {/* FLOATING WHATSAPP BUTTON */}
      <a
        href={WHATSAPP_LINK}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with KBC Academy on WhatsApp"
        title="Chat with KBC Academy"
        className="group fixed bottom-6 right-5 z-[99999] flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_5px_25px_rgba(37,211,102,0.35)] transition-all duration-300 hover:scale-110 hover:bg-[#20BD5A] hover:shadow-[0_8px_35px_rgba(37,211,102,0.55)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#25D366]/40 sm:bottom-8 sm:right-8 sm:h-16 sm:w-16"
      >
        <span className="absolute inset-0 animate-ping rounded-full bg-[#25D366] opacity-40" />

        <svg
          viewBox="0 0 32 32"
          className="relative z-10 h-8 w-8 fill-current transition-transform duration-300 group-hover:scale-110 sm:h-9 sm:w-9"
          aria-hidden="true"
        >
          <path d="M16.04 3C8.88 3 3.05 8.82 3.05 15.98c0 2.29.6 4.54 1.75 6.52L3 29l6.68-1.75a12.96 12.96 0 0 0 6.36 1.67h.01c7.16 0 12.99-5.82 12.99-12.98A12.9 12.9 0 0 0 16.04 3Zm0 23.72h-.01a10.8 10.8 0 0 1-5.5-1.5l-.4-.24-3.96 1.04 1.06-3.86-.26-.42a10.72 10.72 0 0 1-1.65-5.76c0-5.94 4.84-10.78 10.79-10.78 2.88 0 5.59 1.12 7.63 3.16a10.7 10.7 0 0 1 3.15 7.63c0 5.95-4.84 10.79-10.85 10.73Zm5.92-8.08c-.32-.16-1.9-.94-2.2-1.05-.3-.1-.52-.16-.74.16-.22.33-.85 1.05-1.04 1.27-.19.22-.38.24-.7.08-.33-.16-1.38-.51-2.62-1.62-.97-.86-1.63-1.92-1.82-2.24-.19-.33-.02-.5.14-.66.15-.14.33-.38.49-.57.16-.19.22-.32.33-.54.1-.22.05-.41-.03-.57-.08-.16-.74-1.78-1.02-2.44-.27-.64-.54-.55-.74-.56h-.63c-.22 0-.57.08-.87.41-.3.32-1.14 1.1-1.14 2.68s1.17 3.11 1.33 3.33c.16.22 2.3 3.51 5.57 4.92.78.34 1.39.55 1.87.7.79.25 1.5.22 2.06.13.63-.1 1.9-.78 2.17-1.54.27-.75.27-1.4.19-1.54-.08-.14-.3-.22-.63-.38Z" />
        </svg>

        <span className="absolute right-0.5 top-0.5 z-20 h-3.5 w-3.5 rounded-full border-2 border-white bg-[#16A34A]" />

        <span className="pointer-events-none absolute right-[calc(100%+12px)] whitespace-nowrap rounded-xl border border-[#25D366]/20 bg-[#101A13] px-4 py-2.5 text-xs font-semibold text-white opacity-0 shadow-xl transition-all duration-300 group-hover:opacity-100">
          Chat with KBC Support
          <span className="mt-0.5 block text-[10px] font-normal text-[#A7CBB2]">
            We&apos;re here to help!
          </span>
        </span>
      </a>
    </>
  );
}
