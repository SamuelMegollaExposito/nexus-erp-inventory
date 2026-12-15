/**
 * Domain entities. They are plain, persistence-agnostic data structures: the
 * infrastructure layer maps ORM records into these shapes so services never
 * depend on Prisma types.
 */

/** Roles supported by the role-based access control model. */
export const ROLES = ['ADMIN', 'WAREHOUSE_MANAGER', 'SALES'] as const;
/** A user role. */
export type Role = (typeof ROLES)[number];

/** A user account, including its password hash (never expose it over HTTP). */
export interface User {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  isActive: boolean;
  passwordHash: string;
  createdAt: Date;
}

/** A user safe to serialize in API responses. */
export type PublicUser = Omit<User, 'passwordHash'>;

/**
 * @description Removes sensitive fields from a user.
 * @param user - Full user entity.
 * @returns The user without its password hash.
 */
export function toPublicUser(user: User): PublicUser {
  const { passwordHash: _passwordHash, ...rest } = user;
  return rest;
}

/** Identity attached to every authenticated request. */
export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  role: Role;
}

/** Inventory movement types recorded in the audit trail. */
export const MOVEMENT_TYPES = ['IN', 'OUT', 'ADJUSTMENT', 'ORDER_DEDUCTION'] as const;
/** An inventory movement type. */
export type MovementType = (typeof MOVEMENT_TYPES)[number];

/** Lifecycle states of a customer order. */
export const ORDER_STATUSES = ['DRAFT', 'CONFIRMED', 'CANCELLED'] as const;
/** An order status. */
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Product category. */
export interface Category {
  id: string;
  name: string;
  description: string | null;
  productCount: number;
}

/** Catalog product with its live stock level. */
export interface Product {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  categoryId: string;
  categoryName: string;
  unitPrice: number;
  currentStock: number;
  minStockThreshold: number;
  isActive: boolean;
  /** `true` when `currentStock <= minStockThreshold`. */
  isLowStock: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * @description Replenishment rule: a product needs restocking when its stock
 * is at or below its minimum threshold.
 * @param stock - Current units on hand.
 * @param threshold - Minimum stock threshold.
 * @returns Whether the product should raise a replenishment alert.
 */
export function isLowStock(stock: number, threshold: number): boolean {
  return stock <= threshold;
}

/** Immutable audit record of a stock change. */
export interface InventoryMovement {
  id: string;
  productId: string;
  productSku: string;
  productName: string;
  type: MovementType;
  /** Signed delta applied to the stock. */
  quantity: number;
  previousStock: number;
  resultingStock: number;
  reason: string;
  userId: string;
  userName: string;
  orderId: string | null;
  orderNumber: string | null;
  createdAt: Date;
}

/** B2B customer. */
export interface Customer {
  id: string;
  name: string;
  email: string;
  taxId: string | null;
  phone: string | null;
  address: string | null;
  createdAt: Date;
}

/** A priced line of an order. */
export interface OrderItem {
  id: string;
  productId: string;
  productSku: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

/** Customer order, including its lines and computed totals. */
export interface Order {
  id: string;
  orderNumber: string;
  invoiceNumber: string | null;
  status: OrderStatus;
  customer: Customer;
  items: OrderItem[];
  notes: string | null;
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  createdBy: { id: string; fullName: string };
  confirmedBy: { id: string; fullName: string } | null;
  confirmedAt: Date | null;
  cancelledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Lightweight order projection for list views. */
export type OrderSummary = Omit<Order, 'items' | 'customer' | 'confirmedBy'> & {
  customer: Pick<Customer, 'id' | 'name'>;
  itemCount: number;
};
