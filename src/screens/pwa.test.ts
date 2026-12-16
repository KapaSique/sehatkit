import { describe, expect, it } from 'vitest';
import { canReloadOn } from './pwa';

describe('reloading into a new version', () => {
  it('waits while a test, a form or calibration is open', () => {
    for (const page of ['test', 'profile', 'calibrate', 'onboarding', 'chw']) expect(canReloadOn(page, true)).toBe(false);
  });

  it('waits while results are being read or scanned', () => {
    for (const page of ['results', 'card', 'r']) expect(canReloadOn(page, true)).toBe(false);
    expect(canReloadOn('r', false)).toBe(false);
    expect(canReloadOn('card', false)).toBe(false);
  });

  it('goes ahead on screens with nothing to lose', () => {
    for (const page of ['', 'settings', 'about', 'no-such-page']) expect(canReloadOn(page, true)).toBe(true);
  });

  it('waits on every route that shows onboarding to a new user', () => {
    expect(canReloadOn('', false)).toBe(false);
    expect(canReloadOn('results', false)).toBe(false);
    expect(canReloadOn('about', false)).toBe(true);
  });
});
