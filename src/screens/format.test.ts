import { beforeAll, describe, expect, it } from 'vitest';
import { LANGS } from '../core/settings';
import { loadLocale } from '../i18n';
import { getModule } from '../modules/registry';
import { formatNumber, metricValue, splitValue } from './format';

const langs = LANGS.map((l) => l.code);

beforeAll(() => Promise.all(langs.map(loadLocale)));

describe('the large number of a result', () => {
  it('is what was measured, not the total, in every language', () => {
    const color = getModule('color');
    const hearing = getModule('hearing');
    for (const lang of langs) {
      const missed = splitValue(metricValue(lang, 'color', 'e', { e: 2 }, color));
      expect(missed.num, `color ${lang}`).toBe(formatNumber(2, lang));
      expect(missed.unit, `color ${lang}`).toContain('6');
      // "heard 2 of 3": some languages open with a word, then there is no large number at all
      const heard = splitValue(metricValue(lang, 'hearing', 'r', { m: 'q', r: 1 }, hearing));
      expect([undefined, '1'], `hearing ${lang}`).toContain(heard.num);
    }
  });

  it('keeps the unit and the second line apart', () => {
    expect(splitValue('45 per minute')).toEqual({ num: '45', unit: 'per minute' });
    expect(splitValue('6/7.5 · logMAR 0.1')).toEqual({ num: '6/7.5', sub: 'logMAR 0.1' });
    expect(splitValue('+2.00 D')).toEqual({ num: '+2.00', unit: 'D' });
    expect(splitValue('normal')).toEqual({});
  });
});
