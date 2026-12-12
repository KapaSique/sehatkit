import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlannedTrial } from '../logic/procedure';
import { TrialRunner, type RunnerEngine } from './runner';

/** Fake audio engine whose running state the test controls. */
function fakeEngine() {
  const listeners = new Set<(running: boolean) => void>();
  const engine = {
    running: true,
    latencyMs: () => 0,
    playTone: vi.fn(() => true),
    stopAll: vi.fn(),
    onStateChange: (l: (running: boolean) => void) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
  };
  const setRunning = (running: boolean) => {
    engine.running = running;
    listeners.forEach((l) => l(running));
  };
  return { engine: engine as RunnerEngine & { running: boolean }, setRunning, listeners };
}

const trial: PlannedTrial = { id: 1, kind: 'tone', ear: 'R', freq: 1000, level: 30, onsetMs: 500 };

describe('TrialRunner and audio interruptions', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('window', globalThis);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('a silent window with audio running is scored as "not heard"', async () => {
    const { engine } = fakeEngine();
    const p = new TrialRunner(engine).run(trial);
    vi.advanceTimersByTime(10_000);
    await expect(p).resolves.toEqual({ heard: false, earlyPresses: 0 });
  });

  it('audio interrupted mid-trial → trial cancelled (null), never scored as "not heard"', async () => {
    const { engine, setRunning, listeners } = fakeEngine();
    const p = new TrialRunner(engine).run(trial);
    vi.advanceTimersByTime(300);
    setRunning(false);
    await expect(p).resolves.toBeNull();
    expect(engine.stopAll).toHaveBeenCalled();
    expect(listeners.size).toBe(0);
  });

  it('audio found stopped when the window closes → not scored either', async () => {
    const { engine } = fakeEngine();
    const p = new TrialRunner(engine).run(trial);
    engine.running = false; // stopped without an event (some browsers)
    vi.advanceTimersByTime(10_000);
    await expect(p).resolves.toBeNull();
  });

  it('unsubscribes after a normal trial, so a later interruption does not touch it', async () => {
    const { engine, setRunning, listeners } = fakeEngine();
    const p = new TrialRunner(engine).run(trial);
    vi.advanceTimersByTime(10_000);
    await p;
    expect(listeners.size).toBe(0);
    expect(() => setRunning(false)).not.toThrow();
  });
});
