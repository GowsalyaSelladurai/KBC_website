import { z } from "zod";
import { normalizeEmail, normalizePhone } from "@/shared/modules/auth";
export const contactSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(100),
  email: z.string().trim().email("Enter a valid email").max(254).transform(normalizeEmail),
  phone: z.string().trim().max(25).transform(normalizePhone).refine((p) => p.length >= 8 && p.length <= 15, "Enter a valid mobile number"),
});
export const staffEnrollSchema = contactSchema.extend({
  courseId: z.coerce.number().int().positive("Select a course"),
  paymentStatus: z.enum(["paid", "pending"]).default("paid"),
  reference: z.string().trim().max(100).optional(),
});

export const enrollmentRequestSchema = contactSchema.extend({
  courseIds: z
    .array(z.coerce.number().int().positive())
    .min(1, "Select at least one course")
    .max(50),
});

export const confirmApprovalSchema = z.object({
  confirmed: z.literal(true, {
    message: "Please confirm that payment was independently received.",
  }),
  receivedAmount: z.coerce
    .number()
    .finite("Enter a valid amount")
    .nonnegative("Amount cannot be negative"),
  transactionRef: z
    .string()
    .trim()
    .max(120, "UTR reference is too long")
    .optional()
    .nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const rejectRequestSchema = z.object({
  reason: z.string().trim().max(300).optional(),
});

export const academySettingsSchema = z.object({
  whatsappNumber: z.string().trim().max(25).optional().nullable(),
});
