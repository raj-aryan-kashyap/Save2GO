# Save2Go design system (batch 49, 24 Dec 2026)

Code is the source of truth (`style.css` `:root` blocks, `ui_v6.js` helpers). This page says which token or helper to use. It covers UX-0-13, UX-0-15, UX-0-25, UX-B-24 and UX-0-11.

## 1 · Tokens (UX-0-13)

| Group | Tokens | Notes |
|---|---|---|
| Colour | `--v6-text` `--v6-text-2` `--v6-text-3` `--v6-line` `--v6-surface(-solid)` `--v6-sheet` `--v6-accent` `--v6-accent-fill` `--v6-ok` `--v6-warn` `--v6-bad` | unchanged (UX-0-01/02) |
| Type | `--fs-2xs 11` `--fs-xs 12` `--fs-sm 13` `--fs-base 14` `--fs-md 15` `--fs-lg 16` `--fs-xl 18` `--fs-2xl 20` `--fs-3xl 24` `--fs-display 34` | 11 px only for dense bold badges. Half pixels were rounded: 12.5 → 13, 13.5 → 13, 11.5 → 12, 14.5 → 15, 15.5 → 16 |
| Space | `--sp-1 4` `--sp-chip 6` `--sp-2 8` `--sp-3 12` `--sp-4 16` `--sp-5 24` `--sp-6 32` | 10 and 14 px are still literals on older rows. Change them per area. |
| Radius | `--r-xs 6` `--r-sm 8` `--r-md 12` `--r-lg 16` `--r-xl 20` (sheet top) `--r-pill 999px` | 10 → md and 14 → lg, so corners are at most 2 px rounder. 50 % circles stay. |
| Elevation | `--elev-1` (pins, small controls) `--elev-2` (pills, chips, rail; `--v6-shadow` points to this) `--elev-3` (sheets, snackbar, dialogs) | dark theme: higher surfaces are lighter, and the shadow only separates them from the map |
| Motion | `--dur-press .1s` `--dur-fast .15s` `--dur-base .2s` `--dur-sheet .28s` `--dur-slow .3s`; `--ease-out` (entrances) `--ease-in` (exits) `--ease-io` (state changes) | Don't use bare `ease`. Use `linear` only for spinners. |
| Z-index | `--z-*` (batch 25) | one overlay stack |
| Map | `--s2g-route` cyan `#22d3ee`, `--s2g-route-foot` `#67e8f9`, `--s2g-route-casing` | the route is not the brand colour |

**Type in rem (UX-0-04, batch 53, 24 Dec 2026):** the type tokens are `calc(N * var(--fs-u))` with `--fs-u: 0.0625rem` (1/16 rem, = 1 px at the default root), so they follow the browser / phone text size; iPhone Safari sets the root from Dynamic Type (`font: -apple-system-body`) and `--fs-u: calc(1rem / 17)`. For a one-off text size write `calc(N * var(--fs-u))`, never a bare px. Map and tab-bar chrome cap at 130 % with `min(token, 1.3 × default)`; text controls use `min-height`, not `height`.

**Rule for new CSS:** use a token. If you need a literal, add a comment that says why (dense badge, display number, Leaflet). Dev check: `python3 count.py style.css <line>` counts the literal `font-size` / `padding` / `gap` / `border-radius` / `box-shadow` / `transition` values in V6 CSS. That count went from 1,479 to 335 in batch 49 (the 335 includes `none`, `0` and `50%`).

## 2 · One accent (UX-B-24)

