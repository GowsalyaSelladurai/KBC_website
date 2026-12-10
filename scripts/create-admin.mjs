import "dotenv/config";
import bcrypt from "bcryptjs";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const jiti = require("jiti")(import.meta.url, {
  alias: { "@": path.resolve(process.cwd(), "src") },
});

/**
 * Bootstraps the initial admin user and seeds `academy_settings` (`key = 'default'`)
 * with `ADMIN_WHATSAPP_NUMBER` when missing/empty, without overwriting manually
 * updated contact numbers on re-runs.
 */
export async function bootstrapAdmin(
  prisma,
  env = process.env,
  normalizeWhatsapp = null,
) {
  const adminEmail = env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = env.ADMIN_PASSWORD;
  const adminName = env.ADMIN_NAME?.trim() || "KBC Admin";
  const rawWhatsapp = env.ADMIN_WHATSAPP_NUMBER?.trim() || "";

  if (!adminEmail || !adminPassword) {
    throw new Error("ADMIN_EMAIL and ADMIN_PASSWORD must be configured in .env");
  }

  let normalizedWhatsapp = null;
  if (rawWhatsapp) {
    const normalizer =
      normalizeWhatsapp ??
      jiti("@/shared/modules/enrollment/whatsapp")
        .normalizeInternationalWhatsappNumber;
    normalizedWhatsapp = normalizer(rawWhatsapp);
  }

  const passwordHash = await bcrypt.hash(adminPassword, 10);
  const now = new Date();

  const outcome = await prisma.$transaction(async (tx) => {
    const matchingUsers = await tx.user.findMany({
      where: {
        email: {
          equals: adminEmail,
          mode: "insensitive",
        },
      },
      select: {
        id: true,
        role: true,
        phone: true,
      },
    });

    if (matchingUsers.length > 1) {
      throw new Error(
        "Multiple users found for this email. Resolve duplicates first.",
      );
    }

    let adminUserId;
    let userAction;

    if (matchingUsers.length === 1) {
      const existing = matchingUsers[0];
      if (existing.role !== "ADMIN") {
        throw new Error(
          "This email belongs to a non-admin account. Refusing to change its role.",
        );
      }

      const existingPhone = existing.phone?.trim() || "";
      const updateData = {
        name: adminName,
        email: adminEmail,
        passwordHash,
        role: "ADMIN",
        status: "ACTIVE",
        emailVerifiedAt: now,
        activatedAt: now,
      };
      if (!existingPhone && normalizedWhatsapp) {
        updateData.phone = normalizedWhatsapp;
      }

      await tx.user.update({
        where: { id: existing.id },
        data: updateData,
      });
      adminUserId = existing.id;
      userAction = "updated";
    } else {
      const created = await tx.user.create({
        data: {
          name: adminName,
          email: adminEmail,
          phone: normalizedWhatsapp,
          passwordHash,
          role: "ADMIN",
          status: "ACTIVE",
          emailVerifiedAt: now,
          activatedAt: now,
        },
        select: { id: true },
      });
      adminUserId = created.id;
      userAction = "created";
    }

    let settingAction = "skipped_not_configured";
    if (normalizedWhatsapp) {
      const existingSetting = await tx.academySetting.findUnique({
        where: { key: "default" },
        select: { id: true, whatsappNumber: true },
      });

      if (!existingSetting) {
        await tx.academySetting.create({
          data: {
            key: "default",
            whatsappNumber: normalizedWhatsapp,
            updatedById: adminUserId,
          },
        });
        settingAction = "created";
      } else if (!existingSetting.whatsappNumber?.trim()) {
        await tx.academySetting.update({
          where: { key: "default" },
          data: {
            whatsappNumber: normalizedWhatsapp,
            updatedById: adminUserId,
          },
        });
        settingAction = "populated";
      } else {
        settingAction = "preserved";
      }
    }

    return { userAction, settingAction, hasWhatsapp: Boolean(normalizedWhatsapp) };
  });

  return outcome;
}

async function main() {
  const { PrismaPg } = require("@prisma/adapter-pg");
  const { PrismaClient } = jiti("@/generated/prisma/client");

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL must be configured in .env");
  }

  const adapter = new PrismaPg({ connectionString });
  const prisma = new PrismaClient({ adapter });

  try {
    const outcome = await bootstrapAdmin(prisma, process.env);
    console.log(
      outcome.userAction === "created"
        ? "Admin account created."
        : "Existing admin account updated.",
    );
    if (!outcome.hasWhatsapp) {
      console.log(
        "No ADMIN_WHATSAPP_NUMBER configured in .env; existing contact numbers preserved.",
      );
    } else if (outcome.settingAction === "preserved") {
      console.log(
        "Existing academy_settings WhatsApp number preserved.",
      );
    } else {
      console.log(
        "Academy enrollment WhatsApp number initialized from ADMIN_WHATSAPP_NUMBER.",
      );
    }
  } finally {
    await prisma.$disconnect();
  }
}

const isDirectRun =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectRun) {
  main().catch((error) => {
    console.error("Admin setup failed:", error.message);
    process.exitCode = 1;
  });
}
