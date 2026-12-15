import type { Request, Response } from 'express';
import { idParamSchema, toPaginatedResponse } from '../../../application/dtos/common.dto';
import {
  createCustomerSchema,
  createOrderSchema,
  customerQuerySchema,
  orderQuerySchema,
} from '../../../application/dtos/sales.dto';
import type { CustomerService } from '../../../application/services/CustomerService';
import type { InvoiceService } from '../../../application/services/InvoiceService';
import type { OrderService } from '../../../application/services/OrderService';
import { currentUser } from '../middlewares/auth';

/** HTTP adapter for customers, orders and invoices. */
export class SalesController {
  /**
   * @param customers - Customer service.
   * @param orders - Order service.
   * @param invoices - Invoice service.
   */
  constructor(
    private readonly customers: CustomerService,
    private readonly orders: OrderService,
    private readonly invoices: InvoiceService,
  ) {}

  /** `GET /customers?search=` — customer directory. */
  listCustomers = async (req: Request, res: Response): Promise<void> => {
    const { search } = customerQuerySchema.parse(req.query);
    res.json({ data: await this.customers.list(search) });
  };

  /** `POST /customers` — creates a customer (`201`). */
  createCustomer = async (req: Request, res: Response): Promise<void> => {
    const input = createCustomerSchema.parse(req.body);
    res.status(201).json(await this.customers.create(input));
  };

  /** `GET /orders` — paginated orders. Query: `status`, `customerId`, `search`, `page`, `pageSize`. */
  listOrders = async (req: Request, res: Response): Promise<void> => {
    const query = orderQuerySchema.parse(req.query);
    const { items, total } = await this.orders.list(query);
    res.json(toPaginatedResponse(items, total, query.page, query.pageSize));
  };

  /** `GET /orders/:id` — full order with lines. */
  getOrder = async (req: Request, res: Response): Promise<void> => {
    const { id } = idParamSchema.parse(req.params);
    res.json(await this.orders.get(id));
  };

  /** `POST /orders` — creates a draft order priced from the catalog (`201`). */
  createOrder = async (req: Request, res: Response): Promise<void> => {
    const input = createOrderSchema.parse(req.body);
    res.status(201).json(await this.orders.createDraft(input, currentUser(req)));
  };

  /**
   * `POST /orders/:id/confirm` — ACID confirmation with stock deduction.
   * Responds `409 INSUFFICIENT_STOCK` (with every shortage) and rolls back on failure.
   */
  confirmOrder = async (req: Request, res: Response): Promise<void> => {
    const { id } = idParamSchema.parse(req.params);
    res.json(await this.orders.confirm(id, currentUser(req)));
  };

  /** `POST /orders/:id/cancel` — cancels a draft order. */
  cancelOrder = async (req: Request, res: Response): Promise<void> => {
    const { id } = idParamSchema.parse(req.params);
    res.json(await this.orders.cancel(id));
  };

  /** `GET /orders/:id/invoice` — downloads the invoice PDF of a confirmed order. */
  downloadInvoice = async (req: Request, res: Response): Promise<void> => {
    const { id } = idParamSchema.parse(req.params);
    const invoice = await this.invoices.generate(id);
    res
      .status(200)
      .setHeader('Content-Type', invoice.contentType)
      .setHeader('Content-Disposition', `attachment; filename="${invoice.fileName}"`)
      .setHeader('Content-Length', invoice.content.length.toString())
      .end(invoice.content);
  };
}
