import { useEffect, useRef } from "react";

interface UseDialogA11yOptions {
  open: boolean;
  onClose: () => void;
}

const FOCUSABLE_SELECTOR = [
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "a[href]",
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

// Module-level stack so nested dialogs only let the topmost dialog handle Escape/Tab.
const openDialogStack: symbol[] = [];

export function pushDialogStack(id: symbol): void {
  if (!openDialogStack.includes(id)) {
    openDialogStack.push(id);
  }
}

export function popDialogStack(id: symbol): void {
  const idx = openDialogStack.indexOf(id);
  if (idx !== -1) {
    openDialogStack.splice(idx, 1);
  }
}

export function isTopmostDialog(id: symbol): boolean {
  return openDialogStack.length > 0 && openDialogStack[openDialogStack.length - 1] === id;
}

/**
 * Accessible modal/dialog controller (Phase 5):
 * - Captures previously focused element and restores focus on close.
 * - Moves initial focus inside dialog on open.
 * - Handles Escape in capture phase ONLY for the topmost open dialog, stopping
 *   propagation so parent nested dialogs or `usePageBack` do NOT simultaneously
 *   close or navigate away.
 * - Keeps Tab / Shift+Tab cycling cleanly inside the topmost dialog.
 */
export function useDialogA11y<T extends HTMLElement = HTMLDivElement>({
  open,
  onClose,
}: UseDialogA11yOptions) {
  const dialogRef = useRef<T | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const dialogIdRef = useRef<symbol>(Symbol("dialog"));
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open || typeof document === "undefined") return;

    const id = dialogIdRef.current;
    pushDialogStack(id);

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const focusTimer = window.setTimeout(() => {
      if (!isTopmostDialog(id)) return;
      const root = dialogRef.current;
      if (!root) return;
      const first = root.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
      if (first) first.focus();
      else root.focus();
    }, 0);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (!isTopmostDialog(id)) return;

      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        onCloseRef.current();
        return;
      }

      if (event.key === "Tab" && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        ).filter((el) => el.offsetParent !== null);
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;

        if (event.shiftKey && (active === first || !dialogRef.current.contains(active))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && active === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", handleKeyDown, true);
      popDialogStack(id);
      const prev = previousFocusRef.current;
      if (prev && prev.isConnected) {
        window.setTimeout(() => prev.focus(), 0);
      }
    };
  }, [open]);

  return dialogRef;
}
