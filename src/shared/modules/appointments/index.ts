
import { z } from "zod";
import { prisma } from "@/shared/services/prisma";
import { HttpError } from "@/shared/services/api";

// Allowed appointment statuses.
export const appointmentStatusSchema = z.enum([
  "PENDING",
  "CONFIRMED",
  "COMPLETED",
  "CANCELLED",
]);

// Allowed payment transaction statuses.
export const appointmentPaymentStatusSchema = z.enum([
  "PENDING",
  "PAID",
  "FAILED",
]);

// Validate appointment creation.
export const createAppointmentSchema = z.object({
  customerId: z.string().uuid().optional(),
  customer: z.object({
    name: z.string().trim().min(2).max(100),
    phone: z.string().trim().min(7).max(20),
    email: z.string().trim().email().optional().or(z.literal("")),
    address: z.string().trim().max(500).optional(),
    notes: z.string().trim().max(1000).optional(),
  }).optional(),

  serviceId: z.string().uuid(),

  staffId: z.string().uuid().nullable().optional(),

  appointmentDate: z.string().regex(
    /^\d{4}-\d{2}-\d{2}$/,
    "Appointment date must use YYYY-MM-DD format"
  ),

  startTime: z.string().regex(
    /^([01]\d|2[0-3]):[0-5]\d$/,
    "Appointment time must use HH:mm format"
  ),

  durationMinutes: z.number().int().positive().optional(),
  amount: z.number().finite().min(0).optional(),

  status: appointmentStatusSchema.optional(),
  notes: z.string().trim().max(1000).optional(),
}).refine(
  (data) => Boolean(data.customerId || data.customer),
  {
    message: "Select an existing customer or enter new customer details",
    path: ["customer"],
  }
);

// Validate appointment updates.
export const updateAppointmentSchema = z.object({
  staffId: z.string().uuid().nullable().optional(),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  durationMinutes: z.number().int().positive().optional(),
  amount: z.number().finite().min(0).optional(),
  status: appointmentStatusSchema.optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

// Validate appointment payment creation.
export const createAppointmentPaymentSchema = z.object({
  transactionType: z.enum(["PAYMENT", "REFUND"]).default("PAYMENT"),
  amount: z.number().finite().positive(),
  paymentMethod: z.string().trim().min(2).max(50),
  status: appointmentPaymentStatusSchema.default("PAID"),
  transactionReference: z.string().trim().max(150).optional(),
  notes: z.string().trim().max(1000).optional(),
});

// Export TypeScript input types.
export type CreateAppointmentInput =
  z.infer<typeof createAppointmentSchema>;

export type UpdateAppointmentInput =
  z.infer<typeof updateAppointmentSchema>;

export type CreateAppointmentPaymentInput =
  z.infer<typeof createAppointmentPaymentSchema>;

// Validate customer details before creating an appointment.
function validateAppointmentCustomerInput(
  input: CreateAppointmentInput
): void {
  if (input.customerId && input.customer) {
    throw new HttpError(
      400,
      "Choose an existing customer or enter new customer details, not both"
    );
  }

  if (!input.customerId && !input.customer) {
    throw new HttpError(
      400,
      "Select an existing customer or enter new customer details"
    );
  }
}


// Convert YYYY-MM-DD into a database date without UTC date shifting.
function toDatabaseDate(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);

  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new HttpError(400, "Invalid appointment date");
  }

  return date;
}

// Convert HH:mm into a PostgreSQL TIME-compatible Date.
function toDatabaseTime(value: string): Date {
  const [hours, minutes] = value.split(":").map(Number);

  const time = new Date(0);
  time.setUTCHours(hours, minutes, 0, 0);

  return time;
}

// Format a database TIME value as HH:mm.
function formatDatabaseTime(value: Date): string {
  return [
    String(value.getUTCHours()).padStart(2, "0"),
    String(value.getUTCMinutes()).padStart(2, "0"),
  ].join(":");
}

