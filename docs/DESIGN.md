# SehatKit design system

SehatKit's UI is built on **Astryx** (`@astryxdesign/core`), with a custom theme in `src/themes/sehat`.
Read `AGENTS.md` for the Astryx CLI; use `npx astryx component <Name>` before using a component.

## Direction: "field clinic, editorial calm"

- **Surfaces:** warm paper (`--color-background-body` #F3EFE6), white cards, hairline warm borders.
- **Brand:** deep clinic green (`--color-accent` #0B5D56). **Signal:** saffron (`--color-warning` #E8952E), used sparingly.
- **Ink hero:** a deep green-black surface (`<InkTheme>` in `src/ui/theme.tsx`) with saffron actions. It is used once per screen at most.
- **Type:** Bricolage Grotesque (headings, numbers) and Figtree (body). Urdu, Arabic and Hindi fall back to Noto and system faces. Never set raw font sizes: use `Heading level/type` and `Text type`.
- **Icons:** Lucide only, stroke 1.75 (`STROKE` in `src/ui/icons.ts`). `MODULE_ICON`, `NEED_ICON` and `STATUS_ICON` map domain concepts to glyphs. No emoji in the app chrome. Emoji may stay inside test content where they are part of the stimulus or instructions.
- **Status:** always glyph plus words (`StatusBadge`, an Astryx `Token`). Colour is never the only signal.
- **Living element:** `<Orb>` (`src/ui/Orb.tsx`, a React Bits WebGL orb with a CSS fallback). Use it only where the app is "present": the home hero, and optionally while measuring or speaking (`active`). It is decorative and `aria-hidden`.

## Rules

1. **Astryx components first:** `Button`, `IconButton`, `Card`, `ClickableCard`, `Heading`, `Text`, `VStack`, `HStack`, `Grid`, `List`/`ListItem`, `Section`, `Token`, `ProgressBar`, `TextInput`, `Switch`, `SegmentedControl` and others. Raw elements are fine for test stimuli (optotypes, canvases, SVG charts, plates) and where no component fits.
2. **Shared primitives:** `src/ui/index.tsx` (`Button`, `Card`, `Screen`, `Progress`, `ChoiceGrid`, `Callout`, `StatusBadge`, `Steps`, `SpeakButton`) wrap Astryx. Never change what an existing prop means.
3. **Tokens, not values:** colours `var(--color-*)`, spacing `var(--spacing-*)`, radii `var(--radius-inner|element|container|page)`. The legacy `--bg`, `--ink`, `--brand` and similar variables are bridged onto Astryx tokens, so old CSS still themes correctly.
4. **Cascade layers** (declared in `src/ui/layers.css`, in this order): `reset`, `legacy`, `astryx-base`, `astryx-theme`, `app`.
   - `src/index.css` is in `legacy` and can never override an Astryx component.
   - New styles go in `@layer app { … }` (see `src/ui/sehat.css`).
   - Module CSS files are unlayered, so they beat everything. Keep their selectors scoped to the module's own classes.
5. **Touch first:** controls are at least 48px tall (`--size-element-md`), primary actions 56px (`size="lg"`), test answers 64px.
6. **Accessibility is not optional:**
   - Keep every `aria-*`, focus target and live region.
   - Use logical CSS properties for RTL, and add `sk-flip` to directional icons.
   - Check `:root[data-contrast='high']` and `:root[data-textsize='large']`. Both are runtime variants of the theme (`src/ui/theme.tsx`).
7. **Medical validity:** do not change test logic, thresholds, stimulus sizes, calibration maths, plate colours or audio. Optotype and plate areas keep their exact colours.
8. **Strings:** reuse existing i18n keys. A new key must exist in all 7 languages; `common.test.ts` checks this.

## Decisions from the reference brief

The full brief, with references (Oura, Function Health, NHS care cards, Apple Hearing Test, WHO IMCI, Simple.org), is in `submission/design/REFERENCES.md`.

- **Palette:** 80% paper and ink, 15% clinic green, at most 5% saffron. The hero is deep green `#0B3B36`, not near-black.
- **Saffron has three jobs:** fill with ink text, text `#8A5600`, icon or border `#C67716`. It is never used as text on paper, and never under white text.
- **Status stamps follow WHO IMCI:** urgent solid red · refer solid saffron · monitor saffron tint · pass green outline · inconclusive grey dashed ("do again", never green). Each stamp combines colour, icon and word, with a distinct shape per status.
- **The orb means one thing: "SehatKit is speaking."**
  - **Where it appears:** the home hero at rest, and as an opt-in mini orb beside a read-aloud button (`SpeakButton hasOrb`) on instruction screens.
  - **Where it never appears:** stimuli, measuring windows, results, forms, or high contrast.
  - **How it is driven:** by the utterance's `onstart` and `onend` events in `src/core/voice.ts`. Under reduced motion it holds still.
- **Layout:** register rows, not card grids. Radius follows role: chip 8, cell 12, card 20, sheet 28. Shadows go only on overlays. No uppercase kickers, no 01/02 numbering, no gradients or glows.
- **Touch targets:** primary actions 56px, everything else at least 48px, test answers at least 64px.
- **Test answers get colour feedback only:** no press scaling, no motion.
- **Type:**
  - **Families:** Bricolage Grotesque (optical-size axis) for display, Figtree for body.
  - **Arabic, Urdu and Devanagari:** use system fonts per language (`src/ui/sehat.css`), with no tracking.
  - **Line heights:** Urdu Nastaliq at 2.2. Hindi and Arabic 1.6 for body; Arabic display type 1.4–1.45.
  - **Old Android:** Chrome/WebView older than 134.0.6998.88 falls back to Naskh, because Nastaliq v3.007 can freeze it.
- **Loading:** every screen except Home, and every test UI, loads lazily. The service worker precaches them, so they still work offline.

## Checks

```bash
npx tsc -b && npm test && npm run lint && npm run build
npm run check:offline   # the build still works with the server stopped
```
