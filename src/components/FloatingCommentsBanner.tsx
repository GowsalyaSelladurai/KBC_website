
"use client";

import { useEffect, useRef, useState } from "react";

const comments = [
  { text: "Loved every makeup lesson!", initial: "S", left: "5%", delay: "0s", duration: "12s" },
  { text: "I feel more confident now!", initial: "P", left: "25%", delay: "3s", duration: "14s" },
  { text: "Beautifully explained techniques!", initial: "A", left: "48%", delay: "1s", duration: "13s" },
  { text: "Amazing learning experience!", initial: "M", left: "72%", delay: "5s", duration: "15s" },
  { text: "My dream skill starts here!", initial: "K", left: "87%", delay: "2s", duration: "12s" },
  { text: "The best beauty classes!", initial: "R", left: "15%", delay: "7s", duration: "15s" },
  { text: "I learned so much!", initial: "D", left: "60%", delay: "6s", duration: "13s" },
  { text: "Thank you, KBC Academy!", initial: "N", left: "38%", delay: "9s", duration: "14s" },
];

export default function FloatingCommentsBanner() {
  const sectionRef = useRef<HTMLElement>(null);
  const wasVisible = useRef(false);

  const [isVisible, setIsVisible] = useState(false);
  const [animationKey, setAnimationKey] = useState(0);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          if (!wasVisible.current) {
            setAnimationKey((previous) => previous + 1);
          }

          wasVisible.current = true;
          setIsVisible(true);
        } else {
          wasVisible.current = false;
          setIsVisible(false);
        }
      },
      { threshold: 0.2 }
    );

    observer.observe(section);

    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={sectionRef}
      className="kbc-comments-section"
      aria-label="KBC student comments"
    >
      {/* Background animation */}
      <div
        key={animationKey}
        className={`kbc-comments-animation ${
          isVisible ? "kbc-comments-active" : ""
        }`}
        aria-hidden="true"
      >
        <div className="kbc-gold-particles">
          {Array.from({ length: 35 }).map((_, index) => (
            <span
              key={index}
              className="kbc-particle"
              style={{
                left: `${(index * 37) % 100}%`,
                top: `${(index * 23) % 100}%`,
                animationDelay: `${(index % 8) * 0.45}s`,
                animationDuration: `${3 + (index % 5)}s`,
              }}
            />
          ))}
        </div>

        {/* Vertical floating comments */}
        {comments.map((comment, index) => (
          <div
            key={`${animationKey}-${index}`}
            className="kbc-floating-comment"
            style={
              {
                left: comment.left,
                "--comment-delay": comment.delay,
                "--comment-duration": comment.duration,
              } as React.CSSProperties
            }
          >
            <span className="kbc-comment-avatar">
              {comment.initial}
            </span>
            <span className="kbc-comment-text">
              {comment.text}
            </span>
            <span className="kbc-comment-heart">♥</span>
          </div>
        ))}
      </div>

      {/* ANIMATED CENTER BANNER */}
      <div
        className={`kbc-comments-content ${
          isVisible ? "kbc-banner-active" : ""
        }`}
      >
        <div className="kbc-banner-top-decoration">
          <span>✦</span>
          <span className="kbc-banner-label">
            kavyas beauty centres
          </span>
          <span>✦</span>
        </div>

        <div className="kbc-banner-heading">
          <h2>
            REAL LEARNING.
            <br />
            <span>REAL CONFIDENCE.</span>
          </h2>
        </div>

        <div className="kbc-comments-divider">
          <span />
          <span className="kbc-comments-star">✦</span>
          <span />
        </div>

        <p className="kbc-banner-subtitle">
          A little love from our students
        </p>

        <div className="kbc-banner-bottom-decoration">
          <span>✧</span>
          <span>✦</span>
          <span>✧</span>
        </div>

        {/* Animated light reflection */}
        <div className="kbc-banner-shine" />
      </div>

      <style jsx global>{`
        .kbc-comments-section {
          position: relative;
          isolation: isolate;
          width: 100%;
          min-height: 540px;
          overflow: hidden;
          display: flex;
          align-items: center;
          justify-content: center;
          background:
            radial-gradient(
              ellipse at 50% 50%,
              rgba(151, 103, 35, 0.17),
              transparent 60%
            ),
            linear-gradient(
              135deg,
              #080807 0%,
              #17130d 50%,
              #080807 100%
            );
          border-top: 1px solid rgba(201, 164, 92, 0.35);
          border-bottom: 1px solid rgba(201, 164, 92, 0.35);
        }

        /* BACKGROUND PARTICLES */

        .kbc-comments-animation {
          position: absolute;
          inset: 0;
          z-index: 4;
          overflow: hidden;
          pointer-events: none;
          opacity: 0;
          visibility: hidden;
          transition: opacity 0.7s ease, visibility 0.7s ease;
        }

        .kbc-comments-animation.kbc-comments-active {
          opacity: 1;
          visibility: visible;
        }

        .kbc-gold-particles {
          position: absolute;
          inset: 0;
        }

        .kbc-particle {
          position: absolute;
          width: 3px;
          height: 3px;
          border-radius: 50%;
          background: #e8c77e;
          box-shadow:
            0 0 6px #e8c77e,
            0 0 14px rgba(201, 164, 92, 0.8);
          opacity: 0;
        }

        .kbc-comments-active .kbc-particle {
          animation: kbcParticleGlow 4s ease-in-out infinite;
        }

        @keyframes kbcParticleGlow {
          0%, 100% {
            opacity: 0.15;
            transform: scale(0.7);
          }
          50% {
            opacity: 1;
            transform: scale(1.8);
          }
        }

        /* FLOATING COMMENTS */

        .kbc-floating-comment {
          position: absolute;
          bottom: -100px;
          display: flex;
          align-items: center;
          gap: 9px;
          width: max-content;
          max-width: min(290px, 82vw);
          padding: 10px 15px 10px 10px;
          border: 1px solid rgba(218, 177, 99, 0.85);
          border-radius: 50px;
          background: rgba(18, 17, 14, 0.88);
          color: #fff5df;
          box-shadow:
            0 0 12px rgba(201, 164, 92, 0.18),
            inset 0 0 12px rgba(201, 164, 92, 0.06);
          opacity: 0;
          white-space: nowrap;
          backdrop-filter: blur(8px);
        }

        .kbc-comments-active .kbc-floating-comment {
          animation: kbcCommentRise var(--comment-duration) linear
            var(--comment-delay) infinite;
        }

        @keyframes kbcCommentRise {
          0% {
            transform: translateY(0) scale(0.88);
            opacity: 0;
          }
          8% {
            opacity: 1;
            transform: translateY(-60px) scale(1);
          }
          75% {
            opacity: 0.95;
          }
          100% {
            transform: translateY(-700px) scale(0.92);
            opacity: 0;
          }
        }

        .kbc-comment-avatar {
          flex-shrink: 0;
          width: 29px;
          height: 29px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 50%;
          color: #1b1409;
          font-size: 12px;
          font-weight: 800;
          background: linear-gradient(
            135deg,
            #fff1c8,
            #c9a45c,
            #8e682d
          );
          border: 1px solid #f3d99d;
        }

        .kbc-comment-text {
          overflow: hidden;
          text-overflow: ellipsis;
          font-size: 13px;
          font-weight: 500;
        }

        .kbc-comment-heart {
          color: #e5bd70;
          font-size: 15px;
        }

        /* NEW ANIMATED CENTER BANNER */

        .kbc-comments-content {
          position: relative;
          z-index: 3;
          isolation: isolate;
          overflow: hidden;
          width: min(90%, 760px);
          padding: 38px 20px 34px;
          text-align: center;

          background: linear-gradient(
            110deg,
            #d2ae68 0%,
            #fff4d5 18%,
            #f4e4b9 48%,
            #fff8e5 75%,
            #c49a50 100%
          );

          border: 1px solid #f6dfaa;

          box-shadow:
            0 0 18px rgba(201, 164, 92, 0.25),
            0 0 45px rgba(201, 164, 92, 0.12);

          opacity: 0;
          transform: translateY(35px) scale(0.94);
          filter: blur(5px);

          transition:
            opacity 1s ease,
            transform 1.1s cubic-bezier(0.2, 0.8, 0.2, 1),
            filter 1s ease;
        }

        .kbc-comments-content::before {
          content: "";
          position: absolute;
          inset: 5px;
          border: 1px solid rgba(151, 103, 35, 0.35);
          pointer-events: none;
          z-index: -1;
        }

        .kbc-comments-content::after {
          content: "";
          position: absolute;
          inset: -2px;
          border-top: 2px solid rgba(255, 255, 255, 0.9);
          border-bottom: 2px solid rgba(201, 164, 92, 0.7);
          opacity: 0;
          pointer-events: none;
        }

        .kbc-comments-content.kbc-banner-active {
          opacity: 1;
          transform: translateY(0) scale(1);
          filter: blur(0);
          animation: kbcBannerGlow 4s ease-in-out 1.2s infinite;
        }

        .kbc-comments-content.kbc-banner-active::after {
          animation: kbcBorderShine 3s ease-in-out 1.5s infinite;
        }

        @keyframes kbcBannerGlow {
          0%, 100% {
            box-shadow:
              0 0 18px rgba(201, 164, 92, 0.25),
              0 0 45px rgba(201, 164, 92, 0.12);
          }
          50% {
            box-shadow:
              0 0 28px rgba(255, 218, 145, 0.48),
              0 0 70px rgba(201, 164, 92, 0.25);
          }
        }

        @keyframes kbcBorderShine {
          0%, 100% {
            opacity: 0.1;
          }
          50% {
            opacity: 0.9;
          }
        }

        /* GOLDEN LIGHT SWEEP */

        .kbc-banner-shine {
          position: absolute;
          top: -40%;
          left: -45%;
          width: 30%;
          height: 180%;
          background: linear-gradient(
            90deg,
            transparent,
            rgba(255, 255, 255, 0.15),
            rgba(255, 255, 255, 0.75),
            rgba(255, 255, 255, 0.15),
            transparent
          );
          transform: rotate(18deg);
          filter: blur(5px);
          opacity: 0;
          pointer-events: none;
        }

        .kbc-banner-active .kbc-banner-shine {
          animation: kbcLightSweep 5s ease-in-out 1.2s infinite;
        }

        @keyframes kbcLightSweep {
          0% {
            left: -45%;
            opacity: 0;
          }
          15% {
            opacity: 0.8;
          }
          45% {
            left: 115%;
            opacity: 0.6;
          }
          50%, 100% {
            left: 115%;
            opacity: 0;
          }
        }

        /* CENTER TEXT */

        .kbc-banner-top-decoration {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 13px;
          margin-bottom: 15px;
          color: #966d30;
          font-size: 13px;
          opacity: 0;
          transform: translateY(12px);
        }

        .kbc-banner-active .kbc-banner-top-decoration {
          animation: kbcTextReveal 0.8s ease 0.5s forwards;
        }

        .kbc-banner-label {
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 4px;
        }

        .kbc-banner-heading h2 {
          margin: 0;
          color: #17130c;
          font-family: Georgia, serif;
          font-size: clamp(25px, 4vw, 43px);
          line-height: 1.2;
          font-weight: 700;
          opacity: 0;
          transform: translateY(18px);
        }

        .kbc-banner-active .kbc-banner-heading h2 {
          animation: kbcTextReveal 1s ease 0.8s forwards;
        }

        .kbc-banner-heading h2 span {
          display: inline-block;
          color: #8a642d;
          text-shadow: 0 1px 0 rgba(255, 255, 255, 0.5);
        }

        .kbc-comments-divider {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 14px;
          margin: 17px auto 9px;
          opacity: 0;
        }

        .kbc-banner-active .kbc-comments-divider {
          animation: kbcTextReveal 0.8s ease 1.1s forwards;
        }

        .kbc-comments-divider span:not(.kbc-comments-star) {
          width: 48px;
          height: 1px;
          background: #9c7537;
        }

        .kbc-comments-star {
          color: #986c2d;
          font-size: 18px;
          animation: kbcStarPulse 2s ease-in-out infinite;
        }

        @keyframes kbcStarPulse {
          0%, 100% {
            transform: scale(1);
            opacity: 0.7;
          }
          50% {
            transform: scale(1.4);
            opacity: 1;
          }
        }

        .kbc-banner-subtitle {
          margin: 0;
          color: #59401d;
          font-family: Georgia, serif;
          font-size: 18px;
          font-style: italic;
          opacity: 0;
          transform: translateY(10px);
        }

        .kbc-banner-active .kbc-banner-subtitle {
          animation: kbcTextReveal 0.8s ease 1.3s forwards;
        }

        @keyframes kbcTextReveal {
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .kbc-banner-bottom-decoration {
          display: flex;
          justify-content: center;
          align-items: center;
          gap: 16px;
          margin-top: 16px;
          color: #a47b3d;
          font-size: 13px;
          opacity: 0;
        }

        .kbc-banner-active .kbc-banner-bottom-decoration {
          animation: kbcTextReveal 0.8s ease 1.5s forwards;
        }

        /* MOBILE */

        @media (max-width: 640px) {
          .kbc-comments-section {
            min-height: 470px;
          }

          .kbc-comments-content {
            width: 94%;
            padding: 30px 12px;
          }

          .kbc-banner-label {
            font-size: 9px;
            letter-spacing: 3px;
          }

          .kbc-floating-comment {
            max-width: 245px;
            padding: 8px 11px 8px 8px;
          }

          .kbc-comment-text {
            font-size: 11px;
          }

          .kbc-comment-avatar {
            width: 25px;
            height: 25px;
          }

          .kbc-banner-subtitle {
            font-size: 15px;
          }
        }

        /* ACCESSIBILITY */

        @media (prefers-reduced-motion: reduce) {
          .kbc-comments-content,
          .kbc-comments-content *,
          .kbc-comments-animation * {
            animation: none !important;
            transition: none !important;
          }

          .kbc-comments-content {
            opacity: 1;
            transform: none;
            filter: none;
          }

          .kbc-banner-top-decoration,
          .kbc-banner-heading h2,
          .kbc-comments-divider,
          .kbc-banner-subtitle,
          .kbc-banner-bottom-decoration {
            opacity: 1;
            transform: none;
          }
        }
      `}</style>
    </section>
  );
}
