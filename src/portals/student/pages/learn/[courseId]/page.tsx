import Link from "next/link";
import { redirect } from "next/navigation";
import CourseLearningWorkspace, {
  type LearningCertificateInfo,
  type LearningCourseMeta,
} from "@/portals/student/components/learning/CourseLearningWorkspace";
import EnrollmentExpiredModal from "@/portals/student/components/learning/EnrollmentExpiredModal";
import { buildAutoCompletionKey } from "@/portals/student/services/certificates/issueCertificate";
import { verifyCourseLearningAccess } from "@/shared/services/learning/accessBoundary";
import { prisma } from "@/shared/services/prisma";
import { maskEmail } from "@/shared/modules/auth";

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
    <div className="min-h-[calc(100vh-4rem)] bg-[#F5F0E8] py-16 text-[#292522]">
      <div className="wrap">
        <div className="mx-auto max-w-lg space-y-4 rounded-[24px] border border-[#E8DDCE] bg-[#FFFCF8] p-10 text-center shadow-[0_12px_35px_rgba(75,55,30,.06)]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#B89970]/40 bg-[#FAF5ED] text-xl text-[#B89970]">
            ✦
          </div>
          <h1 className="font-serif text-2xl font-semibold text-[#292522]">
            {title}
          </h1>
          <p className="text-sm leading-relaxed text-[#777067]">{message}</p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href={primaryHref}
              className="rounded-full bg-[#292522] px-6 py-2.5 text-sm font-semibold text-[#F5F0E8] transition hover:bg-[#B89970] hover:text-[#292522]"
            >
              {primaryLabel}
            </Link>
            {secondaryHref && secondaryLabel ? (
              <Link
                href={secondaryHref}
                className="rounded-full border border-[#E8DDCE] bg-white px-5 py-2.5 text-sm font-medium text-[#292522] transition hover:border-[#B89970] hover:bg-[#FAF5ED]"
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
      const expiredCourseId = Number(params.courseId);
      const courseSummary =
        Number.isSafeInteger(expiredCourseId) && expiredCourseId > 0
          ? await prisma.course.findFirst({
              where: { id: expiredCourseId },
              select: { title: true },
            })
          : null;

      return (
        <div className="relative min-h-[calc(100vh-4rem)] bg-[#F5F0E8] text-[#292522]">
          <div
            aria-hidden="true"
            className="pointer-events-none select-none opacity-60 blur-[1px]"
          >
            <div className="wrap py-10">
              <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-[#E8DDCE] pb-5">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#9A742B]">
                    KBC Academy · Course Learning
                  </p>
                  <h1 className="mt-1.5 font-serif text-2xl font-semibold text-[#292522] sm:text-3xl">
                    {courseSummary?.title || "Course Learning"}
                  </h1>
                </div>
                <span className="rounded-full border border-[#E8DDCE] bg-[#FFFCF8] px-4 py-1.5 text-xs font-medium text-[#777067]">
                  Access Ended
                </span>
              </div>

              <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
                <div className="aspect-video rounded-[24px] border border-[#E8DDCE] bg-[#171714]/90" />
                <div className="space-y-3 rounded-[24px] border border-[#E8DDCE] bg-[#FFFCF8] p-6">
                  <div className="h-4 w-32 rounded bg-[#E8DDCE]" />
                  <div className="h-12 rounded-xl bg-[#F5F0E8]" />
                  <div className="h-12 rounded-xl bg-[#F5F0E8]" />
                  <div className="h-12 rounded-xl bg-[#F5F0E8]" />
                </div>
              </div>
            </div>
          </div>

          <EnrollmentExpiredModal courseId={params.courseId} />
        </div>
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

  const [existingCertificate, course, studentRecord] = await Promise.all([
    prisma.certificate.findUnique({
      where: {
        autoCompletionKey: buildAutoCompletionKey(
          access.userId,
          access.numericCourseId,
        ),
      },
      select: {
        certificateNumber: true,
        studentName: true,
        courseTitle: true,
        issuedAt: true,
        status: true,
        revokeReason: true,
      },
    }),
    prisma.course.findFirst({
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
    }),
    prisma.user.findUnique({
      where: { id: access.userId },
      select: { email: true },
    }),
  ]);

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

  const initialCertificate: LearningCertificateInfo | null = existingCertificate
    ? {
        certificateNumber: existingCertificate.certificateNumber,
        studentName: existingCertificate.studentName,
        courseTitle: existingCertificate.courseTitle,
        issuedAt: existingCertificate.issuedAt.toISOString(),
        status: existingCertificate.status,
        revokeReason: existingCertificate.revokeReason,
      }
    : null;

  const watermarkLabel = studentRecord?.email
    ? maskEmail(studentRecord.email)
    : "Authorized Student";

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F5F0E8] text-[#292522]">
      <CourseLearningWorkspace
        course={courseMeta}
        initialCertificate={initialCertificate}
        watermarkLabel={watermarkLabel}
      />
    </div>
  );
}
