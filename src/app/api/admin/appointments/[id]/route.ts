
import { route, ok } from "../../../../../shared/services/api";
import { requireUser } from "../../../../../shared/services/auth";
import {
  updateAppointment,
  updateAppointmentSchema,
  cancelAppointment,
} from "../../../../../shared/modules/appointments";
import { z } from "zod";

// PATCH: Update an existing appointment.
export const PATCH = route(async (req, ctx) => {
  // 1. Verify admin authentication.
  const admin = await requireUser(true);

  // 2. Validate appointment ID.
  const id = z.string().uuid().parse(ctx.params.id);

  // 3. Validate request body.
  const body = updateAppointmentSchema.parse(await req.json());

  // 4. Prevent empty update requests.
  if (Object.keys(body).length === 0) {
    return ok(
      {
        success: false,
        message: "Provide at least one field to update.",
      },
      400
    );
  }

  // 5. Update appointment in the database.
  const appointment = await updateAppointment(
    id,
    body,
    admin.id
  );

  // 6. Return updated appointment.
  return ok({
    success: true,
    message: "Appointment updated successfully.",
    appointment,
  });
});

// DELETE: Cancel an existing appointment safely.
export const DELETE = route(async (_req, ctx) => {
  // 1. Verify admin authentication.
  const admin = await requireUser(true);

  // 2. Validate appointment ID.
  const id = z.string().uuid().parse(ctx.params.id);

  // 3. Cancel appointment and record history.
  const result = await cancelAppointment(
    id,
    admin.id
  );

  // 4. Return successful response.
  return ok({
    success: true,
    message: "Appointment cancelled successfully.",
    appointment: result.appointment,
  });
});
