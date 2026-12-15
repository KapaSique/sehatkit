/**
 * Which back camera to read the pulse with. Pure: it works on what the browser says about each camera.
 *
 * Phones with several lenses also offer "virtual" cameras made of two or three lenses, and those switch lens by
 * themselves when the light or the focus distance changes. A fingertip on the glass changes both, so the picture can
 * jump to a lens the finger is not covering. Safari puts such a camera first for `facingMode: environment`
 * (WebKit, AVVideoCaptureSource::cameraCaptureDeviceTypes), so the plain main lens has to be asked for by id.
 *
 * Labels are the surest sign, but iOS translates them (AVCaptureDevice.localizedName) and they can be empty. Then the
 * capabilities decide, as they do not depend on the language.
 */

export interface Camera {
  deviceId: string;
  label: string;
  /** Capabilities, where the browser gives them before the camera is opened (InputDeviceInfo.getCapabilities). */
  facing?: 'front' | 'back';
  /** Smallest zoom. Safari reports less than 1 only for virtual cameras that include the ultra-wide lens. */
  zoomMin?: number;
  /** Closest distance in focus, in metres. */
  focusMin?: number;
}

type Lens = 'main' | 'virtual' | 'other';

/**
 * An ultra-wide lens focuses from about 2 cm or has a fixed focus, the main lens from 12 cm or more (Apple, WWDC21
 * "What's new in camera capture"), a telephoto lens from further still.
 */
const MAIN_FOCUS_MIN_M = 0.05;

function facingOf(c: Camera): Camera['facing'] {
  if (c.facing) return c.facing;
  if (/\b(back|rear)\b/i.test(c.label)) return 'back';
  if (/\bfront\b/i.test(c.label)) return 'front';
  return undefined;
}

function lensOf(c: Camera): Lens {
  // Safari: "Back Triple Camera", "Back Dual Wide Camera", "Back Dual Camera"
  if (/\b(triple|dual)\b/i.test(c.label) || (c.zoomMin !== undefined && c.zoomMin < 1)) return 'virtual';
  // Safari: "Back Camera". Chrome on Android: "camera2 0, facing back" ("camera 0" in newer versions), the first one.
  if (/^(back|rear) camera$/i.test(c.label.trim()) || /^camera2? 0,.*\bback\b/i.test(c.label)) return 'main';
  return 'other';
}

/** The back cameras. If the browser does not say where any camera points, every camera not known to be a front one. */
export function rearCameras(cameras: Camera[]): Camera[] {
  const back = cameras.filter((c) => facingOf(c) === 'back');
  return back.length ? back : cameras.filter((c) => facingOf(c) !== 'front');
}

/** The main lens of the back camera, or null when there is no choice or no telling: then the browser's pick stays. */
export function pickRearCamera(cameras: Camera[]): Camera | null {
  const rear = cameras.filter((c) => facingOf(c) === 'back');
  if (rear.length < 2) return null;
  const single = rear.filter((c) => lensOf(c) !== 'virtual');
  const named = single.find((c) => lensOf(c) === 'main');
  if (named) return named;
  // Of the lenses that cannot focus this close, the main one focuses nearest. The virtual "dual" camera (main lens and
  // telephoto) reports the same distance as the main lens itself; Safari lists it first, so the later one is taken.
  const byFocus = single
    .filter((c) => c.focusMin !== undefined && c.focusMin >= MAIN_FOCUS_MIN_M)
    .reverse()
    .sort((a, b) => a.focusMin! - b.focusMin!);
  return byFocus[0] ?? null;
}

/**
 * The lenses that "Use another lens" goes round, main lens first. Virtual cameras are left out when there are single
 * ones: they only repeat the same lenses.
 */
export function lensCycle(cameras: Camera[]): Camera[] {
  const rear = rearCameras(cameras);
  const single = rear.filter((c) => lensOf(c) !== 'virtual');
  const main = pickRearCamera(cameras);
  if (!main) return single.length ? single : rear;
  const twin = (c: Camera) => c.focusMin !== undefined && c.focusMin === main.focusMin;
  return [main, ...single.filter((c) => c !== main && !twin(c))];
}

/** The lens after `current` in the cycle; the first one when `current` is not in it. Null with one back camera. */
export function nextLens(cameras: Camera[], current: string | undefined): Camera | null {
  if (rearCameras(cameras).length < 2) return null;
  const cycle = lensCycle(cameras);
  const next = cycle[(cycle.findIndex((c) => c.deviceId === current) + 1) % cycle.length];
  return next.deviceId !== current ? next : null;
}
