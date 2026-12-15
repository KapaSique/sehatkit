<div align="center">

# SehatKit

**A health screening kit in your pocket.** Free and offline, for eyes, ears, heart and a child's breathing,
on any phone, in 7 languages, with a QR referral card. No account, no server, no data collection.

[**Live app →**](https://sehatkit.vercel.app) · Built for the *Code for Humanity* hackathon

<img src="docs/screenshots/home.png" width="200" alt="Home screen in English: free health checks with just a phone, marked Works offline" />
<img src="docs/screenshots/colour-test.png" width="200" alt="Colour vision test: a plate of coloured dots and the question Which number do you see?" />
<img src="docs/screenshots/results-urdu.png" width="200" alt="Results in Urdu, laid out right to left, with the advice to see a health worker" />
<img src="docs/screenshots/referral-card.png" width="200" alt="Referral card with the results and a QR code to scan with any phone camera" />

<sub>Example data, not a real person.</sub>

</div>

---

## Why

- **1 billion** people have vision impairment that was preventable or has not been treated. **826 million** of them
  can't see up close only because they don't have reading glasses (WHO World report on vision, 2019).
- **1.5 billion** people live with hearing loss (WHO World Report on Hearing, 2021).
- **Pneumonia** is the biggest infectious killer of children under 5. The WHO danger sign is *fast breathing*, which you can count with a watch.

The barrier is rarely the treatment. It is **getting measured**: travel, equipment, specialist time, paper forms.
SehatKit lets people **measure themselves** with the phone they already have, and helps community health workers screen whole villages.

## What it does

| Test | Method | Triage standard |
|---|---|---|
| **Distance vision** | Tumbling-E at exact physical size after **bank/ID-card screen calibration**; a helper swipes the direction the person points; per-eye logMAR; pinhole re-test | WHO ICD-11 visual impairment (6/12 · 6/18 · 6/60); ≥2-line inter-eye difference |
| **Near vision & reading glasses** | Self-test at 40 cm, then an **estimate of the ready-made reading-glasses power** from age + near acuity, and a "try your readers" re-test | WHO near-vision impairment (worse than N6); presbyopia add norms |
| **Hearing** | Web Audio pulsed tones to one ear at a time (channel-merger routing), quick screen or adaptive audiogram (modified Hughson-Westlake), catch trials | WHO World Report on Hearing 2021 grades + calibration-robust asymmetry / 4 kHz notch rules + red flags |
| **Colour vision** | **Original procedural plates.** Dot colours are computed in LMS cone space so the figure differs from the background only along a protan, deutan or tritan confusion axis, with luminance jitter | Red-green vs blue-yellow; acquired tritan → refer |
| **Child breathing rate** | Tap-to-count for 60 s (WHO IMCI method) **or phone on the belly: the accelerometer counts the breaths** | WHO IMCI fast breathing (≥60 · ≥50 · ≥40 /min by age) + general danger signs |
| **Heart rate** | Camera photoplethysmography (fingertip on lens + torch): resampling, Butterworth band-pass, peak and spectral estimators that must agree, quality index, irregular-rhythm flag | Age-specific resting norms |

Every result is triaged as **Looks fine · Keep an eye · See a health worker · See a clinic soon · Not completed**, with plain-language advice.
Unreliable measurements become "Not completed" instead of a false answer.

- **QR referral card.** Results are packed into a link whose data lives in the URL fragment (`#/r/…`). Browsers never send the fragment to a server. Any phone camera opens it, in the viewer's own language, without installing anything.
  The scanning phone needs internet only if it has never opened SehatKit before.
- **Community Health Worker mode**: a local register, village statistics and CSV export.
- **Accessible by design**: 7 languages (English, اردو, हिन्दी, العربية, Español, Français, Kiswahili) with full RTL, instructions read aloud, large text, high contrast, 48 px+ touch targets, keyboard control and labels for screen readers (not yet tested with VoiceOver or TalkBack).
- **Offline PWA**: installable and fully functional without internet after the first visit.

## Architecture

```
src/
  core/        types (module contract), settings, local store, voice, router, calibration
  i18n/        namespaced strings; one lazily loaded chunk per language
  themes/      the SehatKit theme for Astryx
  ui/          shared primitives on top of Astryx (Screen, Button, ChoiceGrid, StatusBadge…)
  screens/     app shell: onboarding, home, profile, results, referral (codec, card, viewer), CHW register, settings
  modules/
    vision/    calibration, distance acuity, near vision + reading-glasses estimator
    hearing/   audio engine, staircase, WHO grading, audiogram
    color/     colour science (sRGB↔XYZ↔LMS), dot packing, plate generator
    breath/    IMCI thresholds, tap counter, accelerometer spectral rate estimator
    pulse/     camera PPG, biquad filters, BPM estimators, rhythm analysis
```

Each test is a self-contained `ScreeningModule`: a flow component, pure logic and its own translations. Scoring, signal
processing and triage are plain TypeScript functions with unit tests. Details: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md);
visual rules: [docs/DESIGN.md](docs/DESIGN.md).

