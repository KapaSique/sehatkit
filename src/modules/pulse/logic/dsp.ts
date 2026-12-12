/**
 * Small, dependency-free DSP toolkit shared by the sensor modules (camera PPG in `pulse`, accelerometer
 * breathing in `breath`). Everything is pure and works on plain arrays so it is unit-testable in Node.
 * Times are in SECONDS, frequencies in Hz.
 */

export type Signal = ArrayLike<number>;

export function mean(x: Signal): number {
  let s = 0;
  for (let i = 0; i < x.length; i++) s += x[i];
  return x.length ? s / x.length : 0;
}

export function std(x: Signal): number {
  const m = mean(x);
  let s = 0;
  for (let i = 0; i < x.length; i++) s += (x[i] - m) ** 2;
  return x.length ? Math.sqrt(s / x.length) : 0;
}

export function median(x: Signal): number {
  if (!x.length) return 0;
  const a = Array.from(x).sort((p, q) => p - q);
  const h = a.length >> 1;
  return a.length % 2 ? a[h] : (a[h - 1] + a[h]) / 2;
}

/**
 * Resample an irregularly sampled signal (e.g. camera frames with variable fps) onto a uniform grid by linear
 * interpolation. `t` must be ascending (seconds); repeated timestamps are skipped. Grid starts at t[0].
 */
export function resampleUniform(t: Signal, v: Signal, fs: number): Float64Array {
  const n = t.length;
  if (n < 2) return new Float64Array(0);
  const t0 = t[0];
  const len = Math.floor((t[n - 1] - t0) * fs) + 1;
  const out = new Float64Array(len);
  let j = 0;
  for (let i = 0; i < len; i++) {
    const ti = t0 + i / fs;
    while (j < n - 2 && t[j + 1] <= ti) j++;
    const dt = t[j + 1] - t[j];
    const a = dt > 0 ? (ti - t[j]) / dt : 0;
    out[i] = v[j] + Math.min(1, Math.max(0, a)) * (v[j + 1] - v[j]);
  }
  return out;
}

/** Centred moving average (window `win` samples, shrinks at the edges). O(n) with a running sum. */
export function movingAverage(x: Signal, win: number): Float64Array {
  const n = x.length;
  const out = new Float64Array(n);
  const h = Math.max(0, Math.floor(win / 2));
  const pre = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) pre[i + 1] = pre[i] + x[i];
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - h);
    const b = Math.min(n, i + h + 1);
    out[i] = (pre[b] - pre[a]) / (b - a);
  }
  return out;
}

/** Remove slow baseline drift by subtracting a centred moving average. */
export function detrend(x: Signal, win: number): Float64Array {
  const ma = movingAverage(x, win);
  const out = new Float64Array(x.length);
  for (let i = 0; i < x.length; i++) out[i] = x[i] - ma[i];
  return out;
}

/** Second-order section, a0 normalised to 1: H(z) = (b0 + b1 z⁻¹ + b2 z⁻²) / (1 + a1 z⁻¹ + a2 z⁻²). */
export interface Biquad {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
}

/**
 * Digital Butterworth low/high-pass of even order as a cascade of biquads.
 * Each section is the bilinear transform (frequency pre-warped at fc, RBJ "Audio EQ Cookbook" form) of an
 * analogue 2nd-order section with the Butterworth pole quality Q_k = 1 / (2·sin((2k+1)π / 2N)), k = 0..N/2−1.
 * The cascade therefore has the maximally-flat Butterworth magnitude with −3 dB at fc.
 */
export function butterworth(type: 'lowpass' | 'highpass', order: number, fc: number, fs: number): Biquad[] {
  if (order % 2 !== 0 || order < 2) throw new Error('order must be even');
  const w0 = (2 * Math.PI * fc) / fs;
  const cos = Math.cos(w0);
  const sin = Math.sin(w0);
  const sections: Biquad[] = [];
  for (let k = 0; k < order / 2; k++) {
    const q = 1 / (2 * Math.sin(((2 * k + 1) * Math.PI) / (2 * order)));
    const alpha = sin / (2 * q);
    const a0 = 1 + alpha;
    const b0 = type === 'lowpass' ? (1 - cos) / 2 : (1 + cos) / 2;
    const b1 = type === 'lowpass' ? 1 - cos : -(1 + cos);
    sections.push({ b0: b0 / a0, b1: b1 / a0, b2: b0 / a0, a1: (-2 * cos) / a0, a2: (1 - alpha) / a0 });
  }
  return sections;
}

