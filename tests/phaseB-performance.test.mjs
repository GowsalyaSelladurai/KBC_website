import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const jiti = require("jiti")(import.meta.url, {
  alias: { "@": path.resolve(process.cwd(), "src") },
});

const { getCourseProgression } = jiti("@/shared/services/learning/progression");

test("public /courses catalog caching excludes user state and revalidates on admin mutations", async () => {
  const catalogSrc = await readFile(
    path.resolve(process.cwd(), "src/shared/services/courses/publicCatalog.ts"),
    "utf8",
  );
  assert.match(catalogSrc, /unstable_cache/);
  assert.match(catalogSrc, /PUBLIC_COURSES_CACHE_TAG/);
  assert.doesNotMatch(catalogSrc, /enrollmentStatus/);
  assert.doesNotMatch(catalogSrc, /getUser/);

  const coursesPageSrc = await readFile(
    path.resolve(process.cwd(), "src/portals/visitor/pages/courses/page.tsx"),
    "utf8",
  );
  assert.match(coursesPageSrc, /cookies\(\)\.get\("kbc"\)\?\.value/);
  assert.match(coursesPageSrc, /hasSessionCookie \? getUser\(\) : Promise\.resolve\(null\)/);
  assert.match(coursesPageSrc, /getCachedPublishedCourses\(\)/);

  const mutationFiles = [
    "src/portals/admin/services/courses/adminCourseService.ts",
    "src/portals/admin/api/courses/[id]/status/route.ts",
    "src/portals/admin/api/courses/[id]/image/route.ts",
    "src/portals/admin/api/courses/[id]/modules/[moduleId]/route.ts",
    "src/portals/admin/api/courses/[id]/modules/[moduleId]/lessons/route.ts",
    "src/portals/admin/api/courses/[id]/modules/[moduleId]/lessons/[lessonId]/route.ts",
  ];
  for (const rel of mutationFiles) {
    const src = await readFile(path.resolve(process.cwd(), rel), "utf8");
    assert.match(
      src,
      /revalidatePublicCoursesCatalog\(\)/,
      `${rel} must call revalidatePublicCoursesCatalog()`,
    );
  }
});

test("getCourseProgression preserves progression shape and summary for isolated E2E student", async () => {
  const res = await getCourseProgression({ userId: 25, courseId: 7 });
  assert.equal(res.courseId, "7");
  assert.equal(res.studentKey, "25");
  assert.ok(Array.isArray(res.modules));
  assert.ok(res.summary.totalLessons >= 1);
  assert.equal(typeof res.summary.completionPercentage, "number");
});
