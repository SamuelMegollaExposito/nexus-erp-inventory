# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project adheres to
[Semantic Versioning](https://semver.org/).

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

[1.0.0]: ../../compare/v0.3.0...v1.0.0
[0.3.0]: ../../compare/v0.2.0...v0.3.0
[0.2.0]: ../../compare/v0.1.0...v0.2.0
[0.1.0]: ../../releases/tag/v0.1.0
