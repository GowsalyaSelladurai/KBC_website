
import { z } from "zod";
import { prisma } from "@/shared/services/prisma";

// Accept service details from the Admin Salon Services page.
const serviceFields = {
  name: z.string().trim().min(2).max(100),
  category: z.string().trim().min(2).max(100),
  description: z.string().trim().max(1000).optional(),
  price: z.number().finite().min(0),
  duration: z.number().int().positive(),
  image: z.string().optional(),
  status: z.enum(["Active", "Inactive"]),
};

// Validate a new service.
export const createSalonServiceSchema = z.object({
  ...serviceFields,
  id: z.string().uuid().optional(),
});

// Validate an existing service update.
export const updateSalonServiceSchema = z.object(serviceFields);

// Validate the initial import from browser localStorage.
export const syncSalonServicesSchema = z.object({
  services: z.array(
    z.object({
      ...serviceFields,
      id: z.string().uuid(),
      createdAt: z.string().optional(),
    })
  ).max(500),
});

export type CreateSalonServiceInput =
  z.infer<typeof createSalonServiceSchema>;

export type UpdateSalonServiceInput =
  z.infer<typeof updateSalonServiceSchema>;

// Convert the UI status into the database status.
function databaseStatus(status: "Active" | "Inactive") {
  return status === "Active" ? "ACTIVE" : "INACTIVE";
}

// List services, with optional search and status filtering.
export async function listSalonServices(search?: string) {
  const term = search?.trim();

  return prisma.salonService.findMany({
    where: {
      ...(term
        ? {
            OR: [
              { name: { contains: term, mode: "insensitive" } },
              { category: { contains: term, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
  });
}

// Create a service.
export async function createSalonService(
  input: CreateSalonServiceInput
) {
  return prisma.salonService.create({
    data: {
      ...(input.id ? { id: input.id } : {}),
      name: input.name,
      category: input.category,
      description: input.description || null,
      price: input.price,
      duration: input.duration,
      image: input.image || null,
      status: databaseStatus(input.status),
    },
  });
}

// Update a service.
export async function updateSalonService(
  id: string,
  input: UpdateSalonServiceInput
) {
  return prisma.salonService.update({
    where: { id },
    data: {
      name: input.name,
      category: input.category,
      description: input.description || null,
      price: input.price,
      duration: input.duration,
      image: input.image || null,
      status: databaseStatus(input.status),
    },
  });
}

// Import existing services while preserving their UUIDs.
export async function syncSalonServices(
  services: z.infer<typeof syncSalonServicesSchema>["services"]
) {
  let synced = 0;

  await prisma.$transaction(async (tx) => {
    for (const service of services) {
      await tx.salonService.upsert({
        where: { id: service.id },
        create: {
          id: service.id,
          name: service.name,
          category: service.category,
          description: service.description || null,
          price: service.price,
          duration: service.duration,
          image: service.image || null,
          status: databaseStatus(service.status),
        },
        update: {
          name: service.name,
          category: service.category,
          description: service.description || null,
          price: service.price,
          duration: service.duration,
          image: service.image || null,
          status: databaseStatus(service.status),
        },
      });

      synced++;
    }
  });

  return { received: services.length, synced };
}

// Delete only if no appointment uses this service.
export async function deleteSalonService(id: string) {
  const appointmentCount = await prisma.appointment.count({
    where: { serviceId: id },
  });

  if (appointmentCount > 0) {
    throw new Error(
      "This service is already used by an appointment. Deactivate it instead."
    );
  }

  return prisma.salonService.delete({
    where: { id },
  });
}
