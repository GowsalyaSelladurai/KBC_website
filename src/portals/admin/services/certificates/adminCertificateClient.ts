export type AdminCertificateItem = {
  id: number;
  userId: number;
  courseId: number | null;
  issuanceSource: "AUTO_COMPLETION" | "MANUAL_GENERATED" | "MANUAL_UPLOADED" | string;
  certificateNumber: string;
  verificationToken: string;
  studentName: string;
  courseTitle: string;
  subtitle: string | null;
  notes: string | null;
  issuedAt: string;
  expiresAt: string | null;
  isExpired: boolean;
  hasUploadedFile: boolean;
  fileMimeType: string | null;
  originalFileName: string | null;
  issuedById: number | null;
  status: "ACTIVE" | "REVOKED" | string;
  revokedAt: string | null;
  revokeReason: string | null;
  createdAt: string;
  student: {
    id: number;
    name: string;
    email: string;
    phone: string | null;
  } | null;
  course: {
    id: number;
    title: string;
  } | null;
  issuedBy: {
    id: number;
    name: string;
    email: string;
  } | null;
};

export type AdminStudentOption = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  status: string;
};

export type AdminCourseOption = {
  id: number;
  title: string;
};

export type CertificateFilterParams = {
  q?: string;
  status?: "" | "ACTIVE" | "REVOKED";
  source?: "" | "AUTO_COMPLETION" | "MANUAL_GENERATED" | "MANUAL_UPLOADED";
  expiry?: "" | "valid" | "expired" | "none";
  page?: number;
  pageSize?: number;
};

export type AdminCertificateStats = {
  total: number;
  active: number;
  expired: number;
  revoked: number;
};

export type AdminCertificateListResponse = {
  certificates: AdminCertificateItem[];
  pagination: {
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
  };
  stats: AdminCertificateStats;
};

export type CreateGeneratedCertificateInput = {
  userId: number;
  courseId?: number | null;
  courseTitle: string;
  studentName: string;
  certificateNumber?: string;
  issuedAt?: string;
  expiresAt?: string | null;
  subtitle?: string;
  notes?: string;
};

export type UploadCertificateInput = CreateGeneratedCertificateInput & {
  file: File;
};

async function parseApiError(
  response: Response,
  fallback: string,
): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string; message?: string };
    return data?.error || data?.message || fallback;
  } catch {
    return fallback;
  }
}

export async function fetchAdminCertificates(
  filters: CertificateFilterParams = {},
  signal?: AbortSignal,
): Promise<AdminCertificateListResponse> {
  const params = new URLSearchParams();
  if (filters.q?.trim()) params.set("q", filters.q.trim());
  if (filters.status) params.set("status", filters.status);
  if (filters.source) params.set("source", filters.source);
  if (filters.expiry) params.set("expiry", filters.expiry);
  if (filters.page) params.set("page", String(filters.page));
  if (filters.pageSize) params.set("pageSize", String(filters.pageSize));

  const qs = params.toString();
  const response = await fetch(
    `/api/admin/certificates${qs ? `?${qs}` : ""}`,
    { cache: "no-store", signal },
  );

  if (!response.ok) {
    throw new Error(
      await parseApiError(response, "Unable to load certificates."),
    );
  }

  const data = (await response.json()) as Partial<AdminCertificateListResponse>;
  return {
    certificates: Array.isArray(data.certificates) ? data.certificates : [],
    pagination: data.pagination ?? {
      page: filters.page ?? 1,
      pageSize: filters.pageSize ?? 10,
      totalCount: Array.isArray(data.certificates) ? data.certificates.length : 0,
      totalPages: 1,
    },
    stats: data.stats ?? {
      total: 0,
      active: 0,
      expired: 0,
      revoked: 0,
    },
  };
}

export async function searchAdminStudents(
  query: string,
): Promise<AdminStudentOption[]> {
  const params = new URLSearchParams();
  if (query.trim()) params.set("q", query.trim());
  params.set("limit", "25");

  const response = await fetch(
    `/api/admin/students/search?${params.toString()}`,
    { cache: "no-store" },
  );

  if (!response.ok) {
    throw new Error(
      await parseApiError(response, "Unable to search students."),
    );
  }

  const data = (await response.json()) as { students?: AdminStudentOption[] };
  return Array.isArray(data.students) ? data.students : [];
}

