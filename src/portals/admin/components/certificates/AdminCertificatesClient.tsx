"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Award,
  Clock3,
  Download,
  Eye,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from "lucide-react";
import {
  downloadAdminCertificateFile,
  fetchAdminCertificates,
  type AdminCertificateItem,
  type AdminCertificateListResponse,
  type AdminCourseOption,
} from "@/portals/admin/services/certificates/adminCertificateClient";
import CertificateDetailModal from "./CertificateDetailModal";
import CreateCertificateModal from "./CreateCertificateModal";
import UploadCertificateModal from "./UploadCertificateModal";

const PAGE_SIZE = 10;

function formatShortDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(iso));
}

function getSourceBadge(source: string): { label: string; className: string } {
  switch (source) {
    case "MANUAL_GENERATED":
      return {
        label: "Generated",
        className: "border-[#C9A45C]/40 bg-[#FAF5ED] text-[#765A2A]",
      };
    case "MANUAL_UPLOADED":
      return {
        label: "Uploaded",
        className: "border-sky-200 bg-sky-50 text-sky-800",
      };
    default:
      return {
        label: "Auto Course",
        className: "border-stone-200 bg-[#FBF6EE] text-[#62594E]",
      };
  }
}

type AdminCertificatesClientProps = {
  initialData: AdminCertificateListResponse;
  initialCourses: AdminCourseOption[];
};

