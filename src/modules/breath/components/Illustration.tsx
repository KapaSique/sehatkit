/**
 * Simple line drawing of a baby lying on its back, belly rising (animated unless reduced motion).
 * With `phone`, a phone rests on the belly (auto mode). Uses theme colours so it works in high contrast.
 */
export function BabyIllustration({ phone = false, label }: { phone?: boolean; label: string }) {
  return (
    <svg className="breath-illu" viewBox="0 0 240 120" role="img" aria-label={label}>
      {/* mat */}
      <rect x="8" y="96" width="224" height="10" rx="5" className="breath-illu__mat" />
      {/* head */}
      <circle cx="44" cy="70" r="24" className="breath-illu__skin" />
      <path d="M36 66 q4 -4 8 0 M50 66 q4 -4 8 0" className="breath-illu__line" />
      <path d="M42 78 q6 4 12 0" className="breath-illu__line" />
      {/* body with rising belly */}
      <g className="breath-illu__belly">
        <path d="M66 92 Q70 56 120 58 Q170 58 196 74 Q206 82 200 92 Z" className="breath-illu__cloth" />
        {phone && <rect x="104" y="44" width="40" height="18" rx="4" className="breath-illu__phone" />}
      </g>
      {/* legs */}
      <path d="M196 80 q18 -2 30 6" className="breath-illu__limb" />
      <path d="M190 90 q20 4 34 2" className="breath-illu__limb" />
      {/* up / down arrow over the belly */}
      <g className="breath-illu__arrow" aria-hidden="true">
        <path d="M168 22 v22 M160 30 l8 -8 l8 8 M160 36 l8 8 l8 -8" />
      </g>
    </svg>
  );
}
