import type { Person, Screening, Status, TestId } from '../../core/types';

/**
 * Referral payload codec.
 *
 * The referral card carries the screening inside its QR code as a URL like
 *   https://host/path#/r/<payload>
 * The payload lives in the URL *fragment*, which browsers never send to any server, so a health worker can open it
 * on any phone without the data leaving the two devices.
 *
 * Wire format (version 1) — compact JSON with short keys, then UTF-8 → base64url:
 *   { v: 1, n?: name, a?: age (years, ≤2 decimals), s?: 'f'|'m'|'x', p?: place, d: minutes since epoch,
 *     r: [[testCode, statusCode, metrics, summaryKey?, summaryParams?], ...] }
 * testCode / statusCode are single characters / small integers to keep the QR small (scannable at low resolution).
 * If the payload would exceed `maxLength`, detail is dropped step by step (summary → precision → metrics → long
 * names); the status of every test is always kept.
 */

export const REFERRAL_VERSION = 1;
/** Default cap for the encoded payload — keeps the QR at a version a cheap phone camera reads reliably. */
export const MAX_PAYLOAD = 600;

/** Stable order (= home screen order) and single-letter wire codes. Never reuse a code for another test. */
export const TEST_CODES: Readonly<Record<TestId, string>> = {
  vision: 'v',
  near: 'n',
  hearing: 'h',
  color: 'c',
  breath: 'b',
  pulse: 'p',
};
/** Index = wire status code. Append only. */
export const STATUS_CODES: readonly Status[] = ['pass', 'monitor', 'refer', 'urgent', 'inconclusive'];

const CODE_TO_TEST = new Map<string, TestId>(
  (Object.entries(TEST_CODES) as [TestId, string][]).map(([id, code]) => [code, id]),
);
const TEST_ORDER = Object.keys(TEST_CODES) as TestId[];

export type Metrics = Record<string, number | string>;
type Params = Record<string, string | number>;

export interface ReferralResult {
  testId: TestId;
  status: Status;
  metrics: Metrics;
  /** i18n key in the module's namespace, when it fitted in the payload. */
  summary?: string;
  summaryParams?: Params;
}

export interface ReferralData {
  name?: string;
  age?: number;
  sex?: Person['sex'];
  place?: string;
  /** Epoch milliseconds (minute precision after a round trip). */
  date: number;
  results: ReferralResult[];
}

type WireResult = [string, number, Metrics] | [string, number, Metrics, string] | [string, number, Metrics, string, Params];
interface Wire {
  v: number;
  n?: string;
  a?: number;
  s?: string;
  p?: string;
  d: number;
  r: WireResult[];
}

// ---------------------------------------------------------------- base64url (UTF-8 safe)

