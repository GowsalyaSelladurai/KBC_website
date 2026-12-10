async function performDownload(
  endpoint: string,
  fallbackId: number,
  certificateNumber: string,
): Promise<void> {
  const response = await fetch(endpoint, {
    method: "GET",
    credentials: "same-origin",
    cache: "no-store",
  });

  if (!response.ok) {
    let message = "Unable to download certificate.";
    try {
      const payload = (await response.json()) as { error?: string };
      if (payload?.error) {
        message = payload.error;
      }
    } catch {
      // Ignore non-JSON error responses
    }
    throw new Error(message);
  }

  const contentType = (response.headers.get("content-type") || "").toLowerCase();
  const isAllowedType =
    contentType.includes("application/pdf") || contentType.startsWith("image/");

  if (!isAllowedType) {
    throw new Error("Unexpected server response while downloading certificate.");
  }

  const blob = await response.blob();
  const safeNumber = certificateNumber.replace(/[^A-Za-z0-9_-]/g, "");
  const defaultExt = contentType.includes("image/png")
    ? "png"
    : contentType.includes("image/jpeg")
      ? "jpg"
      : contentType.includes("image/webp")
        ? "webp"
        : "pdf";
  const fallbackName = `KBC-Certificate-${safeNumber || fallbackId}.${defaultExt}`;

  const disposition = response.headers.get("content-disposition") || "";
  const filenameMatch = disposition.match(/filename="([^"]+)"/i);
  const filename = filenameMatch?.[1] || fallbackName;

  const objectUrl = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = filename;
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }
}

export async function triggerCertificateDownloadById(
  certificateId: number,
  certificateNumber: string,
): Promise<void> {
  await performDownload(
    `/api/student/certificates/item/${certificateId}/download`,
    certificateId,
    certificateNumber,
  );
}

export async function triggerCertificatePdfDownload(
  courseId: number,
  certificateNumber: string,
): Promise<void> {
  await performDownload(
    `/api/student/certificates/${courseId}/download`,
    courseId,
    certificateNumber,
  );
}
