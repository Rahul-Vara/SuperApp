# AllinOne SuperApp — Phase 2 API Endpoint Reference

Base Prefix: `/api/v1`  
Interactive Explorer: `GET /api/v1/docs` (disabled by default in production unless `SWAGGER_ENABLED=true`)  
OpenAPI 3.0.3 JSON: `GET /api/v1/docs/openapi.json`

## Authentication & Sessions (`/auth`)
- `POST /api/v1/auth/register` / `POST /api/v1/auth/customer/register` — Register Customer (`httpOnly` cookies + `UserRoleAssignment`)
- `POST /api/v1/auth/vendor/register` — Register Merchant Vendor (`PENDING` approval)
- `POST /api/v1/auth/provider/register` — Register Service Provider / Delivery Partner / Recruiter / Doctor / Financial Service Provider (`PENDING` approval)
- `POST /api/v1/auth/login`, `customer/login`, `vendor/login`, `admin/login`, `super-admin/login` — Multi-role credential logins issuing `tokenVersion`-bound JWTs
- `POST /api/v1/auth/otp/request` & `POST /api/v1/auth/otp/verify` — 6-digit bcrypt-hashed OTP issuance and verification (`LOGIN`, `VERIFY_PHONE`, `VERIFY_EMAIL`, `PASSWORD_RESET`)
- `POST /api/v1/auth/email/request-verification` & `POST /api/v1/auth/email/verify` — Email verification workflow
- `POST /api/v1/auth/password/forgot` & `POST /api/v1/auth/password/reset` — OTP password reset; bumps `tokenVersion` and revokes all active refresh tokens
- `POST /api/v1/auth/password/change` (`JwtAuthGuard`, `@AllowUnrotatedPassword`) — Rotate current or mandatory initial password, bump `tokenVersion`, and issue fresh session
- `POST /api/v1/auth/refresh` — Atomic conditional refresh-token rotation respecting `JWT_REFRESH_EXPIRES_IN`; revokes token family + bumps `tokenVersion` on replay reuse
- `POST /api/v1/auth/logout` & `POST /api/v1/auth/logout-all` — Revoke current or all sessions & invalidate JWTs
- `GET /api/v1/auth/sessions` & `DELETE /api/v1/auth/sessions/:id` — Inspect or revoke active sessions (owner only)
- `GET /api/v1/auth/me` — Authenticated user summary, live DB `roles`, live `permissions`, `passwordRotationRequired`, and profiles

## Users & Profiles (`/users`)
- `GET /api/v1/users` (`ADMIN` / `SUPER_ADMIN`, `users:read`) — Paginated user list filterable by `role`, `isActive`, `search`
- `GET /api/v1/users/me` & `PATCH /api/v1/users/me` — Read and update own profile & customer preferences
- `GET /api/v1/users/me/addresses` & `POST /api/v1/users/me/addresses` — Saved addresses
- `PATCH /api/v1/users/:id/status` (`ADMIN` / `SUPER_ADMIN`) — Activate/suspend account, revoke refresh tokens & bump `tokenVersion` (audited)

## Admin, Multi-Role RBAC & Provider Verification (`/admin` & `/providers`)
- `GET /api/v1/admin/overview` (`ADMIN` / `SUPER_ADMIN`) — Platform entity counts
- `GET /api/v1/admin/rbac/roles` (`SUPER_ADMIN` / `admin:settings`) — All 9 roles & permission matrix
- `POST /api/v1/admin/rbac/assign` & `DELETE /api/v1/admin/rbac/assign` (`SUPER_ADMIN` / `admin:settings`) — Assign/revoke roles + bump `tokenVersion` (audited)
- `PATCH /api/v1/admin/providers/:userId/verify` (`ADMIN` / `SUPER_ADMIN`, `vendors:approve`) — Approve or suspend regulated provider accounts (requires at least one `VERIFIED` `CLEAN` required document)
- `GET /api/v1/admin/audit-logs` (`ADMIN` / `SUPER_ADMIN`, `audit:read`) — Paginated security audit log query
- `GET /api/v1/providers/me` — Provider onboarding status & required compliance document types
- `GET /api/v1/providers/operations/dashboard` & `POST /api/v1/providers/operations/availability` — Protected operational endpoints guarded by `VerifiedProviderGuard`