export default function AdminCertificatesClient({
  initialData,
  initialCourses,
}: AdminCertificatesClientProps) {
  const [certificates, setCertificates] = useState<AdminCertificateItem[]>(
    initialData.certificates,
  );
  const [stats, setStats] = useState(initialData.stats);
  const [pagination, setPagination] = useState(initialData.pagination);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | "ACTIVE" | "REVOKED">(
    "",
  );
  const [sourceFilter, setSourceFilter] = useState<
    "" | "AUTO_COMPLETION" | "MANUAL_GENERATED" | "MANUAL_UPLOADED"
  >("");
  const [expiryFilter, setExpiryFilter] = useState<
    "" | "valid" | "expired" | "none"
  >("");
  const [page, setPage] = useState(initialData.pagination.page);

  const [createOpen, setCreateOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [selectedCert, setSelectedCert] =
    useState<AdminCertificateItem | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  const isFirstMountRef = useRef(true);

  const loadCertificates = useCallback(
    async (targetPage = page, signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchAdminCertificates(
          {
            q: searchInput,
            status: statusFilter,
            source: sourceFilter,
            expiry: expiryFilter,
            page: targetPage,
            pageSize: PAGE_SIZE,
          },
          signal,
        );
        if (signal?.aborted) return;
        setCertificates(result.certificates);
        setPagination(result.pagination);
        setStats(result.stats);
      } catch (err) {
        if (
          signal?.aborted ||
          (err instanceof Error && err.name === "AbortError")
        ) {
          return;
        }
        setError(
          err instanceof Error ? err.message : "Unable to load certificates.",
        );
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [searchInput, statusFilter, sourceFilter, expiryFilter, page],
  );

  // Skip initial fetch on mount because SSR already hydrated initialData.
  useEffect(() => {
    if (isFirstMountRef.current) {
      isFirstMountRef.current = false;
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      loadCertificates(page, controller.signal);
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [loadCertificates, page]);

  const handleFilterChange = (updater: () => void) => {
    updater();
    setPage(1);
  };

  const handleRowDownload = async (cert: AdminCertificateItem) => {
    if (downloadingId !== null) return;
    setDownloadingId(cert.id);
    setError(null);
    try {
      await downloadAdminCertificateFile(
        cert.id,
        cert.certificateNumber,
        cert.fileMimeType,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to download certificate.",
      );
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="animate-kbc-in relative mx-auto w-full min-w-0 max-w-[1600px] space-y-7 overflow-hidden bg-[#FAF5ED] px-4 py-5 text-[#121414] sm:px-6 sm:py-6 lg:px-8 lg:py-8">
      {/* HERO HEADER + STATISTICS (matching CourseManager design language) */}
      <div className="relative space-y-6">
        <header className="relative isolate overflow-hidden rounded-[24px] border border-[#E8D8C5] bg-gradient-to-br from-[#FAF5ED] via-[#FFFDF9] to-[#F4E9D7] px-6 py-7 shadow-[0_4px_20px_rgba(201,164,92,0.06)] sm:px-9 sm:py-9 lg:px-12 lg:py-10">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#98702E] sm:text-[11px]">
                ACADEMY MANAGEMENT / CERTIFICATES
              </p>

              <h1 className="mt-3 font-serif text-4xl font-semibold tracking-tight text-[#121414] sm:text-5xl lg:leading-[1.08]">
                Certificate Management
              </h1>

              <p className="mt-3 max-w-xl font-serif text-sm text-[#62594E] sm:text-base lg:text-lg">
                Issue, upload, verify, and manage student certificates
              </p>

              <div className="mt-5 h-[2px] w-16 rounded-full bg-[#C9A45C]" />
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="inline-flex items-center justify-center gap-2 rounded-[12px] border border-[#A77A2E]/50 bg-gradient-to-br from-[#C9A45C] to-[#EFE8A8] px-5 py-3 text-sm font-bold text-[#121414] shadow-[0_6px_18px_rgba(151,108,34,0.18)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg"
              >
                <Plus className="h-4 w-4" />
                Create Certificate
              </button>

              <button
                type="button"
                onClick={() => setUploadOpen(true)}
                className="inline-flex items-center justify-center gap-2 rounded-[12px] border border-[#E8D5B4] bg-white px-5 py-3 text-sm font-semibold text-[#121414] shadow-sm transition-all duration-200 hover:border-[#C9A45C] hover:bg-[#FBF6EE]"
              >
                <Upload className="h-4 w-4 text-[#98702E]" />
                Upload Certificate
              </button>
            </div>
          </div>
        </header>

        {/* STATISTICS CARDS */}
        <section className="grid min-w-0 grid-cols-1 gap-4 min-[420px]:grid-cols-2 xl:grid-cols-4">
          {[
            {
              label: "Total Certificates",
              value: stats.total,
              icon: Award,
              iconColor: "text-[#98702E]",
            },
            {
              label: "Active",
              value: stats.active,
              icon: ShieldCheck,
              iconColor: "text-[#43835B]",
            },
            {
              label: "Expired",
              value: stats.expired,
              icon: Clock3,
              iconColor: "text-[#98702E]",
            },
            {
              label: "Revoked",
              value: stats.revoked,
              icon: ShieldAlert,
              iconColor: "text-rose-700",
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="flex min-w-0 items-center gap-4 rounded-[20px] border border-[#EADCC4] bg-white p-5 shadow-[0_8px_24px_rgba(18,20,20,0.05)] transition hover:shadow-[0_12px_28px_rgba(18,20,20,0.08)] sm:p-6"
              >
                <div
                  className={`flex h-[58px] w-[58px] shrink-0 items-center justify-center rounded-full border border-[#E9D5B0] bg-[#FAF1E2] ${card.iconColor}`}
                >
                  <Icon className="h-6 w-6" />
                </div>

                <div className="h-12 w-px shrink-0 bg-[#E8D5B4]" />

                <div className="min-w-0">
                  <p className="font-serif text-[32px] font-semibold leading-none text-[#121414]">
                    {String(card.value).padStart(2, "0")}
                  </p>
                  <p className="mt-2 truncate text-sm font-medium text-[#777064]">
                    {card.label}
                  </p>
                </div>
              </div>
            );
          })}
        </section>
      </div>

      {/* SEARCH AND FILTER TOOLBAR */}
      <section className="rounded-[20px] border border-[#EADCC4] bg-white p-3.5 shadow-[0_8px_25px_rgba(18,20,20,0.04)] sm:p-4">
        <div className="flex min-w-0 flex-col gap-3 xl:flex-row xl:items-center">
          <div className="relative min-w-0 flex-1 xl:min-w-[220px]">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777064]" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) =>
                handleFilterChange(() => setSearchInput(e.target.value))
              }
              placeholder="Search by student, course title, or certificate number..."
              className="w-full min-w-0 rounded-[12px] border border-[#E8D5B4] bg-[#FBF6EE] py-3 pl-11 pr-4 text-sm text-[#121414] outline-none placeholder:text-[#777064] transition focus:border-[#C9A45C] focus:ring-[3px] focus:ring-[#C9A45C]/15"
            />
          </div>

          <div className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-4 xl:flex xl:shrink-0 xl:flex-nowrap">
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) =>
                handleFilterChange(() =>
                  setStatusFilter(e.target.value as "" | "ACTIVE" | "REVOKED"),
                )
              }
              className="w-full min-w-0 rounded-[12px] border border-[#E8D5B4] bg-[#FBF6EE] px-3 py-3 text-sm text-[#121414] outline-none transition focus:border-[#C9A45C] sm:px-4 xl:w-[155px] xl:shrink-0"
            >
              <option value="">All Status</option>
              <option value="ACTIVE">Active</option>
              <option value="REVOKED">Revoked</option>
            </select>

            <select
              aria-label="Filter by issuance source"
              value={sourceFilter}
              onChange={(e) =>
                handleFilterChange(() =>
                  setSourceFilter(
                    e.target.value as
                      | ""
                      | "AUTO_COMPLETION"
                      | "MANUAL_GENERATED"
                      | "MANUAL_UPLOADED",
                  ),
                )
              }
              className="w-full min-w-0 rounded-[12px] border border-[#E8D5B4] bg-[#FBF6EE] px-3 py-3 text-sm text-[#121414] outline-none transition focus:border-[#C9A45C] sm:px-4 xl:w-[185px] xl:shrink-0"
            >
              <option value="">All Sources</option>
              <option value="AUTO_COMPLETION">Auto Course Completion</option>
              <option value="MANUAL_GENERATED">Manual Generated</option>
              <option value="MANUAL_UPLOADED">Manual Uploaded</option>
            </select>

            <select
              aria-label="Filter by expiry"
              value={expiryFilter}
              onChange={(e) =>
                handleFilterChange(() =>
                  setExpiryFilter(
                    e.target.value as "" | "valid" | "expired" | "none",
                  ),
                )
              }
              className="w-full min-w-0 rounded-[12px] border border-[#E8D5B4] bg-[#FBF6EE] px-3 py-3 text-sm text-[#121414] outline-none transition focus:border-[#C9A45C] sm:px-4 xl:w-[165px] xl:shrink-0"
            >
              <option value="">All Validity</option>
              <option value="valid">Not Expired</option>
              <option value="expired">Expired</option>
              <option value="none">No Expiry Date</option>
            </select>

            <button
              type="button"
              onClick={() => loadCertificates(page)}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-[12px] border border-[#E8D5B4] bg-[#FBF6EE] px-4 py-3 text-sm font-semibold text-[#121414] transition hover:border-[#C9A45C] hover:bg-[#FAF1E2] disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 text-[#98702E] ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
          </div>
        </div>
      </section>

      {/* FEEDBACK BANNER */}
      {banner && (
        <div className="animate-kbc-in flex min-w-0 items-center justify-between gap-3 rounded-[12px] border border-[#C9A45C]/50 bg-white px-4 py-3 text-xs font-semibold text-[#43835B] shadow-sm">
          <span className="min-w-0 break-words">✓ {banner}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="shrink-0 text-[#777064] hover:text-[#121414]"
          >
            ✕
          </button>
        </div>
      )}

      {/* CERTIFICATES LIST / TABLE */}
      {loading ? (
        <div className="overflow-hidden rounded-[20px] border border-[#EADCC4] bg-white p-5 shadow-[0_8px_25px_rgba(18,20,20,0.04)]">
          <div className="space-y-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="flex animate-pulse items-center justify-between gap-4 rounded-[14px] border border-[#F2E8D6] p-4"
              >
                <div className="space-y-2 flex-1">
                  <div className="h-4 w-1/3 rounded bg-[#FAF5ED]" />
                  <div className="h-3 w-1/4 rounded bg-[#FAF5ED]" />
                </div>
                <div className="h-8 w-24 rounded-lg bg-[#FAF5ED]" />
                <div className="h-8 w-32 rounded-lg bg-[#FAF5ED]" />
              </div>
            ))}
          </div>
        </div>
      ) : error ? (
        <div className="rounded-[20px] border border-[#EADCC4] bg-white p-12 text-center shadow-[0_10px_28px_rgba(18,20,20,0.05)]">
          <p className="text-sm font-medium text-rose-700">{error}</p>
          <button
            type="button"
            onClick={() => loadCertificates(page)}
            className="mt-4 rounded-[12px] border border-[#A77A2E]/50 bg-gradient-to-br from-[#C9A45C] to-[#EFE8A8] px-5 py-2.5 text-xs font-bold text-[#121414] shadow-sm transition hover:-translate-y-0.5"
          >
            Retry
          </button>
        </div>
      ) : certificates.length === 0 ? (
        <div className="rounded-[20px] border border-[#EADCC4] bg-white px-6 py-14 text-center shadow-[0_10px_28px_rgba(18,20,20,0.05)]">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#E9D5B0] bg-[#FAF1E2] text-[#98702E]">
            <Award className="h-6 w-6" />
          </div>
          <h2 className="mt-4 font-serif text-2xl font-semibold text-[#121414]">
            No Certificates Found
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#777064]">
            Adjust your search or filters, or issue a new certificate using
            Create Certificate or Upload Certificate.
          </p>
        </div>
      ) : (
        <section className="overflow-hidden rounded-[20px] border border-[#EADCC4] bg-white shadow-[0_8px_25px_rgba(18,20,20,0.04)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-xs">
              <thead className="border-b border-[#EADCC4] bg-[#FBF6EE] text-[11px] font-semibold uppercase tracking-[0.14em] text-[#777064]">
                <tr>
                  <th className="px-5 py-4">Certificate</th>
                  <th className="px-5 py-4">Student</th>
                  <th className="px-5 py-4">Source</th>
                  <th className="px-5 py-4">Issued / Expiry</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3ECE0]">
                {certificates.map((cert) => {
                  const sourceBadge = getSourceBadge(cert.issuanceSource);
                  const isActive = cert.status === "ACTIVE";
                  return (
                    <tr
                      key={cert.id}
                      className="transition hover:bg-[#FBF6EE]/70"
                    >
                      <td className="px-5 py-4">
                        <p className="font-serif text-base font-semibold text-[#121414]">
                          {cert.courseTitle}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-[#765A2A]">
                          {cert.certificateNumber}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <p className="font-semibold text-[#121414]">
                          {cert.studentName}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#777064]">
                          {cert.student?.email || `Student #${cert.userId}`}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full border px-3 py-1 text-[11px] font-semibold ${sourceBadge.className}`}
                        >
                          {sourceBadge.label}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-[#62594E]">
                        <p className="font-medium text-[#121414]">
                          {formatShortDate(cert.issuedAt)}
                        </p>
                        <p className="mt-0.5 text-[11px]">
                          {cert.expiresAt
                            ? `Exp: ${formatShortDate(cert.expiresAt)}`
                            : "No expiry"}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {isActive ? (
                            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-200 bg-white/95 px-3 py-1 text-[11px] font-semibold text-[#43835B] shadow-sm">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#43835B]" />
                              Active
                            </span>
                          ) : (
                            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-rose-200 bg-white/95 px-3 py-1 text-[11px] font-semibold text-rose-700 shadow-sm">
                              <span className="h-1.5 w-1.5 rounded-full bg-rose-600" />
                              Revoked
                            </span>
                          )}
                          {cert.isExpired && (
                            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#C9A45C]/45 bg-white/95 px-3 py-1 text-[11px] font-semibold text-[#765A2A] shadow-sm">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#C9A45C]" />
                              Expired
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedCert(cert)}
                            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#E8D5B4] bg-[#FBF6EE] px-3 py-1.5 text-[11px] font-semibold text-[#121414] transition hover:border-[#C9A45C] hover:bg-[#FAF1E2]"
                          >
                            <Eye className="h-3.5 w-3.5 text-[#98702E]" />
                            View
                          </button>

                          <button
                            type="button"
                            onClick={() => handleRowDownload(cert)}
                            disabled={downloadingId !== null}
                            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#A77A2E]/40 bg-gradient-to-br from-[#C9A45C] to-[#EFE8A8] px-3 py-1.5 text-[11px] font-bold text-[#121414] shadow-sm transition hover:brightness-105 disabled:opacity-60"
                          >
                            {downloadingId === cert.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Download className="h-3.5 w-3.5" />
                            )}
                            Download
                          </button>

                          {isActive && (
                            <button
                              type="button"
                              onClick={() => setSelectedCert(cert)}
                              className="inline-flex items-center gap-1 rounded-[10px] border border-rose-200 bg-rose-50 px-3 py-1.5 text-[11px] font-semibold text-rose-700 transition hover:bg-rose-100"
                            >
                              <ShieldAlert className="h-3.5 w-3.5" />
                              Revoke
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* PAGINATION */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EADCC4] bg-[#FBF6EE] px-5 py-3.5 text-xs text-[#62594E]">
            <span>
              Page <strong>{pagination.page}</strong> of{" "}
              <strong>{pagination.totalPages}</strong> (
              {pagination.totalCount} matching certificates)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-[10px] border border-[#E8D5B4] bg-white px-3.5 py-1.5 font-semibold text-[#121414] transition hover:border-[#C9A45C] disabled:opacity-50"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages || loading}
                onClick={() =>
                  setPage((p) => Math.min(pagination.totalPages, p + 1))
                }
                className="rounded-[10px] border border-[#E8D5B4] bg-white px-3.5 py-1.5 font-semibold text-[#121414] transition hover:border-[#C9A45C] disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        </section>
      )}

      <CreateCertificateModal
        open={createOpen}
        courses={initialCourses}
        onClose={() => setCreateOpen(false)}
        onCreated={async (created) => {
          setBanner(
            `Certificate ${created.certificateNumber} assigned to ${created.studentName}.`,
          );
          setPage(1);
          await loadCertificates(1);
        }}
      />

      <UploadCertificateModal
        open={uploadOpen}
        courses={initialCourses}
        onClose={() => setUploadOpen(false)}
        onUploaded={async (uploaded) => {
          setBanner(
            `Uploaded certificate ${uploaded.certificateNumber} assigned to ${uploaded.studentName}.`,
          );
          setPage(1);
          await loadCertificates(1);
        }}
      />

      <CertificateDetailModal
        certificate={selectedCert}
        onClose={() => setSelectedCert(null)}
        onRevoked={async (revoked) => {
          setSelectedCert((prev) =>
            prev && prev.id === revoked.id
              ? {
                  ...prev,
                  status: revoked.status,
                  revokedAt: revoked.revokedAt,
                  revokeReason: revoked.revokeReason,
                }
              : prev,
          );
          setBanner(
            `Certificate ${revoked.certificateNumber} revoked successfully.`,
          );
          await loadCertificates(page);
        }}
      />
    </div>
  );
}
