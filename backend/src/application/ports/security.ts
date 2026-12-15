import type { Role } from '../../domain/entities';

/** Claims carried inside an access token. */
export interface TokenPayload {
  sub: string;
  email: string;
  fullName: string;
  role: Role;
}

/** Issues and verifies signed access tokens. */
export interface TokenService {
  /**
   * @param payload - Claims to embed in the token.
   * @returns A signed, encoded token.
   */
  sign(payload: TokenPayload): string;

  /**
   * @param token - Encoded token received from a client.
   * @returns The verified claims.
   * @throws {UnauthorizedError} When the token is invalid or expired.
   */
  verify(token: string): TokenPayload;
}

/** One-way password hashing. */
export interface PasswordHasher {
  /**
   * @param plain - Plain-text password.
   * @returns A salted hash.
   */
  hash(plain: string): Promise<string>;

  /**
   * @param plain - Plain-text password supplied by the user.
   * @param hash - Stored hash.
   * @returns `true` when the password matches.
   */
  compare(plain: string, hash: string): Promise<boolean>;
}
