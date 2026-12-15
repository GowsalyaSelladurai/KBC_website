
import { route, ok } from "@/shared/services/api";
import { requireUser } from "@/shared/services/auth";
import { listAppointments } from "@/shared/modules/appointments";
import {
  createAppointment,
  createAppointmentSchema,
} from "@/shared/modules/appointments";

// GET: Retrieve all appointments for the admin.
export const GET = route(async () => {
  await requireUser(true);

  const appointments = await listAppointments();

  return ok({
    success: true,
    appointments,
  });
});// POST: Create a new appointment.
export const POST = route(async (req) => {
  const admin = await requireUser(true);

  const body = createAppointmentSchema.parse(await req.json());

  const appointment = await createAppointment(
    body,
    admin.id
  );

  return ok(
    {
      success: true,
      message: "Appointment created successfully",
      appointment,
    },
    201
  );
});
