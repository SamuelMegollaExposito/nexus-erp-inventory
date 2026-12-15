import PDFDocument from 'pdfkit';
import type { CompanyProfile, InvoiceRenderer } from '../../application/ports/invoice';
import type { Order } from '../../domain/entities';

const COLORS = {
  accent: '#4338ca',
  text: '#111827',
  muted: '#6b7280',
  border: '#e5e7eb',
  headerFill: '#eef2ff',
  zebra: '#f9fafb',
} as const;

const PAGE_MARGIN = 50;
const PAYMENT_TERMS_DAYS = 30;

/** Table column layout (x offset and width, in points). */
const COLUMNS = {
  sku: { x: 50, width: 115 },
  description: { x: 170, width: 185 },
  quantity: { x: 355, width: 40 },
  unitPrice: { x: 400, width: 70 },
  amount: { x: 475, width: 70 },
} as const;

type Doc = PDFKit.PDFDocument;

/**
 * @description Renders professional A4 invoices with PDFKit: seller and buyer
 * blocks, itemized table with automatic page breaks, tax breakdown and totals.
 */
export class PdfKitInvoiceRenderer implements InvoiceRenderer {
  /** @inheritdoc */
  render(order: Order, company: CompanyProfile): Promise<Buffer> {
    return new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({
        size: 'A4',
        margin: PAGE_MARGIN,
        bufferPages: true,
        info: {
          Title: `Invoice ${order.invoiceNumber ?? ''}`.trim(),
          Author: company.name,
          Subject: `Invoice for order ${order.orderNumber}`,
          Creator: 'Nexus ERP',
        },
      });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      try {
        const money = new Intl.NumberFormat('en-US', {
          style: 'currency',
          currency: company.currency,
        });
        this.drawHeader(doc, order, company);
        this.drawParties(doc, order, company);
        const tableEnd = this.drawItems(doc, order, money);
        this.drawTotals(doc, order, money, tableEnd);
        this.drawFooters(doc, company);
        doc.end();
      } catch (error) {
        reject(error);
      }
    });
  }

  private drawHeader(doc: Doc, order: Order, company: CompanyProfile): void {
    doc.rect(0, 0, doc.page.width, 8).fill(COLORS.accent);

    doc.fillColor(COLORS.text).font('Helvetica-Bold').fontSize(15).text(company.name, 50, 42, {
      width: 290,
    });
    doc.moveDown(0.3);
    doc
      .font('Helvetica')
      .fontSize(9)
      .fillColor(COLORS.muted)
      .text(company.address, { width: 280 })
      .text(`Tax ID: ${company.taxId}`)
      .text(company.email);

    doc
      .font('Helvetica-Bold')
      .fontSize(26)
      .fillColor(COLORS.accent)
      .text('INVOICE', 345, 38, { width: 200, align: 'right' });

    const issued = order.confirmedAt ?? order.createdAt;
    const due = new Date(issued.getTime() + PAYMENT_TERMS_DAYS * 24 * 60 * 60 * 1000);
    const rows: [string, string][] = [
      ['Invoice number', order.invoiceNumber ?? '-'],
      ['Order number', order.orderNumber],
      ['Issue date', formatDate(issued)],
      ['Due date', formatDate(due)],
    ];
    let y = 75;
    for (const [label, value] of rows) {
      doc.font('Helvetica').fontSize(9).fillColor(COLORS.muted).text(label, 345, y, { width: 95 });
      doc
        .font('Helvetica-Bold')
        .fillColor(COLORS.text)
        .text(value, 440, y, { width: 105, align: 'right' });
      y += 14;
    }
  }

  private drawParties(doc: Doc, order: Order, company: CompanyProfile): void {
    const top = 150;
    doc.moveTo(50, top).lineTo(545, top).lineWidth(1).strokeColor(COLORS.border).stroke();

    doc
      .font('Helvetica-Bold')
      .fontSize(8)
      .fillColor(COLORS.muted)
      .text('BILL TO', 50, top + 14);
    const customer = order.customer;
    doc
      .font('Helvetica-Bold')
      .fontSize(11)
      .fillColor(COLORS.text)
      .text(customer.name, 50, top + 28, {
        width: 260,
      });
    doc.font('Helvetica').fontSize(9).fillColor(COLORS.muted);
    if (customer.address) doc.text(customer.address, { width: 260 });
    doc.text(customer.email, { width: 260 });
    if (customer.phone) doc.text(customer.phone, { width: 260 });
    if (customer.taxId) doc.text(`Tax ID: ${customer.taxId}`, { width: 260 });

    doc
      .font('Helvetica-Bold')
      .fontSize(8)
      .fillColor(COLORS.muted)
      .text('PAYMENT', 345, top + 14);
    doc
      .font('Helvetica')
      .fontSize(9)
      .fillColor(COLORS.text)
      .text(`Net ${PAYMENT_TERMS_DAYS} days`, 345, top + 28, { width: 200 })
      .fillColor(COLORS.muted)
      .text(`Currency: ${company.currency}`, { width: 200 })
      .text(`Sales rep: ${order.createdBy.fullName}`, { width: 200 });
  }

  private drawTableHeader(doc: Doc, y: number): number {
    doc.rect(50, y, 495, 22).fill(COLORS.headerFill);
    doc.font('Helvetica-Bold').fontSize(8.5).fillColor(COLORS.accent);
    doc.text('SKU', COLUMNS.sku.x + 6, y + 7, { width: COLUMNS.sku.width - 6 });
    doc.text('DESCRIPTION', COLUMNS.description.x, y + 7, { width: COLUMNS.description.width });
    doc.text('QTY', COLUMNS.quantity.x, y + 7, { width: COLUMNS.quantity.width, align: 'right' });
    doc.text('UNIT PRICE', COLUMNS.unitPrice.x, y + 7, {
      width: COLUMNS.unitPrice.width,
      align: 'right',
    });
    doc.text('AMOUNT', COLUMNS.amount.x, y + 7, {
      width: COLUMNS.amount.width - 6,
      align: 'right',
    });
    return y + 22;
  }

  private drawItems(doc: Doc, order: Order, money: Intl.NumberFormat): number {
    const bottomLimit = doc.page.height - PAGE_MARGIN - 60;
    let y = this.drawTableHeader(doc, 255);

    order.items.forEach((item, index) => {
      doc.font('Helvetica').fontSize(9);
      const descriptionHeight = doc.heightOfString(item.productName, {
        width: COLUMNS.description.width,
      });
      const rowHeight = Math.max(22, descriptionHeight + 12);

      if (y + rowHeight > bottomLimit) {
        doc.addPage();
        y = this.drawTableHeader(doc, PAGE_MARGIN);
      }
      if (index % 2 === 1) doc.rect(50, y, 495, rowHeight).fill(COLORS.zebra);

      const textY = y + 6;
      doc.font('Helvetica').fontSize(8.5).fillColor(COLORS.muted);
      doc.text(item.productSku, COLUMNS.sku.x + 6, textY, { width: COLUMNS.sku.width - 6 });
      doc.fontSize(9).fillColor(COLORS.text);
      doc.text(item.productName, COLUMNS.description.x, textY, {
        width: COLUMNS.description.width,
      });
      doc.text(String(item.quantity), COLUMNS.quantity.x, textY, {
        width: COLUMNS.quantity.width,
        align: 'right',
      });
      doc.text(money.format(item.unitPrice), COLUMNS.unitPrice.x, textY, {
        width: COLUMNS.unitPrice.width,
        align: 'right',
      });
      doc.font('Helvetica-Bold').text(money.format(item.lineTotal), COLUMNS.amount.x, textY, {
        width: COLUMNS.amount.width - 6,
        align: 'right',
      });

      y += rowHeight;
      doc.moveTo(50, y).lineTo(545, y).lineWidth(0.5).strokeColor(COLORS.border).stroke();
    });
    return y;
  }

  private drawTotals(doc: Doc, order: Order, money: Intl.NumberFormat, tableEnd: number): void {
    let y = tableEnd + 18;
    if (y + 110 > doc.page.height - PAGE_MARGIN - 40) {
      doc.addPage();
      y = PAGE_MARGIN;
    }

    const taxLabel = `Tax (${(order.taxRate * 100).toFixed(2).replace(/\.?0+$/, '')}%)`;
    const rows: [string, string][] = [
      ['Subtotal', money.format(order.subtotal)],
      [taxLabel, money.format(order.taxAmount)],
    ];
    for (const [label, value] of rows) {
      doc
        .font('Helvetica')
        .fontSize(9.5)
        .fillColor(COLORS.muted)
        .text(label, 345, y, { width: 110 });
      doc.fillColor(COLORS.text).text(value, 455, y, { width: 84, align: 'right' });
      y += 18;
    }
    doc.rect(345, y, 200, 30).fill(COLORS.accent);
    doc
      .font('Helvetica-Bold')
      .fontSize(11)
      .fillColor('#ffffff')
      .text('TOTAL DUE', 355, y + 10, { width: 100 })
      .text(money.format(order.total), 445, y + 10, { width: 94, align: 'right' });

    if (order.notes) {
      doc
        .font('Helvetica-Bold')
        .fontSize(8)
        .fillColor(COLORS.muted)
        .text('NOTES', 50, tableEnd + 18);
      doc
        .font('Helvetica')
        .fontSize(9)
        .fillColor(COLORS.text)
        .text(order.notes, 50, tableEnd + 32, { width: 270 });
    }
  }

  private drawFooters(doc: Doc, company: CompanyProfile): void {
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i += 1) {
      doc.switchToPage(i);
      // Writing inside the bottom margin would make PDFKit start a new page.
      doc.page.margins.bottom = 0;
      const y = doc.page.height - PAGE_MARGIN + 10;
      doc
        .moveTo(50, y - 8)
        .lineTo(545, y - 8)
        .lineWidth(0.5)
        .strokeColor(COLORS.border)
        .stroke();
      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor(COLORS.muted)
        .text(
          `Thank you for your business. Questions about this invoice: ${company.email}`,
          50,
          y,
          { width: 420, lineBreak: false },
        )
        .text(`Page ${i - range.start + 1} of ${range.count}`, 470, y, {
          width: 75,
          align: 'right',
          lineBreak: false,
        });
    }
  }
}

/**
 * @param date - Date to format.
 * @returns A date such as `Mar 01, 2026` (UTC).
 */
function formatDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    timeZone: 'UTC',
  });
}
