import { describe, expect, it } from 'vitest';
import { lensCycle, nextLens, pickRearCamera, rearCameras, type Camera } from './lens';

const named = (...labels: string[]): Camera[] => labels.map((label, i) => ({ deviceId: `id${i}`, label }));
const labels = (cs: Camera[]) => cs.map((c) => c.label);

/** Safari's order: the front camera first, then the back ones by its own priority (virtual cameras on top). */
const IPHONE_PRO = named(
  'Front Camera',
  'Back Triple Camera',
  'Back Dual Wide Camera',
  'Back Ultra Wide Camera',
  'Back Dual Camera',
  'Back Camera',
  'Back Telephoto Camera',
);
const IPHONE = named(
  'Front Ultra Wide Camera',
  'Back Dual Wide Camera',
  'Back Ultra Wide Camera',
  'Back Camera',
  'Front Camera',
);
const ANDROID = named('camera2 1, facing front', 'camera2 2, facing back', 'camera2 0, facing back');

/** An iPhone Pro set to another language: no label says which lens it is, only the capabilities do. */
const IPHONE_PRO_TRANSLATED: Camera[] = [
  { deviceId: 'front', label: 'Фронтальная камера', facing: 'front', focusMin: 0.2 },
  { deviceId: 'triple', label: 'Задняя тройная камера', facing: 'back', zoomMin: 0.5, focusMin: 0.02 },
  { deviceId: 'dualwide', label: 'Задняя двойная широкоугольная камера', facing: 'back', zoomMin: 0.5, focusMin: 0.02 },
  { deviceId: 'ultra', label: 'Задняя сверхширокоугольная камера', facing: 'back', zoomMin: 1, focusMin: 0.02 },
  { deviceId: 'dual', label: 'Задняя двойная камера', facing: 'back', zoomMin: 1, focusMin: 0.24 },
  { deviceId: 'main', label: 'Задняя камера', facing: 'back', zoomMin: 1, focusMin: 0.24 },
  { deviceId: 'tele', label: 'Задняя камера с телеобъективом', facing: 'back', zoomMin: 1, focusMin: 1 },
];

describe('which back camera reads the pulse', () => {
  it('iPhone Pro: the single main lens, not the triple camera Safari would open', () =>
    expect(pickRearCamera(IPHONE_PRO)?.label).toBe('Back Camera'));
  it('iPhone with two lenses: the main lens', () => expect(pickRearCamera(IPHONE)?.label).toBe('Back Camera'));
  it('Android: camera 0, whatever the order', () => {
    expect(pickRearCamera(ANDROID)?.label).toBe('camera2 0, facing back');
    const newer = named('camera 2, facing back', 'camera 0, facing back', 'camera 10, facing back');
    expect(pickRearCamera(newer)?.label).toBe('camera 0, facing back');
  });
  it('iPhone Pro in another language: the main lens by its capabilities', () =>
    expect(pickRearCamera(IPHONE_PRO_TRANSLATED)?.deviceId).toBe('main'));
  it('a fixed-focus ultra-wide lens reports no focus distance and is not taken for the main one', () =>
    expect(
      pickRearCamera([
        { deviceId: 'dualwide', label: 'x', facing: 'back', zoomMin: 0.5, focusMin: 0.15 },
        { deviceId: 'ultra', label: 'y', facing: 'back' },
        { deviceId: 'main', label: 'z', facing: 'back', focusMin: 0.15 },
      ])?.deviceId,
    ).toBe('main'));
});

describe("the browser's own choice stays", () => {
  it('empty labels', () => expect(pickRearCamera(named('', '', ''))).toBeNull());
  it('translated labels without capabilities', () =>
    expect(pickRearCamera(named('Фронтальная камера', 'Задняя тройная камера', 'Задняя камера'))).toBeNull());
  it('one back camera', () => expect(pickRearCamera(named('Front Camera', 'Back Camera'))).toBeNull());
  it('one camera, or none', () => {
    expect(pickRearCamera(named('FaceTime HD Camera'))).toBeNull();
    expect(pickRearCamera([])).toBeNull();
  });
  it('back cameras that cannot be told apart', () =>
    expect(
      pickRearCamera([
        { deviceId: 'a', label: '', facing: 'back' },
        { deviceId: 'b', label: '', facing: 'back' },
      ]),
    ).toBeNull());
});

describe('"Use another lens"', () => {
  it('goes round the single lenses, main first', () => {
    expect(labels(lensCycle(IPHONE_PRO))).toEqual(['Back Camera', 'Back Ultra Wide Camera', 'Back Telephoto Camera']);
    expect(labels(lensCycle(IPHONE))).toEqual(['Back Camera', 'Back Ultra Wide Camera']);
    expect(lensCycle(IPHONE_PRO_TRANSLATED).map((c) => c.deviceId)).toEqual(['main', 'ultra', 'tele']);
  });
  it('comes back to the first lens after the last', () => {
    let id: string | undefined = 'id5';
    const seen: string[] = [];
    for (let i = 0; i < 3; i++) {
      const next: Camera = nextLens(IPHONE_PRO, id)!;
      seen.push(next.label);
      id = next.deviceId;
    }
    expect(seen).toEqual(['Back Ultra Wide Camera', 'Back Telephoto Camera', 'Back Camera']);
  });
  it('starts at the main lens from a camera outside the round', () =>
    expect(nextLens(IPHONE_PRO, 'id1')?.label).toBe('Back Camera'));
  it('still works when nothing says where the cameras point', () => {
    const blank = named('', '', '');
    expect(rearCameras(blank)).toHaveLength(3);
    expect(nextLens(blank, 'id0')?.deviceId).toBe('id1');
  });
  it('is not offered with one back camera', () => {
    expect(nextLens(named('Front Camera', 'Back Camera'), 'id1')).toBeNull();
    expect(nextLens(named(''), undefined)).toBeNull();
    expect(nextLens([], undefined)).toBeNull();
  });
});