## Payments & Gateway Webhooks (`/payments`)
- `POST /api/v1/payments/intents` (`Idempotency-Key` supported) — Creates `PENDING_GATEWAY` intent with `expiresAt` TTL strictly from persisted order/booking DB total; auto-expires stale pending intents, rejects `COD` (`400`), checks ownership, payable status, amount tampering, and concurrent duplicates
- `POST /api/v1/payments/intents/:id/cancel` (`JwtAuthGuard`, owner only) — Cancels a `PENDING_GATEWAY` payment intent (`CANCELLED`) so customer can switch payment method or retry
- `POST /api/v1/payments/:id/refund` (`ADMIN` / `SUPER_ADMIN`) — Refunds a `CAPTURED` payment (`REFUNDED`) and records a `TransactionType.REFUND` ledger entry
- `POST /api/v1/payments/webhooks/gateway` — HMAC-SHA256 authenticated gateway settlement webhook (`x-payment-signature`)
- `GET /api/v1/payments/transactions` & `GET /api/v1/payments/admin/ledger` — Inspect transaction ledger

## Orders, Cart, Coupons & Service Bookings (`/orders`, `/products`, `/services`, `/coupons`)
- `GET /api/v1/products`, `GET /api/v1/products/mine`, `GET /api/v1/products/:id`, `POST/PATCH /api/v1/products` — Public listings filter strictly to `APPROVED` + verified vendors; missing/suspended items return `404`
- `GET /api/v1/services`, `GET /api/v1/services/mine`, `GET /api/v1/services/:id`, `POST/PATCH /api/v1/services` — Public services filter strictly to `APPROVED` + verified vendors; missing/suspended items return `404`
- `GET /api/v1/orders` (`?page=&limit=&status=`) — Paginated order list scoped by Customer, Vendor, or Admin
- `POST /api/v1/orders` — Transactional checkout enforcing stock decrements, global coupon `usageLimit`, and per-user `maxUsesPerUser` (`CouponRedemption`)
- `POST /api/v1/orders/:id/cancel` (`CUSTOMER`) — Customer cancels own `PENDING`/`CONFIRMED` order, restores stock & coupon usage, cancels pending intents or refunds captured payments
- `PATCH /api/v1/orders/:id/status` (`VENDOR` / `ADMIN`) — Forward-only `OrderStatus` transitions
- `GET /api/v1/orders/bookings` (`?page=&limit=&status=`) & `POST /api/v1/orders/bookings` — Paginated bookings; rejects past timestamps, >365-day horizons, outside `06:00–22:00 IST` window, and overlapping slots (`409`)
- `PATCH /api/v1/orders/bookings/:id/status` (`VENDOR` / `ADMIN`) & `POST /api/v1/orders/bookings/:id/cancel` (`CUSTOMER`) — Booking accept/complete/cancel lifecycle with payment refund support
- `POST /api/v1/coupons/validate` — Validates coupon min-order, expiry, global `usageLimit`, and authenticated per-user `maxUsesPerUser`

## Locations (`/locations`)
- `GET /api/v1/locations`, `GET /api/v1/locations/nearest`, `GET /api/v1/locations/check`, `POST /api/v1/locations`

## Uploads & Document Verification (`/uploads`)
- `POST /api/v1/uploads/documents` (multipart `file`) — MIME + magic-byte + malware/active-content scan + private storage (`LOCAL` or `S3`) + SHA-256
- `GET /api/v1/uploads/documents/me` — Paginated list of own uploaded documents
- `GET /api/v1/uploads/documents/:id` — Document metadata (owner or Admin)
- `GET /api/v1/uploads/documents/:id/download` — Authenticated private binary stream (owner or Admin, clean scan only)
- `PATCH /api/v1/uploads/documents/:id/verify` (`ADMIN` / `SUPER_ADMIN`, `documents:verify`) — Verify or reject document (audited)

## Notifications (`/notifications`) & Preserved Phase 1 Endpoints
- `GET /api/v1/notifications/me`, `PATCH /api/v1/notifications/me/read-all`, `PATCH /api/v1/notifications/me/:id/read`, `POST /api/v1/notifications/dispatch`
- `GET /api/v1/health`, `GET /api/v1/health/db`
- `GET /api/v1/categories`, `GET /api/v1/categories?tree=true`, `GET /api/v1/categories/:slug`
- `GET /api/v1/search`, `GET /api/v1/search/suggest`, `GET /api/v1/search/trending`, `GET /api/v1/search/recent`, `DELETE /api/v1/search/recent`
- `GET /api/v1/vendors`, `GET /api/v1/vendors/me`, `PATCH /api/v1/vendors/:id/status`
- `GET /api/v1/wallet/me`, `GET /api/v1/membership/plans`, `GET /api/v1/tracking/:ref`, `GET/POST /api/v1/social/posts`, `POST /api/v1/ai/chat`
