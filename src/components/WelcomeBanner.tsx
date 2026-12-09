
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CalendarDays,
  Clock3,
  Sparkles,
  GraduationCap,
  Play,
} from "lucide-react";

const slides = [
  {
    image: "/kbc-salon-hero.png",
    category: "WELCOME TO KBC",
    title: "The Art of Beauty",
    description:
      "Discover your creativity and begin your journey into the world of professional beauty.",
    duration: "Welcome",
  },
  {
    image: "/makeup.png",
    category: "PROFESSIONAL MAKEUP",
    title: "Create Beautiful Transformations",
    description:
      "Master professional makeup techniques, bridal looks, HD makeup and more.",
    duration: "7 Days",
  },
  {
    image: "/hairstlye.png",
    category: "HAIR STYLING",
    title: "Style Beyond Imagination",
    description:
      "Learn beautiful hairstyles, professional blow-drying, curls and elegant updos.",
    duration: "2 Days",
  },
  {
    image: "/nailart.png",
    category: "NAIL ART",
    title: "Turn Nails Into Art",
    description:
      "Explore creative nail designs, nail shaping, care and beautiful gel art.",
    duration: "1 Day",
  },
  {
    image: "/saree%20pleating.png",
    category: "SAREE PLEATING",
    title: "Master The Perfect Draping",
    description:
      "Learn elegant saree draping, professional pleating and perfect finishing.",
    duration: "1 Day",
  },
];

const transitions = [
  "cinematic-fade",
  "horizontal-slide",
  "vertical-reveal",
  "blur-clear",
  "diagonal-wipe",
  "circular-reveal",
  "split-reveal",
  "three-d-flip",
  "parallax-zoom",
  "curtain-reveal",
  "light-sweep",
  "morph-zoom",
];

const goldHover =
  "transition-all duration-500 ease-out hover:-translate-y-1 hover:border-[#8C692C] hover:bg-gradient-to-br hover:from-[#FFF4CE] hover:via-[#E8D39A] hover:to-[#C9A45C] hover:text-[#17140D] hover:shadow-[0_0_22px_rgba(239,232,168,0.5),0_0_45px_rgba(201,164,92,0.35)] active:border-[#8C692C] active:bg-gradient-to-br active:from-[#FFF4CE] active:via-[#E8D39A] active:to-[#C9A45C] active:text-[#17140D]";

const infoCard =
  `group flex min-w-0 items-center gap-2 rounded-xl border border-[#C9A45C]/55 bg-[#12110E] px-2 py-3 text-[#FAF5ED] shadow-[0_0_12px_rgba(201,164,92,0.08)] sm:gap-3 sm:rounded-2xl sm:px-4 sm:py-4 ${goldHover}`;

const infoIcon =
  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#C9A45C]/70 bg-[#C9A45C]/10 text-[#EFE8A8] transition-all duration-500 group-hover:border-[#8C692C] group-hover:bg-[#17140D]/10 group-hover:text-[#5D4218] group-hover:shadow-[0_0_18px_rgba(100,70,20,0.2)] sm:h-10 sm:w-10";

