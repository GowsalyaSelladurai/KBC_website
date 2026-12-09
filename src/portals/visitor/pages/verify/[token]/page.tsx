import { prisma } from "@/shared/services/prisma";

export const dynamic = "force-dynamic";

type PageProps = {
  params: { token: string };
};

export default async function VerifyCertificatePage({ params }: PageProps) {
  const token = params.token;

  const validTokenFormat = /^[a-zA-Z0-9-]{16,128}$/.test(token);

  const certificate = validTokenFormat
    ? await prisma.certificate.findUnique({
        where: { verificationToken: token },
        select: {
          certificateNumber: true,
          studentName: true,
          courseTitle: true,
          issuedAt: true,
          status: true,
          revokedAt: true,
          revokeReason: true,
        },
      })
    : null;

  const verified = certificate?.status === "ACTIVE";
  const revoked = certificate?.status === "REVOKED";
  const formattedDate = certificate
    ? new Intl.DateTimeFormat("en-IN", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      }).format(certificate.issuedAt)
    : null;

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#FAF5ED",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        padding: "24px",
        fontFamily: "Arial, sans-serif",
        color: "#121414",
      }}
    >
      <section
        style={{
          width: "100%",
          maxWidth: "680px",
          background: "#FFFFFF",
          border: "1px solid #E8D8C5",
          borderRadius: "20px",
          padding: "clamp(24px, 5vw, 48px)",
          textAlign: "center",
          boxShadow: "0 15px 45px rgba(18,20,20,0.06)",
        }}
      >
        <div
          style={{
            fontSize: "13px",
            letterSpacing: "4px",
            color: "#9A7B45",
            fontWeight: 700,
            marginBottom: "28px",
          }}
        >
          KBC SALON ACADEMY
        </div>

        <div
          style={{
            width: "76px",
            height: "76px",
            margin: "0 auto 20px",
            borderRadius: "50%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: verified ? "#E8F4E9" : revoked ? "#FFF3E0" : "#FCEAEA",
            color: verified ? "#287A42" : revoked ? "#B45309" : "#B42318",
            fontSize: "36px",
          }}
        >
          {verified ? "✓" : revoked ? "!" : "×"}
        </div>

        <h1
          style={{
            fontSize: "clamp(26px, 5vw, 36px)",
            margin: "0 0 12px",
            fontWeight: 700,
          }}
        >
          {verified
            ? "Certificate Verified"
            : revoked
              ? "Certificate Revoked"
              : "Verification Failed"}
        </h1>

        <p
          style={{
            color: "#77746D",
            fontSize: "15px",
            lineHeight: 1.7,
            marginBottom: "32px",
          }}
        >
          {verified
            ? "This certificate is authentic and currently valid. It has been issued by KBC Salon Academy."
            : revoked
              ? "This certificate was previously issued by KBC Salon Academy but has been revoked. It is no longer valid."
              : "We could not verify this certificate. The verification link may be invalid or the certificate may not exist."}
        </p>

        {certificate && (
          <div
            style={{
              textAlign: "left",
              border: "1px solid #E8D8C5",
              borderRadius: "12px",
              overflow: "hidden",
            }}
          >
            {[
              ["Student Name", certificate.studentName],
              ["Course", certificate.courseTitle],
              ["Certificate Number", certificate.certificateNumber],
              ["Completion / Issue Date", formattedDate!],
            ].map(([label, value]) => (
              <div
                key={label}
                style={{
                  padding: "18px 20px",
                  borderBottom: "1px solid #EEE7DC",
                }}
              >
                <p
                  style={{
                    fontSize: "11px",
                    letterSpacing: "1.5px",
                    color: "#9A7B45",
                    fontWeight: 700,
                    margin: "0 0 7px",
                    textTransform: "uppercase",
                  }}
                >
                  {label}
                </p>

                <p
                  style={{
                    fontSize: "16px",
                    fontWeight: 600,
                    margin: 0,
                    overflowWrap: "anywhere",
                  }}
                >
                  {value}
                </p>
              </div>
            ))}
          </div>
        )}
        {revoked && certificate?.revokeReason && (
          <div
            style={{
              marginTop: "20px",
              padding: "16px",
              background: "#FFF3E0",
              border: "1px solid #F0D5B5",
              borderRadius: "12px",
              textAlign: "left",
            }}
          >
            <p
              style={{
                fontSize: "11px",
                letterSpacing: "1.5px",
                color: "#B45309",
                fontWeight: 700,
                margin: "0 0 7px",
                textTransform: "uppercase",
              }}
            >
              Revocation Reason
            </p>
            <p
              style={{
                fontSize: "15px",
                lineHeight: 1.7,
                margin: 0,
                color: "#78350F",
              }}
            >
              {certificate.revokeReason}
            </p>
          </div>
        )}
        <div
          style={{
            marginTop: "32px",
            fontSize: "12px",
            letterSpacing: "1px",
            color: "#8A7A62",
          }}
        >
          OFFICIAL CERTIFICATE VERIFICATION
        </div>
      </section>
    </main>
  );
}
