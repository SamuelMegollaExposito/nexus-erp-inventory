import { useEffect, useState } from 'react';

/**
 * @description Returns `value` after it has stopped changing for `delayMs`.
 * Used to avoid one request per keystroke in search boxes.
 * @param value - Source value.
 * @param delayMs - Debounce delay in milliseconds.
 * @returns The debounced value.
 */
export function useDebouncedValue<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}
