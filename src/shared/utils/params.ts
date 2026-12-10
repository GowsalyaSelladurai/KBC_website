import { z } from "zod";

export function positiveIntIdSchema(label = "ID") {
  return z
    .string()
    .trim()
    .regex(/^[1-9]\d*$/, `Invalid ${label}`)
    .transform((v) => Number(v))
    .refine(Number.isSafeInteger, `Invalid ${label}`);
}

const adminCoursesQuerySchema = z.object({
  page: positiveIntIdSchema("page parameter.").optional(),
  pageSize: positiveIntIdSchema("pageSize parameter.").optional(),
});

export const ADMIN_COURSES_DEFAULT_PAGE = 1;
export const ADMIN_COURSES_DEFAULT_PAGE_SIZE = 20;
export const ADMIN_COURSES_MAX_PAGE_SIZE = 50;

export function parsePositivePageOrDefault(
  raw: string | string[] | undefined,
  fallback = 1,
): number {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return fallback;
  const parsed = positiveIntIdSchema("page").safeParse(value);
  return parsed.success ? parsed.data : fallback;
}

export const ADMIN_COURSE_CATEGORIES = [
  "ALL",
  "Hair Styling",
  "Nail Art",
  "Skincare",
  "Bridal Makeup",
  "Styling & Draping",
  "Makeup",
] as const;

export type AdminCourseCategory = (typeof ADMIN_COURSE_CATEGORIES)[number];

export const ADMIN_COURSE_SORT_OPTIONS = [
  "newest",
  "oldest",
  "price-asc",
  "price-desc",
] as const;

export type AdminCourseSort = (typeof ADMIN_COURSE_SORT_OPTIONS)[number];

export const ADMIN_COURSE_STATUS_FILTERS = [
  "ALL",
  "DRAFT",
  "PUBLISHED",
  "ARCHIVED",
] as const;

export type AdminCourseStatusFilter =
  (typeof ADMIN_COURSE_STATUS_FILTERS)[number];

const adminCoursesFilterSchema = z.object({
  status: z.enum(ADMIN_COURSE_STATUS_FILTERS).optional(),
  category: z.enum(ADMIN_COURSE_CATEGORIES).optional(),
  sortBy: z.enum(ADMIN_COURSE_SORT_OPTIONS).optional(),
});

export function parseAdminCoursesQuery(searchParams: URLSearchParams):
  | {
      ok: true;
      page: number;
      pageSize: number;
      search: string;
      status: AdminCourseStatusFilter | null;
      category: AdminCourseCategory;
      sortBy: AdminCourseSort;
    }
  | { ok: false; error: string } {
  const pagination = parseAdminCoursesPagination(searchParams);
  if (pagination.ok === false) {
    return pagination;
  }

  const parsedFilters = adminCoursesFilterSchema.safeParse({
    status: searchParams.has("status")
      ? searchParams.get("status")
      : undefined,
    category: searchParams.has("category")
      ? searchParams.get("category")
      : undefined,
    sortBy: searchParams.has("sortBy")
      ? searchParams.get("sortBy")
      : undefined,
  });

  if (!parsedFilters.success) {
    return {
      ok: false,
      error:
        parsedFilters.error.issues[0]?.message ??
        "Invalid course filter parameters.",
    };
  }

  return {
    ok: true,
    page: pagination.page,
    pageSize: pagination.pageSize,
    search: (searchParams.get("search") ?? "").trim(),
    status: parsedFilters.data.status ?? null,
    category: parsedFilters.data.category ?? "ALL",
    sortBy: parsedFilters.data.sortBy ?? "newest",
  };
}

export function parseAdminCoursesPagination(searchParams: URLSearchParams):
  | { ok: true; page: number; pageSize: number }
  | { ok: false; error: string } {
  const parsed = adminCoursesQuerySchema.safeParse({
    page: searchParams.has("page")
      ? (searchParams.get("page") ?? "")
      : undefined,
    pageSize: searchParams.has("pageSize")
      ? (searchParams.get("pageSize") ?? "")
      : undefined,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ?? "Invalid pagination parameters.",
    };
  }

  return {
    ok: true,
    page: parsed.data.page ?? ADMIN_COURSES_DEFAULT_PAGE,
    pageSize: Math.min(
      parsed.data.pageSize ?? ADMIN_COURSES_DEFAULT_PAGE_SIZE,
      ADMIN_COURSES_MAX_PAGE_SIZE,
    ),
  };
}
