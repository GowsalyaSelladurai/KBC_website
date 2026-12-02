import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/auth";
import { redirect, notFound } from "next/navigation";
import CertificateTemplate from "@/components/certificates/CertificateTemplate";
import PrintCertificateButton from "@/components/certificates/PrintCertificateButton";

export const dynamic = "force-dynamic";

type PageProps = {
  params: { courseId: string };
};

export default async function StudentCertificatePage({ params }: PageProps) {
  const user = await getUser();

  if (!user) {
    redirect("/login");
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

  const certificate = await prisma.certificate.findUnique({
    where: {
      userId_courseId: {
        userId,
        courseId,
      },
    },
    select: {
      certificateNumber: true,
      studentName: true,
      courseTitle: true,
      issuedAt: true,
      verificationToken: true,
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

        <PrintCertificateButton />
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