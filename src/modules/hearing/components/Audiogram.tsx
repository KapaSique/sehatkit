import { useId } from 'react';
import { useT } from '../../../i18n';
import { AUDIOGRAM_FREQS, NORMAL_LIMIT_HL, type Ear } from '../logic/constants';
import type { EarThresholds } from '../logic/procedure';

/**
 * Standard audiogram (ASHA symbol conventions):
 * - x: frequency on a log scale, 250–8000 Hz; y: dB HL, INVERTED (−10 at the top, 100 at the bottom);
 * - right ear: red-ish "O" with a solid line; left ear: blue-ish "X" with a dashed line. Shapes and line styles carry
 *   the meaning, so the chart is readable without colour (colour-blind safe, high-contrast safe);
 * - "no response" at the loudest safe level: the symbol with an arrow pointing down (right ear to the lower left,
 *   left ear to the lower right);
 * - shaded band = normal hearing (≤ 20 dB HL).
 * Always laid out left-to-right (frequency axis), also in RTL languages.
 */

const W = 340;
const H = 270;
const M = { l: 42, r: 14, t: 12, b: 40 };
const F_MIN = 250;
const F_MAX = 8000;
const DB_MIN = -10;
const DB_MAX = 100;
const X_TICKS = [250, 500, 1000, 2000, 4000, 8000];
const Y_LABELS = [-10, 0, 20, 40, 60, 80, 100];

const x = (f: number) => M.l + (Math.log2(f / F_MIN) / Math.log2(F_MAX / F_MIN)) * (W - M.l - M.r);
const y = (db: number) => M.t + ((db - DB_MIN) / (DB_MAX - DB_MIN)) * (H - M.t - M.b);
const fLabel = (f: number) => (f >= 1000 ? `${f / 1000}k` : String(f));

function Symbol({ ear, cx, cy, nr }: { ear: Ear; cx: number; cy: number; nr: boolean }) {
  const cls = ear === 'R' ? 'hearing-ag__r' : 'hearing-ag__l';
  const dir = ear === 'R' ? -1 : 1;
  return (
    <g className={cls}>
      {ear === 'R' ? (
        <circle cx={cx} cy={cy} r={6} className="hearing-ag__sym" />
      ) : (
        <path d={`M${cx - 5.5} ${cy - 5.5}L${cx + 5.5} ${cy + 5.5}M${cx + 5.5} ${cy - 5.5}L${cx - 5.5} ${cy + 5.5}`} className="hearing-ag__sym" />
      )}
      {nr && (
        <path
          d={`M${cx + dir * 4} ${cy + 6}L${cx + dir * 12} ${cy + 16}M${cx + dir * 12} ${cy + 16}l${-dir * 6} 0M${cx + dir * 12} ${cy + 16}l0 -6`}
          className="hearing-ag__sym"
        />
      )}
    </g>
  );
}

function earPoints(th: EarThresholds) {
  return AUDIOGRAM_FREQS.filter((f) => th[f]).map((f) => ({ f, ...th[f] }));
}

export function Audiogram({ R, L, compact }: { R: EarThresholds; L: EarThresholds; compact?: boolean }) {
  const t = useT('hearing');
  const titleId = useId();
  const descId = useId();
  const ears: { ear: Ear; pts: ReturnType<typeof earPoints> }[] = [
    { ear: 'R', pts: earPoints(R) },
    { ear: 'L', pts: earPoints(L) },
  ];
  const describe = (ear: Ear, pts: ReturnType<typeof earPoints>) =>
    `${t(`test.ear.${ear}`)}: ${pts.map((p) => `${p.f} Hz ${p.nr ? '>' : ''}${p.t} dB`).join(', ') || '—'}`;

  return (
    <figure className={`hearing-ag ${compact ? 'hearing-ag--compact' : ''}`} dir="ltr">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={`${titleId} ${descId}`}>
        <title id={titleId}>{t('result.audiogram')}</title>
        <desc id={descId}>{ears.map((e) => describe(e.ear, e.pts)).join('. ')}</desc>

        <rect
          x={M.l}
          y={y(DB_MIN)}
          width={W - M.l - M.r}
          height={y(NORMAL_LIMIT_HL) - y(DB_MIN)}
          className="hearing-ag__normal"
        />
        <text x={W - M.r - 4} y={y(NORMAL_LIMIT_HL) - 5} textAnchor="end" className="hearing-ag__band">
          {t('result.normalBand')}
        </text>

        {Array.from({ length: 12 }, (_, i) => DB_MIN + i * 10).map((db) => (
          <line key={db} x1={M.l} x2={W - M.r} y1={y(db)} y2={y(db)} className="hearing-ag__grid" />
        ))}
        {X_TICKS.map((f) => (
          <line key={f} x1={x(f)} x2={x(f)} y1={y(DB_MIN)} y2={y(DB_MAX)} className="hearing-ag__grid" />
        ))}
        {Y_LABELS.map((db) => (
          <text key={db} x={M.l - 6} y={y(db) + 4} textAnchor="end" className="hearing-ag__tick">
            {db}
          </text>
        ))}
        {X_TICKS.map((f) => (
          <text key={f} x={x(f)} y={H - M.b + 15} textAnchor="middle" className="hearing-ag__tick">
            {fLabel(f)}
          </text>
        ))}
        <text x={(M.l + W - M.r) / 2} y={H - 6} textAnchor="middle" className="hearing-ag__axis">
          {t('result.axisFreq')}
        </text>
        <text
          x={12}
          y={(M.t + H - M.b) / 2}
          textAnchor="middle"
          transform={`rotate(-90 12 ${(M.t + H - M.b) / 2})`}
          className="hearing-ag__axis"
        >
          dB HL
        </text>

        {ears.map(({ ear, pts }) => (
          <g key={ear}>
            {pts.length > 1 && (
              <polyline
                points={pts.map((p) => `${x(p.f)},${y(p.t)}`).join(' ')}
                className={`hearing-ag__line ${ear === 'R' ? 'hearing-ag__r' : 'hearing-ag__l hearing-ag__line--dashed'}`}
              />
            )}
            {pts.map((p) => (
              <Symbol key={p.f} ear={ear} cx={x(p.f)} cy={y(p.t)} nr={p.nr} />
            ))}
          </g>
        ))}
      </svg>
      <figcaption className="hearing-legend">
        <span className="hearing-legend__item">
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <circle cx="9" cy="9" r="6" className="hearing-ag__sym hearing-ag__r" />
          </svg>
          {t('result.legendR')}
        </span>
        <span className="hearing-legend__item">
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <path d="M3.5 3.5L14.5 14.5M14.5 3.5L3.5 14.5" className="hearing-ag__sym hearing-ag__l" />
          </svg>
          {t('result.legendL')}
        </span>
        {!compact && <span className="hearing-legend__note">{t('result.estimatedShort')}</span>}
      </figcaption>
    </figure>
  );
}
