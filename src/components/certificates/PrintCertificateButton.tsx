"use client";

export default function PrintCertificateButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="print:hidden"
      style={{
        background: "#121414",
        color: "#FAF5ED",
        border: "1px solid #C9A45C",
        padding: "12px 24px",
        borderRadius: "8px",
        fontSize: "14px",
        fontWeight: 600,
        cursor: "pointer",
      }}
    >
      Print / Save as PDF
    </button>
  );
}