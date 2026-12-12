import { useSyncExternalStore } from 'react';

/** Tiny global toast store; <Toaster/> (parts.tsx) renders it in a polite live region. */
let toastText = '';
let toastTimer: ReturnType<typeof setTimeout> | undefined;
const toastListeners = new Set<() => void>();
const emitToast = () => toastListeners.forEach((l) => l());

export function toast(text: string): void {
  toastText = text;
  emitToast();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastText = '';
    emitToast();
  }, 3200);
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
