import { useT } from '../../../i18n';
import { LOGMAR_6_12, LOGMAR_6_18, LOGMAR_6_60, nPoint, snellen } from '../logic/acuity';
import { effectiveLogMAR, type EyeAcuity } from '../logic/staircase';

/** Axis domain (logMAR). Values above 1.0 only occur as "worse than 1.0" (shown at 1.1). */
const MIN = -0.1;
const MAX = 1.2;
const pct = (v: number) => ((Math.min(MAX, Math.max(MIN, v)) - MIN) / (MAX - MIN)) * 100;

export interface ScaleRow {
  label: string;
  value: EyeAcuity;
  /** Main value text, e.g. "6/12" or "N8". */
  text: string;
  /** Category in words — the information is never carried by colour alone. */
  category: string;
}

interface Band {
  to: number;
  tone: 'pass' | 'monitor' | 'refer' | 'urgent';
}

/** WHO ICD-11 distance bands: none ≤ 6/12, mild ≤ 6/18, moderate ≤ 6/60, severe beyond. */
const DISTANCE_BANDS: Band[] = [
  { to: LOGMAR_6_12, tone: 'pass' },
  { to: LOGMAR_6_18, tone: 'monitor' },
  { to: LOGMAR_6_60, tone: 'refer' },
  { to: MAX, tone: 'urgent' },
];
/** Near at 40 cm: N6 or smaller is functional reading; ≥ N16 is poor; beyond N32 cannot read large print. */
const NEAR_BANDS: Band[] = [
  { to: 0.3, tone: 'pass' },
  { to: 0.65, tone: 'monitor' },
  { to: 1, tone: 'refer' },
  { to: MAX, tone: 'urgent' },
];

/**
 * Compact horizontal logMAR scale with a marker per eye. Better vision is at the start side (left in LTR,
 * right in RTL — it follows reading direction because it is a "good → bad" scale, not a physical direction).
 */
export function AcuityScale({ rows, kind }: { rows: ScaleRow[]; kind: 'distance' | 'near' }) {
  const t = useT('vision');
  const bands = kind === 'distance' ? DISTANCE_BANDS : NEAR_BANDS;
  const ticks =
    kind === 'distance'
      ? [0, LOGMAR_6_12, LOGMAR_6_60].map((v) => ({ v, label: snellen(Math.round(v * 10) / 10) }))
      : [0.3, 0.7, 1].map((v) => ({ v, label: `N${nPoint(v)}` }));
  const segments = bands.map((b, i) => ({ tone: b.tone, to: b.to, w: pct(b.to) - pct(i ? bands[i - 1].to : MIN) }));
  return (
    <div className="vision-scale">
      {rows.map((r) => (
        <div key={r.label} className="vision-scale__row">
          <div className="vision-scale__head">
            <span className="vision-scale__label">{r.label}</span>
            <strong className="vision-scale__value">
              <bdi>{r.text}</bdi>
            </strong>
            <span className="vision-scale__cat">{r.category}</span>
          </div>
          <div className="vision-scale__track" aria-hidden="true">
            {segments.map((b) => (
              <span key={b.to} className={`vision-scale__band vision-scale__band--${b.tone}`} style={{ inlineSize: `${b.w}%` }} />
            ))}
            <span className="vision-scale__marker" style={{ insetInlineStart: `${pct(effectiveLogMAR(r.value))}%` }} />
          </div>
        </div>
      ))}
      <div className="vision-scale__axis" aria-hidden="true">
        {ticks.map((tk) => (
          <span key={tk.v} className="vision-scale__tick" style={{ insetInlineStart: `${pct(tk.v)}%` }}>
            <bdi>{tk.label}</bdi>
          </span>
        ))}
      </div>
      <div className="vision-scale__ends" aria-hidden="true">
        <span>{t('scale.better')}</span>
        <span>{t('scale.worse')}</span>
      </div>
    </div>
  );
}
