import { describe, expect, it } from 'vitest';
import { LANGS } from '../core/settings';
import type { Dict, TestId } from '../core/types';
import breath from '../modules/breath/strings/en';
import color from '../modules/color/strings/en';
import hearing from '../modules/hearing/strings/en';
import pulse from '../modules/pulse/strings/en';
import near from '../modules/vision/strings/near/en';
import vision from '../modules/vision/strings/vision/en';
import { loadLocale, translate, type Locale } from '.';
import common from './common/en';

const en: Locale = { common, vision, near, hearing, color, breath, pulse };
const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');

/** Every language must have exactly the keys of the English source, with the same {placeholders}. */
describe('translations', () => {
  const locales = import.meta.glob<Locale>('./locales/*.ts', { import: 'default', eager: true });

  it('there is one locale file per language', () => {
    const expected = LANGS.filter((l) => l.code !== 'en').map((l) => `./locales/${l.code}.ts`);
    expect(Object.keys(locales).sort()).toEqual(expected.sort());
  });

  for (const [file, locale] of Object.entries(locales)) {
    for (const ns of Object.keys(en) as ('common' | TestId)[]) {
      it(`${file} · ${ns} is complete`, () => {
        const d: Dict = locale[ns];
        expect(Object.keys(d).sort()).toEqual(Object.keys(en[ns]).sort());
        for (const [k, source] of Object.entries(en[ns])) {
          expect(d[k].trim(), `${ns}:${k}`).toBeTruthy();
          expect(placeholders(d[k]), `${ns}:${k}`).toBe(placeholders(source));
        }
      });
    }
  }

  it('loadLocale makes every namespace of a language available', async () => {
    await loadLocale('fr');
    expect(translate('fr', 'common', 'next')).toBe('Suivant');
    expect(translate('fr', 'vision', 'title')).not.toBe('title');
  });
});

describe('signed values in right-to-left text', () => {
  it('are isolated, so the sign stays in front of the number', async () => {
    await Promise.all([loadLocale('ur'), loadLocale('ar')]);
    for (const lang of ['ur', 'ar'] as const) {
      expect(translate(lang, 'near', 'res.addLead', { p: '+2.00' })).toContain('\u2066+2.00\u2069');
      expect(translate(lang, 'vision', 'result.refer', { r: '<6/60', l: '6/12' })).toContain('\u2066<6/60\u2069');
      expect(translate(lang, 'near', 'result.pass', { n: 5 })).not.toContain('\u2066');
    }
    expect(translate('en', 'near', 'res.addLead', { p: '+2.00' })).not.toContain('\u2066');
  });
});
