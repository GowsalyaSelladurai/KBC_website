
"use client";

import Link from "next/link";
import {
  Award,
  CalendarDays,
  Camera,
  ChevronRight,
  Heart,
  MapPin,
  MessageCircle,
  Navigation,
  Sparkles,
  UsersRound,
  Video,
} from "lucide-react";

const WHATSAPP_LINK = "https://wa.me/91YOURNUMBER";

const GOOGLE_MAPS_LINK =
  "https://share.google/fhzVQiPZQOKN0bnMe";

const academyLinks = [
  { label: "Home", href: "/" },
  { label: "About Us", href: "/about" },
  { label: "Our Courses", href: "/courses" },
  { label: "Gallery", href: "/gallery" },
  { label: "Contact Us", href: "/contact" },
];

function FooterLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="group flex w-fit items-center gap-1.5 py-1.5 text-[13px] text-[#AAA397] transition-all duration-300 hover:translate-x-1 hover:text-[#E5C47F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A45C]"
    >
      <ChevronRight
        size={13}
        className="text-[#C9A45C] opacity-0 transition-all group-hover:opacity-100"
      />
      {children}
    </Link>
  );
}

function FooterHeading({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="mb-4 flex items-center gap-2 font-serif text-[17px] font-semibold text-[#E8D5AC]">
      <span className="h-px w-5 bg-[#C9A45C]" />
      {children}
    </h3>
  );
}

