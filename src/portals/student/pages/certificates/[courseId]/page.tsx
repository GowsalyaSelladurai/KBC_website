import { prisma } from "@/shared/services/prisma";
import { getUser } from "@/shared/services/auth";
import { redirect, notFound } from "next/navigation";
import CertificateTemplate from "@/portals/student/components/certificates/CertificateTemplate";
import DownloadCertificateButton from "@/portals/student/components/certificates/DownloadCertificateButton";

export const dynamic = "force-dynamic";

type PageProps = {
  params: { courseId: string };
};

export default async function StudentCertificatePage({ params }: PageProps) {
  const user = await getUser();

  if (!user) {
    redirect("/login");
  }

  if (user.role === "admin") {
    redirect("/admin");
  }

  const userId = Number(user.id);
  const courseId = Number(params.courseId);

  if (
    !Number.isSafeInteger(userId) ||
    userId <= 0 ||
    !Number.isSafeInteger(courseId) ||
    courseId <= 0
  ) {
    notFound();
  }

  const certificate = await prisma.certificate.findFirst({
    where: {
      userId,
      courseId,
    },
    orderBy: {
      issuedAt: "desc",
    },
    select: {
      id: true,
      issuanceSource: true,
      certificateNumber: true,
      studentName: true,
      courseTitle: true,
      issuedAt: true,
      verificationToken: true,
      status: true,
      revokedAt: true,
      revokeReason: true,
    },
  });

  if (!certificate) {
    return (
      <main
        style={{
          minHeight: "100vh",
          background: "#FAF5ED",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          padding: "24px",
        }}
      >
        <section
          style={{
            width: "100%",
            maxWidth: "480px",
            padding: "40px",
            textAlign: "center",
            background: "#FFFFFF",
            border: "1px solid #E8D8C5",
            borderRadius: "16px",
          }}
        >
          <h1 style={{ color: "#121414", fontSize: "26px" }}>
            Certificate Not Available
          </h1>

          <p style={{ color: "#77746D", lineHeight: 1.7 }}>
            Your certificate has not been issued for this course yet.
            Complete all eligible lessons to receive your certificate.
          </p>

          <a
            href={`/learn/${courseId}`}
            style={{
              display: "inline-block",
              marginTop: "20px",
              padding: "12px 24px",
              background: "#121414",
              color: "#FAF5ED",
              borderRadius: "8px",
              textDecoration: "none",
            }}
          >
            Continue Course
          </a>

          <div style={{ marginTop: "20px" }}>
            <a
              href="/student"
              style={{ color: "#9A7B45", textDecoration: "none" }}
            >
              Back to Dashboard
            </a>
          </div>
        </section>
      </main>
    );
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
      <main
        style={{
          minHeight: "100vh",
          background: "#F7F1E8",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          padding: "24px",
        }}
      >
        <section
          style={{
            width: "100%",
            maxWidth: "520px",
            padding: "40px",
            textAlign: "center",
            background: "#FFFFFF",
            border: "1px solid #FECDD3",
            borderRadius: "20px",
            boxShadow: "0 14px 36px rgba(23, 23, 20, 0.06)",
          }}
        >
          <span
            style={{
              display: "inline-block",
              padding: "4px 12px",
              borderRadius: "9999px",
              background: "#FFF1F2",
              border: "1px solid #FECDD3",
              color: "#BE123C",
              fontSize: "12px",
              fontWeight: 700,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
            }}
          >
            Certificate Revoked
          </span>

          <h1
            style={{
              color: "#171714",
              fontSize: "26px",
              marginTop: "14px",
              fontWeight: 600,
            }}
          >
            {certificate.courseTitle}
          </h1>

          <p style={{ color: "#6B6255", lineHeight: 1.7, marginTop: "10px" }}>
            Certificate <strong>{certificate.certificateNumber}</strong> is no
            longer active and cannot be printed or presented as valid
            {revokedDate ? ` (revoked on ${revokedDate})` : ""}.
          </p>

          {certificate.revokeReason && (
            <p
              style={{
                marginTop: "12px",
                padding: "12px 14px",
                background: "#FFF1F2",
                borderRadius: "10px",
                color: "#9F1239",
                fontSize: "13px",
              }}
            >
              Reason: {certificate.revokeReason}
            </p>
          )}

          <div
            style={{
              marginTop: "24px",
              display: "flex",
              justifyContent: "center",
              gap: "12px",
              flexWrap: "wrap",
            }}
          >
            <a
              href="/student/certificates"
              style={{
                display: "inline-block",
                padding: "11px 22px",
                background: "#171714",
                color: "#F7F1E8",
                borderRadius: "10px",
                textDecoration: "none",
                fontSize: "13px",
                fontWeight: 600,
              }}
            >
              My Certificates
            </a>
            <a
              href="/student"
              style={{
                display: "inline-block",
                padding: "11px 22px",
                background: "#FAF5ED",
                border: "1px solid #C5A052",
                color: "#171714",
                borderRadius: "10px",
                textDecoration: "none",
                fontSize: "13px",
                fontWeight: 600,
              }}
            >
              Back to Dashboard
            </a>
          </div>
        </section>
      </main>
    );
  }

  if (certificate.issuanceSource === "MANUAL_UPLOADED") {
    redirect(`/student/certificates/view/${certificate.id}`);
  }

  const completionDate = new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(certificate.issuedAt);

  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  const verificationUrl = `${baseUrl.replace(/\/$/, "")}/verify/${certificate.verificationToken}`;

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#FAF5ED",
        padding: "24px 16px",
      }}
    >
      <div
        className="print:hidden"
        style={{
          maxWidth: "1200px",
          margin: "0 auto 24px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "16px",
          flexWrap: "wrap",
        }}
      >
        <a
          href="/student"
          style={{
            color: "#121414",
            textDecoration: "none",
            fontSize: "14px",
            fontWeight: 600,
          }}
        >
          ← Back to Dashboard
        </a>

        <DownloadCertificateButton
          certificateId={certificate.id}
          certificateNumber={certificate.certificateNumber}
        />
      </div>

      <CertificateTemplate
        studentName={certificate.studentName}
        courseTitle={certificate.courseTitle}
        completionDate={completionDate}
        certificateId={certificate.certificateNumber}
        verificationUrl={verificationUrl}
      />
    </main>
  );
}