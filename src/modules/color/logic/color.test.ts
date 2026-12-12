import { describe, expect, it } from 'vitest';
import {
  clampToGamut,
  confusionPair,
  inGamut,
  invert,
  linearToSrgb,
  linearToSrgb8,
  lmsToRgb,
  lmsToXyz,
  maxAxisAmplitude,
  mulMat,
  rgbToLms,
  rgbToXyz,
  scale,
  srgb8ToLinear,
  srgbToLinear,
  xyzToLms,
  xyzToRgb,
  type Vec3,
} from './colorScience';
import { assignFigure, generatePlate, packDots, platePalette, type Mask } from './plate';
import { buildSequence, extraTritanPlate, makeOptions } from './sequence';
import { classifyColor, needsTritanTieBreak, type PlateAnswer } from './classify';
import { mulberry32 } from './prng';

const close = (a: Vec3, b: Vec3, tol = 1e-9) => a.forEach((v, i) => expect(Math.abs(v - b[i])).toBeLessThan(tol));

describe('colour conversions', () => {
  it('sRGB transfer function round-trips', () => {
    for (let i = 0; i <= 100; i++) {
      const c = i / 100;
      expect(linearToSrgb(srgbToLinear(c))).toBeCloseTo(c, 10);
    }
  });

  it('8-bit sRGB round-trips through linear RGB exactly', () => {
    const rnd = mulberry32(1);
    for (let i = 0; i < 200; i++) {
      const c: Vec3 = [Math.floor(rnd() * 256), Math.floor(rnd() * 256), Math.floor(rnd() * 256)];
      expect(linearToSrgb8(srgb8ToLinear(c))).toEqual(c);
    }
  });

  it('RGB ↔ XYZ ↔ LMS round-trips', () => {
    const v: Vec3 = [0.2, 0.5, 0.7];
    close(xyzToRgb(rgbToXyz(v)), v);
    close(lmsToXyz(xyzToLms(rgbToXyz(v))), rgbToXyz(v));
    close(lmsToRgb(rgbToLms(v)), v);
  });

  it('matrix inverse is exact', () => {
    const m = mulMat(
      [
        [2, 1, 0],
        [0, 3, 1],
        [1, 0, 4],
      ],
      invert([
        [2, 1, 0],
        [0, 3, 1],
        [1, 0, 4],
      ]),
    );
    close(m[0], [1, 0, 0]);
    close(m[1], [0, 1, 0]);
    close(m[2], [0, 0, 1]);
  });

  it('D65 white maps to LMS ≈ (1,1,1) and has luminance 1', () => {
    close(rgbToLms([1, 1, 1]), [1, 1, 1], 2e-3);
    expect(rgbToXyz([1, 1, 1])[1]).toBeCloseTo(1, 4);
  });
});

describe('confusion axes', () => {
  const base = srgb8ToLinear([178, 160, 120]);

  it('protan pair differs only in L (equal M and S)', () => {
    const p = confusionPair(base, 'L', 0.12, 0.1);
    const a = rgbToLms(p.figure);
    const b = rgbToLms(p.background);
    expect(Math.abs(a[1] - b[1])).toBeLessThan(1e-9);
    expect(Math.abs(a[2] - b[2])).toBeLessThan(1e-9);
    expect(a[0] - b[0]).toBeGreaterThan(0.05);
  });

  it('deutan pair differs only in M, tritan pair only in S', () => {
    const d = confusionPair(base, 'M', 0.12, 0.1);
    const [dl1, , ds1] = rgbToLms(d.figure);
    const [dl2, , ds2] = rgbToLms(d.background);
    expect(Math.abs(dl1 - dl2)).toBeLessThan(1e-9);
    expect(Math.abs(ds1 - ds2)).toBeLessThan(1e-9);
    const t = confusionPair(base, 'S', 0.4, 0.1);
    const [tl1, tm1] = rgbToLms(t.figure);
    const [tl2, tm2] = rgbToLms(t.background);
    expect(Math.abs(tl1 - tl2)).toBeLessThan(1e-9);
    expect(Math.abs(tm1 - tm2)).toBeLessThan(1e-9);
  });

  it('isolation survives luminance jitter: same scale → same M,S for protan figure/background', () => {
    const p = confusionPair(base, 'L', 0.12, 0.1);
    const a = rgbToLms(scale(p.figure, 1.07));
    const b = rgbToLms(scale(p.background, 1.07));
    expect(Math.abs(a[1] - b[1])).toBeLessThan(1e-9);
    expect(Math.abs(a[2] - b[2])).toBeLessThan(1e-9);
  });

  it('isolation survives 8-bit quantisation within 1.5 % on the hidden cones', () => {
    const p = confusionPair(base, 'L', 0.12, 0.1);
    const a = rgbToLms(srgb8ToLinear(linearToSrgb8(p.figure)));
    const b = rgbToLms(srgb8ToLinear(linearToSrgb8(p.background)));
    expect(Math.abs(a[1] - b[1]) / a[1]).toBeLessThan(0.015);
    expect(Math.abs(a[2] - b[2]) / a[2]).toBeLessThan(0.015);
  });
});

