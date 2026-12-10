import { useEffect, useRef, type RefObject } from 'react';

/** Dismisses floating menus/popovers on outside pointerdown or Escape key. */
export function useClickOutside(
  ref: RefObject<HTMLElement | null>,
  active: boolean,
  onClose: () => void,
  dismissOnEscape = true
) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!active) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) onCloseRef.current();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (dismissOnEscape && e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('pointerdown', onPointerDown);
    if (dismissOnEscape) window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      if (dismissOnEscape) window.removeEventListener('keydown', onKeyDown);
    };
  }, [ref, active, dismissOnEscape]);
}
