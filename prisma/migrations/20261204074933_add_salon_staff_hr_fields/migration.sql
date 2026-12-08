-- AlterTable
ALTER TABLE "salon_staff" ADD COLUMN     "attendance" TEXT NOT NULL DEFAULT 'Absent',
ADD COLUMN     "avatar" TEXT,
ADD COLUMN     "date_of_birth" DATE,
ADD COLUMN     "experience" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "joining_date" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "salary" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "skills" TEXT[] DEFAULT ARRAY[]::TEXT[];
