import { toPublicUser, type PublicUser } from '../../domain/entities';
import { NotFoundError, UnauthorizedError } from '../../domain/errors';
import type { UserRepository } from '../../domain/repositories';
import type { LoginInput } from '../dtos/auth.dto';
import type { PasswordHasher, TokenService } from '../ports/security';

/** Result of a successful login. */
export interface LoginResult {
  accessToken: string;
  tokenType: 'Bearer';
  user: PublicUser;
}

/**
 * @description Authenticates users and issues JWT access tokens.
 */
export class AuthService {
  /**
   * @param users - User repository.
   * @param hasher - Password hashing strategy.
   * @param tokens - Token issuer.
   */
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly tokens: TokenService,
  ) {}

  /**
   * @description Validates credentials and returns a signed access token.
   * The same error is returned for unknown e-mails and wrong passwords to
   * avoid leaking which accounts exist.
   * @param input - E-mail and password.
   * @returns The access token and the authenticated user.
   * @throws {UnauthorizedError} When credentials are invalid or the account is disabled.
   */
  async login(input: LoginInput): Promise<LoginResult> {
    const user = await this.users.findByEmail(input.email);
    const passwordMatches = user
      ? await this.hasher.compare(input.password, user.passwordHash)
      : false;

    if (!user || !passwordMatches || !user.isActive) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const accessToken = this.tokens.sign({
      sub: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
    });

    return { accessToken, tokenType: 'Bearer', user: toPublicUser(user) };
  }

  /**
   * @description Returns the profile of the authenticated user.
   * @param userId - Identifier taken from the verified token.
   * @returns The public user profile.
   * @throws {NotFoundError} When the user no longer exists.
   */
  async getProfile(userId: string): Promise<PublicUser> {
    const user = await this.users.findById(userId);
    if (!user) throw new NotFoundError('User', userId);
    return toPublicUser(user);
  }
}
