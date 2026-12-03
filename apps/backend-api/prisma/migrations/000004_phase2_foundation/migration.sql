-- CreateEnum
CREATE TYPE "DocumentType" AS ENUM ('IDENTITY_KYC', 'BUSINESS_LICENSE', 'GST_CERTIFICATE', 'MEDICAL_LICENSE', 'DRIVER_LICENSE', 'VEHICLE_RC', 'RESUME', 'OTHER');

-- CreateEnum
CREATE TYPE "DocumentVerificationStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED');

-- CreateEnum
CREATE TYPE "RideBookingStatus" AS ENUM ('REQUESTED', 'DRIVER_ASSIGNED', 'ARRIVED', 'IN_TRANSIT', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "JobApplicationStatus" AS ENUM ('SUBMITTED', 'SHORTLISTED', 'INTERVIEW_SCHEDULED', 'OFFERED', 'REJECTED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "ConsultationMode" AS ENUM ('VIDEO', 'IN_CLINIC', 'AUDIO_CHAT');

-- CreateEnum
CREATE TYPE "OttSubscriptionStatus" AS ENUM ('PREVIEW', 'ACTIVE', 'EXPIRED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "FinancialDomainType" AS ENUM ('BANKING', 'INSURANCE', 'INVESTMENT', 'LOAN_INQUIRY');

-- AlterEnum
ALTER TYPE "OtpPurpose" ADD VALUE 'VERIFY_EMAIL';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "UserRole" ADD VALUE 'SERVICE_PROVIDER';
ALTER TYPE "UserRole" ADD VALUE 'DELIVERY_PARTNER';
ALTER TYPE "UserRole" ADD VALUE 'RECRUITER';
ALTER TYPE "UserRole" ADD VALUE 'DOCTOR';
ALTER TYPE "UserRole" ADD VALUE 'FINANCIAL_SERVICE_PROVIDER';

-- AlterTable
ALTER TABLE "AuditLog" ADD COLUMN     "ipAddress" TEXT,
ADD COLUMN     "userAgent" TEXT;

-- CreateTable
CREATE TABLE "UserRoleAssignment" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "assignedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserRoleAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceProviderProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "providerRole" "UserRole" NOT NULL,
    "categoryId" TEXT,
    "displayName" TEXT NOT NULL,
    "headline" TEXT,
    "licenseNumber" TEXT,
    "regulatoryBody" "RegulatoryBody" NOT NULL DEFAULT 'NONE',
    "verificationStatus" "VendorStatus" NOT NULL DEFAULT 'PENDING',
    "isVerified" BOOLEAN NOT NULL DEFAULT false,
    "isDemoData" BOOLEAN NOT NULL DEFAULT false,
    "serviceRadiusKm" DOUBLE PRECISION NOT NULL DEFAULT 15,
    "city" TEXT NOT NULL DEFAULT 'Bengaluru',
    "state" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ServiceProviderProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BusinessProfile" (
    "id" TEXT NOT NULL,
    "ownerUserId" TEXT NOT NULL,
    "vendorId" TEXT,
    "legalName" TEXT NOT NULL,
    "tradeName" TEXT,
    "registrationType" TEXT NOT NULL DEFAULT 'SOLE_PROPRIETORSHIP',
    "gstin" TEXT,
    "panMasked" TEXT,
    "cinOrLlpin" TEXT,
    "supportEmail" TEXT,
    "supportPhone" TEXT,
    "registeredAddress" TEXT,
    "city" TEXT,
    "state" TEXT,
    "verificationStatus" "DocumentVerificationStatus" NOT NULL DEFAULT 'PENDING',
    "verifiedAt" TIMESTAMP(3),
    "isDemoData" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BusinessProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LocationZone" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "country" TEXT NOT NULL DEFAULT 'India',
    "pincodes" TEXT[],
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "serviceRadiusKm" DOUBLE PRECISION NOT NULL DEFAULT 25,
    "isServiceable" BOOLEAN NOT NULL DEFAULT true,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LocationZone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentRecord" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "vendorId" TEXT,
    "documentType" "DocumentType" NOT NULL DEFAULT 'OTHER',
    "originalFilename" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "verificationStatus" "DocumentVerificationStatus" NOT NULL DEFAULT 'PENDING',
    "verifiedById" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DocumentRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RideBooking" (
    "id" TEXT NOT NULL,
    "sequenceNo" SERIAL NOT NULL,
    "bookingCode" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "driverId" TEXT,
    "categoryId" TEXT NOT NULL,
    "vehicleType" TEXT NOT NULL DEFAULT 'SEDAN',
    "pickupAddress" TEXT NOT NULL,
    "pickupLat" DOUBLE PRECISION,
    "pickupLng" DOUBLE PRECISION,
    "dropAddress" TEXT NOT NULL,
    "dropLat" DOUBLE PRECISION,
    "dropLng" DOUBLE PRECISION,
    "estimatedFare" DOUBLE PRECISION NOT NULL,
    "finalFare" DOUBLE PRECISION,
    "distanceKm" DOUBLE PRECISION,
    "status" "RideBookingStatus" NOT NULL DEFAULT 'REQUESTED',
    "scheduledFor" TIMESTAMP(3),
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RideBooking_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FoodOrder" (
    "id" TEXT NOT NULL,
    "sequenceNo" SERIAL NOT NULL,
    "orderCode" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "vendorId" TEXT NOT NULL,
    "deliveryPartnerId" TEXT,
    "categoryId" TEXT NOT NULL,
    "restaurantName" TEXT NOT NULL,
    "deliveryAddressSnapshot" JSONB NOT NULL,
    "itemsSnapshot" JSONB NOT NULL,
    "subtotal" DOUBLE PRECISION NOT NULL,
    "packagingFee" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "deliveryFee" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "discountAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalAmount" DOUBLE PRECISION NOT NULL,
    "status" "OrderStatus" NOT NULL DEFAULT 'PENDING',
    "prepTimeMinutes" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FoodOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EcommerceOrder" (
    "id" TEXT NOT NULL,
    "sequenceNo" SERIAL NOT NULL,
    "orderCode" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "vendorId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "shippingAddressSnapshot" JSONB NOT NULL,
    "itemsSnapshot" JSONB NOT NULL,
    "subtotal" DOUBLE PRECISION NOT NULL,
    "shippingFee" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "taxAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "discountAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalAmount" DOUBLE PRECISION NOT NULL,
    "status" "OrderStatus" NOT NULL DEFAULT 'PENDING',
    "carrierName" TEXT,
    "trackingNumber" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EcommerceOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DoctorAppointment" (
    "id" TEXT NOT NULL,
    "sequenceNo" SERIAL NOT NULL,
    "appointmentCode" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "doctorId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "consultationMode" "ConsultationMode" NOT NULL DEFAULT 'VIDEO',
    "specialty" TEXT NOT NULL,
    "clinicName" TEXT,
    "scheduledAt" TIMESTAMP(3) NOT NULL,
    "feeAmount" DOUBLE PRECISION NOT NULL,
    "status" "BookingStatus" NOT NULL DEFAULT 'SCHEDULED',
    "notesSummary" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DoctorAppointment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobApplication" (
    "id" TEXT NOT NULL,
    "sequenceNo" SERIAL NOT NULL,
    "applicationCode" TEXT NOT NULL,
    "applicantId" TEXT NOT NULL,
    "recruiterId" TEXT,
    "categoryId" TEXT NOT NULL,
    "jobTitle" TEXT NOT NULL,
    "companyName" TEXT NOT NULL,
    "locationLabel" TEXT NOT NULL,
    "resumeDocumentId" TEXT,
    "coverNote" TEXT,
    "status" "JobApplicationStatus" NOT NULL DEFAULT 'SUBMITTED',
    "appliedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JobApplication_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OttSubscription" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "platformName" TEXT NOT NULL,
    "planName" TEXT NOT NULL,
    "billingCycle" TEXT NOT NULL DEFAULT 'MONTHLY',
    "priceAmount" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "status" "OttSubscriptionStatus" NOT NULL DEFAULT 'PREVIEW',
    "authorizedPartnerUrl" TEXT,
    "renewalReminderAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OttSubscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinancialTransaction" (
    "id" TEXT NOT NULL,
    "sequenceNo" SERIAL NOT NULL,
    "referenceCode" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "domainType" "FinancialDomainType" NOT NULL,
    "partnerName" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "maskedAccountRef" TEXT,
    "amount" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING_GATEWAY',
    "regulatoryBody" "RegulatoryBody" NOT NULL DEFAULT 'RBI',
    "complianceNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinancialTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "UserRoleAssignment_userId_idx" ON "UserRoleAssignment"("userId");

-- CreateIndex
CREATE INDEX "UserRoleAssignment_roleId_idx" ON "UserRoleAssignment"("roleId");

-- CreateIndex
CREATE UNIQUE INDEX "UserRoleAssignment_userId_roleId_key" ON "UserRoleAssignment"("userId", "roleId");

-- CreateIndex
CREATE UNIQUE INDEX "ServiceProviderProfile_userId_key" ON "ServiceProviderProfile"("userId");

-- CreateIndex
CREATE INDEX "ServiceProviderProfile_providerRole_idx" ON "ServiceProviderProfile"("providerRole");

-- CreateIndex
CREATE INDEX "ServiceProviderProfile_categoryId_idx" ON "ServiceProviderProfile"("categoryId");

-- CreateIndex
CREATE INDEX "ServiceProviderProfile_city_verificationStatus_idx" ON "ServiceProviderProfile"("city", "verificationStatus");

-- CreateIndex
CREATE INDEX "ServiceProviderProfile_isVerified_idx" ON "ServiceProviderProfile"("isVerified");

-- CreateIndex
CREATE INDEX "BusinessProfile_ownerUserId_idx" ON "BusinessProfile"("ownerUserId");

-- CreateIndex
CREATE INDEX "BusinessProfile_vendorId_idx" ON "BusinessProfile"("vendorId");

-- CreateIndex
CREATE INDEX "BusinessProfile_verificationStatus_idx" ON "BusinessProfile"("verificationStatus");

-- CreateIndex
CREATE INDEX "BusinessProfile_city_idx" ON "BusinessProfile"("city");

-- CreateIndex
CREATE UNIQUE INDEX "LocationZone_slug_key" ON "LocationZone"("slug");

-- CreateIndex
CREATE INDEX "LocationZone_city_isServiceable_idx" ON "LocationZone"("city", "isServiceable");

-- CreateIndex
CREATE INDEX "LocationZone_isServiceable_displayOrder_idx" ON "LocationZone"("isServiceable", "displayOrder");

-- CreateIndex
CREATE UNIQUE INDEX "DocumentRecord_storageKey_key" ON "DocumentRecord"("storageKey");

-- CreateIndex
CREATE INDEX "DocumentRecord_ownerId_idx" ON "DocumentRecord"("ownerId");

-- CreateIndex
CREATE INDEX "DocumentRecord_vendorId_idx" ON "DocumentRecord"("vendorId");

-- CreateIndex
CREATE INDEX "DocumentRecord_documentType_verificationStatus_idx" ON "DocumentRecord"("documentType", "verificationStatus");

-- CreateIndex
CREATE INDEX "DocumentRecord_createdAt_idx" ON "DocumentRecord"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "RideBooking_sequenceNo_key" ON "RideBooking"("sequenceNo");

-- CreateIndex
CREATE UNIQUE INDEX "RideBooking_bookingCode_key" ON "RideBooking"("bookingCode");

-- CreateIndex
CREATE INDEX "RideBooking_customerId_status_idx" ON "RideBooking"("customerId", "status");

-- CreateIndex
CREATE INDEX "RideBooking_driverId_status_idx" ON "RideBooking"("driverId", "status");

-- CreateIndex
CREATE INDEX "RideBooking_categoryId_idx" ON "RideBooking"("categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "FoodOrder_sequenceNo_key" ON "FoodOrder"("sequenceNo");

-- CreateIndex
CREATE UNIQUE INDEX "FoodOrder_orderCode_key" ON "FoodOrder"("orderCode");

-- CreateIndex
CREATE INDEX "FoodOrder_customerId_status_idx" ON "FoodOrder"("customerId", "status");

-- CreateIndex
CREATE INDEX "FoodOrder_vendorId_status_idx" ON "FoodOrder"("vendorId", "status");

-- CreateIndex
CREATE INDEX "FoodOrder_deliveryPartnerId_status_idx" ON "FoodOrder"("deliveryPartnerId", "status");

-- CreateIndex
CREATE INDEX "FoodOrder_categoryId_idx" ON "FoodOrder"("categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "EcommerceOrder_sequenceNo_key" ON "EcommerceOrder"("sequenceNo");

-- CreateIndex
CREATE UNIQUE INDEX "EcommerceOrder_orderCode_key" ON "EcommerceOrder"("orderCode");

-- CreateIndex
CREATE INDEX "EcommerceOrder_customerId_status_idx" ON "EcommerceOrder"("customerId", "status");

-- CreateIndex
CREATE INDEX "EcommerceOrder_vendorId_status_idx" ON "EcommerceOrder"("vendorId", "status");

-- CreateIndex
CREATE INDEX "EcommerceOrder_categoryId_idx" ON "EcommerceOrder"("categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "DoctorAppointment_sequenceNo_key" ON "DoctorAppointment"("sequenceNo");

-- CreateIndex
CREATE UNIQUE INDEX "DoctorAppointment_appointmentCode_key" ON "DoctorAppointment"("appointmentCode");

-- CreateIndex
CREATE INDEX "DoctorAppointment_patientId_status_idx" ON "DoctorAppointment"("patientId", "status");

-- CreateIndex
CREATE INDEX "DoctorAppointment_doctorId_scheduledAt_idx" ON "DoctorAppointment"("doctorId", "scheduledAt");

-- CreateIndex
CREATE INDEX "DoctorAppointment_categoryId_idx" ON "DoctorAppointment"("categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "JobApplication_sequenceNo_key" ON "JobApplication"("sequenceNo");

-- CreateIndex
CREATE UNIQUE INDEX "JobApplication_applicationCode_key" ON "JobApplication"("applicationCode");

-- CreateIndex
CREATE INDEX "JobApplication_applicantId_status_idx" ON "JobApplication"("applicantId", "status");

-- CreateIndex
CREATE INDEX "JobApplication_recruiterId_status_idx" ON "JobApplication"("recruiterId", "status");

-- CreateIndex
CREATE INDEX "JobApplication_categoryId_idx" ON "JobApplication"("categoryId");

-- CreateIndex
CREATE INDEX "OttSubscription_userId_status_idx" ON "OttSubscription"("userId", "status");

-- CreateIndex
CREATE INDEX "OttSubscription_categoryId_idx" ON "OttSubscription"("categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "FinancialTransaction_sequenceNo_key" ON "FinancialTransaction"("sequenceNo");

-- CreateIndex
CREATE UNIQUE INDEX "FinancialTransaction_referenceCode_key" ON "FinancialTransaction"("referenceCode");

-- CreateIndex
CREATE INDEX "FinancialTransaction_userId_domainType_idx" ON "FinancialTransaction"("userId", "domainType");

-- CreateIndex
CREATE INDEX "FinancialTransaction_categoryId_idx" ON "FinancialTransaction"("categoryId");

-- CreateIndex
CREATE INDEX "FinancialTransaction_status_idx" ON "FinancialTransaction"("status");

-- CreateIndex
CREATE INDEX "AuditLog_actorId_createdAt_idx" ON "AuditLog"("actorId", "createdAt");

-- AddForeignKey
ALTER TABLE "UserRoleAssignment" ADD CONSTRAINT "UserRoleAssignment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserRoleAssignment" ADD CONSTRAINT "UserRoleAssignment_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "RoleDefinition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceProviderProfile" ADD CONSTRAINT "ServiceProviderProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceProviderProfile" ADD CONSTRAINT "ServiceProviderProfile_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BusinessProfile" ADD CONSTRAINT "BusinessProfile_ownerUserId_fkey" FOREIGN KEY ("ownerUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BusinessProfile" ADD CONSTRAINT "BusinessProfile_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentRecord" ADD CONSTRAINT "DocumentRecord_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentRecord" ADD CONSTRAINT "DocumentRecord_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentRecord" ADD CONSTRAINT "DocumentRecord_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RideBooking" ADD CONSTRAINT "RideBooking_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RideBooking" ADD CONSTRAINT "RideBooking_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RideBooking" ADD CONSTRAINT "RideBooking_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FoodOrder" ADD CONSTRAINT "FoodOrder_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FoodOrder" ADD CONSTRAINT "FoodOrder_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FoodOrder" ADD CONSTRAINT "FoodOrder_deliveryPartnerId_fkey" FOREIGN KEY ("deliveryPartnerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FoodOrder" ADD CONSTRAINT "FoodOrder_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EcommerceOrder" ADD CONSTRAINT "EcommerceOrder_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EcommerceOrder" ADD CONSTRAINT "EcommerceOrder_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EcommerceOrder" ADD CONSTRAINT "EcommerceOrder_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DoctorAppointment" ADD CONSTRAINT "DoctorAppointment_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DoctorAppointment" ADD CONSTRAINT "DoctorAppointment_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DoctorAppointment" ADD CONSTRAINT "DoctorAppointment_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobApplication" ADD CONSTRAINT "JobApplication_applicantId_fkey" FOREIGN KEY ("applicantId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobApplication" ADD CONSTRAINT "JobApplication_recruiterId_fkey" FOREIGN KEY ("recruiterId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobApplication" ADD CONSTRAINT "JobApplication_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobApplication" ADD CONSTRAINT "JobApplication_resumeDocumentId_fkey" FOREIGN KEY ("resumeDocumentId") REFERENCES "DocumentRecord"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OttSubscription" ADD CONSTRAINT "OttSubscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OttSubscription" ADD CONSTRAINT "OttSubscription_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinancialTransaction" ADD CONSTRAINT "FinancialTransaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinancialTransaction" ADD CONSTRAINT "FinancialTransaction_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

