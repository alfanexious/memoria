import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  text: string;
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = popoverRef.current;
    if (!el) return;

    if (!toast) {
      if (el.matches(':popover-open')) {
        el.hidePopover();
      }
      return;
    }

    if (typeof el.showPopover === 'function' && !el.matches(':popover-open')) {
      el.showPopover();
    }

    const nav = navigator as Navigator & { ariaNotify?: (msg: string) => void };
    if (typeof nav.ariaNotify === 'function') {
      nav.ariaNotify(toast.text);
    }

    const timer = window.setTimeout(() => {
      if (el.contains(document.activeElement)) return;
      onDismiss();
    }, 3200);

    return () => window.clearTimeout(timer);
  }, [toast, onDismiss]);

  return (
    <div role="region" aria-label="Notifications">
      <div
        ref={popoverRef}
        id="app-toast"
        {...({ popover: 'manual' } as Record<string, string>)}
        className="toast-popover"
      >
        {toast && (
          <div className="flex items-center gap-3 rounded-md border border-[var(--border-hairline)] bg-[var(--text-primary)] px-3.5 py-2 text-xs font-medium text-[var(--bg-surface)] shadow-md">
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Close notification"
              className="rounded p-0.5 opacity-75 transition hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          </div>
        )}
      </div>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {toast?.text ?? ''}
      </div>
    </div>
  );
}
