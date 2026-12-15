import type { Prisma } from '@prisma/client';
import {
  isLowStock,
  type Customer,
  type InventoryMovement,
  type Order,
  type OrderSummary,
  type Product,
} from '../../domain/entities';

/**
 * Prisma include/select shapes and record-to-entity mappers shared by the
 * Prisma repositories. Keeping them in one place guarantees every query
 * returns the exact fields the mappers need.
 */

/** Converts a Prisma Decimal into a JavaScript number (safe for 2-decimal money). */
export const decimalToNumber = (value: Prisma.Decimal): number => Number(value.toString());

export const productInclude = {
  category: { select: { name: true } },
} satisfies Prisma.ProductInclude;
type ProductRecord = Prisma.ProductGetPayload<{ include: typeof productInclude }>;

/** @param record - Product with its category. @returns The domain product. */
export function toProduct(record: ProductRecord): Product {
  return {
    id: record.id,
    sku: record.sku,
    name: record.name,
    description: record.description,
    categoryId: record.categoryId,
    categoryName: record.category.name,
    unitPrice: decimalToNumber(record.unitPrice),
    currentStock: record.currentStock,
    minStockThreshold: record.minStockThreshold,
    isActive: record.isActive,
    isLowStock: isLowStock(record.currentStock, record.minStockThreshold),
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export const movementInclude = {
  product: { select: { sku: true, name: true } },
  user: { select: { fullName: true } },
  order: { select: { orderNumber: true } },
} satisfies Prisma.InventoryMovementInclude;
type MovementRecord = Prisma.InventoryMovementGetPayload<{ include: typeof movementInclude }>;

/** @param record - Movement with relations. @returns The domain movement. */
export function toMovement(record: MovementRecord): InventoryMovement {
  return {
    id: record.id,
    productId: record.productId,
    productSku: record.product.sku,
    productName: record.product.name,
    type: record.type,
    quantity: record.quantity,
    previousStock: record.previousStock,
    resultingStock: record.resultingStock,
    reason: record.reason,
    userId: record.userId,
    userName: record.user.fullName,
    orderId: record.orderId,
    orderNumber: record.order?.orderNumber ?? null,
    createdAt: record.createdAt,
  };
}

/** @param record - Prisma customer. @returns The domain customer. */
export function toCustomer(record: Prisma.CustomerGetPayload<object>): Customer {
  return {
    id: record.id,
    name: record.name,
    email: record.email,
    taxId: record.taxId,
    phone: record.phone,
    address: record.address,
    createdAt: record.createdAt,
  };
}

const userRef = { select: { id: true, fullName: true } } as const;

export const orderInclude = {
  customer: true,
  createdBy: userRef,
  confirmedBy: userRef,
  items: {
    include: { product: { select: { sku: true, name: true } } },
    orderBy: { product: { name: 'asc' } },
  },
} satisfies Prisma.OrderInclude;
type OrderRecord = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

/** @param record - Order with relations. @returns The domain order. */
export function toOrder(record: OrderRecord): Order {
  return {
    id: record.id,
    orderNumber: record.orderNumber,
    invoiceNumber: record.invoiceNumber,
    status: record.status,
    customer: toCustomer(record.customer),
    items: record.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      productSku: item.product.sku,
      productName: item.product.name,
      quantity: item.quantity,
      unitPrice: decimalToNumber(item.unitPrice),
      lineTotal: decimalToNumber(item.lineTotal),
    })),
    notes: record.notes,
    subtotal: decimalToNumber(record.subtotal),
    taxRate: decimalToNumber(record.taxRate),
    taxAmount: decimalToNumber(record.taxAmount),
    total: decimalToNumber(record.total),
    createdBy: record.createdBy,
    confirmedBy: record.confirmedBy,
    confirmedAt: record.confirmedAt,
    cancelledAt: record.cancelledAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export const orderSummaryInclude = {
  customer: { select: { id: true, name: true } },
  createdBy: userRef,
  _count: { select: { items: true } },
} satisfies Prisma.OrderInclude;
type OrderSummaryRecord = Prisma.OrderGetPayload<{ include: typeof orderSummaryInclude }>;

/** @param record - Order with summary relations. @returns The order summary. */
export function toOrderSummary(record: OrderSummaryRecord): OrderSummary {
  return {
    id: record.id,
    orderNumber: record.orderNumber,
    invoiceNumber: record.invoiceNumber,
    status: record.status,
    customer: record.customer,
    itemCount: record._count.items,
    notes: record.notes,
    subtotal: decimalToNumber(record.subtotal),
    taxRate: decimalToNumber(record.taxRate),
    taxAmount: decimalToNumber(record.taxAmount),
    total: decimalToNumber(record.total),
    createdBy: record.createdBy,
    confirmedAt: record.confirmedAt,
    cancelledAt: record.cancelledAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}
