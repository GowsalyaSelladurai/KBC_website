
import { route, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { listAppointments } from "@/modules/appointments";
import {
  createAppointment,
  createAppointmentSchema,
} from "@/modules/appointments";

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
