import Link from "next/link";
import { notFound } from "next/navigation";
import EnrollButton from "@/portals/visitor/components/EnrollButton";
import PublicCurriculumPreview, {
  type PublicPreviewModule,
} from "@/portals/visitor/components/PublicCurriculumPreview";
import CourseDetailExperience from "@/portals/visitor/components/CourseDetailExperience";
import { getUser } from "@/shared/services/auth";
import { prisma } from "@/shared/services/prisma";

export const dynamic = "force-dynamic";

export default async function CourseDetail({
  params,
}: {
  params: { id: string };
}) {
  const courseId = /^\d+$/.test(params.id)
    ? Number(params.id)
    : Number.NaN;

  if (!Number.isSafeInteger(courseId) || courseId <= 0) {
    notFound();
  }

  const course = await prisma.course.findFirst({
    where: {
      id: courseId,
      status: "PUBLISHED",
    },
    select: {
      id: true,
      courseCode: true,
      title: true,
      description: true,
      imageUrl: true,
      durationDays: true,
      price: true,
      active: true,
      learningPoints: {
        orderBy: { sortOrder: "asc" },
        select: { id: true, content: true },
      },
      modules: {
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          title: true,
          lessons: {
            orderBy: { sortOrder: "asc" },
            select: {
              id: true,
              title: true,
              description: true,
              durationSeconds: true,
              isPreview: true,
              videoStatus: true,
              bunnyVideoId: true,
            },
          },
        },
      },
    },
  });

  if (!course) notFound();

  const user = await getUser();
  const isCourseClosed = !course.active;

  const enrollment =
    user &&
    user.role === "student" &&
    Number.isInteger(Number(user.id)) &&
    Number(user.id) > 0
      ? await prisma.enrollment.findUnique({
          where: {
            userId_courseId: {
              userId: Number(user.id),
              courseId: course.id,
            },
          },
          select: {
            id: true,
            paymentStatus: true,
            expiresAt: true,
          },
        })
      : null;

  const now = new Date();
  const isPaidEnrollment = enrollment?.paymentStatus === "PAID";
  const isActiveEnrollment = Boolean(
    !isCourseClosed && isPaidEnrollment && enrollment && enrollment.expiresAt > now
  );
  const isExpiredEnrollment = Boolean(
    isPaidEnrollment && enrollment && enrollment.expiresAt <= now
  );

  const [otherPublishedCourses, activeStudentEnrollments] = await Promise.all([
    prisma.course.findMany({
      where: {
        status: "PUBLISHED",
        active: true,
        id: { not: course.id },
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        courseCode: true,
        durationDays: true,
        price: true,
      },
    }),
    user &&
    user.role === "student" &&
    Number.isInteger(Number(user.id)) &&
    Number(user.id) > 0
      ? prisma.enrollment.findMany({
          where: {
            userId: Number(user.id),
            paymentStatus: "PAID",
            expiresAt: { gt: now },
          },
          select: { courseId: true },
        })
      : Promise.resolve([]),
  ]);

  const activeEnrolledCourseIds = new Set(
    activeStudentEnrollments.map((e) => e.courseId)
  );
  const otherEligibleCourses = otherPublishedCourses
    .filter((c) => !activeEnrolledCourseIds.has(c.id))
    .map((c) => ({
      id: c.id,
      name: c.title,
      courseCode: c.courseCode ?? null,
      days: c.durationDays,
      price: Number(c.price),
    }));

  const moduleCount = course.modules.length;

  const lessonCount = course.modules.reduce(
    (sum, module) => sum + module.lessons.length,
    0
  );

  const previewModules: PublicPreviewModule[] =
    course.modules.map((module) => ({
      id: String(module.id),
      title: module.title,
      lessons: module.lessons.map((lesson) => ({
        id: String(lesson.id),
        title: lesson.title,
        description: lesson.description,
        durationSeconds: lesson.durationSeconds,
        canPreview: Boolean(
          lesson.isPreview &&
            lesson.videoStatus === "READY" &&
            lesson.bunnyVideoId
        ),
      })),
    }));

  const freePreviewCount = previewModules.reduce(
    (sum, module) =>
      sum +
      module.lessons.filter((lesson) => lesson.canPreview).length,
    0
  );

  const durationLabel =
    course.durationDays === 1
      ? "1 Day"
      : `${course.durationDays} Days`;

  const moduleLabel = moduleCount === 1 ? "Module" : "Modules";
  const lessonLabel = lessonCount === 1 ? "Lesson" : "Lessons";

  const hasDescription = Boolean(course.description?.trim());
  const hasLearningPoints = course.learningPoints.length > 0;

  const shortDescription = hasDescription
    ? course.description!.trim().length > 180
      ? `${course.description!.trim().slice(0, 180).trim()}...`
      : course.description!.trim()
    : null;

  const priceLabel = `₹${Number(course.price).toLocaleString("en-IN")}`;

  return (
    <main className="kbc-course-page min-h-screen overflow-hidden bg-[#F5F0E8] text-[#292522]">
      <style>{`
        @keyframes kbcReveal {
          from {
            opacity: 0;
            transform: translateY(24px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes kbcLightSweep {
          0% { transform: translateX(-160%) skewX(-20deg); }
          100% { transform: translateX(260%) skewX(-20deg); }
        }

        @keyframes kbcSlowFloat {
          0%, 100% { transform: translateY(0) rotate(0deg); }
          50% { transform: translateY(-10px) rotate(2deg); }
        }

        @keyframes kbcSlowRotate {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }

        @keyframes kbcGlowPulse {
          0%, 100% {
            box-shadow: 0 8px 24px rgba(184,153,112,.08);
          }
          50% {
            box-shadow: 0 12px 34px rgba(184,153,112,.24);
          }
        }

        @keyframes kbcLineFlow {
          0% { background-position: 0% 50%; }
          100% { background-position: 200% 50%; }
        }

        .kbc-reveal {
          animation: kbcReveal .8s cubic-bezier(.2,.7,.2,1) both;
        }

        .kbc-reveal-1 { animation-delay: .12s; }
        .kbc-reveal-2 { animation-delay: .24s; }
        .kbc-reveal-3 { animation-delay: .36s; }

        .kbc-3d-stage {
          perspective: 1200px;
          transform-style: preserve-3d;
        }

        .kbc-3d-card {
          transform: rotateY(-5deg) rotateX(2deg);
          transform-style: preserve-3d;
          transition: transform .8s cubic-bezier(.2,.7,.2,1),
                      box-shadow .8s ease;
        }

        .kbc-3d-stage:hover .kbc-3d-card {
          transform: rotateY(0deg) rotateX(0deg) translateY(-4px);
          box-shadow: 0 28px 65px rgba(75,55,30,.2);
        }

        .kbc-3d-float {
          animation: kbcSlowFloat 5s ease-in-out infinite;
        }

        .kbc-3d-orbit {
          animation: kbcSlowRotate 30s linear infinite;
        }

        .kbc-gold-sweep {
          position: relative;
          overflow: hidden;
          isolation: isolate;
        }

        .kbc-gold-sweep::after {
          content: "";
          position: absolute;
          top: -40%;
          bottom: -40%;
          left: 0;
          width: 30%;
          pointer-events: none;
          background: linear-gradient(
            90deg,
            transparent,
            rgba(255,255,255,.38),
            transparent
          );
          transform: translateX(-160%) skewX(-20deg);
        }

        .kbc-gold-sweep:hover::after {
          animation: kbcLightSweep .9s ease;
        }

        .kbc-course-card {
          transition:
            transform .35s ease,
            box-shadow .35s ease,
            border-color .35s ease;
        }

        .kbc-course-card:hover {
          transform: translateY(-4px);
          border-color: rgba(184,153,112,.8);
          box-shadow: 0 18px 42px rgba(91,67,38,.13);
        }

        .kbc-gold-line {
          background: linear-gradient(
            90deg,
            transparent,
            #B89970,
            #E9D4B2,
            #B89970,
            transparent
          );
          background-size: 200% 100%;
          animation: kbcLineFlow 6s linear infinite;
        }

        .kbc-price-glow {
          animation: kbcGlowPulse 4s ease-in-out infinite;
        }

        .kbc-journey-detail {
          animation: kbcReveal .4s ease both;
        }

        @media (prefers-reduced-motion: reduce) {
          .kbc-course-page *,
          .kbc-course-page *::before,
          .kbc-course-page *::after {
            animation-duration: .01ms !important;
            animation-iteration-count: 1 !important;
            scroll-behavior: auto !important;
            transition-duration: .01ms !important;
          }
        }
      `}</style>

      <div className="mx-auto max-w-[1440px] px-4 pb-12 pt-5 sm:px-6 lg:px-10">
        {/* BREADCRUMB */}
        <nav
          aria-label="Breadcrumb"
          className="kbc-reveal mb-5 flex flex-wrap items-center gap-2 text-xs text-[#777067] sm:text-sm"
        >
          <Link
            href="/courses"
            className="group inline-flex items-center gap-2 transition hover:text-[#A17D4E]"
          >
            <span className="grid h-9 w-9 place-items-center rounded-full border border-[#B89970]/50 bg-white/70 text-lg transition group-hover:bg-[#B89970] group-hover:text-white">
              ←
            </span>
            Back to courses
          </Link>

          <span className="text-[#B89970]">/</span>
          <span className="max-w-[220px] truncate font-medium text-[#292522]">
            {course.title}
          </span>
        </nav>

        {/* CINEMATIC COURSE HERO */}
        <section className="grid items-center gap-7 lg:grid-cols-[1.05fr_1.2fr_.88fr] lg:gap-8">
          {/* 3D COURSE IMAGE */}
          <div className="kbc-reveal kbc-3d-stage relative mx-auto w-full max-w-[620px] lg:max-w-none">
            <div className="pointer-events-none absolute -inset-3 rounded-[30px] bg-gradient-to-br from-[#B89970]/35 via-transparent to-[#E9D4B2]/35 blur-xl" />

            <div className="pointer-events-none absolute -right-5 -top-5 h-32 w-32 rounded-full border border-[#B89970]/35" />
            <div className="kbc-3d-orbit pointer-events-none absolute -bottom-8 -left-8 h-36 w-36 rounded-full border border-dashed border-[#B89970]/30" />

            <div className="kbc-3d-card relative aspect-[3/2] overflow-hidden rounded-[24px] bg-[#E8DDCE] shadow-[0_18px_45px_rgba(75,55,30,.14)]">
              {course.imageUrl ? (
                <img
                  src={course.imageUrl}
                  alt={course.title}
                  className="h-full w-full object-cover transition-transform duration-1000 hover:scale-110"
                />
              ) : (
                <div className="grid h-full w-full place-items-center text-6xl text-[#B89970]">
                  ✦
                </div>
              )}

              <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/5 to-black/20" />

              <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full border border-white/40 bg-black/30 px-3 py-2 text-[9px] font-bold uppercase tracking-[.18em] text-white backdrop-blur-md">
                <span className="h-1.5 w-1.5 rounded-full bg-[#E9D4B2]" />
                Kavyas Beauty Centre
              </div>

              <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-3">
                <div>
                  <p className="text-[9px] font-semibold uppercase tracking-[.25em] text-white/75">
                    Professional Beauty Education
                  </p>
                  <p className="mt-2 font-serif text-2xl font-semibold text-white sm:text-3xl">
                    Learn. Practice. Master.
                  </p>
                </div>

                <span className="kbc-3d-float grid h-12 w-12 shrink-0 place-items-center rounded-full border border-white/50 bg-white/15 text-2xl text-white backdrop-blur-md">
                  ✦
                </span>
              </div>
            </div>

            <div className="kbc-3d-float absolute -bottom-4 right-4 rounded-xl border border-[#DCCBB7] bg-[#FFFCF8] px-4 py-3 shadow-xl sm:-right-4">
              <p className="text-[8px] font-bold uppercase tracking-[.17em] text-[#967144]">
                Course duration
              </p>
              <p className="mt-1 font-serif text-lg font-bold text-[#292522]">
                {durationLabel}
              </p>
            </div>
          </div>

          {/* COURSE INFORMATION */}
          <div className="kbc-reveal kbc-reveal-1 flex min-w-0 flex-col justify-center">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <span className="w-fit rounded-full border border-[#B89970]/35 bg-[#E9C9A6]/40 px-4 py-2 text-[9px] font-bold uppercase tracking-[.18em] text-[#795936]">
                ✦ Professional Beauty Education
              </span>
              {isActiveEnrollment ? (
                <span className="w-fit rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-[9px] font-bold uppercase tracking-[.18em] text-emerald-700">
                  ✓ Already Enrolled
                </span>
              ) : isCourseClosed ? (
                <span className="w-fit rounded-full border border-[#D8CBB8] bg-[#F5EFE6] px-4 py-2 text-[9px] font-bold uppercase tracking-[.18em] text-[#795936]">
                  Enrollment Closed
                </span>
              ) : isExpiredEnrollment ? (
                <span className="w-fit rounded-full border border-amber-200 bg-amber-50 px-4 py-2 text-[9px] font-bold uppercase tracking-[.18em] text-amber-800">
                  Access Expired
                </span>
              ) : null}
            </div>

            <h1 className="font-serif text-4xl font-semibold leading-[1.08] tracking-tight text-[#292522] sm:text-5xl xl:text-[60px]">
              {course.title}
            </h1>

            <div className="kbc-gold-line mt-5 h-[2px] w-28 rounded-full" />

            {shortDescription && (
              <p className="mt-5 max-w-xl text-sm leading-7 text-[#777067] sm:text-[15px]">
                {shortDescription}
              </p>
            )}

            <div className="mt-6 grid grid-cols-3 divide-x divide-[#DCCBB7] rounded-2xl border border-[#E8DDCE] bg-white/65 py-4">
              <div className="px-2 text-center sm:px-3">
                <span className="text-2xl text-[#A78A65]">◷</span>
                <p className="mt-1 text-[10px] text-[#777067] sm:text-xs">
                  Duration
                </p>
                <p className="mt-1 text-xs font-bold sm:text-sm">
                  {durationLabel}
                </p>
              </div>

              <div className="px-2 text-center sm:px-3">
                <span className="text-2xl text-[#A78A65]">▦</span>
                <p className="mt-1 text-[10px] text-[#777067] sm:text-xs">
                  Modules
                </p>
                <p className="mt-1 text-xs font-bold sm:text-sm">
                  {moduleCount}
                </p>
              </div>

              <div className="px-2 text-center sm:px-3">
                <span className="text-2xl text-[#A78A65]">▤</span>
                <p className="mt-1 text-[10px] text-[#777067] sm:text-xs">
                  Lessons
                </p>
                <p className="mt-1 text-xs font-bold sm:text-sm">
                  {lessonCount}
                </p>
              </div>
            </div>

            {freePreviewCount > 0 && (
              <a
                href="#course-curriculum"
                className="mt-5 flex w-fit items-center gap-3 rounded-full border border-[#B89970]/40 bg-[#B89970]/10 px-4 py-2.5 text-xs font-semibold text-[#967144] transition hover:-translate-y-0.5 hover:bg-[#B89970]/20"
              >
                <span className="grid h-6 w-6 place-items-center rounded-full bg-[#B89970] text-white">
                  ▶
                </span>
                Explore {freePreviewCount} Free Preview Lessons
                <span>↓</span>
              </a>
            )}
          </div>

          {/* ENROLLMENT CARD */}
          <aside
            id="course-enrollment"
            className="kbc-reveal kbc-reveal-2 kbc-course-card relative overflow-hidden rounded-[24px] border border-[#DCCBB7] bg-[#FFFCF8] p-5 shadow-[0_14px_38px_rgba(75,55,30,.09)] sm:p-6"
          >
            <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-[#E9D4B2]/35 blur-2xl" />
            <div className="pointer-events-none absolute -left-16 bottom-0 h-32 w-32 rounded-full bg-[#B89970]/10 blur-2xl" />

            <div className="relative">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10px] font-bold uppercase tracking-[.17em] text-[#51483D]">
                  Course Investment
                </p>
                <span className="rounded-full border border-[#B89970]/40 bg-[#B89970]/10 px-3 py-1.5 text-[9px] font-bold uppercase tracking-wider text-[#967144]">
                  Premium
                </span>
              </div>

              <div className="kbc-price-glow mt-4 rounded-2xl border border-[#E8DDCE] bg-white/80 p-4">
                <h2 className="font-serif text-4xl font-bold text-[#B89970] sm:text-5xl">
                  {priceLabel}
                </h2>
                <p className="mt-2 text-[11px] text-[#777067]">
                  One-time payment · Course access
                </p>
              </div>

              <div className="my-5 h-px bg-[#E8DDCE]" />

              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-xs text-[#777067]">
                    <span className="text-lg text-[#B89970]">◷</span>
                    Course Duration
                  </span>
                  <span className="text-xs font-bold">{durationLabel}</span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-xs text-[#777067]">
                    <span className="text-lg text-[#B89970]">▦</span>
                    Modules
                  </span>
                  <span className="text-xs font-bold">{moduleCount}</span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-xs text-[#777067]">
                    <span className="text-lg text-[#B89970]">▤</span>
                    Lessons
                  </span>
                  <span className="text-xs font-bold">{lessonCount}</span>
                </div>

                {freePreviewCount > 0 && (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs text-[#777067]">
                      Free Previews
                    </span>
                    <span className="text-xs font-bold text-[#B89970]">
                      {freePreviewCount}
                    </span>
                  </div>
                )}
              </div>

              <div className="my-5 h-px bg-[#E8DDCE]" />

              {isActiveEnrollment ? (
                <div className="space-y-3">
                  <p className="text-xs font-medium text-emerald-700">
                    ✓ You have active access to this course.
                  </p>

                  <Link
                    href={`/learn/${course.id}`}
                    className="kbc-gold-sweep flex w-full items-center justify-center rounded-full bg-[#292522] px-5 py-3.5 text-sm font-semibold text-[#F5F0E8] transition hover:bg-[#B89970] hover:text-[#292522]"
                  >
                    Continue Learning →
                  </Link>
                </div>
              ) : isCourseClosed ? (
                <div className="space-y-3">
                  <p className="text-xs font-medium text-[#795936]">
                    Enrollment is currently closed for this course.
                  </p>
                  <button
                    type="button"
                    disabled
                    className="flex w-full cursor-not-allowed items-center justify-center rounded-full border border-[#D8CBB8] bg-[#F5EFE6] px-5 py-3.5 text-sm font-semibold text-[#777067]"
                  >
                    Enrollment Closed
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {isExpiredEnrollment && (
                    <p className="text-xs font-medium text-amber-800">
                      Your previous access to this course has expired. Renew enrollment to continue learning.
                    </p>
                  )}
                  <div className="kbc-gold-sweep rounded-full transition duration-300 hover:shadow-[0_8px_28px_rgba(184,153,112,.3)]">
                    <EnrollButton
                      course={{
                        id: course.id,
                        courseCode: course.courseCode ?? null,
                        name: course.title,
                        days: course.durationDays,
                        price: Number(course.price),
                      }}
                      otherEligibleCourses={otherEligibleCourses}
                      student={
                        user && user.role === "student"
                          ? {
                              id: Number(user.id),
                              name: user.name,
                              email: user.email,
                              phone: user.phone ?? null,
                            }
                          : null
                      }
                    />
                  </div>
                </div>
              )}

              <p className="mt-4 text-center text-[11px] text-[#968875]">
                Begin your beauty learning journey.
              </p>
            </div>
          </aside>
        </section>

        {/* ABOUT + LEARNING OUTCOMES */}
        {(hasDescription || hasLearningPoints) && (
          <section
            className={`kbc-reveal mt-10 grid overflow-hidden rounded-[24px] border border-[#E8DDCE] bg-[#FFFCF8] shadow-[0_12px_35px_rgba(75,55,30,.05)] ${
              hasDescription && hasLearningPoints
                ? "md:grid-cols-2"
                : "grid-cols-1"
            }`}
          >
            {hasDescription && (
              <div className="kbc-course-card relative p-6 sm:p-8">
                <span className="text-[10px] font-bold uppercase tracking-[.2em] text-[#B89970]">
                  Discover the course
                </span>

                <h2 className="mt-3 font-serif text-3xl font-semibold text-[#292522]">
                  About This Course
                </h2>

                <div className="mt-3 h-[2px] w-12 rounded-full bg-[#B89970]" />

                <p className="mt-5 whitespace-pre-line text-sm leading-7 text-[#777067]">
                  {course.description}
                </p>
              </div>
            )}

            {hasLearningPoints && (
              <div
                className={`kbc-course-card relative p-6 sm:p-8 ${
                  hasDescription
                    ? "border-t border-[#E8DDCE] md:border-l md:border-t-0"
                    : ""
                }`}
              >
                <span className="text-[10px] font-bold uppercase tracking-[.2em] text-[#B89970]">
                  Your learning journey
                </span>

                <h2 className="mt-3 font-serif text-3xl font-semibold text-[#292522]">
                  What You’ll Learn
                </h2>

                <div className="mt-3 h-[2px] w-12 rounded-full bg-[#B89970]" />

                <ul className="mt-5 space-y-3">
                  {course.learningPoints.map((point) => (
                    <li
                      key={point.id}
                      className="group flex items-start gap-3 text-sm leading-6 text-[#51483D]"
                    >
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#D8B17D] text-[10px] font-bold text-white transition group-hover:scale-110 group-hover:bg-[#292522]">
                        ✓
                      </span>
                      <span>{point.content}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {/* INTERACTIVE EXPERIENCE:
            Learning Journey, Certificate and FAQ */}
        <CourseDetailExperience
          courseId={course.id}
          courseTitle={course.title}
          durationLabel={durationLabel}
          priceLabel={priceLabel}
          freePreviewCount={freePreviewCount}
          isEnrolled={isActiveEnrollment}
        />

        {/* CURRICULUM + FINAL CTA */}
        <section
          className={`mt-8 grid items-stretch gap-6 ${
            isActiveEnrollment || isCourseClosed ? "grid-cols-1" : "lg:grid-cols-[1.85fr_.95fr]"
          }`}
        >
          {/* COURSE CURRICULUM */}
          <div
            id="course-curriculum"
            className="kbc-reveal kbc-course-card min-w-0 rounded-[24px] border border-[#E8DDCE] bg-[#FFFCF8] p-5 shadow-[0_12px_35px_rgba(75,55,30,.05)] sm:p-7"
          >
            <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-[.2em] text-[#B89970]">
                  Explore your learning
                </span>

                <h2 className="mt-2 font-serif text-3xl font-semibold text-[#292522]">
                  Course Curriculum
                </h2>

                <p className="mt-2 text-sm text-[#777067]">
                  Explore the lessons included in this course.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <span className="rounded-full border border-[#E8DDCE] bg-[#F5F0E8] px-4 py-2 text-[10px] font-semibold text-[#967144]">
                  {moduleCount} {moduleLabel}
                </span>

                <span className="rounded-full border border-[#E8DDCE] bg-[#F5F0E8] px-4 py-2 text-[10px] font-semibold text-[#967144]">
                  {lessonCount} {lessonLabel}
                </span>
              </div>
            </div>

            {freePreviewCount > 0 ? (
              <div className="mb-5 flex items-center gap-3 rounded-xl border border-[#B89970]/30 bg-[#B89970]/10 p-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#B89970] text-sm text-white">
                  ▶
                </span>
                <div>
                  <p className="text-xs font-bold text-[#795936]">
                    Free lesson previews available
                  </p>
                  <p className="mt-1 text-[11px] text-[#967144]">
                    Select a lesson marked as preview to explore it.
                  </p>
                </div>
              </div>
            ) : (
              <div className="mb-5 rounded-xl border border-[#E8DDCE] bg-[#F5F0E8] p-3 text-xs text-[#777067]">
                No free preview lessons are currently available for this course.
              </div>
            )}

            <div className="mb-5 h-px w-full bg-gradient-to-r from-[#B89970]/70 via-[#E8DDCE] to-transparent" />

            {/* Existing preview component and permission logic preserved */}
            <PublicCurriculumPreview
              courseId={String(course.id)}
              modules={previewModules}
            />
          </div>

          {/* FINAL CTA BANNER */}
          {!isActiveEnrollment && !isCourseClosed && (
            <div className="kbc-reveal kbc-reveal-1 kbc-gold-sweep relative isolate min-h-[300px] overflow-hidden rounded-[24px] bg-[#292522] shadow-[0_15px_40px_rgba(41,37,34,.16)]">
              <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full border border-[#B89970]/25" />
              <div className="kbc-3d-orbit pointer-events-none absolute -right-10 -top-16 h-64 w-64 rounded-full border border-dashed border-[#B89970]/20" />
              <div className="pointer-events-none absolute -right-8 -top-10 h-48 w-48 rounded-full border border-[#B89970]/20" />

              <div className="relative z-10 flex min-h-[300px] flex-col justify-center p-7 sm:p-8 lg:w-[75%]">
                <span className="text-[10px] font-bold uppercase tracking-[.22em] text-[#B89970]">
                  ✦ Kavyas Beauty Centre
                </span>

                <h2 className="mt-4 max-w-[260px] font-serif text-3xl font-semibold leading-tight text-[#F5F0E8] sm:text-4xl">
                  Begin Your Beauty Journey
                </h2>

                <p className="mt-4 max-w-[260px] text-sm leading-7 text-[#D2C6B7]">
                  Take the next step towards developing your professional beauty skills.
                </p>

                <Link
                  href="#course-enrollment"
                  className="kbc-gold-sweep mt-6 inline-flex w-fit items-center gap-3 rounded-full border border-[#E3C79D] bg-[#B89970] px-5 py-3 text-xs font-bold text-[#292522] transition duration-300 hover:-translate-y-1 hover:bg-[#E3C79D] hover:shadow-[0_8px_25px_rgba(184,153,112,.35)]"
                >
                  Enroll in This Course
                  <span className="text-base">→</span>
                </Link>
              </div>

              <div className="pointer-events-none absolute inset-0">
                <img
                  src="/images/beauty-girl.png"
                  alt="Beauty illustration"
                  className="absolute inset-y-0 right-0 h-full w-[65%] scale-110 object-cover object-center opacity-80 transition duration-700"
                />

                <div className="absolute inset-0 bg-gradient-to-r from-[#292522] via-[#292522]/85 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#292522]/35 to-transparent" />
              </div>
            </div>
          )}
        </section>

        {/* BOTTOM BRAND SIGNATURE */}
        <div className="mt-8 flex items-center justify-center gap-3 pb-5 text-[9px] font-bold uppercase tracking-[.25em] text-[#A78A65]">
          <span className="h-px w-10 bg-[#B89970]/50" />
          Kavyas Beauty Centre
          <span className="text-sm">✦</span>
          <span className="h-px w-10 bg-[#B89970]/50" />
        </div>
      </div>
    </main>
  );
}