// Calculate the appointment end time from its start time and duration.
function calculateEndTime(
  startTime: string,
  durationMinutes: number
): string {
  const [hours, minutes] = startTime.split(":").map(Number);

  const totalMinutes = hours * 60 + minutes + durationMinutes;

  if (totalMinutes >= 24 * 60) {
    throw new HttpError(
      400,
      "Appointment cannot extend beyond midnight"
    );
  }

  const endHours = Math.floor(totalMinutes / 60);
  const endMinutes = totalMinutes % 60;

  return `${String(endHours).padStart(2, "0")}:${String(
    endMinutes
  ).padStart(2, "0")}`;
}

// Generate a unique appointment reference number.
function generateAppointmentNumber(appointmentDate: string): string {
  const datePart = appointmentDate.replaceAll("-", "");

  const uniquePart = crypto
    .randomUUID()
    .replaceAll("-", "")
    .slice(0, 8)
    .toUpperCase();

  return `KBC-${datePart}-${uniquePart}`;
}

/**
 * Retrieve appointments with their customer, staff,
 * service, and payment information.
 */
export async function listAppointments() {
  const appointments = await prisma.appointment.findMany({
    orderBy: [
      { appointmentDate: "desc" },
      { startTime: "asc" },
    ],
    include: {
      customer: {
        select: {
          id: true,
          name: true,
          phone: true,
          email: true,
        },
      },
      staff: {
        select: {
          id: true,
          name: true,
          designation: true,
        },
      },
      service: {
        select: {
          id: true,
          name: true,
          category: true,
        },
      },
      payments: {
        orderBy: {
          createdAt: "desc",
        },
      },
    },
  });

  // Format database DATE and TIME values for the API.
  return appointments.map((appointment) => ({
    ...appointment,
    appointmentDate: appointment.appointmentDate
      .toISOString()
      .slice(0, 10),
    startTime: formatDatabaseTime(appointment.startTime),
    endTime: formatDatabaseTime(appointment.endTime),
  }));
}
/**
 * Check whether a staff member is available
 * for the requested appointment time.
 */
async function validateStaffAvailability(
  tx: any,
  staffId: string,
  appointmentDate: Date,
  startTime: string,
  endTime: string,
  excludeAppointmentId?: string
): Promise<void> {
    const dayOfWeek = appointmentDate.getUTCDay();
  // Confirm that the staff member is active and eligible.
  const staff = await tx.salonStaff.findFirst({
    where: {
      id: staffId,
      status: "ACTIVE",
      staffType: {
        equals: "STAFF",
        mode: "insensitive",
      },
      NOT: {
        designation: {
          in: ["Receptionist", "Instructor"],
          mode: "insensitive",
        },
      },
    },
  });

  if (!staff) {
    throw new HttpError(
      400,
      "Selected staff member is not eligible for appointments"
    );
  }

  // Check configured working hours for this weekday.
  const workingHours = await tx.salonStaffWorkingHour.findMany({
    where: {
      staffId,
      dayOfWeek,
    },
  });

  // No schedule configured means appointments are allowed.
  if (workingHours.length > 0) {
    const isWithinWorkingHours = workingHours.some(
      (hours: any) =>
        hours.isWorking &&
        formatDatabaseTime(hours.startTime) <= startTime &&
        formatDatabaseTime(hours.endTime) >= endTime
    );

    if (!isWithinWorkingHours) {
      throw new HttpError(
        409,
        "Appointment is outside the staff member's working hours"
      );
    }
  }

  // Check approved leave.
  const approvedLeave = await tx.salonStaffLeave.findFirst({
    where: {
      staffId,
      status: "APPROVED",
      startDate: {
        lte: appointmentDate,
      },
      endDate: {
        gte: appointmentDate,
      },
    },
  });

  if (approvedLeave) {
    throw new HttpError(
      409,
      "Selected staff member is on approved leave"
    );
  }

  // Check overlapping active appointments.
  const overlappingAppointment = await tx.appointment.findFirst({
    where: {
  staffId,
  appointmentDate,
  ...(excludeAppointmentId
    ? {
        id: {
          not: excludeAppointmentId,
        },
      }
    : {}),
  status: {
    in: ["PENDING", "CONFIRMED"],
  },
      startTime: {
        lt: toDatabaseTime(endTime),
      },
      endTime: {
        gt: toDatabaseTime(startTime),
      },
    },
  });

  if (overlappingAppointment) {
    throw new HttpError(
      409,
      "Selected staff member already has an appointment during this time"
    );
  }
}
/**
 * Create an appointment and its history record
 * in one serializable database transaction.
 */
