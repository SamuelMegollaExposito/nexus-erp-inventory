import type { Order } from '../../domain/entities';

/** Seller details printed on invoices. */
export interface CompanyProfile {
  name: string;
  address: string;
  taxId: string;
  email: string;
  currency: string;
}

/** Renders a confirmed order into an invoice document. */
export interface InvoiceRenderer {
  /**
   * @param order - Confirmed order with an invoice number.
   * @param company - Seller details.
   * @returns The rendered document bytes.
   */
  render(order: Order, company: CompanyProfile): Promise<Buffer>;
}
