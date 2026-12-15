import jwt, { type SignOptions } from 'jsonwebtoken';
import { z } from 'zod';
import type { TokenPayload, TokenService } from '../../application/ports/security';
import { ROLES } from '../../domain/entities';
import { UnauthorizedError } from '../../domain/errors';

const payloadSchema = z.object({
  sub: z.string().uuid(),
  email: z.string().email(),
  fullName: z.string(),
  role: z.enum(ROLES),
});

/**
 * @description HS256 JSON Web Token implementation of {@link TokenService}.
 */
export class JwtTokenService implements TokenService {
  /**
   * @param secret - Symmetric signing secret.
   * @param expiresIn - Token lifetime, e.g. `8h`.
   */
  constructor(
    private readonly secret: string,
    private readonly expiresIn: string,
  ) {}

  /** @inheritdoc */
  sign(payload: TokenPayload): string {
    const options: SignOptions = {
      algorithm: 'HS256',
      expiresIn: this.expiresIn as SignOptions['expiresIn'],
    };
    return jwt.sign({ ...payload }, this.secret, options);
  }

  /** @inheritdoc */
  verify(token: string): TokenPayload {
    try {
      const decoded = jwt.verify(token, this.secret, { algorithms: ['HS256'] });
      return payloadSchema.parse(decoded);
    } catch {
      throw new UnauthorizedError('Invalid or expired access token');
    }
  }
}
