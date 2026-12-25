import type { PrismaClient } from '@prisma/client';
import type { DemoDataResetter } from './application/ports/demo';
import type { InvoiceRenderer } from './application/ports/invoice';
import type { PasswordHasher, TokenService } from './application/ports/security';
import { AuthService } from './application/services/AuthService';
import { CatalogService } from './application/services/CatalogService';
import { CustomerService } from './application/services/CustomerService';
import { DashboardService } from './application/services/DashboardService';
import { InventoryService } from './application/services/InventoryService';
import { InvoiceService } from './application/services/InvoiceService';
import { OrderService } from './application/services/OrderService';
import type { Env } from './config/env';
import { SeedDemoDataResetter } from './infrastructure/database/SeedDemoDataResetter';
import { PdfKitInvoiceRenderer } from './infrastructure/pdf/PdfKitInvoiceRenderer';
import {
  PrismaCategoryRepository,
  PrismaProductRepository,
} from './infrastructure/repositories/PrismaCatalogRepositories';
import { PrismaMovementRepository } from './infrastructure/repositories/PrismaMovementRepository';
import { PrismaReportingRepository } from './infrastructure/repositories/PrismaReportingRepository';
import {
  PrismaCustomerRepository,
  PrismaOrderRepository,
} from './infrastructure/repositories/PrismaSalesRepositories';
import { PrismaTransactionManager } from './infrastructure/repositories/PrismaTransactionManager';
import { PrismaUserRepository } from './infrastructure/repositories/PrismaUserRepository';
import { BcryptPasswordHasher } from './infrastructure/security/BcryptPasswordHasher';
import { JwtTokenService } from './infrastructure/security/JwtTokenService';

/** Every long-lived dependency of the API, wired once at startup. */
export interface Container {
  env: Env;
  prisma: PrismaClient;
  tokenService: TokenService;
  passwordHasher: PasswordHasher;
  invoiceRenderer: InvoiceRenderer;
  authService: AuthService;
  catalogService: CatalogService;
  inventoryService: InventoryService;
  customerService: CustomerService;
  orderService: OrderService;
  invoiceService: InvoiceService;
  dashboardService: DashboardService;
  demoDataResetter: DemoDataResetter;
}

/**
 * @description Composition root: instantiates adapters and injects them into
 * application services (manual dependency injection, no framework magic).
 * @param env - Validated configuration.
 * @param prisma - Prisma client.
 * @returns The populated container.
 */
export function createContainer(env: Env, prisma: PrismaClient): Container {
  const tokenService = new JwtTokenService(env.JWT_SECRET, env.JWT_EXPIRES_IN);
  const passwordHasher = new BcryptPasswordHasher();
  const invoiceRenderer = new PdfKitInvoiceRenderer();

  const users = new PrismaUserRepository(prisma);
  const categories = new PrismaCategoryRepository(prisma);
  const products = new PrismaProductRepository(prisma);
  const movements = new PrismaMovementRepository(prisma);
  const customers = new PrismaCustomerRepository(prisma);
  const orders = new PrismaOrderRepository(prisma);
  const reporting = new PrismaReportingRepository(prisma);
  const transactions = new PrismaTransactionManager(prisma);

  const orderService = new OrderService(orders, products, customers, transactions, env.TAX_RATE);

  return {
    env,
    prisma,
    tokenService,
    passwordHasher,
    invoiceRenderer,
    authService: new AuthService(users, passwordHasher, tokenService),
    catalogService: new CatalogService(categories, products, transactions),
    inventoryService: new InventoryService(movements, transactions),
    customerService: new CustomerService(customers),
    orderService,
    invoiceService: new InvoiceService(orderService, invoiceRenderer, {
      name: env.COMPANY_NAME,
      address: env.COMPANY_ADDRESS,
      taxId: env.COMPANY_TAX_ID,
      email: env.COMPANY_EMAIL,
      currency: env.CURRENCY,
    }),
    dashboardService: new DashboardService(reporting, products, movements),
    demoDataResetter: new SeedDemoDataResetter(prisma, env.TAX_RATE),
  };
}
