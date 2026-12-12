import { useSyncExternalStore } from 'react';

/**
 * PWA state shared by the shell: "works offline" readiness, online/offline, and the install prompt.
 * `beforeinstallprompt` can fire before React mounts, so listeners are attached when this module is first imported
 * (main.tsx imports it before rendering).
 */

/** Chromium-only event, not in the TS DOM lib. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface PwaState {
  /** Service worker has precached the app — every screen works without internet. */
  offlineReady: boolean;
  online: boolean;
  canInstall: boolean;
  installed: boolean;
}

let deferred: BeforeInstallPromptEvent | null = null;
let state: PwaState = {
  offlineReady: typeof navigator !== 'undefined' && !!navigator.serviceWorker?.controller,
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  canInstall: false,
  installed: typeof matchMedia !== 'undefined' && matchMedia('(display-mode: standalone)').matches,
};

const listeners = new Set<() => void>();
function set(patch: Partial<PwaState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    set({ canInstall: true });
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    set({ canInstall: false, installed: true });
  });
  window.addEventListener('online', () => set({ online: true }));
  window.addEventListener('offline', () => set({ online: false }));
  navigator.serviceWorker?.ready.then(() => set({ offlineReady: true })).catch(() => undefined);
}

export function markOfflineReady(): void {
  set({ offlineReady: true });
}

/** Show the browser's install dialog. Resolves true when the user accepted. */
export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false;
  const e = deferred;
  deferred = null;
  set({ canInstall: false });
  await e.prompt();
  const choice = await e.userChoice;
  return choice.outcome === 'accepted';
}

export function usePwa(): PwaState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}
