import type { PrismaClient } from '@prisma/client';
import type { PasswordHasher, TokenService } from './application/ports/security';
import { AuthService } from './application/services/AuthService';
import type { Env } from './config/env';
import { PrismaUserRepository } from './infrastructure/repositories/PrismaUserRepository';
import { BcryptPasswordHasher } from './infrastructure/security/BcryptPasswordHasher';
import { JwtTokenService } from './infrastructure/security/JwtTokenService';

/** Every long-lived dependency of the API, wired once at startup. */
export interface Container {
  env: Env;
  prisma: PrismaClient;
  tokenService: TokenService;
  passwordHasher: PasswordHasher;
  authService: AuthService;
}

/**
 * @description Composition root: instantiates adapters and injects them into
 * application services (manual dependency injection).
 * @param env - Validated configuration.
 * @param prisma - Prisma client.
 * @returns The populated container.
 */
export function createContainer(env: Env, prisma: PrismaClient): Container {
  const tokenService = new JwtTokenService(env.JWT_SECRET, env.JWT_EXPIRES_IN);
  const passwordHasher = new BcryptPasswordHasher();
  const users = new PrismaUserRepository(prisma);

  return {
    env,
    prisma,
    tokenService,
    passwordHasher,
    authService: new AuthService(users, passwordHasher, tokenService),
  };
}
