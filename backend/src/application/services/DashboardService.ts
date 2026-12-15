import type { InventoryMovement, Product } from '../../domain/entities';
import type {
  DashboardSummary,
  MovementRepository,
  ProductRepository,
  ReportingRepository,
} from '../../domain/repositories';

/** Payload of `GET /dashboard/summary`. */
export interface DashboardView {
  kpis: Omit<DashboardSummary, 'revenueByDay' | 'stockValueByCategory' | 'topProducts'>;
  revenueByDay: DashboardSummary['revenueByDay'];
  stockValueByCategory: DashboardSummary['stockValueByCategory'];
  topProducts: DashboardSummary['topProducts'];
  lowStock: Product[];
  recentMovements: InventoryMovement[];
}

/** @description Aggregates KPIs, alerts and recent activity for the dashboard. */
export class DashboardService {
  /**
   * @param reporting - Aggregation queries.
   * @param products - Product repository (alerts).
   * @param movements - Movement repository (recent activity).
   */
  constructor(
    private readonly reporting: ReportingRepository,
    private readonly products: ProductRepository,
    private readonly movements: MovementRepository,
  ) {}

  /**
   * @param now - Reference date (defaults to the current time).
   * @returns The dashboard view model.
   */
  async getSummary(now: Date = new Date()): Promise<DashboardView> {
    const [summary, lowStock, recent] = await Promise.all([
      this.reporting.getDashboardSummary(now, 30),
      this.products.findLowStock(),
      this.movements.findMany({ page: 1, pageSize: 8 }),
    ]);
    const { revenueByDay, stockValueByCategory, topProducts, ...kpis } = summary;
    return {
      kpis,
      revenueByDay,
      stockValueByCategory,
      topProducts,
      lowStock: lowStock.slice(0, 8),
      recentMovements: recent.items,
    };
  }
}
