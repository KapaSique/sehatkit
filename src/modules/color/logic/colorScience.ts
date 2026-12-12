/**
 * Colour science for pseudo-isochromatic plates.
 *
 * Pipeline: sRGB (gamma-encoded) ↔ linear RGB ↔ CIE XYZ (D65) ↔ LMS cone space.
 * - sRGB transfer function and RGB→XYZ matrix: IEC 61966-2-1 (sRGB standard), D65 white.
 * - XYZ→LMS: Hunt–Pointer–Estévez matrix normalised to D65 (as used in CIECAM97s / von Kries adaptation).
 *   With this normalisation sRGB white (1,1,1) maps to LMS ≈ (1,1,1).
 *
 * Dichromat "confusion axes": a protanope lacks L cones, so two colours that differ ONLY in L (same M and S)
 * look identical to them. Likewise M-only differences are invisible to deuteranopes and S-only to tritanopes.
 * This is the principle behind cone-isolating stimuli (e.g. Cambridge Colour Test, Mollon & Regan) and lets us
 * build original plates instead of copying Ishihara.
 */

export type Vec3 = [number, number, number];
export type Mat3 = [Vec3, Vec3, Vec3];
export type Axis = 'L' | 'M' | 'S';

/** Linear sRGB → XYZ (D65), IEC 61966-2-1. */
export const RGB_TO_XYZ: Mat3 = [
  [0.4124564, 0.3575761, 0.1804375],
  [0.2126729, 0.7151522, 0.072175],
  [0.0193339, 0.119192, 0.9503041],
];

/** XYZ → LMS, Hunt–Pointer–Estévez, D65-normalised. */
export const XYZ_TO_LMS: Mat3 = [
  [0.4002, 0.7076, -0.0808],
  [-0.2263, 1.1653, 0.0457],
  [0, 0, 0.9182],
];

export function mulMat(a: Mat3, b: Mat3): Mat3 {
  const r: Mat3 = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) r[i][j] = a[i][0] * b[0][j] + a[i][1] * b[1][j] + a[i][2] * b[2][j];
  return r;
}

export function mulVec(m: Mat3, v: Vec3): Vec3 {
  return [
    m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
    m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
    m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
  ];
}

/** Inverse of a 3×3 matrix (adjugate / determinant). */
export function invert(m: Mat3): Mat3 {
  const [[a, b, c], [d, e, f], [g, h, i]] = m;
  const A = e * i - f * h;
  const B = -(d * i - f * g);
  const C = d * h - e * g;
  const det = a * A + b * B + c * C;
  if (Math.abs(det) < 1e-12) throw new Error('singular matrix');
  const k = 1 / det;
  return [
    [A * k, -(b * i - c * h) * k, (b * f - c * e) * k],
    [B * k, (a * i - c * g) * k, -(a * f - c * d) * k],
    [C * k, -(a * h - b * g) * k, (a * e - b * d) * k],
  ];
}

export const XYZ_TO_RGB = invert(RGB_TO_XYZ);
export const LMS_TO_XYZ = invert(XYZ_TO_LMS);
/** Linear sRGB → LMS in one step. */
export const RGB_TO_LMS = mulMat(XYZ_TO_LMS, RGB_TO_XYZ);
export const LMS_TO_RGB = invert(RGB_TO_LMS);

/** sRGB electro-optical transfer: encoded [0,1] → linear [0,1]. */
export function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/** Inverse transfer: linear [0,1] → encoded [0,1]. */
export function linearToSrgb(c: number): number {
  return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
}

/** 8-bit sRGB triple → linear RGB. */
export function srgb8ToLinear(rgb: Vec3): Vec3 {
  return [srgbToLinear(rgb[0] / 255), srgbToLinear(rgb[1] / 255), srgbToLinear(rgb[2] / 255)];
}

/** Linear RGB → 8-bit sRGB triple (clamped to the gamut, rounded). */
export function linearToSrgb8(v: Vec3): Vec3 {
  const c = clampToGamut(v);
  return [
    Math.round(linearToSrgb(c[0]) * 255),
    Math.round(linearToSrgb(c[1]) * 255),
    Math.round(linearToSrgb(c[2]) * 255),
  ];
}

