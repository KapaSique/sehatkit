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

- **1 billion** people have a vision impairment that could have been prevented or has yet to be addressed. About
  **826 million** have near vision loss from presbyopia that has not been corrected. Reading glasses can correct it, but in
  low-income countries two out of three people who need glasses don't have access to them
  ([WHO, 2026](https://www.who.int/news-room/fact-sheets/detail/blindness-and-visual-impairment)).
- **1.5 billion** people live with hearing loss ([WHO](https://www.who.int/health-topics/hearing-loss)). Nearly 80% of people
  with disabling hearing loss live in low- and middle-income countries
  ([WHO, 2026](https://www.who.int/news-room/fact-sheets/detail/deafness-and-hearing-loss)).
- **Pneumonia** killed 740,180 children under 5 in 2019, more than any other infection. One of its signs is *fast breathing*,
  which you can count with a watch ([WHO, 2022](https://www.who.int/news-room/fact-sheets/detail/pneumonia)).

In each case the first step is **getting measured**, and that can mean travel, equipment, specialist time and paper forms.
SehatKit lets people **measure themselves** with the phone they already have, and helps community health workers screen whole villages.

## What it does

| Test | Method | Triage standard |
|---|---|---|
| **Distance vision** | Tumbling-E at exact physical size after **bank/ID-card screen calibration**; a helper swipes the direction the person points; per-eye logMAR; pinhole re-test | WHO ICD-11 visual impairment (6/12 · 6/18 · 6/60); ≥2-line inter-eye difference |
| **Near vision & reading glasses** | Self-test at 40 cm, then an **estimate of the ready-made reading-glasses power** from age + near acuity, and a "try your readers" re-test | WHO near-vision impairment (worse than N6); glasses power by age |
| **Hearing** | Web Audio pulsed tones to one ear at a time (channel-merger routing), quick screen or adaptive audiogram (modified Hughson-Westlake), catch trials | WHO World Report on Hearing 2021 grades, applied to estimated levels because earphones are not calibrated + difference between the ears / 4 kHz notch rules + red flags |
| **Colour vision** | **Original procedural plates.** Dot colours are computed in LMS cone space so the figure differs from the background only along a protan, deutan or tritan confusion axis, with luminance jitter | Red-green vs blue-yellow; blue-yellow → see a health worker |
| **Child breathing rate** | Tap-to-count for 60 s (WHO IMCI method) **or phone on the belly: the accelerometer counts the breaths** | WHO IMCI fast breathing, a sign of pneumonia in a child with a cough (≥60 · ≥50 · ≥40 /min by age) + general danger signs |
| **Heart rate** | Camera photoplethysmography (fingertip on lens + torch): resampling, Butterworth band-pass, peak and spectral estimators that must agree, quality index, flag for uneven beats (not a rhythm diagnosis) | Resting ranges by age; the method is not validated in children |

Every result is triaged as **Looks fine · Keep an eye · See a health worker · Urgent: go to a clinic · Not completed**, with plain-language advice.
Unreliable measurements become "Not completed" instead of a false answer. "All looks fine" appears when all six checks are done
and none found a problem; with some still open the app says "No problems found so far".

- **QR referral card.** Results are packed into a link whose data lives in the URL fragment (`#/r/…`). Browsers never send the fragment to a server. Any phone camera opens it, in the viewer's own language, without installing anything.
  The scanning phone needs internet only if it has never opened SehatKit before.
- **Community Health Worker mode**: a local register, village statistics and CSV export.
- **Accessible by design**: 7 languages (English, اردو, हिन्दी, العربية, Español, Français, Kiswahili) with full RTL, instructions read aloud, large text, high contrast, 48 px+ touch targets, keyboard control and labels for screen readers (not yet tested with VoiceOver or TalkBack).
- **Offline PWA**: installable and fully functional without internet after the first visit. A new version does not reload the
  page in the middle of a test.

### What already exists

Good single-purpose tools exist: [Peek Acuity](https://doi.org/10.1001/jamaophthalmol.2015.1468) and
[WHOeyes](https://doi.org/10.1136/bjo-2023-324913) for vision,
[hearWHO](https://www.who.int/teams/noncommunicable-diseases/sensory-functions-disability-and-rehabilitation/hearwho) for
hearing, [RRate](https://doi.org/10.1371/journal.pone.0099266) for breathing. SehatKit puts six checks in one web page with
nothing to install, and hands the result over in a QR code with no server.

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

**What each check rests on.** The studies below tested other people's tools, not SehatKit. They show that the kind of
measurement can work.

| Check | Recognised counterpart and how it was tested | Our main limit |
|---|---|---|
| Distance vision | Peek Acuity, an acuity test on a phone: 0.07 logMAR mean difference from the ETDRS chart, 300 adults in Kenya ([2015](https://doi.org/10.1001/jamaophthalmol.2015.1468)) | The helper sets the distance, the phone does not measure it |
| Near vision | Peek's reading-glasses calculator: same power as an optometrist for 92.9% of 378 adults in India with good distance vision ([2026](https://doi.org/10.3389/fopht.2026.1891054)) | Our rule is different and has not been compared with an optometrist |
| Hearing | hearWHO, the WHO app: [spoken digits in noise](https://www.who.int/teams/noncommunicable-diseases/sensory-functions-disability-and-rehabilitation/hearwho) | We play pure tones through uncalibrated earphones, so levels can be wrong by 10 dB or more |
| Colour vision | Ishihara plates on phone screens: no significant difference from the printed booklet, 162 patients in Pakistan ([2022](https://doi.org/10.7759/cureus.30747)) | Our plates are our own and have not been compared with Ishihara; phone screens differ |
| Child breathing | RRate, tapping with each breath: error of 2.2 breaths/min at 40/min, 30 people counting from videos ([2014](https://doi.org/10.1371/journal.pone.0099266)). With 454 children, none of four counters, RRate among them, agreed well with the reference ([2019](https://doi.org/10.1016/j.eclinm.2019.05.013)). Counting with a motion sensor exists as a separate device, ChARM ([2020](https://doi.org/10.2196/14405)) | Not tested on children |
| Heart rate | Fingertip camera apps: agreement with standard methods in adults at rest with a regular heartbeat, 14 studies ([2018](https://doi.org/10.2196/cardio.8802)); accuracy differs between apps ([2017](https://doi.org/10.1177/2047487317702044)) | The method is not validated in children; our one attempt on a real phone gave no result |

**Sources of the rules,** cited in the code next to the thresholds:

- **Distance vision:** logMAR letter size and scoring, Bailey & Lovie (1976) and Ferris et al. (1982): letter height is
  5 × distance × tan(1 arcminute) × 10^logMAR. WHO ICD-11 9D90 categories and World report on vision (2019); ISO/IEC 7810 for
  the size of the card, 85.60 × 53.98 mm.
- **Near vision:** Hofstetter (1950) for focusing range by age; World report on vision (2019).
- **Hearing:** Carhart & Jerger (1959) and ASHA (2005) for the threshold search; WHO World Report on Hearing (2021), Table 1;
  ISO 389-2, approximate reference levels; Coles, Lutman & Buffin (2000) for the noise notch; AAO-HNS (2019) for sudden loss.
- **Colour vision:** IEC 61966-2-1 (sRGB); the Hunt–Pointer–Estévez matrix; the principle of the Cambridge Colour Test
  (Mollon & Regan).
- **Breathing:** WHO IMCI chart booklet (2014) under 5 years; APLS, NEWS2 (Royal College of Physicians, 2017) and qSOFA
  (Seymour et al., 2016) for older people.
- **Heart rate:** American Heart Association resting range for adults; WHO Pocket Book of Hospital Care for Children and
  Fleming et al. (2011) for children; Orphanidou et al. (2015) for signal quality; Dash et al. (2009) and McManus et al.
  (2013) for uneven beats.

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

- The app has been tested in desktop Chromium at phone screen sizes with synthetic sensor signals. One heart rate attempt on a
  real phone, an iPhone in Safari, gave no result; the choice of lens and the hints have changed since, and the check has not
  been repeated. The other five checks have not been tried on real phones.
- Offline use passed 33 of 33 checks in desktop Chromium and WebKit, on a local build and on the live site, with no requests to
  other hosts during loading. Hearing, heart rate and breath counting have not been run offline from start to finish. The first
  visit downloads about 1 MB; on a simulated slow 4G connection the app was ready for offline use after about 80 seconds.
- Consumer screens and earphones are not calibrated. Card calibration, calibration-robust hearing rules and signal-quality
  gates reduce the error; they don't remove it. Estimates are labelled as estimates.
- Accessibility: an automated axe run over six combinations of language, text size and contrast found 305 serious issues
  before the fixes and 4 after them, all the same case: a control partly covered by the sticky bottom button until the page
  is scrolled. Onboarding and a full breath count were completed with the keyboard alone. VoiceOver and TalkBack have not been
  tested.
- Translations have not been reviewed by native speakers with medical training.
- Reading aloud uses the voices installed on the phone. Where a language has none, the instructions stay as text.

## License

MIT. Third-party parts keep their own licences: the orb in `src/ui/OrbGL.tsx` is adapted from React Bits
(MIT + Commons Clause), and the fonts are under the SIL Open Font License.
