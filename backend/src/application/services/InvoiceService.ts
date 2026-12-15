import { ConflictError } from '../../domain/errors';
import type { CompanyProfile, InvoiceRenderer } from '../ports/invoice';
import type { OrderService } from './OrderService';

/** A generated invoice file. */
export interface InvoiceFile {
  fileName: string;
  contentType: 'application/pdf';
  content: Buffer;
}

/** @description Produces PDF invoices for confirmed orders. */
export class InvoiceService {
  /**
   * @param orders - Order service used to load the order.
   * @param renderer - PDF renderer.
   * @param company - Seller profile printed on the invoice.
   */
  constructor(
    private readonly orders: OrderService,
    private readonly renderer: InvoiceRenderer,
    private readonly company: CompanyProfile,
  ) {}

  /**
   * @param orderId - Order identifier.
   * @returns The invoice PDF.
   * @throws {NotFoundError} When the order does not exist.
   * @throws {ConflictError} When the order has not been confirmed (no invoice yet).
   */
  async generate(orderId: string): Promise<InvoiceFile> {
    const order = await this.orders.get(orderId);
    if (order.status !== 'CONFIRMED' || !order.invoiceNumber) {
      throw new ConflictError(
        `Order ${order.orderNumber} must be confirmed before it can be invoiced`,
        'INVOICE_NOT_AVAILABLE',
        { status: order.status },
      );
    }
    return {
      fileName: `${order.invoiceNumber}.pdf`,
      contentType: 'application/pdf',
      content: await this.renderer.render(order, this.company),
    };
  }
}
