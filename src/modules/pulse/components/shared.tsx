import { useEffect, useRef, type ReactNode } from 'react';
import { useSpeak, useSpeakOnChange } from '../../../core/voice';
import { useT } from '../../../i18n';
import { SpeakButton } from '../../../ui';
import './shared.css';

/**
 * Small widgets shared by the sensor modules (pulse, breath, colour): voice row, progress ring, live waveform.
 */

/** Reads `text` aloud when it appears/changes and offers a button to repeat it. */
export function Speak({ text }: { text: string }) {
  const say = useSpeak();
  const t = useT();
  useSpeakOnChange(text);
  return <SpeakButton onSpeak={() => say(text)} label={t('listen')} />;
}

/** Instruction header: big picture, heading and a read-aloud button. */
export function Lead({ icon, title, speak }: { icon?: ReactNode; title: ReactNode; speak: string }) {
  return (
    <div className="pulse-lead">
      {icon && (
        <span className="pulse-lead__icon" aria-hidden="true">
          {icon}
        </span>
      )}
      <h2 className="pulse-lead__title">{title}</h2>
      <Speak text={speak} />
    </div>
  );
}

/** Circular progress (0–1) with content in the middle. Decorative: pair with a text/ARIA progress elsewhere. */
export function Ring({
  value,
  size = 220,
  stroke = 12,
  children,
  tone = 'brand',
}: {
  value: number;
  size?: number;
  stroke?: number;
  children?: ReactNode;
  tone?: 'brand' | 'urgent';
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="pulse-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle className="pulse-ring__track" cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} fill="none" />
        <circle
          className={`pulse-ring__bar pulse-ring__bar--${tone}`}
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v)}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="pulse-ring__inner">{children}</div>
    </div>
  );
}

function cssVar(el: Element, name: string, fallback: string): string {
  return getComputedStyle(el).getPropertyValue(name).trim() || fallback;
}

/**
 * Waveform canvas. Either static `data`, or a live source `getData` polled on every animation frame while mounted.
 * Auto-scales to the visible data; optional `markers` (sample indices) draw beat dots.
 */
export function Wave({
  data,
  getData,
  markers,
  height = 90,
  label,
}: {
  data?: ArrayLike<number>;
  getData?: () => { values: ArrayLike<number>; markers?: number[] };
  markers?: number[];
  height?: number;
  label: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const draw = (values: ArrayLike<number>, marks?: number[]) => {
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth || 300;
      const h = height;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = cssVar(canvas, '--line', '#ddd');
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();
      const n = values.length;
      if (n < 2) return;
      let lo = Infinity;
      let hi = -Infinity;
      for (let i = 0; i < n; i++) {
        if (values[i] < lo) lo = values[i];
        if (values[i] > hi) hi = values[i];
      }
      const span = hi - lo || 1;
      const x = (i: number) => (i / (n - 1)) * w;
      const y = (v: number) => h - 6 - ((v - lo) / span) * (h - 12);
      ctx.strokeStyle = cssVar(canvas, '--brand', '#0e6b66');
      ctx.lineWidth = 2.5;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i < n; i++) (i ? ctx.lineTo : ctx.moveTo).call(ctx, x(i), y(values[i]));
      ctx.stroke();
      if (marks?.length) {
        ctx.fillStyle = cssVar(canvas, '--urgent', '#b42318');
        for (const m of marks) {
          if (m < 0 || m >= n) continue;
          ctx.beginPath();
          ctx.arc(x(m), y(values[m]), 4, 0, 2 * Math.PI);
          ctx.fill();
        }
      }
    };
    if (!getData) {
      draw(data ?? [], markers);
      return;
    }
    let raf = 0;
    const loop = () => {
      const d = getData();
      draw(d.values, d.markers);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [data, getData, markers, height]);

  return <canvas ref={ref} className="pulse-wave" style={{ height }} role="img" aria-label={label} />;
}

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

/** Gauge: a value on a horizontal scale with labelled zones (text + colour, never colour alone). */
export function Gauge({
  value,
  min,
  max,
  zones,
  valueLabel,
  ariaLabel,
}: {
  value: number;
  min: number;
  max: number;
  zones: { from: number; to: number; tone: 'pass' | 'monitor' | 'refer' | 'urgent'; label: string }[];
  valueLabel: string;
  ariaLabel: string;
}) {
  const pct = (v: number) => `${(Math.max(0, Math.min(1, (v - min) / (max - min))) * 100).toFixed(2)}%`;
  return (
    <div className="pulse-gauge" role="img" aria-label={ariaLabel}>
      <div className="pulse-gauge__track">
        {zones.map((z) => (
          <div
            key={`${z.from}-${z.to}`}
            className={`pulse-gauge__zone pulse-gauge__zone--${z.tone}`}
            style={{ insetInlineStart: pct(z.from), width: `calc(${pct(z.to)} - ${pct(z.from)})` }}
          >
            {/* too narrow to fit a word: the zone keeps its colour, tick numbers and the aria-label carry the meaning */}
            {(z.to - z.from) / (max - min) >= 0.12 && <span className="pulse-gauge__zonelabel">{z.label}</span>}
          </div>
        ))}
        <div className="pulse-gauge__marker" style={{ insetInlineStart: pct(value) }}>
          <span className="pulse-gauge__value">{valueLabel}</span>
        </div>
      </div>
      <div className="pulse-gauge__ticks" aria-hidden="true">
        {zones.slice(1).map((z) => (
          <span key={z.from} style={{ insetInlineStart: pct(z.from) }}>
            {z.from}
          </span>
        ))}
      </div>
    </div>
  );
}
