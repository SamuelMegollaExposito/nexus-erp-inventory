import type { PrismaClient } from '@prisma/client';
import type { DashboardSummary, ReportingRepository } from '../../domain/repositories';

const DAY_MS = 24 * 60 * 60 * 1000;

/** SQL-backed {@link ReportingRepository} using PostgreSQL aggregates. */
export class PrismaReportingRepository implements ReportingRepository {
  /** @param prisma - Prisma client. */
  constructor(private readonly prisma: PrismaClient) {}

  /** @inheritdoc */
  async getDashboardSummary(now: Date, days: number): Promise<DashboardSummary> {
    const since = new Date(now.getTime() - (days - 1) * DAY_MS);
    since.setUTCHours(0, 0, 0, 0);

    const [stockRows, orderRows, revenueByDay, stockValueByCategory, topProducts] =
      await Promise.all([
        this.prisma.$queryRaw<
          {
            activeProducts: number;
            totalUnits: number;
            inventoryValue: number;
            lowStockCount: number;
            outOfStockCount: number;
          }[]
        >`
          SELECT
            count(*) FILTER (WHERE is_active)::int AS "activeProducts",
            coalesce(sum(current_stock) FILTER (WHERE is_active), 0)::int AS "totalUnits",
            coalesce(sum(current_stock * unit_price) FILTER (WHERE is_active), 0)::float8 AS "inventoryValue",
            count(*) FILTER (WHERE is_active AND current_stock <= min_stock_threshold)::int AS "lowStockCount",
            count(*) FILTER (WHERE is_active AND current_stock = 0)::int AS "outOfStockCount"
          FROM products`,
        this.prisma.$queryRaw<
          { draftOrders: number; confirmedOrdersLast30Days: number; revenueLast30Days: number }[]
        >`
          SELECT
            count(*) FILTER (WHERE status = 'DRAFT')::int AS "draftOrders",
            count(*) FILTER (WHERE status = 'CONFIRMED' AND confirmed_at >= ${since})::int AS "confirmedOrdersLast30Days",
            coalesce(sum(total) FILTER (WHERE status = 'CONFIRMED' AND confirmed_at >= ${since}), 0)::float8 AS "revenueLast30Days"
          FROM orders`,
        this.prisma.$queryRaw<DashboardSummary['revenueByDay']>`
          SELECT
            to_char(d.day, 'YYYY-MM-DD') AS date,
            coalesce(sum(o.total), 0)::float8 AS revenue,
            count(o.id)::int AS orders
          FROM generate_series(
            (${since}::timestamptz AT TIME ZONE 'UTC'),
            date_trunc('day', ${now}::timestamptz AT TIME ZONE 'UTC'),
            interval '1 day'
          ) AS d(day)
          LEFT JOIN orders o
            ON o.status = 'CONFIRMED'
           AND (o.confirmed_at AT TIME ZONE 'UTC') >= d.day
           AND (o.confirmed_at AT TIME ZONE 'UTC') < d.day + interval '1 day'
          GROUP BY d.day
          ORDER BY d.day`,
        this.prisma.$queryRaw<DashboardSummary['stockValueByCategory']>`
          SELECT
            c.name AS category,
            coalesce(sum(p.current_stock), 0)::int AS units,
            coalesce(sum(p.current_stock * p.unit_price), 0)::float8 AS value
          FROM categories c
          LEFT JOIN products p ON p.category_id = c.id AND p.is_active
          GROUP BY c.name
          ORDER BY value DESC`,
        this.prisma.$queryRaw<DashboardSummary['topProducts']>`
          SELECT
            p.id::text AS "productId",
            p.sku,
            p.name,
            sum(oi.quantity)::int AS "unitsSold",
            sum(oi.line_total)::float8 AS revenue
          FROM order_items oi
          JOIN orders o ON o.id = oi.order_id
          JOIN products p ON p.id = oi.product_id
          WHERE o.status = 'CONFIRMED' AND o.confirmed_at >= ${since}
          GROUP BY p.id
          ORDER BY revenue DESC
          LIMIT 5`,
      ]);

    return {
      ...stockRows[0]!,
      ...orderRows[0]!,
      revenueByDay,
      stockValueByCategory,
      topProducts,
    };
  }
}