export async function createAppointment(
  input: CreateAppointmentInput,
  createdBy: number
) {
  validateAppointmentCustomerInput(input);

  const appointmentDate = toDatabaseDate(input.appointmentDate);

  try {
    const appointment = await prisma.$transaction(
      async (tx) => {
        // 1. Find an existing customer or create a new one.
        let customer;

        if (input.customerId) {
          customer = await tx.salonCustomer.findUnique({
            where: { id: input.customerId },
          });

          if (!customer) {
            throw new HttpError(404, "Customer not found");
          }
        } else {
          const customerInput = input.customer!;

          customer = await tx.salonCustomer.create({
            data: {
              name: customerInput.name,
              phone: customerInput.phone,
              email: customerInput.email || null,
              address: customerInput.address || null,
              notes: customerInput.notes || null,
            },
          });
        }

        // 2. Verify that the selected service is active.
        const service = await tx.salonService.findFirst({
          where: {
            id: input.serviceId,
            status: "ACTIVE",
          },
        });

        if (!service) {
          throw new HttpError(
            404,
            "Selected service was not found or is inactive"
          );
        }

        // 3. Use service defaults unless admin overrides them.
        const durationMinutes =
          input.durationMinutes ?? service.duration;

        const amount =
          input.amount ?? Number(service.price);

        const endTime = calculateEndTime(
          input.startTime,
          durationMinutes
        );

        // 4. Validate staff only when manually assigned.
        if (input.staffId) {
          await validateStaffAvailability(
            tx,
            input.staffId,
            appointmentDate,
            input.startTime,
            endTime
          );
        }

        // 5. Create the appointment.
        const created = await tx.appointment.create({
          data: {
            appointmentNumber: generateAppointmentNumber(
              input.appointmentDate
            ),
            customerId: customer.id,
            customerName: customer.name,
            customerPhone: customer.phone,
            staffId: input.staffId ?? null,
            serviceId: service.id,
            serviceName: service.name,
            durationMinutes,
            amount,
            appointmentDate,
            startTime: toDatabaseTime(input.startTime),
            endTime: toDatabaseTime(endTime),
            status: input.status ?? "PENDING",
            notes: input.notes || null,
            createdBy,
          },
        });

        // 6. Record the appointment creation history.
        await tx.appointmentHistory.create({
          data: {
            appointmentId: created.id,
            action: "CREATED",
            changedBy: createdBy,
            newValues: {
              appointmentNumber: created.appointmentNumber,
              customerName: customer.name,
              customerPhone: customer.phone,
              serviceName: service.name,
              staffId: input.staffId ?? null,
              appointmentDate: input.appointmentDate,
              startTime: input.startTime,
              endTime,
              durationMinutes,
              amount,
              status: created.status,
            },
          },
        });

        return created;
      },
      {
        isolationLevel: "Serializable",
      }
    );

    // 7. Return formatted appointment details.
    return {
      ...appointment,
      appointmentDate: appointment.appointmentDate
        .toISOString()
        .slice(0, 10),
      startTime: formatDatabaseTime(appointment.startTime),
      endTime: formatDatabaseTime(appointment.endTime),
    };
  } catch (error) {
    // PostgreSQL serialization conflict.
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "P2034"
    ) {
      throw new HttpError(
        409,
        "Appointment availability changed. Please try again."
      );
    }

    throw error;
  }
}
/**
 * Update an existing appointment and record its history.
 * Staff availability is rechecked when scheduling or assignment changes.
 */
