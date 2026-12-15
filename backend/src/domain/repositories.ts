import type {
  Category,
  Customer,
  InventoryMovement,
  MovementType,
  Order,
  OrderStatus,
  OrderSummary,
  Product,
  User,
} from './entities';

/**
 * Repository contracts (ports). Application services depend on these
 * abstractions; concrete Prisma adapters live in the infrastructure layer.
 */

/** Page request shared by list queries. */
export interface PageRequest {
  page: number;
  pageSize: number;
}

/** A page of results together with the total number of matches. */
export interface Paginated<T> {
  items: T[];
  total: number;
}

/** Read access to user accounts. */
export interface UserRepository {
  /**
   * @param email - Case-insensitive e-mail address.
   * @returns The matching user or `null`.
   */
  findByEmail(email: string): Promise<User | null>;

  /**
   * @param id - User identifier.
   * @returns The matching user or `null`.
   */
  findById(id: string): Promise<User | null>;
}

/** Persistence of product categories. */
export interface CategoryRepository {
  /** @returns Every category ordered by name, with product counts. */
  findAll(): Promise<Category[]>;
  /** @param id - Category identifier. @returns The category or `null`. */
  findById(id: string): Promise<Category | null>;
  /** @param data - New category fields. @returns The created category. */
  create(data: { name: string; description: string | null }): Promise<Category>;
}

/** Filters accepted when listing products. */
export interface ProductFilter extends PageRequest {
  search?: string;
  categoryId?: string;
  lowStockOnly?: boolean;
  includeInactive?: boolean;
}

/** Mutable product fields (stock is excluded on purpose: it only changes through movements). */
export interface ProductUpdateData {
  name?: string;
  description?: string | null;
  categoryId?: string;
  unitPrice?: number;
  minStockThreshold?: number;
  isActive?: boolean;
}

/** Persistence of catalog products. */
export interface ProductRepository {
  /** @param filter - Search, category, low-stock and paging options. */
  findMany(filter: ProductFilter): Promise<Paginated<Product>>;
  /** @param id - Product identifier. @returns The product or `null`. */
  findById(id: string): Promise<Product | null>;
  /** @param ids - Product identifiers. @returns Matching products (missing ids are omitted). */
  findByIds(ids: string[]): Promise<Product[]>;
  /** @param id - Product identifier. @param data - Fields to change. @returns The updated product. */
  update(id: string, data: ProductUpdateData): Promise<Product>;
  /** @returns Active products whose stock is at or below their threshold, most critical first. */
  findLowStock(): Promise<Product[]>;
}

/** Filters accepted when listing inventory movements. */
export interface MovementFilter extends PageRequest {
  productId?: string;
  type?: MovementType;
  from?: Date;
  to?: Date;
}

/** Read access to the append-only inventory audit trail. */
export interface MovementRepository {
  /** @param filter - Product, type, date range and paging options. */
  findMany(filter: MovementFilter): Promise<Paginated<InventoryMovement>>;
}

/** Persistence of customers. */
export interface CustomerRepository {
  /** @param search - Optional name/e-mail fragment. */
  findAll(search?: string): Promise<Customer[]>;
  /** @param id - Customer identifier. */
  findById(id: string): Promise<Customer | null>;
  /** @param data - New customer fields. */
  create(data: Omit<Customer, 'id' | 'createdAt'>): Promise<Customer>;
}

/** Filters accepted when listing orders. */
export interface OrderFilter extends PageRequest {
  status?: OrderStatus;
  customerId?: string;
  search?: string;
}

/** Fully priced order ready to be persisted as a draft. */
export interface NewOrderData {
  customerId: string;
  createdById: string;
  notes: string | null;
  taxRate: number;
  subtotal: number;
  taxAmount: number;
  total: number;
  items: { productId: string; quantity: number; unitPrice: number; lineTotal: number }[];
}

