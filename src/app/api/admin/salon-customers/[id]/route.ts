
import { route, ok } from "@/shared/services/api";
import { requireUser } from "@/shared/services/auth";
import {
  updateSalonCustomer,
  updateSalonCustomerSchema,
  deleteSalonCustomer,
} from "@/shared/modules/salon-customers";
import { z } from "zod";

// PATCH: Update an existing customer.
export const PATCH = route(async (req, ctx) => {
  await requireUser(true);

  const id = z.string().uuid().parse(ctx.params.id);
  const body = updateSalonCustomerSchema.parse(await req.json());

  if (Object.keys(body).length === 0) {
    return ok(
      {
        success: false,
        message: "Provide at least one field to update.",
      },
      400
    );
  }

  const customer = await updateSalonCustomer(id, body);

  return ok({
    success: true,
    message: "Customer updated successfully.",
    customer,
  });
});

// DELETE: Delete a customer without appointment history.
export const DELETE = route(async (_req, ctx) => {
  await requireUser(true);

  const id = z.string().uuid().parse(ctx.params.id);

  await deleteSalonCustomer(id);

  return ok({
    success: true,
    message: "Customer deleted successfully.",
  });
});
