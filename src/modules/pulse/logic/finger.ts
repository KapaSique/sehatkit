/**
 * Is a fingertip covering the camera? Seen through a fingertip, light is strongly reddened by blood and tissue
 * and is spread evenly across the image. Heuristic on a tiny frame (e.g. 40×30 px):
 *  - enough light (red mean ≥ 40),
 *  - red clearly dominant over green and blue,
 *  - low spatial variation (no edges or background visible),
 *  - not a fully saturated white image (pointing at a lamp).
 */

export interface FrameStats {
  /** Channel means, 0–255. */
  r: number;
  g: number;
  b: number;
  /** Spatial standard deviation of the red channel. */
  rStd: number;
}

export type FingerState = 'ok' | 'dark' | 'notRed' | 'uneven' | 'glare';

/** Channel means and red spatial spread of RGBA pixel data (as from getImageData). */
export function frameStats(data: ArrayLike<number>): FrameStats {
  const n = Math.floor(data.length / 4);
  if (!n) return { r: 0, g: 0, b: 0, rStd: 0 };
  let r = 0;
  let g = 0;
  let b = 0;
  let r2 = 0;
  for (let i = 0; i < n * 4; i += 4) {
    r += data[i];
    g += data[i + 1];
    b += data[i + 2];
    r2 += data[i] * data[i];
  }
  r /= n;
  g /= n;
  b /= n;
  return { r, g, b, rStd: Math.sqrt(Math.max(0, r2 / n - r * r)) };
}

export function fingerCheck(s: FrameStats): FingerState {
  if (s.r < 40) return 'dark';
  if (s.r > 250 && s.g > 245 && s.b > 245) return 'glare';
  if (s.r < 1.5 * s.g || s.r < 1.5 * s.b) return 'notRed';
  if (s.rStd > 20) return 'uneven';
  return 'ok';
}
