import { apiRequest, downloadFile, toQuery } from './client';
import type {
  Category,
  Customer,
  DashboardSummary,
  InventoryMovement,
  LoginResponse,
  LowStockAlert,
  MovementType,
  Order,
  OrderStatus,
  OrderSummary,
  Paginated,
  Product,
  User,
} from './types';

/** Typed wrappers around every REST endpoint used by the UI. */

export const authApi = {
  login: (email: string, password: string) =>
    apiRequest<LoginResponse>('/auth/login', { method: 'POST', json: { email, password } }),
  me: () => apiRequest<User>('/auth/me'),
};

export const dashboardApi = {
  summary: () => apiRequest<DashboardSummary>('/dashboard/summary'),
};

export interface ProductListParams {
  search?: string;
  categoryId?: string;
  lowStock?: boolean;
  includeInactive?: boolean;
  page?: number;
  pageSize?: number;
}

export interface ProductPayload {
  sku: string;
  name: string;
  description: string | null;
  categoryId: string;
  unitPrice: number;
  minStockThreshold: number;
  initialStock?: number;
}

export const catalogApi = {
  categories: () => apiRequest<{ data: Category[] }>('/categories').then((r) => r.data),
  products: (params: ProductListParams) =>
    apiRequest<Paginated<Product>>(`/products${toQuery({ ...params })}`),
  createProduct: (payload: ProductPayload) =>
    apiRequest<Product>('/products', { method: 'POST', json: payload }),
  updateProduct: (id: string, payload: Partial<Omit<ProductPayload, 'sku' | 'initialStock'>>) =>
    apiRequest<Product>(`/products/${id}`, { method: 'PATCH', json: payload }),
  deactivateProduct: (id: string) => apiRequest<Product>(`/products/${id}`, { method: 'DELETE' }),
  lowStock: () => apiRequest<{ data: LowStockAlert[] }>('/alerts/low-stock').then((r) => r.data),
};

export interface MovementListParams {
  productId?: string;
  type?: MovementType;
  page?: number;
  pageSize?: number;
}

export type MovementPayload =
  | { type: 'IN' | 'OUT'; productId: string; quantity: number; reason: string }
  | { type: 'ADJUSTMENT'; productId: string; countedStock: number; reason: string };

export const inventoryApi = {
  movements: (params: MovementListParams) =>
    apiRequest<Paginated<InventoryMovement>>(`/inventory/movements${toQuery({ ...params })}`),
  createMovement: (payload: MovementPayload) =>
    apiRequest<{ previousStock: number; resultingStock: number }>('/inventory/movements', {
      method: 'POST',
      json: payload,
    }),
};

export interface OrderListParams {
  status?: OrderStatus;
  search?: string;
  page?: number;
  pageSize?: number;
}

export const salesApi = {
  customers: () => apiRequest<{ data: Customer[] }>('/customers').then((r) => r.data),
  orders: (params: OrderListParams) =>
    apiRequest<Paginated<OrderSummary>>(`/orders${toQuery({ ...params })}`),
  order: (id: string) => apiRequest<Order>(`/orders/${id}`),
  createOrder: (payload: {
    customerId: string;
    notes: string | null;
    items: { productId: string; quantity: number }[];
  }) => apiRequest<Order>('/orders', { method: 'POST', json: payload }),
  confirmOrder: (id: string) => apiRequest<Order>(`/orders/${id}/confirm`, { method: 'POST' }),
  cancelOrder: (id: string) => apiRequest<Order>(`/orders/${id}/cancel`, { method: 'POST' }),
  downloadInvoice: (order: Pick<Order, 'id' | 'invoiceNumber'>) =>
    downloadFile(`/orders/${order.id}/invoice`, `${order.invoiceNumber ?? 'invoice'}.pdf`),
};
