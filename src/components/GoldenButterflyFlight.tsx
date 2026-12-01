"use client";
 
const butterflies = [
  "kbc-butterfly-one",
  "kbc-butterfly-two",
  "kbc-butterfly-three",
  "kbc-butterfly-four",
  "kbc-butterfly-five",
  "kbc-butterfly-six",
  "kbc-butterfly-seven",
  "kbc-butterfly-eight",
];
 
function GoldenButterfly() {
  return (
    <svg
      viewBox="0 0 120 110"
      className="kbc-golden-butterfly-art"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="kbcWingGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFF8C9" />
          <stop offset="35%" stopColor="#F8D978" />
          <stop offset="70%" stopColor="#C58A28" />
          <stop offset="100%" stopColor="#FFF0A3" />
        </linearGradient>
 
        <radialGradient id="kbcWingLight">
          <stop offset="0%" stopColor="#FFF8C9" stopOpacity="0.75" />
          <stop offset="100%" stopColor="#E9AD35" stopOpacity="0.12" />
        </radialGradient>
 
        <filter id="kbcButterflyGlow" x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="2.2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
 
      {/* LEFT WINGS */}
      <g className="kbc-butterfly-wing kbc-butterfly-wing-left">
        {/* Upper wing */}
        <path
          d="M60 49 C48 28 30 5 13 9 C-2 13 5 38 15 54 C25 68 42 66 60 55 Z"
          fill="url(#kbcWingLight)"
          stroke="url(#kbcWingGold)"
          strokeWidth="1.5"
          filter="url(#kbcButterflyGlow)"
        />
 
        {/* Lower wing */}
        <path
          d="M59 53 C43 57 24 59 15 76 C7 91 20 103 33 96 C46 90 54 72 60 59 Z"
          fill="url(#kbcWingLight)"
          stroke="url(#kbcWingGold)"
          strokeWidth="1.4"
          filter="url(#kbcButterflyGlow)"
        />
 
        {/* Upper wing veins */}
        <g className="kbc-butterfly-veins">
          <path d="M58 49 C42 34 26 17 11 13" />
          <path d="M56 51 C39 43 23 34 9 29" />
          <path d="M54 53 C37 51 23 47 15 43" />
          <path d="M43 39 C40 28 32 18 25 12" />
          <path d="M31 26 C28 37 29 49 36 60" />
          <path d="M17 15 C17 30 22 45 33 58" />
          <path d="M48 45 C43 30 43 19 42 14" />
        </g>
 
        {/* Lower wing veins */}
        <g className="kbc-butterfly-veins">
          <path d="M58 56 C41 65 26 78 19 91" />
          <path d="M56 57 C42 72 35 87 32 97" />
          <path d="M53 59 C44 67 40 77 42 88" />
          <path d="M27 67 C34 72 44 76 52 75" />
          <path d="M16 78 C28 82 39 83 49 81" />
        </g>
 
        <path
          d="M11 17 C17 13 24 16 28 22 M14 84 C20 78 26 78 31 81"
          fill="none"
          stroke="#FFF3B0"
          strokeWidth="1.2"
          opacity=".9"
        />
      </g>
 
      {/* RIGHT WINGS */}
      <g className="kbc-butterfly-wing kbc-butterfly-wing-right">
        {/* Upper wing */}
        <path
          d="M60 49 C72 28 90 5 107 9 C122 13 115 38 105 54 C95 68 78 66 60 55 Z"
          fill="url(#kbcWingLight)"
          stroke="url(#kbcWingGold)"
          strokeWidth="1.5"
          filter="url(#kbcButterflyGlow)"
        />
 
        {/* Lower wing */}
        <path
          d="M61 53 C77 57 96 59 105 76 C113 91 100 103 87 96 C74 90 66 72 60 59 Z"
          fill="url(#kbcWingLight)"
          stroke="url(#kbcWingGold)"
          strokeWidth="1.4"
          filter="url(#kbcButterflyGlow)"
        />
 
        {/* Upper wing veins */}
        <g className="kbc-butterfly-veins">
          <path d="M62 49 C78 34 94 17 109 13" />
          <path d="M64 51 C81 43 97 34 111 29" />
          <path d="M66 53 C83 51 97 47 105 43" />
          <path d="M77 39 C80 28 88 18 95 12" />
          <path d="M89 26 C92 37 91 49 84 60" />
          <path d="M103 15 C103 30 98 45 87 58" />
          <path d="M72 45 C77 30 77 19 78 14" />
        </g>
 
        {/* Lower wing veins */}
        <g className="kbc-butterfly-veins">
          <path d="M62 56 C79 65 94 78 101 91" />
          <path d="M64 57 C78 72 85 87 88 97" />
          <path d="M67 59 C76 67 80 77 78 88" />
          <path d="M93 67 C86 72 76 76 68 75" />
          <path d="M104 78 C92 82 81 83 71 81" />
        </g>
 
        <path
          d="M109 17 C103 13 96 16 92 22 M106 84 C100 78 94 78 89 81"
          fill="none"
          stroke="#FFF3B0"
          strokeWidth="1.2"
          opacity=".9"
        />
      </g>
 
      {/* BODY AND ANTENNAE */}
      <g filter="url(#kbcButterflyGlow)">
        <path
          d="M59 39 C54 28 48 20 42 17"
          fill="none"
          stroke="#FFE99A"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <path
          d="M61 39 C66 28 72 20 78 17"
          fill="none"
          stroke="#FFE99A"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <circle cx="42" cy="17" r="1.5" fill="#FFF4BC" />
        <circle cx="78" cy="17" r="1.5" fill="#FFF4BC" />
 
        <ellipse cx="60" cy="44" rx="3.5" ry="5" fill="#FFF2A7" />
        <path
          d="M60 48 C56 58 57 75 60 88 C63 75 64 58 60 48 Z"
          fill="url(#kbcWingGold)"
          stroke="#FFF0A0"
          strokeWidth="1"
        />
        <path
          d="M57 55 L52 62 M63 55 L68 62 M58 68 L53 75 M62 68 L67 75"
          fill="none"
          stroke="#FFE99A"
          strokeWidth="1"
          strokeLinecap="round"
        />
      </g>
 
      {/* GOLDEN SPARKLES */}
      <g className="kbc-butterfly-sparkles" fill="#FFF3B0">
        <circle cx="18" cy="35" r="1.2" />
        <circle cx="32" cy="58" r="1" />
        <circle cx="24" cy="82" r="1.3" />
        <circle cx="102" cy="35" r="1.2" />
        <circle cx="88" cy="58" r="1" />
        <circle cx="96" cy="82" r="1.3" />
        <circle cx="60" cy="25" r="1.3" />
        <circle cx="60" cy="99" r="1" />
      </g>
    </svg>
  );
}
 
export default function GoldenButterflyFlight() {
  return (
    <div className="kbc-butterfly-flight" aria-hidden="true">
      {butterflies.map((className) => (
        <div className={`kbc-flying-butterfly ${className}`} key={className}>
          <GoldenButterfly />
          <span className="kbc-butterfly-trail" />
        </div>
      ))}
 
      <div className="kbc-butterfly-dust">
        {Array.from({ length: 24 }).map((_, index) => (
          <span
            key={index}
            style={{
              left: `${(index * 41 + 7) % 100}%`,
              top: `${(index * 29 + 13) % 100}%`,
              animationDelay: `${(index % 8) * -0.7}s`,
              animationDuration: `${3 + (index % 5)}s`,
            }}
          />
        ))}
      </div>
    </div>
  );
}