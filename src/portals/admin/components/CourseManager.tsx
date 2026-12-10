"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import DeleteCourseModal from "./courses/DeleteCourseModal";

type CourseStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";

type Lesson = {
  id: string;
  title: string;
  durationSeconds: number | null;
  isPreview: boolean;
};

type Module = {
  id: string;
  title: string;
  sortOrder: number;
  lessons: Lesson[];
};

type Course = {
  id: string;
  courseCode: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  duration: string | null;
  price: number | string;
  status: CourseStatus;
  learningPoints: { id: string; content: string; sortOrder: number }[];
  modules: Module[];
  createdAt: string;
  updatedAt: string;
};

function getCategory(course: Course): { name: string; style: string } {
  const text =
    `${course.title} ${course.courseCode} ${course.description || ""}`.toLowerCase();

  const neutralPill = "border-[#C9A45C]/40 bg-[#FAF5ED] text-[#765A2A]";

  if (text.includes("hair")) {
    return { name: "Hair Styling", style: neutralPill };
  }

  if (text.includes("nail")) {
    return { name: "Nail Art", style: neutralPill };
  }

  if (text.includes("skin") || text.includes("facial")) {
    return { name: "Skincare", style: neutralPill };
  }

  if (text.includes("bridal") || text.includes("wedding")) {
    return { name: "Bridal Makeup", style: neutralPill };
  }

  if (
    text.includes("saree") ||
    text.includes("drape") ||
    text.includes("styling")
  ) {
    return { name: "Styling & Draping", style: neutralPill };
  }

  return { name: "Makeup", style: neutralPill };
}

function StatusBadge({ status }: { status: CourseStatus }) {
  if (status === "PUBLISHED") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-200 bg-white/95 px-3 py-1 text-[11px] font-semibold text-[#43835B] shadow-sm">
        <span className="h-1.5 w-1.5 rounded-full bg-[#43835B]" />
        Published
      </span>
    );
  }

  if (status === "DRAFT") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#C9A45C]/45 bg-white/95 px-3 py-1 text-[11px] font-semibold text-[#765A2A] shadow-sm">
        <span className="h-1.5 w-1.5 rounded-full bg-[#C9A45C]" />
        Draft
      </span>
    );
  }

  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-stone-200 bg-white/95 px-3 py-1 text-[11px] font-semibold text-stone-600 shadow-sm">
      <span className="h-1.5 w-1.5 rounded-full bg-stone-500" />
      Archived
    </span>
  );
}

function formatPrice(value: number | string) {
  const num = Number(value);

  if (Number.isNaN(num)) return "₹0";

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(num);
}

