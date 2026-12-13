import { WHO_GRADES } from '../logic/grading';
import type { Ear } from '../logic/constants';

/**
 * The WHO 2021 grade scale as one bar, with its cut-offs printed under it and a marker per ear (O right, X left)
 * at the ear's average level. A visual summary only (aria-hidden): the values and grade words are given as text
 * next to it. Always left-to-right (a number line), also in right-to-left languages. Sizes are chart units.
 */

const W = 320;
const H = 62;
const PAD = 10;
const DB_MIN = -10;
const DB_MAX = 100;
const BAR = { y: 28, h: 10 };
const GAP = 2;

const x = (db: number) => PAD + ((Math.max(DB_MIN, Math.min(DB_MAX, db)) - DB_MIN) / (DB_MAX - DB_MIN)) * (W - 2 * PAD);

const SEGMENTS = WHO_GRADES.map((g, i) => ({
  grade: g.grade,
  from: Math.max(DB_MIN, g.from),
  to: Math.min(DB_MAX, WHO_GRADES[i + 1]?.from ?? DB_MAX),
  step: i,
}));

function Marker({ ear, db }: { ear: Ear; db: number }) {
  const cx = x(db);
  const cy = 12;
  return (
    <g className={ear === 'R' ? 'hearing-ag__r' : 'hearing-ag__l'}>
      <line x1={cx} x2={cx} y1={cy + 7} y2={BAR.y - 1} className="hearing-band__stem" />
      <circle cx={cx} cy={cy} r={7.5} className="hearing-ag__halo" />
      {ear === 'R' ? (
        <circle cx={cx} cy={cy} r={5} className="hearing-ag__sym" />
      ) : (
        <path d={`M${cx - 4.5} ${cy - 4.5}L${cx + 4.5} ${cy + 4.5}M${cx + 4.5} ${cy - 4.5}L${cx - 4.5} ${cy + 4.5}`} className="hearing-ag__sym" />
      )}
    </g>
  );
}

export function BandBar({ L, R }: { L: number; R: number }) {
  return (
    <svg className="hearing-band" viewBox={`0 0 ${W} ${H}`} aria-hidden="true" focusable="false">
      {SEGMENTS.map((s) => (
        <rect
          key={s.grade}
          x={x(s.from) + (s.step ? GAP / 2 : 0)}
          y={BAR.y}
          width={Math.max(0, x(s.to) - x(s.from) - (s.step ? GAP : GAP / 2))}
          height={BAR.h}
          rx={2}
          className={`hearing-band__seg hearing-band__seg--${s.step}`}
        />
      ))}
      {SEGMENTS.slice(1).map((s) => (
        <text key={s.grade} x={x(s.from)} y={BAR.y + BAR.h + 15} textAnchor="middle" fontSize={10.5} className="hearing-ag__tick">
          {s.from}
        </text>
      ))}
      {/* the worse ear is drawn first, so the better ear's marker stays on top where they meet */}
      {R >= L ? (
        <>
          <Marker ear="R" db={R} />
          <Marker ear="L" db={L} />
        </>
      ) : (
        <>
          <Marker ear="L" db={L} />
          <Marker ear="R" db={R} />
        </>
      )}
    </svg>
  );
}