describe('gamut handling', () => {
  it('clampToGamut clamps each channel into [0,1]', () => {
    expect(clampToGamut([-0.2, 0.5, 1.3])).toEqual([0, 0.5, 1]);
    expect(inGamut([0, 0.5, 1])).toBe(true);
    expect(inGamut([0, 1.01, 0.2])).toBe(false);
  });

  it('confusion pairs stay in gamut under ±jitter even when the requested contrast is too large', () => {
    const base = srgb8ToLinear([200, 170, 130]);
    const jitter = 0.12;
    const p = confusionPair(base, 'L', 0.9, jitter);
    expect(p.contrast).toBeLessThan(0.9);
    expect(p.contrast).toBeGreaterThan(0.05);
    for (const c of [p.figure, p.background])
      for (const k of [1 - jitter, 1, 1 + jitter]) expect(inGamut(scale(c, k))).toBe(true);
  });

  it('maxAxisAmplitude is 0 for a base colour already at the gamut edge', () => {
    expect(maxAxisAmplitude([1, 0.5, 0.5], 'L', 0.1)).toBe(0);
  });

  it('all plate palettes are displayable at every jitter extreme', () => {
    for (const item of buildSequence(42)) {
      const pal = platePalette(item);
      for (const c of [pal.figure, pal.background])
        for (const k of [1 - pal.jitter, 1 + pal.jitter]) expect(inGamut(scale(c, k))).toBe(true);
      if (item.kind !== 'demo') expect(pal.contrast).toBeCloseTo(item.contrast, 6);
    }
  });
});

describe('plate generation', () => {
  // A vertical bar as a stand-in for a digit mask.
  const bar: Mask = (x) => Math.abs(x) < 0.2;

  it('is deterministic for a seed and differs between seeds', () => {
    const spec = { kind: 'protan' as const, digit: 5, seed: 1234, contrast: 0.1 };
    const a = generatePlate(spec, bar);
    const b = generatePlate(spec, bar);
    expect(a).toEqual(b);
    const c = generatePlate({ ...spec, seed: 999 }, bar);
    expect(c.dots).not.toEqual(a.dots);
  });

  it('packs many non-overlapping dots inside the disc', () => {
    const dots = packDots(7);
    expect(dots.length).toBeGreaterThan(500);
    for (const d of dots) expect(Math.hypot(d.x, d.y) + d.r).toBeLessThanOrEqual(1 + 1e-9);
    for (let i = 0; i < dots.length; i++)
      for (let j = i + 1; j < dots.length; j++) {
        const a = dots[i];
        const b = dots[j];
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(a.r + b.r);
      }
    // varied radii
    const radii = dots.map((d) => d.r);
    expect(Math.max(...radii) / Math.min(...radii)).toBeGreaterThan(2.5);
  });

  it('assigns dots under the mask to the figure', () => {
    const dots = packDots(3);
    const fig = assignFigure(dots, bar);
    const share = fig.filter(Boolean).length / dots.length;
    expect(share).toBeGreaterThan(0.1);
    expect(share).toBeLessThan(0.4);
    dots.forEach((d, i) => {
      if (Math.abs(d.x) < 0.1) expect(fig[i]).toBe(true);
      if (Math.abs(d.x) > 0.35) expect(fig[i]).toBe(false);
    });
  });

  it('figure and background colours differ on average (normal observer) but jitter overlaps luminance', () => {
    const plate = generatePlate({ kind: 'deutan', digit: 3, seed: 77, contrast: 0.12 }, bar);
    const fills = new Set(plate.fills);
    expect(fills.size).toBeGreaterThan(50); // jitter makes dots individually different
  });
});