/** Band-pass = Butterworth high-pass at `lo` cascaded with Butterworth low-pass at `hi`. */
export function bandpass(lo: number, hi: number, fs: number, order = 4): Biquad[] {
  return [...butterworth('highpass', order, lo, fs), ...butterworth('lowpass', order, hi, fs)];
}

/** Causal filtering through a cascade (Direct Form II transposed). */
export function filter(sections: Biquad[], x: Signal): Float64Array {
  let y = Float64Array.from(x as ArrayLike<number>);
  for (const s of sections) {
    const out = new Float64Array(y.length);
    let z1 = 0;
    let z2 = 0;
    for (let i = 0; i < y.length; i++) {
      const xi = y[i];
      const yi = s.b0 * xi + z1;
      z1 = s.b1 * xi - s.a1 * yi + z2;
      z2 = s.b2 * xi - s.a2 * yi;
      out[i] = yi;
    }
    y = out;
  }
  return y;
}

/**
 * Zero-phase filtering (forward then backward, like MATLAB/SciPy filtfilt): no phase lag, squared magnitude.
 * Odd reflection padding at both ends reduces start-up transients.
 */
export function filtfilt(sections: Biquad[], x: Signal, padLen?: number): Float64Array {
  const n = x.length;
  if (n === 0) return new Float64Array(0);
  const pad = Math.min(n - 1, padLen ?? Math.min(n - 1, 3 * 10 * sections.length));
  const ext = new Float64Array(n + 2 * pad);
  for (let i = 0; i < pad; i++) {
    ext[i] = 2 * x[0] - x[pad - i];
    ext[n + pad + i] = 2 * x[n - 1] - x[n - 2 - i];
  }
  for (let i = 0; i < n; i++) ext[pad + i] = x[i];
  const fwd = filter(sections, ext).reverse();
  const back = filter(sections, fwd).reverse();
  return back.slice(pad, pad + n);
}

/** |H(e^{jω})| of a cascade at frequency f (used to verify designs). */
export function magnitudeResponse(sections: Biquad[], f: number, fs: number): number {
  const w = (2 * Math.PI * f) / fs;
  const c1 = Math.cos(w);
  const s1 = Math.sin(w);
  const c2 = Math.cos(2 * w);
  const s2 = Math.sin(2 * w);
  let mag = 1;
  for (const s of sections) {
    const nr = s.b0 + s.b1 * c1 + s.b2 * c2;
    const ni = -(s.b1 * s1 + s.b2 * s2);
    const dr = 1 + s.a1 * c1 + s.a2 * c2;
    const di = -(s.a1 * s1 + s.a2 * s2);
    mag *= Math.hypot(nr, ni) / Math.hypot(dr, di);
  }
  return mag;
}

/** Hann window coefficients. */
export function hann(n: number): Float64Array {
  const w = new Float64Array(n);
  for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / Math.max(1, n - 1));
  return w;
}

/** Goertzel algorithm: signal power at an arbitrary (non-bin) frequency f, normalised by N². */
export function goertzelPower(x: Signal, f: number, fs: number): number {
  const coeff = 2 * Math.cos((2 * Math.PI * f) / fs);
  let s1 = 0;
  let s2 = 0;
  for (let i = 0; i < x.length; i++) {
    const s = x[i] + coeff * s1 - s2;
    s2 = s1;
    s1 = s;
  }
  const p = s1 * s1 + s2 * s2 - coeff * s1 * s2;
  return p / Math.max(1, x.length * x.length);
}

export interface Spectrum {
  freqs: Float64Array;
  power: Float64Array;
}

/** Hann-windowed power spectrum on a fine frequency grid [fMin, fMax] with step df (Goertzel per frequency). */
export function spectrumScan(x: Signal, fs: number, fMin: number, fMax: number, df: number): Spectrum {
  const w = hann(x.length);
  const m = mean(x);
  const xw = new Float64Array(x.length);
  for (let i = 0; i < x.length; i++) xw[i] = (x[i] - m) * w[i];
  const count = Math.max(1, Math.floor((fMax - fMin) / df) + 1);
  const freqs = new Float64Array(count);
  const power = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    freqs[i] = fMin + i * df;
    power[i] = goertzelPower(xw, freqs[i], fs);
  }
  return { freqs, power };
}

