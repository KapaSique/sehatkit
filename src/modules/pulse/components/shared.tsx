import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { ArrowRight, type LucideIcon } from 'lucide-react';
import type { Status } from '../../../core/types';
import { useSpeak, useSpeakOnChange } from '../../../core/voice';
import { useT } from '../../../i18n';
import { Button, Progress, Screen, SpeakButton, StatusBadge } from '../../../ui';
import { STROKE } from '../../../ui/icons';
import { useStepFocus } from '../../../ui/useStepFocus';
import './shared.css';

/**
 * Small widgets shared by the sensor modules (pulse, breath, colour): voice row, one-instruction-per-screen pager,
 * progress ring, live waveform, the result report and the gauge. Class prefix: pulse-.
 * Flat paper and ink: no orb, glow or gradient here (the orb never appears in a test or while measuring).
 */

/** Reads `text` aloud when it appears/changes and offers a button to repeat it. */
export function Speak({ text }: { text: string }) {
  const say = useSpeak();
  const t = useT();
  useSpeakOnChange(text);
  return <SpeakButton onSpeak={() => say(text)} label={t('listen')} />;
}

/**
 * Instruction header: a glyph tile (ink on muted paper), the heading and a read-aloud button.
 * `kicker` is a small line above the heading; `tone="urgent"` makes the tile solid red (IMCI urgent).
 */
export function Lead({
  icon,
  title,
  speak,
  kicker,
  tone = 'brand',
}: {
  icon?: ReactNode;
  title: ReactNode;
  speak: string;
  kicker?: ReactNode;
  tone?: 'brand' | 'urgent';
}) {
  const heading = (
    <VStack gap={1} className="pulse-lead__text">
      {kicker && (
        <Text type="label" color="secondary" hasTabularNumbers className="pulse-kicker">
          {kicker}
        </Text>
      )}
      <Heading level={2} textWrap="balance" className="pulse-lead__title">
        {title}
      </Heading>
    </VStack>
  );
  // Without a glyph: heading and read-aloud side by side. With one: the tile and the button share a row and the
  // heading gets the full width (shorter lines read more easily).
  if (!icon) {
    return (
      <HStack gap={3} vAlign="start" className="pulse-lead">
        {heading}
        <Speak text={speak} />
      </HStack>
    );
  }
  return (
    <VStack gap={3} className="pulse-lead">
      <HStack gap={3} hAlign="between" vAlign="center">
        <span className={`pulse-tile pulse-tile--${tone}`} aria-hidden="true">
          {icon}
        </span>
        <Speak text={speak} />
      </HStack>
      {heading}
    </VStack>
  );
}

/**
 * One instruction per screen: a set-up checklist shown step by step, each with a large line glyph, big text and
 * read aloud once. "Next" moves on; the last step shows the real action (`doneLabel`). Back steps back, then
 * leaves through `onExit`. `illustration` (the set-up drawing) stays under every step; `note` shows on the last.
 */
export function StepScreen({
  title,
  heading,
  steps,
  illustration,
  note,
  doneLabel,
  onDone,
  onExit,
}: {
  title: string;
  heading: string;
  steps: { icon: LucideIcon; text: string }[];
  illustration?: ReactNode;
  note?: ReactNode;
  doneLabel: string;
  onDone: () => void;
  onExit: () => void;
}) {
  const t = useT();
  const [i, setI] = useState(0);
  useStepFocus(i);
  const step = steps[Math.min(i, steps.length - 1)];
  const last = i >= steps.length - 1;
  const Icon = step.icon;
  const count = `${i + 1} / ${steps.length}`;
  return (
    <Screen
      title={title}
      onBack={() => (i > 0 ? setI(i - 1) : onExit())}
      footer={
        <Button block onClick={() => (last ? onDone() : setI(i + 1))}>
          {last ? doneLabel : t('next')}
        </Button>
      }
    >
      <VStack gap={2}>
        <HStack gap={3} hAlign="between" vAlign="center">
          <Text type="label" color="secondary">
            {heading}
          </Text>
          <Text type="label" color="secondary" hasTabularNumbers>
            <bdi dir="ltr">{count}</bdi>
          </Text>
        </HStack>
        <Progress value={i + 1} max={steps.length} label={`${heading}: ${count}`} />
      </VStack>
      <Card padding={5} {...({ className: 'pulse-step' } as object)}>
        <VStack gap={4}>
          <HStack gap={3} hAlign="between" vAlign="start">
            <span className="pulse-glyph" aria-hidden="true">
              <Icon size={40} strokeWidth={STROKE} />
            </span>
            <Speak text={step.text} />
          </HStack>
          <div aria-live="polite">
            <Heading level={2} textWrap="pretty" className="pulse-lead__title pulse-step__text">
              {step.text}
            </Heading>
          </div>
        </VStack>
      </Card>
      {illustration && <div className="pulse-panel pulse-panel--quiet">{illustration}</div>}
      {last && note}
    </Screen>
  );
}

