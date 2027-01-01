/** Nexus mark: two rack uprights joined by a chute, next to the wordmark. */
export function Logo() {
  return (
    <span className="flex items-center gap-3">
      <svg viewBox="0 0 20 20" className="h-7 w-7" aria-hidden="true">
        <path fill="#ffffff" d="M0 0h6v20H0zM14 0h6v20h-6z" />
        <path fill="#f3aebb" d="M6 0l8 12v8L6 8z" />
      </svg>
      <span className="font-display text-3xl font-extrabold leading-none text-white">Nexus</span>
    </span>
  );
}