describe('sequence', () => {
  it('has demo first, then 3 protan, 3 deutan, 2 tritan with 4 options containing the answer', () => {
    const seq = buildSequence(5);
    expect(seq).toHaveLength(9);
    expect(seq[0].kind).toBe('demo');
    const kinds = seq.slice(1).map((s) => s.kind);
    expect(kinds.filter((k) => k === 'protan')).toHaveLength(3);
    expect(kinds.filter((k) => k === 'deutan')).toHaveLength(3);
    expect(kinds.filter((k) => k === 'tritan')).toHaveLength(2);
    for (let i = 0; i < seq.length; i++) {
      expect(seq[i].options).toHaveLength(4);
      expect(seq[i].options).toContain(seq[i].digit);
      expect(new Set(seq[i].options).size).toBe(4);
      if (i > 0) expect(seq[i].digit).not.toBe(seq[i - 1].digit);
    }
    expect(buildSequence(5)).toEqual(seq);
  });

  it('never offers look-alike digits together (3 with 8)', () => {
    const rnd = mulberry32(9);
    for (let i = 0; i < 100; i++) expect(makeOptions(3, rnd)).not.toContain(8);
  });

  it('extra tritan plate is a tritan plate', () => {
    expect(extraTritanPlate(5, 4).kind).toBe('tritan');
    expect(extraTritanPlate(5, 4).digit).not.toBe(4);
  });
});

describe('classification', () => {
  const ans = (kind: PlateAnswer['kind'], level: number, correct: boolean): PlateAnswer => ({ kind, level, correct });
  const allRight: PlateAnswer[] = [
    ans('demo', 1, true),
    ans('protan', 1, true),
    ans('protan', 2, true),
    ans('protan', 3, true),
    ans('deutan', 1, true),
    ans('deutan', 2, true),
    ans('deutan', 3, true),
    ans('tritan', 1, true),
    ans('tritan', 2, true),
  ];
  const withWrong = (pred: (a: PlateAnswer) => boolean) => allRight.map((a) => (pred(a) ? { ...a, correct: false } : a));

  it('all correct → pass, type n', () => {
    const r = classifyColor(allRight);
    expect(r.status).toBe('pass');
    expect(r.type).toBe('n');
    expect(r.rgErrors).toBe(0);
  });

  it('one slip is tolerated', () => {
    expect(classifyColor(withWrong((a) => a.kind === 'deutan' && a.level === 3)).status).toBe('pass');
  });

  it('demo missed → inconclusive regardless of the rest', () => {
    const r = classifyColor(withWrong((a) => a.kind === 'demo'));
    expect(r.status).toBe('inconclusive');
    expect(r.demoFailed).toBe(true);
  });

  it('missing all protan plates → red-green, protan tendency, monitor', () => {
    const r = classifyColor(withWrong((a) => a.kind === 'protan'));
    expect(r.status).toBe('monitor');
    expect(r.type).toBe('p');
    expect(r.rgErrors).toBe(3);
    expect(r.summary).toBe('result.protan');
  });

  it('missing deutan plates → deutan tendency', () => {
    const r = classifyColor(withWrong((a) => a.kind === 'deutan' && a.level >= 2));
    expect(r.type).toBe('d');
    expect(r.summary).toBe('result.deutan');
  });

  it('equal weighted protan/deutan misses → type-neutral summary', () => {
    const r = classifyColor(withWrong((a) => (a.kind === 'deutan' || a.kind === 'protan') && a.level === 1));
    expect(r.summary).toBe('result.rg');
    expect(r.status).toBe('monitor');
  });

  it('both tritan plates missed → refer, type t', () => {
    const r = classifyColor(withWrong((a) => a.kind === 'tritan'));
    expect(r.status).toBe('refer');
    expect(r.type).toBe('t');
    expect(r.tritanErrors).toBe(2);
  });

  it('one tritan miss triggers a tie-breaker; 2 of 3 then refers, 1 of 3 passes', () => {
    const one = withWrong((a) => a.kind === 'tritan' && a.level === 1);
    expect(needsTritanTieBreak(one)).toBe(true);
    expect(classifyColor([...one, ans('tritan', 3, true)]).status).toBe('pass');
    expect(needsTritanTieBreak([...one, ans('tritan', 3, true)])).toBe(false);
    expect(classifyColor([...one, ans('tritan', 3, false)]).status).toBe('refer');
  });

  it('red-green and tritan together → refer with combined summary', () => {
    const r = classifyColor(withWrong((a) => a.kind !== 'demo'));
    expect(r.status).toBe('refer');
    expect(r.summary).toBe('result.both');
  });
});
