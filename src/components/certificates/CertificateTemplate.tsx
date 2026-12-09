import Image from "next/image";
import styles from "./CertificateTemplate.module.css";
import { QRCodeSVG } from "qrcode.react";

type CertificateTemplateProps = {
  studentName?: string;
  courseTitle?: string;
  completionDate?: string;
  certificateId?: string;
  verificationUrl?: string;
};

export default function CertificateTemplate({
  studentName = "Student Name",
  courseTitle = "Professional Hair Styling",
  completionDate = "December 1, 2026",
  certificateId = "KBC-2026-000001",
  verificationUrl,
}: CertificateTemplateProps) {
  return (
    <div className={styles.wrapper}>
      <article className={styles.certificate}>
        {/* Decorative border */}
        <div className={styles.outerFrame} />
        <div className={styles.innerFrame} />

        {/* Luxury side panel */}
        <aside className={styles.sidePanel}>
          <div className={styles.sideBorder} />

          <div className={styles.logoBox}>
            <Image
              src="/api/public/academy-logo"
              alt="KBC Salon Academy logo"
              width={200}
              height={130}
              className={styles.logo}
              priority
            />
          </div>

          <div className={styles.sideDivider}>
            <span>✦</span>
          </div>

          <p className={styles.sideTitle}>THE ART</p>
          <p className={styles.sideTitle}>OF BEAUTY</p>

          <div className={styles.sideDecor}>❧</div>

          <p className={styles.sideQuote}>
            Learn
            <br />
            Create
            <br />
            Inspire
          </p>

          <div className={styles.sideBottom}>
            <span>KBC</span>
            <span className={styles.sideDot}>✦</span>
            <span>SALON ACADEMY</span>
          </div>
        </aside>

        {/* Main certificate */}
        <section className={styles.main}>
          <div className={styles.topLabel}>
            <span className={styles.topLine} />
            <span>ACADEMY OF BEAUTY & PROFESSIONAL ARTS</span>
            <span className={styles.topLine} />
          </div>

          <div className={styles.heading}>
            <p className={styles.headingSmall}>HONOURING YOUR ACHIEVEMENT</p>
            <h1>Certificate</h1>
            <p className={styles.headingSub}>OF PROFESSIONAL COMPLETION</p>
          </div>

          <div className={styles.award}>
            <p className={styles.awarded}>
              This distinction is proudly awarded to
            </p>

            <h2 className={styles.studentName}>{studentName}</h2>

            <div className={styles.nameLine}>
              <span />
              <i>✦</i>
              <span />
            </div>

            <p className={styles.completed}>
              for completing the professional academy course
            </p>

            <h3 className={styles.courseTitle}>{courseTitle}</h3>

            <p className={styles.message}>
              With appreciation for your passion, dedication and artistry
              <br />
              in the pursuit of beauty and excellence.
            </p>
          </div>

          <div className={styles.footer}>
            <div className={styles.footerItem}>
              <div className={styles.signatureLine} />
              <p>Director</p>
            </div>

            <div className={styles.footerCenter}>
              <span>COMPLETION DATE</span>
              <p>{completionDate}</p>
            </div>

            <div className={styles.footerItem}>
              <div className={styles.signatureLine} />
              <p>Instructor</p>
            </div>
          </div>

          {verificationUrl && (
            <div className={styles.qrBlock}>
              <QRCodeSVG
                value={verificationUrl}
                size={44}
                fgColor="#121414"
                level="M"
              />
              <span className={styles.qrLabel}>VERIFY</span>
            </div>
          )}

          <div className={styles.bottomMeta}>
            <span> CERTIFICATE NO. {certificateId}</span>
            <span className={styles.bottomOrnament}>✦</span>
            <span> KBC SALON ACADEMY</span>
          </div>

          {/* Decorative botanical corner */}
          <div className={styles.cornerDecor}>❧</div>
        </section>
      </article>
    </div>
  );
}