### Add a screening module

Anemia, MUAC, blood pressure: each would be one folder in `src/modules/` plus an id. Add the id to `TestId` in
`src/core/types.ts` and `npm run typecheck` lists every place that still needs it: icon, QR code letter, translations.
Steps: [Add a screening module](docs/ARCHITECTURE.md#add-a-screening-module).

### Add a language

One string file per namespace, one locale file that bundles them, and an entry in the language list. A unit test fails
until every key and placeholder is there. Steps: [Add a language](docs/ARCHITECTURE.md#add-a-language).

## Run it

Needs Node.js (developed and tested on 26).

```bash
npm ci
npm run dev            # http://localhost:5173
npm test               # unit tests
npm run lint           # oxlint
npm run build          # typecheck, production build, service worker
npm run check:offline  # after a build: stops the server, then walks the app offline in an installed Chrome
```

## Built with

- **App:** React 19, TypeScript, Vite, vite-plugin-pwa (Workbox). Tests run on Vitest, linting on oxlint.
- **Interface:** [Astryx](https://www.npmjs.com/package/@astryxdesign/core) components with our own theme, StyleX (Astryx's
  styling engine), Lucide icons, Bricolage Grotesque and Figtree fonts. Everything is bundled; nothing comes from a CDN.
- **Device APIs:** Web Audio, getUserMedia, DeviceMotion, Web Speech, Canvas, WebGL2 (the home-screen orb).
- **Runtime dependencies:** `react`, `react-dom`, `@astryxdesign/core`, `@astryxdesign/theme-neutral`, `@stylexjs/stylex`,
  `lucide-react`, `@fontsource-variable/bricolage-grotesque`, `qrcode`.

## Privacy

No backend, no accounts, no analytics, no cookies. Everything is stored in the browser's local storage on the device.
Data leaves the phone only when the user shares a referral card or exports CSV.

## Evidence and limits

SehatKit is a **screening** tool, not a diagnostic device. **No clinical validation has been done**: we have not compared
its results with a clinician or with calibrated equipment, so we publish no sensitivity or specificity.

**What the methods rest on.** Published criteria, cited in the code next to the thresholds: WHO ICD-11 categories of
vision impairment, logMAR scoring, ISO 8596 optotype size, WHO 2021 hearing grades, WHO IMCI fast-breathing limits.

**What the unit tests show.** That the code does what those criteria say, on computed and synthetic input:

- thresholds and triage at their boundaries, and unreliable input ending as "Not completed";
- vision and hearing staircases against simulated patients with a known threshold;
- heart rate from synthetic camera signals with noise, jitter and dropped frames, and pure noise being rejected;
- the main back lens being picked from the cameras an iPhone or an Android phone reports;
- breathing rate from synthetic belly movement and from simulated taps;
- colour plates staying on their confusion axis after conversion to screen colours;
- referral codes surviving encoding, shortening and damaged input.

They say nothing about accuracy on real people, phones, earphones or skin tones.

**Known limits.**

- The app has been tested in desktop Chromium at phone screen sizes with synthetic sensor signals, not yet on a range of
  real phones.
- Consumer screens and earphones are not calibrated. Card calibration, calibration-robust hearing rules and signal-quality
  gates reduce the error; they don't remove it. Estimates are labelled as estimates.
- Translations have not been reviewed by native speakers with medical training.
- Reading aloud uses the voices installed on the phone. Where a language has none, the instructions stay as text.

## License

MIT. Third-party parts keep their own licences: the orb in `src/ui/OrbGL.tsx` is adapted from React Bits
(MIT + Commons Clause), and the fonts are under the SIL Open Font License.