export default function WelcomeBanner() {
  const [activeSlide, setActiveSlide] = useState(0);
  const [transitionCount, setTransitionCount] = useState(0);
  const [currentDate, setCurrentDate] = useState("");
  const [currentTime, setCurrentTime] = useState("");

  /* DATE AND TIME */
  useEffect(() => {
    const updateDateTime = () => {
      const now = new Date();

      setCurrentDate(
        now.toLocaleDateString("en-IN", {
          weekday: "long",
          day: "2-digit",
          month: "long",
          year: "numeric",
        })
      );

      setCurrentTime(
        now.toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
        })
      );
    };

    updateDateTime();

    const clock = setInterval(updateDateTime, 60000);

    return () => clearInterval(clock);
  }, []);

  /* AUTOMATIC SLIDESHOW */
  useEffect(() => {
    const slideshow = setInterval(() => {
      setActiveSlide((previous) => (previous + 1) % slides.length);

      setTransitionCount(
        (previous) => (previous + 1) % transitions.length
      );
    }, 5000);

    return () => clearInterval(slideshow);
  }, []);

  const currentSlide = slides[activeSlide];
  const currentTransition = transitions[transitionCount];

  const goToSlide = (index: number) => {
    setActiveSlide(index);
    setTransitionCount(
      (previous) => (previous + 1) % transitions.length
    );
  };

  return (
    <section className="relative isolate h-[780px] min-h-[780px] overflow-hidden bg-[#080807] text-[#FAF5ED] sm:h-[740px] sm:min-h-[740px] lg:h-[680px] lg:min-h-[680px]">

      {/* BACKGROUND SLIDESHOW */}
      <div className="absolute inset-0 -z-20 overflow-hidden">
        <img
          key={`${activeSlide}-${transitionCount}`}
          src={currentSlide.image}
          alt={currentSlide.category}
          className={`welcome-slide welcome-${currentTransition}`}
        />

        <div className="absolute inset-0 bg-gradient-to-r from-[#080807]/95 via-[#121414]/80 to-[#121414]/40" />

        <div className="absolute inset-0 bg-gradient-to-t from-[#080807] via-transparent to-[#080807]/35" />
      </div>

      {/* LIGHT SWEEP */}
      {currentTransition === "light-sweep" && (
        <div
          key={`light-${transitionCount}`}
          className="welcome-light-sweep pointer-events-none absolute inset-0 z-[-1]"
        />
      )}

      {/* GOLD AMBIENT GLOW */}
      <div className="pointer-events-none absolute -left-40 top-20 -z-10 h-[300px] w-[300px] rounded-full bg-[#C9A45C]/15 blur-[100px] sm:h-[400px] sm:w-[400px] sm:blur-[120px]" />

      <div className="pointer-events-none absolute -bottom-40 right-0 -z-10 h-[350px] w-[350px] rounded-full bg-[#EFE8A8]/10 blur-[110px] sm:h-[450px] sm:w-[450px] sm:blur-[140px]" />

      {/* MAIN CONTENT */}
      <div className="relative mx-auto flex h-full max-w-[1500px] flex-col justify-center px-4 pb-44 pt-8 sm:px-8 sm:pb-40 sm:pt-10 lg:px-16 lg:pb-36">

        <div className="grid items-center gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:gap-10">

          {/* LEFT CONTENT */}
          <div className="relative z-10 mx-auto w-full max-w-3xl lg:mx-0">

            {/* BRAND */}
            <div className="mb-5 inline-flex max-w-full items-center gap-2 rounded-full border border-[#C9A45C]/60 bg-[#080807]/90 px-3 py-2 shadow-[0_0_20px_rgba(201,164,92,0.15)] backdrop-blur-md sm:mb-6 sm:gap-3 sm:px-5 sm:py-2.5">
              <Sparkles size={15} className="shrink-0 text-[#EFE8A8] sm:h-4 sm:w-4" />

              <span className="truncate text-[9px] font-semibold tracking-[0.2em] text-[#EFE8A8] sm:text-xs sm:tracking-[0.32em]">
                KAVYAS BEAUTY CENTRE
              </span>
            </div>

            {/* ANIMATED CONTENT */}
            <div
              key={`content-${activeSlide}`}
              className="welcome-content-enter"
            >
              <p className="mb-3 text-[10px] font-semibold tracking-[0.25em] text-[#EFE8A8] sm:mb-4 sm:text-sm sm:tracking-[0.35em]">
                {currentSlide.category}
              </p>

              <h1 className="max-w-3xl font-serif text-[clamp(2.1rem,7.6vw,4.5rem)] font-medium leading-[1.08] tracking-tight text-[#FAF5ED]">
                Welcome to the

                <span className="mt-1 block bg-gradient-to-r from-[#EFE8A8] via-[#C9A45C] to-[#F8E7B0] bg-clip-text text-transparent sm:mt-2">
                  Art of Beauty.
                </span>

                <span className="mt-2 block text-[clamp(1.25rem,4.5vw,3rem)] leading-tight text-[#FAF5ED]/90 sm:mt-3">
                  Where Excellence Begins.
                </span>
              </h1>

              <p className="mt-4 max-w-xl text-xs leading-6 text-[#FAF5ED]/75 sm:mt-5 sm:text-base sm:leading-8">
                {currentSlide.description}
              </p>

              <div className="mt-3 flex items-center gap-3 text-[10px] font-semibold tracking-[0.15em] text-[#EFE8A8] sm:mt-4 sm:text-xs sm:tracking-[0.2em]">
                <span className="h-px w-7 bg-[#C9A45C] sm:w-10" />
                <span>{currentSlide.title}</span>
              </div>
            </div>

            {/* ACTION BUTTONS */}
            <div className="mt-5 flex flex-wrap gap-3 sm:mt-7 sm:gap-4">

              <Link
                href="/courses"
                className="group inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#EFE8A8] bg-gradient-to-r from-[#EFE8A8] to-[#C9A45C] px-5 py-3 text-xs font-bold tracking-wide text-[#121414] shadow-[0_0_25px_rgba(201,164,92,0.3)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_0_45px_rgba(201,164,92,0.65)] sm:gap-3 sm:px-7 sm:py-3.5 sm:text-sm"
              >
                Explore Courses

                <ArrowUpRight
                  size={17}
                  className="transition-transform group-hover:translate-x-1 group-hover:-translate-y-1 sm:h-[18px] sm:w-[18px]"
                />
              </Link>

              <Link
                href="/login"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#C9A45C]/80 bg-[#080807]/90 px-5 py-3 text-xs font-semibold tracking-wide text-[#FAF5ED] shadow-[0_0_18px_rgba(201,164,92,0.12)] backdrop-blur-md transition duration-300 hover:-translate-y-1 hover:border-[#EFE8A8] hover:bg-[#1A1812] hover:shadow-[0_0_30px_rgba(201,164,92,0.4)] sm:gap-3 sm:px-7 sm:py-3.5 sm:text-sm"
              >
                <Play size={14} className="text-[#EFE8A8] sm:h-[15px] sm:w-[15px]" />
                Student Login
              </Link>

            </div>
          </div>

          {/* RIGHT COURSE SHOWCASE */}
          <div className="relative mx-auto hidden w-full max-w-[420px] lg:block">

            <div className="absolute -inset-8 rounded-[40px] bg-[#C9A45C]/20 blur-[65px]" />

            <div
              key={`showcase-${activeSlide}`}
              className={`welcome-showcase group relative overflow-hidden rounded-[30px] border border-[#C9A45C]/80 bg-[#080807] p-3 text-[#FAF5ED] shadow-[0_0_25px_rgba(201,164,92,0.25),0_20px_80px_rgba(0,0,0,0.75)] ${goldHover}`}
            >

              <div className="relative h-[340px] overflow-hidden rounded-[23px] border border-[#C9A45C]/40 xl:h-[370px]">

                <img
                  src={currentSlide.image}
                  alt={currentSlide.category}
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                />

                <div className="absolute inset-0 bg-gradient-to-t from-[#080807] via-[#121414]/20 to-transparent" />

                <div className="absolute bottom-0 left-0 right-0 p-5 xl:p-7">

                  <span className="inline-flex rounded-full border border-[#C9A45C]/80 bg-[#080807] px-4 py-2 text-[10px] font-semibold tracking-[0.25em] text-[#EFE8A8] shadow-[0_0_15px_rgba(201,164,92,0.25)]">
                    FEATURED EXPERIENCE
                  </span>

                  <h2 className="mt-4 font-serif text-2xl text-[#FAF5ED] xl:text-3xl">
                    {currentSlide.title}
                  </h2>

                  <div className="mt-4 flex items-center gap-2 text-sm text-[#EFE8A8]">
                    <GraduationCap size={17} />
                    {currentSlide.duration}
                  </div>

                </div>
              </div>

              <div className="flex items-center justify-between rounded-b-[20px] bg-[#080807] px-4 py-3 transition-colors duration-500 group-hover:bg-transparent group-active:bg-transparent">

                <div>
                  <p className="text-[10px] tracking-[0.25em] text-[#C9A45C] transition-colors group-hover:text-[#76551D]">
                    DISCOVER YOUR POTENTIAL
                  </p>

                  <p className="mt-1 text-sm text-[#FAF5ED] transition-colors group-hover:text-[#17140D]">
                    Learn. Create. Shine.
                  </p>
                </div>

                <Link
                  href="/courses"
                  aria-label="Explore courses"
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-[#C9A45C] bg-[#1A1812] text-[#EFE8A8] shadow-[0_0_12px_rgba(201,164,92,0.2)] transition-all duration-300 hover:border-[#17140D] hover:bg-[#17140D] hover:text-[#EFE8A8] hover:shadow-[0_0_25px_rgba(100,70,20,0.4)]"
                >
                  <ArrowUpRight size={21} />
                </Link>

              </div>
            </div>
          </div>
        </div>

        {/* CENTERED SLIDE INDICATORS */}
        <div className="absolute bottom-[118px] left-1/2 z-30 -translate-x-1/2 sm:bottom-[120px] lg:bottom-[116px]">

          <div className="inline-flex items-center justify-center gap-2 rounded-full border border-[#C9A45C]/45 bg-[#080807]/90 px-2.5 py-2.5 shadow-[0_0_20px_rgba(201,164,92,0.2)] backdrop-blur-xl sm:gap-4 sm:px-4 sm:py-3">

            {/* PROGRESS BARS */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              {slides.map((slide, index) => (
                <button
                  key={slide.category}
                  onClick={() => goToSlide(index)}
                  aria-label={`Show ${slide.category}`}
                  aria-current={
                    activeSlide === index ? "true" : undefined
                  }
                  className={`h-[4px] rounded-full transition-all duration-500 ${
                    activeSlide === index
                      ? "w-7 bg-[#EFE8A8] shadow-[0_0_12px_rgba(239,232,168,0.8)] sm:w-12"
                      : "w-2.5 bg-[#FAF5ED]/35 hover:bg-[#EFE8A8]/70 sm:w-5"
                  }`}
                />
              ))}
            </div>

            <div className="h-4 w-px bg-[#C9A45C]/45 sm:h-5" />

            {/* SLIDE NUMBER */}
            <div className="flex shrink-0 items-center gap-1 whitespace-nowrap">
              <span className="text-[10px] font-bold tracking-wider text-[#EFE8A8] tabular-nums sm:text-xs">
                {String(activeSlide + 1).padStart(2, "0")}
              </span>

              <span className="text-[9px] text-[#FAF5ED]/50 sm:text-[10px]">
                /
              </span>

              <span className="text-[9px] tracking-wider text-[#FAF5ED]/65 tabular-nums sm:text-[10px]">
                {String(slides.length).padStart(2, "0")}
              </span>
            </div>

          </div>
        </div>

        {/* BOTTOM INFORMATION CARDS */}
        <div className="absolute bottom-0 left-0 right-0 z-20 grid grid-cols-3 gap-1.5 border-t border-[#C9A45C]/50 bg-[#080807]/95 px-2 py-2 backdrop-blur-xl sm:gap-3 sm:px-6 sm:py-3 lg:px-8">

          {/* TODAY */}
          <div className={infoCard}>
            <div className={infoIcon}>
              <CalendarDays size={16} />
            </div>

            <div className="min-w-0">
              <p className="text-[7px] font-semibold tracking-[0.12em] text-[#C9A45C] group-hover:text-[#76551D] sm:text-[9px] sm:tracking-[0.25em]">
                TODAY
              </p>

              <p className="mt-1 truncate text-[9px] text-[#FAF5ED] group-hover:text-[#17140D] sm:text-sm">
                {currentDate || "Loading date..."}
              </p>
            </div>
          </div>

          {/* CURRENT TIME */}
          <div className={infoCard}>
            <div className={infoIcon}>
              <Clock3 size={16} />
            </div>

            <div className="min-w-0">
              <p className="text-[7px] font-semibold tracking-[0.1em] text-[#C9A45C] group-hover:text-[#76551D] sm:text-[9px] sm:tracking-[0.25em]">
                CURRENT TIME
              </p>

              <p className="mt-1 truncate text-[9px] text-[#FAF5ED] group-hover:text-[#17140D] sm:text-sm">
                {currentTime || "Loading time..."}
              </p>
            </div>
          </div>

          {/* PHILOSOPHY */}
          <div className={infoCard}>
            <div className={infoIcon}>
              <Sparkles size={16} />
            </div>

            <div className="min-w-0">
              <p className="text-[7px] font-semibold tracking-[0.08em] text-[#C9A45C] group-hover:text-[#76551D] sm:text-[9px] sm:tracking-[0.25em]">
                OUR PHILOSOPHY
              </p>

              <p className="mt-1 truncate text-[9px] text-[#FAF5ED] group-hover:text-[#17140D] sm:text-sm">
                Beauty. Creativity. Excellence.
              </p>
            </div>
          </div>

        </div>
      </div>

      {/* 12 TRANSITION ANIMATIONS */}
      <style jsx>{`
        .welcome-slide {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center;
          will-change: transform, opacity, filter, clip-path;
          animation-duration: 1.6s;
          animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
          animation-fill-mode: both;
        }

        .welcome-cinematic-fade {
          animation-name: cinematicFade;
        }

        @keyframes cinematicFade {
          from {
            opacity: 0;
            transform: scale(1.12);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }

        .welcome-horizontal-slide {
          animation-name: horizontalSlide;
        }

        @keyframes horizontalSlide {
          from {
            opacity: 0.5;
            transform: translateX(100%) scale(1.04);
          }
          to {
            opacity: 1;
            transform: translateX(0) scale(1);
          }
        }

        .welcome-vertical-reveal {
          animation-name: verticalReveal;
        }

        @keyframes verticalReveal {
          from {
            clip-path: inset(100% 0 0 0);
            transform: scale(1.08);
          }
          to {
            clip-path: inset(0 0 0 0);
            transform: scale(1);
          }
        }

        .welcome-blur-clear {
          animation-name: blurClear;
        }

        @keyframes blurClear {
          from {
            opacity: 0.3;
            filter: blur(25px);
            transform: scale(1.08);
          }
          to {
            opacity: 1;
            filter: blur(0);
            transform: scale(1);
          }
        }

        .welcome-diagonal-wipe {
          animation-name: diagonalWipe;
        }

        @keyframes diagonalWipe {
          from {
            clip-path: polygon(0 0, 0 0, 0 0, 0 0);
            transform: scale(1.08);
          }
          to {
            clip-path: polygon(0 0, 100% 0, 100% 100%, 0 100%);
            transform: scale(1);
          }
        }

        .welcome-circular-reveal {
          animation-name: circularReveal;
        }

        @keyframes circularReveal {
          from {
            clip-path: circle(0% at 50% 50%);
            transform: scale(1.08);
          }
          to {
            clip-path: circle(100% at 50% 50%);
            transform: scale(1);
          }
        }

        .welcome-split-reveal {
          animation-name: splitReveal;
        }

        @keyframes splitReveal {
          from {
            clip-path: inset(0 50% 0 50%);
            transform: scale(1.08);
          }
          to {
            clip-path: inset(0 0 0 0);
            transform: scale(1);
          }
        }

        .welcome-three-d-flip {
          transform-origin: center;
          animation-name: threeDFlip;
        }

        @keyframes threeDFlip {
          from {
            opacity: 0;
            transform: perspective(1000px) rotateY(-85deg) scale(0.9);
          }
          to {
            opacity: 1;
            transform: perspective(1000px) rotateY(0) scale(1);
          }
        }

        .welcome-parallax-zoom {
          animation-name: parallaxZoom;
        }

        @keyframes parallaxZoom {
          from {
            opacity: 0.5;
            transform: scale(1.35) translateX(4%);
          }
          to {
            opacity: 1;
            transform: scale(1) translateX(0);
          }
        }

        .welcome-curtain-reveal {
          animation-name: curtainReveal;
        }

        @keyframes curtainReveal {
          from {
            clip-path: inset(0 50% 0 50%);
            transform: scale(1.05);
          }
          to {
            clip-path: inset(0 0 0 0);
            transform: scale(1);
          }
        }

        .welcome-light-sweep {
          background: linear-gradient(
            110deg,
            transparent 20%,
            rgba(239, 232, 168, 0.16) 45%,
            rgba(255, 255, 255, 0.24) 50%,
            rgba(239, 232, 168, 0.16) 55%,
            transparent 80%
          );
          transform: translateX(-120%);
          animation: lightSweep 1.8s ease-in-out forwards;
        }

        @keyframes lightSweep {
          to {
            transform: translateX(120%);
          }
        }

        .welcome-morph-zoom {
          animation-name: morphZoom;
        }

        @keyframes morphZoom {
          from {
            opacity: 0;
            clip-path: inset(20% 20% 20% 20% round 50%);
            transform: scale(1.2);
            filter: saturate(0.5);
          }
          to {
            opacity: 1;
            clip-path: inset(0 0 0 0 round 0%);
            transform: scale(1);
            filter: saturate(1);
          }
        }

        .welcome-content-enter {
          animation: contentEnter 0.8s ease both;
        }

        @keyframes contentEnter {
          from {
            opacity: 0;
            transform: translateY(18px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .welcome-showcase {
          animation: showcaseEnter 0.9s ease both;
        }

        @keyframes showcaseEnter {
          from {
            opacity: 0;
            transform: translateY(20px) scale(0.97);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        @media (max-width: 640px) {
          .welcome-slide {
            object-position: 58% center;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .welcome-slide,
          .welcome-light-sweep,
          .welcome-content-enter,
          .welcome-showcase {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
          }
        }
      `}</style>
    </section>
  );
}
