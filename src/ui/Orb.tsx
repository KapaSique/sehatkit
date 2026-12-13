import { lazy, Suspense, useState } from 'react';

const OrbGL = lazy(() => import('./OrbGL'));

/** Cheap phones get the CSS orb: the WebGL one redraws every frame while it is on screen. */
function lowPower(): boolean {
  const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
  return (nav.hardwareConcurrency ?? 8) <= 2 || (nav.deviceMemory ?? 8) <= 1 || nav.connection?.saveData === true;
}

/** Reduced motion gets the CSS orb, which then holds still. */
function prefersStill(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * The SehatKit orb. It means one thing: "SehatKit is speaking". There is no microphone and no model, so it never
 * shows listening or thinking. `active` = an instruction is being read aloud (brighter, faster). Purely
 * decorative: hidden from assistive tech, and never shown on tests, results, forms or in high contrast.
 */
export function Orb({
  active = false,
  background = '#0b3b36',
  className = '',
}: {
  active?: boolean;
  /** Colour of the surface behind the orb; the shader blends into it. */
  background?: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(() => typeof window === 'undefined' || lowPower() || prefersStill());
  const fallback = <span className={`sk-orb sk-orb--css ${active ? 'is-active' : ''} ${className}`} aria-hidden="true" />;
  if (failed) return fallback;
  const dense = (navigator.hardwareConcurrency ?? 8) <= 4;
  return (
    <Suspense fallback={<span className={`sk-orb ${className}`} aria-hidden="true" />}>
      <OrbGL
        className={`${active ? 'is-active' : ''} ${className}`}
        backgroundColor={background}
        forceHoverState={active}
        speed={active ? 1.5 : 0.7}
        glow={active ? 1.5 : 1.1}
        hoverIntensity={0.8}
        dpr={dense ? 1 : undefined}
        onFail={() => setFailed(true)}
      />
    </Suspense>
  );
}
