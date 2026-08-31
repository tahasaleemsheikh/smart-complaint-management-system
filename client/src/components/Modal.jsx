import { useEffect, useRef } from 'react';

/**
 * Dialog shell. Closes on Escape and on backdrop click, locks page scroll while
 * open, and moves focus inside so the keyboard doesn't stay behind the overlay.
 */
export default function Modal({ open, onClose, title, description, children, footer }) {
  const panelRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Focus the first control, or the panel itself if there isn't one.
    const focusable = panelRef.current?.querySelector(
      'input, select, textarea, button, [tabindex]:not([tabindex="-1"])'
    );
    (focusable ?? panelRef.current)?.focus();

    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center"
      style={{ background: 'rgba(0,0,0,0.45)' }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="card animate-in w-full max-w-md overflow-hidden shadow-2xl outline-none"
      >
        <div className="border-b border-[color:var(--hairline)] px-4 py-3">
          <h2 className="font-semibold">{title}</h2>
          {description ? (
            <p className="mt-0.5 text-xs text-[color:var(--text-muted)]">{description}</p>
          ) : null}
        </div>

        <div className="max-h-[70vh] overflow-y-auto px-4 py-4">{children}</div>

        {footer ? (
          <div className="flex justify-end gap-2 border-t border-[color:var(--hairline)] px-4 py-3">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}
