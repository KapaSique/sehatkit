import { useSyncExternalStore } from 'react';

/**
 * PWA state shared by the shell: "works offline" readiness, online/offline, the install prompt and app updates.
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
  /**
   * The next step towards a new version that is already downloaded: first "let its service worker take over", then
   * "reload the page". Call it only when a reload interrupts nothing.
   */
  applyUpdate: (() => void) | null;
  /** How long the screen has to be open before `applyUpdate`, in ms. */
  updateDelay: number;
}

let deferred: BeforeInstallPromptEvent | null = null;
let state: PwaState = {
  offlineReady: typeof navigator !== 'undefined' && !!navigator.serviceWorker?.controller,
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  canInstall: false,
  installed: typeof matchMedia !== 'undefined' && matchMedia('(display-mode: standalone)').matches,
  applyUpdate: null,
  updateDelay: 0,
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

export function markUpdateReady(applyUpdate: () => void, updateDelay = 0): void {
  set({ applyUpdate, updateDelay });
}

/** The crash screen's reload: into the new version when one is waiting, and in any case after three seconds. */
export function reloadApp(): void {
  if (!state.applyUpdate) {
    location.reload();
    return;
  }
  state.applyUpdate();
  setTimeout(() => location.reload(), 3000);
}

/**
 * Screens a reload would interrupt: answers or input not saved yet, and results being read or scanned (a reload there
 * scrolls to the top, closes the opened results and takes the QR code away from the camera).
 */
const HOLDS = new Set(['onboarding', 'profile', 'test', 'calibrate', 'chw', 'results', 'card', 'r']);

/** True when the app may reload into a new version on this screen without losing anything. */
export function canReloadOn(page: string, onboarded: boolean): boolean {
  return onboarded ? !HOLDS.has(page) : page === 'about';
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
