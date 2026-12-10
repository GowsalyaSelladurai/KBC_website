"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  Clock3,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  downloadAdminCertificateFile,
  revokeAdminCertificate,
  type AdminCertificateItem,
  type RevokeCertificateResult,
} from "@/portals/admin/services/certificates/adminCertificateClient";

type CertificateDetailModalProps = {
  certificate: AdminCertificateItem | null;
  onClose: () => void;
  onRevoked: (result: RevokeCertificateResult) => Promise<void> | void;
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
      return "Manual Generated";
    case "MANUAL_UPLOADED":
      return "Manual Uploaded";
    default:
      return "Auto Course Completion";
  }
}

export default function CertificateDetailModal({
  certificate,
  onClose,
  onRevoked,
}: CertificateDetailModalProps) {
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showRevokeForm, setShowRevokeForm] = useState(false);
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [revokeReason, setRevokeReason] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [revoking, setRevoking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const revokingRef = useRef(false);

  useEffect(() => {
    setShowRevokeForm(false);
    setConfirmDialogOpen(false);
    setRevokeReason("");
    setValidationError(null);
    setError(null);
    setSuccessMessage(null);
    setRevoking(false);
    revokingRef.current = false;
  }, [certificate?.id]);

  if (!certificate) return null;

  const isActive = certificate.status === "ACTIVE";
  const isImage =
    certificate.issuanceSource === "MANUAL_UPLOADED" &&
    Boolean(certificate.fileMimeType?.startsWith("image/"));
  const fileUrl = `/api/admin/certificates/${certificate.id}/file`;
  const verifyPath = `/verify/${certificate.verificationToken}`;

  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    setError(null);
    try {
      await downloadAdminCertificateFile(
        certificate.id,
        certificate.certificateNumber,
        certificate.fileMimeType,
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to download certificate file.",
      );
    } finally {
      setDownloading(false);
    }
  };

  const handleCopyVerifyLink = async () => {
    try {
      const fullUrl = `${window.location.origin}${verifyPath}`;
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy verification link.");
    }
  };

  const handleOpenConfirmation = () => {
    setError(null);
    const trimmed = revokeReason.trim();
    if (!trimmed) {
      setValidationError(
        "Reason for revocation is required and cannot be blank.",
      );
      return;
    }
    if (trimmed.length > 500) {
      setValidationError("Revocation reason must be 500 characters or less.");
      return;
    }
    setValidationError(null);
    setConfirmDialogOpen(true);
  };

  const handleConfirmRevoke = async () => {
    if (revokingRef.current) return;

    const trimmed = revokeReason.trim();
    if (!trimmed) {
      setConfirmDialogOpen(false);
      setValidationError(
        "Reason for revocation is required and cannot be blank.",
      );
      return;
    }

    revokingRef.current = true;
    setRevoking(true);
    setError(null);

    try {
      const result = await revokeAdminCertificate(certificate.id, trimmed);
      setConfirmDialogOpen(false);
      setShowRevokeForm(false);
      setRevokeReason("");
      setValidationError(null);
      setSuccessMessage("Certificate revoked successfully.");
      await onRevoked(result);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to revoke certificate.",
      );
    } finally {
      revokingRef.current = false;
      setRevoking(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#171714]/55 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-cert-title"
    >
      <div className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-[24px] border border-[#C5A052]/45 bg-[#FFFCF8] text-[#171714] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#EFE6D8] bg-[#FAF5ED] px-6 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-[#C5A052]/40 bg-white px-3 py-0.5 text-[11px] font-semibold tracking-wider text-[#7C5F27]">
                {certificate.certificateNumber}
              </span>
              {isActive ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Active
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Revoked
                </span>
              )}
              {certificate.isExpired && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                  <Clock3 className="h-3 w-3" />
                  Expired
                </span>
              )}
            </div>
            <h2
              id="detail-cert-title"
              className="mt-2 font-serif text-2xl font-semibold text-[#171714]"
            >
              {certificate.courseTitle}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-2 text-[#6B6255] transition hover:bg-[#EFE4CE] hover:text-[#171714]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {successMessage && (
            <div
              role="status"
              className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800"
            >
              {successMessage}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800"
            >
              {error}
            </div>
          )}

          {/* Metadata grid */}
          <div className="grid gap-4 rounded-2xl border border-[#EFE6D8] bg-[#FAF5ED]/70 p-4 text-xs sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <p className="font-semibold uppercase tracking-wider text-[#9A742B]">
                Student Recipient
              </p>
              <p className="mt-1 font-semibold text-[#171714]">
                {certificate.studentName}
              </p>
              {certificate.student?.email && (
                <p className="text-[#6B6255]">{certificate.student.email}</p>
              )}
            </div>

            <div>
              <p className="font-semibold uppercase tracking-wider text-[#9A742B]">
                Issuance Source
              </p>
              <p className="mt-1 font-medium text-[#171714]">
                {getSourceLabel(certificate.issuanceSource)}
              </p>
              {certificate.originalFileName && (
                <p className="truncate text-[#6B6255]">
                  File: {certificate.originalFileName}
                </p>
              )}
            </div>

            <div>
              <p className="font-semibold uppercase tracking-wider text-[#9A742B]">
                Issue & Expiry
              </p>
              <p className="mt-1 font-medium text-[#171714]">
                Issued: {formatDisplayDate(certificate.issuedAt)}
              </p>
              <p className="text-[#6B6255]">
                Expiry:{" "}
                {certificate.expiresAt
                  ? formatDisplayDate(certificate.expiresAt)
                  : "No Expiry"}
              </p>
            </div>

            <div>
              <p className="font-semibold uppercase tracking-wider text-[#9A742B]">
                Linked Course
              </p>
              <p className="mt-1 font-medium text-[#171714]">
                {certificate.course?.title || "Standalone Certificate"}
              </p>
            </div>

            <div>
              <p className="font-semibold uppercase tracking-wider text-[#9A742B]">
                Issuing Administrator
              </p>
              <p className="mt-1 font-medium text-[#171714]">
                {certificate.issuedBy
                  ? `${certificate.issuedBy.name} (${certificate.issuedBy.email})`
                  : "System (Automatic)"}
              </p>
            </div>

            <div>
              <p className="font-semibold uppercase tracking-wider text-[#9A742B]">
                Public Verification
              </p>
              <div className="mt-1 flex items-center gap-2">
                <a
                  href={verifyPath}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#171714] underline decoration-[#C5A052] underline-offset-4 hover:text-[#9A742B]"
                >
                  Open Verify Page
                  <ExternalLink className="h-3 w-3" />
                </a>
                <button
                  type="button"
                  onClick={handleCopyVerifyLink}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#DFD2BE] bg-white px-2 py-1 text-[11px] font-medium hover:bg-[#EFE4CE]"
                >
                  {copied ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-600" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" /> Copy
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {!isActive && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
              <strong>Revoked</strong>
              {certificate.revokedAt
                ? ` on ${formatDisplayDate(certificate.revokedAt)}`
                : ""}
              {certificate.revokeReason
                ? ` — Reason: ${certificate.revokeReason}`
                : "."}
            </div>
          )}

          {/* Revoke Reason Form */}
          {isActive && showRevokeForm && (
            <div className="space-y-3 rounded-2xl border border-rose-200 bg-rose-50/80 p-4">
              <div>
                <label
                  htmlFor="revoke-reason-input"
                  className="block text-xs font-semibold uppercase tracking-[0.14em] text-rose-900"
                >
                  Reason for Revocation <span className="text-rose-600">*</span>
                </label>
                <p className="mt-1 text-xs text-rose-800">
                  Revocation is permanent. The certificate record and public QR
                  verification history will be preserved as REVOKED.
                </p>
              </div>

              <textarea
                id="revoke-reason-input"
                rows={3}
                value={revokeReason}
                onChange={(e) => {
                  setRevokeReason(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                placeholder="Enter why this certificate is being revoked..."
                className="w-full rounded-xl border border-rose-200 bg-white px-3.5 py-2.5 text-sm text-[#171714] placeholder:text-[#9A8E7D] focus:border-rose-400 focus:outline-none"
              />

              {validationError && (
                <p
                  role="alert"
                  className="text-xs font-semibold text-rose-700"
                >
                  {validationError}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowRevokeForm(false);
                    setValidationError(null);
                  }}
                  disabled={revoking}
                  className="rounded-xl border border-[#DFD2BE] bg-white px-3.5 py-2 text-xs font-semibold text-[#171714]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleOpenConfirmation}
                  disabled={revoking || !revokeReason.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-55"
                >
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Continue to Confirm
                </button>
              </div>
            </div>
          )}

          {/* Inline File / PDF Preview */}
          <div className="overflow-hidden rounded-2xl border border-[#DFD2BE] bg-[#F5F0E8]">
            {isImage ? (
              <div className="flex justify-center p-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={fileUrl}
                  alt={certificate.courseTitle}
                  className="max-h-[48vh] w-auto rounded-lg object-contain"
                />
              </div>
            ) : (
              <iframe
                src={fileUrl}
                title={`Preview ${certificate.certificateNumber}`}
                className="h-[48vh] w-full"
              />
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EFE6D8] bg-[#FAF5ED] px-6 py-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className="inline-flex items-center gap-2 rounded-xl bg-[#171714] px-4 py-2.5 text-xs font-semibold text-[#FAF5ED] transition hover:bg-[#C5A052] hover:text-[#171714] disabled:opacity-60"
            >
              {downloading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Downloading...
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  Download
                </>
              )}
            </button>

            {isActive && !showRevokeForm && (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setValidationError(null);
                  setShowRevokeForm(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
              >
                <ShieldAlert className="h-4 w-4" />
                Revoke Certificate
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#DFD2BE] bg-white px-4 py-2.5 text-xs font-semibold text-[#171714] transition hover:bg-[#EFE4CE]"
          >
            Close
          </button>
        </div>

        {/* Explicit Revocation Confirmation Dialog */}
        {confirmDialogOpen && (
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-[#171714]/65 p-4 backdrop-blur-sm"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="revoke-confirm-title"
          >
            <div className="w-full max-w-md space-y-4 rounded-[22px] border border-rose-200 bg-[#FFFCF8] p-6 shadow-2xl">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-700">
                  <ShieldAlert className="h-5 w-5" />
                </div>
                <div>
                  <h3
                    id="revoke-confirm-title"
                    className="font-serif text-xl font-semibold text-[#171714]"
                  >
                    Confirm Certificate Revocation
                  </h3>
                  <p className="text-xs text-[#6B6255]">
                    This action marks the certificate as permanently revoked.
                  </p>
                </div>
              </div>

              <div className="space-y-2.5 rounded-xl border border-[#EFE6D8] bg-[#FAF5ED] p-3.5 text-xs">
                <div>
                  <span className="font-semibold uppercase tracking-wider text-[#9A742B]">
                    Certificate Number:{" "}
                  </span>
                  <span className="font-mono font-semibold text-[#171714]">
                    {certificate.certificateNumber}
                  </span>
                </div>
                <div>
                  <p className="font-semibold uppercase tracking-wider text-[#9A742B]">
                    Reason for Revocation
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-[#171714]">
                    {revokeReason.trim()}
                  </p>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
                >
                  {error}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmDialogOpen(false)}
                  disabled={revoking}
                  className="rounded-xl border border-[#DFD2BE] bg-white px-4 py-2 text-xs font-semibold text-[#171714] transition hover:bg-[#EFE4CE] disabled:opacity-50"
                >
                  Back to Edit
                </button>
                <button
                  type="button"
                  onClick={handleConfirmRevoke}
                  disabled={revoking}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {revoking ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Revoking...
                    </>
                  ) : (
                    "Confirm Revoke"
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
