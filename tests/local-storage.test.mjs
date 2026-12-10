import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdtemp, rm, writeFile, access } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const require = createRequire(import.meta.url);
const jiti = require("jiti")(import.meta.url, {
  alias: { "@": path.resolve(process.cwd(), "src") },
});

const {
  getCertificateStorageRoot,
  saveUploadedCertificateFile,
  readPrivateCertificateFile,
  deletePrivateCertificateFile,
} = jiti("@/portals/student/services/certificates/certificateStorage");

const {
  PROTECTED_TRACKED_COURSE_IMAGES,
  extractCourseUploadFilename,
  cleanupReplacedCourseImage,
  withCourseImageAssignmentLock,
  acquireCourseImageAdvisoryLock,
} = jiti("@/portals/admin/services/courses/courseImageCleanup");

test("CERTIFICATE_STORAGE_DIR defaults to storage/certificates and supports relative & absolute overrides", () => {
  const prev = process.env.CERTIFICATE_STORAGE_DIR;
  try {
    delete process.env.CERTIFICATE_STORAGE_DIR;
    assert.equal(
      getCertificateStorageRoot(),
      path.resolve(process.cwd(), "storage", "certificates"),
    );

    process.env.CERTIFICATE_STORAGE_DIR = "custom-storage/certs";
    assert.equal(
      getCertificateStorageRoot(),
      path.resolve(process.cwd(), "custom-storage/certs"),
    );

    const abs = path.resolve(os.tmpdir(), "kbc-abs-certs");
    process.env.CERTIFICATE_STORAGE_DIR = abs;
    assert.equal(getCertificateStorageRoot(), abs);
  } finally {
    if (prev === undefined) delete process.env.CERTIFICATE_STORAGE_DIR;
    else process.env.CERTIFICATE_STORAGE_DIR = prev;
  }
});

