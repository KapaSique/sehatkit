import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** A storage that refuses every write, like Safari private mode or a full quota. */
function blockedStorage(): Storage {
  const fail = () => {
    throw new DOMException('quota', 'QuotaExceededError');
  };
  return {
    length: 0,
    clear: fail,
    key: () => null,
    getItem: () => null,
    setItem: fail,
    removeItem: fail,
  };
}

describe('blocked or full localStorage', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubGlobal('localStorage', blockedStorage());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('safe writes report failure instead of throwing', async () => {
    const { onStorageError, safeRemoveItem, safeSetItem } = await import('./safeStorage');
    const seen = vi.fn();
    const off = onStorageError(seen);
    expect(safeSetItem('k', 'v')).toBe(false);
    expect(safeRemoveItem('k')).toBe(false);
    expect(seen).toHaveBeenCalledTimes(2);
    off();
    safeSetItem('k', 'v');
    expect(seen).toHaveBeenCalledTimes(2);
  });

  it('the screening store keeps working in memory', async () => {
    const store = await import('./store');
    const { onStorageError } = await import('./safeStorage');
    const seen = vi.fn();
    onStorageError(seen);
    expect(() => store.updatePerson({ name: 'Amina', age: 30 })).not.toThrow();
    store.saveResult({ testId: 'pulse', status: 'pass', completedAt: 1, summary: 'ok', metrics: { bpm: 70 } });
    expect(store.getCurrent().person.age).toBe(30);
    expect(store.getCurrent().results.pulse?.metrics.bpm).toBe(70);
    expect(store.getRegister()).toHaveLength(1);
    expect(seen).toHaveBeenCalled();
  });

  it('a calibration still applies for this session', async () => {
    const cal = await import('./calibration');
    const c = { pxPerMm: 6.1, method: 'card' as const, at: 1 };
    expect(() => cal.setCalibration(c)).not.toThrow();
    expect(cal.getCalibration()).toEqual(c);
    expect(() => cal.clearCalibration()).not.toThrow();
    expect(cal.getCalibration()).toBeNull();
  });
});
