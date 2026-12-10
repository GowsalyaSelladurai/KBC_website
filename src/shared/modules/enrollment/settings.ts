import { HttpError } from "@/shared/utils/api";
import { pool } from "@/shared/services/db";
import { normalizeInternationalWhatsappNumber } from "./whatsapp";

export type AcademyEnrollmentConfig = {
  whatsappNumber: string | null;
};

function normalizeOptionalEnvWhatsapp(raw: string | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  try {
    return normalizeInternationalWhatsappNumber(trimmed);
  } catch {
    return null;
  }
}

export async function getAcademyEnrollmentConfig(): Promise<AcademyEnrollmentConfig> {
  const envFallback: AcademyEnrollmentConfig = {
    whatsappNumber:
      normalizeOptionalEnvWhatsapp(process.env.ACADEMY_WHATSAPP_NUMBER) ||
      normalizeOptionalEnvWhatsapp(
        process.env.NEXT_PUBLIC_ACADEMY_WHATSAPP_NUMBER,
      ) ||
      normalizeOptionalEnvWhatsapp(process.env.ADMIN_WHATSAPP_NUMBER) ||
      null,
  };

  try {
    const { rows } = await pool.query(
      `select whatsapp_number
       from academy_settings
       where key = 'default'
       limit 1`,
    );
    const row = rows[0];
    if (!row) return envFallback;

    return {
      whatsappNumber: row.whatsapp_number?.trim() || envFallback.whatsappNumber,
    };
  } catch {
    return envFallback;
  }
}

export async function updateAcademyEnrollmentConfig(
  adminId: number,
  input: {
    whatsappNumber?: string | null;
  },
): Promise<AcademyEnrollmentConfig> {
  let whatsappNumber: string | null = null;
  try {
    whatsappNumber = normalizeInternationalWhatsappNumber(input.whatsappNumber);
  } catch (err: any) {
    throw new HttpError(
      400,
      err?.message || "Invalid WhatsApp number.",
      "INVALID_WHATSAPP_NUMBER",
    );
  }

  await pool.query(
    `insert into academy_settings(key, whatsapp_number, payment_qr_url, payment_instructions, updated_by_id, updated_at)
     values('default', $1, null, null, $2, now())
     on conflict(key) do update set
       whatsapp_number = excluded.whatsapp_number,
       payment_qr_url = null,
       payment_instructions = null,
       updated_by_id = excluded.updated_by_id,
       updated_at = now()`,
    [whatsappNumber, adminId],
  );

  return { whatsappNumber };
}
