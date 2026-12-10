import { NextResponse } from "next/server";
import { route, ok, HttpError } from "@/shared/utils/api";
import { getCanonicalAppOrigin } from "@/shared/utils/appOrigin";
import { requireUser } from "@/shared/services/auth";
import { checkRateLimit, rateLimitHeaders } from "@/shared/services/rateLimit";
import {
  confirmApprovalSchema,
  confirmPaymentAndApproveRequest,
} from "@/shared/modules/enrollment";

export const POST = route(async (req, { params }) => {
  const admin = await requireUser(true);
  const requestId = Number(params.id);
  if (!Number.isInteger(requestId) || requestId <= 0) {
    throw new HttpError(400, "Invalid enrollment request ID.");
  }

  const approveLimit = checkRateLimit(
    `admin-enroll-approve:${admin.id}`,
    30,
    10 * 60 * 1000,
  );
  if (!approveLimit.allowed) {
    return NextResponse.json(
      {
        error: `Too many approval attempts. Try again in ${approveLimit.retryAfterSeconds} seconds.`,
        code: "RATE_LIMITED",
      },
      { status: 429, headers: rateLimitHeaders(approveLimit.retryAfterSeconds) },
    );
  }

  const activationPageUrl = `${getCanonicalAppOrigin(req)}/activate`;
  const body = confirmApprovalSchema.parse(await req.json());
  const result = await confirmPaymentAndApproveRequest({
    requestId,
    adminId: Number(admin.id),
    confirmed: body.confirmed,
    receivedAmount: body.receivedAmount,
    transactionRef: body.transactionRef,
    notes: body.notes,
    activationPageUrl,
  });

  return ok(result);
});
