import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { HttpError } from "@/shared/utils/api";

const DEFAULT_STORAGE_ROOT = path.resolve(
  process.cwd(),
  "storage",
  "certificates",
);
const MAX_CERTIFICATE_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

/**
 * Resolves the private certificate storage directory.
 * Defaults to `<app_root>/storage/certificates`; relative `CERTIFICATE_STORAGE_DIR`
 * values resolve against `process.cwd()`, while absolute paths are used as-is.
 */
export function getCertificateStorageRoot(): string {
  const configured = process.env.CERTIFICATE_STORAGE_DIR?.trim();
  if (!configured) {
    return DEFAULT_STORAGE_ROOT;
  }
  return path.isAbsolute(configured)
    ? path.resolve(configured)
    : path.resolve(process.cwd(), configured);
}

type DetectedCertificateFile = {
  ext: "pdf" | "png" | "jpg" | "webp";
  mimeType: "application/pdf" | "image/png" | "image/jpeg" | "image/webp";
};

function detectCertificateFileType(
  buffer: Buffer,
): DetectedCertificateFile | null {
  // PDF (%PDF-)
  if (
    buffer.length >= 5 &&
    buffer.subarray(0, 5).toString("ascii") === "%PDF-"
  ) {
    return { ext: "pdf", mimeType: "application/pdf" };
  }

  // PNG
  if (
    buffer.length >= 8 &&
    buffer
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return { ext: "png", mimeType: "image/png" };
  }

  // JPEG
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return { ext: "jpg", mimeType: "image/jpeg" };
  }

  // WebP
  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return { ext: "webp", mimeType: "image/webp" };
  }

  return null;
}

function resolveSafeStoragePath(fileKey: string): string {
  const normalized = fileKey.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!normalized || normalized.includes("..")) {
    throw new HttpError(400, "Invalid certificate file key");
  }

  const storageRoot = getCertificateStorageRoot();
  const resolved = path.resolve(storageRoot, normalized);
  const rootWithSep = storageRoot.endsWith(path.sep)
    ? storageRoot
    : `${storageRoot}${path.sep}`;

  if (!resolved.startsWith(rootWithSep)) {
    throw new HttpError(400, "Invalid certificate file path");
  }

  return resolved;
}

export async function saveUploadedCertificateFile(file: File): Promise<{
  fileKey: string;
  mimeType: DetectedCertificateFile["mimeType"];
  originalFileName: string;
}> {
  if (file.size === 0) {
    throw new HttpError(400, "Uploaded certificate file is empty");
  }

  if (file.size > MAX_CERTIFICATE_FILE_BYTES) {
    throw new HttpError(
      400,
      "Certificate file size must not exceed 10 MB",
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const detected = detectCertificateFileType(buffer);

  if (!detected) {
    throw new HttpError(
      400,
      "Only valid PDF, PNG, JPG, and WebP certificate files are supported",
    );
  }

  const year = String(new Date().getUTCFullYear());
  const fileName = `${randomUUID()}.${detected.ext}`;
  const fileKey = `${year}/${fileName}`;
  const targetPath = resolveSafeStoragePath(fileKey);

  await mkdir(path.dirname(targetPath), { recursive: true });
  await writeFile(targetPath, buffer);

  const safeOriginalName =
    path.basename(file.name || `certificate.${detected.ext}`).slice(0, 180) ||
    `certificate.${detected.ext}`;

  return {
    fileKey,
    mimeType: detected.mimeType,
    originalFileName: safeOriginalName,
  };
}

export async function readPrivateCertificateFile(
  fileKey: string,
): Promise<Buffer> {
  const targetPath = resolveSafeStoragePath(fileKey);
  try {
    return await readFile(targetPath);
  } catch {
    throw new HttpError(404, "Certificate file not found on storage");
  }
}

export async function deletePrivateCertificateFile(
  fileKey: string | null | undefined,
): Promise<void> {
  if (!fileKey) return;
  try {
    const targetPath = resolveSafeStoragePath(fileKey);
    await unlink(targetPath);
  } catch {
    // Best-effort cleanup only
  }
}
