export async function triggerCertificatePdfDownload(
  courseId: number,
  certificateNumber: string
): Promise<void> {
  const response = await fetch(
    `/api/student/certificates/${courseId}/download`,
    {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
    }
  );

  if (!response.ok) {
    let message = "Unable to download certificate PDF.";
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

  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/pdf")) {
    throw new Error("Unexpected server response while generating PDF.");
  }

  const blob = await response.blob();
  const safeNumber = certificateNumber.replace(/[^A-Za-z0-9_-]/g, "");
  const fallbackName = `KBC-Certificate-${safeNumber || courseId}.pdf`;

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
