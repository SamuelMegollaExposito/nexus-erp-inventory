import { Router } from 'express';
import type { Container } from '../../container';
import { asyncHandler } from './asyncHandler';
import { AuthController } from './controllers/AuthController';
import { CatalogController } from './controllers/CatalogController';
import { DashboardController } from './controllers/DashboardController';
import { DemoController } from './controllers/DemoController';
import { InventoryController } from './controllers/InventoryController';
import { SalesController } from './controllers/SalesController';
import { authenticate, authorize } from './middlewares/auth';
import { requireCronSecret } from './middlewares/cronSecret';

/**
 * @description Builds the versioned API router (`/api/v1`).
 *
 * Access matrix:
 * | Capability                         | ADMIN | WAREHOUSE_MANAGER | SALES |
 * |------------------------------------|:-----:|:-----------------:|:-----:|
 * | Read catalog, alerts, movements    |   ✔   |         ✔         |   ✔   |
 * | Manage categories / products       |   ✔   |         ✔         |       |
 * | Deactivate products                |   ✔   |                   |       |
 * | Register stock movements           |   ✔   |         ✔         |       |
 * | Read customers / orders / invoices |   ✔   |         ✔         |   ✔   |
 * | Create customers, create/confirm/cancel orders | ✔ |           |   ✔   |
 *
 * @param container - Composition root with every service instance.
 * @returns Configured Express router.
 */
export function buildApiRouter(container: Container): Router {
  const router = Router();
  const requireAuth = authenticate(container.tokenService);
  const catalogManagers = authorize('ADMIN', 'WAREHOUSE_MANAGER');
  const salesTeam = authorize('ADMIN', 'SALES');
  const adminOnly = authorize('ADMIN');

  const auth = new AuthController(container.authService);
  const catalog = new CatalogController(container.catalogService);
  const inventory = new InventoryController(container.inventoryService);
  const sales = new SalesController(
    container.customerService,
    container.orderService,
    container.invoiceService,
  );
  const dashboard = new DashboardController(container.dashboardService);

  router.get('/health', (_req, res) => {
    res.json({ status: 'ok', uptimeSeconds: Math.round(process.uptime()) });
  });

  // Authentication
  router.post('/auth/login', asyncHandler(auth.login));
  router.get('/auth/me', requireAuth, asyncHandler(auth.me));

  // Public demo maintenance: destructive, so it only exists when explicitly configured.
  if (container.env.CRON_SECRET) {
    const demo = new DemoController(container.demoDataResetter);
    router.get(
      '/internal/demo-reset',
      requireCronSecret(container.env.CRON_SECRET),
      asyncHandler(demo.reset),
    );
  }

  // Everything below requires a valid token.
  router.use(requireAuth);

  // Dashboard
  router.get('/dashboard/summary', asyncHandler(dashboard.summary));

  // Catalog
  router.get('/categories', asyncHandler(catalog.listCategories));
  router.post('/categories', catalogManagers, asyncHandler(catalog.createCategory));
  router.get('/products', asyncHandler(catalog.listProducts));
  router.get('/products/:id', asyncHandler(catalog.getProduct));
  router.post('/products', catalogManagers, asyncHandler(catalog.createProduct));
  router.patch('/products/:id', catalogManagers, asyncHandler(catalog.updateProduct));
  router.delete('/products/:id', adminOnly, asyncHandler(catalog.deactivateProduct));
  router.get('/alerts/low-stock', asyncHandler(catalog.lowStock));

  // Inventory audit trail
  router.get('/inventory/movements', asyncHandler(inventory.listMovements));
  router.post('/inventory/movements', catalogManagers, asyncHandler(inventory.createMovement));

  // Customers & orders
  router.get('/customers', asyncHandler(sales.listCustomers));
  router.post('/customers', salesTeam, asyncHandler(sales.createCustomer));
  router.get('/orders', asyncHandler(sales.listOrders));
  router.get('/orders/:id', asyncHandler(sales.getOrder));
  router.post('/orders', salesTeam, asyncHandler(sales.createOrder));
  router.post('/orders/:id/confirm', salesTeam, asyncHandler(sales.confirmOrder));
  router.post('/orders/:id/cancel', salesTeam, asyncHandler(sales.cancelOrder));
  router.get('/orders/:id/invoice', asyncHandler(sales.downloadInvoice));

  return router;
}
