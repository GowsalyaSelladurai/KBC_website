import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import fs from "node:fs";
import { bootstrapAdmin } from "../scripts/create-admin.mjs";

const require = createRequire(import.meta.url);
const jiti = require("jiti")(import.meta.url, {
  alias: { "@": path.resolve(process.cwd(), "src") },
});

const { pool } = jiti("@/shared/services/db");
const { getAcademyEnrollmentConfig } = jiti(
  "@/shared/modules/enrollment/settings",
);
const { normalizeInternationalWhatsappNumber } = jiti(
  "@/shared/modules/enrollment/whatsapp",
);

function createInMemoryPrisma(initial = {}) {
  const state = {
    users: structuredClone(initial.users ?? []),
    academySettings: structuredClone(initial.academySettings ?? []),
    nextUserId: (initial.users?.length ?? 0) + 1,
    nextSettingId: (initial.academySettings?.length ?? 0) + 1,
  };

  const tx = {
    user: {
      async findMany({ where }) {
        const target = where.email.equals.toLowerCase();
        return state.users.filter((u) => u.email.toLowerCase() === target);
      },
      async create({ data }) {
        const row = { id: state.nextUserId++, ...data };
        state.users.push(row);
        return { id: row.id };
      },
      async update({ where, data }) {
        const idx = state.users.findIndex((u) => u.id === where.id);
        state.users[idx] = { ...state.users[idx], ...data };
        return state.users[idx];
      },
    },
    academySetting: {
      async findUnique({ where }) {
        return state.academySettings.find((s) => s.key === where.key) ?? null;
      },
      async create({ data }) {
        const row = { id: state.nextSettingId++, ...data };
        state.academySettings.push(row);
        return row;
      },
      async update({ where, data }) {
        const idx = state.academySettings.findIndex((s) => s.key === where.key);
        state.academySettings[idx] = { ...state.academySettings[idx], ...data };
        return state.academySettings[idx];
      },
    },
  };

  return {
    state,
    prisma: {
      async $transaction(fn) {
        return fn(tx);
      },
    },
  };
}

test("1 & 2. Fresh bootstrap sets ADMIN_NAME, users.phone, and academy_settings.whatsapp_number", async () => {
  const { prisma, state } = createInMemoryPrisma();
  const res = await bootstrapAdmin(
    prisma,
    {
      ADMIN_NAME: "Kavya Admin",
      ADMIN_EMAIL: "Admin@KBC.test",
      ADMIN_PASSWORD: "StrongPassword123",
      ADMIN_WHATSAPP_NUMBER: "+91 98765-43210",
    },
    normalizeInternationalWhatsappNumber,
  );

  assert.equal(res.userAction, "created");
  assert.equal(res.settingAction, "created");
  assert.equal(state.users.length, 1);
  assert.equal(state.users[0].name, "Kavya Admin");
  assert.equal(state.users[0].email, "admin@kbc.test");
  assert.equal(state.users[0].phone, "919876543210");
  assert.equal(state.academySettings.length, 1);
  assert.equal(state.academySettings[0].key, "default");
  assert.equal(state.academySettings[0].whatsappNumber, "919876543210");
});

test("3 & 4. Enrollment config resolves ADMIN_WHATSAPP_NUMBER fallback and DB overrides env", async () => {
  const prevAcademy = process.env.ACADEMY_WHATSAPP_NUMBER;
  const prevPublic = process.env.NEXT_PUBLIC_ACADEMY_WHATSAPP_NUMBER;
  const prevAdmin = process.env.ADMIN_WHATSAPP_NUMBER;
  const origQuery = pool.query.bind(pool);

  try {
    // (a) When DB row has a value, DB overrides all .env fallbacks
    pool.query = async () => ({ rows: [{ whatsapp_number: "919555544444" }] });
    process.env.ACADEMY_WHATSAPP_NUMBER = "+91 91111 22222";
    process.env.ADMIN_WHATSAPP_NUMBER = "+91 99887 76655";
    const cfgDb = await getAcademyEnrollmentConfig();
    assert.equal(cfgDb.whatsappNumber, "919555544444");

    // (b) When DB has no row, fallback priority is ACADEMY > NEXT_PUBLIC > ADMIN
    pool.query = async () => ({ rows: [] });
    delete process.env.ACADEMY_WHATSAPP_NUMBER;
    delete process.env.NEXT_PUBLIC_ACADEMY_WHATSAPP_NUMBER;
    process.env.ADMIN_WHATSAPP_NUMBER = "+91 99887 76655";
    const cfgAdminFallback = await getAcademyEnrollmentConfig();
    assert.equal(cfgAdminFallback.whatsappNumber, "919988776655");

    process.env.NEXT_PUBLIC_ACADEMY_WHATSAPP_NUMBER = "+91 93333 44444";
    const cfgPublicFallback = await getAcademyEnrollmentConfig();
    assert.equal(cfgPublicFallback.whatsappNumber, "919333344444");

    process.env.ACADEMY_WHATSAPP_NUMBER = "+91 91111 22222";
    const cfgAcademyFallback = await getAcademyEnrollmentConfig();
    assert.equal(cfgAcademyFallback.whatsappNumber, "919111122222");
  } finally {
    pool.query = origQuery;
    if (prevAcademy === undefined) delete process.env.ACADEMY_WHATSAPP_NUMBER;
    else process.env.ACADEMY_WHATSAPP_NUMBER = prevAcademy;
    if (prevPublic === undefined)
      delete process.env.NEXT_PUBLIC_ACADEMY_WHATSAPP_NUMBER;
    else process.env.NEXT_PUBLIC_ACADEMY_WHATSAPP_NUMBER = prevPublic;
    if (prevAdmin === undefined) delete process.env.ADMIN_WHATSAPP_NUMBER;
    else process.env.ADMIN_WHATSAPP_NUMBER = prevAdmin;
  }
});

