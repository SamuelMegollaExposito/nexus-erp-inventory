import type { Request, Response } from 'express';
import type { DashboardService } from '../../../application/services/DashboardService';

/** HTTP adapter for dashboard KPIs. */
export class DashboardController {
  /** @param dashboard - Dashboard service. */
  constructor(private readonly dashboard: DashboardService) {}

  /** `GET /dashboard/summary` — KPIs, revenue series, alerts and recent activity. */
  summary = async (_req: Request, res: Response): Promise<void> => {
    res.json(await this.dashboard.getSummary());
  };
}
