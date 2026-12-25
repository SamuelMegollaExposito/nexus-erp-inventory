import type { Request, Response } from 'express';
import type { DemoDataResetter } from '../../../application/ports/demo';

/** HTTP adapter for public-demo maintenance. */
export class DemoController {
  /** @param resetter - Demo data resetter. */
  constructor(private readonly resetter: DemoDataResetter) {}

  /** `GET /internal/demo-reset` — wipes visitor changes and reloads the demo data. */
  reset = async (_req: Request, res: Response): Promise<void> => {
    await this.resetter.reset();
    res.set('Cache-Control', 'no-store').json({ status: 'reset' });
  };
}
