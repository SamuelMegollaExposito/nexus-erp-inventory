# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project adheres to
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.2.0] - 2027-01-01

### Added

- Stock rack on the overview: every product drawn as cartons relative to its reorder point.
- Original category illustrations, used in the catalog, the alerts and the sign-in screen.

### Changed

- New visual identity: solder-mask green and antistatic pink, Sofia Sans type (self-hosted),
  tabbed navigation, ledger-style tables and a new logo. PDF invoices use the same colors.
- Demo accounts sign in with one click.

### Removed

- `lucide-react` dependency; the interface uses text labels and its own drawings.

## [1.1.0] - 2026-12-25

### Added

- Vercel deployment: static SPA plus the Express API as a serverless function, with migrations
  and first-time seeding on production builds.
- Daily scheduled demo reset (`GET /api/v1/internal/demo-reset`), enabled only when `CRON_SECRET`
  is set.
- `--if-empty` flag for `npm run db:seed`.

### Changed

- Reseeding is atomic: a failed seed keeps the previous data. Demo users have stable ids, so
  sessions survive a reset.

## [1.0.0] - 2026-12-15

### Added

- GitHub Actions pipeline: format check, lint, type check, integration tests against a
  PostgreSQL service container, production builds and Docker image builds.
- Portfolio README with architecture, transaction and entity-relationship diagrams, API
  reference and testing guide.

## [0.3.0] - 2026-12-15

### Added

- React dashboard with KPIs, revenue chart, stock value by category and recent activity.
- Catalog management, replenishment alerts and inventory movement views.
- Order workflow: drafting, ACID confirmation with shortage feedback, cancellation and PDF download.
- Nginx container serving the SPA and proxying the API.

## [0.2.0] - 2026-12-15

### Added

- REST API for categories, products, low-stock alerts, inventory movements, customers and orders.
- ACID order confirmation with `SELECT ... FOR UPDATE` row locking and full rollback.
- PDF invoices with sequential invoice numbers.
- Dashboard summary endpoint.
- Integration tests for rollback, concurrency, audit immutability and RBAC.

## [0.1.0] - 2026-12-15

### Added

- Monorepo with Docker Compose (PostgreSQL, backend).
- Prisma schema and initial migration with sequences, CHECK constraints and an append-only
  trigger on the inventory audit trail.
- Deterministic demo seed.
- JWT authentication with role-based access control.

[Unreleased]: ../../compare/v1.2.0...HEAD
[1.2.0]: ../../compare/v1.1.0...v1.2.0
[1.1.0]: ../../compare/v1.0.0...v1.1.0
[1.0.0]: ../../compare/v0.3.0...v1.0.0
[0.3.0]: ../../compare/v0.2.0...v0.3.0
[0.2.0]: ../../compare/v0.1.0...v0.2.0
[0.1.0]: ../../releases/tag/v0.1.0