export default function CourseManager() {
  const router = useRouter();

  const [courses, setCourses] = useState<Course[]>([]);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: 20,
    totalCount: 0,
    totalPages: 1,
  });
  const [summary, setSummary] = useState<{
    total: number;
    published: number;
    draft: number;
    lessons: number;
  } | null>(null);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("newest");
  const latestRequestIdRef = useRef(0);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    title: string;
  } | null>(null);

  const [deleteMessage, setDeleteMessage] = useState("");

  const fetchCourses = useCallback(
    async (
      signal?: AbortSignal,
      targetPage = page,
      filters?: {
        search?: string;
        status?: string;
        category?: string;
        sortBy?: string;
      },
    ) => {
      const requestId = ++latestRequestIdRef.current;
      setLoading(true);
      setError("");

      const activeSearch = (filters?.search ?? debouncedQuery).trim();
      const activeStatus = filters?.status ?? statusFilter;
      const activeCategory = filters?.category ?? categoryFilter;
      const activeSortBy = filters?.sortBy ?? sortBy;

      const qs = new URLSearchParams({
        page: String(targetPage),
        pageSize: "20",
        status: activeStatus,
        category: activeCategory,
        sortBy: activeSortBy,
        _t: String(Date.now()),
      });
      if (activeSearch) {
        qs.set("search", activeSearch);
      }

      try {
        const response = await fetch(`/api/admin/courses?${qs.toString()}`, {
          cache: "no-store",
          signal,
        });

        if (!response.ok) {
          throw new Error("Unable to load courses right now.");
        }

        const payload:
          | Course[]
          | {
              courses?: Course[];
              pagination?: {
                page: number;
                pageSize: number;
                totalCount: number;
                totalPages: number;
              };
              summary?: {
                total: number;
                published: number;
                draft: number;
                lessons: number;
              };
            } = await response.json();

        if (signal?.aborted || requestId !== latestRequestIdRef.current) {
          return;
        }

        const list = Array.isArray(payload)
          ? payload
          : Array.isArray(payload.courses)
            ? payload.courses
            : [];
        setCourses(list);
        if (!Array.isArray(payload) && payload.pagination) {
          setPagination(payload.pagination);
        } else {
          setPagination({
            page: 1,
            pageSize: 20,
            totalCount: list.length,
            totalPages: 1,
          });
        }
        if (!Array.isArray(payload) && payload.summary) {
          setSummary(payload.summary);
        } else {
          setSummary(null);
        }
      } catch (err) {
        if (
          signal?.aborted ||
          requestId !== latestRequestIdRef.current ||
          (err instanceof Error && err.name === "AbortError")
        ) {
          return;
        }

        console.error("Error loading courses:", err);
        setError("Unable to load courses right now. Please try again.");
      } finally {
        if (!signal?.aborted && requestId === latestRequestIdRef.current) {
          setLoading(false);
        }
      }
    },
    [page, debouncedQuery, statusFilter, categoryFilter, sortBy],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPage(1);
      setDebouncedQuery(query);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    setPage(1);
  }, [statusFilter, categoryFilter, sortBy]);

  useEffect(() => {
    const controller = new AbortController();

    void fetchCourses(controller.signal, page);

    return () => controller.abort();
  }, [page, fetchCourses]);

  useEffect(() => {
    if (!openMenuId) return;

    const close = () => setOpenMenuId(null);

    window.addEventListener("click", close);

    return () => window.removeEventListener("click", close);
  }, [openMenuId]);

  const stats = useMemo(() => {
    if (summary) {
      return summary;
    }

    const activeCourses = courses.filter((c) => c.status !== "ARCHIVED");

    const published = courses.filter((c) => c.status === "PUBLISHED").length;

    const draft = courses.filter((c) => c.status === "DRAFT").length;

    const totalLessons = activeCourses.reduce(
      (sum, c) =>
        sum +
        (c.modules?.reduce((mSum, m) => mSum + (m.lessons?.length || 0), 0) ||
          0),
      0,
    );

    return {
      total: activeCourses.length,
      published,
      draft,
      lessons: totalLessons,
    };
  }, [courses, summary]);

  const filteredCourses = courses;

  const courseGridClass =
    "grid w-full min-w-0 grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3";

  return (
    <div className="animate-kbc-in relative mx-auto w-full min-w-0 max-w-[1600px] overflow-hidden space-y-7 rounded-none bg-[#FAF5ED] px-4 pt-5 pb-24 text-[#121414] sm:px-6 sm:pt-6 sm:pb-24 lg:px-8 lg:pt-8 lg:pb-24">
      {/* HERO HEADER */}
      <div className="relative space-y-6">
        <div className="relative isolate min-h-[230px] overflow-hidden rounded-[24px] border border-[#E8D8C5] bg-[#FAF5ED] shadow-[0_4px_20px_rgba(201,164,92,0.06)] sm:min-h-[260px] lg:min-h-[290px]">
          {/* RIGHT SIDE HERO IMAGE */}
          <div className="absolute inset-y-0 right-0 w-[58%] overflow-hidden sm:w-[55%] lg:w-[57%]">
            <img
              src="/images/courses-header.png"
              alt=""
              className="h-full w-full object-cover object-[center_30%]"
            />

            <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#FAF5ED]/10 via-transparent to-transparent" />
          </div>

          {/* CURVED IVORY OVERLAY */}
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full"
            viewBox="0 0 1600 300"
            preserveAspectRatio="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M0 0 H690
                 C820 145 1030 230 1260 225
                 C1390 222 1510 235 1600 250
                 V300 H0 Z"
              fill="#FAF5ED"
            />

            <path
              d="M690 0
                 C820 145 1030 230 1260 225
                 C1390 222 1510 235 1600 250"
              fill="none"
              stroke="#C9A45C"
              strokeWidth="5"
              vectorEffect="non-scaling-stroke"
            />
          </svg>

          {/* HERO CONTENT */}
          <div className="relative z-10 flex min-h-[230px] flex-col justify-between gap-6 px-6 py-7 sm:min-h-[260px] sm:px-9 sm:py-9 lg:min-h-[290px] lg:flex-row lg:items-center lg:px-12 lg:py-10">
            <div className="max-w-[70%] min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#98702E] sm:text-[11px]">
                ACADEMY MANAGEMENT / COURSES
              </p>

              <h1 className="mt-3 font-serif text-4xl font-semibold tracking-tight text-[#121414] sm:text-5xl lg:text-[64px] lg:leading-[1.05]">
                Courses
              </h1>

              <p className="mt-3 max-w-md font-serif text-sm text-[#62594E] sm:text-base lg:text-lg">
                Manage your beauty education programs
              </p>

              <div className="mt-5 h-[2px] w-16 rounded-full bg-[#C9A45C]" />
            </div>

            {/* ADD COURSE BUTTON */}
            <div className="flex shrink-0 lg:mr-1 lg:self-start lg:pt-5">
              <Link
                href="/admin/courses/new"
                className="inline-flex items-center justify-center gap-2 rounded-[12px] border border-[#A77A2E]/50 bg-gradient-to-br from-[#C9A45C] to-[#EFE8A8] px-5 py-3.5 text-sm font-bold text-[#121414] shadow-[0_6px_18px_rgba(151,108,34,0.18)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg"
              >
                <span className="text-xl leading-none">+</span>
                <span>Add Course</span>
              </Link>
            </div>
          </div>
        </div>

        {/* STATISTICS CARDS */}
        <div className="grid min-w-0 grid-cols-1 gap-4 min-[420px]:grid-cols-2 xl:grid-cols-4">
          {/* TOTAL COURSES */}
          <div className="flex min-w-0 items-center gap-4 rounded-[20px] border border-[#EADCC4] bg-white p-5 shadow-[0_8px_24px_rgba(18,20,20,0.05)] transition hover:shadow-[0_12px_28px_rgba(18,20,20,0.08)] sm:p-6">
            <div className="flex h-[58px] w-[58px] shrink-0 items-center justify-center rounded-full border border-[#E9D5B0] bg-[#FAF1E2] text-[#98702E]">
              <svg
                className="h-6 w-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.8}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25"
                />
              </svg>
            </div>

            <div className="h-12 w-px shrink-0 bg-[#E8D5B4]" />

            <div className="min-w-0">
              <p className="font-serif text-[32px] font-semibold leading-none text-[#121414]">
                {String(stats.total).padStart(2, "0")}
              </p>
              <p className="mt-2 truncate text-sm font-medium text-[#777064]">
                Total Courses
              </p>
            </div>
          </div>

          {/* PUBLISHED */}
          <div className="flex min-w-0 items-center gap-4 rounded-[20px] border border-[#EADCC4] bg-white p-5 shadow-[0_8px_24px_rgba(18,20,20,0.05)] transition hover:shadow-[0_12px_28px_rgba(18,20,20,0.08)] sm:p-6">
            <div className="flex h-[58px] w-[58px] shrink-0 items-center justify-center rounded-full border border-[#E9D5B0] bg-[#FAF1E2] text-[#43835B]">
              <svg
                className="h-6 w-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.8}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>

            <div className="h-12 w-px shrink-0 bg-[#E8D5B4]" />

            <div className="min-w-0">
              <p className="font-serif text-[32px] font-semibold leading-none text-[#121414]">
                {String(stats.published).padStart(2, "0")}
              </p>
              <p className="mt-2 truncate text-sm font-medium text-[#777064]">
                Published
              </p>
            </div>
          </div>

          {/* DRAFT COURSES */}
          <div className="flex min-w-0 items-center gap-4 rounded-[20px] border border-[#EADCC4] bg-white p-5 shadow-[0_8px_24px_rgba(18,20,20,0.05)] transition hover:shadow-[0_12px_28px_rgba(18,20,20,0.08)] sm:p-6">
            <div className="flex h-[58px] w-[58px] shrink-0 items-center justify-center rounded-full border border-[#E9D5B0] bg-[#FAF1E2] text-[#98702E]">
              <svg
                className="h-6 w-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.8}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125"
                />
              </svg>
            </div>

            <div className="h-12 w-px shrink-0 bg-[#E8D5B4]" />

            <div className="min-w-0">
              <p className="font-serif text-[32px] font-semibold leading-none text-[#121414]">
                {String(stats.draft).padStart(2, "0")}
              </p>
              <p className="mt-2 truncate text-sm font-medium text-[#777064]">
                Draft Courses
              </p>
            </div>
          </div>

          {/* TOTAL LESSONS */}
          <div className="flex min-w-0 items-center gap-4 rounded-[20px] border border-[#EADCC4] bg-white p-5 shadow-[0_8px_24px_rgba(18,20,20,0.05)] transition hover:shadow-[0_12px_28px_rgba(18,20,20,0.08)] sm:p-6">
            <div className="flex h-[58px] w-[58px] shrink-0 items-center justify-center rounded-full border border-[#E9D5B0] bg-[#FAF1E2] text-[#98702E]">
              <svg
                className="h-6 w-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.8}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15.91 11.672a.375.375 0 010 .656l-5.603 3.113a.375.375 0 01-.557-.328V8.887c0-.286.307-.466.557-.327l5.603 3.112z"
                />
              </svg>
            </div>

            <div className="h-12 w-px shrink-0 bg-[#E8D5B4]" />

            <div className="min-w-0">
              <p className="font-serif text-[32px] font-semibold leading-none text-[#121414]">
                {String(stats.lessons).padStart(2, "0")}
              </p>
              <p className="mt-2 truncate text-sm font-medium text-[#777064]">
                Total Lessons
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* SEARCH AND FILTER TOOLBAR */}
      <div className="rounded-[20px] border border-[#EADCC4] bg-white p-3.5 shadow-[0_8px_25px_rgba(18,20,20,0.04)] sm:p-4">
        <div className="flex min-w-0 flex-col gap-3 xl:flex-row xl:items-center">
          {/* SEARCH */}
          <div className="relative min-w-0 flex-1 xl:min-w-[220px]">
            <svg
              className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777064]"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"
              />
            </svg>

            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search courses by name or code..."
              className="w-full min-w-0 rounded-[12px] border border-[#E8D5B4] bg-[#FBF6EE] py-3 pl-11 pr-4 text-sm text-[#121414] outline-none placeholder:text-[#777064] transition focus:border-[#C9A45C] focus:ring-[3px] focus:ring-[#C9A45C]/15"
            />
          </div>

          {/* FILTERS */}
          <div className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-4 xl:flex xl:flex-nowrap xl:shrink-0">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full min-w-0 rounded-[12px] border border-[#E8D5B4] bg-[#FBF6EE] px-3 py-3 text-sm text-[#121414] outline-none transition focus:border-[#C9A45C] sm:px-4 xl:w-[170px] xl:shrink-0"
            >
              <option value="ALL">All Categories</option>
              <option value="Makeup">Makeup</option>
              <option value="Hair Styling">Hair Styling</option>
              <option value="Nail Art">Nail Art</option>
              <option value="Skincare">Skincare</option>
              <option value="Bridal Makeup">Bridal Makeup</option>
              <option value="Styling & Draping">Styling & Draping</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full min-w-0 rounded-[12px] border border-[#E8D5B4] bg-[#FBF6EE] px-3 py-3 text-sm text-[#121414] outline-none transition focus:border-[#C9A45C] sm:px-4 xl:w-[160px] xl:shrink-0"
            >
              <option value="ALL">All Status</option>
              <option value="PUBLISHED">Published</option>
              <option value="DRAFT">Draft</option>
              <option value="ARCHIVED">Archived</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full min-w-0 rounded-[12px] border border-[#E8D5B4] bg-[#FBF6EE] px-3 py-3 text-sm text-[#121414] outline-none transition focus:border-[#C9A45C] sm:px-4 xl:w-[185px] xl:shrink-0"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>

            {/* VIEW TOGGLE */}
            <div
              className="flex min-h-[46px] items-center justify-center rounded-[12px] border border-[#E8D5B4] bg-[#FBF6EE] p-1 xl:w-[96px] xl:shrink-0"
              role="group"
              aria-label="View mode"
            >
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                aria-label="Grid view"
                aria-pressed={viewMode === "grid"}
                className={`rounded-lg p-2 transition ${
                  viewMode === "grid"
                    ? "bg-gradient-to-br from-[#C9A45C] to-[#EFE8A8] text-[#121414] shadow-sm"
                    : "text-[#777064] hover:text-[#121414]"
                }`}
              >
                <svg
                  className="h-4 w-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2-2v-2z"
                  />
                </svg>
              </button>

              <button
                type="button"
                onClick={() => setViewMode("list")}
                aria-label="List view"
                aria-pressed={viewMode === "list"}
                className={`rounded-lg p-2 transition ${
                  viewMode === "list"
                    ? "bg-gradient-to-br from-[#C9A45C] to-[#EFE8A8] text-[#121414] shadow-sm"
                    : "text-[#777064] hover:text-[#121414]"
                }`}
              >
                <svg
                  className="h-4 w-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M4 6h16M4 12h16M4 18h16"
                  />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* DELETE SUCCESS MESSAGE */}
      {deleteMessage && (
        <div className="animate-kbc-in flex min-w-0 items-center justify-between gap-3 rounded-[12px] border border-[#C9A45C]/50 bg-white px-4 py-3 text-xs font-semibold text-[#43835B] shadow-sm">
          <span className="min-w-0 break-words">✓ {deleteMessage}</span>
          <button
            type="button"
            onClick={() => setDeleteMessage("")}
            className="shrink-0 text-[#777064] hover:text-[#121414]"
          >
            ✕
          </button>
        </div>
      )}

      {/* COURSE CONTENT */}
      {loading ? (
        <div className={courseGridClass}>
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="w-full min-w-0 animate-pulse overflow-hidden rounded-[20px] border border-[#EADCC4] bg-white"
            >
              <div className="aspect-[16/9] w-full bg-[#FAF5ED]" />
              <div className="space-y-3 p-5">
                <div className="h-4 w-3/4 rounded bg-[#FAF5ED]" />
                <div className="h-3 w-full rounded bg-[#FAF5ED]" />
                <div className="h-8 rounded bg-[#FAF5ED]" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="rounded-[20px] border border-[#EADCC4] bg-white p-12 text-center shadow-[0_10px_28px_rgba(18,20,20,0.05)]">
          <p className="text-sm font-medium text-rose-700">{error}</p>
          <button
            onClick={() => fetchCourses()}
            className="mt-4 rounded-[12px] border border-[#C9A45C]/55 bg-white px-4 py-2.5 text-xs font-semibold text-[#765A2A] transition hover:bg-[#FAF5ED]"
          >
            Try Again
          </button>
        </div>
      ) : filteredCourses.length === 0 ? (
        <div className="rounded-[20px] border border-dashed border-[#EADCC4] bg-white p-10 text-center sm:p-14">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-[#C9A45C]/35 bg-[#FAF5ED] text-xl text-[#C9A45C]">
            ✦
          </div>

          <h3 className="font-serif text-xl font-semibold text-[#121414]">
            {courses.length === 0
              ? "No Courses Created Yet"
              : "No Matching Courses Found"}
          </h3>

          <p className="mx-auto mt-2 max-w-md text-xs text-[#777064]">
            {courses.length === 0
              ? "Create your first luxury beauty course to start building modules and video lessons."
              : "Try clearing your search or switching your filters."}
          </p>

          <div className="mt-5">
            {courses.length === 0 ? (
              <Link
                href="/admin/courses/new"
                className="inline-flex items-center justify-center gap-2 rounded-[12px] border border-[#C9A45C] bg-gradient-to-br from-[#C9A45C] to-[#EFE8A8] px-5 py-2.5 text-xs font-bold text-[#121414] shadow-sm transition hover:from-[#EFE8A8] hover:to-white"
              >
                <span>+</span>
                <span>Create First Course</span>
              </Link>
            ) : (
              <button
                onClick={() => {
                  setQuery("");
                  setStatusFilter("ALL");
                  setCategoryFilter("ALL");
                }}
                className="rounded-[12px] border border-[#C9A45C]/55 bg-white px-4 py-2.5 text-xs font-semibold text-[#765A2A] transition hover:bg-[#FAF5ED]"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>
      ) : viewMode === "list" ? (
        /* LIST VIEW */
        <div className="w-full min-w-0 space-y-4">
          {filteredCourses.map((course, idx) => {
            const cat = getCategory(course);

            const lessonCount =
              course.modules?.reduce(
                (acc, m) => acc + (m.lessons?.length || 0),
                0,
              ) || 0;

            return (
              <div
                key={course.id}
                style={{ animationDelay: `${Math.min(idx * 35, 250)}ms` }}
                className="animate-kbc-in group flex w-full min-w-0 flex-col justify-between gap-4 rounded-[20px] border border-[#EADCC4] bg-white p-4 shadow-[0_8px_24px_rgba(18,20,20,0.04)] transition-all duration-200 hover:border-[#C9A45C] sm:flex-row sm:items-center sm:p-5"
              >
                <div className="flex min-w-0 items-center gap-4">
                  <div className="h-20 w-28 shrink-0 overflow-hidden rounded-xl bg-[#FAF5ED] sm:w-36">
                    {course.imageUrl ? (
                      <img
                        src={course.imageUrl}
                        alt={course.title}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xl text-[#C9A45C]">
                        ✦
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={course.status} />
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${cat.style}`}
                      >
                        {cat.name}
                      </span>
                      <span className="font-mono text-[10px] text-[#765A2A]">
                        {course.courseCode}
                      </span>
                    </div>

                    <Link
                      href={`/admin/courses/${course.id}`}
                      className="block truncate font-serif text-lg font-semibold text-[#121414] transition group-hover:text-[#765A2A]"
                    >
                      {course.title}
                    </Link>

                    <p className="text-xs text-[#777064]">
                      {course.duration || "Self-paced"} · {lessonCount}{" "}
                      {lessonCount === 1 ? "Lesson" : "Lessons"} ·{" "}
                      <span className="font-semibold text-[#765A2A]">
                        {formatPrice(course.price)}
                      </span>
                    </p>
                  </div>
                </div>

                {/* LIST ACTIONS */}
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {/* VIEW DETAILS */}
                  <button
                    type="button"
                    onClick={() => router.push(`/admin/courses/${course.id}`)}
                    className="rounded-[10px] border border-[#E8D5B4] bg-white px-3.5 py-2 text-xs font-semibold text-[#765A2A] transition hover:bg-[#FAF5ED]"
                  >
                    View Details
                  </button>

                  {/* MANAGE - OPEN EDIT FORM */}
                  <button
                    type="button"
                    onClick={() =>
                      router.push(`/admin/courses/${course.id}/edit`)
                    }
                    className="rounded-[12px] border border-[#C9A45C] bg-gradient-to-br from-[#C9A45C] to-[#EFE8A8] px-5 py-2.5 text-xs font-bold text-[#121414] shadow-[0_2px_8px_rgba(201,164,92,0.18)] transition hover:from-[#EFE8A8] hover:to-white"
                  >
                    Manage
                  </button>

                  {/* DELETE */}
                  <button
                    type="button"
                    onClick={() =>
                      setDeleteTarget({
                        id: course.id,
                        title: course.title,
                      })
                    }
                    className="rounded-[10px] border border-rose-200 bg-white px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-50"
                  >
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* GRID VIEW */
        <div className={courseGridClass}>
          {filteredCourses.map((course, idx) => {
            const cat = getCategory(course);

            const lessonCount =
              course.modules?.reduce(
                (acc, m) => acc + (m.lessons?.length || 0),
                0,
              ) || 0;

            const menuOpen = openMenuId === course.id;

            return (
              <div
                key={course.id}
                style={{ animationDelay: `${Math.min(idx * 40, 280)}ms` }}
                className="animate-kbc-in group relative flex w-full min-w-0 flex-col overflow-hidden rounded-[22px] border border-[#EADCC4] bg-white shadow-[0_8px_24px_rgba(18,20,20,0.05)] transition-all duration-300 hover:-translate-y-1 hover:border-[#C9A45C] hover:shadow-[0_16px_35px_rgba(55,40,20,0.10)]"
              >
                {/* COURSE THUMBNAIL */}
                <div className="relative aspect-[16/9] w-full min-w-0 bg-[#F3EBDD]">
                  <div className="absolute inset-0 overflow-hidden">
                    {course.imageUrl ? (
                      <img
                        src={course.imageUrl}
                        alt={course.title}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-[#FAF5ED]">
                        <span className="text-4xl text-[#C9A45C]/60 transition-transform duration-500 group-hover:scale-110">
                          ✦
                        </span>
                      </div>
                    )}
                  </div>

                  {/* STATUS AND MENU */}
                  <div className="absolute left-4 right-4 top-4 flex items-center justify-between gap-2">
                    <StatusBadge status={course.status} />

                    <div className="relative shrink-0">
                      <button
                        type="button"
                        aria-label={`More actions for ${course.title}`}
                        aria-expanded={menuOpen}
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenMenuId(menuOpen ? null : course.id);
                        }}
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E8D5B4] bg-white/95 text-[#121414] shadow-sm transition hover:bg-[#FAF5ED]"
                      >
                        •••
                      </button>

                      {/* THREE DOT MENU - DELETE ONLY */}
                      {menuOpen && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="animate-kbc-modal absolute right-0 top-10 z-30 w-44 overflow-hidden rounded-xl border border-[#E8D5B4] bg-white py-1 shadow-xl"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              setDeleteTarget({
                                id: course.id,
                                title: course.title,
                              });
                            }}
                            className="block w-full px-3.5 py-2.5 text-left text-xs text-rose-700 transition hover:bg-rose-50"
                          >
                            Delete Course
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* CARD BODY */}
                <div className="flex min-w-0 flex-1 flex-col justify-between gap-5 p-5 sm:p-6">
                  <div className="min-w-0">
                    <Link
                      href={`/admin/courses/${course.id}`}
                      className="line-clamp-1 block font-serif text-xl font-semibold leading-snug text-[#121414] transition-colors duration-200 group-hover:text-[#98702E]"
                    >
                      {course.title}
                    </Link>

                    <p className="mt-2 flex flex-wrap items-center gap-x-1.5 text-xs text-[#777064]">
                      <span>{cat.name}</span>
                      <span>•</span>
                      <span>
                        {lessonCount} {lessonCount === 1 ? "Lesson" : "Lessons"}
                      </span>

                      {course.duration && (
                        <>
                          <span>•</span>
                          <span>{course.duration}</span>
                        </>
                      )}
                    </p>
                  </div>

                  {/* BOTTOM ACTIONS */}
                  <div className="flex min-w-0 items-center justify-between gap-3 border-t border-[#EDE3D3] pt-4">
                    {/* VIEW DETAILS - READ ONLY */}
                    <button
                      type="button"
                      onClick={() => router.push(`/admin/courses/${course.id}`)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#765A2A] transition hover:text-[#121414]"
                    >
                      <span>View Details</span>
                      <span aria-hidden="true">›</span>
                    </button>

                    {/* MANAGE - OPEN COURSE EDITOR FORM */}
                    <button
                      type="button"
                      onClick={() =>
                        router.push(`/admin/courses/${course.id}/edit`)
                      }
                      className="rounded-[12px] border border-[#C9A45C] bg-gradient-to-br from-[#C9A45C] to-[#EFE8A8] px-5 py-2.5 text-xs font-bold text-[#121414] shadow-[0_2px_8px_rgba(201,164,92,0.18)] transition hover:from-[#EFE8A8] hover:to-white"
                    >
                      Manage
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!loading && !error && pagination.totalCount > 0 && (
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-[18px] border border-[#E6DAC6] bg-[#FAF5ED]/90 px-5 py-3.5 text-sm text-[#4A4338]">
          <p>
            Page <span className="font-semibold text-[#121414]">{pagination.page}</span> of{" "}
            <span className="font-semibold text-[#121414]">{pagination.totalPages}</span>{" "}
            <span className="text-[#777064]">({pagination.totalCount} total courses)</span>
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pagination.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-[10px] border border-[#DFD2BC] bg-white px-4 py-1.5 text-xs font-semibold text-[#121414] transition hover:border-[#C9A45C] disabled:cursor-not-allowed disabled:opacity-45"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              className="rounded-[10px] border border-[#DFD2BC] bg-white px-4 py-1.5 text-xs font-semibold text-[#121414] transition hover:border-[#C9A45C] disabled:cursor-not-allowed disabled:opacity-45"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* DELETE COURSE MODAL */}
      {deleteTarget && (
        <DeleteCourseModal
          courseId={deleteTarget.id}
          courseTitle={deleteTarget.title}
          onClose={() => setDeleteTarget(null)}
          onDeleted={() => {
            const deletedTitle = deleteTarget.title;
            const deletedId = deleteTarget.id;

            setDeleteTarget(null);

            setCourses((prev) => prev.filter((c) => c.id !== deletedId));
            setPagination((prev) => ({
              ...prev,
              totalCount: Math.max(0, prev.totalCount - 1),
            }));

            setDeleteMessage(`Course "${deletedTitle}" deleted successfully.`);

            if (courses.length <= 1 && page > 1) {
              setPage((p) => Math.max(1, p - 1));
            } else {
              router.refresh();
            }
          }}
        />
      )}
    </div>
  );
}
