export function sanitizeWhatsappDigits(
  raw: string | null | undefined,
  defaultCountryCode = "91",
): string {
  const digits = String(raw ?? "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 10) return `${defaultCountryCode}${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) {
    return `${defaultCountryCode}${digits.slice(1)}`;
  }
  return digits.length >= 8 && digits.length <= 15 ? digits : "";
}

export function buildWhatsappClickToChatUrl(
  whatsappNumber: string | null | undefined,
  message: string,
): string | null {
  const digits = sanitizeWhatsappDigits(whatsappNumber);
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
