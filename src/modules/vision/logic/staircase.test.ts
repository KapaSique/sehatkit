import { describe, expect, it } from 'vitest';
import {
  answerStaircase,
  decodeAcuity,
  DIRS,
  type Dir,
  effectiveLogMAR,
  encodeAcuity,
  levelProgress,
  mulberry32,
  nextDirection,
  type Rng,
  staircaseResult,
  startStaircase,
  type StaircaseState,
  trialInLevel,
} from './staircase';

/** Simulated observer: answers correctly at levels ≥ `threshold`, otherwise answers with a wrong direction. */
function run(threshold: number, rng: Rng, config = { start: 1, floor: 0 }): StaircaseState {
  let s = startStaircase(config, rng);
  let guard = 0;
  while (!s.done && guard++ < 500) {
    const sees = s.level >= threshold - 1e-9;
    const wrong = DIRS.find((d) => d !== s.current) as Dir;
    s = answerStaircase(s, sees ? s.current : wrong, rng);
  }
  return s;
}

describe('direction sequence', () => {
  it('never repeats the same direction twice in a row', () => {
    const rng = mulberry32(42);
    let prev: Dir | undefined;
    for (let i = 0; i < 1000; i++) {
      const d = nextDirection(rng, prev);
      expect(d).not.toBe(prev);
      prev = d;
    }
  });

  it('uses all four directions roughly evenly', () => {
    const rng = mulberry32(7);
    const counts: Record<string, number> = {};
    let prev: Dir | undefined;
    for (let i = 0; i < 4000; i++) {
      prev = nextDirection(rng, prev);
      counts[prev] = (counts[prev] ?? 0) + 1;
    }
    for (const d of DIRS) expect(counts[d]).toBeGreaterThan(800);
  });

  it('is deterministic for a seed', () => {
    const a = mulberry32(1);
    const b = mulberry32(1);
    for (let i = 0; i < 20; i++) expect(a()).toBe(b());
  });

  it('works with an rng returning values near 1', () => {
    expect(DIRS).toContain(nextDirection(() => 0.9999999, 'up'));
  });
});

describe('descending 3-of-5 staircase', () => {
  it('finds the threshold of a perfect observer', () => {
    for (const th of [1, 0.7, 0.4, 0.3, 0.1]) {
      const r = staircaseResult(run(th, mulberry32(3)));
      expect(r).toEqual({ logMAR: th, worse: false, capped: false });
    }
  });

  it('stops each passed line after 3 correct answers', () => {
    const s = run(0.5, mulberry32(9));
    const atOne = s.trials.filter((t) => t.level === 1);
    expect(atOne).toHaveLength(3);
    // failed line ends after 3 wrong answers
    expect(s.trials.filter((t) => t.level === 0.4)).toHaveLength(3);
  });

  it('caps at the floor and flags it', () => {
    const r = staircaseResult(run(-0.3, mulberry32(5)));
    expect(r).toEqual({ logMAR: 0, worse: false, capped: true });
  });

  it('"cannot see the largest" → worse than start', () => {
    let s = startStaircase({ start: 1, floor: 0 }, mulberry32(2));
    s = answerStaircase(s, null, mulberry32(2));
    s = answerStaircase(s, null, mulberry32(2));
    expect(s.done).toBe(false);
    s = answerStaircase(s, null, mulberry32(2));
    expect(s.done).toBe(true);
    const r = staircaseResult(s);
    expect(r).toEqual({ logMAR: 1, worse: true, capped: false });
    expect(effectiveLogMAR(r)).toBe(1.1);
  });

  it('passes a line with 3 of 5 when two are wrong', () => {
    const rng = mulberry32(11);
    let s = startStaircase({ start: 0.5, floor: 0 }, rng);
    const wrong = (st: StaircaseState) => DIRS.find((d) => d !== st.current) as Dir;
    s = answerStaircase(s, wrong(s), rng);
    s = answerStaircase(s, s.current, rng);
    s = answerStaircase(s, wrong(s), rng);
    expect(trialInLevel(s)).toBe(3);
    s = answerStaircase(s, s.current, rng);
    s = answerStaircase(s, s.current, rng);
    expect(s.level).toBe(0.4);
    expect(s.passed).toBe(0.5);
    expect(trialInLevel(s)).toBe(0);
  });

  it('ignores answers after it is done', () => {
    const s = run(0.6, mulberry32(4));
    expect(answerStaircase(s, 'up', mulberry32(1))).toBe(s);
  });

  it('floor above start collapses to one line', () => {
    const s = startStaircase({ start: 0.6, floor: 0.9 }, mulberry32(1));
    expect(s.floor).toBe(0.6);
    expect(levelProgress(s)).toEqual({ index: 0, total: 1 });
  });

  it('reports progress through the lines', () => {
    let s = startStaircase({ start: 1, floor: 0 }, mulberry32(1));
    expect(levelProgress(s)).toEqual({ index: 0, total: 11 });
    for (let i = 0; i < 3; i++) s = answerStaircase(s, s.current, mulberry32(i));
    expect(levelProgress(s).index).toBe(1);
  });

  it('a random guesser rarely reaches good acuity', () => {
    const rng = mulberry32(2024);
    let good = 0;
    for (let k = 0; k < 400; k++) {
      let s = startStaircase({ start: 1, floor: 0 }, rng);
      while (!s.done) s = answerStaircase(s, DIRS[Math.floor(rng() * 4)], rng);
      const r = staircaseResult(s);
      if (!r.worse && r.logMAR <= 0.7) good++;
    }
    expect(good / 400).toBeLessThan(0.02);
  });
});

describe('QR encoding', () => {
  it('encodes numbers and "worse than"', () => {
    expect(encodeAcuity({ logMAR: 0.30000000004, worse: false, capped: false })).toBe(0.3);
    expect(encodeAcuity({ logMAR: 1, worse: true, capped: false })).toBe('>1.0');
  });

  it('decodes both forms', () => {
    expect(decodeAcuity(0.4)).toEqual({ logMAR: 0.4, worse: false, capped: false });
    expect(decodeAcuity('>1.0')).toEqual({ logMAR: 1, worse: true, capped: false });
    expect(decodeAcuity(undefined)).toBeNull();
    expect(decodeAcuity('x')).toBeNull();
  });
});