export interface Peak {
  /** Peak frequency (Hz), refined by parabolic interpolation. */
  freq: number;
  power: number;
  /** Peak power / median power in the band (≫ 1 for a clean periodic signal). */
  prominence: number;
  /** Share of band power within ±halfWidth of the peak (and of its 2nd harmonic when inside the band). */
  concentration: number;
  /** True when the maximum sits on the edge of the searched band (estimate unreliable). */
  atEdge: boolean;
}

/**
 * Dominant periodicity in [fMin, fMax]. With `harmonicWeight` > 0, each candidate f is scored as
 * P(f) + w·P(2f) (a light harmonic-sum), which favours the true fundamental of non-sinusoidal pulses.
 */
export function dominantFrequency(
  x: Signal,
  fs: number,
  fMin: number,
  fMax: number,
  opts: { df?: number; halfWidth?: number; harmonicWeight?: number } = {},
): Peak {
  const df = opts.df ?? 0.005;
  const halfWidth = opts.halfWidth ?? 0.1;
  const hw = opts.harmonicWeight ?? 0;
  const top = Math.min(fs / 2 - df, hw > 0 ? 2 * fMax : fMax);
  const spec = spectrumScan(x, fs, fMin, top, df);
  const inBand = Math.floor((fMax - fMin) / df) + 1;
  const at = (f: number) => {
    const i = Math.round((f - fMin) / df);
    return i >= 0 && i < spec.power.length ? spec.power[i] : 0;
  };
  const score = new Float64Array(inBand);
  let best = 0;
  for (let i = 0; i < inBand; i++) {
    score[i] = spec.power[i] + hw * at(2 * spec.freqs[i]);
    if (score[i] > score[best]) best = i;
  }
  // Parabolic interpolation around the maximum for sub-grid accuracy.
  let freq = spec.freqs[best];
  if (best > 0 && best < inBand - 1) {
    const a = score[best - 1];
    const b = score[best];
    const c = score[best + 1];
    const den = a - 2 * b + c;
    if (den < 0) freq += (0.5 * (a - c) * df) / den;
  }
  const bandPower = spec.power.subarray(0, inBand);
  let total = 0;
  let near = 0;
  for (let i = 0; i < inBand; i++) {
    const f = spec.freqs[i];
    total += bandPower[i];
    if (Math.abs(f - freq) <= halfWidth || Math.abs(f - 2 * freq) <= halfWidth) near += bandPower[i];
  }
  const med = median(bandPower);
  return {
    freq,
    power: spec.power[best],
    prominence: med > 0 ? spec.power[best] / med : 0,
    concentration: total > 0 ? near / total : 0,
    atEdge: best <= 1 || best >= inBand - 2,
  };
}

export interface AcfPeak {
  /** Period in seconds. */
  period: number;
  /** Normalised autocorrelation at that lag (−1..1). */
  r: number;
}

/**
 * Autocorrelation period estimate: the highest local maximum of the normalised ACF for lags within
 * [minPeriod, maxPeriod] seconds, refined by parabolic interpolation. Robust to non-sinusoidal waveforms.
 */
export function autocorrPeriod(x: Signal, fs: number, minPeriod: number, maxPeriod: number): AcfPeak | null {
  const n = x.length;
  const m = mean(x);
  const d = new Float64Array(n);
  let energy = 0;
  for (let i = 0; i < n; i++) {
    d[i] = x[i] - m;
    energy += d[i] * d[i];
  }
  if (energy <= 0) return null;
  const lo = Math.max(1, Math.floor(minPeriod * fs));
  const hi = Math.min(n - 2, Math.ceil(maxPeriod * fs));
  if (hi <= lo + 1) return null;
  const r = new Float64Array(hi + 2);
  for (let lag = lo - 1; lag <= hi + 1; lag++) {
    let s = 0;
    for (let i = 0; i + lag < n; i++) s += d[i] * d[i + lag];
    r[lag] = s / energy;
  }
  let best = -1;
  for (let lag = lo; lag <= hi; lag++) {
    if (r[lag] > r[lag - 1] && r[lag] >= r[lag + 1] && (best < 0 || r[lag] > r[best])) best = lag;
  }
  if (best < 0) return null;
  const a = r[best - 1];
  const b = r[best];
  const c = r[best + 1];
  const den = a - 2 * b + c;
  const shift = den < 0 ? (0.5 * (a - c)) / den : 0;
  return { period: (best + shift) / fs, r: b };
}

/** Clamp to [0, 1]. */
export const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
