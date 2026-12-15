import { safeSetItem } from '../../../core/safeStorage';
import { pickRearCamera, type Camera } from '../logic/lens';

export type CamError = 'denied' | 'none' | 'other';

export interface OpenCamera {
  stream: MediaStream;
  /** Every camera of the device. Known only once the camera is allowed, so it comes with the open stream. */
  cameras: Camera[];
  /** Id of the open camera, where the browser tells it. */
  id: string | undefined;
  /** Who chose the lens: the person, the app, or the browser. */
  chosenBy: 'user' | 'app' | 'browser';
}

const KEY = 'sehatkit.pulse.lens.v1';

/** The lens chosen with "Use another lens". Kept in memory too, for when storage is blocked. */
let chosen: string | null | undefined;
/** The lens the app found by itself: asked for directly next time, so the camera opens once, not twice. */
let found: string | null = null;

function chosenLens(): string | null {
  if (chosen === undefined) {
    try {
      chosen = localStorage.getItem(KEY);
    } catch {
      chosen = null;
    }
  }
  return chosen;
}

export function rememberLens(deviceId: string): void {
  chosen = deviceId;
  safeSetItem(KEY, deviceId);
}

/** One camera at low resolution (we only need the mean colour), 30 fps: the given one, or the browser's back camera. */
async function open(deviceId?: string): Promise<MediaStream | CamError> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return 'none';
  try {
    return await navigator.mediaDevices.getUserMedia({
      video: {
        ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: 'environment' } }),
        width: { ideal: 320 },
        height: { ideal: 240 },
        frameRate: { ideal: 30 },
      },
      audio: false,
    });
  } catch (e) {
    const name = e instanceof DOMException ? e.name : '';
    if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
    if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'none';
    return 'other';
  }
}

/** Capabilities that Safari and Chrome give and the standard DOM typings leave out. */
type Capabilities = MediaTrackCapabilities & {
  zoom?: { min?: number };
  focusDistance?: { min?: number };
  torch?: boolean;
};

/** All cameras, with what the browser says about each one (Safari 17+, Chrome) before it is opened. */
async function listCameras(): Promise<Camera[]> {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices
      .filter((d) => d.kind === 'videoinput')
      .map((d) => {
        const caps: Capabilities = 'getCapabilities' in d ? (d as InputDeviceInfo).getCapabilities() : {};
        const facing = caps.facingMode?.includes('environment')
          ? 'back'
          : caps.facingMode?.includes('user')
            ? 'front'
            : undefined;
        return {
          deviceId: d.deviceId,
          label: d.label,
          facing,
          zoomMin: caps.zoom?.min,
          focusMin: caps.focusDistance?.min,
        };
      });
  } catch {
    return [];
  }
}

const idOf = (stream: MediaStream): string | undefined => stream.getVideoTracks()[0]?.getSettings().deviceId;

/**
 * Open the back camera: the lens asked for, else the one chosen before, else the main lens (see logic/lens.ts), else
 * whatever the browser picks. Which lenses there are is known only after the first camera is open, and iOS runs one
 * camera at a time, so that one is stopped before the main lens is opened.
 */
export async function openCamera(lens?: string): Promise<OpenCamera | CamError> {
  const byUser = lens ?? chosenLens();
  const wanted = byUser ?? found;
  if (wanted) {
    const stream = await open(wanted);
    if (stream === 'denied') return stream;
    if (typeof stream !== 'string')
      return { stream, cameras: await listCameras(), id: wanted, chosenBy: byUser ? 'user' : 'app' };
    // the lens is gone or busy: choose again
  }
  const first = await open();
  if (typeof first === 'string') return first;
  const cameras = await listCameras();
  const id = idOf(first);
  const main = pickRearCamera(cameras);
  if (!main || main.deviceId === id) return { stream: first, cameras, id, chosenBy: 'browser' };
  stopCamera(first, false);
  const second = await open(main.deviceId);
  if (typeof second !== 'string') {
    found = main.deviceId;
    return { stream: second, cameras, id: main.deviceId, chosenBy: 'app' };
  }
  const again = await open();
  return typeof again === 'string' ? again : { stream: again, cameras, id: idOf(again), chosenBy: 'browser' };
}

/** Image-capture extension; not in the standard DOM typings. */
type TorchConstraint = MediaTrackConstraintSet & { torch?: boolean };
const torchSet = (on: boolean): TorchConstraint => ({ torch: on });

/** Does this camera come with a flash the page can turn on? Chrome on Android, and Safari from 17.4. */
export const hasTorch = (track: MediaStreamTrack): boolean =>
  (track.getCapabilities?.() as Capabilities | undefined)?.torch === true;

/** Turn on the flash (torch) where the browser lets a page do it. */
export async function enableTorch(track: MediaStreamTrack): Promise<boolean> {
  if (!hasTorch(track)) return false;
  try {
    await track.applyConstraints({ advanced: [torchSet(true)] });
    return true;
  } catch {
    return false;
  }
}

export function stopCamera(stream: MediaStream | null, torch: boolean): void {
  if (!stream) return;
  for (const track of stream.getVideoTracks()) {
    if (torch) track.applyConstraints({ advanced: [torchSet(false)] }).catch(() => undefined);
    track.stop();
  }
  for (const track of stream.getAudioTracks()) track.stop();
}
