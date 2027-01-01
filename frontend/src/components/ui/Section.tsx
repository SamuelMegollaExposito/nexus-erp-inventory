import clsx from 'clsx';
import type { ReactNode } from 'react';

/** Titled block of content, separated by space instead of a container. */
export function Section({
  title,
  description,
  actions,
  children,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={clsx('min-w-0', className)}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <div>
          <h2 className="text-4xl leading-none">{title}</h2>
          {description && <p className="mt-1.5 text-muted">{description}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}
