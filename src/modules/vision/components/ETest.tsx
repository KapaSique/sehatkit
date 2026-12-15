import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { Text } from '@astryxdesign/core/Text';
import { X } from 'lucide-react';
import { useT } from '../../../i18n';
import { Button, Progress, Screen } from '../../../ui';
import { STROKE } from '../../../ui/icons';
import { maxRenderableLogMAR, minRenderableLogMAR, optotypeHeightPx } from '../logic/optotype';
import {
  answerStaircase,
  type Dir,
  type EyeAcuity,
  levelProgress,
  type Rng,
  staircaseResult,
  startStaircase,
  trialInLevel,
} from '../logic/staircase';
import { DirectionPad } from './DirectionPad';
import { Optotype } from './Optotype';

/** Thinnest stroke we trust the screen to draw at true size (CSS px). */
const MIN_STROKE_PX = 1;
/** Minimum swipe length (CSS px) to count as an answer. */
const SWIPE_PX = 36;
/** Short blank between letters so each new E is noticed and double taps are ignored. */
const BLANK_MS = 220;
/** Below this height the letter and the answer pad do not fit under the page header (see vision.css, same value). */
const SHORT_SCREEN_PX = 740;

const KEY_DIR: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };

function haptic() {
  try {
    navigator.vibrate?.(15);
  } catch {
    /* vibration unsupported or blocked */
  }
}

export interface ETestProps {
  title: string;
  distanceMm: number;
  pxPerMm: number;
  /** Largest line requested (logMAR); reduced automatically if it does not fit on the screen. */
  start: number;
  /** Smallest line the procedure is designed to reach (logMAR). */
  floor?: number;
  /** helper: someone else answers for the person far away; self: the person taps (near test, one hand). */
  mode: 'helper' | 'self';
  /** Text for the current line, e.g. "6/18" or "N10". */
  sizeLabel: (logMAR: number) => string;
  /** Builds the aria-live progress text. */
  progressText: (size: string, n: number) => string;
  hint: string;
  onDone: (r: EyeAcuity) => void;
  onStop: () => void;
  rng?: Rng;
}

/** One run of the tumbling-E staircase (one eye, or both eyes for near). */
export function ETest({
  title,
  distanceMm,
  pxPerMm,
  start,
  floor = 0,
  mode,
  sizeLabel,
  progressText,
  hint,
  onDone,
  onStop,
  rng = Math.random,
}: ETestProps) {
  const t = useT('vision');

  // Screen-dependent range, fixed for the whole run.
  const { top, bottom, boxPx } = useMemo(() => {
    const w = typeof window !== 'undefined' ? window.innerWidth : 360;
    const h = typeof window !== 'undefined' ? window.innerHeight : 640;
    const box = Math.max(120, Math.min(Math.min(w, 600) - 64, h * (mode === 'self' ? 0.3 : 0.4)));
    const hi = Math.min(start, maxRenderableLogMAR(distanceMm, pxPerMm, box - 16));
    const lo = Math.min(hi, Math.max(floor, minRenderableLogMAR(distanceMm, pxPerMm, MIN_STROKE_PX)));
    return { top: hi, bottom: lo, boxPx: box };
  }, [distanceMm, pxPerMm, start, floor, mode]);

  // one generator for the whole run, also when the caller passes a new function on a later render
  const [random] = useState(() => rng);
  const [st, setSt] = useState(() => startStaircase({ start: top, floor: bottom }, random));
  const [blank, setBlank] = useState(false);
  const busy = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const answer = useCallback(
    (d: Dir | null) => {
      if (busy.current || st.done) return;
      haptic();
      const next = answerStaircase(st, d, random);
      if (next.done) {
        busy.current = true;
        onDone(staircaseResult(next));
        return;
      }
      busy.current = true;
      setBlank(true);
      setSt(next);
      timer.current = window.setTimeout(() => {
        busy.current = false;
        setBlank(false);
      }, BLANK_MS);
    },
    [st, onDone, random],
  );

  // Short phones (360×640): the letter keeps its physical size, so the page is taller than the screen. Start with the
  // title scrolled away; letter and arrows then fit together and nobody has to scroll during the test.
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (window.innerHeight < SHORT_SCREEN_PX) stage.current?.scrollIntoView({ block: 'start' });
  }, []);

  // Physical arrow keys (not affected by RTL).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const d = KEY_DIR[e.key];
      if (d) {
        e.preventDefault();
        answer(d);
      } else if (e.key === ' ' || e.key === 'Enter') {
        if ((e.target as HTMLElement | null)?.tagName === 'BUTTON') return;
        e.preventDefault();
        answer(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [answer]);

  // Swipe on the letter area: screen coordinates = what the person sees, so "swipe the way they point" works
  // even when the helper reaches around a phone that faces the person.
  const down = useRef<{ x: number; y: number; id: number } | null>(null);
  const onPointerDown = (e: RPointerEvent<HTMLDivElement>) => {
    down.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };
  const onPointerUp = (e: RPointerEvent<HTMLDivElement>) => {
    const s = down.current;
    down.current = null;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_PX) return;
    answer(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
  };

  const size = sizeLabel(st.level);
  const prog = levelProgress(st);
  const heightPx = optotypeHeightPx(st.level, distanceMm, pxPerMm);

  return (
    <Screen title={title} onBack={onStop}>
      <div ref={stage} className="vision-test__top">
        <Progress value={prog.index} max={prog.total} label={title} />
      </div>
      <p className="vision-test__status" aria-live="polite">
        {progressText(size, trialInLevel(st) + 1)}
      </p>
      <div
        className={`vision-ebox ${blank ? 'vision-ebox--blank' : ''}`}
        style={{ minHeight: boxPx }}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (down.current = null)}
      >
        <Optotype dir={st.current} sizePx={heightPx} label={t('test.letter')} />
      </div>
      <Text type="supporting" color="secondary" display="block" justify="center" textWrap="balance" className="vision-test__hint">
        {hint}
      </Text>
      <div className={`vision-test__pad vision-test__pad--${mode}`}>
        <DirectionPad onAnswer={answer} disabled={blank} cantSeeLabel={t('test.cantSee')} />
      </div>
      <Button variant="ghost" size="md" className="vision-test__stop" icon={<X size={18} strokeWidth={STROKE} aria-hidden="true" />} onClick={onStop}>
        {t('test.stop')}
      </Button>
    </Screen>
  );
}
