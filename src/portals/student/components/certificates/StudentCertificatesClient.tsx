"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Award,
  Calendar,
  Download,
  ExternalLink,
  Loader2,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import Sidebar from "@/portals/student/components/sidebar";
import { triggerCertificatePdfDownload } from "@/portals/student/services/certificates/downloadCertificateClient";

export type StudentCertificateListItem = {
  id: number;
  courseId: number;
  certificateNumber: string;
  studentName: string;
  courseTitle: string;
  issuedAt: string;
  status: string;
  revokedAt: string | null;
  revokeReason: string | null;
};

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
  const [downloadingCourseId, setDownloadingCourseId] = useState<number | null>(
    null
  );
  const [downloadError, setDownloadError] = useState<{
    courseId: number;
    message: string;
  } | null>(null);
  const activeCount = certificates.filter((c) => c.status === "ACTIVE").length;

  const handleDownloadPdf = async (cert: StudentCertificateListItem) => {
    if (downloadingCourseId !== null) return;
    setDownloadingCourseId(cert.courseId);
    setDownloadError(null);

    try {
      await triggerCertificatePdfDownload(cert.courseId, cert.certificateNumber);
    } catch (err) {
      setDownloadError({
        courseId: cert.courseId,
        message:
          err instanceof Error
            ? err.message
            : "Unable to download certificate PDF.",
      });
    } finally {
      setDownloadingCourseId(null);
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
                  Total Earned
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
                const formattedDate = new Intl.DateTimeFormat("en-US", {
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                }).format(new Date(cert.issuedAt));

                return (
                  <article
                    key={cert.id}
                    className="flex flex-col justify-between rounded-[22px] border border-[#C5A052]/40 bg-white p-6 shadow-[0_10px_28px_rgba(23,23,20,0.05)] transition hover:border-[#C9A45C]"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <span className="rounded-full border border-[#C5A052]/40 bg-[#F7F1E8] px-3 py-1 text-[11px] font-semibold tracking-wider text-[#7C5F27]">
                          {cert.certificateNumber}
                        </span>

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
                      </div>

                      <h2 className="mt-4 font-serif text-2xl font-semibold leading-snug text-[#171714]">
                        {cert.courseTitle}
                      </h2>

                      <p className="mt-1.5 text-sm text-[#6B6255]">
                        Awarded to{" "}
                        <span className="font-semibold text-[#171714]">
                          {cert.studentName}
                        </span>
                      </p>

                      <div className="mt-4 flex items-center gap-2 text-xs text-[#7D7364]">
                        <Calendar className="h-3.5 w-3.5 text-[#C5A052]" />
                        <span>Issued on {formattedDate}</span>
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
                            href={`/student/certificates/${cert.courseId}`}
                            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#171714] px-4 py-2.5 text-xs font-semibold text-[#F7F1E8] transition hover:bg-[#C5A052] hover:text-[#171714]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            View Certificate
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDownloadPdf(cert)}
                            disabled={downloadingCourseId !== null}
                            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#C5A052]/50 bg-[#FAF5ED] px-4 py-2.5 text-xs font-semibold text-[#171714] transition hover:bg-[#EFE4CE] disabled:cursor-not-allowed disabled:opacity-65"
                          >
                            {downloadingCourseId === cert.courseId ? (
                              <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                Downloading...
                              </>
                            ) : (
                              <>
                                <Download className="h-3.5 w-3.5" />
                                Download PDF
                              </>
                            )}
                          </button>
                        </>
                      ) : (
                        <Link
                          href={`/student/certificates/${cert.courseId}`}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                        >
                          View Revocation Details
                        </Link>
                      )}
                    </div>
                    {downloadError?.courseId === cert.courseId && (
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
