-- CreateEnum
CREATE TYPE "ServiceApprovalStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED');

-- AlterTable: add Phase 4.1 discovery, availability, service area, image, and approval fields
ALTER TABLE "VendorService"
  ADD COLUMN "imageUrl" TEXT,
  ADD COLUMN "serviceAreas" TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "availabilityDays" TEXT[] DEFAULT ARRAY['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']::TEXT[],
  ADD COLUMN "slotStartHour" INTEGER NOT NULL DEFAULT 6,
  ADD COLUMN "slotEndHour" INTEGER NOT NULL DEFAULT 22,
  ADD COLUMN "approvalStatus" "ServiceApprovalStatus" NOT NULL DEFAULT 'APPROVED',
  ADD COLUMN "rejectionReason" TEXT,
  ADD COLUMN "submittedAt" TIMESTAMP(3),
  ADD COLUMN "reviewedAt" TIMESTAMP(3),
  ADD COLUMN "reviewedById" TEXT;

-- Set default going forward for new rows to PENDING_APPROVAL while preserving existing seeded rows as APPROVED
ALTER TABLE "VendorService"
  ALTER COLUMN "approvalStatus" SET DEFAULT 'PENDING_APPROVAL';

-- CreateIndex
CREATE INDEX "VendorService_approvalStatus_isActive_idx" ON "VendorService"("approvalStatus", "isActive");

-- CreateTable
CREATE TABLE "SavedService" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "vendorServiceId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SavedService_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SavedService_userId_vendorServiceId_key" ON "SavedService"("userId", "vendorServiceId");

-- CreateIndex
CREATE INDEX "SavedService_userId_idx" ON "SavedService"("userId");

-- CreateIndex
CREATE INDEX "SavedService_vendorServiceId_idx" ON "SavedService"("vendorServiceId");

-- AddForeignKey
ALTER TABLE "SavedService" ADD CONSTRAINT "SavedService_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavedService" ADD CONSTRAINT "SavedService_vendorServiceId_fkey" FOREIGN KEY ("vendorServiceId") REFERENCES "VendorService"("id") ON DELETE CASCADE ON UPDATE CASCADE;