/** Persistence of customer orders. */
export interface OrderRepository {
  /** @param filter - Status, customer, search and paging options. */
  findMany(filter: OrderFilter): Promise<Paginated<OrderSummary>>;
  /** @param id - Order identifier. @returns The full order or `null`. */
  findById(id: string): Promise<Order | null>;
  /**
   * @param data - Priced order.
   * @returns The created draft order with a newly allocated order number.
   */
  createDraft(data: NewOrderData): Promise<Order>;
  /**
   * @description Atomically moves a `DRAFT` order to `CANCELLED`.
   * @param id - Order identifier.
   * @returns `true` if the order was cancelled, `false` if it was not a draft.
   */
  cancelDraft(id: string): Promise<boolean>;
}

/** Aggregated KPIs for the dashboard. */
export interface DashboardSummary {
  activeProducts: number;
  totalUnits: number;
  inventoryValue: number;
  lowStockCount: number;
  outOfStockCount: number;
  draftOrders: number;
  confirmedOrdersLast30Days: number;
  revenueLast30Days: number;
  revenueByDay: { date: string; revenue: number; orders: number }[];
  stockValueByCategory: { category: string; units: number; value: number }[];
  topProducts: {
    productId: string;
    sku: string;
    name: string;
    unitsSold: number;
    revenue: number;
  }[];
}

/** Read-only reporting queries. */
export interface ReportingRepository {
  /**
   * @param now - Reference date for rolling windows.
   * @param days - Size of the revenue time series window.
   */
  getDashboardSummary(now: Date, days: number): Promise<DashboardSummary>;
}

// ---------------------------------------------------------------------------
// Transactional unit of work
// ---------------------------------------------------------------------------

/** Product row locked with `SELECT ... FOR UPDATE`. */
export interface LockedProduct {
  id: string;
  sku: string;
  name: string;
  currentStock: number;
  isActive: boolean;
}

/** Order row locked with `SELECT ... FOR UPDATE`, including its lines. */
export interface LockedOrder {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  items: { productId: string; quantity: number }[];
}

/** Movement to append to the audit trail. */
export interface NewMovement {
  productId: string;
  type: MovementType;
  quantity: number;
  previousStock: number;
  resultingStock: number;
  reason: string;
  userId: string;
  orderId?: string;
}

/** New product inserted inside a transaction. */
export interface NewProductData {
  sku: string;
  name: string;
  description: string | null;
  categoryId: string;
  unitPrice: number;
  minStockThreshold: number;
}

/**
 * Operations available inside a single ACID database transaction. Every
 * method runs on the same connection; throwing from the unit of work rolls
 * back everything performed through this context.
 */
export interface TransactionContext {
  /**
   * @description Locks product rows in a deterministic order (by id) to prevent
   * lost updates and deadlocks between concurrent transactions.
   * @param ids - Product identifiers.
   * @returns The locked rows (missing ids are omitted).
   */
  lockProducts(ids: string[]): Promise<LockedProduct[]>;
  /** @param id - Order identifier. @returns The locked order or `null`. */
  lockOrder(id: string): Promise<LockedOrder | null>;
  /** @param id - Product identifier. @param stock - New absolute stock level. */
  setProductStock(id: string, stock: number): Promise<void>;
  /** @param movement - Movement to append. */
  recordMovement(movement: NewMovement): Promise<void>;
  /** @param data - Product fields. @returns The new product identifier. */
  insertProduct(data: NewProductData): Promise<string>;
  /** @param issuedAt - Issue date. @returns The next invoice number, e.g. `INV-2026-000042`. */
  nextInvoiceNumber(issuedAt: Date): Promise<string>;
  /** @description Marks an order as `CONFIRMED` and stamps the invoice number. */
  markOrderConfirmed(
    id: string,
    data: { invoiceNumber: string; confirmedById: string; confirmedAt: Date },
  ): Promise<void>;
}

/** Runs units of work inside database transactions. */
export interface TransactionManager {
  /**
   * @param work - Callback receiving a transactional context.
   * @returns The callback result once the transaction commits.
   * @throws Re-throws any error from `work` after rolling back.
   */
  run<T>(work: (ctx: TransactionContext) => Promise<T>): Promise<T>;
}
