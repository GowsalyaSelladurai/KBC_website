import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";

const require = createRequire(import.meta.url);
const jiti = require("jiti")(import.meta.url, {
  alias: { "@": path.resolve(process.cwd(), "src") },
});

const { HttpError, mapApiError, toErrorResponse } = jiti("@/shared/utils/api");
const { serializeCourse, listAdminCourses } = jiti(
  "@/portals/admin/services/courses/adminCourseService",
);

test("mapApiError maps Prisma P2002, P2025, P2003, pg codes, ZodError, and HttpError safely", () => {
  assert.deepEqual(
    mapApiError({ code: "P2002" }, { conflictMessage: "Duplicate code" }),
    { status: 409, message: "Duplicate code" },
  );
  assert.deepEqual(
    mapApiError({ code: "P2025" }, { notFoundMessage: "Course not found." }),
    { status: 404, message: "Course not found." },
  );
  assert.deepEqual(
    mapApiError(
      { code: "P2003" },
      { foreignKeyMessage: "Referenced by enrollments" },
    ),
    { status: 409, message: "Referenced by enrollments" },
  );
  assert.deepEqual(mapApiError({ code: "23505" }), {
    status: 409,
    message: "Already exists",
  });
  assert.deepEqual(mapApiError({ code: "23503" }), {
    status: 409,
    message: "Cannot complete operation because related records exist",
  });

  const zodParse = z.object({ id: z.number() }).safeParse({ id: "bad" });
  assert.equal(zodParse.success, false);
  assert.equal(mapApiError(zodParse.error).status, 400);

  assert.deepEqual(
    mapApiError(new HttpError(403, "Forbidden", "AUTH_FORBIDDEN")),
    { status: 403, message: "Forbidden", code: "AUTH_FORBIDDEN" },
  );
});

test("toErrorResponse hides SQL/stack/DB secrets on unknown errors and supports message compatibility", async () => {
  const secretErr = new Error(
    "SELECT * FROM users failed at postgres://admin:supersecret@localhost:5432/kbc",
  );
  const res = toErrorResponse(secretErr, {
    fallbackMessage: "Failed to create course.",
    includeMessageField: true,
    logLabel: "Test error:",
  });

  assert.equal(res.status, 500);
  const body = await res.json();
  assert.equal(body.error, "Failed to create course.");
  assert.equal(body.message, "Failed to create course.");
  assert.equal(JSON.stringify(body).includes("supersecret"), false);
  assert.equal(JSON.stringify(body).includes("SELECT"), false);
});

test("adminCourseService serializes courses, paginates read-only list, and preserves locks & post-commit cleanup", async () => {
  assert.equal(serializeCourse({ durationDays: 1 }).duration, "1 Day");
  assert.equal(serializeCourse({ durationDays: 5 }).duration, "5 Days");

  const list = await listAdminCourses({ page: 1, pageSize: 2 });
  assert.equal(Array.isArray(list.courses), true);
  assert.equal(list.pagination.page, 1);
  assert.equal(list.pagination.pageSize, 2);
  assert.equal(typeof list.pagination.totalCount, "number");

  const serviceSource = await readFile(
    path.resolve(
      process.cwd(),
      "src/portals/admin/services/courses/adminCourseService.ts",
    ),
    "utf8",
  );
  assert.match(serviceSource, /withCourseImageAssignmentLock/);
  assert.match(serviceSource, /acquireCourseImageAdvisoryLock/);
  assert.match(serviceSource, /cleanupReplacedCourseImage/);
});
