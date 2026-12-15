import type { Prisma, PrismaClient } from '@prisma/client';
import type { Customer, Order, OrderSummary } from '../../domain/entities';
import { formatDocumentNumber } from '../../domain/money';
import type {
  CustomerRepository,
  NewOrderData,
  OrderFilter,
  OrderRepository,
  Paginated,
} from '../../domain/repositories';
import { orderInclude, orderSummaryInclude, toCustomer, toOrder, toOrderSummary } from './mappers';

/** Prisma-backed {@link CustomerRepository}. */
export class PrismaCustomerRepository implements CustomerRepository {
  /** @param prisma - Prisma client. */
  constructor(private readonly prisma: PrismaClient) {}

  /** @inheritdoc */
  async findAll(search?: string): Promise<Customer[]> {
    const records = await this.prisma.customer.findMany({
      where: search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
            ],
          }
        : undefined,
      orderBy: { name: 'asc' },
    });
    return records.map(toCustomer);
  }

  /** @inheritdoc */
  async findById(id: string): Promise<Customer | null> {
    const record = await this.prisma.customer.findUnique({ where: { id } });
    return record ? toCustomer(record) : null;
  }

  /** @inheritdoc */
  async create(data: Omit<Customer, 'id' | 'createdAt'>): Promise<Customer> {
    return toCustomer(await this.prisma.customer.create({ data }));
  }
}

/** Prisma-backed {@link OrderRepository}. */
export class PrismaOrderRepository implements OrderRepository {
  /** @param prisma - Prisma client. */
  constructor(private readonly prisma: PrismaClient) {}

  /** @inheritdoc */
  async findMany(filter: OrderFilter): Promise<Paginated<OrderSummary>> {
    const where: Prisma.OrderWhereInput = {
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.customerId ? { customerId: filter.customerId } : {}),
      ...(filter.search
        ? {
            OR: [
              { orderNumber: { contains: filter.search, mode: 'insensitive' } },
              { invoiceNumber: { contains: filter.search, mode: 'insensitive' } },
              { customer: { name: { contains: filter.search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };
    const [records, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where,
        include: orderSummaryInclude,
        orderBy: { createdAt: 'desc' },
        skip: (filter.page - 1) * filter.pageSize,
        take: filter.pageSize,
      }),
      this.prisma.order.count({ where }),
    ]);
    return { items: records.map(toOrderSummary), total };
  }

  /** @inheritdoc */
  async findById(id: string): Promise<Order | null> {
    const record = await this.prisma.order.findUnique({ where: { id }, include: orderInclude });
    return record ? toOrder(record) : null;
  }

  /** @inheritdoc */
  async createDraft(data: NewOrderData): Promise<Order> {
    const record = await this.prisma.$transaction(async (tx) => {
      const createdAt = new Date();
      const [row] = await tx.$queryRaw<
        { value: bigint }[]
      >`SELECT nextval('order_number_seq') AS value`;
      return tx.order.create({
        data: {
          orderNumber: formatDocumentNumber('SO', createdAt, Number(row!.value)),
          status: 'DRAFT',
          customerId: data.customerId,
          createdById: data.createdById,
          notes: data.notes,
          taxRate: data.taxRate,
          subtotal: data.subtotal.toFixed(2),
          taxAmount: data.taxAmount.toFixed(2),
          total: data.total.toFixed(2),
          createdAt,
          items: {
            create: data.items.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
              unitPrice: item.unitPrice.toFixed(2),
              lineTotal: item.lineTotal.toFixed(2),
            })),
          },
        },
        include: orderInclude,
      });
    });
    return toOrder(record);
  }

  /** @inheritdoc */
  async cancelDraft(id: string): Promise<boolean> {
    const result = await this.prisma.order.updateMany({
      where: { id, status: 'DRAFT' },
      data: { status: 'CANCELLED', cancelledAt: new Date() },
    });
    return result.count === 1;
  }
}
