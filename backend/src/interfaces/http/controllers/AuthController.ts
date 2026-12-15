import type { Request, Response } from 'express';
import { loginSchema } from '../../../application/dtos/auth.dto';
import type { AuthService } from '../../../application/services/AuthService';
import { currentUser } from '../middlewares/auth';

/** HTTP adapter for authentication use cases. */
export class AuthController {
  /** @param auth - Authentication service. */
  constructor(private readonly auth: AuthService) {}

  /**
   * @description `POST /auth/login` — exchanges credentials for a JWT.
   * @param req - Body: `{ email, password }`.
   * @param res - `200` with `{ accessToken, tokenType, user }`.
   * @throws {UnauthorizedError} On invalid credentials.
   */
  login = async (req: Request, res: Response): Promise<void> => {
    const input = loginSchema.parse(req.body);
    res.json(await this.auth.login(input));
  };

  /**
   * @description `GET /auth/me` — returns the authenticated profile.
   * @param req - Authenticated request.
   * @param res - `200` with the public user.
   */
  me = async (req: Request, res: Response): Promise<void> => {
    res.json(await this.auth.getProfile(currentUser(req).id));
  };
}
