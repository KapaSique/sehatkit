import { useSyncExternalStore } from 'react';

interface Toast {
  text: string;
  /** Something did not work: shown with a warning glyph instead of a check. */
  failed: boolean;
}

/** Tiny global toast store; <Toaster/> renders it in a polite live region. */
const NONE: Toast = { text: '', failed: false };
let current = NONE;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
function show(next: Toast) {
  current = next;
  listeners.forEach((l) => l());
}

/** Show `text` in the polite live region for `ms` milliseconds (replaces any toast already showing). */
export function toast(text: string, { ms = 3200, failed = false }: { ms?: number; failed?: boolean } = {}): void {
  show({ text, failed });
  clearTimeout(timer);
  timer = setTimeout(() => show(NONE), ms);
}

export function useToast(): Toast {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
}
