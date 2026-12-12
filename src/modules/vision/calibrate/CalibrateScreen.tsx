import { useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { ESTIMATE, getCalibration, ID1_CARD_MM, setCalibration } from '../../../core/calibration';
import { useT } from '../../../i18n';
import { Button, Screen, Steps } from '../../../ui';
import { CardOnPhone } from '../components/Illustrations';
import { Say } from '../components/Say';
import {
  cardSizePx,
  clampPxPerMm,
  FINE_STEP,
  initialGuessPxPerMm,
  pinchScale,
  PX_PER_MM_MAX,
  PX_PER_MM_MIN,
} from '../logic/calibration';
import '../vision.css';

/** ISO/IEC 7810 ID-1 corner radius. */
const CARD_RADIUS_MM = 3.18;

function guess(): number {
  if (typeof window === 'undefined') return ESTIMATE.pxPerMm;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  return initialGuessPxPerMm(window.screen?.width ?? window.innerWidth, coarse);
}

/**
 * Screen-size calibration: the user lays any bank/ID card (ID-1, 85.60 × 53.98 mm) across the screen and
 * resizes the outline (slider, ± fine buttons or two-finger pinch) until its top and bottom edges match the card.
 * Saves CSS px per mm via `setCalibration`. "Skip" stores a flagged estimate.
 */
export function CalibrateScreen({ onDone, onCancel }: { onDone(): void; onCancel(): void }) {
  const t = useT('vision');
  const existing = useMemo(getCalibration, []);
  const [px, setPx] = useState(() => (existing && existing.method === 'card' ? existing.pxPerMm : guess()));
  const card = cardSizePx(px);

  // Two-finger pinch on the card area.
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const lastDist = useRef(0);
  const spread = () => {
    const [a, b] = [...pointers.current.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    lastDist.current = spread();
  };
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size !== 2) return;
    const d = spread();
    if (lastDist.current > 0 && d > 0) setPx((p) => pinchScale(p, lastDist.current, d));
    lastDist.current = d;
  };
  const onUp = (e: RPointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    lastDist.current = spread();
  };

  const nudge = (dir: 1 | -1) => setPx((p) => clampPxPerMm(Math.round((p + dir * FINE_STEP) * 1000) / 1000));

  const save = () => {
    setCalibration({ pxPerMm: Math.round(px * 1000) / 1000, method: 'card', at: Date.now() });
    onDone();
  };
  const skip = () => {
    setCalibration({ pxPerMm: Math.round(guess() * 1000) / 1000, method: 'estimate', at: Date.now() });
    onDone();
  };

  const speakText = [t('cal.lead'), t('cal.step1'), t('cal.step2'), t('cal.step3')].join(' ');

  return (
    <Screen
      title={t('cal.title')}
      onBack={onCancel}
      footer={
        <>
          <Button block onClick={save} icon="✓">
            {t('cal.save')}
          </Button>
          {existing?.method !== 'card' && (
            <Button block variant="ghost" size="md" onClick={skip}>
              {t('cal.skip')}
            </Button>
          )}
        </>
      }
    >
      <div className="vision-lead">
        <div className="vision-lead__text">
          <p>{t('cal.lead')}</p>
        </div>
        <Say text={speakText} />
      </div>
      <div
        className="vision-cal__stage"
        style={{ height: card.height + 28 }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        <div
          className="vision-cal__card"
          style={{ width: card.width, height: card.height, borderRadius: CARD_RADIUS_MM * px }}
          role="img"
          aria-label={t('cal.card')}
        >
          <span className="vision-cal__chip" style={{ width: 11 * px, height: 8.5 * px, insetInlineStart: 10 * px, top: 17 * px }} />
          <span className="vision-cal__line" style={{ insetInlineStart: 10 * px, bottom: 12 * px, width: 45 * px }} />
        </div>
      </div>

      <div className="vision-cal__controls">
        <button type="button" className="vision-cal__fine" aria-label={t('cal.smaller')} onClick={() => nudge(-1)}>
          −
        </button>
        <input
          type="range"
          className="vision-cal__range"
          min={PX_PER_MM_MIN}
          max={PX_PER_MM_MAX}
          step={0.005}
          value={px}
          aria-label={t('cal.slider')}
          aria-valuetext={`${(ID1_CARD_MM.height * px).toFixed(0)} px`}
          onChange={(e) => setPx(clampPxPerMm(Number(e.target.value)))}
        />
        <button type="button" className="vision-cal__fine" aria-label={t('cal.bigger')} onClick={() => nudge(1)}>
          +
        </button>
      </div>
      <p className="vision-muted">{t('cal.pinch')}</p>
      <Steps
        items={[
          { icon: '💳', text: t('cal.step1') },
          { icon: '↕', text: t('cal.step2') },
          { icon: '✓', text: t('cal.step3') },
        ]}
      />
      <CardOnPhone />
      <p className="vision-muted">{t('cal.noCard')}</p>
      <p className="vision-muted vision-tech">
        <bdi>{px.toFixed(2)} px/mm</bdi>
      </p>
    </Screen>
  );
}
