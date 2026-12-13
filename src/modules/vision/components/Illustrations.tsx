/**
 * Inline-SVG instruction pictures for low-literacy users (offline: no image files, no web fonts).
 * Style: signage pictograms (solid figures, round limbs) with 2-unit line work, on a white "plate".
 * Colours come from theme tokens (see vision.css), so they follow high contrast: ink for people and objects,
 * clinic green for the phone and what to look at, saffron only for measurements.
 * Decorative: the same information is always given in text next to them.
 */
import type { ReactNode } from 'react';

function Ill({ children, viewBox = '0 0 240 140', wide }: { children: ReactNode; viewBox?: string; wide?: boolean }) {
  return (
    <div className={`vision-plate ${wide ? 'vision-plate--wide' : ''}`} aria-hidden="true">
      <svg className="vision-ill" viewBox={viewBox} focusable="false">
        {children}
      </svg>
    </div>
  );
}

/** A saffron measuring line with end ticks and a centred value pill (e.g. "2 m", "40 cm"). */
function Measure({ x1, x2, y, label }: { x1: number; x2: number; y: number; label: string }) {
  const mid = (x1 + x2) / 2;
  const w = 14 + label.length * 8;
  return (
    <g>
      <path className="ill-measure" d={`M${x1} ${y}H${x2}M${x1} ${y - 7}v14M${x2} ${y - 7}v14`} />
      <rect className="ill-pill" x={mid - w / 2} y={y - 11} width={w} height={22} rx={11} />
      {/* units are written left-to-right in every language */}
      <text className="ill-pill-text" x={mid} y={y + 4.5} textAnchor="middle" direction="ltr">
        {label}
      </text>
    </g>
  );
}

type Pose = 'rest' | 'point' | 'hold';

/** Pictogram person seen from the front, feet on `ground`. `hold` raises a phone on the picture's left. */
function Figure({ x, ground, pose = 'rest', muted }: { x: number; ground: number; pose?: Pose; muted?: boolean }) {
  const g = ground;
  const fill = muted ? 'ill-mute' : 'ill-ink';
  const limb = muted ? 'ill-limb ill-limb--mute' : 'ill-limb';
  const armL = pose === 'hold' ? `M${x - 15} ${g - 73}L${x - 28} ${g - 60}` : `M${x - 15} ${g - 73}L${x - 18} ${g - 44}`;
  const armR = pose === 'point' ? `M${x + 15} ${g - 73}L${x + 47} ${g - 77}` : `M${x + 15} ${g - 73}L${x + 18} ${g - 44}`;
  return (
    <g>
      <circle className={fill} cx={x} cy={g - 95} r={9.5} />
      <rect className={fill} x={x - 12} y={g - 81} width={24} height={39} rx={10} />
      <path className={`${limb} ill-limb--leg`} d={`M${x - 5.5} ${g - 46}L${x - 6.5} ${g - 4.5}M${x + 5.5} ${g - 46}L${x + 6.5} ${g - 4.5}`} />
      <path className={limb} d={`${armL}${armR}`} />
      {pose === 'hold' && (
        <g>
          <rect className="ill-accent" x={x - 41} y={g - 86} width={14} height={25} rx={3.5} />
          <rect className="ill-paper" x={x - 39} y={g - 83} width={10} height={17} rx={1.5} />
        </g>
      )}
    </g>
  );
}

/** A bank card laid across a phone; dashed saffron guides show the two edges to match. */
export function CardOnPhone() {
  return (
    <Ill>
      <rect className="ill-ink" x="88" y="6" width="64" height="128" rx="13" />
      <rect className="ill-paper" x="93" y="13" width="54" height="114" rx="8" />
      <path className="ill-guide" d="M36 42H204M36 100H204" />
      <rect className="ill-card" x="74" y="42" width="92" height="58" rx="7" />
      <rect className="ill-signal" x="85" y="55" width="16" height="12" rx="2.5" />
      <path className="ill-accent-line" d="M85 86h44M135 86h18" />
      <path className="ill-accent-line ill-accent-line--bold" d="M214 22v24M208 28l6-6 6 6M214 120V96M208 114l6 6 6-6" />
    </Ill>
  );
}

