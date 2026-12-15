import { Loader2 } from 'lucide-react';
import clsx from 'clsx';

/** Inline loading indicator. */
export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={clsx('animate-spin text-brand-600', className ?? 'h-5 w-5')} />;
}

/** Centered spinner filling the viewport. */
export function FullPageSpinner() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <Spinner className="h-8 w-8" />
    </div>
  );
}

/** Centered spinner for content areas. */
export function SectionSpinner() {
  return (
    <div className="flex items-center justify-center py-16">
      <Spinner className="h-6 w-6" />
    </div>
  );
}
