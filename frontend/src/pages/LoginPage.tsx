import { Boxes, LockKeyhole, ShieldCheck, Truck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import type { Role } from '../api/types';
import { useAuth } from '../auth/useAuth';
import { Button } from '../components/ui/Button';
import { ErrorAlert } from '../components/ui/Feedback';
import { Field, Input } from '../components/ui/Form';
import { ROLE_LABELS } from '../lib/format';

/** Demo accounts created by the seed script. */
const DEMO_ACCOUNTS: { role: Role; email: string; password: string }[] = [
  { role: 'ADMIN', email: 'admin@nexus-erp.dev', password: 'Admin123!' },
  { role: 'WAREHOUSE_MANAGER', email: 'warehouse@nexus-erp.dev', password: 'Warehouse123!' },
  { role: 'SALES', email: 'sales@nexus-erp.dev', password: 'Sales123!' },
];

const HIGHLIGHTS = [
  { icon: ShieldCheck, text: 'ACID order confirmation with row-level locking' },
  { icon: Boxes, text: 'Immutable, auditable inventory movements' },
  { icon: Truck, text: 'Automatic replenishment alerts and PDF invoicing' },
];

/** Sign-in screen with one-click demo accounts. */
export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const redirectTo = (location.state as { from?: string } | null)?.from ?? '/';

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await login(email, password);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-slate-900 p-12 text-white lg:flex">
        <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-brand-600/30 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 font-bold">
            N
          </div>
          <span className="text-lg font-semibold">Nexus ERP</span>
        </div>
        <div className="relative">
          <h1 className="text-3xl font-semibold leading-tight">
            Inventory and order management
            <br />
            for electronics distribution.
          </h1>
          <ul className="mt-8 space-y-4">
            {HIGHLIGHTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-slate-300">
                <Icon className="h-5 w-5 text-brand-500" />
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-slate-500">Portfolio demo · Data is fictional</p>
      </div>

      <div className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8">
            <div className="mb-4 inline-flex rounded-xl bg-brand-50 p-3">
              <LockKeyhole className="h-6 w-6 text-brand-600" />
            </div>
            <h2 className="text-2xl font-semibold tracking-tight">Sign in</h2>
            <p className="mt-1 text-sm text-slate-500">Use your work account or a demo profile.</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <Field label="Email" htmlFor="email">
              <Input
                id="email"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </Field>
            <Field label="Password" htmlFor="password">
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </Field>
            {error !== null && <ErrorAlert error={error} title="Sign-in failed" />}
            <Button type="submit" loading={submitting} className="w-full">
              Sign in
            </Button>
          </form>

          <div className="mt-8">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
              Demo accounts
            </p>
            <div className="mt-3 grid gap-2">
              {DEMO_ACCOUNTS.map((account) => (
                <button
                  key={account.role}
                  type="button"
                  onClick={() => {
                    setEmail(account.email);
                    setPassword(account.password);
                  }}
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-left text-sm hover:border-brand-500 hover:bg-brand-50"
                >
                  <span className="font-medium text-slate-700">{ROLE_LABELS[account.role]}</span>
                  <span className="text-xs text-slate-500">{account.email}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
