require("dotenv").config();
const { Client } = require("pg");

(async () => {
  const client = new Client({
    connectionString: process.env.DATABASE_URL
  });

  try {
    await client.connect();
    await client.query("BEGIN");

    await client.query(`
      CREATE TABLE "certificates" (
        "id" SERIAL NOT NULL,
        "user_id" INTEGER NOT NULL,
        "course_id" INTEGER NOT NULL,
        "certificate_number" TEXT NOT NULL,
        "verification_token" TEXT NOT NULL,
        "student_name" TEXT NOT NULL,
        "course_title" TEXT NOT NULL,
        "issued_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "status" TEXT NOT NULL DEFAULT 'ACTIVE',
        "revoked_at" TIMESTAMPTZ,
        "revoke_reason" TEXT,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "certificates_pkey" PRIMARY KEY ("id")
      )
    `);

    await client.query(`
      CREATE UNIQUE INDEX "certificates_certificate_number_key"
      ON "certificates"("certificate_number")
    `);

    await client.query(`
      CREATE UNIQUE INDEX "certificates_verification_token_key"
      ON "certificates"("verification_token")
    `);

    await client.query(`
      CREATE INDEX "certificates_user_id_idx"
      ON "certificates"("user_id")
    `);

    await client.query(`
      CREATE INDEX "certificates_course_id_idx"
      ON "certificates"("course_id")
    `);

    await client.query(`
      CREATE UNIQUE INDEX "certificates_user_id_course_id_key"
      ON "certificates"("user_id", "course_id")
    `);

    await client.query(`
      ALTER TABLE "certificates"
      ADD CONSTRAINT "certificates_user_id_fkey"
      FOREIGN KEY ("user_id") REFERENCES "users"("id")
      ON DELETE RESTRICT ON UPDATE CASCADE
    `);

    await client.query(`
      ALTER TABLE "certificates"
      ADD CONSTRAINT "certificates_course_id_fkey"
      FOREIGN KEY ("course_id") REFERENCES "courses"("id")
      ON DELETE RESTRICT ON UPDATE CASCADE
    `);

    await client.query(`
      ALTER TABLE "LiveClassSeries"
      ADD COLUMN "publicId" TEXT
    `);

    await client.query(`
      UPDATE "LiveClassSeries"
      SET "publicId" = 'series_' || md5(
        random()::text || clock_timestamp()::text || "id"::text
      )
      WHERE "publicId" IS NULL
    `);

    await client.query(`
      ALTER TABLE "LiveClassSeries"
      ALTER COLUMN "publicId" SET NOT NULL
    `);

    await client.query(`
      CREATE UNIQUE INDEX "LiveClassSeries_publicId_key"
      ON "LiveClassSeries"("publicId")
    `);

    await client.query("COMMIT");

    console.log("Database repair completed successfully.");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Repair failed. Transaction rolled back.");
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
})();