/** Steps on the floor: about one big step per metre (strings: "about 3 big steps", "about 4", "one big step"). */
const STEPS: Record<number, number> = { 1: 1, 2: 3, 3: 4 };

/** The person far from the phone held by a helper; footsteps and a measuring line show the distance. */
export function DistancePicture({ metres }: { metres: number }) {
  const n = STEPS[metres] ?? Math.max(1, Math.round(metres * 1.4));
  const from = 76;
  const to = 186;
  return (
    <Ill viewBox="0 0 280 160" wide>
      <path className="ill-ground" d="M14 124H266" />
      <Figure x={44} ground={124} />
      <Figure x={236} ground={124} pose="hold" muted />
      {Array.from({ length: n }, (_, i) => {
        const fx = from + ((i + 0.5) * (to - from)) / n;
        const fy = i % 2 ? 112 : 118;
        return (
          <g key={i} className="ill-step">
            <ellipse cx={fx} cy={fy} rx="7.5" ry="3.6" />
            <ellipse cx={fx - 11} cy={fy} rx="3.4" ry="3" />
          </g>
        );
      })}
      <Measure x1={44} x2={202} y={144} label={`${metres} m`} />
    </Ill>
  );
}

/**
 * Face seen as in a mirror, with a palm over one eye. `covered` is the person's own eye; in a mirror the
 * person's left eye appears on the left of the picture.
 */
export function CoverEye({ covered }: { covered: 'left' | 'right' }) {
  const cx = covered === 'left' ? 96 : 144;
  const o = covered === 'left' ? 144 : 96;
  /** the thumb sits on the nose side of the hand */
  const thumb = covered === 'left' ? 1 : -1;
  return (
    <Ill viewBox="0 0 240 150">
      <path className="ill-stroke" d="M68 72q-11 9 0 20M172 72q11 9 0 20" />
      <ellipse className="ill-stroke ill-paper" cx="120" cy="80" rx="52" ry="62" />
      <path className="ill-stroke" d={`M${o - 12} 57q12-6 24 0`} />
      <path className="ill-stroke ill-paper" d={`M${o - 14} 72q14-12 28 0q-14 12-28 0z`} />
      <circle className="ill-ink" cx={o} cy="72" r="5.5" />
      <circle className="ill-paper" cx={o + 1.8} cy="70.2" r="1.6" />
      <path className="ill-thin" d="M120 82l-4 17q4 3 9 1" />
      <path className="ill-stroke" d="M106 116q14 8 28 0" />
      <g>
        <path className="ill-stroke ill-skin" d={`M${cx - 15} 98L${cx - 19} 152H${cx + 19}L${cx + 15} 98z`} />
        {[
          [-21, 42],
          [-10.5, 37],
          [0, 38],
          [10.5, 43],
        ].map(([dx, top]) => (
          <rect key={dx} className="ill-stroke ill-skin" x={cx + dx} y={top} width="10.5" height={76 - top} rx="5.25" />
        ))}
        <rect
          className="ill-stroke ill-skin"
          x={cx + (thumb > 0 ? 13 : -24)}
          y="70"
          width="11"
          height="25"
          rx="5.5"
          transform={`rotate(${thumb * 38} ${cx + thumb * 18} 84)`}
        />
        <rect className="ill-stroke ill-skin" x={cx - 22} y="62" width="44" height="42" rx="14" />
      </g>
    </Ill>
  );
}