- Violet (`--v6-accent`, filled `--v6-accent-fill` #6d5ae6) is the only brand colour: primary buttons, the FAB, the selected tab, selected chips, itinerary legs and day pins.
- Pink has no meaning left in the UI. Any Tailwind `*-pink-*` utility in legacy markup now shows violet (one remap block in style.css).
- The route line is cyan, 6 px, on a dark 10 px casing. An itinerary leg is violet, 4 px. They differ by hue, by lightness in greyscale (luminance 0.53 vs 0.27; pink was 0.25, almost the same as violet) and by width.
- Clusters are neutral (dark fill with a violet ring). The user's location dot stays blue (#3b82f6).

## 3 · State table for every tappable (UX-0-25)

JS sets attributes, CSS draws the states. The rules apply to `.v6-btn`, `.v6-chip`, `.v6-icon-btn`, `.v6-sheet-close`, `.v6-hub-row`, `button.v6-row`, `.v6-linkbtn`, `.v6-seg > button`, `.v6-dchip`, `.v6-switch`, the tab bar, the FAB, and the star / visited / snackbar / toast actions.

| State | Trigger | Look | Not colour alone because | Timing |
|---|---|---|---|---|
| rest | none | token colours | n/a | n/a |
| pressed | `:active` | a lighter overlay one step up over the whole hit area (inset `--state-press`); buttons, chips and icon buttons also scale to 0.97; the tab bar and FAB dim to 0.8 | the size and lightness change | in 100 ms with `--ease-out` |
| hover | `@media (hover:hover)` only | brightness 1.12 | lightness | n/a |
| selected | `aria-pressed` / `aria-selected` / `aria-checked="true"`, `.is-on` | accent edge, `--state-selected-bg` fill, label weight 600; chips that toggle also show ✓ | weight change + check icon | 150 ms |
| focus-visible | keyboard | 2 px `--focus-ring` (#7d869a, 3:1) offset 2 px; 3 px white in Increase Contrast | outline shape | none |
| disabled | `:disabled` / `aria-disabled="true"` | 40 % opacity, desaturated, no press; dashed border in Increase Contrast | lightness (+ dash) | n/a |
| disabled with reason | `aria-disabled="true"` (stays tappable) | as disabled; a tap shows the reason inline or in a toast (DET-43) | text | n/a |
| loading | `s2gBusy(btn, true)` → `aria-busy="true"` + `disabled` | label hidden, width locked, spinner after 300 ms, taps ignored; with Reduce Motion the ring stays still | the spinner shape; screen readers hear "busy" | spinner after 300 ms |
| success / error | caller | ✓ toast (`v6Notify('confirm')`) / inline banner at the source (`s2gBanner`) | icon + text | 200–400 ms |

Switches keep `role="switch"`, `aria-checked`, and the ✓ knob from batch 33.

## 4 · Feedback components (UX-0-15)

| Kind (call `v6Notify(kind, msg, opts)`) | Surface | Duration | Role | Position |
|---|---|---|---|---|
| `confirm` (saved, copied, synced) | dark toast with ✓ | 3 s (+60 ms per character) | status | top, under the header and chips |
| `info` | dark toast | 3 s | status | top |
| `warn` (offline, partial) | dark toast with ⚠ and ✕ | ≥ 6 s | status | top, above dialogs |
| `error` | dark toast with ⓘ and ✕, `opts.retry` → "Try again" | until dismissed | alert | top, above dialogs |
| `undo` | light snackbar with Undo (`s2gUndo`) | 8 s, paused while held; listed in Recent changes | status | bottom, 12 px above the tab bar / sheet footer / keyboard |
| `action` (one next step: Show, Retry, Back to tasks) | light snackbar | 8 s | status | bottom (or `opts.top`) |
| error at the source, still visible later | inline banner `s2gBanner(host, {tone, title, text, action, onDismiss})` → `.v6-inline` | until fixed | alert (error) / status | in the content |
| loading / load failed | `s2gLoadState(el, 'loading' \| 'error', {title, text, retry})`: one skeleton (`.v6-skel`) and one error block | n/a | status / alert | in the content |
| must decide / blocked | `v6Confirm` / `v6Alert` (dialog queue) | until answered | alertdialog | centre |

Rules: one toast and one snackbar visible at a time. Toasts raised under a dialog wait until it closes. Snackbars never cover a sheet's primary button. Reduce Motion fades instead of sliding. The snackbar uses the light surface on purpose: it marks "you can act on this". Toasts are dark.

**One implementation each:** toast = `toast()` in ui_v6.js; snackbar = `snack()` + `s2gUndo` in filter_v6.js; banner = `s2gBanner` + `.v6-inline`; skeleton = `.v6-skel` / `.v6-skel-rows` / `.v6-lskel`, which now share one fill (`--skel-bg`), one pulse (`--skel-dur`) and one Reduce Motion rule; error block = `_s2gLoadState` (aap.js), exposed as `s2gLoadState`.

**Callers not migrated yet (low priority, they already use the right surface):** about 60 direct `v6Toast(…)` / `v6Snack(…)` calls in aap.js, itin_tab_v6.js, trip_form_v6.js and spots_v6.js; about 30 per-screen inline note classes (`.v6-trips-note`, `.v6-noloc-banner`, `.v6-rte-netnote`, `.v6-qa-err`, `.v6-cd-err`, …); the legacy `#hiddenPinsAlertBanner` and `#aiAssistStatusBanner`; and 3 `fa-spinner` uses (smart_search.js ×2, trip_form_v6.js planning card). Move each one to `v6Notify` / `s2gBanner` / `s2gBusy` when that screen is next changed.

## 5 · Increase Contrast and appearance (UX-0-11)

- **Decision (24 Dec 2026):** the app stays dark. There is no light theme for now and no in-app appearance setting. `color-scheme: dark` is set globally (meta tag + `html`).
- `prefers-contrast: more` → an inline script in `<head>` adds `html.s2g-hc` before first paint and follows changes live. One token block then overrides: `--v6-text-2` #d3d8e2 (11.9:1), `--v6-text-3` #bcc3d0 (9.6:1), `--v6-line` #7d869a (4.67:1; was 1.3:1), opaque surface, a lighter accent (#a99dfa, 7.2:1) and a 3 px white focus ring. Every control gets a 1 px outline, selected controls get a 2 px outline, and disabled controls get a dashed outline.
- `forced-colors: active` → controls keep a `ButtonText` border, selected uses `Highlight`, disabled uses `GrayText`, and focus uses `Highlight`.
- To test, add the `s2g-hc` class to `<html>` (that is what the batch 49 screenshots did).
- Known gaps: about 400 hard-coded greys in style.css (e.g. `#222a39` row lines, `#3b4354` on the light snackbar) don't follow the tokens yet. Map tiles can't change.

## 6 · Map overlay slots (UX-B-39, batch 50)

- **Top-left info:** info pill, then the route HUD 8 px under it (portrait 168 px, landscape 112 px).
- **Top-right rail:** layers · fit city · recenter.
- **Bottom lane:** `layoutOverlays()` in ui_v6.js stacks, from the tab bar up: sky spot HUD (full width) → day bar → sky legend → spots pill / first-run card, 8 px apart. The legend gets `is-compact` when stacked. In short landscape the day bar and legend share one row (`body.s2g-lane-pair`). New bottom overlays: add the id to `LANE` instead of giving it a fixed `bottom`.
- **Left column:** + button, satellites and holiday button use `--s2g-lane-base` so they start above the sky spot HUD.
- **Snackbar:** `placeSnack` puts it 8 px above `s2gOverlayLaneTop()` on the map (above sheet footers / keyboard elsewhere).
- **Red light (UX-D-29):** `html.s2g-red` (SVG matrix, red only) while a sky surface shows; filled accents switch to `--v6-accent-fill: #1f1f1f`.
