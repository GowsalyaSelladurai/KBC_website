"use client";

import { useEffect, useState } from "react";

type CourseDetailExperienceProps = {
  courseId: number;
  courseTitle: string;
  durationLabel: string;
  priceLabel: string;
  freePreviewCount?: number;
  isEnrolled: boolean;
};

const journeySteps = [
  {
    number: "01",
    title: "Discover",
    subtitle: "Explore your course",
    description:
      "Discover the course topics, learning outcomes and curriculum before beginning your learning journey.",
    icon: "✦",
  },
  {
    number: "02",
    title: "Preview",
    subtitle: "Explore free lessons",
    description:
      "Watch the lessons marked as free previews, where available, to get a feel for the learning experience.",
    icon: "▶",
  },
  {
    number: "03",
    title: "Learn",
    subtitle: "Build your skills",
    description:
      "After enrollment, access your course learning area and work through the available lessons.",
    icon: "✧",
  },
  {
    number: "04",
    title: "Complete",
    subtitle: "Finish your learning",
    description:
      "Work through the course curriculum and complete the learning activities provided in your course.",
    icon: "◇",
  },
];

const faqs = [
  {
    question: "How long is this course?",
    answer:
      "This course is listed as the duration shown on this page. You can also review the modules and lesson list in the curriculum section.",
  },
  {
    question: "Can I preview lessons before enrolling?",
    answer:
      "Free preview lessons are available when they are marked as preview-ready by the academy. Look for the free preview label in the course curriculum.",
  },
  {
    question: "How do I access the course after enrollment?",
    answer:
      "Once your enrollment is active, use the Continue Learning option on this page to open your course learning area.",
  },
  {
    question: "Do I receive a certificate?",
    answer:
      "Certificate eligibility and issuing terms depend on the academy's course completion policy. Please confirm the applicable terms with Kavyas Beauty Centre.",
  },
  {
    question: "Where can I see the topics covered?",
    answer:
      "Scroll to the Course Curriculum section. It lists the modules and lessons included in this course.",
  },
];

