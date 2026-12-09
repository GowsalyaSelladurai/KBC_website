
"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  Camera,
  Check,
  ChevronRight,
  ImagePlus,
  RefreshCw,
  ScanFace,
  Sparkles,
  Upload,
  Video,
  X,
} from "lucide-react";

type Gender = "women" | "men";

type Hairstyle = {
  id: string;
  name: string;
  description: string;
  category: string;
};

const hairstyles: Record<Gender, Hairstyle[]> = {
  women: [
    {
      id: "long-layers",
      name: "Elegant Long Layers",
      description: "Soft flowing layers with natural volume.",
      category: "Long Hair",
    },
    {
      id: "classic-bob",
      name: "Classic Bob",
      description: "A timeless, polished shoulder-length look.",
      category: "Short Hair",
    },
    {
      id: "curtain-bangs",
      name: "Curtain Bangs",
      description: "Face-framing bangs with soft movement.",
      category: "Trendy",
    },
    {
      id: "wavy-hair",
      name: "Soft Wavy Hair",
      description: "Romantic waves with a natural finish.",
      category: "Wavy",
    },
    {
      id: "pixie-cut",
      name: "Modern Pixie",
      description: "A confident and contemporary short cut.",
      category: "Short Hair",
    },
    {
      id: "bridal-bun",
      name: "Elegant Bridal Bun",
      description: "A graceful updo for special occasions.",
      category: "Traditional",
    },
  ],
  men: [
    {
      id: "modern-fade",
      name: "Modern Fade",
      description: "Clean faded sides with a stylish top.",
      category: "Trending",
    },
    {
      id: "classic-pompadour",
      name: "Classic Pompadour",
      description: "Volume and elegance with a classic finish.",
      category: "Classic",
    },
    {
      id: "textured-crop",
      name: "Textured Crop",
      description: "A modern low-maintenance textured style.",
      category: "Short Hair",
    },
    {
      id: "side-part",
      name: "Elegant Side Part",
      description: "A neat and professional appearance.",
      category: "Formal",
    },
    {
      id: "curly-top",
      name: "Curly Top",
      description: "Natural curls with defined volume.",
      category: "Curly",
    },
    {
      id: "undercut",
      name: "Stylish Undercut",
      description: "Contrasting sides with a longer top.",
      category: "Trending",
    },
  ],
};

