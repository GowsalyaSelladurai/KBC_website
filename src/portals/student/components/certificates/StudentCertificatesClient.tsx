"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Award,
  BookOpen,
  Calendar,
  Clock3,
  Download,
  ExternalLink,
  Loader2,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import Sidebar from "@/portals/student/components/sidebar";
import { triggerCertificateDownloadById } from "@/portals/student/services/certificates/downloadCertificateClient";

export type StudentCertificateListItem = {
  id: number;
  courseId: number | null;
  courseName: string | null;
  issuanceSource: string;
  certificateNumber: string;
  studentName: string;
  courseTitle: string;
  subtitle: string | null;
  issuedAt: string;
  expiresAt: string | null;
  fileMimeType: string | null;
  status: string;
  revokedAt: string | null;
  revokeReason: string | null;
};

function formatDisplayDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date(iso));
}

function getSourceLabel(source: string): string {
  switch (source) {
    case "MANUAL_GENERATED":
      return "Academy Issued";
    case "MANUAL_UPLOADED":
      return "Uploaded Certificate";
    default:
      return "Course Completion";
  }
}

export default function StudentCertificatesClient({
  studentName,
  certificates,
  coursesCount,
}: {
  studentName: string;
  certificates: StudentCertificateListItem[];
  coursesCount: number;
}) {
  const router = useRouter();
  const [downloadingCertId, setDownloadingCertId] = useState<number | null>(
    null,
  );
  const [downloadError, setDownloadError] = useState<{
    certificateId: number;
    message: string;
  } | null>(null);
  const activeCount = certificates.filter((c) => c.status === "ACTIVE").length;

  const handleDownload = async (cert: StudentCertificateListItem) => {
    if (downloadingCertId !== null) return;
    setDownloadingCertId(cert.id);
    setDownloadError(null);

    try {
      await triggerCertificateDownloadById(cert.id, cert.certificateNumber);
    } catch (err) {
      setDownloadError({
        certificateId: cert.id,
        message:
          err instanceof Error
            ? err.message
            : "Unable to download certificate.",
      });
    } finally {
      setDownloadingCertId(null);
    }
  };

  return (
    <main className="relative flex min-h-[calc(100vh-80px)] overflow-x-hidden bg-[#F7F1E8] text-[#171714]">
      <Sidebar
        activeItem="certificates"
        onNavigate={() => router.push("/student")}
        coursesCount={coursesCount}
        certificatesCount={certificates.length}
      />

      <section className="relative min-w-0 flex-1 px-5 py-8 sm:px-8 lg:px-10 xl:px-12">
        <div className="mx-auto max-w-6xl space-y-8">
          {/* Header */}
          <header className="flex flex-col gap-5 rounded-[24px] border border-[#C5A052]/35 bg-white/90 p-6 shadow-[0_12px_35px_rgba(23,23,20,0.05)] sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#9A742B]">
                Kavyas Beauty Centre · {studentName}
              </p>
              <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-[#171714] sm:text-4xl">
                My Certificates
              </h1>
              <p className="mt-1.5 text-sm text-[#6B6255]">
                Your achievements and learning milestones
              </p>
            </div>

            <div className="flex items-center gap-4 self-start rounded-2xl border border-[#C5A052]/40 bg-[#FAF5ED] px-5 py-3.5 sm:self-auto">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#171714] text-[#C5A052]">
                <Award className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#7D7364]">
                  Total Active
                </p>
                <p className="font-serif text-2xl font-bold text-[#171714]">
                  {activeCount}
                  {certificates.length !== activeCount && (
                    <span className="ml-1.5 text-xs font-normal text-[#7D7364]">
                      ({certificates.length} total)
                    </span>
                  )}
                </p>
              </div>
            </div>
          </header>

          {/* Empty State */}
          {certificates.length === 0 ? (
            <div className="rounded-[24px] border border-[#C5A052]/35 bg-white/95 px-6 py-14 text-center shadow-[0_12px_35px_rgba(23,23,20,0.05)]">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-[#C5A052]/50 bg-[#F7F1E8] text-[#9A742B]">
                <Award className="h-8 w-8" />
              </div>
              <h2 className="mt-5 font-serif text-2xl font-semibold text-[#171714]">
                No Certificates Yet
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#6B6255]">
                Complete all eligible lessons in an enrolled course to earn your
                verified KBC Academy certificate.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href="/student"
                  className="rounded-xl bg-[#171714] px-6 py-3 text-xs font-semibold text-[#F7F1E8] transition hover:bg-[#C5A052] hover:text-[#171714]"
                >
                  Back to My Learning
                </Link>
                <Link
                  href="/courses"
                  className="rounded-xl border border-[#C5A052]/50 bg-[#FAF5ED] px-6 py-3 text-xs font-semibold text-[#171714] transition hover:bg-[#EFE4CE]"
                >
                  Explore Courses
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {certificates.map((cert) => {
                const isActive = cert.status === "ACTIVE";
                const isExpired = Boolean(
                  cert.expiresAt && new Date(cert.expiresAt) <= new Date(),
                );
                const formattedIssueDate = formatDisplayDate(cert.issuedAt);
                const formattedExpiryDate = cert.expiresAt
                  ? formatDisplayDate(cert.expiresAt)
                  : null;
                const isUploadedImage =
                  cert.issuanceSource === "MANUAL_UPLOADED" &&
                  Boolean(cert.fileMimeType?.startsWith("image/"));

                return (
                  <article
                    key={cert.id}
                    className="flex flex-col justify-between rounded-[22px] border border-[#C5A052]/40 bg-white p-6 shadow-[0_10px_28px_rgba(23,23,20,0.05)] transition hover:border-[#C9A45C]"
                  >
                    <div>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <span className="rounded-full border border-[#C5A052]/40 bg-[#F7F1E8] px-3 py-1 text-[11px] font-semibold tracking-wider text-[#7C5F27]">
                          {cert.certificateNumber}
                        </span>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {isActive ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">
                              <ShieldCheck className="h-3.5 w-3.5" />
                              Active
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-[11px] font-semibold text-rose-700">
                              <ShieldAlert className="h-3.5 w-3.5" />
                              Revoked
                            </span>
                          )}

                          {isExpired && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
                              <Clock3 className="h-3 w-3" />
                              Expired
                            </span>
                          )}
                        </div>
                      </div>

                      <p className="mt-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9A742B]">
                        {getSourceLabel(cert.issuanceSource)}
                      </p>

                      <h2 className="mt-1 font-serif text-2xl font-semibold leading-snug text-[#171714]">
                        {cert.courseTitle}
                      </h2>

                      {cert.subtitle && (
                        <p className="mt-1 text-xs text-[#7D7364]">
                          {cert.subtitle}
                        </p>
                      )}

                      <p className="mt-1.5 text-sm text-[#6B6255]">
                        Awarded to{" "}
                        <span className="font-semibold text-[#171714]">
                          {cert.studentName}
                        </span>
                      </p>

                      <div className="mt-4 space-y-1.5 text-xs text-[#7D7364]">
                        <div className="flex items-center gap-2">
                          <Calendar className="h-3.5 w-3.5 text-[#C5A052]" />
                          <span>Issued on {formattedIssueDate}</span>
                        </div>

                        <div className="flex items-center gap-2">
                          <Clock3 className="h-3.5 w-3.5 text-[#C5A052]" />
                          <span>
                            {formattedExpiryDate
                              ? isExpired
                                ? `Expired on ${formattedExpiryDate}`
                                : `Valid until ${formattedExpiryDate}`
                              : "No expiry"}
                          </span>
                        </div>

                        {cert.courseName && (
                          <div className="flex items-center gap-2">
                            <BookOpen className="h-3.5 w-3.5 text-[#C5A052]" />
                            <span>Course: {cert.courseName}</span>
                          </div>
                        )}
                      </div>

                      {!isActive && (
                        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50/80 px-3.5 py-2.5 text-xs text-rose-800">
                          This certificate has been revoked
                          {cert.revokeReason ? `: ${cert.revokeReason}` : "."}
                        </div>
                      )}
                    </div>

                    <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-[#EFE6D8] pt-4">
                      {isActive ? (
                        <>
                          <Link
                            href={`/student/certificates/view/${cert.id}`}
                            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#171714] px-4 py-2.5 text-xs font-semibold text-[#F7F1E8] transition hover:bg-[#C5A052] hover:text-[#171714]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            View Certificate
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDownload(cert)}
                            disabled={downloadingCertId !== null}
                            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#C5A052]/50 bg-[#FAF5ED] px-4 py-2.5 text-xs font-semibold text-[#171714] transition hover:bg-[#EFE4CE] disabled:cursor-not-allowed disabled:opacity-65"
                          >
                            {downloadingCertId === cert.id ? (
                              <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                Downloading...
                              </>
                            ) : (
                              <>
                                <Download className="h-3.5 w-3.5" />
                                {isUploadedImage ? "Download File" : "Download PDF"}
                              </>
                            )}
                          </button>
                        </>
                      ) : (
                        <Link
                          href={`/student/certificates/view/${cert.id}`}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                        >
                          View Revocation Details
                        </Link>
                      )}
                    </div>
                    {downloadError?.certificateId === cert.id && (
                      <p
                        role="alert"
                        className="mt-2.5 text-xs font-medium text-rose-700"
                      >
                        {downloadError.message}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
