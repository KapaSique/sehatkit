import type { PlateKind, PlateSpec } from './plate';
import { hashSeed, mulberry32, shuffle } from './prng';

/**
 * Test sequence: 1 demonstration plate (everyone should read it) + 6 red-green plates (3 protan + 3 deutan at
 * three contrast levels) + 2 blue-yellow (tritan) plates, test plates in random order, random digits.
 * Graded contrast lets mild (anomalous) deficiencies fail the faint plates while strong ones fail all of their type.
 */

export interface PlateItem extends PlateSpec {
  /** 1 = strongest colour difference (easiest), 3 = faintest. */
  level: number;
  /** Four digit choices shown to the user, including the right one. */
  options: number[];
}

export const DIGITS = [2, 3, 4, 5, 6, 7, 8, 9];

/** Digits that can look alike when drawn with dots: never offered together, so shape alone can't trick normals. */
const CONFUSABLE: Record<number, number[]> = {
  2: [7],
  3: [8, 9, 5],
  4: [9],
  5: [6, 3],
  6: [5, 8],
  7: [2],
  8: [3, 6, 9],
  9: [8, 3, 4],
};

/** Half-difference cone contrast per level (index 0 = level 1). Max in gamut ≈ 0.18 (L), 0.22 (M), 0.69 (S). */
export const CONTRAST: Record<Exclude<PlateKind, 'demo'>, number[]> = {
  protan: [0.15, 0.1, 0.065],
  deutan: [0.18, 0.12, 0.075],
  tritan: [0.5, 0.4, 0.45],
};

/** Four answer options: the right digit + 3 non-confusable distractors, shuffled. */
export function makeOptions(digit: number, rnd: () => number): number[] {
  const avoid = new Set([digit, ...(CONFUSABLE[digit] ?? [])]);
  const pool = shuffle(
    DIGITS.filter((d) => !avoid.has(d)),
    rnd,
  );
  return shuffle([digit, ...pool.slice(0, 3)], rnd);
}

function pickDigit(rnd: () => number, prev: number | undefined): number {
  const pool = DIGITS.filter((d) => d !== prev);
  return pool[Math.floor(rnd() * pool.length)];
}

function item(kind: PlateKind, level: number, seed: number, rnd: () => number, prev?: number): PlateItem {
  const digit = pickDigit(rnd, prev);
  return {
    kind,
    level,
    digit,
    seed: hashSeed(seed, kind, level, digit),
    contrast: kind === 'demo' ? 0 : CONTRAST[kind][level - 1],
    options: makeOptions(digit, rnd),
  };
}

export function buildSequence(seed: number): PlateItem[] {
  const rnd = mulberry32(seed);
  const kinds: [PlateKind, number][] = [
    ['protan', 1],
    ['protan', 2],
    ['protan', 3],
    ['deutan', 1],
    ['deutan', 2],
    ['deutan', 3],
    ['tritan', 1],
    ['tritan', 2],
  ];
  const order = shuffle(kinds, rnd);
  const out: PlateItem[] = [item('demo', 1, seed, rnd)];
  for (const [kind, level] of order) out.push(item(kind, level, seed, rnd, out[out.length - 1].digit));
  return out;
}

/** Third blue-yellow plate used as a tie-breaker when exactly one of the first two was missed. */
export function extraTritanPlate(seed: number, prevDigit?: number): PlateItem {
  const rnd = mulberry32(hashSeed(seed, 'extra'));
  return item('tritan', 3, seed + 1, rnd, prevDigit);
}