export default function CourseDetailExperience({
  courseId,
  courseTitle,
  durationLabel,
  priceLabel,
  freePreviewCount,
  isEnrolled,
}: CourseDetailExperienceProps) {
  const [showFloatingBar, setShowFloatingBar] = useState(false);
  useEffect(() => {
    const enrollmentCard = document.getElementById("course-enrollment");

    if (!enrollmentCard) {
      setShowFloatingBar(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        setShowFloatingBar(!entry.isIntersecting);
      },
      {
        threshold: 0.15,
      },
    );

    observer.observe(enrollmentCard);

    return () => observer.disconnect();
  }, []);

  const learningHref = isEnrolled ? `/learn/${courseId}` : "#course-enrollment";

  const actionLabel = isEnrolled ? "Continue Learning" : "Enroll Now";

  return (
    <>
     
      {/* CERTIFICATE SHOWCASE */}
      <section className="kbc-certificate-section mt-8 grid items-center gap-6 overflow-hidden rounded-[26px] border border-[#E3D3BE] bg-[#FFFCF8] p-5 shadow-[0_12px_35px_rgba(75,55,30,.06)] sm:p-8 lg:grid-cols-[1fr_1.05fr]">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-[.22em] text-[#B89970]">
            A milestone worth celebrating
          </span>

          <h2 className="mt-3 max-w-lg font-serif text-3xl font-semibold leading-tight text-[#292522] sm:text-4xl">
            Every skill you master is an achievement.
          </h2>

          <p className="mt-4 max-w-lg text-sm leading-7 text-[#777067]">
            Celebrate your learning journey with a beautiful certificate
            showcase. Certificate eligibility and issuing terms are subject to
            the academy&apos;s course completion policy.
          </p>

          <div className="mt-5 flex items-center gap-3 rounded-xl border border-[#E8DDCE] bg-[#F5F0E8] p-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#B89970]/15 text-xl text-[#A17D4E]">
              ✦
            </span>
            <div>
              <p className="text-xs font-bold text-[#51483D]">
                Your learning achievement
              </p>
              <p className="mt-1 text-[11px] text-[#777067]">
                Illustrative certificate design
              </p>
            </div>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[560px] [perspective:1100px]">
          <div className="pointer-events-none absolute inset-4 rounded-full bg-[#D8B17D]/25 blur-3xl" />

          <div className="kbc-certificate relative rotate-[-1deg] rounded-lg border-[5px] border-[#B89970] bg-[#F8F1E5] p-2 shadow-[0_20px_45px_rgba(75,55,30,.18)] transition duration-500 hover:rotate-0 hover:scale-[1.025] sm:p-3">
            <div className="relative border border-[#B89970]/65 px-4 py-7 text-center sm:px-8 sm:py-9">
              <div className="pointer-events-none absolute inset-2 border border-[#B89970]/30" />

              <div className="relative">
                <p className="text-[8px] font-bold uppercase tracking-[.35em] text-[#967144] sm:text-[10px]">
                  Kavyas Beauty Centre
                </p>

                <div className="mx-auto my-4 h-px w-20 bg-[#B89970]" />

                <div className="text-3xl text-[#B89970]">✦</div>

                <h3 className="mt-3 font-serif text-2xl font-semibold text-[#3A3027] sm:text-3xl">
                  Certificate
                </h3>

                <p className="mt-1 text-[9px] uppercase tracking-[.3em] text-[#967144] sm:text-[10px]">
                  Of Completion
                </p>

                <p className="mx-auto mt-5 max-w-xs text-[10px] leading-5 text-[#776B5C] sm:text-xs">
                  This illustrative design represents a possible course
                  achievement certificate.
                </p>

                <div className="mx-auto mt-5 max-w-xs border-b border-[#B89970]/70 pb-2 font-serif text-base italic text-[#967144] sm:text-lg">
                  Student Name
                </div>

                <p className="mt-2 text-[8px] uppercase tracking-[.18em] text-[#967144]">
                  Student name placeholder
                </p>

                <div className="mt-6 flex items-end justify-between gap-4 text-left">
                  <div>
                    <div className="w-20 border-b border-[#B89970]" />
                    <p className="mt-2 text-[8px] uppercase tracking-wider text-[#967144]">
                      Academy
                    </p>
                  </div>

                  <div className="grid h-12 w-12 place-items-center rounded-full border-2 border-[#B89970] text-xl text-[#B89970]">
                    ✧
                  </div>

                  <div className="text-right">
                    <div className="w-20 border-b border-[#B89970]" />
                    <p className="mt-2 text-[8px] uppercase tracking-wider text-[#967144]">
                      Date
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <span className="absolute -right-1 -top-3 rounded-full border border-[#B89970]/40 bg-white px-3 py-2 text-[9px] font-bold uppercase tracking-wider text-[#967144] shadow-md sm:right-2">
            ✦ Achievement
          </span>
        </div>
      </section>

      

      {/* FLOATING ENROLLMENT BAR */}
      <div
        className={`fixed inset-x-0 bottom-0 z-[80] px-3 pb-3 transition-all duration-500 sm:px-5 sm:pb-5 ${
          showFloatingBar
            ? "translate-y-0 opacity-100"
            : "pointer-events-none translate-y-24 opacity-0"
        }`}
        aria-hidden={!showFloatingBar}
      >
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 rounded-2xl border border-[#D8B17D]/50 bg-[#292522]/95 p-3 shadow-[0_12px_45px_rgba(0,0,0,.3)] backdrop-blur-xl sm:px-5 sm:py-4">
          <div className="min-w-0">
            <p className="truncate text-[10px] font-semibold text-[#E8DDCE] sm:text-xs">
              {courseTitle}
            </p>
            <div className="mt-1 flex items-center gap-2">
              <span className="font-serif text-lg font-bold text-[#D8B17D] sm:text-xl">
                {priceLabel}
              </span>
              <span className="hidden text-[10px] text-[#D2C6B7] sm:inline">
                · {durationLabel}
              </span>
            </div>
          </div>

          <a
            href={learningHref}
            tabIndex={showFloatingBar ? 0 : -1}
            className="kbc-floating-cta kbc-shine flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#B89970] px-4 py-3 text-[10px] font-bold text-[#292522] transition duration-300 hover:-translate-y-0.5 hover:bg-[#E3C79D] sm:px-6 sm:text-xs"
          >
            {actionLabel}
            <span className="text-sm">→</span>
          </a>
        </div>
      </div>
    </>
  );
}
