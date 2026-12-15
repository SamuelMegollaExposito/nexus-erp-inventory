import { createContext } from 'react';
import type { Role, User } from '../api/types';

/** Value exposed by the `AuthProvider`. */
export interface AuthContextValue {
  user: User | null;
  /** `true` while the stored token is being validated on first load. */
  isInitializing: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  /** @returns Whether the current user has one of the given roles. */
  hasRole: (...roles: Role[]) => boolean;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
