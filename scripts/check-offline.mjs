/**
 * Proves that the production build works with no network.
 *
 *   npm run build && npm run check:offline
 *
 * Serves dist/, opens it in an installed Chrome/Chromium/Edge (set CHROME_PATH to choose one), waits until the service
 * worker is active, then stops the server and, with nothing left to answer requests:
 *   1. reloads the app;  2. fetches every built file;  3. opens every route;  4. switches through every language.
 * No dependencies: Node's own WebSocket speaks the DevTools protocol.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { preview } from 'vite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const problems = [];
const check = (ok, text) => {
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${text}`);
  if (!ok) problems.push(text);
};

function findChrome() {
  const mac = (name) => `/Applications/${name}.app/Contents/MacOS/${name}`;
  const win = (dir, exe) => path.join(process.env[dir] ?? 'C:\\', exe);
  const candidates = [
    process.env.CHROME_PATH,
    mac('Google Chrome'),
    mac('Chromium'),
    mac('Microsoft Edge'),
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    win('PROGRAMFILES', 'Google\\Chrome\\Application\\chrome.exe'),
    win('PROGRAMFILES(X86)', 'Microsoft\\Edge\\Application\\msedge.exe'),
  ];
  return candidates.find((p) => p && existsSync(p));
}

/** Start the browser with an empty profile and attach to one phone-sized tab. */
async function openTab(chrome, profile) {
  const args = ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--lang=en-US', 'about:blank'];
  const proc = spawn(chrome, args, { stdio: ['ignore', 'ignore', 'pipe'] });
  const url = await new Promise((resolve, reject) => {
    let log = '';
    proc.stderr.on('data', (d) => {
      log += d;
      const m = /DevTools listening on (ws:\S+)/.exec(log);
      if (m) resolve(m[1]);
    });
    proc.on('exit', () => reject(new Error(`the browser did not start:\n${log}`)));
  });
  const ws = new WebSocket(url);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = () => reject(new Error('cannot reach the browser'));
  });

  const pending = new Map();
  const errors = [];
  let id = 0;
  let sessionId;
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) {
      const { resolve, reject } = pending.get(m.id);
      pending.delete(m.id);
      if (m.error) reject(new Error(m.error.message));
      else resolve(m.result);
    } else if (m.method === 'Runtime.exceptionThrown') {
      errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    } else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      errors.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
    } else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') {
      errors.push(`${m.params.entry.text} ${m.params.entry.url ?? ''}`);
    }
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      pending.set(++id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params, sessionId }));
    });

  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  ({ sessionId } = await send('Target.attachToTarget', { targetId, flatten: true }));
  for (const domain of ['Page', 'Runtime', 'Log']) await send(`${domain}.enable`);
  await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 812, deviceScaleFactor: 2, mobile: true });

  /** Run an async function inside the page and return its result. */
  const run = async (fn, ...fnArgs) => {
    const expression = `(${fn})(...${JSON.stringify(fnArgs)})`;
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  /** Poll an in-page condition; false after `ms`. A reload in between only means "not yet". */
  const until = async (fn, ms = 5000, ...fnArgs) => {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(50)) {
      if (await run(fn, ...fnArgs).catch(() => false)) return true;
    }
    return false;
  };
  return { proc, send, run, until, errors };
}

const heading = () => document.querySelector('#main h1')?.textContent.trim() ?? '';
const mainText = () => document.querySelector('#main')?.textContent ?? '';

