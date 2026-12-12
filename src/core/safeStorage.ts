/**
 * localStorage writes that never throw. Storage can be blocked (private mode, disabled cookies, embedded webviews) or
 * full (QuotaExceededError). The app then keeps working from memory for this session; listeners (the shell shows a
 * non-blocking toast) are told about the failure so the user knows results will not be kept after closing.
 */
type Listener = () => void;
const listeners = new Set<Listener>();

/** Subscribe to write failures. Returns the unsubscribe function. */
export function onStorageError(l: Listener): () => void {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

function guard(write: () => void): boolean {
  try {
    write();
    return true;
  } catch {
    listeners.forEach((l) => l());
    return false;
  }
}

/** `localStorage.setItem` that reports failure instead of throwing. */
export function safeSetItem(key: string, value: string): boolean {
  return guard(() => localStorage.setItem(key, value));
}

/** `localStorage.removeItem` that reports failure instead of throwing. */
export function safeRemoveItem(key: string): boolean {
  return guard(() => localStorage.removeItem(key));
}
