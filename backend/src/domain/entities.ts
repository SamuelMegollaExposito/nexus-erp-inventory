/**
 * Domain entities. They are plain, persistence-agnostic data structures: the
 * infrastructure layer maps ORM records into these shapes so services never
 * depend on Prisma types.
 */

/** Roles supported by the role-based access control model. */
export const ROLES = ['ADMIN', 'WAREHOUSE_MANAGER', 'SALES'] as const;
/** A user role. */
export type Role = (typeof ROLES)[number];

/** A user account, including its password hash (never expose it over HTTP). */
export interface User {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  isActive: boolean;
  passwordHash: string;
  createdAt: Date;
}

/** A user safe to serialize in API responses. */
export type PublicUser = Omit<User, 'passwordHash'>;

/**
 * @description Removes sensitive fields from a user.
 * @param user - Full user entity.
 * @returns The user without its password hash.
 */
export function toPublicUser(user: User): PublicUser {
  const { passwordHash: _passwordHash, ...rest } = user;
  return rest;
}

/** Identity attached to every authenticated request. */
export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  role: Role;
}