async function main() {
  if (!existsSync(path.join(dist, 'sw.js'))) throw new Error('no build found: run "npm run build" first');
  const chrome = findChrome();
  if (!chrome) throw new Error('no Chrome, Chromium or Edge found: set CHROME_PATH');

  const server = await preview({ root, logLevel: 'error', preview: { port: 0, host: '127.0.0.1' } });
  const { port } = server.httpServer.address();
  const base = `http://127.0.0.1:${port}/`;
  const profile = mkdtempSync(path.join(tmpdir(), 'sehatkit-offline-'));
  let tab;
  try {
    tab = await openTab(chrome, profile);
    const { send, run, until, errors } = tab;

    console.log('First visit, online');
    await send('Page.navigate', { url: base });
    check(await until(() => !!document.querySelector('#root h1')), 'the app opens');
    const active = await until(async () => (await navigator.serviceWorker.getRegistration())?.active?.state === 'activated', 60_000);
    check(active, 'the service worker is active');

    // The whole server goes away, which no request can get around (DevTools' offline switch does not cover workers).
    server.httpServer.closeAllConnections?.();
    await server.close();
    const stopped = await fetch(base).then(() => false, () => true);
    check(stopped, 'the server is stopped');

    console.log('Offline');
    errors.length = 0;
    await run(() => {
      const result = (testId, status, summary, metrics) => ({ testId, status, summary, metrics, completedAt: Date.now() });
      const screening = {
        id: 'check',
        person: { id: 'check', name: 'Offline check', age: 34, createdAt: Date.now() },
        results: {
          pulse: result('pulse', 'pass', 'result.pass', { bpm: 72, irr: 0, rest: 1 }),
          color: result('color', 'pass', 'result.normal', { e: 0, t: 0, ty: 'n' }),
        },
        startedAt: Date.now(),
        updatedAt: Date.now(),
      };
      const settings = { lang: 'en', voice: false, textSize: 'normal', contrast: 'normal', chw: true, onboarded: true };
      localStorage.setItem('sehatkit.settings.v1', JSON.stringify(settings));
      localStorage.setItem('sehatkit.current.v1', JSON.stringify(screening));
      localStorage.setItem('sehatkit.register.v1', JSON.stringify([screening]));
    });
    await send('Page.reload');
    check(await until(() => !!document.querySelector('#main h1')), 'the app opens again after a reload');

    // sw.js and its workbox runtime belong to the browser's own service worker storage, not to the cache
    const files = readdirSync(dist, { recursive: true, withFileTypes: true })
      .filter((f) => f.isFile() && !/^(sw|workbox-.*)\.js$/.test(f.name))
      .map((f) => path.relative(dist, path.join(f.parentPath, f.name)).split(path.sep).join('/'));
    const missing = await run(async (list) => {
      const bad = [];
      for (const f of list) if (!(await fetch(f).then((r) => r.ok, () => false))) bad.push(f);
      return bad;
    }, files);
    check(missing.length === 0, `all ${files.length} built files answer${missing.length ? `, missing: ${missing.join(', ')}` : ''}`);

    const open = async (route) => {
      await run((r) => void (location.hash = `#${r}`), route);
      // the previous screen leaves at once; its successor is ready when it has a heading and the title follows it
      await sleep(150);
      return until(() => {
        const main = document.querySelector('#main');
        return !!main?.querySelector('h1')?.textContent.trim() && !document.querySelector('.sk-crash2');
      });
    };

    const tests = ['vision', 'near', 'hearing', 'color', 'breath', 'pulse'].map((id) => `/test/${id}`);
    const routes = ['/', '/onboarding', '/profile', ...tests, '/results', '/card', '/chw', '/settings', '/calibrate', '/about'];
    const english = {};
    for (const route of routes) {
      const ok = await open(route);
      english[route] = await run(heading);
      check(ok, `#${route} — ${english[route]}`);
    }

    // the referral link travels inside the QR code: take it from the Share button and open it like a scanned one
    await open('/card');
    await run(() => {
      navigator.share = async ({ url }) => void (window.sharedUrl = url);
      [...document.querySelectorAll('#main button')].find((b) => b.textContent.trim() === 'Share')?.click();
    });
    await until(() => !!window.sharedUrl);
    const link = await run(() => window.sharedUrl?.split('#')[1]);
    check(!!link && (await open(link)), `#/r/… — ${await run(heading)}`);
    check((await run(mainText)).includes('Offline check'), 'the scanned card shows its data');

    for (const [code, dir] of Object.entries({ ur: 'rtl', hi: 'ltr', ar: 'rtl', es: 'ltr', fr: 'ltr', sw: 'ltr' })) {
      await open('/');
      await run(() => document.querySelector('.sk-header [aria-haspopup="dialog"]').click());
      await until((c) => !!document.querySelector(`dialog[open] .sk-langlist [lang="${c}"]`), 5000, code);
      await run((c) => document.querySelector(`dialog[open] .sk-langlist [lang="${c}"]`)?.closest('button').click(), code);
      const switched = await until((c, d) => document.documentElement.lang === c && document.documentElement.dir === d, 5000, code, dir);
      const home = await run(heading);
      const untranslated = [];
      for (const route of tests) {
        await open(route);
        if ((await run(heading)) === english[route]) untranslated.push(route);
      }
      check(switched && home !== english['/'] && !untranslated.length, `${code} (${dir}) — ${home} ${untranslated.join(' ')}`);
    }

    // the browser looks for a newer service worker now and then; with no server that request has to fail
    const unexpected = [...new Set(errors)].filter((e) => !/\/sw\.js|ServiceWorker/.test(e));
    check(unexpected.length === 0, `no errors in the console${unexpected.map((e) => `\n        ${e}`).join('')}`);
  } finally {
    if (tab) {
      const gone = new Promise((r) => tab.proc.once('exit', r));
      tab.proc.kill();
      await gone;
    }
    rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
    await server.close().catch(() => undefined);
  }
}

main().then(
  () => {
    console.log(problems.length ? `\n${problems.length} problem(s)` : '\nEverything works offline.');
    process.exit(problems.length ? 1 : 0);
  },
  (e) => {
    console.error(e.message);
    process.exit(1);
  },
);