test("5. Re-running bootstrap preserves manually changed users.phone and academy_settings.whatsapp_number", async () => {
  const { prisma, state } = createInMemoryPrisma({
    users: [
      {
        id: 1,
        name: "Old Name",
        email: "admin@kbc.test",
        phone: "919000011111",
        role: "ADMIN",
        status: "ACTIVE",
      },
    ],
    academySettings: [
      {
        id: 1,
        key: "default",
        whatsappNumber: "919222233333",
      },
    ],
  });

  const res = await bootstrapAdmin(
    prisma,
    {
      ADMIN_NAME: "Kavya Updated",
      ADMIN_EMAIL: "admin@kbc.test",
      ADMIN_PASSWORD: "StrongPassword123",
      ADMIN_WHATSAPP_NUMBER: "+91 9876543210",
    },
    normalizeInternationalWhatsappNumber,
  );

  assert.equal(res.userAction, "updated");
  assert.equal(res.settingAction, "preserved");
  assert.equal(state.users[0].phone, "919000011111");
  assert.equal(state.academySettings[0].whatsappNumber, "919222233333");
});

test("6. Missing ADMIN_WHATSAPP_NUMBER does not erase existing values", async () => {
  const { prisma, state } = createInMemoryPrisma({
    users: [
      {
        id: 1,
        name: "Admin",
        email: "admin@kbc.test",
        phone: "919000011111",
        role: "ADMIN",
        status: "ACTIVE",
      },
    ],
    academySettings: [
      {
        id: 1,
        key: "default",
        whatsappNumber: "919222233333",
      },
    ],
  });

  const res = await bootstrapAdmin(
    prisma,
    {
      ADMIN_NAME: "Admin",
      ADMIN_EMAIL: "admin@kbc.test",
      ADMIN_PASSWORD: "StrongPassword123",
      ADMIN_WHATSAPP_NUMBER: "",
    },
    normalizeInternationalWhatsappNumber,
  );

  assert.equal(res.hasWhatsapp, false);
  assert.equal(res.settingAction, "skipped_not_configured");
  assert.equal(state.users[0].phone, "919000011111");
  assert.equal(state.academySettings[0].whatsappNumber, "919222233333");
});

test("7. Invalid ADMIN_WHATSAPP_NUMBER is rejected safely without partial writes", async () => {
  const { prisma, state } = createInMemoryPrisma();

  await assert.rejects(
    () =>
      bootstrapAdmin(
        prisma,
        {
          ADMIN_NAME: "Admin",
          ADMIN_EMAIL: "admin@kbc.test",
          ADMIN_PASSWORD: "StrongPassword123",
          ADMIN_WHATSAPP_NUMBER: "12345",
        },
        normalizeInternationalWhatsappNumber,
      ),
    /10–15 digits/i,
  );

  assert.equal(state.users.length, 0);
  assert.equal(state.academySettings.length, 0);
});

test("8. Existing admin authorization checks remain intact on enrollment-settings route", () => {
  const routeSrc = fs.readFileSync(
    path.resolve(
      process.cwd(),
      "src/portals/admin/api/enrollment-settings/route.ts",
    ),
    "utf8",
  );
  assert.match(routeSrc, /await requireUser\(true\)/);
});
