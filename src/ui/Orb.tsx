import { lazy, Suspense, useState } from 'react';

const OrbGL = lazy(() => import('./OrbGL'));

/** Cheap phones get the CSS orb: the WebGL one redraws every frame while it is on screen. */
function lowPower(): boolean {
  const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
  return (nav.hardwareConcurrency ?? 8) <= 2 || (nav.deviceMemory ?? 8) <= 1 || nav.connection?.saveData === true;
}

/**
 * The SehatKit orb: a living, breathing mark for "the app is here and listening".
 * `active` wakes it up (brighter, faster) while the app measures or speaks. Purely decorative: hidden from
 * assistive tech, never carries information on its own.
 */
export function Orb({
  active = false,
  background = '#0e1a18',
  className = '',
}: {
  active?: boolean;
  /** Colour of the surface behind the orb; the shader blends into it. */
  background?: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(() => typeof window === 'undefined' || lowPower());
  const fallback = <span className={`sk-orb sk-orb--css ${active ? 'is-active' : ''} ${className}`} aria-hidden="true" />;
  if (failed) return fallback;
  const dense = (navigator.hardwareConcurrency ?? 8) <= 4;
  return (
    <Suspense fallback={<span className={`sk-orb ${className}`} aria-hidden="true" />}>
      <OrbGL
        className={`${active ? 'is-active' : ''} ${className}`}
        backgroundColor={background}
        forceHoverState={active}
        speed={active ? 1.7 : 0.8}
        glow={active ? 1.6 : 1.15}
        hoverIntensity={0.8}
        dpr={dense ? 1 : undefined}
        onFail={() => setFailed(true)}
      />
    </Suspense>
  );
}