export default function HomeFooter() {
  return (
    <>
      <footer className="relative overflow-hidden border-t border-[#C9A45C]/20 bg-[#090908] text-[#BDB7AA]">

        {/* GOLDEN BACKGROUND GLOW */}
        <div className="pointer-events-none absolute -left-32 top-20 h-64 w-64 rounded-full bg-[#C9A45C]/[0.04] blur-[90px]" />
        <div className="pointer-events-none absolute -right-32 bottom-20 h-72 w-72 rounded-full bg-[#C9A45C]/[0.04] blur-[100px]" />

        <div className="relative mx-auto max-w-7xl px-5 pb-6 pt-10 sm:px-8 lg:px-10">

          {/* BRAND AND WHATSAPP */}
          <div className="grid gap-8 border-b border-[#C9A45C]/15 pb-8 lg:grid-cols-[1.3fr_0.7fr] lg:items-center">

            <div className="text-center lg:text-left">
              <div className="mb-3 flex items-center justify-center gap-3 lg:justify-start">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#C9A45C]/40 bg-[#C9A45C]/10">
                  <Sparkles size={24} className="text-[#D9B76E]" />
                </div>

                <div>
                  <h2 className="font-serif text-2xl font-semibold text-[#D9B76E]">
                    Kavyas Beauty Centre
                  </h2>

                  <p className="text-[9px] uppercase tracking-[0.35em] text-[#A99B7F]">
                    Saloon Academy
                  </p>
                </div>
              </div>

              <p className="mx-auto max-w-lg text-[13px] leading-7 text-[#AAA397] lg:mx-0">
                Discover the art of beauty with professional makeup,
                hairstyling, nail art and beauty education. Learn new
                skills, express your creativity and build your future
                with confidence.
              </p>

              <p className="mt-3 text-[11px] tracking-[0.2em] text-[#C9A45C]">
                BEAUTY ✦ CREATIVITY ✦ CONFIDENCE
              </p>
            </div>

            <div className="flex flex-col items-center gap-3 lg:items-end">
              <div className="text-center lg:text-right">
                <p className="font-serif text-lg text-[#E8DDCE]">
                  Let&apos;s Talk Beauty!
                </p>

                <p className="mt-1 text-xs text-[#928A7D]">
                  Our academy is happy to help.
                </p>
              </div>

              <a
                href={WHATSAPP_LINK}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Chat with Kavyas Beauty Centre on WhatsApp"
                className="group inline-flex items-center gap-3 rounded-full border border-[#C9A45C]/45 bg-[#C9A45C]/5 px-6 py-3 transition-all duration-300 hover:-translate-y-1 hover:border-[#C9A45C] hover:bg-[#C9A45C]/10 hover:shadow-[0_0_25px_rgba(201,164,92,0.2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A45C]"
              >
                <MessageCircle
                  size={21}
                  className="text-[#25D366] transition-transform group-hover:scale-110"
                />

                <span className="text-sm font-semibold text-[#E8DDCE] group-hover:text-[#E5C47F]">
                  Chat with us on WhatsApp
                </span>
              </a>

              <span className="text-[10px] text-[#777064]">
                <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-[#25D366]" />
                Connect with our academy
              </span>
            </div>
          </div>

          {/* TWO COLUMN NAVIGATION */}
          <div className="grid grid-cols-1 gap-x-5 gap-y-8 border-b border-[#C9A45C]/15 py-8 sm:grid-cols-2 lg:grid-cols-2 lg:gap-8">

            {/* EXPLORE */}
            <div>
              <FooterHeading>Explore</FooterHeading>

              {academyLinks.map((item) => (
                <FooterLink key={item.label} href={item.href}>
                  {item.label}
                </FooterLink>
              ))}
            </div>

            {/* VISIT OUR ACADEMY */}
            <div>
              <FooterHeading>Visit Our Academy</FooterHeading>

              <div className="flex items-start gap-3">
                <MapPin
                  size={18}
                  className="mt-0.5 shrink-0 text-[#C9A45C]"
                />

                <div>
                  <p className="text-xs font-semibold text-[#E8DDCE]">
                    Kavyas Beauty Centre
                  </p>

                  <p className="mt-1 text-xs leading-6 text-[#AAA397]">
                    Find our academy on Google Maps and plan your visit.
                  </p>
                </div>
              </div>

              <a
                href={GOOGLE_MAPS_LINK}
                target="_blank"
                rel="noopener noreferrer"
                className="group mt-4 inline-flex items-center gap-2 rounded-lg border border-[#C9A45C]/40 bg-[#C9A45C]/10 px-4 py-2.5 text-xs font-semibold text-[#DCC18A] transition-all hover:-translate-y-0.5 hover:border-[#C9A45C] hover:bg-[#C9A45C]/20 hover:shadow-[0_0_18px_rgba(201,164,92,0.15)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A45C]"
              >
                <Navigation size={15} />
                Get Directions

                <ChevronRight
                  size={14}
                  className="transition-transform group-hover:translate-x-1"
                />
              </a>
            </div>
          </div>

          {/* FEATURE CARDS */}
          <div className="grid gap-4 py-8 sm:grid-cols-3">

            {/* CERTIFICATE */}
            <Link
              href="/verify-certificate"
              className="group rounded-2xl border border-[#C9A45C]/20 bg-gradient-to-br from-[#C9A45C]/10 to-transparent p-4 transition-all duration-300 hover:-translate-y-1 hover:border-[#C9A45C]/60 hover:shadow-[0_8px_30px_rgba(201,164,92,0.12)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A45C]"
            >
              <Award
                size={23}
                className="mb-3 text-[#D9B76E] transition-transform group-hover:scale-110"
              />

              <h4 className="font-serif text-base text-[#E8DDCE]">
                Certificate Verification
              </h4>

              <p className="mt-1 text-[11px] leading-5 text-[#938B7F]">
                Verify your academy certificate and achievements.
              </p>

              <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-[#D9B76E]">
                Verify Now <ChevronRight size={13} />
              </span>
            </Link>

            {/* MASTERCLASSES */}
            <Link
              href="/masterclasses"
              className="group rounded-2xl border border-[#C9A45C]/20 bg-gradient-to-br from-[#C9A45C]/10 to-transparent p-4 transition-all duration-300 hover:-translate-y-1 hover:border-[#C9A45C]/60 hover:shadow-[0_8px_30px_rgba(201,164,92,0.12)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A45C]"
            >
              <CalendarDays
                size={23}
                className="mb-3 text-[#D9B76E] transition-transform group-hover:scale-110"
              />

              <h4 className="font-serif text-base text-[#E8DDCE]">
                Live Masterclasses
              </h4>

              <p className="mt-1 text-[11px] leading-5 text-[#938B7F]">
                Explore professional beauty workshops and sessions.
              </p>

              <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-[#D9B76E]">
                Explore Classes <ChevronRight size={13} />
              </span>
            </Link>

            {/* BECOME A STUDENT */}
            <Link
              href="/register"
              className="group rounded-2xl border border-[#C9A45C]/20 bg-gradient-to-br from-[#C9A45C]/10 to-transparent p-4 transition-all duration-300 hover:-translate-y-1 hover:border-[#C9A45C]/60 hover:shadow-[0_8px_30px_rgba(201,164,92,0.12)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A45C]"
            >
              <Sparkles
                size={23}
                className="mb-3 text-[#D9B76E] transition-transform group-hover:scale-110"
              />

              <h4 className="font-serif text-base text-[#E8DDCE]">
                Become a Student
              </h4>

              <p className="mt-1 text-[11px] leading-5 text-[#938B7F]">
                Start your professional beauty learning journey.
              </p>

              <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-[#D9B76E]">
                Join Academy <ChevronRight size={13} />
              </span>
            </Link>
          </div>

          {/* SOCIAL LINKS */}
          <div className="mt-8 flex flex-col items-center justify-between gap-5 border-b border-[#C9A45C]/15 pb-6 sm:flex-row">

            <div className="text-center sm:text-left">
              <p className="text-xs font-semibold text-[#E8DDCE]">
                Follow Our Beauty Journey
              </p>

              <p className="mt-1 text-[10px] text-[#827A6E]">
                Inspiration, creativity and beauty every day.
              </p>
            </div>

            <div className="flex items-center gap-3">
              {[
                {
                  label: "Instagram",
                  href: "https://www.instagram.com/",
                  Icon: Camera,
                },
                {
                  label: "Facebook",
                  href: "https://www.facebook.com/",
                  Icon: UsersRound,
                },
                {
                  label: "YouTube",
                  href: "https://www.youtube.com/",
                  Icon: Video,
                },
              ].map(({ label, href, Icon }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C9A45C]/20 bg-[#C9A45C]/5 text-[#C9A45C] transition-all duration-300 hover:-translate-y-1 hover:border-[#C9A45C] hover:bg-[#C9A45C]/15 hover:shadow-[0_0_15px_rgba(201,164,92,0.15)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A45C]"
                >
                  <Icon size={18} />
                </a>
              ))}

              <a
                href={WHATSAPP_LINK}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C9A45C]/20 bg-[#C9A45C]/5 text-[#25D366] transition-all duration-300 hover:-translate-y-1 hover:border-[#25D366]/60 hover:bg-[#25D366]/10"
              >
                <MessageCircle size={18} />
              </a>
            </div>
          </div>

          {/* COPYRIGHT */}
          <div className="flex flex-col items-center justify-between gap-3 pt-5 text-center sm:flex-row">
            <p className="text-[11px] text-[#827A6E]">
              © {new Date().getFullYear()}{" "}
              <span className="font-semibold text-[#C9A45C]">
                Kavyas Beauty Centre.
              </span>{" "}
              All Rights Reserved.
            </p>

            <p className="flex items-center gap-1.5 text-[10px] text-[#827A6E]">
              Crafted with
              <Heart
                size={12}
                className="fill-[#C9A45C] text-[#C9A45C]"
              />
              for Beauty & Creativity
            </p>
          </div>
        </div>
      </footer>

      {/* FLOATING ORIGINAL WHATSAPP ICON */}
      <a
        href={WHATSAPP_LINK}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with Kavyas Beauty Centre on WhatsApp"
        title="Chat with us on WhatsApp"
        className="group fixed bottom-24 right-5 z-[9998] flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] shadow-[0_5px_25px_rgba(37,211,102,0.4)] transition-all duration-300 hover:scale-110 hover:bg-[#20BD5A] hover:shadow-[0_8px_30px_rgba(37,211,102,0.55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:right-8"
      >
        {/* WHATSAPP BRAND LOGO */}
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 16 16"
          className="relative z-10 h-9 w-9 fill-white"
          aria-hidden="true"
        >
          <path d="M13.601 2.326A7.85 7.85 0 0 0 8.04 0C3.72 0 .205 3.514.203 7.834c0 1.38.36 2.728 1.047 3.92L.18 16l4.353-1.142a7.84 7.84 0 0 0 3.505.84h.003c4.32 0 7.834-3.515 7.836-7.835a7.8 7.8 0 0 0-2.276-5.537ZM8.04 14.36h-.003a6.5 6.5 0 0 1-3.31-.906l-.237-.14-2.584.678.69-2.52-.154-.258a6.5 6.5 0 0 1-.997-3.38c.002-3.63 2.956-6.583 6.597-6.583a6.55 6.55 0 0 1 6.586 6.59c-.002 3.63-2.957 6.584-6.588 6.584Zm3.615-4.93c-.198-.1-1.173-.579-1.355-.645-.181-.067-.313-.1-.445.1-.132.198-.512.645-.628.777-.115.132-.231.149-.43.05-.198-.1-.837-.309-1.594-.985-.589-.525-.987-1.174-1.103-1.372-.115-.198-.012-.305.087-.404.09-.09.198-.231.297-.347.1-.115.132-.198.198-.33.066-.132.033-.248-.017-.347-.05-.1-.445-1.074-.61-1.471-.16-.385-.323-.333-.445-.34l-.38-.007a.73.73 0 0 0-.529.248c-.181.198-.693.677-.693 1.652s.71 1.916.809 2.048c.1.132 1.398 2.134 3.386 2.992.473.204.842.326 1.13.417.475.151.907.13 1.249.079.381-.057 1.173-.48 1.338-.942.165-.463.165-.86.115-.942-.05-.083-.182-.132-.38-.231Z" />
        </svg>

        {/* SUBTLE PULSE */}
        <span className="absolute inset-0 animate-ping rounded-full bg-[#25D366] opacity-20" />
      </a>
    </>
  );
}
