/**
 * Simple inline-SVG pictures for low-literacy instructions (offline: no image files, no web fonts).
 * Colours come from theme variables (see vision.css) so they also work in high-contrast mode.
 * Decorative: the same information is always given in text next to them.
 */
import type { ReactNode } from 'react';

function Ill({ children, viewBox = '0 0 240 140' }: { children: ReactNode; viewBox?: string }) {
  return (
    <svg className="vision-ill" viewBox={viewBox} aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

/** A bank card laid across a phone; dashed lines show the edges to match. */
export function CardOnPhone() {
  return (
    <Ill>
      <rect className="ill-line ill-paper" x="85" y="6" width="70" height="128" rx="12" />
      <line className="ill-dash" x1="60" y1="40" x2="180" y2="40" />
      <line className="ill-dash" x1="60" y1="103" x2="180" y2="103" />
      <rect className="ill-card" x="70" y="40" width="100" height="63" rx="7" />
      <rect className="ill-accent" x="82" y="56" width="18" height="14" rx="3" />
      <line className="ill-thin" x1="82" y1="88" x2="150" y2="88" />
      <path className="ill-line" d="M200 28v24M194 34l6-6 6 6M200 115v-24M194 109l6 6 6-6" />
    </Ill>
  );
}

function Person({ x, y = 22, arm }: { x: number; y?: number; arm?: 'right' | 'left' | 'up' | 'down' }) {
  const armPath = {
    right: `M${x} ${y + 32} l26 -4`,
    left: `M${x} ${y + 32} l-26 -4`,
    up: `M${x + 4} ${y + 30} l8 -26`,
    down: `M${x + 4} ${y + 32} l6 24`,
  };
  return (
    <g>
      <circle className="ill-line ill-paper" cx={x} cy={y} r="12" />
      <path className="ill-line" d={`M${x} ${y + 12}v40M${x} ${y + 52}l-12 28M${x} ${y + 52}l12 28`} />
      <path className="ill-line" d={arm ? armPath[arm] : `M${x} ${y + 26}l-14 18M${x} ${y + 26}l14 18`} />
    </g>
  );
}

/** Person far from the phone held by a helper; footsteps and a bed show the distance. */
export function DistancePicture({ metres }: { metres: number }) {
  return (
    <Ill viewBox="0 0 260 150">
      <Person x={30} />
      <Person x={226} />
      <rect className="ill-line ill-brand" x="204" y="40" width="12" height="20" rx="2" />
      {[70, 110, 150].map((fx, i) => (
        <g key={fx} className="ill-soft-fill">
          <ellipse cx={fx} cy={i % 2 ? 96 : 104} rx="9" ry="5" />
          <ellipse cx={fx + 13} cy={i % 2 ? 96 : 104} rx="3" ry="3" />
        </g>
      ))}
      <path className="ill-line" d="M50 120h150M56 114l-6 6 6 6M194 114l6 6-6 6" />
      <text x="125" y="114" textAnchor="middle">{`${metres} m`}</text>
      <rect className="ill-line ill-paper" x="58" y="128" width="134" height="14" rx="4" />
      <rect className="ill-soft" x="62" y="131" width="26" height="8" rx="3" />
    </Ill>
  );
}

/**
 * Face seen as in a mirror, with a palm over one eye. `covered` is the person's own eye; in a mirror the
 * person's left eye appears on the left of the picture.
 */
export function CoverEye({ covered }: { covered: 'left' | 'right' }) {
  const cx = covered === 'left' ? 96 : 144;
  const open = covered === 'left' ? 144 : 96;
  return (
    <Ill>
      <ellipse className="ill-line ill-paper" cx="120" cy="72" rx="52" ry="62" />
      <ellipse className="ill-line" cx={open} cy="64" rx="11" ry="7" />
      <circle className="ill-ink" cx={open} cy="64" r="4" />
      <path className="ill-line" d="M120 72v18M106 108q14 8 28 0" />
      <g transform={`translate(${cx} 64)`}>
        <rect className="ill-line ill-skin" x="-24" y="-24" width="48" height="44" rx="16" />
        <path className="ill-thin" d="M-12 -24v-10M0 -24v-14M12 -24v-10" />
        <path className="ill-line ill-skin" d="M-4 20v34h22v-34" />
      </g>
    </Ill>
  );
}

/** Paper with a tiny hole made by a pen tip, held in front of an eye. */
export function Pinhole() {
  return (
    <Ill>
      <ellipse className="ill-line" cx="44" cy="70" rx="22" ry="14" />
      <circle className="ill-ink" cx="44" cy="70" r="6" />
      <path className="ill-line ill-paper" d="M92 20h70l20 20v80H92z" />
      <path className="ill-thin" d="M162 20v20h20" />
      <circle className="ill-ink" cx="128" cy="70" r="2.5" />
      <path className="ill-dash" d="M66 70h60" />
      <path className="ill-line ill-brand" d="M150 104l60 -40 10 12 -60 40z" />
      <path className="ill-line" d="M150 104l-14 8 6 -14" />
    </Ill>
  );
}

/** Forearm from elbow to fingertips = about 40 cm from the eye to the phone. */
export function Forearm() {
  return (
    <Ill>
      <ellipse className="ill-line" cx="26" cy="46" rx="14" ry="9" />
      <circle className="ill-ink" cx="26" cy="46" r="4" />
      <path className="ill-dash" d="M42 46h150" />
      <rect className="ill-line ill-brand" x="194" y="24" width="20" height="40" rx="4" />
      <path className="ill-line ill-skin" d="M30 100q0 -14 14 -14h140q14 0 14 10v8q0 10 -14 10H44q-14 0 -14 -14z" />
      <path className="ill-line" d="M30 128h168M36 122l-6 6 6 6M192 122l6 6-6 6" />
      <text x="114" y="122" textAnchor="middle">40 cm</text>
    </Ill>
  );
}

/** Ready-made reading glasses with "+" lenses. */
export function Readers({ label }: { label?: string }) {
  return (
    <Ill viewBox="0 0 240 110">
      <circle className="ill-line ill-paper" cx="72" cy="58" r="38" />
      <circle className="ill-line ill-paper" cx="168" cy="58" r="38" />
      <path className="ill-line" d="M110 52q10 -10 20 0M34 50l-24 -12M206 50l24 -12" />
      <text x="72" y="66" textAnchor="middle" className="ill-big">{label ?? '+'}</text>
      <text x="168" y="66" textAnchor="middle" className="ill-big">{label ?? '+'}</text>
    </Ill>
  );
}

/** Person pointing the same way as the legs of the E on the phone. */
export function Pointing() {
  return (
    <Ill viewBox="0 0 260 140">
      <Person x={60} arm="right" />
      <rect className="ill-line ill-paper" x="170" y="18" width="64" height="104" rx="10" />
      <rect className="ill-eface" x="178" y="34" width="48" height="56" rx="4" />
      <path d="M190 46h24v6h-18v6h18v6h-18v6h18v6h-24z" className="ill-ebar" />
      <path className="ill-line ill-arrow" d="M100 100h50M142 92l8 8-8 8" />
    </Ill>
  );
}
