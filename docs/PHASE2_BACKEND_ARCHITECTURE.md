# Phase 2: Backend Foundation & Hardened Security Architecture

## 1. Architecture Choice & Modular Monolith Strategy

AllinOne uses a **Modular Monolith** built on **NestJS 10 + TypeScript + Prisma 6 + PostgreSQL 14 (`pg_trgm`) + Redis**, shared with the monorepo portals (`customer-app`, `vendor-portal`, `admin-portal`) via `@superapp/types`, `@superapp/config`, `@superapp/validation`, and `@superapp/api-client`.

### Key Architectural & Security Guarantees
- **Single transactional relational core** in PostgreSQL enforces foreign keys, partial unique active-payment indexes, sequence-backed order/booking/transaction codes, fixed-scale `NUMERIC(12,2)` / `NUMERIC(5,2)` monetary columns, multi-role RBAC joins, and `pg_trgm` unified search indexes (`000001` through `000005`).
- **Strict NestJS module boundaries** isolate Auth/Sessions, RBAC/Admin, Users, Vendors, Providers, Categories, Search, Locations, Uploads (`StorageAdapter` + `MalwareScanner`), Notifications, Audit, Payments, Orders, Wallet, Membership, Coupons, Tracking, Social, and AI.

---

## 2. Database Architecture (`000004_phase2_foundation` & `000005_security_and_decimal_hardening`)

### Core Identity, Token Versioning, Admin Provisioning & Multi-Role RBAC
- **`User`**: Includes `tokenVersion` (incremented on role assign/revoke, suspension, password change/reset, logout-all, and token reuse detection) and `passwordRotationRequired` (enforces mandatory initial password rotation via `POST /api/v1/auth/password/change` before operational endpoints).
- **`RefreshToken`**: Includes `familyId` and `replacedById`; supports atomic SQL conditional rotation (`WHERE id = $1 AND "revokedAt" IS NULL`) and full token-family revocation upon replay detection.
- **`RoleDefinition`, `Permission`, `RolePermission`, `UserRoleAssignment`**: Supports all **9 roles** (`CUSTOMER`, `VENDOR`, `SERVICE_PROVIDER`, `DELIVERY_PARTNER`, `RECRUITER`, `DOCTOR`, `FINANCIAL_SERVICE_PROVIDER`, `ADMIN`, `SUPER_ADMIN`). `JwtStrategy` validates live DB roles, permissions, `isActive`, and `tokenVersion` on every authenticated request.
- **Role Profiles, Zones & Compliance**: `CustomerProfile`, `Vendor`, `AdminProfile`, `ServiceProviderProfile`, `BusinessProfile`, `LocationZone`, `DocumentRecord` (`storageProvider`, `scanStatus`, `scannedAt`, `scanDetails`), and `AuditLog`.

### Monetary Precision (`DECIMAL` / `NUMERIC`)
All monetary and rate columns (`Product`, `VendorService`, `Order`, `OrderItem`, `Booking`, `Payment`, `Transaction`, `WalletAccount`, `MembershipPlan`, `Coupon`, `Category.commissionRate`, `Vendor.commissionOverride`, `RideBooking`, `FoodOrder`, `EcommerceOrder`, `DoctorAppointment`, `OttSubscription`, `FinancialTransaction`) use fixed-point `DECIMAL(12,2)` or `DECIMAL(5,2)`. All server-side order, coupon, and commission calculations operate in exact integer minor units (paise) via `src/common/utils/money.util.ts`.

### Payment Integrity & Webhook Verification
- `Payment` enforces partial unique indexes (`Payment_active_order_unique_idx`, `Payment_active_booking_unique_idx`) and `[userId, idempotencyKey]`.
- `PaymentsService.createGatewayIntent` verifies target ownership, status eligibility, authoritative server totals (rejecting amount tampering with audit logging), and duplicate-intent blocking.
- `POST /api/v1/payments/webhooks/gateway` verifies HMAC-SHA256 signatures using `PAYMENT_WEBHOOK_SECRET` over raw request bytes (`timingSafeEqual`) before capturing payments or confirming linked orders/bookings.

### Storage & Malware Scanning
- `UploadsModule` separates binary persistence behind `STORAGE_ADAPTER` (`LocalPrivateStorageAdapter` storing `0600` files outside webroot; `S3CompatibleStorageAdapter` with AWS Signature V4 signing) and inspects binaries via `MALWARE_SCANNER` (signature/EICAR/active-PDF detection plus optional `clamd` TCP `INSTREAM` scanner).
- Private downloads stream exclusively through `GET /api/v1/uploads/documents/:id/download` with owner/admin checks and `Cache-Control: private, no-store`.
