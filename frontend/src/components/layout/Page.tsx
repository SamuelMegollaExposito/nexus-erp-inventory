import clsx from 'clsx';
import type { ReactNode } from 'react';

/** Title band that continues the active tab's color across the full width. */
export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  /** Small line above the title, such as a back link. */
  eyebrow?: ReactNode;
}) {
  return (
    <div className="bg-foam">
      <div className="shell flex flex-col gap-5 pb-8 pt-7 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          {eyebrow && <div className="mb-2">{eyebrow}</div>}
          <h1 className="text-5xl leading-[0.95] sm:text-6xl">{title}</h1>
          {description && <p className="mt-2 max-w-2xl">{description}</p>}
        </div>
        {actions && <div className="flex flex-none flex-wrap gap-3">{actions}</div>}
      </div>
    </div>
  );
}

/** Page body aligned with the header and navigation. */
export function PageBody({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={clsx('shell py-10', className)}>{children}</div>;
}
