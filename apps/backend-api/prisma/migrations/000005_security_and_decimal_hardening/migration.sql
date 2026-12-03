-- Monetary Precision Upgrade: Convert Float (DOUBLE PRECISION) financial fields to fixed-scale NUMERIC/DECIMAL
ALTER TABLE "Booking" ALTER COLUMN "amount" SET DATA TYPE DECIMAL(12,2) USING ROUND("amount"::numeric, 2);

ALTER TABLE "Category" ALTER COLUMN "commissionRate" SET DATA TYPE DECIMAL(5,2) USING ROUND("commissionRate"::numeric, 2);

ALTER TABLE "Coupon"
  ALTER COLUMN "discountValue" SET DATA TYPE DECIMAL(12,2) USING ROUND("discountValue"::numeric, 2),
  ALTER COLUMN "maxDiscount" SET DATA TYPE DECIMAL(12,2) USING CASE WHEN "maxDiscount" IS NULL THEN NULL ELSE ROUND("maxDiscount"::numeric, 2) END,
  ALTER COLUMN "minOrderAmount" SET DATA TYPE DECIMAL(12,2) USING ROUND("minOrderAmount"::numeric, 2);

ALTER TABLE "DoctorAppointment" ALTER COLUMN "feeAmount" SET DATA TYPE DECIMAL(12,2) USING ROUND("feeAmount"::numeric, 2);

ALTER TABLE "DocumentRecord"
  ADD COLUMN "scanDetails" TEXT,
  ADD COLUMN "scanStatus" TEXT NOT NULL DEFAULT 'PENDING',
  ADD COLUMN "scannedAt" TIMESTAMP(3),
  ADD COLUMN "storageProvider" TEXT NOT NULL DEFAULT 'LOCAL';

ALTER TABLE "EcommerceOrder"
  ALTER COLUMN "subtotal" SET DATA TYPE DECIMAL(12,2) USING ROUND("subtotal"::numeric, 2),
  ALTER COLUMN "shippingFee" SET DATA TYPE DECIMAL(12,2) USING ROUND("shippingFee"::numeric, 2),
  ALTER COLUMN "taxAmount" SET DATA TYPE DECIMAL(12,2) USING ROUND("taxAmount"::numeric, 2),
  ALTER COLUMN "discountAmount" SET DATA TYPE DECIMAL(12,2) USING ROUND("discountAmount"::numeric, 2),
  ALTER COLUMN "totalAmount" SET DATA TYPE DECIMAL(12,2) USING ROUND("totalAmount"::numeric, 2);

ALTER TABLE "FinancialTransaction" ALTER COLUMN "amount" SET DATA TYPE DECIMAL(12,2) USING ROUND("amount"::numeric, 2);

ALTER TABLE "FoodOrder"
  ALTER COLUMN "subtotal" SET DATA TYPE DECIMAL(12,2) USING ROUND("subtotal"::numeric, 2),
  ALTER COLUMN "packagingFee" SET DATA TYPE DECIMAL(12,2) USING ROUND("packagingFee"::numeric, 2),
  ALTER COLUMN "deliveryFee" SET DATA TYPE DECIMAL(12,2) USING ROUND("deliveryFee"::numeric, 2),
  ALTER COLUMN "discountAmount" SET DATA TYPE DECIMAL(12,2) USING ROUND("discountAmount"::numeric, 2),
  ALTER COLUMN "totalAmount" SET DATA TYPE DECIMAL(12,2) USING ROUND("totalAmount"::numeric, 2);

ALTER TABLE "MembershipPlan"
  ALTER COLUMN "monthlyPrice" SET DATA TYPE DECIMAL(12,2) USING ROUND("monthlyPrice"::numeric, 2),
  ALTER COLUMN "annualPrice" SET DATA TYPE DECIMAL(12,2) USING ROUND("annualPrice"::numeric, 2);

ALTER TABLE "Order"
  ALTER COLUMN "subtotal" SET DATA TYPE DECIMAL(12,2) USING ROUND("subtotal"::numeric, 2),
  ALTER COLUMN "discountAmount" SET DATA TYPE DECIMAL(12,2) USING ROUND("discountAmount"::numeric, 2),
  ALTER COLUMN "deliveryFee" SET DATA TYPE DECIMAL(12,2) USING ROUND("deliveryFee"::numeric, 2),
  ALTER COLUMN "totalAmount" SET DATA TYPE DECIMAL(12,2) USING ROUND("totalAmount"::numeric, 2);

