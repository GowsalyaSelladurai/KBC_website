import { prisma } from "@/shared/services/prisma";
import { HttpError, route, ok } from "@/shared/utils/api";
import { requireUser } from "@/shared/services/auth";

export const dynamic = "force-dynamic";

export const POST = route(async (req, ctx) => {
  await requireUser(true);

  const id = Number(ctx.params.id);

  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new HttpError(400, "Invalid certificate ID");
  }

  const body = await req.json();
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";

  if (!reason) {
    throw new HttpError(400, "Revocation reason is required");
  }

  if (reason.length > 500) {
    throw new HttpError(
      400,
      "Revocation reason must be 500 characters or less",
    );
  }

  const certificate = await prisma.certificate.findUnique({
    where: { id },
    select: { id: true, status: true },
  });

  if (!certificate) {
    throw new HttpError(404, "Certificate not found");
  }

  if (certificate.status === "REVOKED") {
    throw new HttpError(409, "Certificate has already been revoked");
  }

  if (certificate.status !== "ACTIVE") {
    throw new HttpError(409, "Certificate status cannot be revoked");
  }

  const revokedCertificate = await prisma.certificate.update({
    where: { id },
    data: {
      status: "REVOKED",
      revokedAt: new Date(),
      revokeReason: reason,
    },
    select: {
      id: true,
      certificateNumber: true,
      status: true,
      revokedAt: true,
      revokeReason: true,
    },
  });

  return ok({
    message: "Certificate revoked successfully",
    certificate: revokedCertificate,
  });
});
