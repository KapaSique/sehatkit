import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Response input for a listening screen: returns a de-duplicated `press` (pointerdown + click + key events of one
 * physical press count once) and a counter that drives the tap feedback. While `active`, Space / Enter anywhere on the
 * page also responds (keyboard and switch-access users).
 */
export function useListenInput(active: boolean, onPress: () => void): { press: () => void; tapCount: number } {
  const [tapCount, setTapCount] = useState(0);
  const last = useRef(-Infinity);
  const press = useCallback(() => {
    const now = performance.now();
    if (now - last.current < 250) return;
    last.current = now;
    setTapCount((n) => n + 1);
    onPress();
  }, [onPress]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === ' ' || e.key === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        press();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, press]);

  return { press, tapCount };
}
