
import Link from "next/link";
import {
  ArrowRight,
  Camera,
  Check,
  ChevronRight,
  Crown,
  ScanFace,
  Sparkles,
  WandSparkles,
} from "lucide-react";

const styles = [
  {
    number: "01",
    name: "Modern Fade",
    category: "MEN'S STYLE",
    symbol: "✂",
  },
  {
    number: "02",
    name: "Elegant Layers",
    category: "WOMEN'S STYLE",
    symbol: "✦",
  },
  {
    number: "03",
    name: "Classic Bob",
    category: "WOMEN'S STYLE",
    symbol: "✧",
  },
];

export default function VirtualBeautyStudioPreview() {
  return (
    <section className="relative overflow-hidden bg-[#100F0D] px-5 py-20 text-[#FAF5ED] md:px-10 md:py-28">
      {/* Background decoration */}
      <div className="pointer-events-none absolute -left-40 top-20 h-96 w-96 rounded-full bg-[#C9A45C]/10 blur-[120px]" />
      <div className="pointer-events-none absolute -right-40 bottom-0 h-96 w-96 rounded-full bg-[#C9A45C]/10 blur-[120px]" />

      <div className="relative mx-auto max-w-7xl">

        {/* Section heading */}
        <div className="mx-auto mb-14 max-w-3xl text-center">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#C9A45C]/40 bg-[#C9A45C]/10 px-5 py-2 text-xs font-semibold tracking-[0.2em] text-[#E6C887]">
            <Sparkles size={15} />
            INTRODUCING A NEW EXPERIENCE
          </div>

          <h2 className="font-serif text-4xl font-medium leading-tight sm:text-5xl md:text-6xl">
            Your Face.
            <span className="block text-[#D5B474]">
              Your Style. Your Beauty.
            </span>
          </h2>

          <p className="mx-auto mt-6 max-w-2xl text-sm leading-7 text-[#D0C7B8] md:text-base">
            Discover your perfect hairstyle with KBC Virtual Beauty Studio.
            Upload your photo, explore stunning hairstyles and preview your
            transformation before visiting our salon.
          </p>
        </div>

        {/* Main content */}
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20">

          {/* Left: Studio visual */}
          <div className="relative mx-auto w-full max-w-xl">
            <div className="absolute -inset-4 rounded-[35px] bg-gradient-to-br from-[#C9A45C]/20 via-transparent to-[#C9A45C]/10 blur-2xl" />

            <div className="relative overflow-hidden rounded-[30px] border border-[#C9A45C]/30 bg-gradient-to-br from-[#29241B] via-[#171511] to-[#0C0B09] p-5 sm:p-8">

              <div className="mb-8 flex items-center justify-between">
                <div>
                  <p className="text-xs tracking-[0.25em] text-[#C9A45C]">
                    KBC EXCLUSIVE
                  </p>
                  <h3 className="mt-2 font-serif text-2xl text-[#F5E8CC]">
                    Virtual Beauty Studio
                  </h3>
                </div>

                <div className="rounded-full border border-[#C9A45C]/30 bg-[#C9A45C]/10 p-3">
                  <Crown className="text-[#D9B875]" size={23} />
                </div>
              </div>

              {/* Virtual mirror */}
              <div className="relative flex min-h-[340px] items-center justify-center overflow-hidden rounded-[25px] border border-[#C9A45C]/30 bg-gradient-to-b from-[#393126] via-[#201C16] to-[#100F0D] sm:min-h-[390px]">

                <div className="absolute inset-5 rounded-[100px] border border-[#C9A45C]/20" />

                <div className="absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#C9A45C]/10 blur-[70px]" />

                {/* Decorative face silhouette */}
                <div className="relative z-10 flex flex-col items-center">
                  <div className="relative mb-4 flex h-44 w-36 items-center justify-center rounded-[48%_48%_45%_45%] border border-[#D9B875]/40 bg-gradient-to-b from-[#BDA17B] to-[#715A43] shadow-[0_0_50px_rgba(201,164,92,0.16)]">

                    <div className="absolute -top-7 h-20 w-36 rounded-t-[90px] bg-gradient-to-b from-[#211B16] to-[#4B3826]" />

                    <div className="absolute left-7 top-[76px] h-2 w-3 rounded-full bg-[#392B21]" />
                    <div className="absolute right-7 top-[76px] h-2 w-3 rounded-full bg-[#392B21]" />

                    <div className="absolute bottom-9 h-1 w-7 rounded-full bg-[#70483D]" />
                  </div>

                  <div className="h-24 w-52 rounded-t-[100px] border border-[#D9B875]/30 bg-gradient-to-b from-[#B99B70] to-[#725B42]" />

                  <div className="absolute bottom-6 rounded-full border border-[#D9B875]/40 bg-[#15120E]/90 px-4 py-2 text-xs tracking-widest text-[#E6C887]">
                    YOUR VIRTUAL MIRROR
                  </div>
                </div>

                {/* Scan indicator */}
                <div className="absolute left-5 top-5 flex items-center gap-2 rounded-full border border-[#C9A45C]/30 bg-black/40 px-3 py-2 text-xs text-[#E6C887]">
                  <ScanFace size={15} />
                  AI FACE PREVIEW
                </div>

                <div className="absolute right-5 top-5 animate-pulse rounded-full bg-[#C9A45C] px-3 py-1 text-[10px] font-bold tracking-wider text-black">
                  STUDIO
                </div>
              </div>

              {/* Camera options */}
              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="flex items-center justify-center gap-2 rounded-xl border border-[#C9A45C]/40 bg-[#C9A45C]/10 p-3 text-sm text-[#E6C887]">
                  <Camera size={17} />
                  Live Camera
                </div>

                <div className="flex items-center justify-center gap-2 rounded-xl border border-[#C9A45C]/40 bg-[#C9A45C]/10 p-3 text-sm text-[#E6C887]">
                  <ScanFace size={17} />
                  Upload Photo
                </div>
              </div>
            </div>

            {/* Floating label */}
            <div className="absolute -bottom-5 -right-2 rounded-2xl border border-[#C9A45C]/40 bg-[#211C14] px-5 py-3 shadow-xl sm:-right-6">
              <div className="flex items-center gap-2">
                <WandSparkles className="text-[#D9B875]" size={19} />
                <span className="text-sm font-medium text-[#F2DFB6]">
                  AI Beauty Experience
                </span>
              </div>
            </div>
          </div>

          {/* Right: Description */}
          <div>
            <p className="mb-4 text-xs font-semibold tracking-[0.25em] text-[#C9A45C]">
              DISCOVER YOUR NEXT LOOK
            </p>

            <h3 className="font-serif text-3xl leading-tight sm:text-4xl md:text-5xl">
              A New Hairstyle.
              <span className="block text-[#D5B474]">
                Before The First Cut.
              </span>
            </h3>

            <p className="mt-6 text-sm leading-7 text-[#C9C0B2] md:text-base">
              Not sure which hairstyle suits you? Let technology help you
              discover your next look. Explore different styles using your
              own photograph.
            </p>

            {/* Benefits */}
            <div className="mt-8 space-y-5">
              {[
                "Explore hairstyles for men and women",
                "Preview different haircuts on your photo",
                "Discover hair colours and new looks",
                "Compare your original and transformed look",
              ].map((item) => (
                <div key={item} className="flex items-center gap-3">
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#C9A45C]/15">
                    <Check size={14} className="text-[#D9B875]" />
                  </div>
                  <p className="text-sm text-[#E6DDCF]">{item}</p>
                </div>
              ))}
            </div>

            {/* Hairstyle categories */}
            <div className="mt-10">
              <p className="mb-4 text-xs tracking-[0.2em] text-[#C9A45C]">
                EXPLORE STYLE COLLECTIONS
              </p>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {styles.map((style) => (
                  <div
                    key={style.number}
                    className="rounded-xl border border-[#C9A45C]/20 bg-white/[0.03] p-4 transition-all duration-300 hover:border-[#C9A45C]/60 hover:bg-[#C9A45C]/10"
                  >
                    <span className="text-xl text-[#D9B875]">
                      {style.symbol}
                    </span>
                    <p className="mt-3 text-sm font-semibold text-[#F5E8CC]">
                      {style.name}
                    </p>
                    <p className="mt-1 text-[9px] tracking-widest text-[#A99B83]">
                      {style.category}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* CTA */}
            <Link
              href="/virtual-beauty-studio"
              className="group mt-9 inline-flex w-full items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-[#D8B875] via-[#C9A45C] to-[#A98243] px-7 py-4 text-sm font-bold text-[#17130D] shadow-[0_10px_35px_rgba(201,164,92,0.15)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_15px_40px_rgba(201,164,92,0.3)] sm:w-auto"
            >
              Enter Virtual Beauty Studio
              <ArrowRight
                size={19}
                className="transition-transform group-hover:translate-x-1"
              />
            </Link>

            <p className="mt-4 flex items-center gap-2 text-xs text-[#A99B83]">
              <Sparkles size={14} className="text-[#C9A45C]" />
              Your beauty journey begins with a new look.
              <ChevronRight size={13} />
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