ALTER TABLE "OrderItem" ALTER COLUMN "unitPrice" SET DATA TYPE DECIMAL(12,2) USING ROUND("unitPrice"::numeric, 2);

ALTER TABLE "OttSubscription" ALTER COLUMN "priceAmount" SET DATA TYPE DECIMAL(12,2) USING ROUND("priceAmount"::numeric, 2);

ALTER TABLE "Payment"
  ADD COLUMN "gatewayEventId" TEXT,
  ADD COLUMN "idempotencyKey" TEXT,
  ADD COLUMN "webhookVerifiedAt" TIMESTAMP(3),
  ALTER COLUMN "amount" SET DATA TYPE DECIMAL(12,2) USING ROUND("amount"::numeric, 2);

ALTER TABLE "Product"
  ALTER COLUMN "price" SET DATA TYPE DECIMAL(12,2) USING ROUND("price"::numeric, 2),
  ALTER COLUMN "mrp" SET DATA TYPE DECIMAL(12,2) USING CASE WHEN "mrp" IS NULL THEN NULL ELSE ROUND("mrp"::numeric, 2) END;

-- Safe backfill of RefreshToken.familyId for pre-existing sessions
ALTER TABLE "RefreshToken"
  ADD COLUMN "familyId" TEXT,
  ADD COLUMN "replacedById" TEXT;
UPDATE "RefreshToken" SET "familyId" = "id" WHERE "familyId" IS NULL;
ALTER TABLE "RefreshToken" ALTER COLUMN "familyId" SET NOT NULL;

ALTER TABLE "RideBooking"
  ALTER COLUMN "estimatedFare" SET DATA TYPE DECIMAL(12,2) USING ROUND("estimatedFare"::numeric, 2),
  ALTER COLUMN "finalFare" SET DATA TYPE DECIMAL(12,2) USING CASE WHEN "finalFare" IS NULL THEN NULL ELSE ROUND("finalFare"::numeric, 2) END;

ALTER TABLE "Transaction"
  ALTER COLUMN "amount" SET DATA TYPE DECIMAL(12,2) USING ROUND("amount"::numeric, 2),
  ALTER COLUMN "commissionAmount" SET DATA TYPE DECIMAL(12,2) USING ROUND("commissionAmount"::numeric, 2),
  ALTER COLUMN "netAmount" SET DATA TYPE DECIMAL(12,2) USING ROUND("netAmount"::numeric, 2);

ALTER TABLE "User"
  ADD COLUMN "passwordRotationRequired" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "tokenVersion" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "Vendor"
  ALTER COLUMN "commissionOverride" SET DATA TYPE DECIMAL(5,2) USING CASE WHEN "commissionOverride" IS NULL THEN NULL ELSE ROUND("commissionOverride"::numeric, 2) END;

ALTER TABLE "VendorService" ALTER COLUMN "basePrice" SET DATA TYPE DECIMAL(12,2) USING ROUND("basePrice"::numeric, 2);

ALTER TABLE "WalletAccount"
  ADD COLUMN "balance" DECIMAL(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN "reservedBalance" DECIMAL(12,2) NOT NULL DEFAULT 0;

-- Indexes & DB-level Payment Replay / Duplicate Protection
CREATE UNIQUE INDEX "Payment_gatewayEventId_key" ON "Payment"("gatewayEventId");
CREATE INDEX "Payment_orderId_idx" ON "Payment"("orderId");
CREATE INDEX "Payment_bookingId_idx" ON "Payment"("bookingId");
CREATE UNIQUE INDEX "Payment_userId_idempotencyKey_key" ON "Payment"("userId", "idempotencyKey");
CREATE UNIQUE INDEX "Payment_active_order_unique_idx"
  ON "Payment"("orderId")
  WHERE "orderId" IS NOT NULL AND "status" IN ('PENDING_GATEWAY', 'AUTHORIZED', 'CAPTURED');
CREATE UNIQUE INDEX "Payment_active_booking_unique_idx"
  ON "Payment"("bookingId")
  WHERE "bookingId" IS NOT NULL AND "status" IN ('PENDING_GATEWAY', 'AUTHORIZED', 'CAPTURED');
CREATE INDEX "RefreshToken_familyId_idx" ON "RefreshToken"("familyId");

