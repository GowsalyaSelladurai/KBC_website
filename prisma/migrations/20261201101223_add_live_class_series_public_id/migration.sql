
-- Step 1: Add nullable publicId column
ALTER TABLE "LiveClassSeries"
ADD COLUMN "publicId" TEXT;

-- Step 2: Generate unique IDs for existing records
UPDATE "LiveClassSeries"
SET "publicId" = 'series_' || md5(
  random()::text || clock_timestamp()::text || "id"::text
)
WHERE "publicId" IS NULL;

-- Step 3: Make the column required
ALTER TABLE "LiveClassSeries"
ALTER COLUMN "publicId" SET NOT NULL;

-- Step 4: Add unique index
CREATE UNIQUE INDEX "LiveClassSeries_publicId_key"
ON "LiveClassSeries"("publicId");
