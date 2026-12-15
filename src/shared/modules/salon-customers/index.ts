
import { z } from "zod";
import { prisma } from "@/shared/services/prisma";
import { HttpError } from "@/shared/services/api";

// Validation for creating a salon customer.
export const createSalonCustomerSchema = z.object({
  name: z.string().trim().min(2, "Customer name must contain at least 2 characters").max(100),

  phone: z.string().trim().min(7, "Enter a valid phone number").max(20),

  email: z.union([
    z.string().trim().email("Enter a valid email address"),
    z.literal(""),
  ]).optional(),

  address: z.string().trim().max(500).optional(),

  notes: z.string().trim().max(1000).optional(),
});

export type CreateSalonCustomerInput = z.infer<
  typeof createSalonCustomerSchema
>;

// Validation for updating a salon customer.
export const updateSalonCustomerSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),

  phone: z.string().trim().min(7).max(20).optional(),

  email: z.union([
    z.string().trim().email(),
    z.literal(""),
  ]).nullable().optional(),

  address: z.string().trim().max(500).nullable().optional(),

  notes: z.string().trim().max(1000).nullable().optional(),
});

export type UpdateSalonCustomerInput = z.infer<
  typeof updateSalonCustomerSchema
>;

// List and search salon customers.
export async function listSalonCustomers(search?: string) {
  const term = search?.trim();

  return prisma.salonCustomer.findMany({
    where: term
      ? {
          OR: [
            { name: { contains: term, mode: "insensitive" } },
            { phone: { contains: term } },
            { email: { contains: term, mode: "insensitive" } },
          ],
        }
      : undefined,
    orderBy: {
      createdAt: "desc",
    },
    take: 100,
  });
}

// Create a new salon customer.
export async function createSalonCustomer(
  input: CreateSalonCustomerInput
) {
  return prisma.salonCustomer.create({
    data: {
      name: input.name,
      phone: input.phone,
      email: input.email || null,
      address: input.address || null,
      notes: input.notes || null,
    },
  });
}

// Update an existing salon customer.
export async function updateSalonCustomer(
  id: string,
  input: UpdateSalonCustomerInput
) {
  const existing = await prisma.salonCustomer.findUnique({
    where: { id },
  });

  if (!existing) {
    throw new HttpError(404, "Customer not found");
  }

  return prisma.salonCustomer.update({
    where: { id },
    data: {
      ...(input.name !== undefined && { name: input.name }),
      ...(input.phone !== undefined && { phone: input.phone }),
      ...(input.email !== undefined && {
        email: input.email || null,
      }),
      ...(input.address !== undefined && {
        address: input.address || null,
      }),
      ...(input.notes !== undefined && {
        notes: input.notes || null,
      }),
    },
  });
}

// Delete a customer only when no appointments are linked.
export async function deleteSalonCustomer(id: string) {
  const existing = await prisma.salonCustomer.findUnique({
    where: { id },
  });

  if (!existing) {
    throw new HttpError(404, "Customer not found");
  }

  const appointmentCount = await prisma.appointment.count({
    where: { customerId: id },
  });

  if (appointmentCount > 0) {
    throw new HttpError(
      409,
      "This customer has appointment history and cannot be deleted."
    );
  }

  return prisma.salonCustomer.delete({
    where: { id },
  });
}
