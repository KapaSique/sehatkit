import { useCallback, useEffect, useRef, useState } from 'react';
import { useT } from '../../../i18n';
import { Button } from '../../../ui';
import { Ring, buzz, useWakeLock } from '../../pulse/components/shared';
import { COUNT_MS } from '../logic/taps';

/**
 * One-minute tap counter (IMCI counts for a full minute). The timer starts at the first tap (breath 1).
 * Big pad for touch, Space bar for keyboards, Undo / Start over, live count announced politely.
 */
export function TapCounter({ onDone }: { onDone: (taps: number[]) => void }) {
  const t = useT('breath');
  const [taps, setTaps] = useState<number[]>([]);
  const [now, setNow] = useState(0);
  const [flash, setFlash] = useState(0);
  const padRef = useRef<HTMLButtonElement>(null);
  const lastKeyTap = useRef(0);
  const finished = useRef(false);
  const start = taps[0];
  const elapsed = start === undefined ? 0 : Math.max(0, now - start);
  const done = start !== undefined && elapsed >= COUNT_MS;
  useWakeLock(true);

  useEffect(() => padRef.current?.focus(), []);

  useEffect(() => {
    if (start === undefined) return;
    const id = window.setInterval(() => setNow(performance.now()), 200);
    return () => window.clearInterval(id);
  }, [start]);

  useEffect(() => {
    if (!done || finished.current || start === undefined) return;
    finished.current = true;
    buzz([200, 120, 200]);
    onDone(taps.filter((x) => x - start < COUNT_MS));
  }, [done, taps, start, onDone]);

  const tap = useCallback(() => {
    if (finished.current) return;
    const ts = performance.now();
    setTaps((prev) => (prev.length && ts - prev[0] >= COUNT_MS ? prev : [...prev, ts]));
    setNow(ts);
    setFlash((f) => f + 1);
    buzz(12);
  }, []);

  // Space taps from anywhere on the page except other controls.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== ' ' && e.code !== 'Space') return;
      const el = e.target instanceof Element ? e.target : null;
      if (el && el !== padRef.current && el.closest('button, input, select, textarea, a')) return;
      e.preventDefault();
      if (e.repeat) return;
      lastKeyTap.current = Date.now();
      tap();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tap]);

  const secondsLeft = Math.ceil((COUNT_MS - elapsed) / 1000);
  const count = taps.length;

  return (
    <div className="breath-counter">
      <Ring value={elapsed / COUNT_MS} size={264} stroke={14}>
        <button
          ref={padRef}
          type="button"
          className="breath-pad"
          aria-label={t('tap.padAria')}
          aria-describedby="breath-count-live"
          onPointerDown={(e) => {
            if (e.pointerType !== 'mouse' || e.button === 0) tap();
          }}
          onClick={(e) => {
            // keyboard Enter / assistive-technology activation (pointer taps are handled on pointerdown)
            if (e.detail === 0 && Date.now() - lastKeyTap.current > 500) tap();
          }}
        >
          <span key={flash} className={`breath-pad__ripple ${flash ? 'is-on' : ''}`} aria-hidden="true" />
          <span className="breath-pad__count">{count}</span>
          <span className="breath-pad__label">{start === undefined ? t('tap.first') : t('tap.breaths')}</span>
        </button>
      </Ring>
      <p className="breath-counter__time" aria-hidden={start === undefined}>
        {start === undefined ? t('tap.pad') : t('tap.left', { s: Math.max(0, secondsLeft) })}
      </p>
      <p id="breath-count-live" className="sr-only" aria-live="polite">
        {t('tap.count', { n: count })}
      </p>
      <div className="breath-counter__actions">
        <Button variant="secondary" size="md" disabled={!count} onClick={() => setTaps((p) => p.slice(0, -1))}>
          {t('tap.undo')}
        </Button>
        <Button variant="ghost" size="md" disabled={!count} onClick={() => setTaps([])}>
          {t('tap.restart')}
        </Button>
      </div>
      <p className="breath-hint">{t('tap.keys')}</p>
    </div>
  );
}
