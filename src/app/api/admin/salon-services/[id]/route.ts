
import { route, ok } from "../../../../../shared/services/api";
import { requireUser } from "../../../../../shared/services/auth";
import {
  updateSalonService,
  updateSalonServiceSchema,
  deleteSalonService,
} from "../../../../../shared/modules/salon-services";

// PUT: Update a service.
export const PUT = route(async (req, context) => {
  await requireUser(true);

  const { id } = await context.params;

  const input = updateSalonServiceSchema.parse(await req.json());

  const service = await updateSalonService(id, input);

  return ok({
    message: "Salon service updated successfully",
    service,
  });
});

// DELETE: Delete a service if no appointment uses it.
export const DELETE = route(async (_req, context) => {
  await requireUser(true);

  const { id } = await context.params;

  await deleteSalonService(id);

  return ok({
    message: "Salon service deleted successfully",
  });
});
