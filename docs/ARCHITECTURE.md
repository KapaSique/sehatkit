# SehatKit — architecture & contributor contract

**SehatKit** ("sehat" = health in Urdu/Hindi) is a free, offline-first, multilingual PWA that turns any phone into a
basic health-screening kit for people far from clinics: distance vision, near vision / reading-glasses power,
hearing, colour vision, child breathing rate (WHO IMCI pneumonia sign), and heart rate via the camera.
It produces a triage result per test (pass / monitor / refer / urgent / inconclusive) and a **QR referral card**
that a health worker can scan with any phone camera — no server, no account, no data leaves the device.
A **Community Health Worker (CHW) mode** keeps a local register of many people and exports CSV.

Built for the *Code for Humanity* hackathon. Judging: Impact 30%, Innovation 25%, Technical excellence 20%,
UX & accessibility 15%, Scalability & sustainability 10%. The challenge text also mentions *self-measurement* and
*reducing measurement-related waste* — SehatKit is exactly that: self-measurement with a device people already own,
replacing equipment, wasted trips and paper forms.

## Stack
React 19 + TypeScript (strict-ish, `noUnusedLocals`) + Vite 8. No router library, no CSS framework, no state library.
Dependencies available: `react`, `react-dom`, `qrcode`. Dev: `vitest`, `vite-plugin-pwa`.
**Do not add dependencies.** Do not run `npm install`. If you truly need one, say so in your final report.

Commands (run from repo root):
- `npx tsc -b` — typecheck (must pass for your files)
- `npx vitest run <path>` — unit tests
- `npm run build` — production build

## Folder ownership (parallel contributors — stay inside your folder)
| Path | Owner |
|---|---|
| `src/core/*`, `src/ui/index.tsx`, `src/i18n/index.ts`, `src/modules/registry.ts`, `src/modules/_stub.tsx` | lead (read-only for you; you may ADD exports to `src/ui/index.tsx` only if you are the shell agent) |
| `src/App.tsx`, `src/main.tsx`, `src/screens/**`, `src/i18n/common.ts`, `src/index.css`, `index.html`, `public/**`, `vite.config.ts` | shell agent |
| `src/modules/vision/**` (exports `visionModule`, `nearModule`) | vision agent |
| `src/modules/hearing/**` (exports `hearingModule`) | hearing agent |
| `src/modules/color/**` (exports `colorModule`) | sensors agent |
| `src/modules/pulse/**` (exports `pulseModule`) | sensors agent |
| `src/modules/breath/**` (exports `breathModule`) | sensors agent |

Never edit files you don't own. Never `git commit` (the lead commits). If another folder has type errors while you
work, ignore them — they are mid-edit by someone else; only your own files must typecheck.

## Contracts (see `src/core/types.ts` — read it)
A module is a `ScreeningModule`: `{ id, ns, icon, title, blurb, minutes, needs, strings, Component, ResultView? }`.
- `Component` receives `{ person, onComplete(result), onExit() }`. It owns its whole flow: intro/instructions →
  setup checks → test → its own short result screen → calls `onComplete(result)`.
  The host then saves the result and navigates to `#/results`.
- `TestResult.metrics` — short machine-readable keys (they go into the QR code: keep total small, numbers rounded).
- `TestResult.summary` / `advice[]` — i18n keys **inside your namespace**; the results screen renders them with
  `translate(lang, mod.ns, key, result.summaryParams)`.
- `ResultView` (optional) — rich view of a finished result for the results screen (e.g. audiogram SVG).
- `person.age` may be undefined — handle it (ask inside your flow if the test needs it, e.g. near vision, breathing).

## Shared building blocks
- `src/ui/index.tsx`: `Screen` (page layout: title, back, sticky footer), `Button`, `Card`, `Progress`,
  `ChoiceGrid` (big answer buttons), `Callout`, `StatusBadge`, `Steps`, `SpeakButton`. Use them — consistent look.
- Styling: CSS variables in `src/index.css` (`--brand`, `--ink`, `--surface`, status colours, `--radius`…).
  Put module-specific CSS in a `.css` file inside your folder, imported by your component; prefix classes with your
  module id (e.g. `.hearing-…`). Never hard-code colours that would break high-contrast mode — use the variables.
  Exception: physically meaningful colours (colour-vision plates, optotypes black-on-white) may be literal.
- i18n: `useT(ns)` → `t('key', params)`; `t('common:next')` for shared words (back, next, start, continue, done,
  skip, retry, cancel, yes, no, listen, status.*). Provide **all 7 languages** for your namespace:
  en, ur, hi, ar, es, fr, sw. Natural, simple wording (reading level of a 10-year-old; many users have low literacy).
  Keep `en` as the source. Use `{param}` placeholders.
- Voice: `useSpeak()` / `useSpeakOnChange(text)` from `src/core/voice.ts` — read every instruction screen aloud
  (auto when it appears) and give a `SpeakButton` to repeat it. Respect that speech may be unavailable.
- Calibration: `src/core/calibration.ts` — `getCalibration()` gives CSS px per mm after the user matched a bank/ID card.
  Vision agent builds the calibration UI as an exported component `CalibrateScreen` from `src/modules/vision`
  (`{ onDone(): void; onCancel(): void }`) — the shell links to it from settings, other modules may import it.
- Storage: `src/core/store.ts` (current screening + register, localStorage, subscribe hooks).
- Settings: `useSettings()` — `lang`, `voice`, `textSize`, `contrast`, `chw`, `onboarded`.
- Routing: `navigate('/path')`, `useRoute()`, `getQuery()` in `src/core/router.ts` (hash routes).

## Quality bar (this is judged)
- **Medical honesty**: screening, not diagnosis. Cite real criteria (WHO, IMCI, ETDRS/logMAR, WHO hearing grades)
  in code comments. Thresholds conservative: when unsure → `refer`, never false reassurance. Handle unreliable
  measurements → `inconclusive` with a clear retry path.
- **Accessibility**: touch targets ≥ 44px, works one-handed on a 360px-wide phone, keyboard operable, ARIA labels,
  `aria-live` for dynamic feedback, no information conveyed by colour alone (except colour-vision test itself),
  respects RTL (`dir=rtl` on <html> for ur/ar — use logical CSS properties: `margin-inline-start`, `inset-inline-*`).
- **Offline**: no network calls, no external fonts/CDNs, no images from the web. Inline SVG / emoji only.
- **Pure logic in separate files with unit tests** (`*.test.ts` next to the code, Vitest): scoring, staircases,
  signal processing, triage thresholds. Technical excellence is 20% of the grade — the logic must be real.
- Clean, commented TypeScript. No `any` unless unavoidable. No console noise.
- Performance: cheap Android phones. No heavy work on the main thread loop beyond what's needed.
