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
 *   { v: 1, x?: 1 for the made-up sample person, n?: name, a?: age (years, ≤2 decimals), s?: 'f'|'m'|'x', p?: place, d: minutes since epoch,
 *     r: [[testCode, statusCode, metrics, summaryKey?, summaryParams?], ...] }
 * testCode / statusCode are single characters / small integers to keep the QR small (scannable at low resolution).
 * If the payload would exceed `maxLength`, detail is dropped step by step (see `DETAIL_STEPS`):
 *   summary → shorter name/place (display only) → coarser numbers → long string metrics → whole metric sets of the
 *   least important tests (pass first, urgent last) → name/place.
 * Medical values are never cut: a string metric (e.g. hearing thresholds "40/45/50/60n/70n") is either kept whole or
 * dropped whole, and quarter-step values (reading-glasses power, +2.25 D) are never rounded. The status of every test
 * is always kept.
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
  /** The made-up person of the sample result: every screen that shows the data must say so. */
  example?: boolean;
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
  x?: 1;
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

/** True for values on a 0.25 grid (e.g. dioptres) — those keep their exact value at any precision level. */
const isQuarterStep = (n: number) => Math.abs(n * 4 - Math.round(n * 4)) < 1e-9;

/**
 * Round numbers and filter strings. A string longer than `maxStr` is DROPPED, never cut: a truncated code such as
 * "40/45/50/6" would decode as a different (normal) measurement.
 */
function compactMetrics(m: Metrics, digits: number, maxStr: number): Metrics {
  const out: Metrics = {};
  for (const [k, v] of Object.entries(m)) {
    if (typeof v === 'number') {
      if (Number.isFinite(v)) out[k] = isQuarterStep(v) ? v : round(v, digits);
    } else if (typeof v === 'string' && v.length <= maxStr) {
      out[k] = v;
    }
  }
  return out;
}

/** Cut display text by code points (never splits an emoji / surrogate pair) and mark the cut with "…". */
export function clipText(s: string | undefined, max: number): string | undefined {
  if (!s || max <= 0) return undefined;
  const chars = Array.from(s);
  return chars.length <= max ? s : `${chars.slice(0, max - 1).join('')}…`;
}

/** Longest string metric the decoder accepts (hearing thresholds are ≤ 24 characters). */
const MAX_METRIC_STR = 40;

/** One size-reduction step. `dropTests` = how many tests (least important first) lose their metrics. */
interface Detail {
  summary: boolean;
  /** Max characters of name / place (0 = left out). */
  nameMax: number;
  placeMax: number;
  digits: number;
  maxStr: number;
  dropTests: number;
}

const detail = (o: Partial<Detail>): Detail => ({
  summary: false,
  nameMax: 8,
  placeMax: 0,
  digits: 2,
  maxStr: MAX_METRIC_STR,
  dropTests: 0,
  ...o,
});

/**
 * Detail steps, from richest to leanest. Name and place are display-only, so they are shortened (and the place
 * dropped) before any medical value is touched; the name goes completely only when nothing else is left.
 */
const DETAIL_STEPS: readonly Detail[] = [
  detail({ summary: true, nameMax: 60, placeMax: 60 }),
  detail({ nameMax: 60, placeMax: 60 }),
  detail({ nameMax: 24, placeMax: 24 }),
  detail({ nameMax: 16 }),
  detail({}),
  detail({ digits: 1 }),
  // long per-frequency strings go (whole) before any test loses all of its numbers
  detail({ digits: 1, maxStr: 8 }),
  ...[1, 2, 3, 4, 5, 6].map((dropTests) => detail({ digits: 1, maxStr: 8, dropTests })),
  detail({ nameMax: 0, digits: 1, maxStr: 8, dropTests: 6 }),
];

/** Least important first: a passed test's numbers matter least, an urgent one's most. */
const DROP_ORDER: readonly Status[] = ['pass', 'inconclusive', 'monitor', 'refer', 'urgent'];

/** Test ids whose metrics are dropped at a given step. */
function droppedTests(results: ReferralResult[], n: number): Set<TestId> {
  if (n <= 0) return new Set();
  const order = results
    .map((r, i) => ({ id: r.testId, rank: DROP_ORDER.indexOf(r.status), i }))
    // later tests first among equals: home-screen order roughly follows importance
    .sort((a, b) => a.rank - b.rank || b.i - a.i);
  return new Set(order.slice(0, n).map((o) => o.id));
}

function toWire(d: ReferralData, step: Detail): Wire {
  const w: Wire = { v: REFERRAL_VERSION, d: Math.round(d.date / 60000), r: [] };
  const n = clipText(d.name, step.nameMax);
  const p = clipText(d.place, step.placeMax);
  if (d.example) w.x = 1;
  if (n) w.n = n;
  if (d.age !== undefined && Number.isFinite(d.age)) w.a = round(d.age, 2);
  if (d.sex) w.s = d.sex;
  if (p) w.p = p;
  const dropped = droppedTests(d.results, step.dropTests);
  for (const r of d.results) {
    const code = TEST_CODES[r.testId];
    const st = STATUS_CODES.indexOf(r.status);
    if (!code || st < 0) continue;
    const metrics = dropped.has(r.testId) ? {} : compactMetrics(r.metrics, step.digits, step.maxStr);
    if (step.summary && r.summary) {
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
  for (const step of DETAIL_STEPS) {
    out = toBase64Url(JSON.stringify(toWire(d, step)));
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

/**
 * Flat key → number|string map. Over-long strings are cut for display params but DROPPED for metrics
 * (`dropLong`), so a measurement code is never misread from a fragment.
 */
function readFlat(x: unknown, maxStr: number, dropLong = false): Record<string, number | string> | undefined {
  if (!isObj(x)) return undefined;
  const out: Record<string, number | string> = {};
  for (const [k, v] of Object.entries(x)) {
    if (!KEY_RE.test(k)) continue;
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
    else if (typeof v === 'string' && !(dropLong && v.length > maxStr)) out[k] = v.slice(0, maxStr);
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
    const res: ReferralResult = { testId, status, metrics: readFlat(item[2], MAX_METRIC_STR, true) ?? {} };
    if (typeof item[3] === 'string' && KEY_RE.test(item[3])) {
      res.summary = item[3];
      const params = readFlat(item[4], 60);
      if (params && Object.keys(params).length) res.summaryParams = params;
    }
    results.push(res);
  }

  const out: ReferralData = { date: w.d * 60000, results };
  if (w.x === 1) out.example = true;
  if (typeof w.n === 'string' && w.n.trim()) out.name = w.n.trim().slice(0, 80);
  if (typeof w.a === 'number' && Number.isFinite(w.a) && w.a >= 0 && w.a <= 130) out.age = w.a;
  if (w.s === 'f' || w.s === 'm' || w.s === 'x') out.sex = w.s;
  if (typeof w.p === 'string' && w.p.trim()) out.place = w.p.trim().slice(0, 80);
  return out;
}
