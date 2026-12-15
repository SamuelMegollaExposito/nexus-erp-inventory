import { Navigate, Outlet, useLocation } from 'react-router-dom';
import type { Role } from '../api/types';
import { FullPageSpinner } from '../components/ui/Spinner';
import { useAuth } from './useAuth';

/**
 * @description Route guard: redirects anonymous users to `/login` and users
 * without one of `roles` (when given) to the dashboard.
 */
export function RequireAuth({ roles }: { roles?: Role[] }) {
  const { user, isInitializing, hasRole } = useAuth();
  const location = useLocation();

  if (isInitializing) return <FullPageSpinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (roles && !hasRole(...roles)) return <Navigate to="/" replace />;
  return <Outlet />;
}