export async function updateAppointment(
  id: string,
  input: UpdateAppointmentInput,
  updatedBy: number
) {
  try {
    const appointment = await prisma.$transaction(
      async (tx) => {
        // 1. Find the existing appointment.
        const existing = await tx.appointment.findUnique({
          where: { id },
        });

        if (!existing) {
          throw new HttpError(404, "Appointment not found");
        }

        // 2. Preserve existing values when fields are omitted.
        const appointmentDateString =
          input.appointmentDate ??
          existing.appointmentDate.toISOString().slice(0, 10);

        const startTime =
          input.startTime ??
          formatDatabaseTime(existing.startTime);

        const durationMinutes =
          input.durationMinutes ?? existing.durationMinutes;

        const amount =
          input.amount ?? Number(existing.amount);

        const status =
          input.status ?? existing.status;

        // Omitted means keep current staff.
        // Explicit null means remove staff assignment.
        const staffId =
          input.staffId === undefined
            ? existing.staffId
            : input.staffId;

        const appointmentDate =
          toDatabaseDate(appointmentDateString);

        const endTime = calculateEndTime(
          startTime,
          durationMinutes
        );

        // 3. Recheck availability when an active appointment
        // is assigned or its scheduling details change.
        const schedulingChanged =
          input.staffId !== undefined ||
          input.appointmentDate !== undefined ||
          input.startTime !== undefined ||
          input.durationMinutes !== undefined ||
          input.status === "PENDING" ||
          input.status === "CONFIRMED";

        if (
          staffId &&
          ["PENDING", "CONFIRMED"].includes(status) &&
          schedulingChanged
        ) {
          await validateStaffAvailability(
            tx,
            staffId,
            appointmentDate,
            startTime,
            endTime,
            id
          );
        }

        // 4. Capture old values for the history record.
        const oldValues = {
          staffId: existing.staffId,
          appointmentDate: existing.appointmentDate
            .toISOString()
            .slice(0, 10),
          startTime: formatDatabaseTime(existing.startTime),
          endTime: formatDatabaseTime(existing.endTime),
          durationMinutes: existing.durationMinutes,
          amount: Number(existing.amount),
          status: existing.status,
          notes: existing.notes,
        };

        // 5. Update the appointment.
        const updated = await tx.appointment.update({
          where: { id },
          data: {
            staffId,
            appointmentDate,
            startTime: toDatabaseTime(startTime),
            endTime: toDatabaseTime(endTime),
            durationMinutes,
            amount,
            status,
            notes:
              input.notes === undefined
                ? existing.notes
                : input.notes,
            updatedBy,
          },
        });

        // 6. Record the update in appointment history.
        await tx.appointmentHistory.create({
          data: {
            appointmentId: id,
            action: "UPDATED",
            changedBy: updatedBy,
            oldValues,
            newValues: {
              staffId: updated.staffId,
              appointmentDate: appointmentDateString,
              startTime,
              endTime,
              durationMinutes,
              amount,
              status: updated.status,
              notes: updated.notes,
            },
          },
        });

        return updated;
      },
      {
        isolationLevel: "Serializable",
      }
    );

    // 7. Return formatted appointment details.
    return {
      ...appointment,
      appointmentDate: appointment.appointmentDate
        .toISOString()
        .slice(0, 10),
      startTime: formatDatabaseTime(appointment.startTime),
      endTime: formatDatabaseTime(appointment.endTime),
    };
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "P2034"
    ) {
      throw new HttpError(
        409,
        "Appointment availability changed. Please try again."
      );
    }

    throw error;
  }
}
// Cancel an appointment safely and preserve its history.
export async function cancelAppointment(
  id: string,
  cancelledBy: number
) {
  return await prisma.$transaction(async (tx) => {
    // 1. Find the existing appointment.
    const existing = await tx.appointment.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new HttpError(404, "Appointment not found");
    }

    // 2. Prevent cancelling an already completed appointment.
    if (existing.status === "COMPLETED") {
      throw new HttpError(
        400,
        "Completed appointments cannot be cancelled"
      );
    }

    if (existing.status === "CANCELLED") {
      throw new HttpError(
        400,
        "Appointment is already cancelled"
      );
    }

    // 3. Update appointment status.
    const cancelled = await tx.appointment.update({
      where: { id },
      data: {
        status: "CANCELLED",
        updatedBy: cancelledBy,
      },
    });

    // 4. Preserve the cancellation history.
    await tx.appointmentHistory.create({
      data: {
        appointmentId: id,
        action: "CANCELLED",
        changedBy: cancelledBy,
        oldValues: {
          status: existing.status,
        },
        newValues: {
          status: "CANCELLED",
        },
        reason: "Cancelled by admin",
      },
    });

    return {
      success: true,
      appointment: cancelled,
    };
  });
}




