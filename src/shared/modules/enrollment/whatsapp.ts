import crypto from "node:crypto";
import {
  buildWhatsappClickToChatUrl,
  sanitizeWhatsappDigits,
} from "@/shared/utils/whatsappUrl";

export { buildWhatsappClickToChatUrl, sanitizeWhatsappDigits };

/** Validates and normalizes an international WhatsApp number with country code (10–15 digits, e.g. 919876543210). */
export function normalizeInternationalWhatsappNumber(
  raw: string | null | undefined,
): string | null {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed) return null;
  let digits = trimmed.replace(/\D/g, "");
  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  }
  if (digits.length < 10 || digits.length > 15 || /^0+$/.test(digits)) {
    throw new Error(
      "Enter a valid international WhatsApp number with country code (10–15 digits, e.g. 919876543210).",
    );
  }
  return digits;
}

export type WhatsappCourseItem = {
  title: string;
  courseCode?: string | null;
  durationDays: number;
  price: number;
};

export function generateEnrollmentReference(date = new Date()): string {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `KBC-${yyyy}${mm}${dd}-${suffix}`;
}

export function formatDurationDays(days: number): string {
  return days === 1 ? "1 Day" : `${days} Days`;
}

export function buildEnrollmentWhatsappMessage(params: {
  referenceCode: string;
  studentName: string;
  studentPhone: string;
  studentEmail: string;
  courses: WhatsappCourseItem[];
  totalAmount: number;
}): string {
  const lines: string[] = [
    "Hello KBC Academy,",
    "I would like to request enrollment for the following course(s):",
    "",
    `Enrollment Ref: ${params.referenceCode}`,
    `Student Name: ${params.studentName}`,
    `Phone: ${params.studentPhone}`,
    `Email: ${params.studentEmail}`,
    "",
    "Selected Courses:",
  ];

  params.courses.forEach((course, index) => {
    const codeLabel = course.courseCode?.trim() || "N/A";
    const durationLabel = formatDurationDays(course.durationDays);
    const priceLabel = `₹${Number(course.price).toLocaleString("en-IN")}`;
    lines.push(
      `${index + 1}. ${course.title} (Code: ${codeLabel}) — ${durationLabel} — ${priceLabel}`,
    );
  });

  lines.push("");
  lines.push(
    `Total Amount: ₹${Number(params.totalAmount).toLocaleString("en-IN")}`,
  );
  lines.push("");
  lines.push("Please share the payment QR details to complete my enrollment.");

  return lines.join("\n");
}

export function buildActivationOtpWhatsappMessage(params: {
  studentName: string;
  studentEmail: string;
  referenceCode: string;
  otp: string;
  activationPageUrl: string;
  expiresInMinutes?: number;
  isRegenerated?: boolean;
}): string {
  const ttlMinutes = params.expiresInMinutes ?? 120;
  const validityLabel =
    ttlMinutes >= 60 && ttlMinutes % 60 === 0
      ? `${ttlMinutes / 60} ${ttlMinutes / 60 === 1 ? "hour" : "hours"}`
      : `${ttlMinutes} minutes`;

  if (params.isRegenerated) {
    return [
      `Hello ${params.studentName},`,
      `Your previous activation OTP is no longer valid.`,
      `Here is your new KBC Academy activation OTP for enrollment (${params.referenceCode}):`,
      "",
      `Registered Email: ${params.studentEmail}`,
      `New Activation OTP: ${params.otp}`,
      `Activation Page: ${params.activationPageUrl}`,
      `This new OTP is valid for ${validityLabel} and can only be used once.`,
      "",
      "Open the activation page above, enter your registered email and this new 6-digit OTP, and create your password.",
    ].join("\n");
  }

  return [
    `Hello ${params.studentName},`,
    `Your KBC Academy enrollment (${params.referenceCode}) is confirmed!`,
    "",
    `Registered Email: ${params.studentEmail}`,
    `Activation OTP: ${params.otp}`,
    `Activation Page: ${params.activationPageUrl}`,
    `This OTP is valid for ${validityLabel} and can only be used once.`,
    "",
    "Open the activation page above, enter your registered email and this 6-digit OTP, and create your password.",
  ].join("\n");
}

export function buildActivationOtpWhatsappUrl(params: {
  studentPhone: string | null | undefined;
  studentName: string;
  studentEmail: string;
  referenceCode: string;
  otp: string;
  activationPageUrl: string;
  expiresInMinutes?: number;
  isRegenerated?: boolean;
}): string | null {
  const message = buildActivationOtpWhatsappMessage(params);
  return buildWhatsappClickToChatUrl(params.studentPhone, message);
}
