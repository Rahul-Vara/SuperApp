# SuperApp — Modular Hybrid Monorepo Foundation

Temporary project name: **SuperApp**

A scalable pnpm + Turborepo monorepo uniting independent customer, vendor, admin, and NestJS backend applications on shared UI, types, validation, config, and API client packages.

## Quick Start

```bash
pnpm install
pnpm --filter @superapp/backend-api prisma:generate
pnpm build
```

Run applications independently:

- Customer App (`http://localhost:5173`): `pnpm dev:customer`
- Vendor Portal (`http://localhost:5174`): `pnpm dev:vendor`
- Admin Portal (`http://localhost:5175`): `pnpm dev:admin`
- Backend API (`http://localhost:4000/api/v1`): `pnpm dev:api`

See [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md), [docs/DATABASE_SETUP.md](./docs/DATABASE_SETUP.md), and [docs/API_CONTRACT.md](./docs/API_CONTRACT.md).

