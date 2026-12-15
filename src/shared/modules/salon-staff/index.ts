
import { z } from "zod";
import { prisma } from "@/shared/services/prisma";

// Validate staff data received from the existing Admin Staff page.
const staffMemberSchema = z.object({
  id: z.string().trim().min(1),
  name: z.string().trim().min(2).max(100),
  email: z.string().trim(),
  phone: z.string().trim().min(7).max(20),
  role: z.string().trim().min(2).max(100),
  department: z.string().trim(),
  type: z.enum(["Staff", "Instructor"]),
  status: z.enum(["Active", "Inactive"]),
});

export const syncSalonStaffSchema = z.object({
  members: z.array(staffMemberSchema).max(500),
});

export type SyncSalonStaffInput = z.infer<
  typeof syncSalonStaffSchema
>;

// Manually synchronize eligible staff into PostgreSQL.
export async function syncSalonStaff(input: SyncSalonStaffInput) {
  let synced = 0;
  let excluded = 0;

  await prisma.$transaction(async (tx) => {
    for (const member of input.members) {
      const eligible =
        member.type === "Staff" &&
        member.status === "Active" &&
        member.role.trim().toLowerCase() !== "receptionist";

      // Do not create instructors, receptionists or inactive staff.
      // If previously synchronized, deactivate their database record.
      if (!eligible) {
        await tx.salonStaff.updateMany({
          where: {
            sourceStaffId: member.id,
          },
          data: {
            status: "INACTIVE",
          },
        });

        excluded++;
        continue;
      }

      // Update an existing staff record or create a new one.
      await tx.salonStaff.upsert({
        where: {
          sourceStaffId: member.id,
        },
        create: {
          sourceStaffId: member.id,
          name: member.name,
          email: member.email || null,
          phone: member.phone,
          designation: member.role,
          staffType: "STAFF",
          department: member.department || null,
          status: "ACTIVE",
        },
        update: {
          name: member.name,
          email: member.email || null,
          phone: member.phone,
          designation: member.role,
          staffType: "STAFF",
          department: member.department || null,
          status: "ACTIVE",
        },
      });

      synced++;
    }
  });

  return {
    received: input.members.length,
    synced,
    excluded,
  };
}

// Retrieve active salon staff eligible for appointment assignment.
export async function listSalonStaff(search?: string) {
  const term = search?.trim();

  return prisma.salonStaff.findMany({
    where: {
      status: "ACTIVE",
      staffType: {
        equals: "STAFF",
        mode: "insensitive",
      },
      designation: {
        notIn: ["Receptionist", "Instructor"],
        mode: "insensitive",
      },
      ...(term
        ? {
            OR: [
              { name: { contains: term, mode: "insensitive" } },
              { phone: { contains: term } },
              { designation: { contains: term, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    select: {
      id: true,
      name: true,
      phone: true,
      email: true,
      designation: true,
      staffType: true,
      department: true,
      status: true,
    },
    orderBy: {
      name: "asc",
    },
  });
}
