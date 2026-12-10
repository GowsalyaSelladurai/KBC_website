import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  countValidUploadedVideos,
  validateCourseVideoReadinessForPublish,
  validateMinimumCourseVideos,
} from "../src/portals/admin/services/courses/validation.ts";
import {
  isBunnyVideoFailedStatus,
  mapBunnyStatusToVideoStatus,
} from "../src/shared/services/bunnyStatus.ts";
import { verifyBunnyWebhookAuth } from "../src/portals/admin/services/bunnyWebhookAuth.ts";

describe("Bunny Stream status mapping", () => {
  it("maps 3 (Finished) and 4 (ResolutionFinished) to READY", () => {
    assert.equal(mapBunnyStatusToVideoStatus(3, "PROCESSING"), "READY");
    assert.equal(mapBunnyStatusToVideoStatus(4, "PROCESSING"), "READY");
  });

  it("maps 1, 2, 6 (PresignedUploadStarted), and 7 (PresignedUploadFinished) to PROCESSING", () => {
    assert.equal(mapBunnyStatusToVideoStatus(1, "NOT_UPLOADED"), "PROCESSING");
    assert.equal(mapBunnyStatusToVideoStatus(2, "PROCESSING"), "PROCESSING");
    assert.equal(mapBunnyStatusToVideoStatus(6, "NOT_UPLOADED"), "PROCESSING");
    assert.equal(mapBunnyStatusToVideoStatus(7, "PROCESSING"), "PROCESSING");
  });

  it("maps 5 (Failed) and 8 (PresignedUploadFailed) to FAILED", () => {
    assert.equal(mapBunnyStatusToVideoStatus(5, "PROCESSING"), "FAILED");
    assert.equal(mapBunnyStatusToVideoStatus(8, "PROCESSING"), "FAILED");
  });

  it("handles status 0 (Queued) context-aware without falsely marking READY or uploaded", () => {
    assert.equal(mapBunnyStatusToVideoStatus(0, "NOT_UPLOADED"), "NOT_UPLOADED");
    assert.equal(mapBunnyStatusToVideoStatus(0, "PROCESSING"), "PROCESSING");
    assert.equal(
      mapBunnyStatusToVideoStatus(0, "NOT_UPLOADED", { afterUpload: true }),
      "PROCESSING",
    );
    assert.equal(mapBunnyStatusToVideoStatus(0, "READY"), "READY");
  });

  it("never downgrades READY and preserves existing status on unknown/null/NaN", () => {
    assert.equal(mapBunnyStatusToVideoStatus(1, "READY"), "READY");
    assert.equal(mapBunnyStatusToVideoStatus(5, "READY"), "READY");
    assert.equal(mapBunnyStatusToVideoStatus(8, "READY"), "READY");
    assert.equal(mapBunnyStatusToVideoStatus(null, "PROCESSING"), "PROCESSING");
    assert.equal(mapBunnyStatusToVideoStatus(undefined, "READY"), "READY");
    assert.equal(mapBunnyStatusToVideoStatus(99, "PROCESSING"), "PROCESSING");
    assert.equal(mapBunnyStatusToVideoStatus(Number.NaN, "NOT_UPLOADED"), "NOT_UPLOADED");
  });

  it("recognizes 5 and 8 as pending replacement failures, not 6", () => {
    assert.equal(isBunnyVideoFailedStatus(5), true);
    assert.equal(isBunnyVideoFailedStatus(8), true);
    assert.equal(isBunnyVideoFailedStatus(6), false);
    assert.equal(isBunnyVideoFailedStatus(3), false);
    assert.equal(isBunnyVideoFailedStatus(4), false);
  });
});

describe("Bunny webhook authentication", () => {
  it("fails closed in production when BUNNY_WEBHOOK_SECRET is missing or empty", () => {
    const missing = verifyBunnyWebhookAuth({
      nodeEnv: "production",
      configuredSecret: "",
      providedSecret: "",
    });
    assert.equal(missing.ok, false);
    assert.equal(missing.status, 500);

    const whitespaceOnly = verifyBunnyWebhookAuth({
      nodeEnv: "production",
      configuredSecret: "   ",
      providedSecret: "anything",
    });
    assert.equal(whitespaceOnly.ok, false);
    assert.equal(whitespaceOnly.status, 500);
  });

  it("rejects unauthorized requests when secret is configured", () => {
    const wrong = verifyBunnyWebhookAuth({
      nodeEnv: "production",
      configuredSecret: "super-secret-value",
      providedSecret: "wrong-secret",
    });
    assert.equal(wrong.ok, false);
    assert.equal(wrong.status, 401);

    const valid = verifyBunnyWebhookAuth({
      nodeEnv: "production",
      configuredSecret: "super-secret-value",
      providedSecret: "super-secret-value",
    });
    assert.equal(valid.ok, true);
  });
});

describe("Publishing video readiness validation", () => {
  it("counts only READY lessons with bunnyVideoId", () => {
    const modules = [
      {
        title: "Module 1",
        lessons: [
          { id: 1, title: "L1", bunnyVideoId: "vid-1", videoStatus: "READY" },
          {
            id: 2,
            title: "L2",
            bunnyVideoId: "vid-2",
            videoStatus: "PROCESSING",
          },
          { id: 3, title: "L3", bunnyVideoId: "vid-3", videoStatus: "FAILED" },
          {
            id: 4,
            title: "L4",
            bunnyVideoId: null,
            videoStatus: "NOT_UPLOADED",
          },
        ],
      },
    ];

    assert.equal(countValidUploadedVideos(modules), 1);
    const minErr = validateMinimumCourseVideos(2, modules);
    assert.match(minErr ?? "", /requires at least 2 READY lesson videos/i);
  });

  it("rejects publishing when any lesson is PROCESSING, FAILED, or NOT_UPLOADED", () => {
    const modules = [
      {
        title: "Module 1",
        lessons: [
          { id: 1, title: "Intro", bunnyVideoId: "v1", videoStatus: "READY" },
          {
            id: 2,
            title: "Bridal Look",
            bunnyVideoId: "v2",
            videoStatus: "PROCESSING",
          },
          {
            id: 3,
            title: "Hair Styling",
            bunnyVideoId: "v3",
            videoStatus: "FAILED",
          },
        ],
      },
    ];

    const result = validateCourseVideoReadinessForPublish(modules);
    assert.equal(result.ready, false);
    assert.equal(result.blockingLessons.length, 2);
    assert.deepEqual(
      result.blockingLessons.map((l) => l.videoStatus),
      ["PROCESSING", "FAILED"],
    );
    assert.match(result.error ?? "", /1 still preparing, 1 failed/i);
  });

  it("allows publishing only when all lessons have videoId and READY status", () => {
    const modules = [
      {
        title: "Module 1",
        lessons: [
          { id: 1, title: "Intro", bunnyVideoId: "v1", videoStatus: "READY" },
          { id: 2, title: "Main", bunnyVideoId: "v2", videoStatus: "READY" },
        ],
      },
    ];

    const result = validateCourseVideoReadinessForPublish(modules);
    assert.equal(result.ready, true);
    assert.equal(result.blockingLessons.length, 0);
    assert.equal(result.error, null);
    assert.equal(validateMinimumCourseVideos(2, modules), null);
  });
});
