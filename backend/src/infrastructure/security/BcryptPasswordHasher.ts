import bcrypt from 'bcryptjs';
import type { PasswordHasher } from '../../application/ports/security';

/** bcrypt implementation of {@link PasswordHasher}. */
export class BcryptPasswordHasher implements PasswordHasher {
  /** @param rounds - Cost factor (salt rounds). */
  constructor(private readonly rounds = 10) {}

  /** @inheritdoc */
  hash(plain: string): Promise<string> {
    return bcrypt.hash(plain, this.rounds);
  }

  /** @inheritdoc */
  compare(plain: string, hash: string): Promise<boolean> {
    return bcrypt.compare(plain, hash);
  }
}
