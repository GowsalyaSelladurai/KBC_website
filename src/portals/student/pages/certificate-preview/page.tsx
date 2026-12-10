
import CertificateTemplate from "@/portals/student/components/certificates/CertificateTemplate";

export default function CertificatePreviewPage() {
  const verificationUrl =
    `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/verify/550e8400-e29b-41d4-a716-446655440000`;

  return (
    <main>
      <CertificateTemplate
        studentName="Narmatha T."
        courseTitle="Professional Hair Styling"
        completionDate="December 1, 2026"
        certificateId="KBC-2026-000001"
        verificationUrl={verificationUrl}
      />
    </main>
  );
}
