import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { useId } from 'react';
import { useT } from '../../../i18n';
import { WHO_GRADES } from '../logic/grading';
import { AUDIOGRAM_FREQS, type Ear } from '../logic/constants';
import type { EarThresholds } from '../logic/procedure';

/**
 * Standard audiogram (ASHA symbol conventions):
 * - x: frequency on a log scale, 250–8000 Hz; y: dB HL, INVERTED (−10 at the top, 100 at the bottom);
 * - right ear: red "O" with a solid line; left ear: blue "X" with a dashed line. Shapes and line styles carry
 *   the meaning, so the chart is readable without colour (colour-blind safe, high-contrast safe);
 * - "no response" at the loudest safe level: the symbol with an arrow pointing down (right ear to the lower left,
 *   left ear to the lower right);
 * - quiet horizontal bands = WHO 2021 grades; the tinted top band = normal hearing (< 20 dB HL, NORMAL_LIMIT_HL).
 * Always laid out left-to-right (frequency axis), also in RTL languages. Colours and type come from theme tokens
 * (hearing.css), so high contrast and large text follow.
 */

const W = 360;
const H = 300;
const M = { l: 40, r: 12, t: 12, b: 50 };
/** Label sizes in chart units: the chart scales with its width, so its labels are part of its geometry. */
const FS = { tick: 11, axis: 11, band: 10.5 };
const F_MIN = 250;
const F_MAX = 8000;
const DB_MIN = -10;
const DB_MAX = 100;
const X_TICKS = [250, 500, 1000, 2000, 4000, 8000];
const Y_LABELS = [-10, 0, 20, 40, 60, 80, 100];

const x = (f: number) => M.l + (Math.log2(f / F_MIN) / Math.log2(F_MAX / F_MIN)) * (W - M.l - M.r);
const y = (db: number) => M.t + ((db - DB_MIN) / (DB_MAX - DB_MIN)) * (H - M.t - M.b);
const fLabel = (f: number) => (f >= 1000 ? `${f / 1000}k` : String(f));

/** WHO grade bands clipped to the chart range: [top dB, bottom dB) per grade, normal first. */
const BANDS = WHO_GRADES.map((g, i) => ({
  grade: g.grade,
  top: Math.max(DB_MIN, g.from),
  bottom: Math.min(DB_MAX, WHO_GRADES[i + 1]?.from ?? DB_MAX),
}));

function Symbol({ ear, cx, cy, nr }: { ear: Ear; cx: number; cy: number; nr: boolean }) {
  const cls = ear === 'R' ? 'hearing-ag__r' : 'hearing-ag__l';
  const dir = ear === 'R' ? -1 : 1;
  return (
    <g className={cls}>
      <circle cx={cx} cy={cy} r={8} className="hearing-ag__halo" />
      {ear === 'R' ? (
        <circle cx={cx} cy={cy} r={5.5} className="hearing-ag__sym" />
      ) : (
        <path d={`M${cx - 5} ${cy - 5}L${cx + 5} ${cy + 5}M${cx + 5} ${cy - 5}L${cx - 5} ${cy + 5}`} className="hearing-ag__sym" />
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
  const plotW = W - M.l - M.r;

  return (
    <figure className={`hearing-ag ${compact ? 'hearing-ag--compact' : ''}`} dir="ltr">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={`${titleId} ${descId}`}>
        <title id={titleId}>{t('result.audiogram')}</title>
        <desc id={descId}>{ears.map((e) => describe(e.ear, e.pts)).join('. ')}</desc>

        {/* WHO grade bands: normal tinted, the others alternate very quietly so the boundaries read as zones */}
        {BANDS.map((b, i) => (
          <rect
            key={b.grade}
            x={M.l}
            y={y(b.top)}
            width={plotW}
            height={y(b.bottom) - y(b.top)}
            className={i === 0 ? 'hearing-ag__normal' : i % 2 ? 'hearing-ag__band' : 'hearing-ag__band hearing-ag__band--alt'}
          />
        ))}
        {/* top of the normal band, in the 250 Hz column, which holds no measurements: never on a point */}
        <text x={M.l + 6} y={y(DB_MIN) + 14} textAnchor="start" fontSize={FS.band} className="hearing-ag__bandlabel">
          {t('result.normalBand')}
        </text>

        {Array.from({ length: 12 }, (_, i) => DB_MIN + i * 10).map((db) => (
          <line
            key={db}
            x1={M.l}
            x2={W - M.r}
            y1={y(db)}
            y2={y(db)}
            className={`hearing-ag__grid ${db % 20 === 0 ? 'hearing-ag__grid--major' : ''}`}
          />
        ))}
        {X_TICKS.map((f) => (
          <line key={f} x1={x(f)} x2={x(f)} y1={y(DB_MIN)} y2={y(DB_MAX)} className="hearing-ag__grid hearing-ag__grid--major" />
        ))}
        <rect x={M.l} y={y(DB_MIN)} width={plotW} height={y(DB_MAX) - y(DB_MIN)} className="hearing-ag__frame" />

        {Y_LABELS.map((db) => (
          <text key={db} x={M.l - 8} y={y(db)} dy="0.34em" textAnchor="end" fontSize={FS.tick} className="hearing-ag__tick">
            {db}
          </text>
        ))}
        {X_TICKS.map((f) => (
          <text key={f} x={x(f)} y={y(DB_MAX) + 17} textAnchor="middle" fontSize={FS.tick} className="hearing-ag__tick">
            {fLabel(f)}
          </text>
        ))}
        <text x={M.l + plotW / 2} y={H - 4} textAnchor="middle" fontSize={FS.axis} className="hearing-ag__axis">
          {t('result.axisFreq')}
        </text>
        <text
          x={11}
          y={(M.t + H - M.b) / 2}
          textAnchor="middle"
          fontSize={FS.axis}
          transform={`rotate(-90 11 ${(M.t + H - M.b) / 2})`}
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
        <HStack gap={4} wrap="wrap" hAlign="center" vAlign="center">
          {(['R', 'L'] as const).map((ear) => (
            <HStack key={ear} gap={1.5} vAlign="center" className="hearing-legend__item">
              <svg width="34" height="16" viewBox="0 0 34 16" aria-hidden="true" focusable="false">
                <g className={ear === 'R' ? 'hearing-ag__r' : 'hearing-ag__l'}>
                  <line x1="1" x2="33" y1="8" y2="8" className={`hearing-ag__line ${ear === 'L' ? 'hearing-ag__line--dashed' : ''}`} />
                  <circle cx="17" cy="8" r="7.5" className="hearing-ag__halo" />
                  {ear === 'R' ? (
                    <circle cx="17" cy="8" r="5" className="hearing-ag__sym" />
                  ) : (
                    <path d="M12.5 3.5L21.5 12.5M21.5 3.5L12.5 12.5" className="hearing-ag__sym" />
                  )}
                </g>
              </svg>
              <Text type="supporting" weight="semibold">
                {t(ear === 'R' ? 'result.legendR' : 'result.legendL')}
              </Text>
            </HStack>
          ))}
          {!compact && (
            <Text type="supporting" color="secondary">
              {t('result.estimatedShort')}
            </Text>
          )}
        </HStack>
      </figcaption>
    </figure>
  );
}
