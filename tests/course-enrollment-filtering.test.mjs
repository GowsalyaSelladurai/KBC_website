import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import path from "node:path";

const require = createRequire(import.meta.url);
const jiti = require("jiti")(import.meta.url, {
  alias: { "@": path.resolve(process.cwd(), "src") },
});

const {
  ADMIN_COURSE_CATEGORIES,
  parseAdminCoursesQuery,
} = jiti("@/shared/utils/params");
const { listAdminCourses } = jiti(
  "@/portals/admin/services/courses/adminCourseService",
);
const { listEnrollmentRequestsForAdmin } = jiti(
  "@/shared/modules/enrollment/requests",
);

test("parseAdminCoursesQuery validates search, status, category, sortBy, and rejects invalid inputs", () => {
  const valid = parseAdminCoursesQuery(
    new URLSearchParams(
      "page=2&pageSize=10&search=bridal&status=PUBLISHED&category=Bridal+Makeup&sortBy=price-asc",
    ),
  );
  assert.deepEqual(valid, {
    ok: true,
    page: 2,
    pageSize: 10,
    search: "bridal",
    status: "PUBLISHED",
    category: "Bridal Makeup",
    sortBy: "price-asc",
  });

  const invalidStatus = parseAdminCoursesQuery(
    new URLSearchParams("status=UNKNOWN"),
  );
  assert.equal(invalidStatus.ok, false);

  const invalidCategory = parseAdminCoursesQuery(
    new URLSearchParams("category=InvalidCategory"),
  );
  assert.equal(invalidCategory.ok, false);

  const invalidSort = parseAdminCoursesQuery(
    new URLSearchParams("sortBy=random"),
  );
  assert.equal(invalidSort.ok, false);

  const invalidPage = parseAdminCoursesQuery(new URLSearchParams("page=0"));
  assert.equal(invalidPage.ok, false);
});

test("listAdminCourses applies search, status, category, and sorting before pagination", async () => {
  const page1 = await listAdminCourses({
    status: "ALL",
    category: "ALL",
    sortBy: "newest",
    page: 1,
    pageSize: 1,
  });
  assert.equal(page1.pagination.page, 1);
  assert.equal(page1.pagination.pageSize, 1);

  if (page1.pagination.totalCount > 1) {
    const page2 = await listAdminCourses({
      status: "ALL",
      category: "ALL",
      sortBy: "newest",
      page: 2,
      pageSize: 1,
    });
    assert.equal(page2.courses.length, 1);
    assert.notEqual(page2.courses[0].id, page1.courses[0].id);

    // Searching by page 2 course's title finds it on page 1
    const foundBySearch = await listAdminCourses({
      search: page2.courses[0].title,
      status: "ALL",
      category: "ALL",
      sortBy: "newest",
      page: 1,
      pageSize: 1,
    });
    assert.ok(foundBySearch.pagination.totalCount >= 1);
    assert.equal(
      foundBySearch.courses.some((c) => c.id === page2.courses[0].id),
      true,
    );
  }

  const emptyResult = await listAdminCourses({
    search: "no-course-should-match-xyz-999999",
    status: "PUBLISHED",
    category: "Nail Art",
    sortBy: "price-desc",
    page: 1,
    pageSize: 20,
  });
  assert.equal(emptyResult.courses.length, 0);
  assert.equal(emptyResult.pagination.totalCount, 0);
  assert.equal(emptyResult.pagination.totalPages, 1);
  assert.deepEqual(emptyResult.summary, {
    total: 0,
    published: 0,
    draft: 0,
    lessons: 0,
  });
});

test("listAdminCourses summary counts remain accurate across pagination and status filters", async () => {
  const allPage1 = await listAdminCourses({
    status: "ALL",
    category: "ALL",
    sortBy: "newest",
    page: 1,
    pageSize: 1,
  });
  assert.equal(
    allPage1.summary.total,
    allPage1.summary.published + allPage1.summary.draft,
  );

  if (allPage1.pagination.totalCount > 1) {
    const allPage2 = await listAdminCourses({
      status: "ALL",
      category: "ALL",
      sortBy: "newest",
      page: 2,
      pageSize: 1,
    });
    assert.deepEqual(allPage2.summary, allPage1.summary);
  }

  const draftView = await listAdminCourses({
    status: "DRAFT",
    category: "ALL",
    sortBy: "newest",
    page: 1,
    pageSize: 20,
  });
  assert.equal(draftView.summary.published, allPage1.summary.published);
  assert.equal(draftView.summary.draft, allPage1.summary.draft);
  assert.equal(draftView.summary.total, allPage1.summary.total);
});

