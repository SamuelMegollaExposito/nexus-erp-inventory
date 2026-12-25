# Nexus ERP — Inventory & Order Management

[![CI](https://img.shields.io/badge/CI-GitHub_Actions-2088FF?logo=githubactions&logoColor=white)](.github/workflows/ci.yml)
![Node.js](https://img.shields.io/badge/Node.js-22-339933?logo=nodedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)

A full-stack **mini-ERP for an electronics distributor**: product catalog, an immutable
inventory audit trail, **ACID order confirmation with row-level locking**, automatic
replenishment alerts and **PDF invoicing**, behind a role-based B2B dashboard.

**[Live demo](https://nexus-erp-inventory.vercel.app)** — sign in with one of the [demo accounts](#demo-accounts).
Data is fictional and resets every day.

The whole stack (PostgreSQL + REST API + React SPA) starts with one command and comes
pre-loaded with a realistic demo dataset.

---

## Table of contents

- [The business problem](#the-business-problem)
- [Key features](#key-features)
- [Quick start](#quick-start)
- [Architecture](#architecture)
- [Order confirmation: the ACID transaction](#order-confirmation-the-acid-transaction)
- [Data model](#data-model)
- [REST API](#rest-api)
- [Testing](#testing)
- [Local development](#local-development)
- [Public demo on Vercel](#public-demo-on-vercel)
- [Project structure](#project-structure)
- [Engineering decisions](#engineering-decisions)

---

## The business problem

A distributor selling laptops, phones, monitors and components to B2B customers runs into
the same failures over and over when stock lives in spreadsheets:

| Problem | Consequence | How Nexus ERP solves it |
| --- | --- | --- |
| Two sales reps sell the last units at the same time | Overselling, cancelled deliveries | Order confirmation locks product rows (`SELECT … FOR UPDATE`) inside one transaction |
| An order is half-processed when something fails | Stock and orders disagree | All-or-nothing transaction with full rollback and a detailed shortage report |
| Nobody knows who changed a stock figure and why | Shrinkage cannot be explained | Append-only movement log (enforced by a database trigger) with user, reason and before/after stock |
| Products run out before anyone reorders | Lost sales | Per-product reorder threshold and a live replenishment alert view |
| Invoices are typed by hand | Errors and delays | Sequential invoice numbers and PDF invoices generated on confirmation |

## Key features

- **Authentication & RBAC** — JWT (HS256) with three roles: `ADMIN`, `WAREHOUSE_MANAGER`, `SALES`.
  Permissions are enforced by the API and mirrored in the UI.
- **Catalog management** — CRUD with unique SKU, category, unit price, current stock and
  `minStockThreshold`. Stock is *not* editable through the product API; products are soft-deleted
  because historical orders and movements reference them.
- **Inventory audit trail** — every `IN`, `OUT`, `ADJUSTMENT` and `ORDER_DEDUCTION` stores the
  signed quantity, previous and resulting stock, reason, user and timestamp. The table is
  **append-only at the database level** and a `CHECK` constraint guarantees
  `resulting = previous + quantity ≥ 0`.
- **ACID orders** — multi-line drafts priced server-side; confirmation deducts stock for every
  line or for none, assigns an invoice number and records the movements in one transaction.
- **Concurrency-safe** — proven by integration tests that fire 8 concurrent confirmations at
  the same product: exactly the right number succeed and stock never goes negative.
- **Replenishment alerts** — products with `currentStock ≤ minStockThreshold`, sorted by severity,
  with deficit and suggested reorder quantity.
- **PDF invoices** — professional A4 invoices (seller/buyer blocks, itemized lines, tax, totals,
  page numbers) streamed by the API and downloadable from the UI.
- **Dashboard** — inventory value, 30-day revenue series, stock value by category, top products,
  alerts and recent activity, computed with PostgreSQL aggregates.
- **Realistic seed** — 32 real electronics products, 6 B2B customers, 90 days of consistent
  movement history, confirmed/draft/cancelled orders and active alerts.

## Quick start

**Requirements:** Docker with Docker Compose v2. Nothing else.

```bash
git clone <repository-url> nexus-erp-inventory
cd nexus-erp-inventory
docker compose up --build
```

| Service | URL |
| --- | --- |
| Web app | http://localhost:8080 |
| REST API | http://localhost:4000/api/v1 |
| Health check | http://localhost:4000/api/v1/health |
| PostgreSQL | `localhost:5433` (user `nexus`, password `nexus`) |

On first start the API applies all migrations and seeds the empty database automatically.
Ports and secrets can be overridden by copying `.env.example` to `.env`.

### Demo accounts

| Role | Email | Password | Can do |
| --- | --- | --- | --- |
| Administrator | `admin@nexus-erp.dev` | `Admin123!` | Everything, including deactivating products |
| Warehouse Manager | `warehouse@nexus-erp.dev` | `Warehouse123!` | Manage catalog, register stock movements |
| Sales | `sales@nexus-erp.dev` | `Sales123!` | Create, confirm and cancel orders, download invoices |

> **Try the rollback:** sign in as Sales, open the draft orders and confirm one that contains
> an out-of-stock product (for example the Bose QuietComfort Ultra Earbuds). The API rejects it
> with every shortage listed and nothing is persisted.

## Architecture

```mermaid
flowchart LR
    subgraph Client
        UI["React SPA<br/>Vite · Tailwind · React Query"]
    end

    subgraph Edge["frontend container"]
        NGINX["Nginx<br/>static assets + /api reverse proxy"]
    end

    subgraph API["backend container — Node.js 22 / Express / TypeScript"]
        direction TB
        R["Interfaces<br/>routes · controllers · auth/RBAC · error handler"]
        S["Application<br/>use-case services · Zod DTOs · ports"]
        D["Domain<br/>entities · errors · money rules · repository contracts"]
        I["Infrastructure<br/>Prisma repositories · transaction manager · PDFKit · JWT · bcrypt"]
        R --> S --> D
        I -. implements .-> D
    end

    DB[("PostgreSQL 16<br/>constraints · sequences · audit trigger")]

    UI -- HTTPS / JSON --> NGINX --> R
    I --> DB
```

The backend follows **Clean Architecture**: dependencies point inwards. Services depend on
repository *interfaces* declared in the domain layer, and the composition root
(`backend/src/container.ts`) injects the Prisma adapters. This keeps business rules testable with
in-memory fakes (see `tests/unit/OrderService.test.ts`) and makes the ORM replaceable.

## Order confirmation: the ACID transaction

```mermaid
sequenceDiagram
    autonumber
    actor Sales as Sales user
    participant API as OrderService
    participant DB as PostgreSQL

    Sales->>API: POST /orders/:id/confirm
    API->>DB: BEGIN (READ COMMITTED)
    API->>DB: SELECT … FROM orders WHERE id = :id FOR UPDATE
    alt order is not DRAFT
        API->>DB: ROLLBACK
        API-->>Sales: 409 ORDER_NOT_CONFIRMABLE
    end
    API->>DB: SELECT … FROM products WHERE id = ANY(:ids) ORDER BY id FOR UPDATE
    Note over API,DB: Rows locked in id order → no deadlocks,<br/>concurrent confirmations wait here
    API->>API: Check every line against locked stock
    alt any line is short
        API->>DB: ROLLBACK
        API-->>Sales: 409 INSUFFICIENT_STOCK + every shortage
    else stock is sufficient
        loop each line
            API->>DB: UPDATE products SET current_stock = current_stock - qty
            API->>DB: INSERT inventory_movements (ORDER_DEDUCTION, before, after, user)
        end
        API->>DB: nextval('invoice_number_seq')
        API->>DB: UPDATE orders SET status = CONFIRMED, invoice_number, confirmed_by/at
        API->>DB: COMMIT
        API-->>Sales: 200 confirmed order (invoice INV-YYYY-NNNNNN)
    end
```

Why this design:

- **Pessimistic locking** instead of optimistic retries: inventory decrements are a hot spot and
  waiting a few milliseconds for a lock is cheaper and simpler than retry loops.
- **Locking the order row first** makes double-clicks and duplicate requests harmless: only one
  confirmation can ever win.
- **Validate everything before writing anything** so the error response lists *all* shortages,
  while the transaction still guarantees atomicity if anything unexpected fails mid-way.
- **Defense in depth**: even a buggy code path cannot persist negative stock or an inconsistent
  movement, because PostgreSQL `CHECK` constraints reject it.

## Data model

```mermaid
erDiagram
    USER ||--o{ INVENTORY_MOVEMENT : records
    USER ||--o{ ORDER : creates
    USER ||--o{ ORDER : confirms
    CATEGORY ||--o{ PRODUCT : groups
    PRODUCT ||--o{ INVENTORY_MOVEMENT : "stock history"
    PRODUCT ||--o{ ORDER_ITEM : "sold in"
    CUSTOMER ||--o{ ORDER : places
    ORDER ||--|{ ORDER_ITEM : contains
    ORDER ||--o{ INVENTORY_MOVEMENT : triggers

    USER {
        uuid id PK
        string email UK
        string password_hash
        string full_name
        enum role "ADMIN | WAREHOUSE_MANAGER | SALES"
        boolean is_active
    }
    CATEGORY {
        uuid id PK
        string name UK
        string description
    }
    PRODUCT {
        uuid id PK
        string sku UK
        string name
        uuid category_id FK
        decimal unit_price "CHECK >= 0"
        int current_stock "CHECK >= 0"
        int min_stock_threshold "CHECK >= 0"
        boolean is_active
    }
    INVENTORY_MOVEMENT {
        uuid id PK
        uuid product_id FK
        enum type "IN | OUT | ADJUSTMENT | ORDER_DEDUCTION"
        int quantity "signed delta"
        int previous_stock
        int resulting_stock "= previous + quantity"
        string reason
        uuid user_id FK
        uuid order_id FK "nullable"
        timestamptz created_at
    }
    CUSTOMER {
        uuid id PK
        string name
        string email UK
        string tax_id
        string address
    }
    ORDER {
        uuid id PK
        string order_number UK "SO-YYYY-NNNNNN"
        string invoice_number UK "INV-YYYY-NNNNNN"
        enum status "DRAFT | CONFIRMED | CANCELLED"
        uuid customer_id FK
        decimal subtotal
        decimal tax_rate
        decimal tax_amount
        decimal total
        timestamptz confirmed_at
    }
    ORDER_ITEM {
        uuid id PK
        uuid order_id FK
        uuid product_id FK
        int quantity "CHECK > 0"
        decimal unit_price "price snapshot"
        decimal line_total
    }
```

Database-level guarantees added in the initial migration
(`backend/prisma/migrations/*_init/migration.sql`):

- `inventory_movements_immutable` trigger rejects every `UPDATE` and `DELETE` on the audit trail.
- `CHECK` constraints for non-negative stock, prices and thresholds, positive order quantities and
  movement consistency.
- `order_number_seq` and `invoice_number_seq` sequences for concurrency-safe document numbers.

## REST API

Base URL: `/api/v1`. All endpoints except `health` and `auth/login` require
`Authorization: Bearer <token>`. Errors share one shape:
`{ "error": { "code": "INSUFFICIENT_STOCK", "message": "…", "details": { … } } }`.

| Method | Endpoint | Roles | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | public | Liveness probe |
| `POST` | `/auth/login` | public | Exchange credentials for a JWT |
| `GET` | `/auth/me` | any | Current user profile |
| `GET` | `/dashboard/summary` | any | KPIs, revenue series, alerts, recent activity |
| `GET` | `/categories` | any | Categories with active product counts |
| `POST` | `/categories` | ADMIN, WAREHOUSE_MANAGER | Create a category |
| `GET` | `/products` | any | Paginated catalog (`search`, `categoryId`, `lowStock`, `includeInactive`, `page`, `pageSize`) |
| `GET` | `/products/:id` | any | Product detail |
| `POST` | `/products` | ADMIN, WAREHOUSE_MANAGER | Create product (optional `initialStock` recorded as `IN`) |
| `PATCH` | `/products/:id` | ADMIN, WAREHOUSE_MANAGER | Update name, category, price, threshold (never stock) |
| `DELETE` | `/products/:id` | ADMIN | Soft delete (deactivate) |
| `GET` | `/alerts/low-stock` | any | Products at or below threshold, with deficit and reorder suggestion |
| `GET` | `/inventory/movements` | any | Audit trail (`productId`, `type`, `from`, `to`, `page`, `pageSize`) |
| `POST` | `/inventory/movements` | ADMIN, WAREHOUSE_MANAGER | Register `IN` / `OUT` (`quantity`) or `ADJUSTMENT` (`countedStock`) |
| `GET` | `/customers` | any | Customer directory (`search`) |
| `POST` | `/customers` | ADMIN, SALES | Create a customer |
| `GET` | `/orders` | any | Paginated orders (`status`, `customerId`, `search`) |
| `GET` | `/orders/:id` | any | Order with lines and totals |
| `POST` | `/orders` | ADMIN, SALES | Create a draft order |
| `POST` | `/orders/:id/confirm` | ADMIN, SALES | **ACID confirmation** (409 with shortages on failure) |
| `POST` | `/orders/:id/cancel` | ADMIN, SALES | Cancel a draft |
| `GET` | `/orders/:id/invoice` | any | Download the PDF invoice of a confirmed order |

Example:

```bash
TOKEN=$(curl -s localhost:4000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"sales@nexus-erp.dev","password":"Sales123!"}' | jq -r .accessToken)

curl -s localhost:4000/api/v1/alerts/low-stock -H "Authorization: Bearer $TOKEN" | jq '.data[0]'
```

## Testing

The backend suite runs against a **real PostgreSQL database** (`nexus_erp_test`, created by the
Compose init script) because row locks, triggers and constraints cannot be faithfully mocked.

```bash
docker compose up -d db          # PostgreSQL on localhost:5433
cd backend
npm ci
npm test                         # migrates the test DB, then runs Vitest + Supertest
```

| Suite | What it proves |
| --- | --- |
| `integration/orders.test.ts` | Server-side pricing, successful confirmation, **full rollback** when any line is short, **no overselling under 8 concurrent confirmations**, single confirmation per order, PDF invoice, cancellation rules, RBAC |
| `integration/inventory.test.ts` | Audited movements, overdraft rejection, adjustments, no lost updates under 10 parallel receipts, DB-enforced append-only log |
| `integration/catalog.test.ts` | Search and pagination, opening balance as `IN`, SKU uniqueness, stock not editable, RBAC, alert ordering, dashboard consistency |
| `integration/auth.test.ts` | Login, generic credential errors, token validation |
| `integration/demoReset.test.ts` | Demo reset discards visitor changes, is atomic, keeps sessions valid and only accepts the scheduler secret |
| `unit/OrderService.test.ts` | Confirmation logic with in-memory fakes (no database) |
| `unit/money.test.ts` | Cent-exact totals and document numbering |
| `unit/pooledUrl.test.ts` | Connection settings for pooled serverless databases |

The **CI pipeline** (`.github/workflows/ci.yml`) runs format check, lint, type check, the full test
suite against a PostgreSQL service container and production builds for both apps, then builds the
Docker images.

## Local development

Development happens on Linux/WSL2 with Node.js 22 (`.nvmrc`) and LF line endings
(`.gitattributes`).

```bash
nvm use                                   # Node.js 22
docker compose up -d db                   # only PostgreSQL

cd backend
cp .env.example .env
npm ci
npx prisma migrate deploy
npm run db:seed                           # resets and reloads the demo data
npm run dev                               # http://localhost:4000

cd ../frontend
npm ci
npm run dev                               # http://localhost:5173 (proxies /api to :4000)
```

Useful scripts (backend): `lint`, `typecheck`, `test`, `format`, `prisma:migrate`, `db:seed`,
and `npx tsx scripts/render-sample-invoice.ts` to render the latest invoice to a local PDF.

## Public demo on Vercel

The repository deploys as a **single Vercel project**: the SPA is served as static files and the
same Express app runs as one Node.js function (`api/index.js`), backed by a managed PostgreSQL
database. Docker Compose is not involved. Everything is configured in `vercel.json`.

1. Import the repository in Vercel, keep the root directory and set the **Application Preset** to
   **Other** (not the suggested *Services*). The first deployment fails because there is no
   database yet.
2. In **Storage**, create a **Neon** database in Frankfurt (the function runs in `fra1`) and
   connect it to the project without a prefix. This provides `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED`.
3. In **Settings → Environment Variables**, add for Production two different random values
   (for example from `openssl rand -hex 32`):

   | Variable | Purpose |
   | --- | --- |
   | `JWT_SECRET` | Signs access tokens |
   | `CRON_SECRET` | Authenticates the scheduled demo reset |

4. Redeploy. Production builds apply pending migrations and seed the database if it is empty
   (`scripts/vercel-build.sh`).

Because the demo credentials are public, a daily Vercel Cron job calls
`GET /api/v1/internal/demo-reset`, which discards visitor changes and reloads the demo data in one
transaction. The endpoint **wipes all data**, so it only exists when `CRON_SECRET` is set: leave it
unset in any deployment holding real information.

## Project structure

```text
.
├── backend/
│   ├── prisma/                 # schema, migrations (with trigger & constraints), seed entry
│   ├── src/
│   │   ├── domain/             # entities, domain errors, money rules, repository ports
│   │   ├── application/        # use-case services, Zod DTOs, security/invoice ports
│   │   ├── infrastructure/     # Prisma repositories, transaction manager, PDFKit, JWT, bcrypt, seed
│   │   ├── interfaces/http/    # routes, controllers, auth/RBAC and error middlewares
│   │   ├── container.ts        # composition root (dependency injection)
│   │   ├── app.ts              # Express app factory (no side effects, test friendly)
│   │   ├── serverless.ts       # Vercel entry point (reuses the Express app)
│   │   └── server.ts           # bootstrap, optional seeding, graceful shutdown
│   └── tests/                  # unit + integration suites
├── frontend/
│   └── src/
│       ├── api/                # typed client and endpoint wrappers
│       ├── auth/               # session provider, guards
│       ├── components/         # UI kit, layout, dialogs
│       └── pages/              # dashboard, products, alerts, movements, orders
├── api/index.js                # Vercel function wrapper
├── docker/postgres/init/       # creates the test database
├── scripts/                    # Node version wrapper, Vercel build
├── docker-compose.yml
├── vercel.json
└── .github/workflows/ci.yml
```

## Engineering decisions

- **Prisma + raw SQL where it matters.** Prisma handles CRUD and typing; locking, sequences and
  aggregates use parameterized `$queryRaw` so the critical SQL is explicit and reviewable.
- **Money in integer cents** for calculations, `NUMERIC(12,2)` in storage — no floating-point drift.
- **Prices are snapshotted** on order lines, so later catalog price changes never alter existing
  orders or invoices.
- **Stock is reserved on confirmation, not on drafting.** Drafts never block inventory; the
  confirmation transaction is the single source of truth.
- **Validated configuration.** Environment variables are parsed with Zod at boot; the process
  refuses to start with an invalid configuration.
- **Consistent errors.** One centralized handler maps domain errors, validation errors and Prisma
  errors to stable codes (`INSUFFICIENT_STOCK`, `ORDER_NOT_CONFIRMABLE`, `VALIDATION_ERROR`, …).
- **Documentation in code.** Services, ports, repositories and endpoints carry TSDoc blocks
  (`@description`, `@param`, `@returns`, `@throws`).

---

Built as a portfolio project. All companies, people and data in the seed are fictional.
