
import { route, ok } from "@/shared/services/api";
import { requireUser } from "@/shared/services/auth";
import {
  createSalonService,
  createSalonServiceSchema,
  listSalonServices,
  syncSalonServices,
  syncSalonServicesSchema,
} from "@/shared/modules/salon-services";

// GET: List or search salon services.
export const GET = route(async (req) => {
  await requireUser(true);

  const url = new URL(req.url);
  const search = url.searchParams.get("search") ?? undefined;

  const services = await listSalonServices(search);

  return ok({ services });
});

// POST: Create a service or import existing localStorage services.
export const POST = route(async (req) => {
  await requireUser(true);

  const body = await req.json();

  if (Array.isArray(body.services)) {
    const input = syncSalonServicesSchema.parse(body);
    const result = await syncSalonServices(input.services);

    return ok({
      message: "Salon services synchronized successfully",
      result,
    });
  }

  const input = createSalonServiceSchema.parse(body);
  const service = await createSalonService(input);

  return ok({ service }, 201);
});
