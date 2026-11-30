-- CreateEnum
CREATE TYPE "CarUnitOwnership" AS ENUM ('OWNED', 'PARTNER');

-- AlterTable
ALTER TABLE "CarUnit"
  ALTER COLUMN "plateNumber" DROP NOT NULL,
  ADD COLUMN "ownership" "CarUnitOwnership" NOT NULL DEFAULT 'OWNED',
  ADD COLUMN "partnerName" TEXT;

-- AlterTable
ALTER TABLE "Booking"
  ADD COLUMN "isExternalUnit" BOOLEAN NOT NULL DEFAULT false;