/** What the check needs (light, helper, camera, minutes): icon + words, like the home rows. */
export function Needs({ items }: { items: { icon: LucideIcon; label: string }[] }) {
  return (
    <ul className="pulse-needs">
      {items.map(({ icon: Icon, label }) => (
        <li key={label} className="pulse-needs__item">
          <Icon size={18} strokeWidth={STROKE} aria-hidden="true" />
          <Text type="label">{label}</Text>
        </li>
      ))}
    </ul>
  );
}

/** A large tabular value with its muted unit (about 2.2 : 1). Visual only: the same value is in nearby text. */
export function Figure({ value, unit }: { value: ReactNode; unit?: ReactNode }) {
  return (
    <p className="pulse-figure" aria-hidden="true">
      <bdi dir="ltr" className="pulse-figure__value">
        {value}
      </bdi>
      {unit && <span className="pulse-figure__unit">{unit}</span>}
    </p>
  );
}

/**
 * Result report, in reading order: status stamp (the shared StatusBadge), the band sentence, the value with its
 * unit, details (gauge with printed cut-offs, plate marks) and a small source line. Status is shown once.
 */
export function Report({
  status,
  figure,
  summary,
  source,
  children,
}: {
  status: Status;
  figure?: ReactNode;
  summary: ReactNode;
  source?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <Card padding={5} {...({ className: 'pulse-report' } as object)}>
      <VStack gap={4}>
        <HStack>
          <StatusBadge status={status} />
        </HStack>
        <Text type="large" weight="semibold" display="block" textWrap="pretty" className="pulse-report__summary">
          {summary}
        </Text>
        {figure}
        {children != null && children !== false && <div className="pulse-report__detail">{children}</div>}
        {source && (
          <Text type="supporting" color="secondary" hasTabularNumbers display="block">
            {source}
          </Text>
        )}
      </VStack>
    </Card>
  );
}

/** "What you can do": the advice as a short list with arrow bullets. */
export function AdviceList({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <VStack gap={3} className="pulse-advice">
      <Heading level={3}>{title}</Heading>
      <ul className="pulse-advice__list">
        {items.map((s) => (
          <li key={s} className="pulse-advice__item">
            <ArrowRight className="sk-flip pulse-advice__bullet" size={18} strokeWidth={2} aria-hidden="true" />
            <Text textWrap="pretty">{s}</Text>
          </li>
        ))}
      </ul>
    </VStack>
  );
}

/** White card for a live sensor reading: a label, the current reading and the real signal (a waveform). */
export function Monitor({ kicker, headline, children }: { kicker?: ReactNode; headline?: ReactNode; children?: ReactNode }) {
  return (
    <Card padding={4} {...({ className: 'pulse-monitor' } as object)}>
      <VStack gap={2}>
        {kicker && (
          <Text type="supporting" color="secondary">
            {kicker}
          </Text>
        )}
        {headline}
        {children}
      </VStack>
    </Card>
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
  const ticks = zones.slice(1).map((z) => z.from);
  // Two cut-offs close together (37 and 40 breaths) would print over each other: lean the pair apart.
  const near = (a: number | undefined, b: number) => a !== undefined && Math.abs(a - b) / (max - min) < 0.09;
  return (
    <div className="pulse-gauge" role="img" aria-label={ariaLabel}>
      <div className="pulse-gauge__track">
        {zones.map((z) => {
          // keep the zone's word clear of the marker: push it to the roomier side when the value is in this zone
          const at = value >= z.from && value <= z.to ? (value - z.from) / (z.to - z.from || 1) : -1;
          const side = at < 0.2 || at > 0.8 ? 'center' : at < 0.5 ? 'end' : 'start';
          return (
          <div
            key={`${z.from}-${z.to}`}
            className={`pulse-gauge__zone pulse-gauge__zone--${z.tone} pulse-gauge__zone--label-${side}`}
            style={{ insetInlineStart: pct(z.from), width: `calc(${pct(z.to)} - ${pct(z.from)})` }}
          >
            {/* too narrow to fit a word: the zone keeps its colour, tick numbers and the aria-label carry the meaning */}
            {(z.to - z.from) / (max - min) >= 0.12 && <span className="pulse-gauge__zonelabel">{z.label}</span>}
          </div>
          );
        })}
        <div className="pulse-gauge__marker" style={{ insetInlineStart: pct(value) }}>
          <span className="pulse-gauge__value">{valueLabel}</span>
        </div>
      </div>
      <div className="pulse-gauge__ticks" aria-hidden="true">
        {ticks.map((v, i) => (
          <span
            key={v}
            className={near(ticks[i + 1], v) ? 'is-before' : near(ticks[i - 1], v) ? 'is-after' : undefined}
            style={{ insetInlineStart: pct(v) }}
          >
            {v}
          </span>
        ))}
      </div>
    </div>
  );
}
