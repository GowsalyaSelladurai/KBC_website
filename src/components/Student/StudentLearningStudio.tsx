
"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";

type StudentLearningStudioProps = {
  completedLessons: number;
  completedCourses: number;
  totalLessons: number;
};

// Correct Next.js public folder path
const learningVideoSrc = "/videos/learning-studio-banner.mp4";

const goldButton =
  "inline-flex items-center justify-center rounded-xl border border-[#A87932] bg-gradient-to-r from-[#98702E] via-[#C9A45C] to-[#A87932] px-3.5 py-2 text-xs font-bold text-white shadow-[0_6px_18px_rgba(152,112,46,0.22)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_10px_28px_rgba(152,112,46,0.4)] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0";

const softButton =
  "inline-flex items-center justify-center rounded-xl border border-[#D8C49C] bg-white/85 px-3.5 py-2 text-xs font-semibold text-[#786B58] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#A87932] hover:bg-[#F7EACB] hover:text-[#98702E]";

const effect = (index: number) =>
  String((index % 30) + 1).padStart(2, "0");

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

const quizQuestions = [
  {
    question:
      "Which product is commonly used as the first step before applying foundation?",
    options: ["Setting spray", "Primer", "Compact powder", "Highlighter"],
    answer: 1,
    explanation:
      "Primer is generally applied after skincare to prepare the skin for makeup.",
  },
  {
    question: "Which brush is commonly used to blend eyeshadow?",
    options: ["Blending brush", "Fan brush", "Lip brush", "Eyebrow spoolie"],
    answer: 0,
    explanation:
      "A blending brush helps soften eyeshadow edges and create smooth transitions.",
  },
  {
    question: "What is the purpose of a heat protectant during hair styling?",
    options: [
      "To change hair colour",
      "To increase hair length",
      "To help protect hair from heat damage",
      "To remove shampoo",
    ],
    answer: 2,
    explanation:
      "Heat protectants help reduce damage from styling tools such as straighteners and curling irons.",
  },
];

const initialChallenges = [
  {
    id: 1,
    title: "Beauty theory revision",
    description: "Spend 10 minutes revising one beauty lesson.",
    points: 10,
    icon: "📖",
    category: "LEARN",
    glow: "hover:shadow-[0_22px_45px_rgba(91,125,70,0.24)]",
    accent: "from-[#F5F5E8] to-[#E5EACD]",
    glowColor: "rgba(126,151,82,.35)",
  },
  {
    id: 2,
    title: "Practice your technique",
    description: "Practise one makeup or hairstyling technique.",
    points: 20,
    icon: "💄",
    category: "PRACTICE",
    glow: "hover:shadow-[0_22px_45px_rgba(177,104,115,0.25)]",
    accent: "from-[#FBECE8] to-[#F0D5CF]",
    glowColor: "rgba(190,112,120,.32)",
  },
  {
    id: 3,
    title: "Review your learning",
    description: "Revise an earlier lesson and note one key takeaway.",
    points: 15,
    icon: "✨",
    category: "IMPROVE",
    glow: "hover:shadow-[0_22px_45px_rgba(168,121,50,0.25)]",
    accent: "from-[#FFF7E8] to-[#EEDDBB]",
    glowColor: "rgba(201,164,92,.4)",
  },
];

const initialPlannerTasks = [
  { id: 1, title: "Revise today's beauty lesson", time: "9:00 AM", done: false },
  { id: 2, title: "Practise a makeup technique", time: "2:00 PM", done: false },
  { id: 3, title: "Review learning notes", time: "6:00 PM", done: false },
];

const weekDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function StudentLearningStudio({
  completedLessons,
  completedCourses,
  totalLessons,
}: StudentLearningStudioProps) {
  const [challengeDone, setChallengeDone] = useState<number[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [quizFinished, setQuizFinished] = useState(false);

  const [portfolioImages, setPortfolioImages] = useState<
    { id: number; name: string; src: string }[]
  >([]);

  const [streakCheckedIn, setStreakCheckedIn] = useState(false);
  const [plannerTasks, setPlannerTasks] = useState(initialPlannerTasks);
  const [newTask, setNewTask] = useState("");
  const [newTaskTime, setNewTaskTime] = useState("7:00 PM");

  const videoRef = useRef<HTMLVideoElement>(null);
  const videoContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [isMuted, setIsMuted] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [posterUrl, setPosterUrl] = useState<string | undefined>(undefined);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = volume;
    video.muted = isMuted;
  }, [volume, isMuted]);

  useEffect(() => {
    function handleFullscreenChange() {
      setIsFullscreen(Boolean(document.fullscreenElement));
    }

    document.addEventListener("fullscreenchange", handleFullscreenChange);

    return () =>
      document.removeEventListener(
        "fullscreenchange",
        handleFullscreenChange,
      );
  }, []);

  function capturePosterFrame() {
    const video = videoRef.current;

    if (
      !video ||
      posterUrl ||
      video.videoWidth === 0 ||
      video.videoHeight === 0
    ) {
      return;
    }

    try {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      const ctx = canvas.getContext("2d");

      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        setPosterUrl(canvas.toDataURL("image/jpeg", 0.85));
      }
    } catch {
      // Ignore canvas taint/security errors if cross-origin.
    }
  }

  async function togglePlayPause() {
    const video = videoRef.current;

    if (!video || videoError) return;

    if (video.paused) {
      try {
        await video.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    } else {
      video.pause();
      setIsPlaying(false);
    }
  }

  function handleSeek(event: ChangeEvent<HTMLInputElement>) {
    const video = videoRef.current;
    const nextTime = Number(event.target.value);

    setCurrentTime(nextTime);

    if (video && Number.isFinite(nextTime)) {
      video.currentTime = nextTime;
    }
  }

  function handleVolumeChange(event: ChangeEvent<HTMLInputElement>) {
    const nextVolume = Number(event.target.value);

    setVolume(nextVolume);

    if (nextVolume > 0 && isMuted) {
      setIsMuted(false);
    } else if (nextVolume === 0) {
      setIsMuted(true);
    }
  }

  function toggleMute() {
    if (isMuted) {
      setIsMuted(false);
      if (volume === 0) setVolume(0.8);
    } else {
      setIsMuted(true);
    }
  }

  async function toggleFullscreen() {
    const container = videoContainerRef.current;

    if (!container) return;

    try {
      if (!document.fullscreenElement) {
        await container.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen request errors.
    }
  }

  const challengePoints = initialChallenges
    .filter((challenge) => challengeDone.includes(challenge.id))
    .reduce((sum, challenge) => sum + challenge.points, 0);

  const quizScore = quizQuestions.reduce(
    (score, question, index) =>
      score + (answers[index] === question.answer ? 1 : 0),
    0,
  );

  const plannerCompleted = plannerTasks.filter((task) => task.done).length;

  const lessonProgress =
    totalLessons > 0
      ? Math.min(100, Math.round((completedLessons / totalLessons) * 100))
      : 0;

  const badges = [
    {
      title: "First Step",
      description: "Complete your first lesson",
      icon: "🌱",
      unlocked: completedLessons >= 1,
      progress: Math.min(completedLessons, 1),
      target: 1,
      number: "01",
      medal: "from-[#F0F5D9] via-[#DDE8B8] to-[#B9CC8D]",
      accent: "#829A55",
      label: "FOUNDATION",
    },
    {
      title: "Learning Star",
      description: "Complete five lessons",
      icon: "⭐",
      unlocked: completedLessons >= 5,
      progress: Math.min(completedLessons, 5),
      target: 5,
      number: "02",
      medal: "from-[#FFF3C9] via-[#F0D78D] to-[#D4A94D]",
      accent: "#B58A49",
      label: "DEDICATION",
    },
    {
      title: "Beauty Graduate",
      description: "Complete your first course",
      icon: "🎓",
      unlocked: completedCourses >= 1,
      progress: Math.min(completedCourses, 1),
      target: 1,
      number: "03",
      medal: "from-[#F9E6EF] via-[#EAC9D9] to-[#D3A6BE]",
      accent: "#B17F9C",
      label: "GRADUATION",
    },
    {
      title: "Master Learner",
      description: "Complete three courses",
      icon: "👑",
      unlocked: completedCourses >= 3,
      progress: Math.min(completedCourses, 3),
      target: 3,
      number: "04",
      medal: "from-[#FFF1D6] via-[#E9C982] to-[#C99A45]",
      accent: "#A87932",
      label: "EXCELLENCE",
    },
  ];

  function handlePortfolioUpload(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []).filter((file) =>
      file.type.startsWith("image/"),
    );

    files.forEach((file) => {
      const reader = new FileReader();

      reader.onload = () => {
        if (typeof reader.result === "string") {
          setPortfolioImages((previous) => [
            ...previous,
            {
              id: Date.now() + Math.random(),
              name: file.name,
              src: reader.result as string,
            },
          ]);
        }
      };

      reader.readAsDataURL(file);
    });

    event.target.value = "";
  }

  function addPlannerTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const title = newTask.trim();

    if (!title) return;

    setPlannerTasks((previous) => [
      ...previous,
      {
        id: Date.now(),
        title,
        time: newTaskTime,
        done: false,
      },
    ]);

    setNewTask("");
  }

  function resetQuiz() {
    setAnswers({});
    setCurrentQuestion(0);
    setQuizFinished(false);
  }

  const progressPercent =
    duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <section className="learning-studio space-y-4 sm:space-y-5">
      <style jsx global>{`
        .learning-studio [data-hover] {
          position: relative;
          isolation: isolate;
          transform-style: preserve-3d;
          transition:
            transform 550ms cubic-bezier(0.2, 0.8, 0.2, 1),
            box-shadow 550ms ease,
            border-color 450ms ease,
            background-position 700ms ease,
            filter 450ms ease;
        }

        .learning-studio [data-hover]::before,
        .learning-studio [data-hover]::after {
          content: "";
          position: absolute;
          pointer-events: none;
          z-index: 0;
          transition: all 650ms cubic-bezier(0.2, 0.8, 0.2, 1);
        }

        .learning-studio [data-hover] > * {
          position: relative;
          z-index: 1;
        }

        .learning-studio [data-hover="01"]:hover {
          box-shadow:
            0 0 0 1px rgba(201, 164, 92, 0.45),
            0 12px 35px rgba(168, 121, 50, 0.22),
            0 0 45px rgba(201, 164, 92, 0.2);
        }

        .learning-studio [data-hover="02"]::after {
          inset: 0;
          background: linear-gradient(
            115deg,
            transparent 20%,
            rgba(255, 255, 255, 0.5) 45%,
            transparent 68%
          );
          transform: translateX(-130%);
        }

        .learning-studio [data-hover="02"]:hover::after {
          transform: translateX(130%);
        }

        .learning-studio [data-hover="03"]:hover {
          transform: perspective(900px) translateY(-6px) rotateX(3deg);
          box-shadow: 0 20px 40px rgba(112, 79, 35, 0.18);
        }

        .learning-studio [data-hover="04"]::after {
          inset: -30%;
          background: linear-gradient(
            110deg,
            transparent 35%,
            rgba(255, 231, 174, 0.55) 50%,
            transparent 65%
          );
          transform: translateX(-120%) rotate(8deg);
        }

        .learning-studio [data-hover="04"]:hover::after {
          transform: translateX(120%) rotate(8deg);
        }

        .learning-studio [data-hover="05"]:hover {
          border-color: #c9a45c !important;
          box-shadow:
            0 0 0 1px rgba(201, 164, 92, 0.5),
            0 0 18px rgba(201, 164, 92, 0.28),
            0 0 35px rgba(201, 164, 92, 0.16);
        }

        .learning-studio [data-hover="06"]:hover {
          background-image: radial-gradient(
            circle at 50% 35%,
            rgba(255, 239, 199, 0.9),
            transparent 65%
          );
          box-shadow: 0 15px 35px rgba(168, 121, 50, 0.2);
        }

        .learning-studio [data-hover="07"]::after {
          inset: 0;
          opacity: 0;
          background-image:
            radial-gradient(circle, #d7b66e 1.5px, transparent 2px),
            radial-gradient(circle, #e9d39d 1px, transparent 2px),
            radial-gradient(circle, #b58a49 1.5px, transparent 2px);
          background-size: 38px 38px, 53px 53px, 67px 67px;
          background-position: 0 0, 15px 20px, 30px 8px;
        }

        .learning-studio [data-hover="07"]:hover::after {
          opacity: 0.5;
          background-position: 15px -20px, 5px 0, 45px -25px;
        }

        .learning-studio [data-hover="08"]:hover {
          box-shadow:
            inset 12px 12px 25px rgba(201, 164, 92, 0.1),
            inset -12px -12px 25px rgba(201, 164, 92, 0.1),
            0 12px 30px rgba(112, 79, 35, 0.13);
          border-color: #c9a45c !important;
        }

        .learning-studio [data-hover="09"]:hover {
          transform: translateY(-6px) scale(1.02);
          box-shadow: 0 20px 40px rgba(168, 121, 50, 0.2);
        }

        .learning-studio [data-hover="10"]::after {
          inset: 0;
          opacity: 0;
          background: linear-gradient(
            125deg,
            rgba(255, 255, 255, 0.2),
            rgba(225, 193, 130, 0.3),
            rgba(255, 235, 200, 0.5),
            rgba(255, 255, 255, 0.1)
          );
          background-size: 250% 250%;
          mix-blend-mode: soft-light;
        }

        .learning-studio [data-hover="10"]:hover::after {
          opacity: 1;
          background-position: 100% 100%;
        }

        .learning-studio [data-hover="11"]:hover {
          transform: translateY(-4px);
          box-shadow:
            0 8px 0 rgba(201, 164, 92, 0.12),
            0 15px 0 rgba(201, 164, 92, 0.08),
            0 25px 35px rgba(112, 79, 35, 0.16);
        }

        .learning-studio [data-hover="12"]::after {
          width: 20px;
          height: 20px;
          left: 50%;
          top: 50%;
          border-radius: 50%;
          border: 1px solid rgba(201, 164, 92, 0.55);
          transform: translate(-50%, -50%) scale(0);
          opacity: 0;
        }

        .learning-studio [data-hover="12"]:hover::after {
          transform: translate(-50%, -50%) scale(12);
          opacity: 1;
        }

        .learning-studio [data-hover="13"]:hover {
          outline: 1px solid rgba(168, 121, 50, 0.8);
          outline-offset: 4px;
          box-shadow: 0 12px 28px rgba(168, 121, 50, 0.16);
        }

        .learning-studio [data-hover="14"]:hover {
          transform: perspective(850px) rotateY(-4deg) rotateX(3deg)
            translateY(-4px);
          box-shadow: 15px 20px 35px rgba(112, 79, 35, 0.18);
        }

        .learning-studio [data-hover="15"] {
          background-size: 180% 180%;
        }

        .learning-studio [data-hover="15"]:hover {
          background-position: 100% 100%;
          box-shadow: 0 15px 35px rgba(168, 121, 50, 0.2);
        }

        .learning-studio [data-hover="16"]::after {
          content: "✦  ✧  ✦";
          right: 16px;
          top: 14px;
          color: #b58a49;
          font-size: 16px;
          letter-spacing: 6px;
          opacity: 0;
          transform: translate(-10px, 10px) rotate(-15deg);
        }

        .learning-studio [data-hover="16"]:hover::after {
          opacity: 0.8;
          transform: translate(0, 0) rotate(0);
        }

        .learning-studio [data-hover="17"]::after {
          width: 35px;
          height: 35px;
          left: 50%;
          top: 50%;
          border: 1px solid rgba(201, 164, 92, 0.6);
          border-radius: 50%;
          transform: translate(-50%, -50%) scale(0.3);
          opacity: 0;
        }

        .learning-studio [data-hover="17"]:hover::after {
          transform: translate(-50%, -50%) scale(5);
          opacity: 0.8;
        }

        .learning-studio [data-hover="18"]::after {
          inset: 0;
          background: linear-gradient(
            115deg,
            transparent 30%,
            rgba(255, 255, 255, 0.7) 50%,
            transparent 70%
          );
          background-size: 220% 100%;
          background-position: 100% 0;
        }

        .learning-studio [data-hover="18"]:hover::after {
          background-position: -100% 0;
        }

        .learning-studio [data-hover="19"] h3,
        .learning-studio [data-hover="19"] h4 {
          text-decoration: none;
          text-decoration-color: #c9a45c;
          text-decoration-thickness: 2px;
          text-underline-offset: 4px;
        }

        .learning-studio [data-hover="19"]:hover h3,
        .learning-studio [data-hover="19"]:hover h4 {
          text-decoration-line: underline;
        }

        .learning-studio [data-hover="20"]::before {
          inset: 0 50% 0 0;
          background: linear-gradient(
            135deg,
            rgba(201, 164, 92, 0.12),
            transparent
          );
          transform: translateX(-110%);
        }

        .learning-studio [data-hover="20"]::after {
          inset: 0 0 0 50%;
          background: linear-gradient(
            225deg,
            rgba(201, 164, 92, 0.12),
            transparent
          );
          transform: translateX(110%);
        }

        .learning-studio [data-hover="20"]:hover::before,
        .learning-studio [data-hover="20"]:hover::after {
          transform: translateX(0);
        }

        .learning-studio [data-hover="21"]:hover {
          box-shadow:
            inset 0 0 35px rgba(201, 164, 92, 0.25),
            0 12px 30px rgba(112, 79, 35, 0.14);
        }

        .learning-studio [data-hover="22"]:hover {
          border-color: #c9a45c !important;
          box-shadow:
            0 0 0 2px rgba(201, 164, 92, 0.15),
            0 12px 30px rgba(168, 121, 50, 0.2);
        }

        .learning-studio [data-hover="22"]:hover::after {
          inset: 3px;
          border: 1px dashed rgba(168, 121, 50, 0.45);
          border-radius: inherit;
          transform: rotate(2deg) scale(0.98);
        }

        .learning-studio [data-hover="23"]:hover span:first-child {
          transform: scale(1.15) rotate(10deg);
          filter: drop-shadow(0 5px 8px rgba(168, 121, 50, 0.25));
        }

        .learning-studio [data-hover="24"]:hover > * {
          transition: transform 500ms ease;
        }

        .learning-studio [data-hover="24"]:hover > *:nth-child(odd) {
          transform: translateY(-2px);
        }

        .learning-studio [data-hover="24"]:hover > *:nth-child(even) {
          transform: translateY(2px);
        }

        .learning-studio [data-hover="25"]:hover {
          background-image: radial-gradient(
              circle at 15% 15%,
              rgba(255, 235, 190, 0.7),
              transparent 45%
            ),
            linear-gradient(135deg, #fffdf8, #f4e4c4, #fffaf0);
          box-shadow: 0 15px 35px rgba(168, 121, 50, 0.2);
        }

        @keyframes studioGoldPulse {
          0%,
          100% {
            box-shadow: 0 0 0 rgba(201, 164, 92, 0);
          }

          50% {
            box-shadow: 0 0 28px rgba(201, 164, 92, 0.35);
          }
        }

        .learning-studio [data-hover="26"]:hover {
          animation: studioGoldPulse 1.6s ease-in-out infinite;
        }

        .learning-studio [data-hover="27"]:hover {
          transform: translate(4px, -4px);
          box-shadow:
            -6px 6px 0 rgba(201, 164, 92, 0.12),
            0 15px 30px rgba(112, 79, 35, 0.15);
        }

        .learning-studio [data-hover="28"]:hover {
          box-shadow:
            inset 3px 3px 8px rgba(112, 79, 35, 0.12),
            inset -3px -3px 8px rgba(255, 255, 255, 0.9),
            0 10px 25px rgba(112, 79, 35, 0.12);
        }

        .learning-studio [data-hover="29"]::after {
          content: "✧  ·  ✦  ·  ✧";
          right: 15px;
          top: 12px;
          color: #b58a49;
          font-size: 13px;
          letter-spacing: 5px;
          opacity: 0;
          transform: translateY(6px);
        }

        .learning-studio [data-hover="29"]:hover::after {
          opacity: 0.85;
          transform: translateY(0);
        }

        .learning-studio [data-hover="30"]:hover {
          transform: translateY(-4px) scale(1.01);
          border-color: #c9a45c !important;
          box-shadow:
            0 0 0 1px rgba(201, 164, 92, 0.35),
            0 16px 36px rgba(112, 79, 35, 0.16),
            0 0 35px rgba(201, 164, 92, 0.18);
        }

        .learning-studio [data-hover="30"]::after {
          inset: 0;
          background: linear-gradient(
            115deg,
            transparent 25%,
            rgba(255, 255, 255, 0.35) 50%,
            transparent 75%
          );
          transform: translateX(-130%);
        }

        .learning-studio [data-hover="30"]:hover::after {
          transform: translateX(130%);
        }

        @media (prefers-reduced-motion: reduce) {
          .learning-studio [data-hover],
          .learning-studio [data-hover]::before,
          .learning-studio [data-hover]::after {
            animation: none !important;
            transition-duration: 0.01ms !important;
          }
        }
      `}</style>

      {/* STUDIO INTRO BANNER WITH INTEGRATED VIDEO PLAYER */}
      <div
        data-hover="01"
        className="group/intro relative isolate overflow-hidden rounded-[22px] border border-[#D4B77E] bg-[radial-gradient(circle_at_90%_10%,rgba(201,164,92,0.35),transparent_35%),linear-gradient(120deg,#FFFDF8,#F7EBD5_55%,#EBD8B5)] px-3 pb-3 pt-0 shadow-[0_14px_36px_rgba(112,79,35,0.12)] transition-all duration-700 hover:-translate-y-0.5 hover:shadow-[0_22px_50px_rgba(112,79,35,0.2)] sm:rounded-[26px] sm:px-4 sm:pb-4 sm:pt-0"
      >
        <div className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full bg-[#D9BD83]/30 blur-[60px] transition-transform duration-1000 group-hover/intro:scale-125" />

        <div className="pointer-events-none absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-white/60 blur-[55px] transition-transform duration-1000 group-hover/intro:translate-x-8" />

        {/* BANNER VIDEO PLAYER */}
        <div
          ref={videoContainerRef}
          data-hover="02"
          className="group/video relative mb-3 w-full overflow-hidden rounded-[20px] border border-[#C9A45C]/80 bg-[#141210] shadow-[0_12px_28px_rgba(112,79,35,0.2)] transition-all duration-500 hover:border-[#E4C98D] hover:shadow-[0_0_32px_rgba(201,164,92,0.35)] sm:rounded-[24px]"
        >
          {videoError ? (
            <div className="flex aspect-video w-full flex-col items-center justify-center bg-gradient-to-br from-[#1A1612] via-[#292117] to-[#141210] px-4 py-8 text-center">
              <div className="grid h-12 w-12 place-items-center rounded-2xl border border-[#C9A45C]/50 bg-[#FFF8E5]/10 text-xl text-[#F3DDAE]">
                🎬
              </div>

              <p className="mt-2.5 text-[9px] font-bold tracking-[0.22em] text-[#D9BD83]">
                KBC BEAUTY ACADEMY
              </p>

              <h3 className="mt-1 text-sm font-bold text-[#FFF8E5] sm:text-base">
                Learning Studio Video Unavailable
              </h3>

              <p className="mt-1 max-w-md text-[11px] leading-4 text-[#E8DCC6]">
                The introduction video could not be loaded right now. You can
                still explore your badges, daily challenges, quiz, portfolio,
                streak, and study planner below.
              </p>
            </div>
          ) : (
            <div className="relative aspect-video w-full overflow-hidden bg-[#141210]">
              <video
                ref={videoRef}
                src={learningVideoSrc}
                poster={posterUrl}
                muted={isMuted}
                loop
                playsInline
                preload="metadata"
                onClick={togglePlayPause}
                onLoadedMetadata={() => {
                  const video = videoRef.current;

                  if (video && Number.isFinite(video.duration)) {
                    setDuration(video.duration);
                  }
                }}
                onLoadedData={capturePosterFrame}
                onTimeUpdate={() => {
                  const video = videoRef.current;

                  if (video) {
                    setCurrentTime(video.currentTime);
                  }
                }}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onError={() => setVideoError(true)}
                className="h-full w-full cursor-pointer object-cover"
                aria-label="KBC Beauty Academy Learning Studio introduction video"
              />

              <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-[#141210]/75 via-[#141210]/25 to-transparent p-2.5 sm:p-3.5">
                <span className="rounded-full border border-[#E4C98D]/50 bg-[#141210]/70 px-2.5 py-1 text-[8px] font-bold tracking-[0.2em] text-[#F3DDAE] backdrop-blur-md sm:text-[9px]">
                  KBC BEAUTY ACADEMY
                </span>

                <span className="rounded-full border border-[#E4C98D]/35 bg-[#141210]/65 px-2.5 py-0.5 text-[8px] font-semibold tracking-wider text-[#FFF8E5]/90 backdrop-blur-md">
                  ✦ STUDIO PREVIEW
                </span>
              </div>

              {!isPlaying && (
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-[#141210]/35 px-4 text-center backdrop-blur-[1px]">
                  <button
                    type="button"
                    onClick={togglePlayPause}
                    aria-label="Play learning video"
                    className="pointer-events-auto grid h-12 w-12 place-items-center rounded-full border border-[#E4C98D] bg-gradient-to-br from-[#A87932]/95 to-[#D9BD83]/95 text-base text-[#141210] shadow-[0_0_25px_rgba(201,164,92,0.5)] transition-all duration-300 hover:scale-110 sm:h-14 sm:w-14 sm:text-lg"
                  >
                    ▶
                  </button>

                  <p className="mt-2 text-[8px] font-bold tracking-[0.22em] text-[#F3DDAE] sm:text-[9px]">
                    ✦ YOUR BEAUTY JOURNEY
                  </p>

                  <p className="mt-0.5 text-xs font-bold text-[#FFF8E5] sm:text-sm">
                    Learn. Create. Shine.
                  </p>
                </div>
              )}

              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#141210]/90 via-[#141210]/65 to-transparent px-2.5 pb-2 pt-5 sm:px-3.5 sm:pb-2.5">
                <div className="relative flex items-center gap-2">
                  <div className="relative flex h-3 flex-1 items-center">
                    <div className="h-1 w-full overflow-hidden rounded-full bg-[#FFF8E5]/25">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#A87932] via-[#E4C98D] to-[#FFF8E5]"
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>

                    <input
                      type="range"
                      min={0}
                      max={duration || 100}
                      step={0.1}
                      value={Math.min(currentTime, duration || 100)}
                      onChange={handleSeek}
                      aria-label="Seek video progress"
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    />
                  </div>

                  <span className="shrink-0 font-mono text-[9px] font-semibold text-[#FFF8E5]">
                    {formatTime(currentTime)} / {formatTime(duration)}
                  </span>
                </div>

                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={togglePlayPause}
                      aria-label={isPlaying ? "Pause video" : "Play video"}
                      className="grid h-7 w-7 place-items-center rounded-lg border border-[#D9BD83]/45 bg-[#292117]/85 text-xs font-bold text-[#F3DDAE] transition-colors hover:border-[#E4C98D] hover:bg-[#A87932] hover:text-white"
                    >
                      {isPlaying ? "❚❚" : "▶"}
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={toggleMute}
                        aria-label={isMuted ? "Unmute video" : "Mute video"}
                        className="grid h-7 w-7 place-items-center rounded-lg border border-[#D9BD83]/45 bg-[#292117]/85 text-xs text-[#F3DDAE] transition-colors hover:border-[#E4C98D] hover:text-white"
                      >
                        {isMuted || volume === 0
                          ? "🔇"
                          : volume < 0.5
                            ? "🔉"
                            : "🔊"}
                      </button>

                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={isMuted ? 0 : volume}
                        onChange={handleVolumeChange}
                        aria-label="Volume control"
                        className="h-1 w-16 cursor-pointer accent-[#D9BD83] sm:w-20"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={toggleFullscreen}
                    aria-label={
                      isFullscreen ? "Exit fullscreen" : "Enter fullscreen"
                    }
                    className="grid h-7 w-7 place-items-center rounded-lg border border-[#D9BD83]/45 bg-[#292117]/85 text-xs font-bold text-[#F3DDAE] transition-colors hover:border-[#E4C98D] hover:bg-[#A87932] hover:text-white"
                  >
                    {isFullscreen ? "⤓" : "⤢"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* HEADING AND INTRODUCTION */}
        <div className="relative flex flex-col gap-2 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C9A45C]/60 bg-white/70 px-2.5 py-1 text-[9px] font-bold tracking-[0.22em] text-[#98702E]">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#B58A49]" />
              YOUR PERSONAL BEAUTY SPACE
            </span>

            <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-[#33291D] sm:text-3xl">
              Learning Studio{" "}
              <span className="inline-block text-[#B58A49] transition-all duration-500 group-hover/intro:rotate-[25deg] group-hover/intro:scale-125">
                ✦
              </span>
            </h2>

            <p className="mt-1 max-w-xl text-xs leading-5 text-[#786B58]">
              Your creativity deserves a beautiful space. Celebrate your
              achievements, practise your skills, organise your study time
              and build your beauty portfolio.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {["✨ LEARN", "💄 CREATE", "👑 ACHIEVE"].map((item) => (
              <span
                key={item}
                className="rounded-full border border-[#D4B77E] bg-white/70 px-2.5 py-1 text-[9px] font-bold text-[#98702E] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#FFF8E5] hover:shadow-sm"
              >
                {item}
              </span>
            ))}
          </div>
        </div>

        <div className="relative mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <MiniStat
            label="Lessons completed"
            value={completedLessons}
            icon="📖"
            hover="03"
          />

          <MiniStat
            label="Courses completed"
            value={completedCourses}
            icon="🎓"
            hover="04"
          />

          <MiniStat
            label="Challenge points"
            value={challengePoints}
            icon="✨"
            hover="05"
          />

          <MiniStat
            label="Study tasks done"
            value={`${plannerCompleted}/${plannerTasks.length}`}
            icon="🗓️"
            hover="06"
          />
        </div>

        <div className="relative mt-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#786B58]">
            <span>Overall lesson progress</span>

            <span className="font-bold text-[#98702E]">
              {lessonProgress}% · {completedLessons}/{totalLessons}
            </span>
          </div>

          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/70">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#98702E] to-[#E4C98D] transition-all duration-1000"
              style={{ width: `${lessonProgress}%` }}
            />
          </div>
        </div>
      </div>

      {/* 1. ACHIEVEMENT MEDAL GALLERY */}
      <section className="space-y-3">
        <StudioHeading
          eyebrow="MILESTONES & REWARDS"
          title="Achievement Badges"
          description="Collect your milestones as you grow into a confident beauty professional."
          icon="🏆"
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {badges.map((badge, index) => (
            <article
              key={badge.title}
              data-hover={effect(6 + index)}
              className="group/medal relative isolate flex flex-col overflow-hidden rounded-[24px] border border-[#E0D3BC] bg-[#FFFCF6] p-4 text-center shadow-[0_8px_20px_rgba(112,79,35,0.06)] transition-all duration-700 hover:-translate-y-1.5 hover:border-[#C9A45C] hover:shadow-[0_18px_36px_rgba(112,79,35,0.16)]"
            >
              <div
                className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full opacity-30 blur-2xl transition-all duration-700 group-hover/medal:scale-125 group-hover/medal:opacity-75"
                style={{ backgroundColor: badge.accent }}
              />

              <div className="relative flex items-center justify-between gap-2">
                <span className="text-[9px] font-bold tracking-[0.2em] text-[#A28A63]">
                  MEDAL {badge.number}
                </span>

                <span
                  className={`rounded-full px-2 py-0.5 text-[8px] font-bold tracking-wider ${
                    badge.unlocked
                      ? "border border-[#D4B77E] bg-[#FFF7E5] text-[#76501F]"
                      : "border border-[#E0D3BC] bg-[#F1EADF] text-[#93836B]"
                  }`}
                >
                  {badge.unlocked ? "EARNED ✓" : "IN PROGRESS"}
                </span>
              </div>

              <div className="relative mx-auto mt-3 flex h-24 w-24 items-center justify-center">
                <div className="absolute inset-0 rounded-full border border-dashed border-[#C9A45C]/60 transition-transform duration-1000 group-hover/medal:rotate-45" />

                <div className="absolute inset-2 rounded-full border border-[#D8C49C] transition-transform duration-700 group-hover/medal:-rotate-45" />

                <div className="absolute inset-4 rounded-full border border-[#D8C49C]/70 transition-all duration-700 group-hover/medal:inset-3" />

                <div
                  className={`relative grid h-16 w-16 place-items-center rounded-full border-2 border-white bg-gradient-to-br ${badge.medal} shadow-[0_10px_22px_rgba(112,79,35,0.18)] transition-all duration-700 group-hover/medal:scale-110 group-hover/medal:rotate-12`}
                  style={{
                    boxShadow: badge.unlocked
                      ? `0 10px 24px ${badge.accent}55`
                      : "0 4px 12px rgba(112,79,35,.08)",
                    filter: badge.unlocked ? "none" : "grayscale(0.8)",
                    opacity: badge.unlocked ? 1 : 0.65,
                  }}
                >
                  <span className="absolute inset-1.5 rounded-full border border-white/80" />

                  <span className="text-2xl drop-shadow-sm transition-transform duration-700 group-hover/medal:scale-110">
                    {badge.icon}
                  </span>
                </div>

                {badge.unlocked && (
                  <span className="absolute -right-0.5 top-1 grid h-6 w-6 place-items-center rounded-full border border-[#C9A45C] bg-white text-xs text-[#98702E] shadow-md transition-transform duration-700 group-hover/medal:rotate-180">
                    ✓
                  </span>
                )}
              </div>

              <p className="mt-2.5 text-[8px] font-bold tracking-[0.22em] text-[#A28A63]">
                {badge.label}
              </p>

              <h3 className="mt-0.5 text-sm font-bold text-[#33291D] transition-colors group-hover/medal:text-[#98702E]">
                {badge.title}
              </h3>

              <p className="mt-0.5 text-[10px] leading-4 text-[#786B58]">
                {badge.description}
              </p>

              <div className="mt-3">
                <div className="h-1.5 overflow-hidden rounded-full bg-[#E8E0D2]">
                  <div
                    className="h-full rounded-full transition-all duration-1000"
                    style={{
                      width: `${(badge.progress / badge.target) * 100}%`,
                      backgroundColor: badge.accent,
                    }}
                  />
                </div>

                <div className="mt-1.5 flex justify-between text-[9px]">
                  <span className="text-[#9A896F]">Progress</span>

                  <span className="font-bold text-[#98702E]">
                    {badge.progress}/{badge.target}
                  </span>
                </div>
              </div>

              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1 origin-left scale-x-0 bg-gradient-to-r from-[#98702E] via-[#E4C98D] to-[#98702E] transition-transform duration-700 group-hover/medal:scale-x-100" />
            </article>
          ))}
        </div>

        <p className="text-[10px] text-[#9A896F]">
          Badge progress is calculated from your currently available course completion data.
        </p>
      </section>

      {/* 2. DAILY BEAUTY CHALLENGES */}
      <section className="space-y-3">
        <StudioHeading
          eyebrow="SMALL STEPS, BIG RESULTS"
          title="Daily Beauty Challenges"
          description="Three different missions. Three opportunities to improve your craft."
          icon="✨"
        />

        <div
          data-hover="11"
          className="relative overflow-hidden rounded-[26px] border border-[#D8C49C] bg-[#FAF5EB] p-4 shadow-[0_10px_26px_rgba(112,79,35,0.07)] sm:rounded-[30px] sm:p-5"
        >
          <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-[#D9BD83]/25 blur-[65px]" />

          <div className="relative flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[9px] font-bold tracking-[0.22em] text-[#98702E]">
                YOUR MISSION CONTROL
              </p>

              <h3 className="mt-0.5 text-base font-bold text-[#33291D]">
                Today&apos;s creative missions
              </h3>

              <p className="mt-0.5 text-[10px] text-[#786B58]">
                Complete all three to finish your daily board.
              </p>
            </div>

            <div className="flex items-center gap-2.5 rounded-2xl border border-[#D8C49C] bg-white/80 px-3.5 py-2">
              <span className="text-xl">🎯</span>

              <div>
                <p className="text-base font-bold leading-tight text-[#98702E]">
                  {challengeDone.length}/{initialChallenges.length}
                </p>

                <p className="text-[8px] font-bold tracking-wider text-[#9A896F]">
                  MISSIONS DONE
                </p>
              </div>
            </div>
          </div>

          <div className="relative mt-3.5 h-1.5 overflow-hidden rounded-full bg-[#E8DCC6]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#98702E] via-[#C9A45C] to-[#E7CD95] transition-all duration-700"
              style={{
                width: `${(challengeDone.length / initialChallenges.length) * 100}%`,
              }}
            />
          </div>

          <div className="relative mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
            {initialChallenges.map((challenge, index) => {
              const done = challengeDone.includes(challenge.id);

              return (
                <article
                  key={challenge.id}
                  data-hover={effect(11 + index)}
                  className={`group/mission relative isolate flex flex-col justify-between overflow-hidden rounded-[22px] border bg-gradient-to-br ${challenge.accent} p-4 transition-all duration-700 hover:-translate-y-1.5 ${challenge.glow} ${
                    done
                      ? "border-[#B58A49] ring-1 ring-[#C9A45C]/30"
                      : "border-white/80 hover:border-[#A87932]"
                  }`}
                  style={{
                    boxShadow: done
                      ? `0 12px 30px ${challenge.glowColor}`
                      : undefined,
                  }}
                >
                  <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full border border-[#A87932]/20 transition-all duration-700 group-hover/mission:scale-150 group-hover/mission:border-[#A87932]/60" />

                  <div
                    className="pointer-events-none absolute -bottom-12 -left-12 h-32 w-32 rounded-full opacity-30 blur-2xl transition-all duration-700 group-hover/mission:scale-125 group-hover/mission:opacity-75"
                    style={{ backgroundColor: challenge.glowColor }}
                  />

                  <div className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/60 to-transparent transition-transform duration-1000 group-hover/mission:translate-x-full" />

                  <div>
                    <div className="relative flex items-start justify-between gap-2">
                      <div className="grid h-12 w-12 place-items-center rounded-[16px] border border-white/90 bg-white/75 text-2xl shadow-sm transition-all duration-700 group-hover/mission:rotate-[-10deg] group-hover/mission:scale-110 group-hover/mission:shadow-md">
                        {challenge.icon}
                      </div>

                      <span className="rounded-full border border-white/80 bg-white/70 px-2.5 py-1 text-[8px] font-bold tracking-wider text-[#76501F]">
                        {challenge.category}
                      </span>
                    </div>

                    <div className="relative mt-3.5">
                      <p className="text-[9px] font-bold tracking-[0.2em] text-[#98702E]">
                        MISSION 0{index + 1}
                      </p>

                      <h4 className="mt-1 text-sm font-bold text-[#33291D] transition-colors group-hover/mission:text-[#76501F]">
                        {challenge.title}
                      </h4>

                      <p className="mt-1 text-[10px] leading-4 text-[#786B58]">
                        {challenge.description}
                      </p>
                    </div>
                  </div>

                  <div className="relative mt-3.5 border-t border-[#B58A49]/20 pt-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-base font-bold leading-tight text-[#76501F]">
                          +{challenge.points}
                        </p>

                        <p className="text-[8px] font-bold tracking-wider text-[#98702E]">
                          POINTS
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setChallengeDone((previous) =>
                            done
                              ? previous.filter((id) => id !== challenge.id)
                              : [...previous, challenge.id],
                          )
                        }
                        className={`rounded-xl px-3 py-2 text-[10px] font-bold transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md ${
                          done
                            ? "border border-[#A87932] bg-white/80 text-[#76501F]"
                            : "bg-[#76501F] text-white shadow-sm hover:bg-[#98702E]"
                        }`}
                      >
                        {done ? "Completed ✓" : "Complete →"}
                      </button>
                    </div>

                    {done && (
                      <div className="mt-2.5 rounded-lg border border-white/80 bg-white/60 py-1 text-center">
                        <span className="text-[8px] font-bold tracking-[0.2em] text-[#76501F]">
                          ✨ MISSION ACCOMPLISHED
                        </span>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {challengeDone.length === initialChallenges.length && (
            <div className="relative mt-3.5 rounded-2xl border border-[#D4B77E] bg-gradient-to-r from-[#FFF8E5] to-[#EAD7AC] p-3 text-center">
              <span className="text-base">🏆 ✨ 👑</span>

              <p className="mt-1 text-xs font-bold text-[#98702E]">
                Amazing! You completed every mission on today&apos;s challenge board.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* 3. QUIZ SPOTLIGHT THEATRE */}
      <section className="space-y-3">
        <StudioHeading
          eyebrow="TEST YOUR KNOWLEDGE"
          title="Interactive Beauty Quiz"
          description="Step into your beauty knowledge theatre and test what you know."
          icon="🧠"
        />

        <div
          data-hover="15"
          className="group/theatre relative isolate overflow-hidden rounded-[26px] border border-[#C9A45C] bg-[#292117] p-4 shadow-[0_14px_36px_rgba(48,35,20,0.18)] transition-all duration-700 hover:shadow-[0_20px_50px_rgba(152,112,46,0.28)] sm:rounded-[30px] sm:p-6"
        >
          <div className="pointer-events-none absolute -right-20 -top-20 h-60 w-60 rounded-full bg-[#C9A45C]/20 blur-[80px] transition-all duration-1000 group-hover/theatre:scale-125" />

          <div className="pointer-events-none absolute -bottom-20 -left-20 h-60 w-60 rounded-full bg-[#A87932]/20 blur-[80px]" />

          <div className="relative">
            {!quizFinished ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="grid h-11 w-11 place-items-center rounded-xl border border-[#D9BD83]/40 bg-[#FFF8E5]/10 text-2xl shadow-[0_0_20px_rgba(201,164,92,0.15)] transition-all duration-500 group-hover/theatre:rotate-6 group-hover/theatre:scale-105">
                      💄
                    </div>

                    <div>
                      <p className="text-[9px] font-bold tracking-[0.22em] text-[#D9BD83]">
                        KBC BEAUTY KNOWLEDGE
                      </p>

                      <h3 className="mt-0.5 text-base font-bold text-[#FFF8E5]">
                        The Beauty Quiz Theatre
                      </h3>
                    </div>
                  </div>

                  <span className="rounded-full border border-[#D9BD83]/40 bg-white/10 px-3 py-1.5 text-[9px] font-bold tracking-wider text-[#F3DDAE]">
                    QUESTION {currentQuestion + 1} / {quizQuestions.length}
                  </span>
                </div>

                <div className="mt-4 flex gap-1.5">
                  {quizQuestions.map((question, index) => (
                    <div
                      key={question.question}
                      className={`h-1 flex-1 rounded-full transition-all duration-500 ${
                        index <= currentQuestion
                          ? "bg-gradient-to-r from-[#C9A45C] to-[#F1DDA9] shadow-[0_0_12px_rgba(201,164,92,0.55)]"
                          : "bg-white/15"
                      }`}
                    />
                  ))}
                </div>

                <div
                  data-hover="16"
                  className="relative mt-4 overflow-hidden rounded-[22px] border border-[#D9BD83]/35 bg-gradient-to-br from-[#FFFDF8] to-[#F2E5CF] p-4 shadow-[0_12px_30px_rgba(0,0,0,0.15)] sm:p-5"
                >
                  <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-[#D9BD83]/30 blur-2xl transition-transform duration-700 group-hover/theatre:scale-125" />

                  <div className="relative flex items-center gap-2">
                    <span className="h-1 w-6 rounded-full bg-[#A87932]" />

                    <p className="text-[9px] font-bold tracking-[0.2em] text-[#98702E]">
                      YOUR NEXT QUESTION
                    </p>
                  </div>

                  <h3 className="relative mt-2.5 max-w-2xl text-lg font-bold leading-6 text-[#33291D] sm:text-xl">
                    {quizQuestions[currentQuestion].question}
                  </h3>

                  <div className="relative mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {quizQuestions[currentQuestion].options.map(
                      (option, index) => {
                        const selected = answers[currentQuestion] === index;

                        return (
                          <button
                            key={option}
                            data-hover={effect(16 + index)}
                            type="button"
                            onClick={() =>
                              setAnswers((previous) => ({
                                ...previous,
                                [currentQuestion]: index,
                              }))
                            }
                            className={`group/answer relative flex items-center gap-2.5 overflow-hidden rounded-xl border p-3 text-left transition-all duration-500 hover:-translate-y-0.5 hover:shadow-[0_10px_22px_rgba(112,79,35,0.15)] ${
                              selected
                                ? "border-[#A87932] bg-gradient-to-r from-[#F3DDAE] to-[#FFF8E5] text-[#76501F] shadow-[0_0_18px_rgba(201,164,92,0.3)]"
                                : "border-[#E0D3BC] bg-white/80 text-[#786B58] hover:border-[#B58A49] hover:bg-[#FFF8E5]"
                            }`}
                          >
                            <span
                              className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg border text-xs font-bold transition-all duration-500 ${
                                selected
                                  ? "rotate-6 border-[#A87932] bg-[#98702E] text-white shadow-md"
                                  : "border-[#D8C49C] bg-[#FBF7EF] text-[#98702E] group-hover/answer:rotate-6 group-hover/answer:scale-105"
                              }`}
                            >
                              {String.fromCharCode(65 + index)}
                            </span>

                            <span className="text-xs font-semibold">
                              {option}
                            </span>

                            {selected && (
                              <span className="ml-auto text-sm text-[#98702E]">
                                ✓
                              </span>
                            )}

                            <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/60 to-transparent transition-transform duration-700 group-hover/answer:translate-x-full" />
                          </button>
                        );
                      },
                    )}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      setCurrentQuestion((previous) => Math.max(0, previous - 1))
                    }
                    disabled={currentQuestion === 0}
                    className="rounded-xl border border-[#D9BD83]/40 bg-white/10 px-3.5 py-2 text-xs font-semibold text-[#F3DDAE] transition-all hover:bg-white/20 disabled:opacity-30"
                  >
                    ← Previous
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (currentQuestion < quizQuestions.length - 1) {
                        setCurrentQuestion((previous) => previous + 1);
                      } else {
                        setQuizFinished(true);
                      }
                    }}
                    disabled={answers[currentQuestion] === undefined}
                    className="rounded-xl border border-[#E4C98D] bg-gradient-to-r from-[#A87932] to-[#D9BD83] px-4 py-2.5 text-xs font-bold text-white shadow-[0_5px_20px_rgba(201,164,92,0.25)] transition-all hover:-translate-y-0.5 hover:shadow-[0_10px_30px_rgba(201,164,92,0.4)] disabled:opacity-40"
                  >
                    {currentQuestion < quizQuestions.length - 1
                      ? "Next question →"
                      : "Submit quiz ✨"}
                  </button>
                </div>
              </>
            ) : (
              <div className="py-2">
                <div className="mx-auto grid h-16 w-16 place-items-center rounded-full border border-[#D9BD83] bg-gradient-to-br from-[#FFF8E5] to-[#D9BD83] text-3xl shadow-[0_0_28px_rgba(201,164,92,0.3)] transition-transform duration-700 hover:rotate-12 hover:scale-110">
                  {quizScore === quizQuestions.length ? "🏆" : "🌟"}
                </div>

                <h3 className="mt-3 text-center text-xl font-bold text-[#FFF8E5]">
                  Quiz completed!
                </h3>

                <p className="mt-1 text-center text-xs text-[#D8C49C]">
                  Every question is a new opportunity to learn.
                </p>

                <div
                  data-hover="21"
                  className="mx-auto mt-4 max-w-xs rounded-[20px] border border-[#D9BD83]/50 bg-white/10 p-4 text-center shadow-[0_0_25px_rgba(201,164,92,0.1)]"
                >
                  <p className="text-[9px] font-bold tracking-[0.2em] text-[#D9BD83]">
                    YOUR QUIZ SCORE
                  </p>

                  <p className="mt-1 text-4xl font-bold text-[#FFF8E5]">
                    {quizScore}
                    <span className="text-xl text-[#D9BD83]">
                      /{quizQuestions.length}
                    </span>
                  </p>

                  <p className="mt-1 text-[10px] text-[#F3DDAE]">
                    {quizScore === quizQuestions.length
                      ? "Perfect! You are shining today."
                      : "Great effort! Keep practising."}
                  </p>
                </div>

                <div className="mt-4 grid gap-2.5">
                  {quizQuestions.map((question, index) => {
                    const correct = answers[index] === question.answer;

                    return (
                      <div
                        key={question.question}
                        data-hover={effect(21 + index)}
                        className="rounded-xl border border-[#D9BD83]/25 bg-white/10 p-3 transition-all duration-300 hover:border-[#D9BD83]/70 hover:bg-white/15"
                      >
                        <div className="flex items-start justify-between gap-2.5">
                          <p className="text-xs font-bold leading-5 text-[#FFF8E5]">
                            {index + 1}. {question.question}
                          </p>

                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold ${
                              correct
                                ? "bg-[#DCE8C9] text-[#526D37]"
                                : "bg-[#F5DCD4] text-[#A35D43]"
                            }`}
                          >
                            {correct ? "CORRECT" : "REVIEW"}
                          </span>
                        </div>

                        <p className="mt-1 text-[11px] leading-4 text-[#E8DCC6]">
                          {question.explanation}
                        </p>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4 text-center">
                  <button
                    type="button"
                    onClick={resetQuiz}
                    className={goldButton}
                  >
                    Try again ↻
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 4. EDITORIAL PORTFOLIO */}
      <section className="space-y-3">
        <StudioHeading
          eyebrow="SHOWCASE YOUR CREATIVITY"
          title="My Beauty Portfolio"
          description="A personal editorial gallery for your makeup, hairstyle and nail art creations."
          icon="📸"
        />

        <div
          data-hover="24"
          className="relative overflow-hidden rounded-[26px] border border-[#D8C49C] bg-[#FAF5ED] p-4 shadow-[0_10px_26px_rgba(112,79,35,0.07)] sm:rounded-[30px] sm:p-5"
        >
          <div className="relative flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[9px] font-bold tracking-[0.2em] text-[#98702E]">
                YOUR CREATIVE COLLECTION
              </p>

              <h3 className="mt-0.5 text-base font-bold text-[#33291D]">
                The beauty journal
              </h3>

              <p className="mt-0.5 text-[10px] text-[#786B58]">
                {portfolioImages.length} creations in your gallery
              </p>
            </div>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={goldButton}
            >
              + Add photos
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handlePortfolioUpload}
              className="hidden"
            />
          </div>

          {portfolioImages.length > 0 ? (
            <div className="relative mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {portfolioImages.map((photo, index) => (
                <article
                  key={photo.id}
                  data-hover={effect(23 + index)}
                  className={`group/photo relative flex flex-col overflow-hidden border border-[#D8C49C] bg-white p-1.5 shadow-[0_6px_16px_rgba(112,79,35,0.08)] transition-all duration-700 hover:z-10 hover:-translate-y-1.5 hover:rotate-[-1.5deg] hover:border-[#A87932] hover:shadow-[0_18px_32px_rgba(112,79,35,0.18)] ${
                    index % 3 === 1
                      ? "rounded-t-[32px] rounded-b-xl"
                      : "rounded-[18px]"
                  }`}
                >
                  <div className="relative overflow-hidden rounded-[12px]">
                    <img
                      src={photo.src}
                      alt={photo.name}
                      className={`w-full object-cover transition-transform duration-1000 group-hover/photo:scale-110 ${
                        index % 3 === 1 ? "aspect-[4/3]" : "aspect-square"
                      }`}
                    />

                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#33291D]/80 via-transparent to-transparent opacity-0 transition-opacity duration-500 group-hover/photo:opacity-100" />

                    <div className="absolute inset-x-0 bottom-0 translate-y-3 p-2.5 opacity-0 transition-all duration-500 group-hover/photo:translate-y-0 group-hover/photo:opacity-100">
                      <p className="truncate text-[10px] font-bold text-white">
                        {photo.name}
                      </p>

                      <p className="mt-0.5 text-[8px] font-semibold tracking-wider text-[#F5E4C2]">
                        BEAUTY CREATION ✦
                      </p>
                    </div>

                    <button
                      type="button"
                      aria-label={`Remove ${photo.name}`}
                      onClick={() =>
                        setPortfolioImages((previous) =>
                          previous.filter((item) => item.id !== photo.id),
                        )
                      }
                      className="absolute right-1.5 top-1.5 grid h-7 w-7 translate-y-[-4px] place-items-center rounded-full border border-white/70 bg-white/90 text-xs font-bold text-[#A35D43] opacity-0 shadow-md transition-all duration-500 hover:rotate-90 hover:scale-110 group-hover/photo:translate-y-0 group-hover/photo:opacity-100"
                    >
                      ✕
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 px-1.5 py-2">
                    <span className="text-xs text-[#B58A49]">✦</span>

                    <p className="min-w-0 truncate text-[10px] font-semibold text-[#786B58]">
                      {photo.name}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <button
              type="button"
              data-hover="25"
              onClick={() => fileInputRef.current?.click()}
              className="group/empty relative mt-4 flex w-full flex-col items-center justify-center overflow-hidden rounded-[22px] border border-dashed border-[#C9AD78] bg-gradient-to-br from-white/75 to-[#F4E8D2] px-4 py-6 text-center transition-all duration-700 hover:border-[#A87932] hover:shadow-[inset_0_0_40px_rgba(201,164,92,0.2)]"
            >
              <span className="absolute -right-8 -top-8 h-24 w-24 rounded-full bg-[#D9BD83]/20 blur-xl transition-transform duration-700 group-hover/empty:scale-125" />

              <span className="relative grid h-14 w-14 place-items-center rounded-[20px] border border-[#D8C49C] bg-white/85 text-2xl shadow-sm transition-all duration-700 group-hover/empty:-translate-y-1 group-hover/empty:rotate-12 group-hover/empty:scale-110 group-hover/empty:shadow-md">
                🖼️
              </span>

              <span className="relative mt-3 text-sm font-bold text-[#98702E]">
                Your beauty story starts here
              </span>

              <span className="relative mt-1 text-[10px] text-[#786B58]">
                Add your first makeup, hairstyle or nail art creation.
              </span>

              <span className="relative mt-3 rounded-xl border border-[#D8C49C] bg-white/85 px-3.5 py-1.5 text-[10px] font-bold text-[#98702E] transition-all duration-300 group-hover/empty:-translate-y-0.5 group-hover/empty:shadow-sm">
                Choose your photos +
              </span>
            </button>
          )}

          <p className="mt-3.5 rounded-xl border border-[#E0D3BC] bg-white/55 px-3 py-2 text-[10px] leading-4 text-[#9A896F]">
            FRONTEND PREVIEW · Photos are displayed locally in this page.
            They are not uploaded to the academy or saved permanently and
            will disappear when you refresh the page.
          </p>
        </div>
      </section>

      {/* 5. LEARNING STREAK CONSTELLATION */}
      <section className="space-y-3">
        <StudioHeading
          eyebrow="BUILD A LEARNING HABIT"
          title="Learning Streak"
          description="Build consistency with a daily check-in and your weekly learning constellation."
          icon="🔥"
        />

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[0.8fr_1.2fr]">
          <div
            data-hover="26"
            className="group/streak relative isolate flex flex-col items-center justify-center overflow-hidden rounded-[26px] border border-[#D4B77E] bg-gradient-to-br from-[#30251B] via-[#57402A] to-[#241D17] p-5 text-center shadow-[0_12px_30px_rgba(48,35,20,0.16)] transition-all duration-700 hover:-translate-y-1 hover:shadow-[0_0_38px_rgba(168,121,50,0.35)] sm:rounded-[30px]"
          >
            <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-[#C9A45C]/25 blur-2xl transition-transform duration-700 group-hover/streak:scale-125" />

            <div className="pointer-events-none absolute -bottom-12 -left-10 h-36 w-36 rounded-full bg-[#D9BD83]/20 blur-2xl" />

            <div className="relative grid h-24 w-24 place-items-center rounded-full border border-[#D9BD83]/60 shadow-[0_0_28px_rgba(201,164,92,0.15)] transition-all duration-700 group-hover/streak:scale-105 group-hover/streak:rotate-12 group-hover/streak:shadow-[0_0_40px_rgba(201,164,92,0.4)]">
              <div className="absolute inset-2 rounded-full border border-dashed border-[#D9BD83]/60 transition-transform duration-1000 group-hover/streak:-rotate-45" />

              <div className="absolute inset-4 rounded-full border border-[#D9BD83]/30" />

              <span className="text-4xl transition-transform duration-500 group-hover/streak:scale-110">
                🔥
              </span>
            </div>

            <p className="relative mt-3.5 text-[9px] font-bold uppercase tracking-[0.22em] text-[#D9BD83]">
              Today&apos;s study check-in
            </p>

            <p className="relative mt-0.5 text-4xl font-bold leading-tight text-[#FFF8E5]">
              {streakCheckedIn ? "1" : "0"}
            </p>

            <p className="relative mt-0.5 text-xs text-[#E8DCC6]">
              {streakCheckedIn ? "Day checked in" : "Days checked in"}
            </p>

            <button
              type="button"
              onClick={() => setStreakCheckedIn((previous) => !previous)}
              className="relative mt-4 w-full rounded-xl border border-[#E4C98D] bg-gradient-to-r from-[#A87932] to-[#D9BD83] px-4 py-2.5 text-xs font-bold text-white shadow-md transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_0_22px_rgba(201,164,92,0.4)]"
            >
              {streakCheckedIn
                ? "Undo today's check-in"
                : "I studied today ✓"}
            </button>
          </div>

          <div
            data-hover="27"
            className="group/week relative isolate flex flex-col justify-between overflow-hidden rounded-[26px] border border-[#D8C49C] bg-gradient-to-br from-[#FFFDF8] to-[#F1E4CC] p-4 shadow-[0_10px_26px_rgba(112,79,35,0.07)] transition-all duration-500 hover:border-[#C9A45C] hover:shadow-[0_16px_34px_rgba(112,79,35,0.14)] sm:rounded-[30px] sm:p-5"
          >
            <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-[#D9BD83]/25 blur-2xl transition-transform duration-700 group-hover/week:scale-125" />

            <div className="relative flex items-center justify-between gap-3">
              <div>
                <p className="text-[9px] font-bold tracking-[0.2em] text-[#98702E]">
                  YOUR WEEKLY RHYTHM
                </p>

                <h3 className="mt-0.5 text-base font-bold text-[#33291D]">
                  Study constellation
                </h3>

                <p className="mt-0.5 text-[10px] text-[#786B58]">
                  Your current day is highlighted below.
                </p>
              </div>

              <span className="grid h-10 w-10 place-items-center rounded-xl border border-[#D8C49C] bg-white text-xl shadow-sm transition-transform duration-500 group-hover/week:rotate-12 group-hover/week:scale-105">
                📅
              </span>
            </div>

            <div className="relative mt-4 grid grid-cols-7 gap-1.5 sm:gap-2">
              {weekDays.map((day, index) => {
                const todayIndex = new Date().getDay();
                const isToday = index === todayIndex;
                const active = isToday && streakCheckedIn;

                return (
                  <div key={day} className="group/day text-center">
                    <p
                      className={`mb-1.5 text-[9px] font-bold ${
                        isToday ? "text-[#76501F]" : "text-[#98702E]"
                      }`}
                    >
                      {day}
                    </p>

                    <div
                      data-hover={effect(27 + index)}
                      className={`relative mx-auto grid aspect-square max-w-10 place-items-center rounded-xl border text-xs transition-all duration-500 group-hover/day:-translate-y-0.5 group-hover/day:shadow-md ${
                        active
                          ? "border-[#A87932] bg-gradient-to-br from-[#A87932] to-[#D9BD83] text-white shadow-[0_0_16px_rgba(201,164,92,0.45)]"
                          : isToday
                            ? "border-[#B58A49] bg-[#F7EACB] text-[#98702E] shadow-[0_0_12px_rgba(201,164,92,0.2)]"
                            : "border-[#E0D3BC] bg-white/80 text-[#B4A58E]"
                      }`}
                    >
                      {active ? "✓" : isToday ? "●" : "·"}

                      {isToday && (
                        <span className="absolute -inset-0.5 rounded-[14px] border border-[#C9A45C]/40" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div
              data-hover="28"
              className="relative mt-4 rounded-[18px] border border-[#D8C49C] bg-white/70 p-3.5 transition-all duration-500 hover:border-[#B58A49] hover:shadow-[0_8px_20px_rgba(112,79,35,0.1)]"
            >
              <div className="flex items-center gap-2">
                <span className="text-base">💡</span>

                <p className="text-xs font-bold text-[#33291D]">
                  Your daily inspiration
                </p>
              </div>

              <p className="mt-1 text-[10px] leading-4 text-[#786B58]">
                Complete a lesson, revise your notes or practise a beauty
                technique. Small daily steps can lead to wonderful skills.
              </p>
            </div>
          </div>
        </div>

        <p className="text-[10px] leading-4 text-[#9A896F]">
          This is a temporary local check-in preview. It does not represent
          historical attendance or a verified learning streak.
        </p>
      </section>

      {/* 6. TIMELINE STUDY PLANNER */}
      <section className="space-y-3">
        <StudioHeading
          eyebrow="ORGANISE YOUR LEARNING"
          title="Smart Study Planner"
          description="Turn your learning goals into a visual timeline and celebrate every completed task."
          icon="🗓️"
        />

        <div
          data-hover="29"
          className="relative overflow-hidden rounded-[26px] border border-[#D8C49C] bg-gradient-to-br from-[#FFFDF8] to-[#F4E9D7] p-4 shadow-[0_10px_26px_rgba(112,79,35,0.07)] sm:rounded-[30px] sm:p-5"
        >
          <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-[#D9BD83]/20 blur-[55px]" />

          <div className="relative flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[9px] font-bold tracking-[0.2em] text-[#98702E]">
                YOUR PERSONAL SCHEDULE
              </p>

              <h3 className="mt-0.5 text-base font-bold text-[#33291D]">
                Today&apos;s learning journey
              </h3>

              <p className="mt-0.5 text-[10px] text-[#786B58]">
                One task at a time. One skill at a time.
              </p>
            </div>

            <div className="rounded-2xl border border-[#D8C49C] bg-white/85 px-4 py-2 text-center shadow-sm">
              <p className="text-lg font-bold leading-tight text-[#98702E]">
                {plannerCompleted}/{plannerTasks.length}
              </p>

              <p className="text-[8px] font-bold tracking-wider text-[#9A896F]">
                TASKS COMPLETED
              </p>
            </div>
          </div>

          <div className="relative mt-3.5 h-1.5 overflow-hidden rounded-full bg-[#E8DCC6]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#98702E] via-[#C9A45C] to-[#E7CD95] transition-all duration-700"
              style={{
                width: `${
                  plannerTasks.length > 0
                    ? (plannerCompleted / plannerTasks.length) * 100
                    : 0
                }%`,
              }}
            />
          </div>

          <form
            data-hover="30"
            onSubmit={addPlannerTask}
            className="group/form relative mt-4 overflow-hidden rounded-[20px] border border-[#D8C49C] bg-white/70 p-3.5 shadow-sm transition-all duration-500 hover:border-[#A87932] hover:shadow-[0_10px_22px_rgba(112,79,35,0.12)] sm:p-4"
          >
            <div className="pointer-events-none absolute -right-8 -top-8 h-20 w-20 rounded-full bg-[#D9BD83]/20 blur-xl transition-transform duration-700 group-hover/form:scale-125" />

            <div className="relative mb-2.5 flex items-center gap-1.5">
              <span className="text-base text-[#B58A49] transition-transform duration-500 group-hover/form:rotate-90">
                ✦
              </span>

              <p className="text-xs font-bold text-[#33291D]">
                Create a new study goal
              </p>
            </div>

            <div className="relative grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_135px_auto]">
              <input
                type="text"
                value={newTask}
                onChange={(event) => setNewTask(event.target.value)}
                placeholder="What would you like to learn today?"
                maxLength={100}
                className="min-w-0 rounded-xl border border-[#D8C49C] bg-white px-3.5 py-2 text-xs text-[#33291D] outline-none transition-all duration-300 placeholder:text-[#A99A82] focus:border-[#A87932] focus:ring-2 focus:ring-[#D9BD83]/30"
              />

              <select
                value={newTaskTime}
                onChange={(event) => setNewTaskTime(event.target.value)}
                className="rounded-xl border border-[#D8C49C] bg-white px-3 py-2 text-xs text-[#786B58] outline-none transition-all duration-300 focus:border-[#A87932]"
              >
                {[
                  "7:00 AM",
                  "8:00 AM",
                  "9:00 AM",
                  "10:00 AM",
                  "11:00 AM",
                  "12:00 PM",
                  "1:00 PM",
                  "2:00 PM",
                  "3:00 PM",
                  "4:00 PM",
                  "5:00 PM",
                  "6:00 PM",
                  "7:00 PM",
                  "8:00 PM",
                  "9:00 PM",
                ].map((time) => (
                  <option key={time} value={time}>
                    {time}
                  </option>
                ))}
              </select>

              <button
                type="submit"
                disabled={!newTask.trim()}
                className={goldButton}
              >
                + Add task
              </button>
            </div>
          </form>

          <div className="relative mt-4">
            {plannerTasks.length > 0 ? (
              <div className="relative space-y-2.5">
                <div className="absolute bottom-6 left-[17px] top-6 w-px bg-gradient-to-b from-[#A87932] via-[#D9BD83] to-[#E8DCC6]" />

                {plannerTasks.map((task, index) => (
                  <article
                    key={task.id}
                    data-hover={effect(index + 29)}
                    className={`group/task relative flex items-center gap-3 rounded-[18px] border px-3.5 py-2.5 transition-all duration-500 hover:translate-x-1 hover:shadow-[0_10px_20px_rgba(112,79,35,0.12)] sm:gap-4 sm:px-4 sm:py-3 ${
                      task.done
                        ? "border-[#D8C49C] bg-[#F4EBD9]"
                        : "border-[#E0D3BC] bg-white/80 hover:border-[#C9A45C] hover:bg-[#FFFCF5]"
                    }`}
                  >
                    <div className="relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 border-[#D4B77E] bg-[#FFFDF8] text-[11px] font-bold text-[#98702E] shadow-sm transition-all duration-500 group-hover/task:scale-105 group-hover/task:shadow-[0_0_15px_rgba(201,164,92,0.35)]">
                      {task.done ? "✓" : String(index + 1).padStart(2, "0")}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-xs font-semibold transition-all duration-300 ${
                          task.done
                            ? "text-[#98702E] line-through"
                            : "text-[#33291D] group-hover/task:text-[#98702E]"
                        }`}
                      >
                        {task.title}
                      </p>

                      <p className="mt-0.5 flex items-center gap-1 text-[10px] text-[#786B58]">
                        <span className="text-[#B58A49]">◷</span>
                        {task.time}
                      </p>
                    </div>

                    <label className="flex shrink-0 items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={task.done}
                        onChange={() =>
                          setPlannerTasks((previous) =>
                            previous.map((item) =>
                              item.id === task.id
                                ? { ...item, done: !item.done }
                                : item,
                            ),
                          )
                        }
                        aria-label={`Mark ${task.title} as ${
                          task.done ? "incomplete" : "complete"
                        }`}
                        className="h-4 w-4 accent-[#A87932]"
                      />

                      <span
                        className={`hidden rounded-full px-2 py-0.5 text-[8px] font-bold sm:inline-flex ${
                          task.done
                            ? "bg-[#E7D9B9] text-[#98702E]"
                            : "bg-[#F1EADF] text-[#A08D70]"
                        }`}
                      >
                        {task.done ? "DONE" : "TO DO"}
                      </span>
                    </label>

                    <button
                      type="button"
                      aria-label={`Delete ${task.title}`}
                      onClick={() =>
                        setPlannerTasks((previous) =>
                          previous.filter((item) => item.id !== task.id),
                        )
                      }
                      className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-xs text-[#A08D70] transition-all duration-300 hover:rotate-90 hover:bg-[#F5E5D9] hover:text-[#A35D43]"
                    >
                      ✕
                    </button>
                  </article>
                ))}
              </div>
            ) : (
              <div
                data-hover="30"
                className="rounded-[20px] border border-dashed border-[#D8C49C] bg-white/55 px-4 py-5 text-center transition-all duration-500 hover:border-[#B58A49] hover:bg-[#FFF9ED]"
              >
                <span className="text-2xl">📝</span>

                <p className="mt-1.5 text-xs font-bold text-[#98702E]">
                  Your planner is ready for a new goal.
                </p>

                <p className="mt-0.5 text-[10px] text-[#786B58]">
                  Add your first study task above.
                </p>
              </div>
            )}
          </div>

          <p className="relative mt-3.5 text-[10px] leading-4 text-[#9A896F]">
            Your planner is currently stored only in this page&apos;s frontend
            state. It is not connected to calendar reminders or database storage.
          </p>
        </div>
      </section>

      {/* FOOTER */}
      <div
        data-hover="19"
        className="group/footer relative overflow-hidden rounded-[22px] border border-[#D8C49C] bg-gradient-to-r from-[#FFFDF8] via-[#F7EBD5] to-[#EFE0C3] px-4 py-4 text-center shadow-sm transition-all duration-500 hover:-translate-y-0.5 hover:border-[#C9A45C] hover:shadow-[0_12px_28px_rgba(112,79,35,0.14)] sm:px-6"
      >
        <span className="inline-block text-lg transition-transform duration-500 group-hover/footer:scale-110 group-hover/footer:rotate-6">
          ✦ 👑 ✦
        </span>

        <p className="mt-1.5 text-[10px] font-bold tracking-[0.2em] text-[#98702E]">
          YOUR BEAUTY JOURNEY, YOUR ACHIEVEMENTS
        </p>

        <p className="mt-1 text-[10px] leading-4 text-[#786B58]">
          LEARNING STUDIO PREVIEW · Your current interactions are temporary.
          Database storage, cross-device syncing and real reminders can be
          connected in a future upgrade.
        </p>
      </div>
    </section>
  );
}

function StudioHeading({
  eyebrow,
  title,
  description,
  icon,
}: {
  eyebrow: string;
  title: string;
  description: string;
  icon: string;
}) {
  return (
    <div className="group/heading flex items-start gap-3">
      <div className="relative grid h-10 w-10 shrink-0 place-items-center rounded-[14px] border border-[#D8C49C] bg-gradient-to-br from-[#FFFDF8] to-[#F0E0C2] text-xl shadow-[0_4px_12px_rgba(112,79,35,0.08)] transition-all duration-500 group-hover/heading:-translate-y-0.5 group-hover/heading:rotate-6 group-hover/heading:scale-105 group-hover/heading:shadow-[0_0_20px_rgba(168,121,50,0.3)]">
        {icon}

        <span className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full border border-[#D8C49C] bg-white text-[8px] text-[#98702E] transition-transform duration-700 group-hover/heading:rotate-180">
          ✦
        </span>
      </div>

      <div>
        <p className="text-[9px] font-bold tracking-[0.24em] text-[#98702E]">
          {eyebrow}
        </p>

        <h2 className="mt-0.5 text-lg font-bold tracking-tight text-[#33291D] transition-colors duration-300 group-hover/heading:text-[#98702E] sm:text-xl">
          {title}
        </h2>

        <p className="mt-0.5 text-[11px] leading-4 text-[#786B58]">
          {description}
        </p>
      </div>
    </div>
  );
}

function MiniStat({
  label,
  value,
  icon,
  hover,
}: {
  label: string;
  value: number | string;
  icon: string;
  hover: string;
}) {
  return (
    <div
      data-hover={hover}
      className="group/stat relative isolate overflow-hidden rounded-xl border border-[#D8C49C]/80 bg-white/70 p-3 shadow-sm transition-all duration-500 hover:-translate-y-1 hover:scale-[1.01] hover:border-[#C9A45C] hover:bg-white hover:shadow-[0_0_20px_rgba(168,121,50,0.2)]"
    >
      <div className="pointer-events-none absolute -right-6 -top-6 h-16 w-16 rounded-full bg-[#D9BD83]/20 blur-xl transition-all duration-700 group-hover/stat:scale-125 group-hover/stat:bg-[#D9BD83]/50" />

      <div className="relative flex items-center justify-between gap-2">
        <p className="text-lg font-bold leading-tight text-[#98702E] transition-transform duration-500 group-hover/stat:scale-105">
          {value}
        </p>

        <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#F7EACB] text-xs transition-all duration-500 group-hover/stat:rotate-12 group-hover/stat:scale-110 group-hover/stat:shadow-sm">
          {icon}
        </span>
      </div>

      <p className="relative mt-1.5 text-[9px] font-medium text-[#786B58]">
        {label}
      </p>
    </div>
  );
}
