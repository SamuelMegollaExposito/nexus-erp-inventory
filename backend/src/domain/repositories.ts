import type { User } from './entities';

/**
 * Repository contracts (ports). Application services depend on these
 * abstractions; concrete Prisma adapters live in the infrastructure layer.
 */

/** Read access to user accounts. */
export interface UserRepository {
  /**
   * @param email - Case-insensitive e-mail address.
   * @returns The matching user or `null`.
   */
  findByEmail(email: string): Promise<User | null>;

  /**
   * @param id - User identifier.
   * @returns The matching user or `null`.
   */
  findById(id: string): Promise<User | null>;
}
