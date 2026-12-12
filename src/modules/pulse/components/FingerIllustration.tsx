/** Back of a phone with the camera and flash covered by a fingertip (theme colours via CSS classes). */
export function FingerIllustration({ label }: { label: string }) {
  return (
    <svg className="pulse-finger" viewBox="0 0 260 260" role="img" aria-label={label}>
      <rect className="pulse-finger__phone" x="52" y="14" width="150" height="236" rx="26" />
      <rect className="pulse-finger__bump" x="68" y="30" width="70" height="92" rx="18" />
      <circle className="pulse-finger__lens" cx="92" cy="56" r="15" />
      <circle className="pulse-finger__lens" cx="92" cy="96" r="15" />
      <circle className="pulse-finger__flash" cx="122" cy="76" r="7" />
      <g className="pulse-finger__hand">
        <path
          className="pulse-finger__skin"
          d="M70 40 C70 22 116 18 124 38 L150 120 C156 140 250 150 250 200 L250 262 L150 262 C120 230 96 170 82 120 Z"
        />
        <path className="pulse-finger__nail" d="M84 44 C84 32 108 30 112 44 L118 66 C110 72 92 72 88 64 Z" />
        <circle className="pulse-finger__glow" cx="104" cy="78" r="30" />
      </g>
    </svg>
  );
}
