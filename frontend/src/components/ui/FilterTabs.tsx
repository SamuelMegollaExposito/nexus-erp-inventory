import clsx from 'clsx';

/** Row of mutually exclusive text filters. */
export function FilterTabs<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  /** Accessible name of the group. */
  label: string;
  options: { label: string; value: T }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-x-7 gap-y-2">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={clsx(
            'border-b-4 py-1 text-lg font-semibold',
            option.value === value
              ? 'border-foam-deep text-ink'
              : 'border-transparent text-muted hover:border-foam hover:text-ink',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
