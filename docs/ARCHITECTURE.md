# SuperApp Backend & Modular Monolith Architecture

## 1. Architectural Pattern: Modular Monolith Ready for Microservices

`apps/backend-api` uses **NestJS** structured as a **modular monolith** where each business domain owns its controller, service, validator DTOs, and database boundary. Modules communicate via explicit NestJS service exports rather than reaching into another module's internal implementation—allowing any domain (`orders`, `payments`, `notifications`, etc.) to be extracted into a standalone microservice behind an API gateway or message broker later.

```
apps/backend-api/
├── prisma/
│   ├── schema.prisma         # Normalized PostgreSQL relational schema
│   └── seed.ts               # Idempotent RBAC, categories, registry & sample accounts
└── src/
    ├── common/
    │   ├── decorators/       # @Roles, @Permissions, @CurrentUser
    │   ├── filters/          # GlobalHttpExceptionFilter (HTTP + Prisma P2002/P2025)
    │   ├── guards/           # JwtAuthGuard, RolesGuard, PermissionsGuard
    │   └── middleware/       # RequestLoggerMiddleware + security headers + X-Request-Id
    ├── config/
    │   └── env.validation.ts # Startup environment validator
    ├── prisma/               # Global PrismaModule & connection lifecycle
    ├── redis/                # Global RedisModule (non-fatal standby when offline)
    ├── realtime/             # Socket.IO /events WebSocket foundation
    └── modules/
        ├── auth/             # Customer/Vendor/Admin auth, OTP, JWT + refresh rotation
        ├── users/            # Users, customer profiles, saved addresses
        ├── vendors/          # Vendor profiles, onboarding status, city/category filters
        ├── categories/       # Dynamic platform categories & commission rates
        ├── service-registry/ # Hybrid integration mode registry
        ├── services/         # Vendor service offerings & pricing
        ├── products/         # Vendor SKU catalog & stock inventory
        ├── orders/           # Shopping carts, order items & service bookings
        ├── payments/         # Gateway-ready PENDING_GATEWAY intents & ledger transactions
        ├── notifications/    # In-app notification inbox & admin dispatch
        ├── admin/            # RBAC role matrix, coupons, platform metrics & audit logs
        └── health/           # Service & dependency readiness probe
```

## 2. Security & Authorization Pipeline

1. **Middleware**: `RequestLoggerMiddleware` attaches a correlation `X-Request-Id` and security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`).
2. **DTO Validation**: Global `ValidationPipe` strips unknown properties (`whitelist: true`), rejects extra fields (`forbidNonWhitelisted: true`), and transforms payloads safely.
3. **Authentication**: `JwtAuthGuard` verifies Bearer JWT access tokens; refresh tokens are SHA-256 hashed in `RefreshToken` and rotated on refresh. Passwords and 6-digit OTPs are hashed with `bcryptjs`.
4. **RBAC Authorization**: `RolesGuard` enforces coarse role access (`CUSTOMER`, `VENDOR`, `ADMIN`, `SUPER_ADMIN`), and `PermissionsGuard` verifies granular permission keys (`users:read`, `vendors:approve`, `products:manage`, `admin:settings`, etc.) against `RoleDefinition` / `Permission`.
5. **Payment Safety**: `PaymentsModule` creates server-side `PENDING_GATEWAY` intents and never marks simulated transactions as settled cash without an authorized payment gateway webhook.
