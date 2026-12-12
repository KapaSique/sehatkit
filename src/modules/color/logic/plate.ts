import {
  confusionPair,
  cssRgb,
  linearToSrgb8,
  scale,
  srgb8ToLinear,
  type Axis,
  type Vec3,
} from './colorScience';
import { mulberry32 } from './prng';

/**
 * Procedural pseudo-isochromatic plates (original design, not copies of Ishihara).
 * A plate = a disc packed with non-overlapping dots of varied size; dots inside a digit-shaped mask get the
 * "figure" colour, the rest the "background" colour. The two colours differ only along one cone axis and every
 * dot gets random luminance jitter, so neither brightness nor dot size gives the answer away.
 */

export type PlateKind = 'demo' | 'protan' | 'deutan' | 'tritan';

export interface PlateSpec {
  kind: PlateKind;
  /** The digit hidden in the plate (2–9). */
  digit: number;
  /** Seed for dot layout and colours (deterministic rendering). */
  seed: number;
  /** Requested cone contrast (Δcone / cone response of the base colour). Ignored for the demo plate. */
  contrast: number;
}

/** Dot in unit plate coordinates: plate centre (0,0), radius 1, y grows downwards (canvas convention). */
export interface Dot {
  x: number;
  y: number;
  r: number;
}

/** Mask in unit plate coordinates: true where the digit is. */
export type Mask = (x: number, y: number) => boolean;

export interface PackOptions {
  /** Dot radius classes, largest first (unit = plate radius). */
  sizes?: number[];
  /** Placement attempts per size class. */
  attempts?: number;
  /** Minimum gap between dots. */
  gap?: number;
}

const DEFAULT_SIZES = [0.04, 0.032, 0.026, 0.021, 0.017, 0.014, 0.011, 0.009];

/**
 * Random non-overlapping circle packing inside the unit disc, largest dots first (dense, organic look).
 * A uniform grid hash keeps the overlap test O(1). Deterministic for a given seed.
 */
export function packDots(seed: number, opts: PackOptions = {}): Dot[] {
  const sizes = opts.sizes ?? DEFAULT_SIZES;
  const attempts = opts.attempts ?? 4000;
  const gap = opts.gap ?? 0.006;
  const rnd = mulberry32(seed);
  const maxR = Math.max(...sizes) * 1.08;
  const cell = 2 * maxR + gap;
  const n = Math.ceil(2 / cell) + 1;
  const grid: number[][] = Array.from({ length: n * n }, () => []);
  const dots: Dot[] = [];
  const cellOf = (v: number) => Math.min(n - 1, Math.max(0, Math.floor((v + 1) / cell)));

  for (const size of sizes) {
    for (let a = 0; a < attempts; a++) {
      const r = size * (0.92 + 0.16 * rnd());
      // uniform point in the disc of radius (1 - r)
      const rho = (1 - r) * Math.sqrt(rnd());
      const th = 2 * Math.PI * rnd();
      const x = rho * Math.cos(th);
      const y = rho * Math.sin(th);
      const cx = cellOf(x);
      const cy = cellOf(y);
      let ok = true;
      for (let i = Math.max(0, cx - 1); ok && i <= Math.min(n - 1, cx + 1); i++) {
        for (let j = Math.max(0, cy - 1); ok && j <= Math.min(n - 1, cy + 1); j++) {
          for (const k of grid[j * n + i]) {
            const d = dots[k];
            const min = d.r + r + gap;
            if ((d.x - x) ** 2 + (d.y - y) ** 2 < min * min) {
              ok = false;
              break;
            }
          }
        }
      }
      if (ok) {
        grid[cy * n + cx].push(dots.length);
        dots.push({ x, y, r });
      }
    }
  }
  return dots;
}

/** A dot belongs to the figure when most of 5 sample points (centre + 4 around it) fall inside the mask. */
export function assignFigure(dots: Dot[], mask: Mask): boolean[] {
  return dots.map((d) => {
    const o = d.r * 0.55;
    let hits = 0;
    if (mask(d.x, d.y)) hits++;
    if (mask(d.x + o, d.y)) hits++;
    if (mask(d.x - o, d.y)) hits++;
    if (mask(d.x, d.y + o)) hits++;
    if (mask(d.x, d.y - o)) hits++;
    return hits >= 3;
  });
}

/** Base colours (8-bit sRGB) chosen to leave room in the gamut along each axis (see colorScience tests). */
const RG_BASES: Vec3[] = [
  [178, 160, 120], // tan
  [190, 150, 120], // peach
  [180, 165, 140], // sand
  [150, 140, 100], // olive
];
const TRITAN_BASES: Vec3[] = [
  [160, 150, 170], // lavender grey
  [175, 165, 175], // pale mauve
  [150, 150, 150], // grey
];
const DEMO_BASE: Vec3 = [200, 150, 100];

const AXIS_OF: Record<Exclude<PlateKind, 'demo'>, Axis> = { protan: 'L', deutan: 'M', tritan: 'S' };

export interface PlatePalette {
  figure: Vec3;
  background: Vec3;
  /** Luminance jitter half-range (0.08–0.12). */
  jitter: number;
  /** Achieved cone contrast (0 for the demo plate). */
  contrast: number;
}

/** Figure/background colours (linear RGB) for a plate. */
export function platePalette(spec: PlateSpec): PlatePalette {
  const rnd = mulberry32(spec.seed ^ 0x9e3779b9);
  const jitter = 0.08 + 0.04 * rnd();
  if (spec.kind === 'demo') {
    const bg = srgb8ToLinear(DEMO_BASE);
    // Figure is ~3× darker: visible to everyone through luminance alone (a check of screen, light and task).
    return { figure: scale(bg, 0.3), background: bg, jitter, contrast: 0 };
  }
  const bases = spec.kind === 'tritan' ? TRITAN_BASES : RG_BASES;
  const base = srgb8ToLinear(bases[Math.floor(rnd() * bases.length)]);
  const pair = confusionPair(base, AXIS_OF[spec.kind], spec.contrast, jitter);
  // Randomly swap which side is the digit so "the reddish one" is never a consistent hint.
  const flip = rnd() < 0.5;
  return {
    figure: flip ? pair.background : pair.figure,
    background: flip ? pair.figure : pair.background,
    jitter,
    contrast: pair.contrast,
  };
}

export interface RenderedPlate {
  dots: Dot[];
  figure: boolean[];
  /** CSS colour per dot. */
  fills: string[];
}

/** Full plate: layout + figure assignment + per-dot colour with luminance jitter. Pure given the mask. */
export function generatePlate(spec: PlateSpec, mask: Mask, pack?: PackOptions): RenderedPlate {
  const dots = packDots(spec.seed, pack);
  const figure = assignFigure(dots, mask);
  const pal = platePalette(spec);
  const rnd = mulberry32(spec.seed ^ 0x51ed270b);
  const fills = dots.map((_, i) => {
    const k = 1 + pal.jitter * (2 * rnd() - 1);
    return cssRgb(linearToSrgb8(scale(figure[i] ? pal.figure : pal.background, k)));
  });
  return { dots, figure, fills };
}
