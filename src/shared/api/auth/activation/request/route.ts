import { HttpError, route } from "@/shared/utils/api";

export const POST = route(async () => {
  throw new HttpError(
    403,
    "Activation OTPs are issued by KBC Academy via WhatsApp. Please contact the academy.",
    "ACTIVATION_OTP_ADMIN_ONLY",
  );
});
