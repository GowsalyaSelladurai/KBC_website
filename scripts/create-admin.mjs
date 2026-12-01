import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import "dotenv/config";

const prisma = new PrismaClient();

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminEmail || !adminPassword) {
    throw new Error("ADMIN_EMAIL and ADMIN_PASSWORD must be configured in .env");
  }

  const matchingUsers = await prisma.user.findMany({
    where: {
      email: {
        equals: adminEmail,
        mode: "insensitive",
      },
    },
    select: {
      id: true,
      role: true,
    },
  });

  if (matchingUsers.length > 1) {
    throw new Error("Multiple users found for this email. Resolve duplicates first.");
  }

  const passwordHash = await bcrypt.hash(adminPassword, 10);

  const adminData = {
    name: "KBC Admin",
    email: adminEmail,
    passwordHash,
    role: "ADMIN",
    status: "ACTIVE",
    emailVerifiedAt: new Date(),
    activatedAt: new Date(),
  };

  if (matchingUsers.length === 1) {
    const existing = matchingUsers[0];

    if (existing.role !== "ADMIN") {
      throw new Error(
        "This email belongs to a non-admin account. Refusing to change its role."
      );
    }

    await prisma.user.update({
      where: { id: existing.id },
      data: adminData,
    });

    console.log("Existing admin account updated.");
  } else {
    await prisma.user.create({
      data: adminData,
    });

    console.log("Admin account created.");
  }
}

main()
  .catch((error) => {
    console.error("Admin setup failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });