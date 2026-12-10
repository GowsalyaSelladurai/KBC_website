import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import CertificateTemplate from "@/portals/student/components/certificates/CertificateTemplate";
import DownloadCertificateButton from "@/portals/student/components/certificates/DownloadCertificateButton";
import { getUser } from "@/shared/services/auth";
import { prisma } from "@/shared/services/prisma";

export const dynamic = "force-dynamic";

type PageProps = {
  params: { certificateId: string };
};

export default async function StudentCertificateDetailPage({
  params,
}: PageProps) {
  const user = await getUser();

  if (!user) {
    redirect("/login");
  }

  if (user.role === "admin") {
    redirect("/admin");
  }

  const userId = Number(user.id);
  const certificateId = Number(params.certificateId);

  if (
    !Number.isSafeInteger(userId) ||
    userId <= 0 ||
    !Number.isSafeInteger(certificateId) ||
    certificateId <= 0
  ) {
    notFound();
  }

  const certificate = await prisma.certificate.findFirst({
    where: {
      id: certificateId,
      userId,
    },
    select: {
      id: true,
      courseId: true,
      issuanceSource: true,
      certificateNumber: true,
      verificationToken: true,
      studentName: true,
      courseTitle: true,
      subtitle: true,
      issuedAt: true,
      expiresAt: true,
      fileMimeType: true,
      status: true,
      revokedAt: true,
      revokeReason: true,
      course: {
        select: {
          title: true,
        },
      },
    },
  });

  if (!certificate) {
    notFound();
  }

  if (certificate.status !== "ACTIVE") {
    const revokedDate = certificate.revokedAt
      ? new Intl.DateTimeFormat("en-US", {
          month: "long",
          day: "numeric",
          year: "numeric",
        }).format(certificate.revokedAt)
      : null;

    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F7F1E8] p-6">
        <section className="w-full max-w-lg rounded-[20px] border border-rose-200 bg-white p-10 text-center shadow-[0_14px_36px_rgba(23,23,20,0.06)]">
          <span className="inline-block rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-rose-700">
            Certificate Revoked
          </span>

          <h1 className="mt-4 font-serif text-2xl font-semibold text-[#171714]">
            {certificate.courseTitle}
          </h1>

          <p className="mt-2.5 text-sm leading-relaxed text-[#6B6255]">
            Certificate <strong>{certificate.certificateNumber}</strong> is no
            longer active and cannot be downloaded or presented as valid
            {revokedDate ? ` (revoked on ${revokedDate})` : ""}.
          </p>

          {certificate.revokeReason && (
            <p className="mt-3 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              Reason: {certificate.revokeReason}
            </p>
          )}

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/student/certificates"
              className="rounded-xl bg-[#171714] px-5 py-2.5 text-xs font-semibold text-[#F7F1E8] transition hover:bg-[#C5A052] hover:text-[#171714]"
            >
              My Certificates
            </Link>
            <Link
              href="/student"
              className="rounded-xl border border-[#C5A052] bg-[#FAF5ED] px-5 py-2.5 text-xs font-semibold text-[#171714] transition hover:bg-[#EFE4CE]"
            >
              Back to Dashboard
            </Link>
          </div>
        </section>
      </main>
    );
  }

  const formatDate = (d: Date) =>
    new Intl.DateTimeFormat("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    }).format(d);

  const completionDate = formatDate(certificate.issuedAt);
  const expiryDateText = certificate.expiresAt
    ? formatDate(certificate.expiresAt)
    : "No Expiry";
  const isExpired = Boolean(
    certificate.expiresAt && certificate.expiresAt <= new Date(),
  );

  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const verificationUrl = `${baseUrl.replace(/\/$/, "")}/verify/${certificate.verificationToken}`;
  const inlineFileUrl = `/api/student/certificates/item/${certificate.id}/download?inline=1`;
  const isUploaded = certificate.issuanceSource === "MANUAL_UPLOADED";
  const isUploadedImage =
    isUploaded && Boolean(certificate.fileMimeType?.startsWith("image/"));

  return (
    <main className="min-h-screen bg-[#FAF5ED] px-4 py-6 text-[#171714]">
      <div className="print:hidden mx-auto mb-6 flex max-w-6xl flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link
            href="/student/certificates"
            className="text-sm font-semibold text-[#121414] hover:text-[#9A742B]"
          >
            ← Back to My Certificates
          </Link>
        </div>

        <DownloadCertificateButton
          certificateId={certificate.id}
          certificateNumber={certificate.certificateNumber}
        />
      </div>

      {isExpired && (
        <div className="mx-auto mb-5 max-w-5xl rounded-2xl border border-amber-300 bg-amber-50 px-5 py-3 text-sm text-amber-900">
          <strong>Expired:</strong> This certificate reached its validity date
          on {expiryDateText}.
        </div>
      )}

      {isUploaded ? (
        <section className="mx-auto max-w-5xl rounded-[24px] border border-[#C5A052]/40 bg-white p-4 shadow-[0_14px_40px_rgba(23,23,20,0.08)] sm:p-6">
          {isUploadedImage ? (
            <div className="flex justify-center overflow-hidden rounded-2xl border border-[#EFE6D8] bg-[#FAF5ED] p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={inlineFileUrl}
                alt={certificate.courseTitle}
                className="max-h-[75vh] w-auto rounded-lg object-contain"
              />
            </div>
          ) : (
            <iframe
              src={inlineFileUrl}
              title={certificate.courseTitle}
              className="h-[75vh] w-full rounded-2xl border border-[#EFE6D8] bg-[#FAF5ED]"
            />
          )}
        </section>
      ) : (
        <CertificateTemplate
          studentName={certificate.studentName}
          courseTitle={certificate.courseTitle}
          completionDate={completionDate}
          certificateId={certificate.certificateNumber}
          verificationUrl={verificationUrl}
        />
      )}

      <section className="mx-auto mt-6 grid max-w-5xl gap-4 rounded-2xl border border-[#C5A052]/35 bg-white/90 p-5 text-xs sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="font-semibold uppercase tracking-wider text-[#9A742B]">
            Certificate Number
          </p>
          <p className="mt-1 font-semibold text-[#171714]">
            {certificate.certificateNumber}
          </p>
        </div>
        <div>
          <p className="font-semibold uppercase tracking-wider text-[#9A742B]">
            Issued Date
          </p>
          <p className="mt-1 font-medium text-[#171714]">{completionDate}</p>
        </div>
        <div>
          <p className="font-semibold uppercase tracking-wider text-[#9A742B]">
            Validity / Expiry
          </p>
          <p className="mt-1 font-medium text-[#171714]">
            {expiryDateText}
            {isExpired ? " (Expired)" : ""}
          </p>
        </div>
        <div>
          <p className="font-semibold uppercase tracking-wider text-[#9A742B]">
            Verification
          </p>
          <Link
            href={`/verify/${certificate.verificationToken}`}
            className="mt-1 inline-block font-semibold text-[#171714] underline decoration-[#C5A052] underline-offset-4 hover:text-[#9A742B]"
          >
            View Verification Status
          </Link>
        </div>
        {certificate.course?.title && (
          <div className="sm:col-span-2 lg:col-span-4 border-t border-[#EFE6D8] pt-3">
            <span className="font-semibold uppercase tracking-wider text-[#9A742B]">
              Linked Course:{" "}
            </span>
            <span className="font-medium text-[#171714]">
              {certificate.course.title}
            </span>
          </div>
        )}
      </section>
    </main>
  );
}
