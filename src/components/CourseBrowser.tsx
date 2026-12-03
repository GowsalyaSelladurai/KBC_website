"use client";

import { useState } from "react";
import CourseCard, { PublicCourse } from "./CourseCard";

export default function CourseBrowser({
  courses = [],
  search = false,
}: {
  courses?: PublicCourse[];
  search?: boolean;
}) {
  const [q, setQ] = useState("");

  const list = courses.filter((c) =>
    c.title.toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <div>
      {/* Search */}
      {search && (
        <div className="mb-4">
          <div className="relative mx-auto max-w-xl">
            <svg
              className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#A18453]"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-4-4" strokeLinecap="round" />
            </svg>

            <input
              className="w-full rounded-2xl border border-[#C9A45C]/30 bg-[#FAF5ED] py-3.5 pl-12 pr-4 text-sm text-[#242424] outline-none transition-all placeholder:text-[#9A8D7B] focus:border-[#C9A45C] focus:ring-4 focus:ring-[#C9A45C]/10"
              placeholder="Find your perfect course..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </div>
      )}

      {/* Courses */}
      {list.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          
          {list.map((c) => (
            <CourseCard key={c.id} c={c} />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-[#C9A45C]/20 bg-[#FAF5ED] px-6 py-12 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[#C9A45C]/30 bg-white">
            <svg
              className="h-5 w-5 text-[#B18A45]"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-4-4" strokeLinecap="round" />
            </svg>
          </div>

          <p className="text-sm font-medium text-[#332A21]">
            {courses.length === 0
              ? "No published courses available yet."
              : "No courses match your search."}
          </p>

          {courses.length > 0 && q && (
            <button
              type="button"
              onClick={() => setQ("")}
              className="mt-3 text-xs font-medium text-[#A77B32] underline underline-offset-4 hover:text-[#7C5824]"
            >
              Clear search
            </button>
          )}
        </div>
      )}
    </div>
  );
}
