import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { StockroomScene } from '../components/art/StockroomScene';
import { Button } from '../components/ui/Button';
import { ErrorAlert } from '../components/ui/Feedback';
import { Field, Input } from '../components/ui/Form';

/** Demo accounts created by the seed script. */
const DEMO_ACCOUNTS = [
  {
    label: 'Sales',
    can: 'Create and confirm orders, download invoices',
    email: 'sales@nexus-erp.dev',
    password: 'Sales123!',
  },
  {
    label: 'Warehouse',
    can: 'Receive stock and manage the catalog',
    email: 'warehouse@nexus-erp.dev',
    password: 'Warehouse123!',
  },
  {
    label: 'Administrator',
    can: 'Everything, including retiring products',
    email: 'admin@nexus-erp.dev',
    password: 'Admin123!',
  },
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

  const signIn = async (accountEmail: string, accountPassword: string) => {
    setSubmitting(true);
    setError(null);
    try {
      await login(accountEmail, accountPassword);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void signIn(email, password);
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,11fr)_minmax(0,10fr)]">
      <div className="relative h-56 overflow-hidden bg-foam sm:h-72 lg:h-auto">
        <StockroomScene className="absolute inset-0 h-full w-full" />
      </div>

      <main className="flex items-center px-5 py-10 sm:px-12 lg:px-16">
        <div className="w-full max-w-lg">
          <h1 className="text-8xl leading-[0.8] text-pine sm:text-9xl">Nexus</h1>
          <p className="mt-5 max-w-md text-xl leading-snug">
            Stock, orders and invoices for an electronics distributor.
          </p>

          <h2 className="mt-10 text-3xl leading-none">Try it as</h2>
          <ul className="mt-3 border-t-[3px] border-ink">
            {DEMO_ACCOUNTS.map((account) => (
              <li key={account.email} className="border-b border-line">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void signIn(account.email, account.password)}
                  className="grid w-full gap-x-5 py-3.5 text-left hover:bg-foam disabled:cursor-progress sm:grid-cols-[8.5rem_1fr] sm:px-2"
                >
                  <span className="text-lg font-bold">{account.label}</span>
                  <span className="text-muted sm:pt-0.5">{account.can}</span>
                </button>
              </li>
            ))}
          </ul>

          <form onSubmit={handleSubmit} className="mt-10">
            <h2 className="text-3xl leading-none">Or sign in</h2>
            <div className="mt-4 grid gap-5 sm:grid-cols-2">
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
            </div>
            <Button type="submit" loading={submitting} className="mt-5">
              Sign in
            </Button>
          </form>

          {error !== null && (
            <div className="mt-6">
              <ErrorAlert error={error} title="Sign-in failed" />
            </div>
          )}
          <p className="mt-10 text-[15px] text-muted">
            All companies and customers are fictional. The public demo resets every day.
          </p>
        </div>
      </main>
    </div>
  );
}
