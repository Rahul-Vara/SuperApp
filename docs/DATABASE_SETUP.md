# PostgreSQL & Prisma Database Design

## 1. Entity Relationships Overview

- **Identity & RBAC**: `User` (1:1 `CustomerProfile`, `Vendor`, `AdminProfile`, `Cart`; 1:N `Address`, `RefreshToken`, `OtpVerification`, `Notification`, `AuditLog`). `RoleDefinition` ↔ `Permission` via `RolePermission`.
- **Catalog & Registry**: `Category` (1:N `ServiceModule`, `Vendor`, `Product`, `VendorService`).
- **Commerce & Fulfillment**: `Cart` → `CartItem` → `Product`; `Order` → `OrderItem` → `Product`; `Booking` → `VendorService` & `Vendor`.
- **Payments, Reviews & Promotions**: `Payment` (linked to `Order` or `Booking`) → `Transaction` ledger entries; `Review` (linked to `User`, `Vendor`, `Product`, or `VendorService`); `Coupon` for promo validation.

## 2. Setup with Docker Compose (Recommended)

```bash
docker compose -f infrastructure/docker/docker-compose.yml up -d
cp apps/backend-api/.env.example apps/backend-api/.env
pnpm --filter @superapp/backend-api prisma:generate
pnpm --filter @superapp/backend-api prisma:migrate --name init_step2
pnpm --filter @superapp/backend-api exec prisma db execute --file ../../infrastructure/postgres/search-indexes.sql --schema prisma/schema.prisma
pnpm --filter @superapp/backend-api prisma:seed
```

`search-indexes.sql` enables `pg_trgm` and creates the GIN indexes used by PostgreSQL full-text and trigram search. The Docker PostgreSQL init script also enables the extension for fresh databases.

The search schema stores catalog coordinates on `SearchIndexEntry` and a bounded per-browser query history in `SearchHistoryEntry`. After changing the Prisma schema, run `pnpm --filter @superapp/backend-api prisma:migrate --name search_location_history` and regenerate the Prisma client before starting the API. Re-running the seed updates the search catalog with the supported city coordinates.

`GET /search` accepts `categoryId`, `lat`, and `lng`; `locationOnly=true` limits local results to 50 km when coordinates are available (otherwise it uses the selected city). The customer app supplies a random browser session ID so `GET /search/suggest` can return that browser's recent queries. History is capped at 20 queries per session.

## 3. Setup with Local PostgreSQL

Create database and user matching `apps/backend-api/.env.example`:

```sql
CREATE USER superapp WITH PASSWORD 'superapp_dev_password';
CREATE DATABASE superapp_db OWNER superapp;
GRANT ALL PRIVILEGES ON DATABASE superapp_db TO superapp;
```

Then run `prisma:generate`, `prisma:migrate`, apply `infrastructure/postgres/search-indexes.sql` with the Prisma `db execute` command above, and run `prisma:seed`.
