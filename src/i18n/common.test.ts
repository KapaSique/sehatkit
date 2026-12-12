import { describe, expect, it } from 'vitest';
import { LANGS } from '../core/settings';
import { common } from './common';

/** Every language must have every key of the English source, with the same {placeholders}. */
describe('common strings', () => {
  const en = common.en;
  const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');
  for (const { code } of LANGS) {
    it(`${code} is complete`, () => {
      const d = common[code];
      expect(d, code).toBeDefined();
      for (const k of Object.keys(en)) {
        expect(d?.[k], `${code}:${k}`).toBeTruthy();
        expect(placeholders(d![k]), `${code}:${k}`).toBe(placeholders(en[k]));
      }
    });
  }
});