test("listEnrollmentRequestsForAdmin supports search across student, phone, and course fields plus pagination", async () => {
  const full = await listEnrollmentRequestsForAdmin({ page: 1, pageSize: 1 });
  assert.equal(typeof full.pagination.total, "number");
  assert.equal(typeof full.pagination.totalPages, "number");

  if (full.pagination.total > 1) {
    const page2 = await listEnrollmentRequestsForAdmin({
      page: 2,
      pageSize: 1,
    });
    assert.equal(page2.requests.length, 1);
    const target = page2.requests[0];

    // Search by student name finds item from page 2 on page 1
    const byName = await listEnrollmentRequestsForAdmin({
      search: target.studentName,
      page: 1,
      pageSize: 20,
    });
    assert.equal(
      byName.requests.some((r) => r.id === target.id),
      true,
    );

    // Search by email
    const byEmail = await listEnrollmentRequestsForAdmin({
      search: target.studentEmail,
      page: 1,
      pageSize: 20,
    });
    assert.equal(
      byEmail.requests.some((r) => r.id === target.id),
      true,
    );

    // Search by phone
    if (target.studentPhone) {
      const byPhone = await listEnrollmentRequestsForAdmin({
        search: target.studentPhone.slice(-6),
        page: 1,
        pageSize: 20,
      });
      assert.equal(
        byPhone.requests.some((r) => r.id === target.id),
        true,
      );
    }

    // Search by course title if items exist
    const firstCourseTitle = target.items?.[0]?.courseTitle;
    if (firstCourseTitle) {
      const byCourse = await listEnrollmentRequestsForAdmin({
        search: firstCourseTitle,
        page: 1,
        pageSize: 20,
      });
      assert.equal(
        byCourse.requests.some((r) => r.id === target.id),
        true,
      );
    }

    // Combined status + search
    const combined = await listEnrollmentRequestsForAdmin({
      status: target.status,
      search: target.referenceCode,
      page: 1,
      pageSize: 20,
    });
    assert.equal(
      combined.requests.some((r) => r.id === target.id),
      true,
    );

    // Clearing search restores full total
    const cleared = await listEnrollmentRequestsForAdmin({
      search: "",
      page: 1,
      pageSize: 1,
    });
    assert.equal(cleared.pagination.total, full.pagination.total);
  }

  const empty = await listEnrollmentRequestsForAdmin({
    search: "nonexistent-enrollment-xyz-999999",
    page: 1,
    pageSize: 20,
  });
  assert.equal(empty.requests.length, 0);
  assert.equal(empty.pagination.total, 0);
});

test("CourseManager and EnrollmentRequestsManager guard against stale responses and reset to page 1", async () => {
  const cmSource = await readFile(
    path.resolve(process.cwd(), "src/portals/admin/components/CourseManager.tsx"),
    "utf8",
  );
  assert.match(cmSource, /latestRequestIdRef/);
  assert.match(cmSource, /setPage\(1\)/);
  assert.match(cmSource, /category:\s*activeCategory/);
  assert.match(cmSource, /sortBy:\s*activeSortBy/);

  const ermSource = await readFile(
    path.resolve(
      process.cwd(),
      "src/portals/admin/components/EnrollmentRequestsManager.tsx",
    ),
    "utf8",
  );
  assert.match(ermSource, /latestRequestIdRef/);
  assert.match(ermSource, /Clear search/);
  assert.match(ermSource, /setPage\(1\)/);
});

test("CourseManager category options match ADMIN_COURSE_CATEGORIES and work individually and combined with status", async () => {
  const cmSource = await readFile(
    path.resolve(process.cwd(), "src/portals/admin/components/CourseManager.tsx"),
    "utf8",
  );

  for (const cat of ADMIN_COURSE_CATEGORIES) {
    assert.ok(
      cmSource.includes(`value="${cat}"`),
      `CourseManager missing option value="${cat}"`,
    );

    const parsedSingle = parseAdminCoursesQuery(
      new URLSearchParams({ category: cat }),
    );
    assert.equal(parsedSingle.ok, true, `Failed parsing category=${cat}`);

    const parsedCombined = parseAdminCoursesQuery(
      new URLSearchParams({ category: cat, status: "DRAFT" }),
    );
    assert.equal(
      parsedCombined.ok,
      true,
      `Failed parsing combined category=${cat}&status=DRAFT`,
    );
  }

  // Ensure Hair Styling and Makeup combined with DRAFT execute cleanly via service
  const hairDraft = await listAdminCourses({
    category: "Hair Styling",
    status: "DRAFT",
    sortBy: "newest",
    page: 1,
    pageSize: 20,
  });
  assert.ok(Array.isArray(hairDraft.courses));
  assert.ok(hairDraft.summary.published >= 0);

  const makeupOnly = await listAdminCourses({
    category: "Makeup",
    status: "ALL",
    sortBy: "newest",
    page: 1,
    pageSize: 20,
  });
  assert.ok(Array.isArray(makeupOnly.courses));
});
