import CourseBrowser from "@/portals/visitor/components/CourseBrowser";
import type { PublicCourse } from "@/portals/visitor/components/CourseCard";
import ScrollToCoursesButton from "@/portals/visitor/components/ScrollToCoursesButton";
import { getUser } from "@/shared/services/auth";
import { prisma } from "@/shared/services/prisma";

export const dynamic = "force-dynamic";

export default async function Courses() {
  const [user, dbCourses] = await Promise.all([
    getUser(),
    prisma.course.findMany({
      where: {
        status: "PUBLISHED",
        active: true,
      },
      orderBy: { createdAt: "desc" },
      include: {
        modules: {
          include: {
            _count: { select: { lessons: true } },
          },
        },
      },
    }),
  ]);

  const studentId =
    user &&
    user.role === "student" &&
    Number.isInteger(Number(user.id)) &&
    Number(user.id) > 0
      ? Number(user.id)
      : null;

  const enrollmentStatusByCourse = new Map<number, "active" | "expired">();
  if (studentId !== null) {
    const enrollments = await prisma.enrollment.findMany({
      where: {
        userId: studentId,
        paymentStatus: "PAID",
      },
      select: {
        courseId: true,
        expiresAt: true,
      },
    });
    const now = new Date();
    for (const enrollment of enrollments) {
      enrollmentStatusByCourse.set(
        enrollment.courseId,
        enrollment.expiresAt > now ? "active" : "expired"
      );
    }
  }

  const courses: PublicCourse[] = dbCourses.map((c) => ({
    id: String(c.id),
    courseCode: c.courseCode ?? "",
    title: c.title,
    description: c.description ?? "",
    imageUrl: c.imageUrl,
    duration: c.durationDays === 1 ? "1 Day" : `${c.durationDays} Days`,
    price: Number(c.price),
    lessonCount: c.modules.reduce((sum, m) => sum + m._count.lessons, 0),
    enrollmentStatus: enrollmentStatusByCourse.get(c.id) ?? "none",
  }));

  return (
    <main className="min-h-screen overflow-hidden bg-[#FAF5ED] text-[#242424]">
      {/* Hero Section */}
      <section className="relative isolate mx-4 mt-4 overflow-hidden rounded-[28px] border border-[#C9A45C]/30 shadow-[0_12px_40px_rgba(100,75,35,0.08)] sm:mx-6 lg:mx-10">
        {/* Full banner image */}
        <img
          src="/images/course-banner.png"
          alt="KBC Salon Academy beauty artistry"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />

        {/* Overlay for text readability */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#FAF3E8]/65 via-[#FAF3E8]/35 to-transparent" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_15%_80%,rgba(215,174,112,0.15),transparent_50%)]" />

        {/* Hero content */}
        <div className="wrap relative py-7 sm:py-9 md:py-10">
          <div className="max-w-[620px]">
            <div className="mb-2 flex items-center gap-2">
              <span className="h-px w-6 bg-[#B88943]" />
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#29231D]">
                KBC Salon Academy
              </p>
            </div>

            <h1 className="text-[40px] font-bold leading-[0.98] tracking-[-0.03em] text-[#211C17] sm:text-5xl lg:text-[58px]">
              Discover Your
              <span className="block font-serif italic font-medium text-[#B17A32]">
                Signature Skill
              </span>
            </h1>

            <p className="mt-3 max-w-[480px] text-sm leading-6 text-[#494139] sm:text-[15px]">
              Learn professional beauty techniques from industry experts and
              turn your passion into a rewarding career.
            </p>

            {/* Steps */}
            <div className="mt-5 flex flex-wrap items-center gap-2">
              {[
                "Choose your course",
                "Learn from experts",
                "Build your future",
              ].map((step, index) => (
                <div key={step} className="flex items-center gap-2">
                  <div className="flex min-h-[58px] items-center gap-2 rounded-xl border border-[#C9A45C]/30 bg-white/85 px-3 py-2 shadow-[0_4px_14px_rgba(80,50,20,0.04)] backdrop-blur-sm">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#E4B35D] to-[#C28A35] text-xs font-bold text-white">
                      0{index + 1}
                    </span>

                    <span className="max-w-[90px] text-[11px] font-medium leading-4 text-[#332A21] sm:text-xs">
                      {step}
                    </span>
                  </div>
                </div>
              ))}

              <div className="w-full pt-1 sm:w-auto sm:pl-1 sm:pt-0">
                <ScrollToCoursesButton targetId="courses-section" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Course Collection */}
      <section id="courses-section" className="wrap scroll-mt-20 py-8 md:py-12">
        {" "}
        <div className="mb-5 flex flex-col justify-between gap-3 md:flex-row md:items-end">
          {" "}
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.25em] text-[#A77B32]">
              The KBC Collection
            </p>

            <h2 className="text-3xl font-bold text-[#242424] md:text-4xl">
              Explore Our <span className="text-[#B18A45]">Courses</span>
            </h2>

            <p className="mt-3 max-w-xl text-sm leading-6 text-[#777064]">
              Find the right course for your interests and take the next step in
              your beauty journey.
            </p>
          </div>
          <span className="w-fit rounded-full border border-[#C9A45C]/40 bg-white px-4 py-2 text-xs font-medium text-[#94743A]">
            Learn • Create • Shine
          </span>
        </div>
        <div className="rounded-3xl border border-[#C9A45C]/20 bg-white/60 p-3 shadow-[0_10px_30px_rgba(100,75,35,0.05)] sm:p-4 md:p-5">
          {" "}
          <CourseBrowser courses={courses} search />
        </div>
      </section>

      {/* Closing Section */}
      <section className="relative overflow-hidden border-t border-[#C9A45C]/20 bg-[#242424]">
        <div className="pointer-events-none absolute left-1/2 top-0 h-64 w-96 -translate-x-1/2 rounded-full bg-[#C9A45C]/10 blur-3xl" />

        <div className="wrap relative py-14 text-center md:py-16">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#D5B76B]">
            Your journey begins here
          </p>

          <h2 className="mt-4 text-3xl font-bold text-[#FAF5ED] md:text-4xl">
            Passion into Profession.
          </h2>

          <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-[#D1C9BA]">
            Every skill you learn is a new opportunity. Choose your course,
            discover your creativity and let your talent shine.
          </p>

          <div className="mx-auto mt-7 h-px w-24 bg-gradient-to-r from-transparent via-[#D5B76B] to-transparent" />

          <p className="mt-5 text-xs tracking-[0.2em] text-[#D5B76B]">
            KBC SALOON ACADEMY
          </p>
        </div>
      </section>
    </main>
  );
}
