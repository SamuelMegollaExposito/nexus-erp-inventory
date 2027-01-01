import { useEffect, useRef, type ReactNode } from 'react';
import { Button } from './Button';

/** Accessible side sheet closed with Escape, the backdrop or its close button. */
export function Modal({
  open,
  title,
  description,
  onClose,
  children,
  footer,
}: {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // Move focus into the sheet on opening and hand it back on closing.
  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement;
    panel.current?.focus();
    return () => {
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-pine-dark/70" onClick={onClose} />
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className="relative flex h-full w-full max-w-xl flex-col bg-white outline-none"
      >
        <div className="bg-foam px-6 pb-6 pt-5 sm:px-8">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="font-semibold underline decoration-2 underline-offset-4 hover:no-underline"
            >
              Close
            </button>
          </div>
          <h2 id="modal-title" className="text-5xl leading-[0.95]">
            {title}
          </h2>
          {description && <p className="mt-2">{description}</p>}
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-7 sm:px-8">{children}</div>
        {footer && (
          <div className="flex items-center justify-between gap-4 border-t-[3px] border-ink px-6 py-4 sm:px-8">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

/** Dismiss action for a sheet's footer. */
export function CancelButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="text" onClick={onClick}>
      Cancel
    </Button>
  );
}