export function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromBase64Url(s: string): string | null {
  if (!/^[A-Za-z0-9_-]+$/.test(s) || s.length % 4 === 1) return null;
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4);
  try {
    const bin = atob(b64);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- build

/** Snapshot of a screening for the referral card, in stable test order. */
export function screeningToReferral(s: Screening): ReferralData {
  const p = s.person;
  return {
    name: p.name?.trim() || undefined,
    age: p.age,
    sex: p.sex,
    place: p.place?.trim() || undefined,
    date: s.updatedAt,
    results: TEST_ORDER.flatMap((id) => {
      const r = s.results[id];
      return r ? [{ testId: id, status: r.status, metrics: r.metrics, summary: r.summary, summaryParams: r.summaryParams }] : [];
    }),
  };
}

const round = (n: number, digits: number) => {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
};

function compactMetrics(m: Metrics, digits: number, maxStr: number): Metrics {
  const out: Metrics = {};
  for (const [k, v] of Object.entries(m)) {
    if (typeof v === 'number') {
      if (Number.isFinite(v)) out[k] = round(v, digits);
    } else if (typeof v === 'string' && maxStr > 0) {
      out[k] = v.slice(0, maxStr);
    }
  }
  return out;
}

const clip = (s: string | undefined, max: number) => (s ? s.slice(0, max) : undefined);

/** Detail levels, from richest to leanest. */
function toWire(d: ReferralData, level: number): Wire {
  const nameMax = level >= 5 ? 0 : level >= 4 ? 20 : 60;
  const w: Wire = { v: REFERRAL_VERSION, d: Math.round(d.date / 60000), r: [] };
  const n = clip(d.name, nameMax);
  const p = clip(d.place, nameMax);
  if (n) w.n = n;
  if (d.age !== undefined && Number.isFinite(d.age)) w.a = round(d.age, 2);
  if (d.sex) w.s = d.sex;
  if (p) w.p = p;
  for (const r of d.results) {
    const code = TEST_CODES[r.testId];
    const st = STATUS_CODES.indexOf(r.status);
    if (!code || st < 0) continue;
    const metrics = level >= 3 ? {} : level >= 2 ? compactMetrics(r.metrics, 1, 10) : compactMetrics(r.metrics, 2, 24);
    if (level === 0 && r.summary) {
      const params = r.summaryParams && Object.keys(r.summaryParams).length ? r.summaryParams : undefined;
      w.r.push(params ? [code, st, metrics, r.summary, params] : [code, st, metrics, r.summary]);
    } else {
      w.r.push([code, st, metrics]);
    }
  }
  return w;
}

/** Encode to a base64url payload no longer than `maxLength` (dropping detail if needed). */
export function encodeReferral(d: ReferralData, maxLength = MAX_PAYLOAD): string {
  let out = '';
  for (let level = 0; level <= 5; level++) {
    out = toBase64Url(JSON.stringify(toWire(d, level)));
    if (out.length <= maxLength) return out;
  }
  return out;
}

export function referralUrl(payload: string, loc: Pick<Location, 'origin' | 'pathname'> = location): string {
  return `${loc.origin}${loc.pathname}#/r/${payload}`;
}

// ---------------------------------------------------------------- parse (never trust input)

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const KEY_RE = /^[\w.-]{1,64}$/;

function readFlat(x: unknown, maxStr: number): Record<string, number | string> | undefined {
  if (!isObj(x)) return undefined;
  const out: Record<string, number | string> = {};
  for (const [k, v] of Object.entries(x)) {
    if (!KEY_RE.test(k)) continue;
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
    else if (typeof v === 'string') out[k] = v.slice(0, maxStr);
  }
  return out;
}

/** Decode a payload. Returns null for anything that is not a valid version-1 referral. */
export function decodeReferral(payload: string | undefined | null): ReferralData | null {
  if (!payload || payload.length > 4000) return null;
  const json = fromBase64Url(payload);
  if (json === null) return null;
  let w: unknown;
  try {
    w = JSON.parse(json);
  } catch {
    return null;
  }
  if (!isObj(w) || w.v !== REFERRAL_VERSION) return null;
  if (typeof w.d !== 'number' || !Number.isFinite(w.d) || w.d < 0) return null;
  if (!Array.isArray(w.r)) return null;

  const results: ReferralResult[] = [];
  for (const item of w.r) {
    if (!Array.isArray(item) || item.length < 2) return null;
    const testId = CODE_TO_TEST.get(String(item[0]));
    const status = Number.isInteger(item[1]) ? STATUS_CODES[item[1] as number] : undefined;
    if (!testId || !status) return null;
    if (results.some((r) => r.testId === testId)) continue;
    const res: ReferralResult = { testId, status, metrics: readFlat(item[2], 40) ?? {} };
    if (typeof item[3] === 'string' && KEY_RE.test(item[3])) {
      res.summary = item[3];
      const params = readFlat(item[4], 60);
      if (params && Object.keys(params).length) res.summaryParams = params;
    }
    results.push(res);
  }

  const out: ReferralData = { date: w.d * 60000, results };
  if (typeof w.n === 'string' && w.n.trim()) out.name = w.n.trim().slice(0, 80);
  if (typeof w.a === 'number' && Number.isFinite(w.a) && w.a >= 0 && w.a <= 130) out.age = w.a;
  if (w.s === 'f' || w.s === 'm' || w.s === 'x') out.sex = w.s;
  if (typeof w.p === 'string' && w.p.trim()) out.place = w.p.trim().slice(0, 80);
  return out;
}
