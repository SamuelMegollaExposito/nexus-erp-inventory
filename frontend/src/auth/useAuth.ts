import { useContext } from 'react';
import { AuthContext, type AuthContextValue } from './authContext';

/**
 * @description Accesses the authentication context.
 * @returns The current session and auth actions.
 * @throws {Error} When used outside {@link AuthProvider}.
 */
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}
