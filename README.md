<div align="center">

# SehatKit

**A clinic in your pocket.** Free, offline health screening for eyes, ears, heart and a child's breathing,
on any phone, in 7 languages, with a QR referral card. No account, no server, no data collection.

[**Live app →**](https://sehatkit.vercel.app) · Built for the *Code for Humanity* hackathon

</div>

---

## Why

- **1 billion** people have vision impairment that was preventable or has not been treated. **826 million** of them
  can't see up close only because they don't have reading glasses (WHO World report on vision, 2019).
- **1.5 billion** people live with hearing loss, and ~80% of those with disabling loss live in low- and middle-income countries (WHO, 2021).
- **Pneumonia** is the biggest infectious killer of children under 5. The WHO danger sign is *fast breathing*, which you can count with a watch.

The barrier is rarely the treatment. It is **getting measured**: travel, equipment, specialist time, paper forms.
SehatKit lets people **measure themselves** with the phone they already have, and helps community health workers screen whole villages.

## What it does

| | Test | Method | Triage standard |
|---|---|---|---|
| 👁️ | **Distance vision** | Tumbling-E at exact physical size after **bank/ID-card screen calibration**; a helper swipes the direction the person points; per-eye logMAR; pinhole re-test | WHO ICD-11 visual impairment (6/12 · 6/18 · 6/60); ≥2-line inter-eye difference |
| 📖 | **Near vision & reading glasses** | Self-test at 40 cm, then an **estimate of the ready-made reading-glasses power** from age + near acuity, and a "try your readers" re-test | WHO near-vision impairment (worse than N6); presbyopia add norms |
| 👂 | **Hearing** | Web Audio pulsed tones to one ear at a time (channel-merger routing), quick screen or adaptive audiogram (modified Hughson-Westlake), catch trials | WHO World Report on Hearing 2021 grades + calibration-robust asymmetry / 4 kHz notch rules + red flags |
| 🎨 | **Colour vision** | **Original procedural plates.** Dot colours are computed in LMS cone space so the figure differs from the background only along a protan, deutan or tritan confusion axis, with luminance jitter | Red-green vs blue-yellow; acquired tritan → refer |
| 🫁 | **Child breathing rate** | Tap-to-count for 60 s (WHO IMCI method) **or phone on the belly: the accelerometer counts the breaths** | WHO IMCI fast breathing (≥60 · ≥50 · ≥40 /min by age) + general danger signs |
| ❤️ | **Heart rate** | Camera photoplethysmography (fingertip on lens + torch): resampling, Butterworth band-pass, peak and spectral estimators that must agree, quality index, irregular-rhythm flag | Age-specific resting norms |

Every result is triaged as **Looks fine · Keep an eye · See a health worker · See a clinic soon · Not completed**, with plain-language advice.
Unreliable measurements become "Not completed" instead of a false answer.

- **QR referral card.** Results are packed into a link whose data lives in the URL fragment (`#/r/…`). Browsers never send the fragment to a server. Any phone camera opens it, in the viewer's own language, without installing anything.
- **Community Health Worker mode**: a local register, village statistics and CSV export.
- **Accessible by design**: 7 languages (English, اردو, हिन्दी, العربية, Español, Français, Kiswahili) with full RTL, every instruction read aloud, large text, high contrast, 44 px+ targets, keyboard and screen-reader support.
- **Offline PWA**: installable and fully functional without internet after the first visit.

## Architecture

```
src/
  core/        types (module contract), settings, local store, voice, router, calibration
  i18n/        namespaced i18n (each module registers its own strings)
  ui/          design-system primitives (Screen, Button, ChoiceGrid, StatusBadge…)
  screens/     app shell: onboarding, home, profile, results, referral (codec, card, viewer), CHW register, settings
  modules/
    vision/    calibration, distance acuity, near vision + reading-glasses estimator
    hearing/   audio engine, staircase, WHO grading, audiogram
    color/     colour science (sRGB↔XYZ↔LMS), dot packing, plate generator
    breath/    IMCI thresholds, tap counter, accelerometer spectral rate estimator
    pulse/     camera PPG, biquad filters, BPM estimators, rhythm analysis
```

Each test is a self-contained `ScreeningModule` (flow component + pure logic + translations) registered in
`src/modules/registry.ts`. A new screening (anemia, MUAC, blood pressure…) can be added without touching the shell.
All medical logic lives in pure TypeScript functions with unit tests.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # Vitest unit tests (scoring, staircases, filters, triage, codec, CSV)
npm run build      # production build + service worker
```

React 19 · TypeScript · Vite · vite-plugin-pwa (Workbox) · Web Audio · getUserMedia · DeviceMotion · Web Speech · Canvas · Vitest.
Runtime dependencies: `react`, `react-dom`, `qrcode`.

## Privacy

No backend, no accounts, no analytics, no cookies. Everything is stored in the browser's local storage on the device.
Data leaves the phone only when the user shares a referral card or exports CSV.

## Limitations

SehatKit is a **screening** tool, not a diagnostic device, and has not yet been clinically validated.
Consumer screens and earphones are not calibrated. We compensate where possible (card calibration, calibration-robust
hearing rules, signal-quality gates) and label estimates as such. Translations need review by native speakers.

## License

MIT
