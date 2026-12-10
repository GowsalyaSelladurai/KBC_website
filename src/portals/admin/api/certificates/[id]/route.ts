import { HttpError, ok, route } from "@/shared/utils/api";
import { requireUser } from "@/shared/services/auth";
import { prisma } from "@/shared/services/prisma";
import {
  adminCertificateSelect,
  parsePositiveInt,
  serializeAdminCertificate,
} from "@/portals/admin/services/certificates/adminCertificates";

export const dynamic = "force-dynamic";

export const GET = route(
  async (_req: Request, ctx: { params: { id: string } }) => {
    await requireUser(true);

    const id = parsePositiveInt(ctx.params.id, "Certificate ID");

    const certificate = await prisma.certificate.findUnique({
      where: { id },
      select: adminCertificateSelect,
    });

    if (!certificate) {
      throw new HttpError(404, "Certificate not found");
    }

    return ok({
      certificate: serializeAdminCertificate(certificate),
    });
  },
);
