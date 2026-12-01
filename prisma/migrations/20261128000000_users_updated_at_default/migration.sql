-- AlterTable
-- Reconciles the two project schemas: both declare `users.updatedAt @default(now()) @updatedAt`,
-- but the original init migration created the column without a database default.
-- Additive and idempotent: no data is touched, and it is a no-op where the default already exists.
ALTER TABLE "users" ALTER COLUMN "updated_at" SET DEFAULT CURRENT_TIMESTAMP;
