import { useCallback, useEffect, useRef, useState } from 'react';
import { Text } from '@astryxdesign/core/Text';
import { RotateCcw, Undo2 } from 'lucide-react';
import { useT } from '../../../i18n';
import { Button } from '../../../ui';
import { STROKE } from '../../../ui/icons';
import { buzz, useWakeLock } from '../../pulse/components/device';
import { Ring } from '../../pulse/components/shared';
import { COUNT_MS } from '../logic/taps';

/**
 * One-minute tap counter (IMCI counts for a full minute). The timer starts at the first tap (breath 1).
 * Big pad for touch, Space bar for keyboards, Undo / Start over, live count announced politely.
 */
/** Position on the one-minute line, in percent. */
const pct = (ms: number) => Math.min(100, Math.max(0, (ms / COUNT_MS) * 100));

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
  const padLabel = start === undefined ? t('tap.first') : t('tap.breaths');

  return (
    <div className="breath-counter">
      <Ring value={elapsed / COUNT_MS} size={264} stroke={14}>
        <button
          ref={padRef}
          type="button"
          className="breath-pad"
          // starts with the words on the pad, so voice control finds it; the count is announced by the live region below
          aria-label={`${padLabel}. ${t('tap.padAria')}`}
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
          <span className="breath-pad__count" aria-hidden="true">
            {count}
          </span>
          <span className="breath-pad__label">{padLabel}</span>
        </button>
      </Ring>
      {/* the real signal: one tick per counted breath along the 60 s minute (display only) */}
      <div aria-hidden="true">
        <div className="breath-ticks">
          <span className="breath-ticks__fill" style={{ inlineSize: `${pct(elapsed)}%` }} />
          {start !== undefined &&
            taps.map((x) => <span key={x} className="breath-ticks__tick" style={{ insetInlineStart: `${pct(x - start)}%` }} />)}
        </div>
        <div className="breath-ticks__scale">
          <bdi dir="ltr">0</bdi>
          <bdi dir="ltr">{COUNT_MS / 1000} s</bdi>
        </div>
      </div>
      <p className="breath-counter__time" aria-hidden={start === undefined}>
        {start === undefined ? t('tap.pad') : t('tap.left', { s: Math.max(0, secondsLeft) })}
      </p>
      <p id="breath-count-live" className="sr-only" aria-live="polite">
        {t('tap.count', { n: count })}
      </p>
      <div className="breath-counter__actions">
        <Button
          variant="secondary"
          size="md"
          disabled={!count}
          icon={<Undo2 size={18} strokeWidth={STROKE} aria-hidden="true" />}
          onClick={() => setTaps((p) => p.slice(0, -1))}
        >
          {t('tap.undo')}
        </Button>
        <Button
          variant="ghost"
          size="md"
          disabled={!count}
          icon={<RotateCcw size={18} strokeWidth={STROKE} aria-hidden="true" />}
          onClick={() => setTaps([])}
        >
          {t('tap.restart')}
        </Button>
      </div>
      <Text type="supporting" color="secondary" justify="center" display="block">
        {t('tap.keys')}
      </Text>
    </div>
  );
}
