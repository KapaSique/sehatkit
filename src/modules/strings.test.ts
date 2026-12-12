import { describe, expect, it } from 'vitest';
import { LANGS } from '../core/settings';
import { metricRows } from '../screens/format';
import { getModule, MODULES } from './registry';

const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');

describe('module strings', () => {
  for (const mod of MODULES) {
    it(`${mod.id}: every language has every English key with the same placeholders`, () => {
      const en = mod.strings.en;
      for (const { code } of LANGS) {
        const d = mod.strings[code];
        expect(d, `${mod.id}:${code}`).toBeDefined();
        for (const k of Object.keys(en)) {
          expect(d?.[k]?.trim(), `${mod.id}:${code}:${k}`).toBeTruthy();
          expect(placeholders(d![k]), `${mod.id}:${code}:${k}`).toBe(placeholders(en[k]));
        }
      }
    });

    it(`${mod.id}: shows 2–3 key metrics, each with a label`, () => {
      expect(mod.keyMetrics?.length).toBeGreaterThanOrEqual(2);
      expect(mod.keyMetrics!.length).toBeLessThanOrEqual(3);
      for (const k of mod.keyMetrics!) expect(mod.strings.en[`metric.${k}`], `${mod.id}:${k}`).toBeTruthy();
    });
  }
});

describe('readable metrics on the results screen / referral card', () => {
  const rows = (id: string, metrics: Record<string, number | string>, lang: 'en' | 'fr' = 'en') => {
    const mod = getModule(id)!;
    return metricRows(lang, mod.ns, metrics, mod).map((r) => `${r.label}: ${r.value}`);
  };

  it('colour: codes become words, no raw "ty p"', () => {
    expect(rows('color', { e: 4, t: 1, ty: 'p' })).toEqual([
      'Colour vision: protan tendency (red-weak)',
      'Red–green plates missed: 4 of 6',
      'Blue–yellow plates missed: 1',
    ]);
  });

  it('distance vision: Snellen with logMAR; unlabelled metrics hidden', () => {
    expect(rows('vision', { r: 0.3, l: '>1.0', d: 3, cal: 1 })).toEqual([
      'Right eye: 6/12 · logMAR 0.3',
      'Left eye: <6/60 · logMAR >1.0',
    ]);
    expect(rows('vision', { r: 0.5, l: 0.2, d: 2, cal: 1, ph: 1 })[2]).toBe('Pinhole helps: yes');
  });

  it('near vision: reading glasses keep their exact quarter-dioptre power', () => {
    expect(rows('near', { nv: 0.6, add: 2.25, age: 52, gl: 0, cal: 1 })).toEqual([
      'Near vision: N13',
      'Reading glasses: +2.25 D',
    ]);
    expect(rows('near', { nv: 0.2, add: 0, age: 30, gl: 0, cal: 1 })[1]).toBe('Reading glasses: not needed');
  });

  it('hearing: per-ear value depends on the mode', () => {
    expect(rows('hearing', { m: 'q', r: 3, l: 2, rt: '111', lt: '101', fp: 0, rel: 'g', rf: '0' })).toEqual([
      'Test: quick',
      'Right ear: heard 3 of 3',
      'Left ear: heard 2 of 3',
    ]);
    expect(rows('hearing', { m: 'f', r: 35, l: 20 })).toEqual(['Test: full', 'Right ear: 35 dB', 'Left ear: 20 dB']);
  });

  it('pulse and breathing: units and yes/no', () => {
    expect(rows('pulse', { q: 80, irr: 0, rest: 1, bpm: 72 })).toEqual([
      'Heart rate: 72 bpm',
      'Uneven beats: no',
      'At rest: yes',
    ]);
    expect(rows('breath', { am: 6, ds: 0, br: 52, mode: 't' })).toEqual([
      'Breathing rate: 52 per minute',
      'Age: 6 months',
      'Danger sign: no',
    ]);
    expect(rows('pulse', { bpm: 72 }, 'fr')).toEqual(['Pouls: 72 bpm']);
  });

  it('missing metrics are skipped, and an inconclusive result shows none', () => {
    expect(rows('pulse', { q: 20, irr: 0 })).toEqual(['Uneven beats: no']);
    const color = getModule('color')!;
    expect(metricRows('en', 'color', { e: 0, t: 0, ty: 'n' }, color, 'inconclusive')).toEqual([]);
  });
});
