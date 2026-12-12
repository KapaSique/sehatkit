/**
 * Left/right check before the test. Cheap earphones are often worn the wrong way round, Bluetooth headsets or the
 * phone's "Mono audio" accessibility setting can send the same sound to both ears, and a broken earbud (or a deaf
 * ear!) gives silence on one side. Any of these would make per-ear results wrong, so we verify routing first.
 */
import type { Ear } from './constants';
import { shuffle, type Rng } from './rng';

export type EarAnswer = Ear | 'both' | 'none';

export type EarCheckVerdict =
  | 'ok'
  /** Every sound reported on the opposite side → earphones reversed (or channels swapped). */
  | 'reversed'
  /** Sounds reported in both ears → mono output. */
  | 'mono'
  /** One side always silent, other side correct → broken earbud or no hearing in that ear. */
  | 'silent-L'
  | 'silent-R'
  /** Nothing heard at all. */
  | 'none'
  | 'unclear';

/** `n` presentations that always include both ears, in random order. */
export function makeEarCheckSequence(rng: Rng, n = 3): Ear[] {
  const base: Ear[] = ['L', 'R'];
  while (base.length < n) base.push(rng() < 0.5 ? 'L' : 'R');
  return shuffle(rng, base);
}

export function evaluateEarCheck(played: Ear[], answered: EarAnswer[]): EarCheckVerdict {
  const n = Math.min(played.length, answered.length);
  if (n === 0) return 'unclear';
  const pairs = played.slice(0, n).map((p, i) => ({ p, a: answered[i] }));
  if (pairs.every((x) => x.a === x.p)) return 'ok';
  if (pairs.every((x) => x.a === 'none')) return 'none';
  if (pairs.every((x) => x.a !== 'none' && x.a !== 'both' && x.a !== x.p)) return 'reversed';
  if (pairs.filter((x) => x.a === 'both').length * 2 >= n) return 'mono';
  for (const silent of ['L', 'R'] as Ear[]) {
    const ok = pairs.every((x) => (x.p === silent ? x.a === 'none' : x.a === x.p));
    if (ok && pairs.some((x) => x.p === silent)) return silent === 'L' ? 'silent-L' : 'silent-R';
  }
  return 'unclear';
}
