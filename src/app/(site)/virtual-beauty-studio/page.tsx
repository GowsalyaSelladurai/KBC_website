
import dynamic from "next/dynamic";
import VirtualBeautyStudioClient from "@/components/VirtualBeautyStudio/VirtualBeautyStudioClient";

const VirtualSalonChair3D = dynamic(
  () => import("@/components/VirtualBeautyStudio/VirtualSalonChair3D"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[540px] items-center justify-center rounded-3xl bg-[#11100E] text-[#D8B979] sm:h-[650px]">
        Loading KBC 3D Salon Chair...
      </div>
    ),
  }
);

export const metadata = {
  title: "Virtual Beauty Studio | KBC Saloon Academy",
  description:
    "Explore hairstyles and preview your next look with KBC Virtual Beauty Studio.",
};

export default function VirtualBeautyStudioPage() {
  return (
    <main className="min-h-screen bg-[#FAF5ED]">
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-8">
        {/* PAGE INTRO */}
        <div className="mb-8 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-[#A47B37]">
            KBC Virtual Beauty Studio
          </p>

          <h1 className="mt-3 font-serif text-3xl text-[#171411] sm:text-5xl">
            Your Luxury Virtual Salon
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-[#71685B] sm:text-base">
            Welcome to your virtual salon. Explore our luxury 3D salon chair
            and discover different hairstyles and makeover possibilities.
          </p>
        </div>

        {/* 3D SALON CHAIR */}
        <div>
          <VirtualSalonChair3D />
        </div>

        {/* CHAIR FEATURES */}
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {[
            {
              title: "360° View",
              description: "Rotate the chair to explore every angle.",
            },
            {
              title: "Luxury Finish",
              description: "Black leather with champagne-gold details.",
            },
            {
              title: "Interactive Design",
              description: "Drag to rotate and scroll to zoom.",
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-[#E8DCC7] bg-white p-5 text-center"
            >
              <h2 className="font-serif text-xl text-[#8B6A35]">
                {item.title}
              </h2>
              <p className="mt-2 text-sm text-[#81776A]">
                {item.description}
              </p>
            </div>
          ))}
        </div>

        {/* PHOTO UPLOAD AND CAMERA FEATURE */}
        <div className="mt-16 border-t border-[#E8DCC7] pt-12">
          <div className="mb-8 text-center">
            <p className="text-xs font-bold uppercase tracking-[0.3em] text-[#A47B37]">
              Your Makeover Experience
            </p>

            <h2 className="mt-3 font-serif text-3xl text-[#171411] sm:text-4xl">
              Discover Your New Look
            </h2>

            <p className="mx-auto mt-3 max-w-2xl text-sm leading-7 text-[#71685B]">
              Upload a photo or use your camera to explore hairstyle
              selections and makeover possibilities.
            </p>
          </div>

          <VirtualBeautyStudioClient />
        </div>
      </section>
    </main>
  );
}
