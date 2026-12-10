"use client";

import { useState } from "react";
import WhatsAppEnrollModal, {
  type EnrollableCourse,
} from "@/portals/visitor/components/WhatsAppEnrollModal";

export type EnrollStudentProfile = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
};

export default function EnrollButton({
  course,
  student = null,
  otherEligibleCourses = [],
}: {
  course: {
    id: number;
    name: string;
    courseCode?: string | null;
    days: number;
    price: number;
  };
  student?: EnrollStudentProfile | null;
  otherEligibleCourses?: EnrollableCourse[];
}) {
  const [waOpen, setWaOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setWaOpen(true)}
        className="w-full rounded-2xl border border-[#C9A45C]/40 bg-[#24221C] px-5 py-4 text-center text-sm font-semibold text-[#F5E8C8] shadow-[0_8px_20px_rgba(36,34,28,0.16)] transition duration-200 hover:border-[#A77B32] hover:bg-[#A77B32] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A45C] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF5ED] active:scale-[0.99]"
      >
        Enroll Now
      </button>

      <WhatsAppEnrollModal
        open={waOpen}
        onClose={() => setWaOpen(false)}
        primaryCourse={{
          id: course.id,
          name: course.name,
          courseCode: course.courseCode ?? null,
          days: course.days,
          price: course.price,
        }}
        otherEligibleCourses={otherEligibleCourses}
        student={student}
      />
    </>
  );
}
