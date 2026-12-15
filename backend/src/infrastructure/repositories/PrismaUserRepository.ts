import type { PrismaClient, User as UserRecord } from '@prisma/client';
import type { User } from '../../domain/entities';
import type { UserRepository } from '../../domain/repositories';

/**
 * @description Maps a Prisma user record into the domain entity.
 * @param record - Raw Prisma record.
 * @returns The domain user.
 */
export function toUser(record: UserRecord): User {
  return {
    id: record.id,
    email: record.email,
    fullName: record.fullName,
    role: record.role,
    isActive: record.isActive,
    passwordHash: record.passwordHash,
    createdAt: record.createdAt,
  };
}

/** Prisma-backed {@link UserRepository}. */
export class PrismaUserRepository implements UserRepository {
  /** @param prisma - Prisma client. */
  constructor(private readonly prisma: PrismaClient) {}

  /** @inheritdoc */
  async findByEmail(email: string): Promise<User | null> {
    const record = await this.prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    return record ? toUser(record) : null;
  }

  /** @inheritdoc */
  async findById(id: string): Promise<User | null> {
    const record = await this.prisma.user.findUnique({ where: { id } });
    return record ? toUser(record) : null;
  }
}