export async function fetchAdminCoursesList(): Promise<AdminCourseOption[]> {
  const response = await fetch("/api/admin/courses", { cache: "no-store" });
  if (!response.ok) {
    return [];
  }
  const data = (await response.json()) as {
    courses?: Array<{ id: number; title: string }>;
  };
  return Array.isArray(data.courses)
    ? data.courses.map((c) => ({ id: c.id, title: c.title }))
    : [];
}

export async function previewGeneratedCertificatePdf(payload: {
  studentName: string;
  courseTitle: string;
  certificateNumber?: string;
  issuedAt?: string;
}): Promise<string> {
  const response = await fetch("/api/admin/certificates/preview", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(
      await parseApiError(response, "Unable to generate PDF preview."),
    );
  }

  const blob = await response.blob();
  return URL.createObjectURL(blob);
}

export async function createGeneratedCertificate(
  payload: CreateGeneratedCertificateInput,
): Promise<AdminCertificateItem> {
  const response = await fetch("/api/admin/certificates", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...payload,
      issuanceSource: "MANUAL_GENERATED",
    }),
  });

  if (!response.ok) {
    throw new Error(
      await parseApiError(response, "Unable to create certificate."),
    );
  }

  const data = (await response.json()) as {
    certificate: AdminCertificateItem;
  };
  return data.certificate;
}

export async function uploadAdminCertificate(
  payload: UploadCertificateInput,
): Promise<AdminCertificateItem> {
  const formData = new FormData();
  formData.set("issuanceSource", "MANUAL_UPLOADED");
  formData.set("userId", String(payload.userId));
  formData.set("courseTitle", payload.courseTitle);
  formData.set("studentName", payload.studentName);
  if (payload.courseId) formData.set("courseId", String(payload.courseId));
  if (payload.certificateNumber?.trim()) {
    formData.set("certificateNumber", payload.certificateNumber.trim());
  }
  if (payload.issuedAt) formData.set("issuedAt", payload.issuedAt);
  if (payload.expiresAt) formData.set("expiresAt", payload.expiresAt);
  if (payload.subtitle?.trim()) formData.set("subtitle", payload.subtitle.trim());
  if (payload.notes?.trim()) formData.set("notes", payload.notes.trim());
  formData.set("file", payload.file);

  const response = await fetch("/api/admin/certificates", {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    throw new Error(
      await parseApiError(response, "Unable to upload certificate."),
    );
  }

  const data = (await response.json()) as {
    certificate: AdminCertificateItem;
  };
  return data.certificate;
}

export type RevokeCertificateResult = {
  id: number;
  certificateNumber: string;
  status: string;
  revokedAt: string;
  revokeReason: string;
};

export async function revokeAdminCertificate(
  certificateId: number,
  reason: string,
): Promise<RevokeCertificateResult> {
  const trimmedReason = reason.trim();
  if (!trimmedReason) {
    throw new Error("Reason for revocation is required.");
  }

  const response = await fetch(`/api/admin/certificates/${certificateId}/revoke`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reason: trimmedReason }),
  });

  if (!response.ok) {
    throw new Error(
      await parseApiError(response, "Unable to revoke certificate."),
    );
  }

  const data = (await response.json()) as {
    certificate?: RevokeCertificateResult;
  };
  if (!data?.certificate) {
    throw new Error("Unexpected response from revoke endpoint.");
  }

  return data.certificate;
}

export async function downloadAdminCertificateFile(
  certificateId: number,
  certificateNumber: string,
  mimeType?: string | null,
): Promise<void> {
  const response = await fetch(
    `/api/admin/certificates/${certificateId}/file?download=1`,
    { cache: "no-store" },
  );

  if (!response.ok) {
    throw new Error(
      await parseApiError(response, "Unable to download certificate file."),
    );
  }

  const blob = await response.blob();
  const safeNumber = certificateNumber.replace(/[^A-Za-z0-9_-]/g, "");
  const resolvedType = (
    response.headers.get("content-type") ||
    mimeType ||
    "application/pdf"
  ).toLowerCase();
  const ext = resolvedType.includes("image/png")
    ? "png"
    : resolvedType.includes("image/jpeg")
      ? "jpg"
      : resolvedType.includes("image/webp")
        ? "webp"
        : "pdf";
  const fallbackName = `KBC-Certificate-${safeNumber || certificateId}.${ext}`;
  const disposition = response.headers.get("content-disposition") || "";
  const match = disposition.match(/filename="([^"]+)"/i);
  const filename = match?.[1] || fallbackName;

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
