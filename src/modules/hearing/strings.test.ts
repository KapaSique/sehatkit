import { describe, expect, it } from 'vitest';
import { hearingStrings } from './strings';
import { WHO_GRADES } from './logic/grading';

const LANGS = ['en', 'ur', 'hi', 'ar', 'es', 'fr', 'sw'] as const;
const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');

describe('hearing strings', () => {
  const en = hearingStrings.en;

  it.each(LANGS)('%s has exactly the English keys with the same placeholders', (lang) => {
    const dict = hearingStrings[lang];
    expect(dict).toBeDefined();
    if (!dict) return;
    expect(Object.keys(dict).sort()).toEqual(Object.keys(en).sort());
    for (const [key, value] of Object.entries(en)) {
      expect(dict[key].trim().length, `${lang}:${key}`).toBeGreaterThan(0);
      expect(placeholders(dict[key]), `${lang}:${key}`).toBe(placeholders(value));
    }
  });

  it('has a label and a summary for every WHO grade', () => {
    for (const g of WHO_GRADES) {
      expect(en[`grade.${g.grade}`]).toBeTruthy();
      if (g.grade !== 'normal') expect(en[`sum.grade.${g.grade}`]).toBeTruthy();
    }
  });
});
