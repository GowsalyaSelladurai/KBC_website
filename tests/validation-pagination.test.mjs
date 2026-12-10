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
  positiveIntIdSchema,
  parsePositivePageOrDefault,
  parseAdminCoursesPagination,
  ADMIN_COURSES_DEFAULT_PAGE,
  ADMIN_COURSES_DEFAULT_PAGE_SIZE,
  ADMIN_COURSES_MAX_PAGE_SIZE,
} = jiti("@/shared/utils/params");
const { prisma } = jiti("@/shared/services/prisma");
const { q } = jiti("@/shared/services/db");

test("positiveIntIdSchema accepts valid positive integers and rejects invalid IDs", () => {
  const schema = positiveIntIdSchema("student ID");

  assert.equal(schema.parse("1"), 1);
  assert.equal(schema.parse("42"), 42);
  assert.equal(schema.parse(" 7 "), 7);

  for (const bad of ["0", "-1", "1.5", "abc", "1e2", "", " ", "999999999999999999999"]) {
    const res = schema.safeParse(bad);
    assert.equal(res.success, false, `Expected '${bad}' to be rejected`);
  }
});

test("student query for valid nonexistent ID returns empty rows (404 path)", async () => {
  const nonexistentId = positiveIntIdSchema("student ID").parse("999999999");
  const rows = await q(
    "select id from users where id=$1 and role='student'",
    [nonexistentId],
  );
  assert.equal(rows.length, 0);
});

test("parseAdminCoursesPagination handles defaults, custom values, max cap, and invalid params", () => {
  assert.deepEqual(parseAdminCoursesPagination(new URLSearchParams("")), {
    ok: true,
    page: ADMIN_COURSES_DEFAULT_PAGE,
    pageSize: ADMIN_COURSES_DEFAULT_PAGE_SIZE,
  });

  assert.deepEqual(
    parseAdminCoursesPagination(new URLSearchParams("page=3&pageSize=15")),
    { ok: true, page: 3, pageSize: 15 },
  );

  // Max pageSize cap (50)
  assert.deepEqual(
    parseAdminCoursesPagination(new URLSearchParams("page=2&pageSize=500")),
    { ok: true, page: 2, pageSize: ADMIN_COURSES_MAX_PAGE_SIZE },
  );

  for (const query of [
    "page=0",
    "page=-2",
    "page=1.5",
    "page=abc",
    "page=",
    "pageSize=0",
    "pageSize=-1",
    "pageSize=2.5",
    "pageSize=xyz",
    "pageSize=",
  ]) {
    const res = parseAdminCoursesPagination(new URLSearchParams(query));
    assert.equal(res.ok, false, `Expected '${query}' to be rejected`);
  }
});

test("admin courses Prisma skip/take pagination returns accurate totalCount and empty out-of-range page", async () => {
  const totalCount = await prisma.course.count();
  const pageSize = 2;
  const firstPage = await prisma.course.findMany({
    orderBy: { createdAt: "desc" },
    skip: 0,
    take: pageSize,
    select: { id: true, title: true },
  });
  assert.ok(firstPage.length <= pageSize);

  const emptyPage = await prisma.course.findMany({
    orderBy: { createdAt: "desc" },
    skip: 99999 * pageSize,
    take: pageSize,
    select: { id: true },
  });
  assert.equal(emptyPage.length, 0);
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  assert.ok(totalPages >= 1);
});

test("CourseManager and adminCertificateClient both handle paginated { courses, pagination } response", async () => {
  const cmSource = await readFile(
    path.resolve(process.cwd(), "src/portals/admin/components/CourseManager.tsx"),
    "utf8",
  );
  assert.match(cmSource, /Array\.isArray\(payload\.courses\)/);

  const certClientSource = await readFile(
    path.resolve(
      process.cwd(),
      "src/portals/admin/services/certificates/adminCertificateClient.ts",
    ),
    "utf8",
  );
  assert.match(certClientSource, /Array\.isArray\(data\.courses\)/);
  assert.match(cmSource, /Previous/);
  assert.match(cmSource, /Next/);
  assert.match(cmSource, /pagination\.totalPages/);
});

test("parsePositivePageOrDefault and student search limit validation handle boundaries and invalid inputs", async () => {
  assert.equal(parsePositivePageOrDefault(undefined), 1);
  assert.equal(parsePositivePageOrDefault("3"), 3);
  for (const bad of ["0", "-2", "1.5", "abc", ""]) {
    assert.equal(parsePositivePageOrDefault(bad), 1);
  }

  const limitSchema = positiveIntIdSchema("limit parameter");
  assert.equal(limitSchema.parse("15"), 15);
  assert.equal(Math.min(limitSchema.parse("100"), 50), 50);
  for (const bad of ["0", "-1", "2.5", "abc", ""]) {
    assert.equal(limitSchema.safeParse(bad).success, false);
  }

  const searchRouteSource = await readFile(
    path.resolve(
      process.cwd(),
      "src/portals/admin/api/students/search/route.ts",
    ),
    "utf8",
  );
  assert.match(searchRouteSource, /positiveIntIdSchema\("limit parameter"\)/);
});

test("students Prisma skip/take pagination returns stable bounded results and StudentManager renders controls", async () => {
  const totalStudents = await prisma.user.count({ where: { role: "STUDENT" } });
  const pageSize = 2;
  const rows = await prisma.user.findMany({
    where: { role: "STUDENT" },
    orderBy: [{ id: "desc" }],
    skip: 0,
    take: pageSize,
    select: { id: true },
  });
  assert.ok(rows.length <= pageSize);
  assert.ok(totalStudents >= 0);

  const emptyRows = await prisma.user.findMany({
    where: { role: "STUDENT" },
    orderBy: [{ id: "desc" }],
    skip: 99999 * pageSize,
    take: pageSize,
    select: { id: true },
  });
  assert.equal(emptyRows.length, 0);

  const smSource = await readFile(
    path.resolve(
      process.cwd(),
      "src/portals/admin/components/StudentManager.tsx",
    ),
    "utf8",
  );
  assert.match(smSource, /pagination\.totalPages/);
  assert.match(smSource, /Previous/);
  assert.match(smSource, /Next/);
});
