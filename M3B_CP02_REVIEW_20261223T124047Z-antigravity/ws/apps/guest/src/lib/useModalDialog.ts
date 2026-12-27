import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

// R04-H G03: shared modal focus lifecycle for guest sheets (cart, dish detail), following the
// WAI-ARIA APG modal dialog pattern: initial focus inside, Tab/Shift+Tab contained, Escape closes the
// topmost modal only, background inert and scroll-locked, focus returned to the opener on close.

const FOCUSABLE =
  'a[href], area[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';

const modalStack: HTMLElement[] = [];
let scrollLockCount = 0;
let previousBodyOverflow = '';

export function getFocusable(container: HTMLElement): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (el) => !el.closest('[inert]') && el.getAttribute('aria-hidden') !== 'true',
  );
}

function inertBackground(dialog: HTMLElement): HTMLElement[] {
  const changed: HTMLElement[] = [];
  let node: HTMLElement | null = dialog;
  while (node && node.parentElement && node !== document.body) {
    for (const sibling of node.parentElement.children) {
      if (sibling === node || !(sibling instanceof HTMLElement)) continue;
      if (sibling.tagName === 'SCRIPT' || sibling.hasAttribute('inert')) continue;
      sibling.setAttribute('inert', '');
      changed.push(sibling);
    }
    node = node.parentElement;
  }
  return changed;
}

export function useModalDialog(onClose: () => void): RefObject<HTMLDivElement | null> {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  useLayoutEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    modalStack.push(dialog);
    const inerted = inertBackground(dialog);

    if (scrollLockCount === 0) {
      previousBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    scrollLockCount += 1;

    const first = getFocusable(dialog)[0];
    (first ?? dialog).focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (modalStack[modalStack.length - 1] !== dialog) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const focusables = getFocusable(dialog);
      if (focusables.length === 0) {
        e.preventDefault();
        dialog.focus();
        return;
      }
      const firstEl = focusables[0]!;
      const lastEl = focusables[focusables.length - 1]!;
      const active = document.activeElement;
      const inside = active instanceof Node && dialog.contains(active);
      if (e.shiftKey && (active === firstEl || !inside || active === dialog)) {
        e.preventDefault();
        lastEl.focus();
      } else if (!e.shiftKey && (active === lastEl || !inside)) {
        e.preventDefault();
        firstEl.focus();
      }
    };
    // Keep focus inside if something outside (e.g. a pointer press on the backdrop) would take it away.
    const onFocusIn = (e: FocusEvent) => {
      if (modalStack[modalStack.length - 1] !== dialog) return;
      if (e.target instanceof Node && !dialog.contains(e.target)) {
        (getFocusable(dialog)[0] ?? dialog).focus();
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('focusin', onFocusIn, true);

    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('focusin', onFocusIn, true);
      for (const el of inerted) el.removeAttribute('inert');
      const idx = modalStack.lastIndexOf(dialog);
      if (idx >= 0) modalStack.splice(idx, 1);
      scrollLockCount = Math.max(0, scrollLockCount - 1);
      if (scrollLockCount === 0) document.body.style.overflow = previousBodyOverflow;
      // Return focus only to a still-attached, still-focusable opener: never to a stale node.
      if (opener && opener.isConnected && !opener.closest('[inert]') && !(opener as HTMLButtonElement).disabled) {
        opener.focus();
      }
    };
  }, []);

  return dialogRef;
}
