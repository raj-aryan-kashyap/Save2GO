# Measured foundations (lead reviewer, 12 Dec 2026) — use these numbers, do not re-measure

Method: app served at localhost:8080, rendered in a 390×780 iframe (iPhone-class width), real user data,
POSTs intercepted. Scripted scan of every visible, hit-testable control and text node per screen.
Contrast = WCAG relative luminance vs nearest opaque ancestor background. Static scans over style.css / index.html / *.js.

## Colour tokens (style.css:1633-1648) — contrast, computed
| Text \ background | sheet #121826 | surface #161c28 | app #0b0f17 | chip/line #283044 |
|---|---|---|---|---|
| --v6-text #e6e9ef | 14.58 | 14.03 | 15.77 | 10.82 |
| --v6-text-2 #a3abbb | 7.68 | 7.39 | 8.31 | 5.70 |
| --v6-text-3 #6f788b | **4.00** | **3.85** | **4.32** | **2.97** |
| --v6-accent #8b7cf6 | 5.33 | 5.13 | 5.76 | 3.95 |
| --v6-bad #f87171 | 6.41 | 6.17 | 6.93 | 4.76 |
| Tailwind slate-500 #64748b | **3.73** | **3.59** | **4.03** | **2.76** |
| Tailwind slate-600 #475569 | **2.34** | **2.25** | **2.53** | **1.74** |
| white on accent #8b7cf6 (primary buttons, badges) | **3.33** | | | |
Bold = fails 4.5:1 for text < 18.66 px bold / < 24 px regular.
Legacy markup still uses slate text colours heavily: slate-500 ×112, slate-600 ×67, slate-700 ×27 (index.html + js).

## Live scan results (390 px wide)
- Map tab: 17 visible controls; 9 under 44 px in one dimension: filter chips 32 px tall (Starred 89×32, Choose city 70×32, Landmark 85×32…), weather pill 53×36, currency pill 100×36, bottom tabs 67×42 / 45×42 ("Map" tab hit area 23×42). FAB `#globalFloatingActionPlusButton` 48×48 has **no accessible name**. Bottom-tab labels 11 px slate-500 = 3.87:1 (fail). Avatar badge "9+" white 11 px = 3.93:1 (fail).
- Saved Spots: 29 controls; sort select 73×20; quick chips 30 px tall ("Open today 206" 124×30); rows 352×63-64 (good). Secondary text --v6-text-3 at 12–12.5 px = 3.85–4.31:1 (fails) on every row meta ("Landmark · 10:00–19:00", "Near Conciergerie").
- Itinerary list: "Show all" 51×20, "Plan again" 72×27, "Star trip" 32×32, "New trip" 100×36 with white 13.5 px on accent = 3.33:1 (fail); "Past · 7" 12.5 px 4.31:1.
- Trip form (step 1): 34 of 38 controls under 44 px: Close 32×32, Previous/Next month 32×32, calendar days 46×38.
- Weather sheet: Close 32×32, Today / Tonight's sky segmented 174×32; 23 low-contrast text nodes (labels like "Feels like" text-3 12.5 px = 4.00:1).
- Currency sheet: Close 32×32, amount field 239×36, currency buttons 79×36 / 74×36, swap 34×34, quick amounts €10/€50/€100 49–57×32; "— Euro" slate-500 13 px 3.73:1.
- FAB open: Directions satellite 40×40.
- Text below 11 px: none rendered on the screens scanned, BUT source contains many: Tailwind `text-[9px]` ×117, `text-[8px]` ×62, `text-[7px]` ×11, `text-[8.5px]` ×6, `text-[10px]` ×122; style.css font-size 7–10.5 px in 22 rules; inline 6–10 px in itinerary.js (×10) and map.js (6 px, 9 px). These live in legacy/secondary screens (legacy itinerary timeline, map labels, tasks, settings) not reached by the scan.

## Static checks
- Viewport: `index.html:5` `maximum-scale=1.0, user-scalable=no` — disables pinch-zoom where honoured (WCAG 1.4.4). iOS Safari ignores it; some Android browsers honour it.
- Type is set in px almost everywhere; no `-apple-system-body` / rem-based scale → text does not follow the OS text-size setting (Dynamic Type / Android font scale) in the installed PWA.
- `prefers-reduced-motion`: handled in 6 places (style.css:1387, 1483, 2321, 2741, 3140, 3158; itin_map_v6.js:30). Not covered: map fly-to/setView animations, FAB radial, sheet slide-ins outside those blocks, compass pulse (verify per area).
- No `prefers-contrast`, `prefers-reduced-transparency` or `prefers-color-scheme` handling; app is dark-only (theme-color #0b0f17, index.html:20).
- `:focus-visible` used in only 4 rules; `outline:none/0` in 8 rules → keyboard/switch-control focus mostly invisible.
- `role="dialog"` 12 in index.html (+1 aap.js), `aria-modal` 7 total; 128 `aria-label`s overall.
- Native `alert()` left: trip_form_v6.js:469 fallback only; ui_v6.js:617 replaces window.alert with in-app dialog.

## Correction (17 Dec 2026, skill review)
- Bottom-tab labels: the 3.87:1 above ignores the Tailwind `opacity-50` on inactive tabs (index.html:1114, 1117; V6 resets opacity only on the active tab, style.css:1903). Effective contrast is about 1.9:1. See UX-A-10 in UX_BACKLOG.md.
