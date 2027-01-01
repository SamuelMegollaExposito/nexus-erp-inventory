import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { useEffect, useRef } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { catalogApi } from '../../api/endpoints';
import { useAuth } from '../../auth/useAuth';
import { ROLE_LABELS } from '../../lib/format';
import { Logo } from '../art/Logo';

const NAV_ITEMS: { to: string; label: string; end?: boolean }[] = [
  { to: '/', label: 'Overview', end: true },
  { to: '/products', label: 'Products' },
  { to: '/alerts', label: 'Reorder' },
  { to: '/movements', label: 'Movements' },
  { to: '/orders', label: 'Orders' },
];

/** Catalog-style tabs; the active one blends into the page's title band. */
function Navigation() {
  const { pathname } = useLocation();
  const nav = useRef<HTMLElement>(null);

  // On very narrow screens the tabs scroll: keep the active one in view.
  useEffect(() => {
    nav.current
      ?.querySelector('[aria-current="page"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [pathname]);

  const { data: alerts } = useQuery({
    queryKey: ['alerts', 'low-stock'],
    queryFn: catalogApi.lowStock,
    staleTime: 30_000,
  });

  return (
    <nav
      ref={nav}
      aria-label="Main"
      className="-mx-4 overflow-x-auto [scrollbar-width:none] sm:mx-0"
    >
      <ul className="flex justify-between px-1 sm:justify-start sm:px-0">
        {NAV_ITEMS.map(({ to, label, end }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                clsx(
                  'flex items-baseline gap-1.5 whitespace-nowrap px-1.5 py-3 text-[14px] font-semibold -outline-offset-4 sm:gap-2 sm:px-5 sm:text-lg',
                  isActive ? 'bg-foam text-ink' : 'text-white hover:bg-pine-dark',
                )
              }
            >
              {label}
              {to === '/alerts' && alerts && alerts.length > 0 && (
                <span className="font-display text-lg font-extrabold sm:text-xl leading-none">
                  {alerts.length}
                </span>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Authenticated shell: brand row, catalog tabs and the routed page. */
export function AppLayout() {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen">
      <header className="bg-pine text-white">
        <div className="shell">
          <div className="flex items-center justify-between gap-4 pb-3 pt-4">
            <Link to="/" aria-label="Nexus, go to overview">
              <Logo />
            </Link>
            {user && (
              <p className="flex items-baseline gap-4 text-right text-[15px]">
                <span className="hidden sm:inline">
                  {user.fullName}, {ROLE_LABELS[user.role].toLowerCase()}
                </span>
                <button
                  type="button"
                  onClick={logout}
                  className="font-semibold underline decoration-pine-mid decoration-2 underline-offset-4 hover:decoration-foam"
                >
                  Sign out
                </button>
              </p>
            )}
          </div>
          <Navigation />
        </div>
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  );
}
