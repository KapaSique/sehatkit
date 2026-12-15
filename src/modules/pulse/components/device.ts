import { useEffect } from 'react';

/** Keep the screen awake while `active` (Screen Wake Lock API; silently ignored where unsupported). */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    navigator.wakeLock
      .request('screen')
      .then((l) => {
        if (cancelled) void l.release();
        else lock = l;
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      if (lock) void lock.release().catch(() => undefined);
    };
  }, [active]);
}

/** Short vibration where supported (tactile feedback for taps and timer end). */
export function buzz(pattern: number | number[]): void {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(pattern);
    } catch {
      /* not allowed here */
    }
  }
}

/** Matches the user's reduced-motion preference. */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}

/** `?debug=pulse` in the address: show which camera is read and how well (see logic/probe.ts). */
export function debugPulse(): boolean {
  return typeof location !== 'undefined' && /[?&]debug=pulse\b/.test(location.href);
}
