"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { triggerCertificateDownloadById } from "@/portals/student/services/certificates/downloadCertificateClient";

type DownloadCertificateButtonProps = {
  certificateId: number;
  certificateNumber: string;
};

export default function DownloadCertificateButton({
  certificateId,
  certificateNumber,
}: DownloadCertificateButtonProps) {
  const [isDownloading, setIsDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDownload = async () => {
    if (isDownloading) return;
    setIsDownloading(true);
    setError(null);

    try {
      await triggerCertificateDownloadById(certificateId, certificateNumber);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to download certificate."
      );
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="print:hidden flex flex-col items-end gap-1.5">
      <button
        type="button"
        onClick={handleDownload}
        disabled={isDownloading}
        style={{
          background: "#121414",
          color: "#FAF5ED",
          border: "1px solid #C9A45C",
          padding: "12px 24px",
          borderRadius: "8px",
          fontSize: "14px",
          fontWeight: 600,
          cursor: isDownloading ? "not-allowed" : "pointer",
          opacity: isDownloading ? 0.7 : 1,
          display: "inline-flex",
          alignItems: "center",
          gap: "8px",
        }}
      >
        {isDownloading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Preparing Download...
          </>
        ) : (
          <>
            <Download className="h-4 w-4" />
            Download Certificate
          </>
        )}
      </button>

      {error && (
        <p role="alert" style={{ color: "#BE123C", fontSize: "12px", margin: 0 }}>
          {error}
        </p>
      )}
    </div>
  );
}
