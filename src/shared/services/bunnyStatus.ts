export type MappedVideoStatus =
  | "NOT_UPLOADED"
  | "PROCESSING"
  | "READY"
  | "FAILED";

/**
 * Maps Bunny Stream numeric video status codes to the application's VideoStatus enum.
 * Preserves READY on ambiguous/temporary codes and preserves existing status on unknown values.
 *
 * Official Bunny Stream status codes:
 * - 0: Queued / Created
 * - 1: Processing
 * - 2: Encoding
 * - 3: Finished (READY)
 * - 4: ResolutionFinished (READY)
 * - 5: Failed (FAILED)
 * - 6: PresignedUploadStarted (PROCESSING)
 * - 7: PresignedUploadFinished (PROCESSING)
 * - 8: PresignedUploadFailed (FAILED)
 */
export function mapBunnyStatusToVideoStatus(
  bunnyStatus: unknown,
  currentStatus?: MappedVideoStatus,
  options?: { afterUpload?: boolean },
): MappedVideoStatus {
  if (typeof bunnyStatus !== "number" || !Number.isFinite(bunnyStatus)) {
    return currentStatus ?? "NOT_UPLOADED";
  }

  switch (bunnyStatus) {
    case 3:
    case 4:
      return "READY";

    case 5:
    case 8:
      return currentStatus === "READY" ? "READY" : "FAILED";

    case 1:
    case 2:
    case 6:
    case 7:
      return currentStatus === "READY" ? "READY" : "PROCESSING";

    case 0:
      if (currentStatus === "READY") return "READY";
      if (currentStatus === "PROCESSING" || options?.afterUpload) {
        return "PROCESSING";
      }
      return "NOT_UPLOADED";

    default:
      return currentStatus ?? "NOT_UPLOADED";
  }
}

/**
 * Returns true only when Bunny reports a terminal upload or encoding failure (5 or 8).
 * Status 6 (PresignedUploadStarted) is in-progress, not a failure.
 */
export function isBunnyVideoFailedStatus(bunnyStatus: unknown): boolean {
  return bunnyStatus === 5 || bunnyStatus === 8;
}
