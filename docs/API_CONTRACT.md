# SuperApp REST & WebSocket API Contract

Base Prefix: `/api/v1`

## Health
- `GET /api/v1/health` — Service uptime and PostgreSQL / Redis / Socket.IO status.

## Authentication (`/api/v1/auth`)
- `POST /api/v1/auth/customer/register` & `POST /api/v1/auth/register` — Register Customer + Profile + Cart.
- `POST /api/v1/auth/customer/login` — Customer role login.
- `POST /api/v1/auth/vendor/register` — Register Vendor user + `PENDING` Vendor profile.
- `POST /api/v1/auth/vendor/login` — Vendor role login.
- `POST /api/v1/auth/admin/login` — Admin / Super Admin role login.
- `POST /api/v1/auth/login` — Unified email/password login.
- `POST /api/v1/auth/otp/request` & `POST /api/v1/auth/otp/verify` — Hashed 6-digit OTP flow.
- `POST /api/v1/auth/refresh` & `POST /api/v1/auth/logout` — Refresh token rotation & revocation.
- `GET /api/v1/auth/me` — Authenticated user + linked profile (`Bearer <token>`).

## Users (`/api/v1/users`)
- `GET /api/v1/users` — Admin/SuperAdmin user directory (`users:read`).
- `GET /api/v1/users/me/addresses` & `POST /api/v1/users/me/addresses` — Customer saved addresses.
- `PATCH /api/v1/users/:id/status` — Admin activate/suspend user.

## Vendors (`/api/v1/vendors`)
- `GET /api/v1/vendors` — Public vendor list (`?city=&category=`).
- `GET /api/v1/vendors/me` — Authenticated vendor profile + counts.
- `PATCH /api/v1/vendors/:id/status` — Admin approval/suspension (`vendors:approve`).

## Categories, Services & Products
- `GET /api/v1/categories`, `GET /api/v1/categories/:slug`, `POST /api/v1/categories`
- Category reads use PostgreSQL only and return `503` when it is unavailable. The customer app may display its local sample catalog as a labeled demo fallback.
- `GET /api/v1/search` — PostgreSQL full-text and trigram search over the search index; accepts query, category, entity, city, sort, and pagination filters.
- `GET /api/v1/search/suggest`, `GET /api/v1/search/trending` — Database-backed suggestions and trending queries.
- `GET /api/v1/service-registry`, `POST /api/v1/service-registry`
- `GET /api/v1/services`, `POST /api/v1/services`, `PATCH /api/v1/services/:id`
- `GET /api/v1/products`, `POST /api/v1/products`, `PATCH /api/v1/products/:id`

## Orders, Cart & Bookings (`/api/v1/orders`)
- `GET /api/v1/orders/cart`, `POST /api/v1/orders/cart/items`
- `GET /api/v1/orders`, `POST /api/v1/orders`, `PATCH /api/v1/orders/:id/status`
- `GET /api/v1/orders/bookings`, `POST /api/v1/orders/bookings`

## Payments, Notifications & Admin
- `POST /api/v1/payments/intents`, `GET /api/v1/payments/transactions`, `GET /api/v1/payments/admin/ledger`
- `GET /api/v1/notifications/me`, `PATCH /api/v1/notifications/me/:id/read`, `POST /api/v1/notifications/dispatch`
- `GET /api/v1/admin/overview`, `GET /api/v1/admin/rbac/roles`, `GET /api/v1/admin/coupons`, `POST /api/v1/admin/coupons`, `GET /api/v1/admin/audit-logs`

## WebSocket
- Namespace `/events` — Socket.IO real-time foundation (`ping` → `pong`).
