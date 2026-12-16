import { Text } from '@astryxdesign/core/Text';
import { useT } from '../../../i18n';
import { STATUS_ICON } from '../../../ui/icons';
import { EPS, LOGMAR_6_12, LOGMAR_6_18, LOGMAR_6_60, nPoint, snellen } from '../logic/acuity';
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
  /** Glyph and colour of the category when they differ from the band the value falls in. */
  tone?: Tone;
}

type Tone = 'pass' | 'monitor' | 'refer' | 'urgent';

interface Band {
  to: number;
  tone: Tone;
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

const toneOf = (bands: Band[], v: number): Tone => (bands.find((b) => v <= b.to + EPS) ?? bands[bands.length - 1]).tone;

/**
 * The big number for an eye, plus a second line: the 20-ft equivalent, or the full wording when the value is
 * a bound ("worse than 6/60", "6/6 or better") so the qualifier is always spelled out next to the number.
 */
function figureOf(kind: 'distance' | 'near', r: ScaleRow): { big: string; sub?: string } {
  const e = r.value;
  const bound = e.worse || e.capped;
  if (kind === 'distance') {
    return { big: e.worse ? `<${snellen(e.logMAR)}` : snellen(e.logMAR), sub: bound ? r.text : snellen(e.logMAR, 20) };
  }
  return { big: `${e.worse ? '>' : ''}N${nPoint(e.logMAR)}`, sub: bound ? r.text : undefined };
}

/**
 * Per-eye figures (large numbers in the heading face, glyph + words for the category) above a compact
 * horizontal logMAR scale with a marker per row. Better vision is at the start side (left in LTR, right in
 * RTL — it follows reading direction because it is a "good → bad" scale, not a physical direction).
 */
export function AcuityScale({ rows, kind }: { rows: ScaleRow[]; kind: 'distance' | 'near' }) {
  const t = useT('vision');
  const bands = kind === 'distance' ? DISTANCE_BANDS : NEAR_BANDS;
  const ticks =
    kind === 'distance'
      ? // every cut-off is printed on the bar (WHO: 6/12, 6/18, 6/60), plus 6/6 for reference
        [
          { v: 0, label: '6/6' },
          { v: LOGMAR_6_12, label: '6/12' },
          { v: LOGMAR_6_18, label: '6/18' },
          { v: LOGMAR_6_60, label: '6/60' },
        ]
      : [0.3, 0.7, 1].map((v) => ({ v, label: `N${nPoint(v)}` }));
  const segments = bands.map((b, i) => ({ tone: b.tone, to: b.to, w: pct(b.to) - pct(i ? bands[i - 1].to : MIN) }));
  return (
    <div className="vision-scale">
      <ul className={`vision-figs ${rows.length === 1 ? 'vision-figs--one' : ''}`}>
        {rows.map((r) => {
          const { big, sub } = figureOf(kind, r);
          const tone = r.tone ?? toneOf(bands, effectiveLogMAR(r.value));
          const Glyph = STATUS_ICON[tone];
          return (
            <li key={r.label} className="vision-fig">
              <Text type="supporting" color="secondary" display="block" className="vision-fig__label">
                {r.label}
              </Text>
              <Text type="display-2" hasTabularNumbers display="block" className="vision-fig__value">
                <bdi>{big}</bdi>
              </Text>
              {sub && (
                <Text type="supporting" color="secondary" hasTabularNumbers display="block" className="vision-fig__sub">
                  <bdi>{sub}</bdi>
                </Text>
              )}
              <span className={`vision-fig__cat vision-tone--${tone}`}>
                <Glyph size={16} strokeWidth={2} aria-hidden="true" />
                <Text type="supporting" weight="semibold" color="inherit">
                  {r.category}
                </Text>
              </span>
            </li>
          );
        })}
      </ul>
      <div className="vision-scale__chart" aria-hidden="true">
        {rows.map((r) => (
          <div key={r.label} className="vision-scale__row">
            <span className="vision-scale__label">{r.label}</span>
            <span className="vision-scale__track">
              {segments.map((b) => (
                <span key={b.to} className={`vision-scale__band vision-scale__band--${b.tone}`} style={{ inlineSize: `${b.w}%` }} />
              ))}
              <span className="vision-scale__marker" style={{ insetInlineStart: `${pct(effectiveLogMAR(r.value))}%` }} />
            </span>
          </div>
        ))}
        <div className="vision-scale__axis">
          {ticks.map((tk) => (
            <span key={tk.v} className="vision-scale__tick" style={{ insetInlineStart: `${pct(tk.v)}%` }}>
              <bdi>{tk.label}</bdi>
            </span>
          ))}
        </div>
        <div className="vision-scale__ends">
          <span>{t('scale.better')}</span>
          <span>{t('scale.worse')}</span>
        </div>
      </div>
    </div>
  );
}
