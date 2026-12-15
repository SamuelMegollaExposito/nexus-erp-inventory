/** API contracts mirrored from the backend (`/api/v1`). Dates arrive as ISO strings. */

export type Role = 'ADMIN' | 'WAREHOUSE_MANAGER' | 'SALES';
export type MovementType = 'IN' | 'OUT' | 'ADJUSTMENT' | 'ORDER_DEDUCTION';
export type OrderStatus = 'DRAFT' | 'CONFIRMED' | 'CANCELLED';

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
}

export interface LoginResponse {
  accessToken: string;
  tokenType: 'Bearer';
  user: User;
}

export interface Paginated<T> {
  data: T[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
}

export interface Category {
  id: string;
  name: string;
  description: string | null;
  productCount: number;
}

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
  isLowStock: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LowStockAlert extends Product {
  deficit: number;
  suggestedReorderQuantity: number;
}

export interface InventoryMovement {
  id: string;
  productId: string;
  productSku: string;
  productName: string;
  type: MovementType;
  quantity: number;
  previousStock: number;
  resultingStock: number;
  reason: string;
  userId: string;
  userName: string;
  orderId: string | null;
  orderNumber: string | null;
  createdAt: string;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  taxId: string | null;
  phone: string | null;
  address: string | null;
  createdAt: string;
}

export interface OrderItem {
  id: string;
  productId: string;
  productSku: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

interface OrderBase {
  id: string;
  orderNumber: string;
  invoiceNumber: string | null;
  status: OrderStatus;
  notes: string | null;
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  createdBy: { id: string; fullName: string };
  confirmedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Order extends OrderBase {
  customer: Customer;
  items: OrderItem[];
  confirmedBy: { id: string; fullName: string } | null;
}

export interface OrderSummary extends OrderBase {
  customer: { id: string; name: string };
  itemCount: number;
}

export interface DashboardSummary {
  kpis: {
    activeProducts: number;
    totalUnits: number;
    inventoryValue: number;
    lowStockCount: number;
    outOfStockCount: number;
    draftOrders: number;
    confirmedOrdersLast30Days: number;
    revenueLast30Days: number;
  };
  revenueByDay: { date: string; revenue: number; orders: number }[];
  stockValueByCategory: { category: string; units: number; value: number }[];
  topProducts: {
    productId: string;
    sku: string;
    name: string;
    unitsSold: number;
    revenue: number;
  }[];
  lowStock: Product[];
  recentMovements: InventoryMovement[];
}

export interface StockShortage {
  productId: string;
  sku: string;
  name: string;
  requested: number;
  available: number;
}

export interface ApiErrorBody {
  error: { code: string; message: string; details?: unknown };
}
