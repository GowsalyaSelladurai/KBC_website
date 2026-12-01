import Link from "next/link";
import { redirect } from "next/navigation";
import CourseLearningWorkspace, {
  type LearningCourseMeta,
} from "@/components/learning/CourseLearningWorkspace";
import { verifyCourseLearningAccess } from "@/lib/learning/accessBoundary";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function AccessStatusCard({
  title,
  message,
  primaryHref,
  primaryLabel,
  secondaryHref,
  secondaryLabel,
}: {
  title: string;
  message: string;
  primaryHref: string;
  primaryLabel: string;
  secondaryHref?: string;
  secondaryLabel?: string;
}) {
  return (
    <div className="kbc-luxury-bg min-h-[calc(100vh-4rem)] py-16">
      <div className="wrap">
        <div className="kbc-gold-card mx-auto max-w-lg space-y-4 rounded-2xl p-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#D6AD65]/35 bg-[#211A12] text-xl text-[#D6AD65]">
            ✦
          </div>
          <h1 className="font-serif text-2xl font-semibold text-white">
            {title}
          </h1>
          <p className="text-sm text-[#BDB4A7]">{message}</p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link href={primaryHref} className="kbc-gold-btn !rounded-full">
              {primaryLabel}
            </Link>
            {secondaryHref && secondaryLabel ? (
              <Link
                href={secondaryHref}
                className="rounded-full border border-[#D6AD65]/35 px-5 py-2.5 text-sm font-medium text-[#D6AD65] transition hover:bg-[#211A12]"
              >
                {secondaryLabel}
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

export default async function LearnCoursePage({
  params,
}: {
  params: { courseId: string };
}) {
  const access = await verifyCourseLearningAccess({
    courseId: params.courseId,
  });

  if (access.allowed === false) {
    if (access.reason === "UNAUTHENTICATED") {
      redirect("/login");
    }

    if (access.reason === "ENROLLMENT_EXPIRED") {
      return (
        <AccessStatusCard
          title="Enrollment Expired"
          message="Your enrollment for this course has ended. Re-enroll to continue learning."
          primaryHref={`/courses/${encodeURIComponent(params.courseId)}`}
          primaryLabel="Re-enroll"
          secondaryHref="/student"
          secondaryLabel="My Dashboard"
        />
      );
    }

    if (
      access.reason === "NOT_ENROLLED" ||
      access.reason === "PAYMENT_REQUIRED"
    ) {
      return (
        <AccessStatusCard
          title="Enrollment Required"
          message={access.error}
          primaryHref={`/courses/${encodeURIComponent(params.courseId)}`}
          primaryLabel="View Course"
          secondaryHref="/student"
          secondaryLabel="My Dashboard"
        />
      );
    }

    return (
      <AccessStatusCard
        title="Course Unavailable"
        message="This course is either unpublished or does not exist."
        primaryHref="/courses"
        primaryLabel="Browse Courses"
      />
    );
  }

  const course = await prisma.course.findFirst({
    where: {
      id: access.numericCourseId,
      status: "PUBLISHED",
      active: true,
    },
    select: {
      id: true,
      title: true,
      description: true,
      imageUrl: true,
      durationDays: true,
    },
  });

  if (!course) {
    return (
      <AccessStatusCard
        title="Course Unavailable"
        message="This course is either unpublished or does not exist."
        primaryHref="/courses"
        primaryLabel="Browse Courses"
      />
    );
  }

  const courseMeta: LearningCourseMeta = {
    id: String(course.id),
    title: course.title,
    description: course.description,
    imageUrl: course.imageUrl,
    duration: course.durationDays ? `${course.durationDays} days` : null,
  };

  return (
    <div className="kbc-luxury-bg min-h-[calc(100vh-4rem)]">
      <CourseLearningWorkspace course={courseMeta} />
    </div>
  );
}
