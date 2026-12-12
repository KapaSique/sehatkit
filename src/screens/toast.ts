import { useSyncExternalStore } from 'react';

/** Tiny global toast store; <Toaster/> (parts.tsx) renders it in a polite live region. */
let toastText = '';
let toastTimer: ReturnType<typeof setTimeout> | undefined;
const toastListeners = new Set<() => void>();
const emitToast = () => toastListeners.forEach((l) => l());

/** Show `text` in the polite live region for `ms` milliseconds (replaces any toast already showing). */
export function toast(text: string, ms = 3200): void {
  toastText = text;
  emitToast();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastText = '';
    emitToast();
  }, ms);
}

export function useToastText(): string {
  return useSyncExternalStore(
    (l) => {
      toastListeners.add(l);
      return () => toastListeners.delete(l);
    },
    () => toastText,
  );
}