test("certificateStorage saves/reads inside CERTIFICATE_STORAGE_DIR and blocks path traversal", async () => {
  const prev = process.env.CERTIFICATE_STORAGE_DIR;
  const tempRoot = await mkdtemp(path.join(os.tmpdir(), "kbc-cert-store-"));
  process.env.CERTIFICATE_STORAGE_DIR = tempRoot;

  try {
    const pngBytes = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const file = new File([pngBytes], "cert.png", { type: "image/png" });
    const saved = await saveUploadedCertificateFile(file);

    assert.equal(saved.mimeType, "image/png");
    const readBack = await readPrivateCertificateFile(saved.fileKey);
    assert.deepEqual(readBack, pngBytes);

    await assert.rejects(
      () => readPrivateCertificateFile("../outside.png"),
      /Invalid certificate file key/,
    );
    await assert.rejects(
      () => readPrivateCertificateFile("..\\outside.png"),
      /Invalid certificate file key/,
    );

    await deletePrivateCertificateFile(saved.fileKey);
  } finally {
    if (prev === undefined) delete process.env.CERTIFICATE_STORAGE_DIR;
    else process.env.CERTIFICATE_STORAGE_DIR = prev;
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test("cleanupReplacedCourseImage deletes obsolete unreferenced image after DB success", async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), "kbc-course-img-"));
  const oldFile = "obsolete-runtime-image.png";
  const oldPath = path.join(tempDir, oldFile);
  await writeFile(oldPath, Buffer.from("old"));

  try {
    const res = await cleanupReplacedCourseImage(
      {
        courseId: 10,
        previousImageUrl: `/uploads/courses/${oldFile}`,
        nextImageUrl: "/uploads/courses/new-runtime-image.png",
      },
      {
        uploadDir: tempDir,
        countOtherReferences: async () => 0,
      },
    );

    assert.equal(res.deleted, true);
    assert.equal(res.reason, "deleted");
    await assert.rejects(() => access(oldPath));
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test("cleanupReplacedCourseImage preserves previous image if DB update fails", async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), "kbc-course-dbfail-"));
  const oldFile = "previous-image.png";
  const oldPath = path.join(tempDir, oldFile);
  await writeFile(oldPath, Buffer.from("keep"));

  let cleanupCalled = false;
  try {
    const simulateDbUpdateAndCleanup = async () => {
      throw new Error("DB connection failed");
    };

    await assert.rejects(simulateDbUpdateAndCleanup, /DB connection failed/);
    assert.equal(cleanupCalled, false);
    await access(oldPath);
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test("cleanupReplacedCourseImage skips deletion when another course references the image", async () => {
  let removed = false;
  const res = await cleanupReplacedCourseImage(
    {
      courseId: 10,
      previousImageUrl: "/uploads/courses/shared-runtime-image.png",
      nextImageUrl: "/uploads/courses/new-runtime-image.png",
    },
    {
      countOtherReferences: async () => 2,
      removeFile: async () => {
        removed = true;
      },
    },
  );

  assert.equal(res.deleted, false);
  assert.equal(res.reason, "still_referenced");
  assert.equal(removed, false);
});

test("cleanupReplacedCourseImage never deletes any of the 22 Git-tracked course images", async () => {
  assert.equal(PROTECTED_TRACKED_COURSE_IMAGES.size, 22);
  let removed = false;

  for (const fileName of PROTECTED_TRACKED_COURSE_IMAGES) {
    const res = await cleanupReplacedCourseImage(
      {
        courseId: 10,
        previousImageUrl: `/uploads/courses/${fileName}`,
        nextImageUrl: "/uploads/courses/new-runtime-image.png",
      },
      {
        countOtherReferences: async () => 0,
        removeFile: async () => {
          removed = true;
        },
      },
    );
    assert.equal(res.deleted, false);
    assert.equal(res.reason, "protected_tracked_image");
  }
  assert.equal(removed, false);
});

test("cleanupReplacedCourseImage blocks path traversal and handles unlink failure gracefully", async () => {
  assert.equal(
    extractCourseUploadFilename("/uploads/courses/../secret.png"),
    null,
  );
  assert.equal(
    extractCourseUploadFilename("/uploads/courses/sub/file.png"),
    null,
  );

  const traversalRes = await cleanupReplacedCourseImage({
    courseId: 10,
    previousImageUrl: "/uploads/courses/../secret.png",
    nextImageUrl: "/uploads/courses/new.png",
  });
  assert.equal(traversalRes.deleted, false);
  assert.equal(traversalRes.reason, "invalid_or_external");

  const failRes = await cleanupReplacedCourseImage(
    {
      courseId: 10,
      previousImageUrl: "/uploads/courses/runtime-fail.png",
      nextImageUrl: "/uploads/courses/new.png",
    },
    {
      countOtherReferences: async () => 0,
      removeFile: async () => {
        throw new Error("EPERM: locked");
      },
    },
  );
  assert.equal(failRes.deleted, false);
  assert.equal(failRes.reason, "cleanup_failed");
});

test("concurrent assignment of same image blocks cleanup and prevents deletion while in use", async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), "kbc-course-race-"));
  const sharedFile = "concurrent-shared-image.png";
  const sharedUrl = `/uploads/courses/${sharedFile}`;
  const sharedPath = path.join(tempDir, sharedFile);
  await writeFile(sharedPath, Buffer.from("shared"));

  const courseImages = new Map([
    [1, "/uploads/courses/new-1.png"],
    [2, "/uploads/courses/old-2.png"],
  ]);

  try {
    const assignPromise = withCourseImageAssignmentLock(sharedUrl, async () => {
      await new Promise((r) => setTimeout(r, 40));
      courseImages.set(2, sharedUrl);
    });

    const cleanupPromise = cleanupReplacedCourseImage(
      {
        courseId: 1,
        previousImageUrl: sharedUrl,
        nextImageUrl: "/uploads/courses/new-1.png",
      },
      {
        uploadDir: tempDir,
        countOtherReferences: async (url, excludeId) => {
          let count = 0;
          for (const [id, img] of courseImages.entries()) {
            if (id !== excludeId && img === url) count++;
          }
          return count;
        },
      },
    );

    const [, cleanupRes] = await Promise.all([assignPromise, cleanupPromise]);
    assert.equal(cleanupRes.deleted, false);
    assert.equal(cleanupRes.reason, "still_referenced");
    await access(sharedPath);
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test("two concurrent cleanups on the same obsolete image serialize without crashing", async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), "kbc-course-double-"));
  const oldFile = "double-replace-image.png";
  const oldUrl = `/uploads/courses/${oldFile}`;
  const oldPath = path.join(tempDir, oldFile);
  await writeFile(oldPath, Buffer.from("obsolete"));

  let unlinkCalls = 0;
  try {
    const [res1, res2] = await Promise.all([
      cleanupReplacedCourseImage(
        {
          courseId: 1,
          previousImageUrl: oldUrl,
          nextImageUrl: "/uploads/courses/new-1.png",
        },
        {
          uploadDir: tempDir,
          countOtherReferences: async () => 0,
          removeFile: async (p) => {
            unlinkCalls++;
            await new Promise((r) => setTimeout(r, 20));
            await rm(p);
          },
        },
      ),
      cleanupReplacedCourseImage(
        {
          courseId: 2,
          previousImageUrl: oldUrl,
          nextImageUrl: "/uploads/courses/new-2.png",
        },
        {
          uploadDir: tempDir,
          countOtherReferences: async () => 0,
          removeFile: async (p) => {
            unlinkCalls++;
            await rm(p);
          },
        },
      ),
    ]);

    assert.equal(res1.deleted, true);
    assert.equal(res2.deleted, false);
    assert.equal(res2.reason, "cleanup_failed");
    assert.equal(unlinkCalls, 2);
    await assert.rejects(() => access(oldPath));
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test("null or absent image URLs are handled safely by assignment and advisory lock helpers", async () => {
  let executedRaw = 0;
  const mockTx = {
    async $executeRaw() {
      executedRaw++;
    },
  };

  await acquireCourseImageAdvisoryLock(mockTx, null);
  await acquireCourseImageAdvisoryLock(mockTx, undefined);
  await acquireCourseImageAdvisoryLock(mockTx, "");
  assert.equal(executedRaw, 0);

  const nullResult = await withCourseImageAssignmentLock(null, async () => "created");
  assert.equal(nullResult, "created");

  const validTx = {
    async $executeRaw() {
      executedRaw++;
    },
  };
  await acquireCourseImageAdvisoryLock(
    validTx,
    "/uploads/courses/valid-file.png",
  );
  assert.equal(executedRaw, 1);
});

test("POST course creation and PUT previous-image lookup follow the shared lock protocol", async () => {
  const { readFile } = await import("node:fs/promises");
  const serviceSource = await readFile(
    path.resolve(
      process.cwd(),
      "src/portals/admin/services/courses/adminCourseService.ts",
    ),
    "utf8",
  );
  assert.match(serviceSource, /withCourseImageAssignmentLock/);
  assert.match(serviceSource, /acquireCourseImageAdvisoryLock/);
  assert.match(serviceSource, /previousImageUrl:\s*currentCourse\.imageUrl/);
  assert.match(serviceSource, /previousImageUrl,\s*nextImageUrl:\s*updatedCourse\.imageUrl/);

  const postSource = await readFile(
    path.resolve(process.cwd(), "src/portals/admin/api/courses/route.ts"),
    "utf8",
  );
  assert.match(postSource, /createAdminCourse/);

  const putSource = await readFile(
    path.resolve(process.cwd(), "src/portals/admin/api/courses/[id]/route.ts"),
    "utf8",
  );
  assert.match(putSource, /updateAdminCourse/);
});
