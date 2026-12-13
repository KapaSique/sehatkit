# SehatKit design system

SehatKit's UI is built on **Astryx** (`@astryxdesign/core`), with a custom theme in `src/themes/sehat`.
Read `AGENTS.md` for the Astryx CLI; use `npx astryx component <Name>` before using a component.

## Direction: "field clinic, editorial calm"

- **Surfaces:** warm paper (`--color-background-body` #F3EFE6), white cards, hairline warm borders.
- **Brand:** deep clinic green (`--color-accent` #0B5D56). **Signal:** saffron (`--color-warning` #E8952E), used sparingly.
- **Ink hero:** a deep green-black surface (`<InkTheme>` in `src/ui/theme.tsx`) with saffron actions. It is used once per screen at most.
- **Type:** Bricolage Grotesque (headings, numbers) and Figtree (body). Urdu, Arabic and Hindi fall back to Noto and system faces. Never set raw font sizes: use `Heading level/type` and `Text type`.
- **Icons:** Lucide only, stroke 1.75 (`STROKE` in `src/ui/icons.tsx`). `MODULE_ICON`, `NEED_ICON` and `STATUS_ICON` map domain concepts to glyphs. No emoji in the app chrome. Emoji may stay inside test content where they are part of the stimulus or instructions.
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
5. **Touch first:** controls are at least 44px tall (`--size-element-md`) and primary actions 52px (`size="lg"`).
6. **Accessibility is not optional:**
   - Keep every `aria-*`, focus target and live region.
   - Use logical CSS properties for RTL, and add `sk-flip` to directional icons.
   - Check `:root[data-contrast='high']` and `:root[data-textsize='large']`. Both are runtime variants of the theme (`src/ui/theme.tsx`).
7. **Medical validity:** do not change test logic, thresholds, stimulus sizes, calibration maths, plate colours or audio. Optotype and plate areas keep their exact colours.
8. **Strings:** reuse existing i18n keys. A new key must exist in all 7 languages; `common.test.ts` checks this.

## Checks

```bash
npx tsc -b && npm test && npm run lint && npm run build
```
