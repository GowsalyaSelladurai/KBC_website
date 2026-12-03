import Link from "next/link";
import { ArrowUpRight, Clock3, PlayCircle, Video } from "lucide-react";

export type PublicCourse = {
  id: string;
  courseCode: string;
  title: string;
  description: string;
  imageUrl: string | null;
  duration: string;
  price: number;
  lessonCount: number;
  enrollmentStatus?: "active" | "expired" | "none";
};

export default function CourseCard({ c }: { c: PublicCourse }) {
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[22px] border border-[#E5D6BC] bg-white shadow-[0_5px_20px_rgba(60,40,15,0.05)] transition-all duration-300 hover:-translate-y-1 hover:border-[#C9A45C]/70 hover:shadow-[0_14px_30px_rgba(60,40,15,0.10)]">
      {/* Image */}
      <div className="relative mx-3 mt-3 h-[190px] overflow-hidden rounded-[16px] bg-[#F0E8DB]">
        <img
          src={c.imageUrl || "/makeup.png"}
          alt={c.title}
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
        />

        <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />

        {/* Duration */}
        <div className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-[11px] font-medium text-[#51432E] shadow-sm">
          <Clock3 className="h-3.5 w-3.5 text-[#A77B32]" />
          {c.duration}
        </div>

        {/* Enrollment Status Badge */}
        {c.enrollmentStatus === "active" && (
          <div className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full border border-[#C9A45C]/60 bg-[#FAF5ED]/95 px-2.5 py-1 text-[10px] font-semibold text-[#795936] shadow-sm">
            ✓ Already Enrolled
          </div>
        )}
        {c.enrollmentStatus === "expired" && (
          <div className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50/95 px-2.5 py-1 text-[10px] font-semibold text-amber-800 shadow-sm">
            Access Expired
          </div>
        )}

        {/* Image title */}
        <div className="absolute bottom-4 left-4 right-4">
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#E8D19A]">
            KBC Signature
          </p>
          <h3 className="text-xl font-bold leading-tight text-white drop-shadow-sm">
            {c.title}
          </h3>
        </div>
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col px-4 pb-4 pt-3">
        {/* Description */}
        <p className="line-clamp-3 text-[13px] leading-5 text-[#716758]">
          {c.description ||
            "Develop your skills with structured beauty training and professional video lessons."}
        </p>

        {/* Course info */}
        <div className="mt-4 flex items-center gap-5 border-y border-[#EFE5D5] py-3">
          <div className="flex items-center gap-2">
            <Video className="h-4 w-4 text-[#A77B32]" />
            <div>
              <p className="text-[10px] text-[#968875]">Lessons</p>
              <p className="text-xs font-semibold text-[#332A21]">
                {c.lessonCount} Videos
              </p>
            </div>
          </div>

          <div className="h-7 w-px bg-[#E8DCC8]" />

          <div className="flex items-center gap-2">
            <Clock3 className="h-4 w-4 text-[#A77B32]" />
            <div>
              <p className="text-[10px] text-[#968875]">Duration</p>
              <p className="text-xs font-semibold text-[#332A21]">
                {c.duration}
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-auto flex items-center justify-between gap-2 pt-4">
          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[0.15em] text-[#968875]">
              Course Fee
            </p>
            <p className="mt-1 text-xl font-bold text-[#302519]">
              ₹{c.price.toLocaleString("en-IN")}
            </p>
          </div>

          <Link
            href={
              c.enrollmentStatus === "active"
                ? `/learn/${c.id}`
                : `/courses/${c.id}`
            }
            className="inline-flex items-center gap-2 rounded-xl bg-[#24221C] px-3.5 py-3 text-xs font-semibold text-[#F5E8C8] transition-all duration-300 hover:bg-[#A77B32] hover:text-white active:scale-95"
          >
            <PlayCircle className="h-4 w-4" />
            {c.enrollmentStatus === "active"
              ? "Continue Learning"
              : "Enroll Now"}
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