/** Paper with a tiny hole made by a pen tip, held in front of the eye; the line of sight goes on to the phone. */
export function Pinhole() {
  return (
    <Ill viewBox="0 0 260 140">
      <path className="ill-sight" d="M64 70H214" />
      <path className="ill-stroke ill-paper" d="M18 70q22-19 44 0q-22 19-44 0z" />
      <circle className="ill-ink" cx="40" cy="70" r="7" />
      <circle className="ill-paper" cx="42.4" cy="67.6" r="2" />
      <g transform="rotate(-6 120 70)">
        <path className="ill-stroke ill-paper" d="M96 24h38l12 12v80H96z" />
        <path className="ill-thin" d="M134 24v12h12" />
      </g>
      <circle className="ill-ink" cx="120" cy="70" r="3" />
      <g transform="translate(127 80) rotate(40)">
        <path className="ill-ink" d="M0 0l9-4.2v8.4z" />
        <rect className="ill-stroke ill-accent" x="9" y="-5" width="50" height="10" rx="2" />
        <rect className="ill-ink" x="50" y="-5" width="12" height="10" rx="2" />
      </g>
      <rect className="ill-ink" x="214" y="38" width="32" height="64" rx="7" />
      <rect className="ill-paper" x="218" y="44" width="24" height="52" rx="3.5" />
    </Ill>
  );
}

/** Forearm from elbow to fingertips = about 40 cm from the eye to the phone. */
export function Forearm() {
  return (
    <Ill viewBox="0 0 240 150">
      <path className="ill-sight" d="M48 38H190" />
      <path className="ill-stroke ill-paper" d="M10 38q18-15 36 0q-18 15-36 0z" />
      <circle className="ill-ink" cx="28" cy="38" r="5.5" />
      <rect className="ill-ink" x="192" y="14" width="24" height="48" rx="5" />
      <rect className="ill-paper" x="195" y="19" width="18" height="38" rx="2.5" />
      <path
        className="ill-stroke ill-skin"
        d="M28 83C70 81 110 86 138 89C150 86 166 85 176 87C192 88 204 89 209 94C213 98 210 101 204 101L176 101C164 104 150 106 138 106C110 108 70 114 28 113A15 15 0 0 1 28 83z"
      />
      <path className="ill-stroke ill-skin" d="M148 90c6-8 20-10 30-6c-6 4-18 6-26 8z" />
      <path className="ill-thin" d="M180 95h24" />
      <Measure x1={16} x2={212} y={132} label="40 cm" />
    </Ill>
  );
}

/** Ready-made reading glasses with "+" lenses (or the suggested power). */
export function Readers({ label }: { label?: string }) {
  const text = label ?? '+';
  const big = text.length < 3;
  return (
    <Ill viewBox="0 0 240 110">
      <path className="ill-frame" d="M30 42L8 30M210 42l22-12M108 50q12-10 24 0" />
      <rect className="ill-frame ill-lens" x="30" y="26" width="78" height="60" rx="24" />
      <rect className="ill-frame ill-lens" x="132" y="26" width="78" height="60" rx="24" />
      <text x="69" y={big ? 67 : 63} textAnchor="middle" direction="ltr" className={`ill-lens-text ${big ? 'ill-lens-text--big' : ''}`}>
        {text}
      </text>
      <text x="171" y={big ? 67 : 63} textAnchor="middle" direction="ltr" className={`ill-lens-text ${big ? 'ill-lens-text--big' : ''}`}>
        {text}
      </text>
    </Ill>
  );
}

/** Person pointing the same way as the legs of the E on the phone. */
export function Pointing() {
  return (
    <Ill viewBox="0 0 260 150" wide>
      <path className="ill-ground" d="M14 134H150" />
      <Figure x={62} ground={134} pose="point" />
      <rect className="ill-ink" x="176" y="14" width="64" height="122" rx="13" />
      <rect className="ill-eface" x="182" y="22" width="52" height="106" rx="7" />
      <path className="ill-ebar" d="M193 60h30v6h-24v6h24v6h-24v6h24v6h-30z" />
      <path className="ill-accent-line ill-accent-line--bold" d="M98 112h44M135 105l7 7-7 7" />
    </Ill>
  );
}