export const rgbToXyz = (v: Vec3): Vec3 => mulVec(RGB_TO_XYZ, v);
export const xyzToRgb = (v: Vec3): Vec3 => mulVec(XYZ_TO_RGB, v);
export const xyzToLms = (v: Vec3): Vec3 => mulVec(XYZ_TO_LMS, v);
export const lmsToXyz = (v: Vec3): Vec3 => mulVec(LMS_TO_XYZ, v);
export const rgbToLms = (v: Vec3): Vec3 => mulVec(RGB_TO_LMS, v);
export const lmsToRgb = (v: Vec3): Vec3 => mulVec(LMS_TO_RGB, v);

/** Relative luminance Y of a linear RGB colour. */
export const luminance = (v: Vec3): number => RGB_TO_XYZ[1][0] * v[0] + RGB_TO_XYZ[1][1] * v[1] + RGB_TO_XYZ[1][2] * v[2];

export function inGamut(v: Vec3, eps = 1e-9): boolean {
  return v.every((c) => c >= -eps && c <= 1 + eps);
}

/** Per-channel clamp to the displayable [0,1] cube. */
export function clampToGamut(v: Vec3): Vec3 {
  return [Math.min(1, Math.max(0, v[0])), Math.min(1, Math.max(0, v[1])), Math.min(1, Math.max(0, v[2]))];
}

const AXIS_INDEX: Record<Axis, number> = { L: 0, M: 1, S: 2 };

/** Change in linear RGB produced by +1 unit of one cone class with the other two held constant. */
export function axisDirection(axis: Axis): Vec3 {
  const k = AXIS_INDEX[axis];
  return [LMS_TO_RGB[0][k], LMS_TO_RGB[1][k], LMS_TO_RGB[2][k]];
}

/**
 * Largest cone-unit step `d` such that every colour k·(base ± d·dir), k ∈ [1−jitter, 1+jitter], stays inside
 * the sRGB gamut with `margin` to spare. Each channel is linear in d, so we solve per channel.
 */
export function maxAxisAmplitude(base: Vec3, axis: Axis, jitter: number, margin = 0.01): number {
  const dir = axisDirection(axis);
  const hi = (1 - margin) / (1 + jitter);
  const lo = margin / (1 - jitter);
  let best = Infinity;
  for (let i = 0; i < 3; i++) {
    const b = base[i];
    if (b > hi || b < lo) return 0;
    const dAbs = Math.abs(dir[i]);
    if (dAbs < 1e-12) continue;
    // need lo <= b ± d·dir <= hi for both signs
    best = Math.min(best, (hi - b) / dAbs, (b - lo) / dAbs);
  }
  return Math.max(0, best);
}

export interface ConfusionPair {
  /** Linear RGB of the figure (digit) colour. */
  figure: Vec3;
  /** Linear RGB of the background colour. */
  background: Vec3;
  /** Achieved cone contrast on the chosen axis: Δ / cone response of the base colour. */
  contrast: number;
}

/**
 * Two colours that differ only along one cone axis (invisible to the matching dichromat), symmetric about
 * `base` (linear RGB). Requested cone contrast is reduced if needed so that, after ±jitter luminance scaling,
 * both colours remain displayable. No per-channel clipping is ever needed, which would break isolation.
 */
export function confusionPair(base: Vec3, axis: Axis, coneContrast: number, jitter: number): ConfusionPair {
  const k = AXIS_INDEX[axis];
  const lms = rgbToLms(base);
  const wanted = coneContrast * lms[k];
  const d = Math.min(wanted, maxAxisAmplitude(base, axis, jitter) * 0.98);
  const dir = axisDirection(axis);
  return {
    figure: [base[0] + d * dir[0], base[1] + d * dir[1], base[2] + d * dir[2]],
    background: [base[0] - d * dir[0], base[1] - d * dir[1], base[2] - d * dir[2]],
    contrast: d / lms[k],
  };
}

/** Scale a linear colour's intensity (all three cones equally): a pure luminance change. */
export function scale(v: Vec3, k: number): Vec3 {
  return [v[0] * k, v[1] * k, v[2] * k];
}

export function cssRgb(srgb8: Vec3): string {
  return `rgb(${srgb8[0]} ${srgb8[1]} ${srgb8[2]})`;
}
