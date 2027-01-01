import clsx from 'clsx';
import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'secondary' | 'text' | 'danger';
type Size = 'sm' | 'md';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-pine text-white hover:bg-pine-dark',
  secondary: 'bg-white text-ink hover:bg-foam-light',
  text: 'link',
  danger: 'font-semibold text-alert underline decoration-2 underline-offset-4 hover:no-underline',
};

const SIZES: Record<Size, string> = {
  sm: 'px-3 py-1.5 text-[15px]',
  md: 'px-5 py-3 text-base',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

/** Action button. The `text` and `danger` variants read as inline links. */
export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  className,
  children,
  disabled,
  type = 'button',
  ...props
}: ButtonProps) {
  const isInline = variant === 'text' || variant === 'danger';
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading}
      className={clsx(
        'whitespace-nowrap font-semibold disabled:cursor-not-allowed disabled:opacity-50',
        loading && '!cursor-progress',
        VARIANTS[variant],
        isInline ? 'py-1 text-[15px]' : SIZES[size],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
