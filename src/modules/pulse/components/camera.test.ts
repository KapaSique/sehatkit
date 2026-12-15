import { beforeEach, describe, expect, it, vi } from 'vitest';

/** A phone with iOS's rule that one camera runs at a time; `log` keeps the order in which cameras start and stop. */
function phone(opts: { broken?: string[]; denied?: boolean } = {}) {
  const log: string[] = [];
  const devices = [
    { deviceId: 'front', label: 'Front Camera' },
    { deviceId: 'triple', label: 'Back Triple Camera' },
    { deviceId: 'ultra', label: 'Back Ultra Wide Camera' },
    { deviceId: 'main', label: 'Back Camera' },
  ].map((d) => ({ ...d, kind: 'videoinput' }));
  const getUserMedia = (c: { video: { deviceId?: { exact: string } } }) => {
    const id = c.video.deviceId?.exact ?? 'triple';
    if (opts.denied) return Promise.reject(new DOMException('', 'NotAllowedError'));
    if (opts.broken?.includes(id)) return Promise.reject(new DOMException('', 'OverconstrainedError'));
    log.push(`open ${id}`);
    const track = { stop: () => log.push(`stop ${id}`), getSettings: () => ({ deviceId: id }) };
    return Promise.resolve({ getVideoTracks: () => [track], getAudioTracks: () => [] });
  };
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia, enumerateDevices: () => Promise.resolve(devices) } });
  return log;
}

const store = new Map<string, string>();

beforeEach(() => {
  vi.resetModules();
  store.clear();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
  });
});

describe('openCamera', () => {
  it('swaps the triple camera for the main lens, stopping the first before opening the second', async () => {
    const log = phone();
    const { openCamera } = await import('./camera');
    expect(await openCamera()).toMatchObject({ id: 'main', chosenBy: 'app' });
    expect(log).toEqual(['open triple', 'stop triple', 'open main']);
  });

  it('opens the main lens at once the next time', async () => {
    const log = phone();
    const { openCamera } = await import('./camera');
    await openCamera();
    log.length = 0;
    expect(await openCamera()).toMatchObject({ id: 'main', chosenBy: 'app' });
    expect(log).toEqual(['open main']);
  });

  it('keeps the lens the person chose, also after the app is closed', async () => {
    phone();
    (await import('./camera')).rememberLens('ultra');
    vi.resetModules();
    const log = phone();
    expect(await (await import('./camera')).openCamera()).toMatchObject({ id: 'ultra', chosenBy: 'user' });
    expect(log).toEqual(['open ultra']);
  });

  it('chooses again when the remembered lens is gone', async () => {
    store.set('sehatkit.pulse.lens.v1', 'old');
    const log = phone({ broken: ['old'] });
    const { openCamera } = await import('./camera');
    expect(await openCamera()).toMatchObject({ id: 'main', chosenBy: 'app' });
    expect(log).toEqual(['open triple', 'stop triple', 'open main']);
  });

  it("goes back to the browser's camera when the main lens does not open", async () => {
    const log = phone({ broken: ['main'] });
    const { openCamera } = await import('./camera');
    expect(await openCamera()).toMatchObject({ id: 'triple', chosenBy: 'browser' });
    expect(log).toEqual(['open triple', 'stop triple', 'open triple']);
  });

  it('says when the camera is not allowed', async () => {
    phone({ denied: true });
    expect(await (await import('./camera')).openCamera()).toBe('denied');
  });
});