export default function VirtualBeautyStudioClient() {
  const [gender, setGender] = useState<Gender>("women");
  const [selectedStyle, setSelectedStyle] = useState("long-layers");
  const [photo, setPhoto] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [message, setMessage] = useState("");

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const currentStyles = hairstyles[gender];

  const selectedHairstyle =
    currentStyles.find((style) => style.id === selectedStyle) ??
    currentStyles[0];

  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;

      void videoRef.current.play().catch(() => {
        setCameraError("Unable to start the camera preview. Please try again.");
      });
    }
  }, [cameraActive]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  function stopCamera() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    setCameraActive(false);
  }

  async function startCamera() {
    setCameraError("");
    setMessage("");

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        "Camera access requires HTTPS or localhost and a supported browser."
      );
      return;
    }

    try {
      setCameraLoading(true);

      stopCamera();

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      streamRef.current = stream;
      setPhoto(null);
      setCameraActive(true);
    } catch (error) {
      const cameraError = error as DOMException;

      if (
        cameraError.name === "NotAllowedError" ||
        cameraError.name === "PermissionDeniedError"
      ) {
        setCameraError(
          "Camera permission was denied. Please allow camera access in your browser."
        );
      } else if (cameraError.name === "NotFoundError") {
        setCameraError("No camera was found on this device.");
      } else {
        setCameraError("Unable to access the camera. Please try again.");
      }
    } finally {
      setCameraLoading(false);
    }
  }

  function capturePhoto() {
    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (!video || !canvas || video.videoWidth === 0) {
      setCameraError("Camera is not ready yet. Please try again.");
      return;
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const context = canvas.getContext("2d");

    if (!context) {
      setCameraError("Unable to capture the photo.");
      return;
    }

    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    const capturedPhoto = canvas.toDataURL("image/jpeg", 0.9);

    setPhoto(capturedPhoto);
    setCameraError("");
    setMessage("Photo captured successfully!");

    stopCamera();
  }

  function handlePhotoUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) return;

    setCameraError("");
    setMessage("");

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      setCameraError("Please upload a JPG, PNG or WEBP image.");
      event.target.value = "";
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setCameraError("Your image must be smaller than 10 MB.");
      event.target.value = "";
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPhoto(reader.result);
        setMessage("Your photo is ready!");
        stopCamera();
      }
    };

    reader.onerror = () => {
      setCameraError("Unable to read this image. Please try another.");
    };

    reader.readAsDataURL(file);
    event.target.value = "";
  }

  function resetStudio() {
    stopCamera();
    setPhoto(null);
    setCameraError("");
    setMessage("");
  }

  function changeGender(nextGender: Gender) {
    stopCamera();
    setGender(nextGender);
    setSelectedStyle(
      nextGender === "women" ? "long-layers" : "modern-fade"
    );
    setCameraError("");
    setMessage("");
  }

  return (
    <main className="min-h-screen bg-[#FAF5ED] text-[#171411]">
      <section className="relative overflow-hidden bg-[#11100E] px-5 py-16 text-white sm:px-8 lg:py-24">
        <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-[#C9A45C]/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -left-20 h-96 w-96 rounded-full bg-[#C9A45C]/10 blur-3xl" />

        <div className="relative mx-auto max-w-6xl">
          <div className="mb-5 flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.3em] text-[#D8B979]">
            <Sparkles size={17} />
            KBC Saloon Academy
          </div>

          <h1 className="max-w-4xl font-serif text-4xl leading-tight sm:text-5xl lg:text-7xl">
            Discover Your
            <span className="block text-[#D8B979]">
              Perfect Hairstyle
            </span>
          </h1>

          <p className="mt-6 max-w-2xl text-base leading-8 text-white/65 sm:text-lg">
            Welcome to your personal virtual beauty studio. Upload your
            photo or use your camera, explore hairstyles and discover
            your next look.
          </p>

          <div className="mt-8 flex flex-wrap gap-3 text-sm text-white/75">
            <span className="rounded-full border border-white/15 px-4 py-2">
              <ScanFace className="mr-2 inline" size={16} />
              Personal hairstyle studio
            </span>
            <span className="rounded-full border border-white/15 px-4 py-2">
              <Sparkles className="mr-2 inline" size={16} />
              AI transformation ready for integration
            </span>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-8 lg:py-16">
        <div className="mb-10 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-[#A47B37]">
            Your personal makeover experience
          </p>
          <h2 className="mt-3 font-serif text-3xl sm:text-4xl">
            Enter Your Beauty Studio
          </h2>
          <p className="mt-3 text-sm text-[#71685B]">
            Choose your style, add your photo and get ready to explore.
          </p>
        </div>

        <div className="grid gap-8 lg:grid-cols-[0.85fr_1.15fr]">
          <div className="rounded-3xl border border-[#E8DCC7] bg-white p-5 shadow-[0_15px_50px_rgba(48,35,15,0.07)] sm:p-7">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-2xl">01. Choose your look</h3>
              <Sparkles className="text-[#B48A45]" />
            </div>

            <p className="mt-2 text-sm text-[#81776A]">
              Select the hairstyle collection you want to explore.
            </p>

            <div className="mt-6 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => changeGender("women")}
                className={`rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                  gender === "women"
                    ? "border-[#B58B49] bg-[#171411] text-[#E8C987]"
                    : "border-[#E8DCC7] text-[#5E5549] hover:border-[#B58B49]"
                }`}
              >
                Women&apos;s Styles
              </button>

              <button
                type="button"
                onClick={() => changeGender("men")}
                className={`rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                  gender === "men"
                    ? "border-[#B58B49] bg-[#171411] text-[#E8C987]"
                    : "border-[#E8DCC7] text-[#5E5549] hover:border-[#B58B49]"
                }`}
              >
                Men&apos;s Styles
              </button>
            </div>

            <div className="mt-7 space-y-3">
              {currentStyles.map((style) => {
                const isSelected = selectedStyle === style.id;

                return (
                  <button
                    type="button"
                    key={style.id}
                    onClick={() => setSelectedStyle(style.id)}
                    className={`flex w-full items-center gap-4 rounded-2xl border p-4 text-left transition ${
                      isSelected
                        ? "border-[#B58B49] bg-[#FAF5ED]"
                        : "border-[#EEE8DE] bg-white hover:border-[#D0B47D]"
                    }`}
                  >
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                        isSelected
                          ? "bg-[#171411] text-[#E8C987]"
                          : "bg-[#F5F0E8] text-[#9A773D]"
                      }`}
                    >
                      <Sparkles size={19} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-[#28221B]">
                        {style.name}
                      </p>
                      <p className="mt-1 text-xs text-[#82796D]">
                        {style.description}
                      </p>
                      <span className="mt-2 inline-block text-[10px] font-bold uppercase tracking-wider text-[#A47B37]">
                        {style.category}
                      </span>
                    </div>

                    {isSelected ? (
                      <Check className="shrink-0 text-[#A47B37]" />
                    ) : (
                      <ChevronRight className="shrink-0 text-[#A89A84]" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-3xl border border-[#E8DCC7] bg-white p-5 shadow-[0_15px_50px_rgba(48,35,15,0.07)] sm:p-7">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-serif text-2xl">02. Your beauty mirror</h3>
                <p className="mt-2 text-sm text-[#81776A]">
                  Upload an image or open your camera.
                </p>
              </div>
              <ScanFace className="shrink-0 text-[#B48A45]" size={28} />
            </div>

            <div className="relative mt-6 flex min-h-[350px] items-center justify-center overflow-hidden rounded-2xl border border-[#D8C49D] bg-[#171411] p-3 sm:min-h-[440px]">
              {photo ? (
                <img
                  src={photo}
                  alt="Your uploaded hairstyle preview"
                  className="max-h-[520px] w-full rounded-xl object-contain"
                />
              ) : cameraActive ? (
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className="max-h-[520px] w-full rounded-xl object-contain"
                />
              ) : (
                <div className="px-6 text-center">
                  <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full border border-[#C9A45C]/40 bg-[#C9A45C]/10">
                    <Camera size={38} className="text-[#D8B979]" />
                  </div>
                  <h4 className="mt-6 font-serif text-2xl text-white">
                    Your virtual mirror awaits
                  </h4>
                  <p className="mx-auto mt-3 max-w-sm text-sm leading-7 text-white/50">
                    Upload a clear front-facing photo or activate your
                    camera to begin exploring your beauty styles.
                  </p>
                </div>
              )}

              {cameraActive && (
                <div className="absolute left-4 top-4 rounded-full bg-black/60 px-3 py-2 text-xs text-white">
                  <span className="mr-2 inline-block h-2 w-2 rounded-full bg-red-500" />
                  LIVE CAMERA
                </div>
              )}
            </div>

            <canvas ref={canvasRef} className="hidden" />

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center justify-center gap-2 rounded-xl border border-[#B58B49] px-4 py-3 font-semibold text-[#795B2D] transition hover:bg-[#FAF5ED]"
              >
                <Upload size={18} />
                Upload Photo
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handlePhotoUpload}
              />

              {!cameraActive ? (
                <button
                  type="button"
                  onClick={startCamera}
                  disabled={cameraLoading}
                  className="flex items-center justify-center gap-2 rounded-xl bg-[#171411] px-4 py-3 font-semibold text-[#E8C987] transition hover:bg-[#342B1F] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {cameraLoading ? (
                    <RefreshCw size={18} className="animate-spin" />
                  ) : (
                    <Video size={18} />
                  )}
                  {cameraLoading ? "Opening..." : "Open Camera"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={capturePhoto}
                  className="flex items-center justify-center gap-2 rounded-xl bg-[#171411] px-4 py-3 font-semibold text-[#E8C987] transition hover:bg-[#342B1F]"
                >
                  <Camera size={18} />
                  Capture Photo
                </button>
              )}
            </div>

            {cameraActive && (
              <button
                type="button"
                onClick={stopCamera}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 px-4 py-3 text-sm font-semibold text-red-600 hover:bg-red-50"
              >
                <X size={17} />
                Close Camera
              </button>
            )}

            {cameraError && (
              <p className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {cameraError}
              </p>
            )}

            {message && (
              <p className="mt-4 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700">
                {message}
              </p>
            )}

            {photo && (
              <button
                type="button"
                onClick={resetStudio}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-[#E8DCC7] px-4 py-3 text-sm font-semibold text-[#6D6254] hover:bg-[#FAF5ED]"
              >
                <RefreshCw size={16} />
                Remove Photo and Start Again
              </button>
            )}

            <div className="mt-7 rounded-2xl bg-[#FAF5ED] p-5">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#A47B37]">
                Selected hairstyle
              </p>
              <h4 className="mt-2 font-serif text-xl">
                {selectedHairstyle.name}
              </h4>
              <p className="mt-1 text-sm text-[#81776A]">
                {selectedHairstyle.description}
              </p>

              <button
                type="button"
                disabled
                className="mt-5 flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-[#171411] px-5 py-4 font-semibold text-[#E8C987] opacity-70"
              >
                <Sparkles size={18} />
                AI Transformation – Coming Next
              </button>

              <p className="mt-3 text-center text-xs leading-5 text-[#8A7F70]">
                Your hairstyle selection is ready. Realistic AI photo
                transformation will be connected in the next development
                step.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-8 rounded-2xl border border-[#E8DCC7] bg-white p-5 text-sm leading-7 text-[#746B60]">
          <div className="flex items-center gap-2 font-semibold text-[#8B6A35]">
            <ImagePlus size={18} />
            Your photo privacy
          </div>
          Your photo is previewed in your browser. This version does not
          send your photo to an AI service or save it to the KBC database.
          Close the page to end the current session.
        </div>
      </section>
    </main>
  );
}
