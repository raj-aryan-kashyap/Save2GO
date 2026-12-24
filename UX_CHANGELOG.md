# Save2Go — UX changelog (before → after)

Each entry records one shipped UX change: why it was picked, how it was before (with measurements and screenshots), what changed in the code, how it is now, and how it was tested. Backlog items keep their IDs from `UX_BACKLOG.md`, where they are marked ☑ (done) or ◐ (part done) with a **Status** line. Screenshots are in `ux-changes/<date>/`.

How to add an entry: copy the structure below. Capture the "before" evidence **before** touching code. Use the same scan for before and after (method at the end of this file), and bump the service worker version.

---

## 2026-12-24 · Batch 61: parked list closed — decisions, device QA checklist

**Follow-up (r101):** added local-only open counters for the 90-day review — `open_weather`, `open_tonights_sky`, `open_sky_planner`, `toggle_sky_overlay`, `open_currency`, `open_holiday` (aap.js, one line each). Service worker `save2go-v5-r100` → `r101`.

**Release:** no app code change, so no service worker bump (`save2go-v5-r100` stays) · files: `QA_DEVICE_CHECKLIST.md` (new), `UX_BACKLOG.md`, `README.md`, `UX_CHANGELOG.md` · no screenshots (docs only) · no backend change

**Why:** after batches 57–60 built every parked decision that needed code, 39 notes were still open on 29 items, and all of them were either a product call or something the desktop harness can't do (a real phone, the live Apps Script, real people). Leaving them as "come back later" hid what is actually left. Decisions come from `outputs/brief/DECISIONS_PARKED.md` (design/product/QA lead, 24 Dec 2026); every note it covered was used as written, so nothing had to be decided fresh.

### 1 · Parked list: 39 open → 0

| Before (after batch 60) | After (batch 61) |
|---|---|
| 39 open notes on 29 items (Device check 20, Decision 8, Deploy check 4, Half done 3, Research 2, Note 1, Verify 1) | **0 open.** 104 notes on 57 items: **15 Decided** (13 this batch + 2 from batch 59), **28 Tracked** (each names a QA case), **61 Resolved** (37 of them built in batches 57–60) |
| Summary table listed the open notes | "Parked list — closed 24 Dec 2026 (decided, built, or tracked for device QA)": one row per item with Decided / Tracked / Resolved counts |
| ◐ ×8, ☐ ×1 | ◐ → ☑ for UX-0-17, UX-0-21, UX-0-22, UX-A-09, UX-A-27, UX-A-31, UX-A-32, UX-E-33 ("Code complete 24 Dec 2026; device QA tracked in QA_DEVICE_CHECKLIST.md"; UX-A-32 closed by decision). UX-B-35 stays ☐ with "Tracked: QA_DEVICE_CHECKLIST.md §2 (needs a real iPhone)". Totals: ☑ 253 · ◐ 0 · ☐ 1 |

Decided this batch (no code): wind follows Distance units (UX-0-20); no `defer`, icon subset or JS minify, and the Tailwind rebuild note stays, now also in README (UX-0-21, 2 notes); 90-day review on **24 Mar 2027** (UX-0-26, 2 notes); no guest profile (UX-A-32, 3 notes); the blunt trip-link sentence stays (UX-A-37); the empty-map card may return (UX-B-32); no "active layers" chip row (UX-B-39, 2 notes); the light-pollution credit stays (UX-D-26). Two mixed notes were split into a Decided line and a Tracked line (UX-0-21 Lighthouse/timing, UX-B-39 VoiceOver order).

### 2 · New `QA_DEVICE_CHECKLIST.md`

| Section | Cases | Closes |
|---|---|---|
| 1 · After redeploying the Apps Script | 1.1–1.17: console self-check, check_user, Maps links, star/visited reach the Sheet, offline queue, add a spot + no duplicate on retry, edit / remove / restore, Merge into one, rename moves trips + taken name refused, trip tombstones (one and two devices), Delete my profile on a test profile, purge **only on a copy** | UX-E-01, UX-E-28 (×2), UX-E-29; server halves of UX-A-07, A-13, A-30, E-26, F-27, 0-22 |
| 2 · iPhone (installed + Safari) | 2.1–2.22: notch / home indicator, install tip + in-app browsers, Update ready, startup images / cold launch, icon, Dynamic Type (largest + accessibility), keyboard after sheet search, share sheet, Export my data, .ics into iOS Calendar, Messages link opens Safari, long-press drag, location steps (app + Safari), VoiceOver on Trips, day tabs, sheets, map overlays, landscape | UX-A-09, B-35, A-12, A-31, 0-04, C-33, F-12, 0-22, F-38, F-13, F-06, A-27, F-23, B-39, 0-23 |
| 3 · Android (installed + Chrome) | 3.1–3.10: share target, font size, share sheet, location (app + Chrome), long-press, landscape, cold launch + maskable icon, Google Calendar, gesture bar | UX-E-33, 0-04, F-12, A-27, F-06, 0-23, A-31, F-38, B-35 |
| 4 · Windows high contrast | 4.1–4.4 (Night sky + Desert) | UX-0-11 |
| 5 · Performance | 5.1–5.4: Lighthouse mobile 80+, warm < 2 s / cold < 5 s on a mid-range phone, panning with pin labels, < 600 KB first load | UX-0-21, UX-B-34 |
| 6 · User research | 6.1 replace-by-default search (script; pass 5/5 expect replace, ≥ 4/5 without opening the sheet) · 6.2 cold journey walk (script; pass median first trip < 6 min, 0 stuck > 90 s at touchpoint 2–3, no touchpoint < 3) | UX-C-17, UX-0-17 |
| 7 · 90-day usage review, 24 Mar 2027 | Settings › Privacy and data › Usage counts, a table per tool, and a known gap: weather / sky / holiday *opens* aren't counted yet | UX-0-26 |

Each case has steps, expected result, the backlog item / note it closes, and Pass/Fail/Notes columns; an index maps every tracked note to its case.

### 3 · README and backlog

- `README.md`: "Before you deploy" (Apps Script → `APPS_SCRIPT_CHANGES.md`, SW bump, Tailwind, QA → `QA_DEVICE_CHECKLIST.md`) and "Rebuilding tailwind.build.css" (copied from the `index.html` head comment, plus the SW bump and rollback).
- `UX_BACKLOG.md`: "Next usage review: 24 Mar 2027" in the product promise section; batch 61 sentence in Change tracking.

**Tests:** all 15 JS files pass `node -e "new Function(…)"` (no JS changed); backlog re-parsed: 0 open parked notes, 15 Decided / 28 Tracked / 61 Resolved, ☑ 253 · ◐ 0 · ☐ 1; every Tracked line names a case that exists in the checklist. Docs: [QA_DEVICE_CHECKLIST.md](QA_DEVICE_CHECKLIST.md) · [APPS_SCRIPT_CHANGES.md](APPS_SCRIPT_CHANGES.md).

---

## 2026-12-24 · Batch 60: strings from code, next-step nudges, honest location, launch images, overlays off other tabs, slimmer sky places, instant star taps

**Release:** `save2go-v5-r99` → `save2go-v5-r100` · files: aap.js, map.js, ui_v6.js, spots_v6.js, itin_tab_v6.js, style.css, index.html, sw.js, splash/ (12 new PNGs), Save2Go_UI_Strings.xlsx, UX_BACKLOG.md, USER_FLOWS.md · screenshots: `ux-changes/batch-60/` · no backend change · no new Tailwind classes (tailwind.build.css unchanged)

**Why these:** every row marked "60" in DECISIONS_PARKED.md (24 Dec 2026). All were decided; this batch builds them.

### 1 · The strings workbook comes from the code (UX-0-12)

| | Before | After |
|---|---|---|
| Source of truth | hand-kept `Save2Go_UI_Strings.xlsx` (558 rows, "Context / Current / Replacement"), out of date ("Recalculate", "Re-plan trip", "Calibrating Canvas"); 0 code references | the code. The workbook is generated from it: sheet **UI Strings**, first row "Generated from code on 24 Dec 2026 — edit the code, not this file", columns Area/screen · Element · String · File:line |
| Strings listed | 558 (hand-picked) | 1,591: index.html 610 (visible text + aria-label / title / placeholder / alt, comments and scripts skipped); JS 981 (v6Notify / toast / s2gBanner messages, dialog titles and buttons, setAttribute aria-labels, `aria-label=` / `title=` / `placeholder=` in templates, button and row labels in templates, `.textContent =`) across 13 files |
| Old content | — | kept as sheet **Archive** (with a one-line note) |
| How | — | a Python + openpyxl script in the sandbox (not added to the app). Known gaps: strings built in code paths the patterns don't see (e.g. a label returned from a ternary like "Location off") |

Found on the way: index.html:2648 still holds a hidden legacy bubble title "Recalculate Results" (listed in the workbook; not changed here).

### 2 · "Plan a day with these 3 spots" and "Shared by <name>" (UX-0-17)

| | Before | After |
|---|---|---|
| After saving spots | only the first-spot win card | on the **3rd** spot this profile saves in one city on this phone: the tip card (same component as the win, ✕ to close, polite live region, closes after 20 s) says "Plan a day with these 3 spots · You've saved 3 spots in Spain. Save2Go can turn them into a day plan." · **New trip** opens the trip form with that city filled (tested: tfCity = "Spain", Trips tab). Once per city per profile (`s2g_firstrun_v1[user].plan3`; a 4th save shows nothing). Never over the welcome, win or install tip |
| Shared viewer label | "Read-only · shared by link" | "Shared by Sam · read-only" when the link carries a name (`by`); app-made links carry none and none was added (no new personal data in links), so they keep "Read-only · shared by link" |

![after](ux-changes/batch-60/017-after-plan-a-day-3-spots.png)
![after](ux-changes/batch-60/017-after-shared-by-name-read-only.png)

### 3 · °F only where Fahrenheit is the norm (UX-0-20)

| Locale stub | Before | After |
|---|---|---|
| en-US / en-BS / es-PR / en-LR | °F | °F (68°F for 20 °C) |
| en-GB / de-DE / en-CA | °C | °C |
| my-MM | °F (Myanmar was in the list) | °C |
| List | US, LR, MM, BS, BZ, KY, PW, FM, MH, PR, GU, VI, AS, MP | US, BS, BZ, KY, PW, PR, GU, VI, AS, MP, FM, MH, LR (CLDR) |

### 4 · "Location off · Turn on" where position is needed (UX-A-27, parked piece)

| Feature (location blocked: permission "denied" + failing geolocation stubs) | Before | After |
|---|---|---|
| Saved spots, sort Nearest (distances) | "Turn on location to sort by distance. Showing by area for now." + "Turn on location" | "**Location off** · no distances. Showing by area for now." + **Turn on** → batch 14 platform steps (tested: dialog opens) |
| Routes › From my location | "Location is off or not allowed. Type the start as coordinates…" (nothing to tap) | "Location off · type the start as coordinates, e.g. 48.8584, 2.2945, or turn location on." + **Turn on** (steps / ask; fills the start when a fix arrives within 30 s) |
| Recenter (after the first blocked dialog) | "Location is off. Showing Paris." + "How to turn it on" | "Location off · Showing Paris." + **Turn on** |
| Shared logic | per feature | `s2gLocOff` (map.js): label by state, Turn on = the hub's location action (never asked → batch 38 ask, blocked → steps, off → new request) |

![after](ux-changes/batch-60/a27-after-saved-spots-location-off-turn-on.png)
![after](ux-changes/batch-60/a27-after-turn-on-opens-steps.png)

### 5 · iPhone launch images (UX-A-31, parked piece)

| | Before | After |
|---|---|---|
| `apple-touch-startup-image` | none (iOS showed a plain frame before the first paint) | 12 portrait PNGs in `splash/`: 640×1136, 750×1334, 828×1792, 1125×2436, 1170×2532, 1179×2556, 1206×2622, 1242×2208, 1242×2688, 1284×2778, 1290×2796, 1320×2868 — each with an exact `device-width / device-height / -webkit-device-pixel-ratio / portrait` media query (all 12 checked: image size = query × ratio) |
| Look | — | #0b0f17 (manifest / first frame colour), the 72 px rounded mark horizontally centred at the height of html::before and the loader (119 px above the middle), so splash → first frame → loader is one still image |
| Size / SW | — | 13–30 KB each, 293 KB total → not precached in sw.js (iOS copies them at Add to Home Screen) |

![after](ux-changes/batch-60/a31-after-splash-390x844-preview.png)

### 6 · Map overlays only on the Map tab; 360×640 checked (UX-B-39, parked piece)

| | Before | After |
|---|---|---|
| Overlays visible on Saved spots / Trips (route HUD, sky spot HUD, day bar, legend, off-screen chips forced on) | 2 (route HUD at 168 px over the Saved spots header, sky spot HUD over the list) | 0; all back unchanged on Map (CSS `body:not(.v6-tab-map)`, register B-25) |
| Overlap script, 14 combinations, 360×640 | 1/14, 2,227 px² (day + route + sky + HUD + snackbar: snackbar on the route HUD and the recenter button) | **0/14** — while a snackbar needs room, passive lane items step aside in order (spots pill → first-run card → sky legend; faded, not removed) and return when it goes |
| Same, 780×390 (script now also counts the rail buttons) | 6/14 (spots pill under the recenter button, 352–1,540 px²) | **0/14** (pill stops 64 px from the right, like the day bar and legend) |
| Same, 390×780 | 0/14 | 0/14 |
| Active-layers chip row | not built | not built, by decision (clutter; each layer keeps its own off control) |

![before](ux-changes/batch-60/b39-before-route-hud-over-saved-spots.png)
![after](ux-changes/batch-60/b39-after-saved-spots-no-map-overlays.png)
![after](ux-changes/batch-60/b39-after-360x640-all-layers-snack-no-overlap.png)

### 7 · Saved stargazing places store half as much (UX-D-32)

| | Before | After |
|---|---|---|
| Stored per place | 16 days × 24 h hourly (384 slots × 18 fields) | hourly up to sunrise after night 7 (174–176 slots) + one summary per night for nights 8–16 (averages, the night's low, 3 sample hour times for the moon, dark-hours range) on `daily[i].nightSum` |
| 3 places (Matera, Tekapo, Moab), `compass_sg_planner_v1` | 337,171 characters | 168,365 (−50 %) |
| Existing places | — | migrated once on load (`_sgpMigrateSaved`); every write (save, update, background refresh, replace, undo) stores the slim copy; the result in memory stays full until reload |
| Nights 8–16 still render | — | `_sgpNightOf()` turns the summary into 3 night hours: 7-night strip, date picker on night 10 and the 3 saved cards render without errors; scores nights 1–7 identical, nights 8–16 median ±1, max 16 points (low-confidence nights) |

### 8 · Star / visited acknowledged inside the tap (UX-E-37, parked piece)

| (310 rows, tap → 2 rAF) | Before (batch 51) | After |
|---|---|---|
| Tap → first frame with the pop | 33–111 ms, 2 of 9 over 100 ms | **21–36 ms, 9 of 9 under 100 ms** |
| Script in the tap | 17–21 ms | 2–7 ms |
| Order | write queue + compass_cache JSON + location ping + row patch, then paint | button state / aria-pressed / label / icon / row visited look + pop first; the rest after the next frame. A quick second tap reads the visible state (star → unstar in 2 taps: posts Starred, Normal; final Normal) |

### 9 · "Opened in Safari" in the shared viewer (UX-F-13, decision)

| Stub | Before | After |
|---|---|---|
| iPhone Safari, not standalone | no hint | "Opened in Safari — your copy will be saved in Safari. To save it in the Save2Go app, open the app and paste this link." + **Copy link** (toast "Link copied · open Save2Go and paste it") |
| iPhone home-screen app (`navigator.standalone`) / iPhone Chrome (CriOS) / desktop | — | no note |

![after](ux-changes/batch-60/f13-after-ios-safari-viewer-note.png)

**Tests:** `node` syntax check on aap.js, map.js, ui_v6.js, spots_v6.js, itin_tab_v6.js; harness at 390×780 (and 360×640, 780×390): overlays per tab before/after, 14-combination overlap script in 3 sizes, 9 timed star/visited taps + double tap, °F/°C for 8 locale stubs, blocked-location stubs for Nearest / From my location / recenter and Turn on, 3 real Open-Meteo places migrated (bytes, scores, renders), shared-viewer stubs (iOS Safari, standalone, CriOS, desktop, `by` name), 3-spot suggestion and New trip city, 12 startup images vs their media queries; Sheet POSTs intercepted; localStorage restored (36 keys, identical).

---

## 2026-12-24 · Batch 59: 12 px text floor, one bottom feedback slot, sticky Build trip, and four small decisions

**Release:** `save2go-v5-r98` → `save2go-v5-r99` · files: style.css, ui_v6.js, filter_v6.js, aap.js, map.js, itinerary.js, smart_search.js, itin_map_v6.js, planner_v6.js, itin_tab_v6.js, spots_v6.js, trip_form_v6.js, index.html, sw.js, ux-skills/DESIGN_SYSTEM.md, UX_BACKLOG.md · screenshots: `ux-changes/batch-59/` · no backend change · no new Tailwind classes (tailwind.build.css unchanged)

**Why these:** every row marked "59" in DECISIONS_PARKED.md (24 Dec 2026). All were decided; this batch builds them.

### 1 · 12 px floor for legacy text (UX-0-04)

| | Before | After |
|---|---|---|
| Text elements under 12 px, whole DOM after launch (scan below) | 76 (7–11 px: legacy filter sheet, sky spot panel, map weather/currency widgets, filter capsule badges, sync / GPS badges, debug HUD…) | 4 — the allowed exceptions: 3 tab-bar labels + 1 chip count badge, all 11 px |
| Visible text under 12 px on Map, Saved spots, Trips (+ trip day, stop sheet) and the sheets: filters, weather, sky, planner, currency, route, add, hub, settings, trip form (V6 + legacy) | Map 4, every other screen 0 (V6 overrides from batches 49/53 were already ≥ 12) | same 4 on Map (exceptions), 0 elsewhere |
| How | — | one rule at the end of style.css: non-icon elements with `text-[7px]`…`text-[11.5px]` (~350 uses in index.html, aap.js, map.js, itinerary.js, smart_search.js) render at `--fs-xs` (rem, follows text size); icons keep their size. 9 V6 rules moved `--fs-2xs` → `--fs-xs` (search mode, layer dropdown, hourly rain, day-bar side, plan reason, stop time, tags, overview date, suggestion source). 5 legacy rules 8–10 → 12 (badge 11). itinerary.js inline 7.5 / 6 / 9 / 11 px → `calc(12 * var(--fs-u))` |
| Map labels (px) | itinerary map badge 8 px, Leaflet credit 8 px | 11 px (decided exception: canvas / divIcon text can't follow the OS setting; canvas score labels were already 12–15) |
| Clipping | — | no horizontal overflow and no clipped text (scrollWidth > clientWidth on overflow-hidden, non-ellipsis elements) on the 3 tabs and 11 sheets at 390×780 and at 360×640; the only hits are screen-reader-only live regions |

Scan: walk every text node, take its parent's computed `font-size`, skip `.sr-only`, `script`, `option`; "visible" also requires `checkVisibility` and a rect inside the viewport; sheets are scanned whole (scrolled content counted).

### 2 · One bottom feedback slot; remaining callers on v6Notify / s2gBanner / s2gBusy (UX-0-15)

| | Before | After |
|---|---|---|
| Toast position | top, under the header and chips (top 116 px) | the snackbar's slot: 20 px above the tab bar; 12 px above a sheet footer or the keyboard; 8 px above the map overlay lane. With a snackbar showing, the toast stacks 8 px above it (390×780 map: snackbar 576–628, toast 528–568; filter sheet: toast bottom 684, footer top 711; Saved spots: toast bottom 684, tab bar 704) |
| Toast shape | `max-content` width, slid down 8 px | same width and slide as the snackbar (min(420 px, 100vw − 24 px), up 12 px; Reduce Motion fades); stays dark (nothing to act on) |
| Waits for dialogs / pauses on hold | yes / yes — but a toast timing out under a dialog erased the one waiting (found in testing) | yes / yes (held 3.8 s, still on); the waiting toast survives a timeout and shows when the dialog closes |
| Direct calls | 60 `v6Toast(…)` + 31 `v6Snack(…)`, 9 `v6Notify` | 0 + 0, 90 `v6Notify` (same tone and time per call; `opts.ms: 0` still sticky; an action-less "snackbar" is now a toast) |
| Old banners | `#hiddenPinsAlertBanner` (hand-built card), `#aiAssistStatusBanner` (inline-coloured div with emoji), `.v6-trips-note` ×4, `.v6-noloc-banner`, `.v6-rte-netnote`, weather sheet's own error markup | `s2gBanner` / new `s2gBannerHTML` (string form for lists with delegated clicks) / `s2gLoadState`; same text and actions ("Show them", ✕ → mini bubble; "Show trips in all cities" still works by `data-act`); AI error is `role=alert` |
| Spinners | 3 `fa-spinner` (2 smart-search send buttons, trip form planning card) + weather "Trying…" `fa-spin` button | `s2gBusy` + `.s2g-busy-ring`, `.s2g-spin`, `s2gLoadState` retry; still with Reduce Motion |

DESIGN_SYSTEM.md §4 now records the decision (one bottom slot) and the caller counts.

![after](ux-changes/batch-59/0-15-toast-stacked-above-snackbar-bottom-slot.png)
![after](ux-changes/batch-59/0-15-trips-note-as-inline-banner.png)
![after](ux-changes/batch-59/0-15-hidden-pins-banner-s2gBanner.png)

### 3 · Legacy trip form: Build trip stays above the keyboard (UX-0-23)

| | Before | After |
|---|---|---|
| "Build trip" with a 350 px keyboard (visualViewport stubbed to 430 px, name field focused) | 584–628 px, under the keyboard (the form lifted, the button stayed at the end of the scroll) | 362–406 px, stuck to the bottom of the visible sheet (`data-kb-sticky`, batch 52 `s2gKbLift`); disabled look is a solid fill while stuck (50 % opacity let the form show through) |

![after](ux-changes/batch-59/0-23-after-build-trip-sticky-above-keyboard.png)

### 4 · Settings: "Map tiles" row removed (UX-A-13)

| | Before | After |
|---|---|---|
| Settings rows | 16, incl. "Map tiles: Stadia \| CARTO" | 15; the provider credit stays in About › Credits and the map © button; a stored choice is still honoured (map.js unchanged) |

### 5 · Currency: "Your currency" (UX-D-15)

| | Before | After |
|---|---|---|
| FROM label / picker title / button name | "You pay" / "You pay in" / "Change currency you pay in" | "Your currency" / "Your currency" / "Change your currency"; still kept between visits; no Settings row |

![after](ux-changes/batch-59/d-15-currency-your-currency-label.png)

### 6 · "Export to calendar" (UX-F-16)

| | Before | After |
|---|---|---|
| Share and export rows | "Add trip to calendar", "Add this day to calendar" | "Export to calendar", "Export this day to calendar" |
| Day menu | "Share or add to calendar" | "Share or export to calendar" |
| Other copy | calendar toast "… — open it to add them"; Privacy "add your trip to your calendar" | "… — open it in your calendar app"; "use Share and export › Export to calendar". "Add" now only means adding stops |

### 7 · Trip draft and "Remove data from this phone" (UX-F-29)

| | Before | After |
|---|---|---|
| Remove data from this phone | `localStorage.clear()` — but an opened New trip form re-saved `s2g_trip_draft_<user>` on `pagehide` during the reload (reproduced: draft back after pagehide) | wipe flag stops the save, draft keys removed explicitly, then clear (stubbed clear: draft gone) |
| Delete my profile (batch 58) | already removed `s2g_trip_draft_<slug>`; but the pagehide save would then write `s2g_trip_draft_guest` (currentUser set to null first) | verified removed (test profile "ZZ test") and the same flag blocks the guest write |
| Plain Log out | keeps the draft | unchanged (keeps it; per-profile key) |

**Tests:** harness at 390×780 and 360×640, fresh boot after every change; `node` syntax check on all 11 touched JS files; 0 page errors; 0 Sheet POSTs; no destructive dialog confirmed (wipe paths were run with `localStorage.clear` stubbed, the profile clear on a fake profile); localStorage restored from the snapshot (`[true, 36]`), tab closed.

---

## 2026-12-24 · Batch 58: client half of the batch 57 script (trip tombstones, Delete my profile, Merge into one, purge counts)

**Release:** `save2go-v5-r97` → `save2go-v5-r98` · files: itin_tab_v6.js, itinerary.js, aap.js, spots_v6.js, index.html, style.css, sw.js, UX_BACKLOG.md, USER_FLOWS.md · screenshots: `ux-changes/batch-58/`

**Why these:** the client rows marked "57/58" and "58" in DECISIONS_PARKED.md. Every change falls back cleanly while the old Apps Script is still deployed (no tombstones → today's behaviour; unknown action → "Not available yet"). Nothing real was deleted, renamed, purged or merged: all POSTs were intercepted and answered by stubs.

### 1 · Trips deleted on another device stay deleted (UX-F-27, UX-F-35, register I-06)

| | Before | After |
|---|---|---|
| Trip deleted on phone A, still on phone B | B kept it and its next save brought it back online | after each load, B drops it if B's last edit (`updatedAt`) is older than the tombstone (`get_itineraries&tombstones=1`) |
| Where it goes | — | Recently deleted, row says "deleted on another device 23 Dec · kept 7 more days"; Restore re-uploads it (clears `deleted_at`); snackbar "“Test_1” was deleted on another device · it's in Recently deleted · Show" |
| Edited on B after the delete | — | kept; card and trip banner: "Deleted on another device · Keep it / Remove" (44 px buttons) with both times; its queued save waits for the answer (flush sent 0 POSTs); Keep it → one `save`; Remove → normal delete with Undo + Recently deleted |
| Old script (plain array) / failed load | — | `s2gTripTombstones = null` → nothing dropped (9 of 9 trips kept, tested both) |

![after](ux-changes/batch-58/after_trip_card_deleted_elsewhere.png)
![after](ux-changes/batch-58/after_trip_banner_keep_remove.png)
![after](ux-changes/batch-58/after_recently_deleted_other_device.png)

### 2 · Delete my profile (UX-0-22)

| | Before | After |
|---|---|---|
| Removing a profile | only "Remove data from this phone"; trips and the name stayed in the Sheet | Privacy and data › "Delete my profile…" |
| Step 1 | — | what is deleted (this profile's 9 trips online and here, the name, its filters/searches/drafts/choices/usage counts) and what stays (shared spots, other profiles) + "Export my data" (opens the export sheet) + Continue |
| Step 2 | — | type the profile name (trimmed, case-insensitive; "Ary" keeps Delete disabled) → `delete_my_profile` {user, confirm_name} as a readable cors request |
| Success (stub `trips_deleted: 9`) | — | removes only this profile's keys (`compass_itins_`, `v6_itin_pending_`, `compass_itin_sync_`, `s2g_filters_`, saved searches, `s2g_trip_draft_`, `s2g_trip_prefs_`, `s2g_metrics_` …, its entries in trash/backups/tombstone questions/first-run/resume/pending profile/device list/name cache, `compass_user`) → landing, then "Deleted Aryan · 9 trips removed online. Saved spots stay."; another profile's trips and draft untouched |
| Failure / no reply | — | "The Sheet couldn’t delete your profile. Nothing on this phone was deleted." / "Couldn’t reach the Sheet…" + Try again (a repeat is harmless) |
| Offline | — | "Needs a connection. Nothing was deleted." (0 POSTs) |
| Old script ("Invalid Action Key", no `api`) | — | "Not available yet — the Sheet needs an update. Nothing was deleted." button disabled, localStorage unchanged |

![after](ux-changes/batch-58/after_delete_profile_step1.png)
![after](ux-changes/batch-58/after_delete_profile_old_script.png)
![after](ux-changes/batch-58/after_delete_profile_failure.png)
![after](ux-changes/batch-58/after_delete_profile_landing.png)

### 3 · Merge into one (UX-E-16)

| | Before | After |
|---|---|---|
| Spot saved 2–6 times | "Saved 3 times · Show all" listed each save; the extra copies could only be removed one card at a time | "Merge into one" (44 px) under the open group → sheet "Which save do you want to keep?" (radios, default starred/visited/most detailed) → Keep this one |
| What happens | — | the other saves go through the batch 56/57 soft remove: hidden now, Recently removed for 7 days, `remove_spot` (with `user`) sent only after 10 s; one snackbar "Merged Sainte-Chapelle into one · 2 copies removed · Undo" (s2gUndo) |
| Tested | — | Undo inside the window → both back, 0 POSTs; without Undo → 2 `remove_spot` after 11 s, then Restore → 2 `restore_spot` (stubbed) |

![after](ux-changes/batch-58/after_twins_merge_button.png)
![after](ux-changes/batch-58/after_merge_sheet.png)
![after](ux-changes/batch-58/after_merge_undo_snack.png)

### 4 · Purge and rename checked (UX-A-13, UX-A-30)

| | Before | After |
|---|---|---|
| Admin purge (stubbed, never run for real) | — | sends `confirm:"PURGE"`; new reply → "412 history rows deleted. Profiles kept: 7. Spots and trips weren’t touched."; old reply → old wording; wrong password / no connection stay inline (unchanged since batch 57) |
| Rename (stubbed `trips_moved: 3`) | — | "Renamed to ARYAN · 3 trips moved" (unchanged since batch 57) |

**Tests:** harness at 390 px with stubbed Sheet replies (new script, old script / unknown action, failure, offline) for every flow; `node` syntax check on aap.js, itin_tab_v6.js, itinerary.js, spots_v6.js; localStorage restored from the start snapshot after the profile-deletion tests ([true, 36]).

---

## 2026-12-24 · Batch 57: Apps Script fixes (check_user, safe rename, client_id, Maps links, tombstones, purge) + client wiring

**Release:** `save2go-v5-r96` → `save2go-v5-r97` · files: google_sheet_appscript.gs.txt (**redeploy needed**, v3.6.0), APPS_SCRIPT_CHANGES.md (new), aap.js, spots_v6.js, itinerary.js, map.js, style.css, sw.js, UX_BACKLOG.md · screenshots + script tests: `ux-changes/batch-57/`

**Why these:** the server halves of the parked decisions (DECISIONS_PARKED.md rows "57" and "57/58"). Every change is backward-compatible: new columns are added at the right end of row 1 only when first needed, old replies keep their shape, and the app falls back when the old script is still deployed (unknown action, missing fields, no `api` in the reply). Every new reply carries `api: 57`; the app remembers it in `s2g_server_v`.

### 1 · One name, not the list (UX-A-07, UX-A-21)

| | Before | After |
|---|---|---|
| Server | only `get_users` (every profile name to anyone with the URL) | `check_user` (GET or POST) → `{exists, name}` for one name, trimmed, case-insensitive; `get_users` kept for old apps |
| App launch | `get_users` on every launch | one `check_user` probe; with the new script no list download (GETs at boot: `check_user`, spot list, `get_itineraries`) |
| Use another profile / offline profile sync / new name | `get_users` + local search | `check_user` (`via: check_user`); old script → `get_users` (`via: get_users`), tested both |
| Typing a new name | checked against the cached list | also checked by `check_user` 450 ms after typing stops; "maya" → "Sign in as Maya", Create disabled |
| Queued profile whose name now exists (A-21) | treated as ours | same, but only when this phone's queue marker says it was attempted; otherwise "Pick a new profile name" (both cases tested) |

### 2 · Safe rename (UX-A-30)

| | Before | After |
|---|---|---|
| Taken new name | overwrote anyway | `code: name_taken`, nothing changed; the sheet says so |
| Old name missing | appended the new name | `code: not_found`, nothing created |
| Trips | stayed under the old name | ItineraryVault rows move (tombstones too; duplicate trip id keeps the newer copy) → `trips_moved` |
| App message | "Renamed to X. N trips saved online under the new name." | "Renamed to X · N trips moved" (old script → old message) |

### 3 · No duplicate rows on retry; who added it (UX-E-26, UX-E-29, UX-E-28)

| | Before | After |
|---|---|---|
| `append_new_spot` | `client_id` ignored; a retry after a lost reply added a 2nd row | stored in a new `client_id` column; a repeat returns the same `id` with `duplicate: true` (mock: 4 rows stay 4) |
| `ai_assist_write` | Try again could add every spot again | per-spot `client_id`, same across retries; repeats skipped (`items: [{id, client_id, duplicate}]`) |
| Who added | not stored | `added_by` column = the app's `user`; spot card fact "Added by Maya" / "Added by you", hidden when unknown |
| AI timeout copy | "Check Saved spots before you try again" | with the new script: "Trying again is safe…" |

![after](ux-changes/batch-57/after_spot_card_added_by.png)

### 4 · Replies matched to the queued change (UX-E-01, register I-13)

| | Before | After |
|---|---|---|
| Star / visited / edit / remove / restore | `{result}` only; any success cleared the queue entry | each request sends `client_id` + `user`; the script echoes `{result, id, client_id}`; a reply naming a different id → "Not saved" with Retry (tested: wrong echo → `failed`, flush → `sent`, queue empty) |
| `remove_spot` | `removed_by` = `user` or "Unknown Explorer" | the profile the app sent; Recently removed says "removed by you 24 Dec" (or the other profile's name) |

![after](ux-changes/batch-57/after_recently_removed_by.png)

### 5 · Maps links were dropped (UX-E-28 bug)

| | Before | After |
|---|---|---|
| Spot list | `maps_url: ""` for all 683 spots (header key is `mapsurl`, code asked for `maps_url`) | both keys read; `parsed_query` same fix |
| New spots | link never written (same bug in `append_new_spot`), onEdit coordinate trigger never ran | written as `mapsurl`; trigger finds the column |
| Open in Maps | opened any string | only http(s) links; else the coordinates; else "No map location saved" (tested: `javascript:` link → coordinates; empty → disabled) |

### 6 · Trip delete tombstones (UX-F-27 / UX-F-35, server half)

| | Before | After |
|---|---|---|
| Delete | row removed, so another phone's copy came back | row kept with `deleted_at`, data cleared; a later save (Restore) clears it |
| `get_itineraries` | array | same array; with `&tombstones=1` → `{itineraries, tombstones:[{id, deleted_at}]}`; the app reads both shapes and keeps `window.s2gTripTombstones` (dropping trips: batch 58) |

### 7 · Purge and delete my profile (UX-A-13, UX-0-22, server half)

| | Before | After |
|---|---|---|
| Admin purge | password only; deleted History **and every profile** | needs `confirm:"PURGE"` + password; History only; reply `history_rows_deleted`, `users_kept`; the app sends PURGE and shows the counts |
| Delete my profile | not possible | `delete_my_profile` (user + typed name): that profile's trips + registry row only, never spots → `trips_deleted`, `profile_deleted` (button: batch 58) |

**Tests:** server — Node mock of SpreadsheetApp/LockService (`ux-changes/batch-57/apps_script_mock_test.js`): 34/34 pass (log alongside). Client — harness with stubbed script replies in three modes: new format (check_user, echoes, tombstones), old format (no `api`, check_user answered with the spot list → get_users fallback, echo-less success accepted), unknown action (`Invalid Action Key` → edits stay "needs script"). POSTs intercepted, no real Sheet reads or writes. Rename and purge were checked in the mock and by code review, not run in the UI (safety rule: no confirming rename/purge). `node` syntax check on every JS file touched. localStorage restored (36 keys, identical).

---

## 2026-12-24 · Batch 56: edit and remove spots, shared links without a profile, "updated from another device"

**Release:** `save2go-v5-r95` → `save2go-v5-r96` · files: aap.js, spots_v6.js, ui_v6.js, filter_v6.js, itin_tab_v6.js, index.html, style.css, sw.js, google_sheet_appscript.gs.txt (**redeploy needed**), UX_BACKLOG.md, USER_FLOWS.md · screenshots: `ux-changes/batch-56/`

**Why these three:** the last open backlog items that can be built without a real device. E-28 was the only way to fix a mistake in the shared Sheet (High); F-13 was a dead end for everyone receiving a trip link; F-35 silently threw away a phone's edits.

### 1 · Fix or remove a spot (UX-E-28)

| | Before | After |
|---|---|---|
| Edit a spot | Not possible in the app (open the Google Sheet) | Spot card › Details › "Edit details": the Add sheet in edit mode (title "Edit spot", button "Save changes", same fields and validation; paste box, AI switch and star hidden; a link already shared with another spot isn't flagged again). Only changed fields are sent: renaming sent `update_spot {spot_name}` only. Undo restores the old values (1 POST with the old name) |
| Remove a spot | Not possible | "Remove from list" (44 px, red text, no dialog): hidden at once, "Removed Bibliothèque nationale de France · still a stop in Day 1 of Test_3 · Undo" (10 s). 0 POSTs during the window; Undo inside it sent nothing; `remove_spot` sent after 11 s |
| Way back | none | Saved spots › "Recently removed · 1" (7 days on this phone) → Restore → `restore_spot`, "… is back in your list". Recent changes lists "Added X" after a save (undo an add) |
| Server reply | n/a | cors + text/plain, reply read. Success → queue cleared. "Invalid Action Key" (old script) → kept in `s2g_spot_edits`, row "Will sync after the Sheet is updated", header "1 change waits for the Sheet update", one warning toast; survived a sync and a reload and was re-sent. Server error → "Changes not sent" + "Kept on this phone · Retry" (Retry → sent, line gone) |
| Apps Script | `update_status`, `toggle_priority`, `append_new_spot`, `ai_assist_write` only | + `update_spot` (whitelist: city, name, category, notes, links; coordinates only with `set_location`, cleared only with `clear_location`), `remove_spot` / `restore_spot` (marker columns `removed_at` / `removed_by`, added on first use; the row is never deleted or moved; marked rows are left out of the list), `append_new_spot` returns `id`. History logs every change |

![after](ux-changes/batch-56/e28-after-card-manage.png) ![after](ux-changes/batch-56/e28-after-edit-sheet.png) ![after](ux-changes/batch-56/e28-after-row-needs-sheet-update.png) ![after](ux-changes/batch-56/e28-after-removed-undo.png) ![after](ux-changes/batch-56/e28-after-recently-removed.png)

**You must redeploy the Apps Script** (Deploy › Manage deployments › Edit › New version). Until then edits and removals stay on each phone, marked "Will sync after the Sheet is updated", and are sent on the next launch or sync after the redeploy. Found while testing: the script reads header `maps_url` but header keys lose their `_`, so the app never receives Maps links (parked, not changed).

### 2 · Shared trip links for people with no profile (UX-F-13)

| | Before | After |
|---|---|---|
| Viewer with no profile | Trip list over the profile screen; no map; no read-only label | Same place, plus a 168 px map (numbered pins, route line) and "Read-only · shared by link · Notes and booking codes aren't included" |
| Save a copy, no profile | Toast "Pick your profile first, then open the link again" (dead end) | Inline "Choose who this copy is for": this phone's profiles (1 button: Aryan) or a new name; "Z" → "Add a name of at least 2 letters"; another person's name → "That name is already used by someone" (no other profile's trips can be opened) |
| After choosing | n/a | Copy saved and opened, "Saved to Aryan's trips", link not needed again. New name: `register_new_user` + `sync_itinerary`; that profile's list holds only the copy (the no-profile trip list in memory is replaced first) |
| Errors | One message for a bad link and for a browser without DecompressionStream | "This link looks incomplete…" vs "This browser can't open shared trips… · Copy link" |

![before](ux-changes/batch-56/f13-before-viewer-no-profile.png) ![after](ux-changes/batch-56/f13-after-viewer-readonly-map.png) ![after](ux-changes/batch-56/f13-after-choose-who.png) ![after](ux-changes/batch-56/f13-after-copy-opened.png)

### 3 · When another device's version replaces yours (UX-F-35)

| | Before | After |
|---|---|---|
| Newer cloud copy, no local edits | Replaced silently | Replaced, this phone's version kept (`s2g_trip_backups_v1`: last 3 per trip, 7 days, ≤ 150 KB each, ≤ 400 KB total) |
| Newer cloud copy, local edits waiting | 4.5 s toast, edits gone | Same backup + "Your unsynced changes on this phone were replaced" |
| What is shown | nothing / toast | Persistent note in the trip: "Updated from another device · 2 stops moved, 1 added · Other device: 24 Dec, 12:19 pm · this phone: 12:09 pm · View changes · Keep mine · ✕"; a snackbar only if the trip is open; same content → no note |
| View changes | n/a | Sheet: "Champ de Mars · Day 1 9:00 am → Day 2 3:00 pm (Moved)", "Added on the tablet (Added on the other device)" |
| Keep mine | n/a | Day 1 back to 7 stops, 1 `sync_itinerary`, `updatedAt` newer than the other copy (even with a fast clock elsewhere); Undo → 6 stops again |

![first try: buttons squeezed the text, fixed](ux-changes/batch-56/f35-first-try-note-squeezed.png) ![after](ux-changes/batch-56/f35-after-note.png) ![after](ux-changes/batch-56/f35-after-view-changes.png)

**Tests:** `node` syntax check on every JS file touched and on the Apps Script file. Harness (390×780 iframe, Sheet POSTs stubbed: success / "Invalid Action Key" / "Row not found."; no real spot was changed): edit, Undo, needs-script, failed + Retry, reload persistence, remove + Undo (0 POSTs), remove → POST after 11 s, Recently removed → Restore, undo an add; shared link with `compass_user` hidden inside the iframe only (existing profile, new name, short name, taken name, old-browser message); a different server copy injected into `get_itineraries` (note, View changes, Keep mine, Undo). localStorage restored ([true, 36]), tab closed.

## 2026-12-24 · Batch 55: profiles on this phone, honest rename, no fake notifications, local usage counts

**Release:** `save2go-v5-r94` → `save2go-v5-r95` · files: aap.js, ui_v6.js, filter_v6.js, index.html, style.css, sw.js, notification.js (header note only), UX_BACKLOG.md · screenshots: `ux-changes/batch-55/` · no backend change (Apps Script changes listed below are recommended, not made)

**Why these four:** they are among the last open items and all four are about trust: who can see whose name, what Rename really does, a feature that was promised in code but never delivered, and a way to check every "Measure" line without sending anything off the phone. Decisions were made as designer/UX/QA and are reversible.

### 1 · Profiles on this phone instead of every profile (UX-A-07)

| | Before | After |
|---|---|---|
| Landing list | "Continue as" + **every profile on the server** (4 names in the harness: Aryan, Raj, Rahhh, Alankrita), one tap opens any of them | "Profiles on this phone": only profiles signed in, created or switched to here (`s2g_device_profiles`, most recent first, max 12) — **1** name in the harness. Seeded once from what the phone already holds (signed-in profile + names whose trip/filter keys exist here) |
| Another person's profile | pick it from the list | "Use another profile" → type the exact name → one `get_users` check (trimmed, case-insensitive) → "“Raj” found. Sign in as Raj?" · Sign in / Different name. No match: "No profile is called “zzqx”. Check the spelling, or create a new profile." Failure: "Couldn't check that name right now…". Offline: "You're offline. Connect to find another profile. Profiles on this phone still work." Only the match is ever shown |
| Typing a taken name in Create | "That name is taken. Pick it above or try another." (it pointed at the list) | "That name is already a profile. Pick another name, or sign in to it: **Sign in as Raj**" (the typed name doubles as the lookup, 3 steps on a new phone) |
| Hidden selects in the DOM | every server name as `<option>` | this phone's profiles only (`_fillUserDropdowns`); the full list stays in memory for duplicate checks |
| Profile › Switch profile | every server profile | this phone's profiles + the same "Use another profile" panel |
| Disclosure | "No password needed." / Privacy: "Anyone with the app link can pick your profile…" | Landing: "Profiles aren't password protected: anyone who knows your profile name can open your trips." Privacy: "The start screen lists only profiles used on this phone, but anyone who types your exact profile name can open your trips." |
| Kept | — | Create profile (batch 13 busy guard, batch 23 offline queue and 2-character names), Log out keeps the device list, "Remove data from this phone" clears it. No passwords or PINs added |

![before](ux-changes/batch-55/a07-before-landing-all-profiles.png) ![after](ux-changes/batch-55/a07-after-landing-this-phone-plus-lookup.png)

Still open (server): `get_users` returns every name to anyone who calls the script URL. Recommended Apps Script change: a `check_user?name=` action that returns only `{ exists, name }`, then the client stops calling `get_users`.

### 2 · Notifications: absent, and said so (UX-A-22)

| | Before | After |
|---|---|---|
| What was found | `notification.js` (proximity, 5 h/3 h/1 h/30 min schedule, lateness) is **never loaded** (no `<script>` in index.html, `initNotifications` never called); it would poll every 60 s only while a tab is alive and call `Notification.requestPermission()` at init; sw.js has **no** `push` / `notificationclick` handler and there is no push subscription or server. No Settings row, toggle or prompt exists. Real reminders today: the trip calendar export (UX-F-38, 2 alarms a day) | unchanged code path (still not loaded); file kept with a header that says so and how to revive it honestly ("Reminders while Save2Go is open", opt-in after a timed stop, no emoji) |
| Service worker | precached `./notification.js` | removed from `SHELL_ASSETS` |
| Permission prompts on a fresh boot (harness spy on `Notification.requestPermission`) | 0 | **0**; `typeof initNotifications` = undefined |
| UI promise | none, but nothing said reminders don't exist | Privacy and data row "Notifications: Save2Go doesn't send notifications and never asks for permission to. For trip reminders, add your trip to your calendar."; not-doing list #8 in UX_BACKLOG.md |

![after](ux-changes/batch-55/a22-after-privacy-no-notifications.png)

### 3 · Rename profile, honest and safe (UX-A-30)

What the server's `rename_user` really does: overwrites the name in the **RegisteredUsers** row (appends it if the old name isn't found) and logs it. It does **not** move **ItineraryVault** rows (trips are stored per exact user name and `get_itineraries` matches exactly) and doesn't check that the new name is free. Spots aren't per profile.

| | Before | After |
|---|---|---|
| Confirm copy | `"Aryan" will become "Aryan Test" on every device.` (not true for trips) | Sheet "Rename profile": What changes — "Your name in the profile list becomes “Aryan Test”." · "Your 9 trips on this phone move to “Aryan Test” and are saved online again under that name." What stays the same — "Saved spots aren't tied to a profile…" · "Trips already saved online under “Aryan” stay there as a copy. Another phone signed in as “Aryan” keeps seeing them until you pick “Aryan Test” there." Rename stays disabled until "Aryan Test" is typed |
| Checks before | cached list only | offline → "Renaming needs a connection. Your name is still Aryan…" (never queued); unsynced trip changes → "Sync your N trip changes first…"; profile still waiting to go online → blocked; fresh `get_users` → "“Raj” is already a profile. Pick another name." |
| Request | cors POST, reply ignored, `catch` only logged, local rename always ran; sent the phone hardware string | cors POST with a text/plain body (`{action:'rename_user', old_name, new_name}`, no device string), 15 s timeout, **only `{result:"success"}` counts** |
| Failure (harness reply `{}`) | name changed locally anyway | name stays "Aryan", error toast "Couldn't rename. Your name is still Aryan." with Try again; button becomes "Try again" |
| Success (stubbed reply) | itins + sync keys moved; queue and smart-search keys left behind (register A-17) | keys moved: trips, trip queue, per-profile filters, custom searches, active search, search cache, dropped searches, usage counts; device list updated; **9 `sync_itinerary` saves under "Aryan Test"** (captured by the harness, not sent); toast "Renamed to Aryan Test. 9 trips saved online under the new name." |
| Case-only rename ("aryan" → "Aryan") | refused ("That's already your name") | allowed; keys are not moved onto themselves |

![after](ux-changes/batch-55/a30-after-confirm-what-changes.png) ![after](ux-changes/batch-55/a30-after-failure-name-kept-retry.png) ![after](ux-changes/batch-55/a30-after-success-stub-avatar-AT.png)

Needed Apps Script change (not made; redeploy required): in `rename_user`, (1) refuse when `new_name` already exists (case-insensitive, other row) and return `{result:'error', error:'taken'}`; (2) don't append when `old_name` isn't found — return an error; (3) update column A of every **ItineraryVault** row whose user equals `old_name` and return `{result:'success', trips_moved:N}`. Until then the old rows stay online under the old name, and a new profile created with the old name would see them.

### 4 · Usage counts on this phone (UX-0-19)

| | Before | After |
|---|---|---|
| Measurement | none (one stray `s2g_undo_stats` key, global) | `s2gMetrics.count(name)` in aap.js: named counters only (`[a-z0-9_]`, no places, text or coordinates), **no network code**; one key per profile `s2g_metrics_<profile>`; cap **60 names / 4 KB** (harness: 70 names tried → 60 kept, 985 bytes); try/catch so private mode or full storage never breaks the app |
| Where people see it | — | Settings › Privacy and data › "Usage counts on this phone": first opened, time to first spot, time to first trip (batch 48 journey), then each count in plain words; "Clear usage counts" with Undo |
| Export my data | spots, trips, saved searches | + `usage_counts` (counts + journey timestamps) |
| Lifecycle | — | Log out keeps it; "Remove data from this phone" clears it; rename moves it |
| Measure lines wired | 0 | UX-0-16 / UX-0-17 (first open → first spot → first trip, from `s2g_journey_v1`), UX-0-07 / UX-E-15 (`undo_shown` / `undo_tapped`, now per profile), UX-0-15 (`msg_confirm` / `msg_info` / `msg_warn` / `msg_error`), UX-D-15 (`cd_chip_taps` vs `cd_picker_opens`), UX-D-05 (`wx_cold_fail` vs `wx_retry_ok`), UX-C-15 (`ai_search_run`, `ai_search_fail_shown`, `ai_retry_tap`, `ai_retry_ok`), UX-C-17 (`search_replace` vs `search_keep_both`), UX-B-05 (`route_sheet_open`), UX-D-33 (`sky_share`), UX-A-07 / UX-A-30 (`profile_lookup`, `profile_rename_ok` / `_fail`) |

![after](ux-changes/batch-55/019-after-privacy-usage-counts.png)

**Tests:** `node -e new Function(...)` on aap.js, ui_v6.js, filter_v6.js, sw.js. Harness (390×780 iframe, POSTs intercepted): landing with `compass_user` removed lists 1 profile (was 4) and the hidden select holds 1 name; lookup "  zzqx " → not found, "raj"/"RAJ " → "Raj" found and Sign in passes "Raj" to the login path (stubbed, no real sign-in), blocked script → "Couldn't check…"; Create with "raj" → "Sign in as Raj", Create disabled. Profile sheet lists 1 profile + "Use another profile". Rename: offline blocked, "Raj" taken, "aryan" allowed, "Aryan" blocked, confirm sheet text + typed gate, harness `{}` reply → name kept + Try again, stubbed success → 1 `rename_user` + 9 `sync_itinerary` under the new name, keys and counts moved. Notifications: `requestPermission` spy 0 calls, script not present. Metrics: currency picker, v6Notify, route sheet, weather cold fail (open-meteo/7timer blocked) → Try again → `wx_cold_fail` 1 / `wx_retry_ok` 1; 70-name cap → 60; Clear → Undo restores; export JSON includes `usage_counts`; 0 extra requests from metrics. The AI retry, Keep both, chip, share and lookup/rename counters are wired but were not each triggered in the harness (search_replace and cd_chip_taps were counted by direct call). localStorage restored (`[true, 36]`), tab closed.

## 2026-12-24 · Batch 54: load budget (Tailwind runtime out) and four cleanups

**Release:** `save2go-v5-r93` → `save2go-v5-r94` · files: index.html, tailwind.build.css (new), sw.js, aap.js, map.js, smart_search.js, style.css · screenshots: `ux-changes/batch-54/` · no backend change

**Why these five:** UX-0-21 is the last open item: the Tailwind Play CDN was the biggest render-blocking third-party script on every cold start and update. The four parked pieces were small, safe remainders (admin dialog, currency header race, last Title Case label, a stale SW cache entry).

### 1 · Load budget: precompiled Tailwind instead of the runtime (UX-0-21, part done)

| | Before | After |
|---|---|---|
| Tailwind | `<script src="https://cdn.tailwindcss.com">` (v3.4.17): **407 KB** script, **127 KB** transferred, render-blocking, builds CSS in the page at run time | `tailwind.build.css` (same v3.4.17, built once from index.html + every .js, minified): **51 KB**, **9 KB** gzip, linked last in `<head>` (where the runtime injected its `<style>`, so cascade order is unchanged), precached in sw.js |
| Requests on boot (harness) | 33 resources, 14 scripts | 32 resources, 13 scripts; **0** requests to cdn.tailwindcss.com |
| Third-party bytes before first paint | Tailwind 127 KB + Leaflet 148 KB JS / 15 KB CSS + Font Awesome 102 KB CSS (+ 150 / 110 / 24 KB fonts) | Tailwind gone (−127 KB transferred, −407 KB parsed JS); the rest unchanged |
| Harness timing (local, warm, unthrottled; 3 runs) | window `load` 478–521 ms; launch loader gone 1,530–1,593 ms | `load` 156–215 ms; loader gone 1,125–1,142 ms |
| Computed styles, 9 screens (Map, Saved spots, Trips, Settings, Filters, Weather, Currency, Profile, New trip), 27 properties each | — | **3,126 elements compared, 81 differ, all 81 are Leaflet tile/pane `transform` (map position)**; the same 81-ish appear CDN-vs-CDN (baseline noise 9–18 per screen). Snackbar + toast checked separately: identical |
| Screenshots, 8 screens before/after | — | pixel diff: **0 pixels** differ by more than 16/255 on 7 screens (header JPEG noise only); map differs only by tiles |
| Dynamic classes | — | grep found no class names composed at run time (`bg-${…}`, `'text-' + x`), so no safelist was needed. **Adding a new Tailwind class now needs a rebuild** (steps in the index.html `<head>` comment) |
| `defer` on scripts | 12 sync scripts | **not changed, on purpose**: 12 modules use `if (document.readyState === 'loading') addEventListener('DOMContentLoaded', init) else init()`. With `defer`, readyState is already "interactive", so `init()` would run before later scripts exist (map.js init before ui_v6.js), and two guards have no `else` (aap.js `s2gFillCredits`, ui_v6.js `init`) and would never run. Leaflet left as is |
| Font Awesome | full 6.4.2 kit | **listed, not subset**: 191 icon names in code, and 10 places build names at run time (`fa-${…}` in aap.js, filter_v6.js, itin_tab_v6.js, itinerary.js, spots_v6.js), so a subset would need a hand-made safelist and a check of every icon. Saving if done: ~102 KB CSS + ~280 KB fonts → ~15–25 KB |

Left for later (why part done): Font Awesome subset, `defer` (needs the readyState guards rewritten first), JS minify step, Lighthouse / real-phone "Fast 3G" timing, tile preconnect.

![before](ux-changes/batch-54/before-cdn-saved-spots.png) ![after](ux-changes/batch-54/after-build-saved-spots.png) ![after](ux-changes/batch-54/after-build-filters.png) ![after](ux-changes/batch-54/after-build-trip-form.png)

### 2 · Wrong admin password keeps the dialog open (UX-A-13, parked piece)

| | Before | After |
|---|---|---|
| Wrong password | dialog **and** Settings closed, then a separate "Wrong password" modal | dialog and Settings stay open; inline error "That password isn't right. Nothing was deleted. Check it and try again." (`role="alert"`), field `aria-invalid`, focused and selected for retyping |
| No connection | dialog closed + "Couldn't connect" modal | same inline pattern: "Couldn't reach the server. Nothing was deleted. …" |
| Blank | "Password cannot be blank." | "Enter the admin password." |
| Error text | 10 px, 80 % red | 12 px token, full red, red field border |
| Enter key | did nothing | submits (`enterkeyhint="go"`) |

Tested with an obviously fake value and a mocked `auth_failed` reply: only the intercepted attempts were captured (1 per submit, never sent); no purge ran. ![after](ux-changes/batch-54/after-wrong-admin-password-inline.png)

### 3 · Currency header can't be overwritten by a late lookup (UX-D-15, bug check)

| | Before | After |
|---|---|---|
| Repro: open currency (Paris trip, place lookup slowed to 1.5 s), then `_populateCurrencyDrawerContent('JP','Tokyo')` | header "Japan — Japanese Yen", then **"France — Euro"** when the Paris lookup landed (converter still "To Japanese Yen") | stays "Japan — Japanese Yen" |
| Mechanism | none | `_cdPopSeq`: every render takes a number; the city / GPS lookup and the FX rate are ignored if a newer render happened |

### 4 · Last Title Case label (UX-0-12, parked piece)

| | Before | After |
|---|---|---|
| Last Title Case label in the DOM | "Select City" (legacy filter sheet) | "City" (matches the V6 filter sheet) |
| Same pass, hidden legacy strings | "Clear Custom Filters" / "Clear All Filters", "Custom Filters", "Expanded View", "Feels Like:", "Style: Dark" | "Clear saved AI filters?" / "Clear filters", "Custom filters", "Expanded view", "Feels like:", "Style: dark" |

### 5 · `ai_assist.js` out of the SW cache list (UX-E-26, parked piece)

| | Before | After |
|---|---|---|
| sw.js SHELL_ASSETS | included `./ai_assist.js` (never loaded by index.html) | removed; the file stays in the repo. `./tailwind.build.css` added |

**Tests:** `node` parse check on aap.js, map.js, smart_search.js, sw.js; Tailwind rebuild after the copy edits is byte-identical; harness boots with no new error-log entries, 369 pins, loader hides; computed-style and screenshot diffs as above; admin dialog: auth failed / no connection / blank / Enter / Cancel back to Settings; currency race repro before and after; localStorage restored (36 keys), tab closed.

---

## 2026-12-24 · Batch 53: text follows the system size, plus parked map and filter pieces

**Release:** `save2go-v5-r92` → `save2go-v5-r93` · files: style.css, map.js, ui_v6.js, filter_v6.js, back_v6.js, sw.js, ux-skills/DESIGN_SYSTEM.md · screenshots: `ux-changes/batch-53/` · no backend change

**Why these five:** UX-0-04 is the last High accessibility item: batch 49 put type on tokens, so converting the tokens converts the app. The four parked pieces were small, safe remainders on the map and filter sheet (batches 8, 27, 30, 36) that touch the same surfaces.

### 1 · Text follows the system text size (UX-0-04, part done)

| | Before | After |
|---|---|---|
| Type tokens | `--fs-base: 14px` etc. (fixed px) | `--fs-base: calc(14 * var(--fs-u))`, `--fs-u: 0.0625rem` (1/16 rem = 1 px at the default root) |
| Default rendering (root 100 % = 16 px) | — | computed font-size on **3,673 elements** (map, chips, closed sheets, tabs) before vs after: **max drift 0 px**; heights of 1,247 buttons/chips: **0 changed** |
| Elements that grow at root 200 % | **84 / 3,673** | **3,652 / 3,673** (21 fixed: icon glyphs in fixed badges, see exceptions) |
| Legacy Tailwind `text-[Npx]` (≈ 450 uses in index.html, aap.js, itinerary.js) | fixed px | `html .text-\[9px\] { font-size: calc(9 * var(--fs-u)) }` for all 21 sizes: same px at default, scales with the root |
| 20 one-off px text sizes in style.css (17 px sheet titles, 22/28/30 px display numbers, legacy filter chips) | px | `calc(N * var(--fs-u))` |
| iPhone Dynamic Type | ignored (`-webkit-text-size-adjust: 100%` only) | `@supports (font: -apple-system-body) and (-webkit-touch-callout: none)`: `html { font: -apple-system-body }`, `--fs-u: calc(1rem / 17)` → same sizes at the default 17 px, larger with a larger Text Size; iOS inputs `max(16px, var(--fs-lg))` so a smaller Text Size never triggers focus zoom. macOS Safari excluded (its system body is 13 px) |
| Map + tab-bar chrome | — | capped at 130 %: search field, chips, info pill, spots pill, avatar, tab labels/icons `min(token, 1.3 × default)`; content sheets follow 200 % |
| Fixed heights at large text | `.v6-btn` 40, `.v6-fchip` 34, `.v6-quick` 32, `.v6-sl-sortsel` 34, `.v6-seg-btn` 38 … (20 rules) `height:` | `min-height:` (same box at default, grows at 200 %); Saved spots "Updated …" line `line-height: 16px` → `calc(16 * var(--fs-u))` (was clipped at 200 %); "2 trips hidden … · Show trips in all cities" wraps its button (ran 30 px past the card at 200 %) |
| 130 % / 200 % scan (clipped text, off-screen controls, sheet scroll) | — | Map 0 / 0 clipped; Saved spots 0 / 0 (after the line-height fix); Trips 0 / 0; Filter sheet scrolls (`v6FBody` 1,667/551 px at 200 %), Weather, Currency, Spots list, Privacy, Help, About all reach the bottom and scroll; only horizontal scrollers run off-screen (chip row, hourly strip, quick amounts) by design; no page horizontal scroll (scrollWidth 390) |

Remaining fixed-px text (exceptions): Leaflet map canvas — pin icons (16 px), cluster numbers (12 px), itinerary map badges (7–8 px), approx-pin "~", sky heatmap canvas labels and attribution; icon glyphs inside fixed circles (avatar-large initials 17 px, snack avatar 12 px, warning/visited badges 8–10 px, chip ✕ 10 px, compass arrow 17 px, "≈" badge 12 px); inline `style="font-size:…px"` in map.js, itinerary.js, aap.js, ai_assist.js (≈ 40, legacy screens). Not done (stays parked): the legacy 7–10 px sizes are now scalable but still under the 11 px floor at the default size (`text-[9px]` ×97, `text-[8px]` ×47, `text-[7px]` ×9 on stargazing cards, legacy itinerary banners, route sheet); raising them is a visual change per screen. On iPhone, Tailwind's own rem utilities (spacing, `text-sm`) in legacy markup render 17/16 larger at the default size. Device check on a real iPhone/Android text-size setting still open.

![after](ux-changes/batch-53/map-200pct-pill-count.png) ![after](ux-changes/batch-53/spots-list-200pct.png) ![after](ux-changes/batch-53/trips-200pct-before-note-wrap.png)

### 2 · Pin focus survives a pan; spots list with the sky overlay (UX-B-10, parked piece)

| | Before | After |
|---|---|---|
| Keyboard focus on a pin, then the map pans (drag, arrow keys, Leaflet autoPanOnFocus) | markers rebuilt on `moveend`, focus fell to `<body>` | the focused pin's row id is remembered and the new element of the same pin is focused (`preventScroll`). Test: focus "Bibliothèque nationale de France (Site Richelieu), Landmark", `panBy(60,40)` → activeElement is a new `.v6-pin` with the same label |
| Spots pill while the sky overlay is on | `display: none !important` | visible, stacked by the batch 50 overlay lane above the sky legend (pill 529–569 px, legend 577–688 px, no overlap) |

![after](ux-changes/batch-53/sky-overlay-spots-pill.png)

### 3 · "Approximate location" compass state (UX-B-09, parked piece)

| | Before | After |
|---|---|---|
| 1.2 km Wi-Fi/IP fix | same filled "following" arrow as a 5 m GPS fix; accuracy circle a faint fill with no edge | accuracy > 500 m: dotted ring + "≈" badge on the compass (shape, not colour), `aria-label` / tooltip "Approximate location (± 1.2 km). Following" (or ". Center on my location"); circle gets a dashed 1.5 px edge (`dashArray 5 5`, fill 0.16) |
| Recenter press with a rough fix | "Centered on you" | "Approximate location (± 1.2 km)" — snackbar and live region; distance in the user's units (`s2gFmtDistance`) |

Test: geolocation mocked at accuracy 1200 m → classes `is-following is-approx`; after a pan `is-free is-approx`; press → snack + live text as above; circle options `stroke true, dashArray "5 5", radius 1200`.

![after](ux-changes/batch-53/compass-approximate.png)

### 4 · "12 of 40" on the Spots pill (UX-C-36, parked piece)

| | Before | After |
|---|---|---|
| Spots pill with filters (e.g. from last time) hiding spots | "45 spots here" | "45 spots here · 390 of 683"; spoken "List 45 spots in view. Filters show 390 of 683 spots"; plain "45 spots here" when no filter hides anything. Width 261 px at 200 % text (pill is capped at 130 %), no clipping |

### 5 · Half-height filter sheet on the Trips tab (UX-C-08, parked piece)

| | Before | After |
|---|---|---|
| Filter sheet on the Trips tab (City + Starred only) | always 90 dvh (702 px of 780) | opens at 55 dvh (429 px) with the trips visible above; snap points full/half in the batch 36 drag helper (`data-s2g-snap="half"`, `.is-half`): grabber up > 40 px → full (702 px, "Sheet expanded"); from full, down 15–60 % → half ("Sheet at half height"), past 60 % or a hard flick → close; down from half → close as before. Map tab unchanged (full). Reduce Motion: no height animation |

![after](ux-changes/batch-53/trips-filter-half-height.png)

**Tests:** `node` syntax check on map.js, ui_v6.js, filter_v6.js, back_v6.js; harness at 390×780 with root font-size 100 / 130 / 200 % on Map, Saved spots, Trips, Filter sheet, Weather, Currency, Spots list, Privacy, Help, About (scripted clip/overflow scan + screenshots); font-size and button-height diff at 100 % (0 drift); synthetic pointer drags on the grabber for the snap points; mocked 1.2 km geolocation; sky overlay on with the pill. No POSTs sent (0 captured). localStorage restored (36 keys, identical).

---

## 2026-12-24 · Batch 52: parked cross-cutting work — one Undo, batched stars, locale, keyboard, initials

**Release:** `save2go-v5-r91` → `save2go-v5-r92` · files: filter_v6.js, spots_v6.js, aap.js, itinerary.js, itin_tab_v6.js, smart_search.js, ui_v6.js, back_v6.js, index.html, style.css, sw.js · screenshots: `ux-changes/batch-52/` · no backend change

**Why these five:** all five were ◐ with "Half done" parked notes from batches 25–37. Each had a small, safe remainder; finishing them removes the last private Undo paths, the last 12-hour-only control, a fixed `en-US`, ambiguous "$" amounts, a Save button hidden under the iPhone keyboard and look-alike avatars. Decisions (°F default, wind units, portrait lock) and device checks stay parked.

### 1 · One Undo model, finished (UX-0-07)

| | Before | After |
|---|---|---|
| "Undo moved stops" (suggested-days banner + move notice) | own path: always a confirm, then a plain "Plan restored" toast; not in Recent changes; restore could not be taken back | if the move's snackbar Undo is still the newest change it runs that (no confirm, same as the day-header Undo); otherwise the confirmed restore is kept and then shows "Plan restored · Undo" (9 s, `s2gUndo`, in Recent changes). Test: restore → marker gone, Undo → days identical to before (`JSON` equal), banner state back, `sync_itinerary` POST captured |
| Done-card toggle on another day (`toggleActivityDoneState(d≠current)`) | silent flip, no Undo | "Avenue des Champs-Élysées done · Undo" through `s2gUndo` (same day already had it) |
| Saved spots "Undo change" (failed write, row line, header "Undo changes") | 3 s "Change undone" toast; could not be undone; not in Recent changes | `s2gUndo` snackbar "Change undone · Parc Rives de Seine · Undo" (8 s, Recent changes); Undo puts the unsaved change back in the queue and sends it again. Test: queue value Normal → undone (Starred) → Undo → queue value Normal, state offline |
| Undo while offline | "Undone" (same as online) | "Undone · will sync when online" / "3 changes undone · will sync when online" when the undo queued a trip sync or a star/visited write with no connection (`s2gUndoNoteSync` from `syncV6` and the spot queue) |

![after](ux-changes/batch-52/e15-after-undo-all-offline.png)

### 2 · Batched star Undo + row flash (UX-E-15)

| | Before | After |
|---|---|---|
| 3 stars within 1 s | 3 entries, "Starred C · 3 changes · Undo last" (one at a time) | 1 entry "3 starred · Undo all"; Undo reverts all 3 (Normal, Normal, Normal) newest first; one Recent changes row |
| Window | n/a | rolling 3 s after the last tap, same action and direction only (star+star joins; star then unstar, or 3.3 s apart, stay separate: tested "2 changes · Undo last") ; also "N marked visited" |
| Restored rows | re-rendered in place, nothing marks them | the 3 rows get `s2g-undo-flash` (300 ms accent tint, fades by 700 ms); Reduce Motion: `s2g-undo-flash-static` (static tint + 3 px edge for 1.2 s, no animation) — both tested |

![after](ux-changes/batch-52/e15-3-starred-undo-all.png)

### 3 · Locale: 24 h picker, device language, clear currency codes (UX-0-20)

| | Before | After |
|---|---|---|
| Trip form time drum (itinerary.js) | Hour 12…11 + AM/PM on every phone; buttons "09:30 PM" | 24 h phone (de-DE): hour drum 00…23 (24 values), Period column + label hidden, button "21:30"; 12 h phone (en-US) unchanged (12 values, "09:30 PM"); stored value "21:30" in both |
| Spelling check request (smart_search.js) | `language=en-US` always | the phone's language (`de-DE`, `en-GB` tested); fields sent still only text + language + disabledRules |
| Money where the code isn't shown (trip cost pill, quick amounts, announcements) | USD / CAD / AUD all "$12.00", JPY/CNY "¥" | "US$12.00", "CA$12.00", "A$12.00", "JP¥12" (NZ$, S$, HK$, MX$, NT$, CN¥ too); € / £ unchanged; the converter's "$12.00 USD" keeps the plain symbol |

![after](ux-changes/batch-52/020-drum-picker-24h.png)

### 4 · Save stays above the on-screen keyboard (UX-0-23)

| | Before | After |
|---|---|---|
| Add a spot, field focused, visualViewport 430 px (simulated keyboard 350 px) | sheet stays at the window bottom; Save spot at y 1281–1329 (end of the scroll, under the keyboard) | scrim padded by 350 px, sheet capped to 8–430, Save spot sticky at y 354–402 and hit-testable; field at 172–220 |
| V6 sheet (Day options, note focused) | sheet top 252, bottom 780 (under the keyboard) | lifted to 8–430, body scrolls, note field 224–291 visible |
| Keyboard closes / blur | n/a | classes and padding removed (`s2gKbLift()` → 0). Android (window resizes) gets no lift |

![after](ux-changes/batch-52/023-save-above-keyboard.png)

### 5 · Two-letter initials for look-alike profiles (UX-A-23)

| | Before | After |
|---|---|---|
| Profiles Aryan, Raj, Rahhh, Alankrita | A, R, R, A (avatar, hub, trip header, profile list, landing list) | Ar, Rj, Rh, Al — first letter + the first letter that differs from the others; unique names keep one letter, two-word names keep "RA" unless that collides |
| Switch snackbar | text only | 28 px avatar with the same initials ("Rh · Switched to Rahhh"), aria-hidden |

![after](ux-changes/batch-52/a23-profile-list-two-letter-initials.png) ![after](ux-changes/batch-52/a23-switch-snackbar-initials.png)

**Tests:** `node` parse check on all 8 JS files touched; harness (390×780 iframe, POSTs intercepted, `navigator.onLine` stubbed for offline, `navigator.language` stubbed for locale, `visualViewport` stubbed for the keyboard): every row above measured; the profile switch itself was not run (snackbar rendered directly). localStorage restored (`[true, 36]`), tab closed.

---

## 2026-12-24 · Batch 51: adding spots — AI review step, one Add entry, row-level star

**Release:** `save2go-v5-r90` → `save2go-v5-r91` · files: aap.js, ui_v6.js, spots_v6.js, index.html, style.css, sw.js · screenshots: `ux-changes/batch-51/` · no backend change (the Apps Script already has separate `ai_assist_process` and `ai_assist_write` actions, so no redeploy is needed)

**Why these:** AI Assist wrote whatever the AI returned straight into the shared sheet, which has no delete action; the + menu made people choose between two add sheets before knowing either; and a star tap still rebuilt the whole list. Parked pieces resolved: UX-E-30 (AI saves duplicate-checked), UX-E-33 ("Let AI fill this in" inside the form), UX-E-37 (row-level update). AI calls were stubbed in the harness with canned answers (3 spots incl. a saved duplicate and an in-batch twin; 1 spot; 0 spots); every POST was intercepted, no real `ai_assist_write` / `append_new_spot` left the browser.

### 1 · Review before AI spots are saved (UX-E-03, resolves parked UX-E-30)

| | Before | After |
|---|---|---|
| After Submit | `ai_assist_process` then `ai_assist_write` at once (harness: both POSTs within 1.5 s, title "2 spots added") | only `ai_assist_process`; a review list "Found 3 spots. Check them before saving." with "AI can get details wrong. Nothing is saved until you tap Add." |
| Per spot | nothing shown | "Spot 1 of 3", switch "Will be added / Not added" (role=switch, batch 28 ✓ knob, whole top row toggles), editable Name and City (16 px, city matched to your spelling), Category, Link host, "Location found" or "No location found · it will show in the list, not on the map" (icon + text) |
| Duplicates | AI saves not checked | batch 21 `v6FindSavedTwin` + same name/city inside the batch: "You already saved Bibliothèque nationale de France in Paris." / "Same as spot 1 above." — those start switched off ("Switched off so it isn't added twice"); re-checked after a name/city edit |
| Save | n/a | sticky "Add N spots" (count live: 1 → 2 after switching one on, "2 of 3 will be added." announced); 0 chosen → dim button + "No spots chosen. Switch on at least one, or go back to the text."; a nameless kept spot is caught |
| Write | the whole AI answer | only kept spots with edits (test: 3 found → `ai_assist_write` with 2: "Café Kitsuné Palais Royal" (edited), "Cafe Kitsune"); `review: {found 3, added 2, excluded 1, edited 1}` rides along for the Measure line (+ local `s2g_ai_review_stats`) |
| Cancel at review | n/a | ✕ / Escape / phone Back / scrim close and write nothing (test: POSTs stayed `["ai_assist_process"]`); "Back to text" keeps the draft and says "Nothing was saved." |
| 0 spots | went to the write step | "No spots found in that" with Try again, nothing written |
| Steps | Reading → Saving → Added | Reading → Review → Added (dot 2 = list icon); title "Saving…" while dot 3 is active |

![after](ux-changes/batch-51/after-ai-review-top.png) ![after](ux-changes/batch-51/after-ai-review-duplicate.png)

### 2 · One "Add a spot" entry (UX-E-39, resolves parked UX-E-33 "AI fill in form")

| | Before | After |
|---|---|---|
| + menu | 3 rows: Add a spot · Ask AI to add spots · Route on map; "+" named "Add a spot, ask AI or plan a route" | 2 rows: Add a spot · Route on map; "+" named "Add a spot or plan a route" |
| Sheets | two sibling sheets ("Add a spot", "AI Assist") with no link between them | one sheet "Add a spot" with a 44 px radio group "Type it in" / "Let AI fill it in" at the top of both modes (← → switch); `#quickAddModal` and `#aiAssistNotepadModal` stay as the two modes, so Back/Escape layers, scrim taps and the share target still work |
| AI inside the form | none | under the paste box: "Paste a description or several links?" + "Let AI fill this in"; pasting text that isn't a link → "That isn't a link. Let AI fill this in from your text"; several place links → "Let AI add each place" (before: a second Instagram link silently replaced the first) |
| Text carry-over | n/a | pasted text, or typed name/links, go into the AI box (appended to a kept draft); links in the AI box fill empty link fields when switching back (test: 2 links → Link field filled, focus on "Type it in") |
| Kept | — | AI privacy note (batch 30/41), "Draft restored · Clear" (41), offline note in AI mode points to "Type it in" |

![before](ux-changes/batch-51/before-plus-menu-two-add-rows.png) ![after](ux-changes/batch-51/after-plus-menu-one-add.png) ![after](ux-changes/batch-51/after-add-sheet-type-it-in.png) ![after](ux-changes/batch-51/after-add-sheet-ai-mode.png)

### 3 · Star / visited update the row, not the list (UX-E-37, parked piece)

| | Before | After |
|---|---|---|
| Script in the tap handler (310 rows) | 114–123 ms (full `render()` + map pins + trip view) | 17–21 ms (row patched in place; pins / trip view 600 ms later) |
| Tap → first frame with the pop (2 rAF) | 131–199 ms (4 taps) | 33–111 ms (9 taps; 7 of 9 ≤ 42 ms) |
| Tapped button | replaced by a new element | the same element (`nb === btn` true), state + aria-pressed + label changed, `is-ack` pop running |
| Rest of the row | rebuilt at once | sub-line ("Visited", "Syncing") and order repaint after the 520 ms pop from the write queue (test: " Visited · Culture" 1 s later) |

**Tests:** `node` syntax check on aap.js, ui_v6.js, spots_v6.js; harness at 390×780 with canned AI answers: review list (3 spots, duplicate + twin off), edit + switch + Add (write body checked), Escape at review (no write), Back to text, 0-spot answer, 1 spot switched off (dim Add + hint), mode switch both ways with text/link carry-over, + menu rows and focus (first row focused), star/visited timing before/after; 0 errors in the error log; localStorage restored (36 keys, identical).

## 2026-12-24 · Batch 50: sky screens, holidays, map overlay layout

**Release:** `save2go-v5-r89` → `save2go-v5-r90` · files: ui_v6.js, filter_v6.js, aap.js, itinerary.js, index.html, style.css, sw.js · screenshots: `ux-changes/batch-50/`

**Why these five:** they all touch what floats over the map or the sky screens. The overlays had no shared layout (turning on two layers stacked them on top of each other), the sky legend still nested a button in a button, the weather pill looked live when it was hours old, holidays didn't say where they apply, and the sky tools had no night-vision mode. Weather, sky and holiday fetches were stubbed in the harness (no Open-Meteo / Nager calls).

### 1 · One overlay layout for the map (UX-B-39, part done)

| Before | After |
|---|---|
| Each overlay had its own fixed `bottom` (day bar 92 px, legend 92 / 160 px, sky spot HUD 76 px, snackbar 96 px). | Three slots: **top-left info** (info pill, route HUD 8 px under it), **top-right rail**, **bottom lane**. `layoutOverlays()` (ui_v6.js) stacks the lane from the tab bar up in priority order — sky spot HUD (full width, on the tab bar) → day bar → sky legend → spots pill / first-run card — 8 px apart; re-runs on class / content / resize changes. |
| Snackbar fixed at tab bar + 20 px, over the day bar, legend, HUD and the + button. | Snackbar sits 8 px above the lane and the left column (`s2gOverlayLaneTop()` read by `placeSnack`). |
| Opening the sky spot HUD covered the day bar and the + button. | The HUD pushes the lane up; `--s2g-lane-base` lifts the + button, its satellites and the holiday button above it. |
| Legend kept all rows when another bottom overlay was on. | Legend collapses to its title row + bar (`is-compact`) while the day bar or HUD shows. |
| Landscape 780×390: route HUD at the portrait 168 px (over the legend), day bar under the rail. | Route HUD at 112 px (under the info pill); day bar and legend share one row (left / right half); lane items stop 64 px from the right edge (rail). |
| **Overlap script**, 14 combinations (spots, day, route, sky, sky spot HUD, snackbar): **portrait 390×780: 7 / 14 combinations overlapped, 178,064 px²** (worst: day + route + sky + HUD + snack, 5 pairs, 50,004 px²). **Landscape 780×390: 8 / 14, 260,492 px²** (worst 74,592 px²). | **0 / 14 in both orientations, 0 px².** (Header deck × info pill / rail in landscape is the transparent header box, excluded both times.) |

Not done (parked): the "active layers" chip row ("Day 2 · Sky · Route", each tappable to turn off) from the proposal. Each layer still has its own off control.

![after](ux-changes/batch-50/b39-after-portrait-day-route-sky-hud-snack.png)
![after](ux-changes/batch-50/b39-after-landscape-day-route-sky-hud-snack.png)

### 2 · Sky legend: no button inside a button (UX-B-17, parked piece resolved)

| Before | After |
|---|---|
| The whole pill was `role="button"` `tabindex=0` ("Sky overlay settings") with the ✕ button nested inside; 26 px ✕. | The pill is `role="group"` "Sky overlay" with two sibling buttons: "Sky overlay settings" (title + sliders icon, 115×32, 44 px hit area) and "Turn off sky overlay" (32×32, 44 px hit area). Nested buttons on the page: **1 → 0**. Tapping the bar still opens settings (pointer only); focus returns to the settings button when the sheet closes. |

![after](ux-changes/batch-50/b17-after-legend-group-two-buttons-focus.png)

### 3 · Weather pill shows its age; map styles say "Needs internet" offline (UX-B-16, parked pieces resolved)

| Before | After |
|---|---|
| "11°" whether the reading was 10 min or 3 h old; the age was only in the tooltip / label. | "11° · 3 h ago" once the reading is ≥ 1 h old or offline (shared `s2gAgo`, batch 32); fresh readings stay "11°". Label: "… Updated 3 h ago" / "… Offline · updated 10 min ago". Re-checked every 60 s. |
| Offline, Terrain / Satellite / Light could be picked and left a blank map. | Offline, every style except the current one shows "Needs internet" and is disabled-with-reason (`aria-disabled`, still focusable); a tap keeps the style and shows a warn toast: "Terrain needs internet. The map stays on Dark until you're back online." Back online → cleared. |

![after](ux-changes/batch-50/b16-after-offline-styles-needs-internet.png)

### 4 · Holidays say where they apply and which trips they touch (UX-D-35)

| Before | After |
|---|---|
| Only `{date, name, localName}` kept; a Bavaria-only day counted in Berlin. | `global` and `counties` kept. A region table for ~90 cities (DE, ES, GB, CH, AT, US, CA, AU) decides: national → "National holiday in France"; listed region → "Regional holiday in Bavaria, not nationwide"; other region → not shown (Berlin: null); region unknown → "Regional holiday (Bavaria) · may not apply in Leipzig". |
| Bubble: "Today is Epiphany in Munich. Source: Nager.Date." | "Today is Test National Day in Paris. National holiday in France. Your trips that day: Test_1 (Paris). Source: Nager.Date." (trips with a day on that date in a covered city of the same country); time 6 s + 50 ms per character over 80 (max 12 s). Button label includes the scope. |
| Trip banner kicker "PUBLIC HOLIDAY · MUNICH" (9 px caps). | "Regional holiday in Bavaria, not nationwide · Munich" / "National holiday in France · Paris", 12 px sentence case; credit line now says coverage ("for the cities the app knows (about 300); other places show no holiday reminder"). |
| Two caches fetched the same URL; a failed fetch = "no holidays" for the session. | One fetch and cache; a failure is retried after 5 min (`_holidayFailAt`). |

![after](ux-changes/batch-50/d35-after-holiday-bubble-scope-trips.png)

### 5 · Red light for the sky screens (UX-D-29)

| Before | After |
|---|---|
| No night-vision option; white-ish text, violet accent and a bright map at night. | "Red light" switch (role=switch) at the top of Tonight's sky and in the sky overlay sheet ("Night vision"); one setting `s2g_red_light`. While it is on **and** a sky surface shows (Tonight's sky, Stargazing planner, map with the sky overlay) one SVG colour matrix on `<html>` maps every pixel to red = luminance × 2.2 − 0.1, green = blue = 0. Other tabs and the Today tab stay normal. |
| — | Screenshot check: **max green 0, max blue 0** over 200,028 pixels of Tonight's sky. Text #a3abbb and up becomes full red (5.3:1 on black). Filled accents become #1f1f1f with an accent edge (white label 4.8:1; it was red on red). |
| — | A "Red light · Turn off" pill (44 px) stays on screen while active; switch changes are announced ("Red light on"). Increase Contrast uses a steeper curve (× 3 − 0.15); forced colours turns the filter off. The iOS status bar can't be tinted (platform). |

![after](ux-changes/batch-50/d29-after-tonights-sky-red-light.png)

**Tests:** `node` syntax check on aap.js, ui_v6.js, filter_v6.js, itinerary.js, sw.js. Harness (390×780 and 780×390): overlap script over 14 layer combinations before/after (numbers above); legend pill DOM (group, 0 nested buttons, focus return); pill age at 10 min / 3 h / offline; offline layer menu + blocked tap; holiday fixtures (FR national, DE regional with BY/BW/ST) for Paris / Munich / Berlin / Leipzig, trip match, 500 → cached 5 min → retried; red light on/off across Today / Tonight's sky / closed / map sky / other tab, HC filter, pill off. No page errors; Open-Meteo / Nager / 7Timer stubbed; localStorage restored (36 keys).

## 2026-12-24 · Batch 49: one design system — tokens, one accent, one state table, feedback components, Increase Contrast

**Release:** `save2go-v5-r88` → `save2go-v5-r89` · files: style.css, index.html, ui_v6.js, aap.js, map.js, sw.js, new ux-skills/DESIGN_SYSTEM.md · screenshots: `ux-changes/batch-49/`

**Why these five:** they are the foundation the other batches keep re-deciding. Each new sheet picked its own size, radius, shadow, pressed look and message surface, and pink and violet both acted as the brand colour. Fixing all five at once gives one token file, one accent, one state layer and one feedback spec, and the Increase Contrast mode overrides tokens instead of components. Decision for this batch: the app stays dark (no light theme now).

### 1 · One token set for type, space, radius, elevation and motion (UX-0-13)

| Before | After |
|---|---|
| Only colour and z-index tokens. The V6 sections had 1,479 literal `font-size` / `padding` / `gap` / `border-radius` / `box-shadow` / `transition` values: 27 distinct sizes including six half-pixel steps, 26 radii, 46 bare `ease`. | A second `:root` block with type (`--fs-2xs`…`--fs-display`), space (`--sp-1`…`--sp-6`, `--sp-chip`), radius (`--r-xs`…`--r-pill`), elevation (`--elev-1/2/3`, and `--v6-shadow` now points to `--elev-2`), motion (`--dur-press/fast/base/sheet/slow`, `--ease-out/in/io`), plus route, state, focus and skeleton tokens. |
| — | A script migrated 1,144 declarations. Literals: **1,479 → 335** (font-size 572 → 36, padding 270 → 96, gap 251 → 61, radius 274 → 84 (50 of them are 50 % circles), shadow 55 → 40 (20 are `none`), transition 57 → 18 (17 are `none`)). 70 focus-ring literals now use `--focus-ring`. |
| Half pixels: 12.5 px (69×), 13.5 px (20×), 14.5 / 11.5 / 15.5 px. | Rounded to the scale. 13.5 → 13 (not 14) so the filter sheet's city chips still fit on one row (checked: rounding up wrapped "France 1" onto a second row). |
| — | Visual check on 190 elements (filter sheet, header, chips, tab bar): font size changed by ≤ 0.5 px, radius by ≤ 2 px, padding / gap / shadow by 0. |

![before](ux-changes/batch-49/before-filter-sheet.png)
![after](ux-changes/batch-49/after-filter-sheet-tokens.png)

### 2 · One feedback spec and one component per pattern (UX-0-15, part done)

| Before | After |
|---|---|
| Callers chose `v6Toast` / `v6Snack` / the old bubble / a modal, each with their own ms and tone; the tier table was a code comment. | Spec in `ux-skills/DESIGN_SYSTEM.md` §4 (kind → surface, duration, role, position). `v6Notify(kind, msg, opts)`: confirm/info → 3 s toast, warn → ≥ 6 s toast, error → sticky alert toast with "Try again", undo → `s2gUndo` 8 s, action → snackbar. Tested: confirm → tone ok, shown; error + retry → tone error, "Try again", ✕ visible. |
| No shared inline banner: about 30 per-screen note classes. | `s2gBanner(host, {tone, icon, title, text, action, onDismiss})` → `.v6-inline` (icon + title + text + 44 px action; role=alert only for errors; tone shown by icon and edge, not colour alone). Tested: error → role alert, circle-exclamation icon, red edge. |
| Three skeleton looks (`.v6-skel` #161c28, `.v6-lskel` #222a3a, `.v6-skel-rows`). | One fill (`--skel-bg`), one pulse (`--skel-dur`, `--ease-io`), one Reduce Motion rule. The error block stays the batch 7 `_s2gLoadState`, now also `s2gLoadState`. Button loading: `s2gBusy`. |
| — | Callers moved: "Profile synced" ×2 and the retired speech-bubble path. **Left (parked):** about 60 direct toast/snack callers, about 30 note classes, 2 legacy banners, 3 `fa-spinner` uses. Decision recorded: toasts stay at the top (dark); snackbars with an action stay at the bottom (light = you can act on it). |

### 3 · One state table for every tappable (UX-0-25)

| Before | After |
|---|---|
| 49 `:active` and 31 disabled rules spread across components. The switch, the tab bar and the search arrow had no pressed state. Disabled looked different per screen. 2 rules drew `aria-busy`. | State table in DESIGN_SYSTEM.md §3, drawn by one CSS layer from attributes. **Pressed:** a lighter overlay over the full hit area (any fill) + 0.97 scale, 100 ms. **Selected:** accent edge + fill + weight 600 (✓ on chips). **Disabled:** 40 % + desaturated, no press. **Loading:** `aria-busy`, label hidden, width locked, spinner after 300 ms, taps ignored. **Focus:** `--focus-ring`. Hover only under `(hover:hover)`. |
| Pressed coverage, 15 sampled controls: 12/15. | **15/15** (chip, filter chip, segment, primary, ghost, close, switch, tab, FAB, rail, avatar, search arrow, row, star, visited). Rule counts: `:active` 54, disabled 38, aria-busy 13. |
| — | Measured with transitions off: ghost button rest (weight 500, no fill) → selected (weight 600, #262c44 fill, inset accent ring) → disabled (opacity 0.4, saturate 0.4) → loading (`aria-busy`, disabled, label transparent, spinner opacity 1 after 300 ms, width locked at 107 px). Every state differs by more than hue. |

![after](ux-changes/batch-49/after-state-table-rest-selected-disabled-loading.png)

### 4 · Violet is the only brand accent; the route gets its own hue (UX-B-24)

| Before | After |
|---|---|
| Route line pink #ec4899 (foot #f472b6) next to violet #8b7cf6 itinerary legs; in greyscale they were the same (luminance 0.25 vs 0.27). | Route cyan #22d3ee / #67e8f9 (`--s2g-route`) on a darker 10 px casing: route 6 px at 0.53 vs leg 4 px violet at 0.27, so they differ in hue, greyscale and width. |
| Pink on the compass explore pulse, proximity ripple, pin-order badge gradient, legacy fuchsia day path, scrollbar, and Tailwind `*-pink-*` in legacy markup (spot tray distance badge, gradients, badges). | All of these are violet now. The legacy pink utilities are remapped in one CSS block. Visible pink elements on the map screen: **0** (9 remain only in the off-screen legacy filter sheet). Clusters were already neutral; the user's dot stays blue. |

![before](ux-changes/batch-49/before-map-route-pink.png)
![after](ux-changes/batch-49/after-map-route-cyan.png)
![after, greyscale](ux-changes/batch-49/after-map-route-vs-leg-greyscale.png)

### 5 · Increase Contrast and Windows/Android high contrast; app stays dark (UX-0-11)

| Before | After |
|---|---|
| No `prefers-contrast` or `forced-colors` handling. | `prefers-contrast: more` → `html.s2g-hc` (inline `<head>` script, before first paint, follows changes live) → one token block. |
| text-2 #a3abbb (7.4:1), text-3 #8c95a8 (5.7:1), separators #283044 (1.3:1), surface 97 % opaque, focus ring 2 px #7d869a. | text-2 #d3d8e2 (11.9:1), text-3 #bcc3d0 (9.6:1), separators #7d869a (4.67:1), opaque surface, accent text #a99dfa (7.2:1), focus ring 3 px white. Buttons, chips, close and inputs get a 1 px outline, selected 2 px, disabled dashed. Measured in the filter sheet: chip text → rgb(211,216,226), close button border → #7d869a, ghost "Clear all" border 0 → 1 px. |
| Light appearance undecided. | Decision: the app stays dark, with no light theme and no appearance setting (`color-scheme: dark` was already global). |
| — | `forced-colors: active`: ButtonText borders on every control, Highlight for selected and focus, GrayText for disabled (not run in a real forced-colors mode). |

![after](ux-changes/batch-49/after-filter-sheet-increase-contrast.png)

**Tests:** `node` syntax check on ui_v6.js, aap.js and map.js; CSS braces balanced (2,574/2,574). The harness was rebooted after every change. Literal counts came from the same script before and after. Computed-style diff of 190 elements was within ≤ 0.5 px font and ≤ 2 px radius. Pressed-state coverage was checked against the CSSOM for 15 controls. Selected / disabled / loading were measured, and v6Notify and s2gBanner were exercised. The route and leg were drawn on the map and checked in colour and greyscale. Increase Contrast was checked by adding the class. No new entries in the error log. localStorage restored (`[true, 36]`), tab closed. No `USER_FLOWS.md` register rows: all five items are "Register: new".

---

## 2026-12-24 · Batch 48: first frame, first spot, first trip — install tip, "Update ready", and the product promise

**Release:** `save2go-v5-r87` → `save2go-v5-r88` · files: index.html, sw.js, manifest.json, aap.js, ui_v6.js, trip_form_v6.js, new save2go_app_icon_180x180.png + save2go_app_icon_maskable_512.png, UX_BACKLOG.md (promise, not-doing list, journey score) · screenshots: `ux-changes/batch-48/`

**Why these five:** they are one journey — install, launch, first spot, first trip — plus the sentence that says what that journey is for. The harness walk found the biggest gap: a new profile lands on a map already full of shared spots (683 here), so the batch 38 first-run card (shown only at 0 spots) never appeared.

### 1 · iPhone install tip and an announced update (UX-A-12)

| Before | After |
|---|---|
| No install hint anywhere; no standalone check. | iPhone, not installed: card "Add Save2Go to your Home Screen · Tap Share, then Add to Home Screen. It opens full screen and works offline." with a neutral "Not now" + X. Shown after a saved spot, never at launch, waits until the "Saved …" snackbar and any toast have gone (first try stacked on them; fixed), once per session, never again once closed (`s2g_install_tip_v1`). Tip appeared 7.5 s after Save. |
| — | Instagram / Facebook / WhatsApp / TikTok / Google-app browsers: "Open in Safari to install". `navigator.standalone` true or non-iOS: nothing (all four tested with stubs in the harness iframe). |
| Closing a tip left no way back. | Toast "Settings › Help › Add to Home Screen has the steps any time." Help topic (33 words) with iPhone + Android steps; an Install button appears only when Chromium fired `beforeinstallprompt` (tested: shows and calls `prompt()`). |
| sw.js `skipWaiting()` on every install + `controllerchange` → silent `location.reload()` (also on first install, A-02); typed text lost. | First install still activates at once. An update waits; the page shows "Update ready · Reload" (snackbar, 10 s, once per version per session). Reload posts `SKIP_WAITING` → `controllerchange` → reload (tested with a fake registration: 1 message, iframe reloaded). Ignored: applied when the app is hidden with no sheet open and no text being typed, or on the next cold start. A takeover from another tab while typing "quiet cafe" in search: no reload, snackbar "Updated · Reload". Offline: `reg.update()` fails quietly, nothing shown. |

![after](ux-changes/batch-48/after-iphone-install-tip.png)
![during (fixed)](ux-changes/batch-48/during-install-tip-stacked-on-snack-fixed.png)
![after](ux-changes/batch-48/after-update-ready-snackbar.png)

### 2 · The launch moment: first frame, icon sizes, maskable safe zone (UX-A-31)

| Before | After |
|---|---|
| Nothing styled the page until the Tailwind CDN script and style.css arrived (body bg then `#020617`), so the frame between splash and loader was blank (white in Safari). | Inline critical `<style>`: page `#0b0f17` (= manifest `background_color` / `theme_color` = loader) from the first paint; `html::before` draws the 72 px rounded mark at the loader's exact place (top 271 px vs loader mark 270.9 px at 390×780), so splash → first frame → loader is one still image. `<meta name="color-scheme" content="dark">`. |
| `apple-touch-icon` = the 192 px file. | 180×180 opaque `save2go_app_icon_180x180.png` (resized, not redesigned) + `apple-mobile-web-app-title`. `apple-mobile-web-app-capable` / status-bar meta were already there. |
| Maskable = the `any` 512 file; mark reached 210 px from centre vs the 205 px safe radius (could crop in a circle). | `save2go_app_icon_maskable_512.png`: same art at 80 %, mark inside the safe zone. Both new icons are in the SW shell cache. |
| Gaps left | No iPhone startup images (one per screen size); real-device cold-launch recording on iPhone + Android (parked). |

### 3 · First spot: welcome card for every new profile, 6 → 5 taps (UX-A-32)

| Before | After |
|---|---|
| Landing: tap name, type, Create (2 taps) → busy map of 683 shared spots, no guidance → + › Add a spot › Paste › Save spot. **6 taps** to the first saved spot (plus typing the name and pasting). | Same landing → welcome card "Save spots, then plan trips · Add your first spot" (now shown to any profile created on this phone until its first save) → Add a spot opens with the paste box focused → Paste › Save spot. **5 taps**. Only name + one link are required, both filled by the paste (tested: "Zed Corner Cafe", city Paris matched). |
| No time-to-first-win measure. | `s2g_journey_v1` = firstOpen, profileAt, firstSpotAt, firstTripAt (this phone only); Copy support info shows "Mode: browser / home-screen app · first spot Ns after first open · first trip Ns". |
| The name gate | Kept: a "Try it first" Guest profile changes profile and trip-sync behaviour, so it is parked as a decision. |

![before](ux-changes/batch-48/before-landing-gate.png)
![after](ux-changes/batch-48/after-welcome-new-profile-busy-map.png)

### 4 · Journey re-scored; first spot → first trip in one tap (UX-0-17)

| Touchpoint | Before | After |
|---|---|---|
| Install | 2 (no hint, silent update) | 3 (tip, Help steps, Android Install, "Update ready", dark first frame) |
| First open | 2 (no guidance on a busy map) | 3 (welcome card for new profiles) |
| First spot | 2 (4 taps from the map) | 3 (3 taps from the map) |
| First trip | 3 (Trips tab › New trip › pick city = 3 taps before dates) | 4 ("First spot saved · Plan a trip" opens New trip with "Paris" filled = 1 tap) |
| On-trip day / Share | 4 / 3 | unchanged |

No step below 3 in the harness walk. Table kept in UX_BACKLOG.md ("Product promise and not-doing list"). Open: 3rd-spot "Plan a day with these", shared-viewer line, 5-user cold walk (parked).

![after](ux-changes/batch-48/after-first-spot-win.png)
![after](ux-changes/batch-48/after-plan-a-trip-city-prefilled.png)

### 5 · One-sentence promise and a not-doing list (UX-0-26)

| Before | After |
|---|---|
| Manifest: "AI-powered travel spot tracker with smart search, custom filters, and live weather — synced with Google Sheets." About: "Save spots you find, then turn them into day-by-day trips." | Promise "Save the places you find and turn them into day plans you can follow offline." in the manifest `description`, the About lead line and UX_BACKLOG.md. |
| No no-list. | 7 lines with reasons (no social feed, no booking/payments, no turn-by-turn, no own reviews, no password accounts, no light theme until asked, no new tool sheets before the 90-day review) + the add-requires-retire rule. About › What's new gains "Updates no longer reload by surprise". |

**Tests:** `node` syntax check on aap.js, ui_v6.js, trip_form_v6.js, sw.js and every inline index.html script. Harness (390×780, POSTs intercepted: `register_new_user`, `append_new_spot` only): fresh profile → welcome card → paste → save → win → Plan a trip (form opens on Trips with Paris); iPhone Safari / Instagram / standalone / desktop UA stubs; tip dismissal persists across reboot; update flow with fake `ServiceWorkerContainer`/registration (Reload accepted → 1 `SKIP_WAITING` + reload; typing → "Updated · Reload", no reload); first frame `html` bg rgb(11,15,23), mark top 271 px. Harness fix found on the way: `'serviceWorker' in navigator` with an undefined container threw and stopped the head script; now a truthy check. localStorage restored (36 keys, identical). Not testable here: a real SW update, iOS splash, Android mask.

---

## 2026-12-24 · Batch 47: trip cost in every currency, honest trip counts, "last updated" on failed loads, long-press drag, synced ⋯ Undo with "2 moved" badges

**Release:** `save2go-v5-r86` → `save2go-v5-r87` · files: itin_tab_v6.js, itinerary.js, planner_v6.js, style.css, sw.js · screenshots: `ux-changes/batch-47/`

**Why these five:** UX-F-32 was the last open Trips-tab money item; the other four close the parked half-done notes on the Trips tab (F-31, F-14, F-06, F-02), all in the same files.

### 1 · Total the trip cost in every currency, or say it is partial (UX-F-32)

| Before | After |
|---|---|
| `renderOverview` summed per currency, then showed only `Object.keys(costs)[0]`; each day also counted only its main currency. A trip with €37, £42 and CHF 25 read "≈ €37 entry fees". | Every currency of every day is summed. 1–2 currencies: "≈ €37 + £42". 3+: converted with the shared `_fetchFXRate` cache (24 h; offline uses the last rate) to the home currency (Currency sheet), else the trip's biggest currency → "≈ £96 · entry fees, converted". |
| No note when a currency couldn't be added. | A currency with no rate stays listed: "≈ £73 + CHF 25 · entry fees, partly converted", caption "Partial: CHF 25 not converted (no rate)". |
| Meals left out silently. | Caption (12 px, tabular figures): "≈ £96 in total, converted to GBP at today's rate · Entry fees only, meals not included · 1 stop without a price". Cost tile takes a full row so long totals wrap instead of being cut; free-only trips show no tile. |

![after](ux-changes/batch-47/f32-total-converted.png)
![after](ux-changes/batch-47/f32-partial-chf.png)

### 2 · Trip card count leaves out skipped stops (UX-F-31, parked piece)

| Before | After |
|---|---|
| 8 stops, 2 skipped, 3 visited: "3 of 8 done"; the bar could never reach 100 %. | "3 of 6 done · 2 skipped"; the bar is 3/6. |

![after](ux-changes/batch-47/f31-f14-card-skipped-note.png)

### 3 · "Last updated … ago" when trips fail to load (UX-F-14, parked piece)

| Before | After |
|---|---|
| Sync state stored only the last state change, so a failed load could not say how old the phone's copy was. | `_setItinSyncState(status, loaded)` keeps `lastOk` (stamped only when the server load succeeds). Trips list note: "Couldn't refresh your trips · showing the copy on this phone · last updated 3 h ago · Try again"; empty-state error adds "Last updated 3 h ago" (batch 32 `s2gAgo`). Never loaded → no line. |

![after](ux-changes/batch-47/f14-empty-last-updated.png)

### 4 · Long-press to drag a stop on touch (UX-F-06, parked piece)

| Before | After |
|---|---|
| Only the grip could start a drag; a finger on the stop name scrolled. | Hold 450 ms anywhere on a movable stop (moving > 8 px first cancels: it's a scroll) → haptic tick, row lifts, same scroll-aware engine (edge scroll, cancel snaps back). The release doesn't open the stop sheet; iOS callout and text selection off. Grip, Arrow keys and Move up / Move down / Move to day stay. |

### 5 · ⋯ Undo moved stops syncs, "2 moved" badges on day chips (UX-F-02, parked piece)

| Before | After |
|---|---|
| ⋯ › Undo moved stops (`undoRecalculate`) restored the snapshot on the phone only; the cloud kept the moved plan (registers I-02, I-03). | Runs the snackbar Undo when it is still the newest change (exact restore + sync); otherwise restores the snapshot, clears the "moved here" marks and calls `syncItineraryToCloud`. Harness: 1 sync POST on each path (fallback was 0). |
| Nothing on the day strip said which days got stops. | "↓ 2 moved" (12 px, icon + text) on chips of days that received stops, and ", 2 stops moved here" in the chip's name. A day's badge clears once that day is viewed; any Undo clears all. Kept in memory only (not synced). |

![after](ux-changes/batch-47/f02-moved-badge.png)

**Tests:** `node` parse check on the 3 JS files. Harness (390×780, POSTs intercepted): mixed EUR/GBP/CHF trip → "≈ £96 converted"; CHF rate removed + FX hosts blocked → partial line; card "3 of 6 done · 2 skipped"; blocked script.google.com → error state with "last updated 3 h ago" (list note and empty state); synthetic touch long-press on stop 2 + drag 1 row → moved to position 3 of 7, stop sheet not opened, 1 sync POST; a move > 8 px before 450 ms did not lift; "Move unfinished stops" on a trip shifted to today → Day 2 "2 moved", badge gone after viewing Day 2, ⋯ Undo (live and fallback) restored the plan exactly with 1 sync POST each and cleared badges. localStorage restored (36 keys), tab closed.

## 2026-12-24 · Batch 46: one undo for every trip edit, a readable re-plan preview you can stop, keyboard day tabs, one-tap warning fixes, "Build like last time"

**Release:** service worker `save2go-v5-r85` → `save2go-v5-r86`. Files: `itin_tab_v6.js`, `planner_v6.js`, `trip_form_v6.js`, `style.css`, `index.html`, `sw.js`. Screenshots: `ux-changes/batch-46/`.

**Why these five:** the medium Trips-tab items from PLAN_45_54 (batch 46). They are the moments where people change a plan: edits that couldn't be undone (F-17), a re-plan they couldn't read or stop (F-22), warnings with no way out (F-25), the repeat trip that took every step again (F-28), and keyboard / screen-reader users losing their place on every tap (F-23).

### 1 · One undo model: pin, booking clear, day name/note and "Add as day" (UX-F-17)
| Before | After |
|---|---|
| "Keep this time": toast "Time kept at 10:30", no Undo | In-sheet "Time is kept" status (role=status) + snackbar "Louvre: time kept at 10:30" with Undo (9 s, shared `s2gUndo`, in Recent changes); tested: pin → Undo → `_pinned` back to false, switch back to off |
| Clear "Booked for": toast "Booking time cleared", no Undo | Snackbar "Booking time cleared · …" + Undo that restores booked time, pin and anchor together (tested 720 / true / true → cleared → back to 720 / true / true, field shows 12:00) |
| Day name / note: toast "Saved on this phone" on every blur, no Undo | Status line inside Day options says "Saved on this phone" (polite, no toast); closing the sheet gives one snackbar "Day 1 name and note changed" with Undo that restores both (found by date) |
| "Add as day": one tap added a day, stops, a plan note and a config date; toast "Day trip added" only | Snackbar "Day trip to X added · Sunday" + Undo restoring days, `config.dates` and plan notes (the suggestion comes back); tested: state after Undo is byte-identical to before |

Parked note under UX-0-07 for pin / booking clear / day note resolved.

### 2 · The re-plan preview names the stops, and planning can be stopped (UX-F-22)
| Before | After |
|---|---|
| "5 stops get a new time or day", "3 new stops": counts only; dropped list cut at 4 names + "…" | Each count is a 44 px disclosure (`aria-expanded`) listing every stop with old → new day and time ("Thu, 18 Jun · 10:00 am → 8:50 pm"; dropped: "was Thu, 18 Jun · 9:00 am") |
| "Good to know" silently cut at 8 notes | First 8 + "Show 6 more" (tested 8 → 14 notes) |
| Spinner "Planning 3 days…" with no way out; Back then Next could show a stale result | "Cancel" under the spinner returns to step 2 with every choice kept, says "Planning stopped. Your choices are kept."; a run token makes Cancel / Back / a newer run ignore late results (tested with a 1.5 s planner delay: still on step 2 after 2.2 s). Re-plan changes nothing until Apply, so the previous plan is kept |
| "1 stop get a new time" | "1 stop gets a new time" |

![after](ux-changes/batch-46/after-f22-replan-diff-expanded.png)

### 3 · Day tabs and sheets behave properly with a keyboard (UX-F-23)
| Before | After |
|---|---|
| Every day chip `tabindex=0` (11 tab stops on a 10-day trip) | Roving tabindex: 1 tab stop for the day tabs (+ the "+ Day" button) |
| No arrow keys | Left / Right / Home / End move and select (tested: Day 1 → → Day 2, End → Day 10, Home → All days) |
| A tap rebuilt the strip: focus fell to `<body>` | Focus restored onto the newly selected tab after the re-render |
| Agenda had no role; "+ Day" inside the tablist | Agenda `role="tabpanel"` `aria-labelledby` the selected tab; tabs in an inner `role="tablist"` (display: contents), "+ Day" is a plain button after it |
| Closing a stop sheet after an edit (or any re-render) dropped focus | Focus goes back to the same control in the new DOM, or the stop now in its place if it moved away (tested: fix → Move to Day 3 → focus on the next stop's main button; close after booking edits → focus on that stop) |

### 4 · Stop warnings come with a one-tap fix (UX-F-25)
| Before | After |
|---|---|
| "Not enough time to get here (6 min short)", "Open 12:00 pm–2:30 pm … outside this time", "Closed on …" were plain text in row and sheet | Each warning has a 44 px fix button in the row and under the warning in the sheet, chosen by trying candidates on a copy of the day with the agenda's own warning check: "Start at 2:50 pm" (times flow / opening hours / after the stop before), "Swap with the stop before / next", "Move to Day 3 · Sat", booked → "Edit booking time", ends after the day → "Skip this stop" |
| — | Test trip Day 1: 6 of 6 warnings get a fix. "Start at 6:30 pm" on Champs-Élysées → warning gone, snackbar with Undo, focus kept, Undo restores. Saint-Ouen (closed Thursday) → "Move to Day 3 · Sat" → moved, no warning, Undo puts it back |
| — | No candidate → sheet says "No quick fix for this one. Try “Swap for something similar” under Change." Spots whose notes say booking is recommended/required show "Booking recommended / Needs booking" + "Book now" (ticket link) + "Add booking" |

![before](ux-changes/batch-46/before-f25-warnings-plain-text.png) ![after](ux-changes/batch-46/after-f25-row-fix-button.png) ![after](ux-changes/batch-46/after-f25-sheet-move-to-day.png)

### 5 · "Build like last time" (UX-F-28)
| Before | After |
|---|---|
| Every new trip started at Full days, 9:00–21:00, lunch + dinner, all types; nothing remembered | Each built trip stores its choices per profile (`s2g_trip_prefs_<user>`: city, pace, times, meals, types); the next new trip starts from them (tested: built Relaxed → next form shows "Relaxed · 9:00 am–9:00 pm · lunch and dinner · all 8 types") |
| Common path: open → 2 dates → Next → Next → Build (6 taps, step 2 every time) | Step 1 card "Your last choices" (first time "Defaults") with the summary line, **Build like last time** (primary) and Change; open → 2 dates → Build like last time → Build trip (5 taps, 2 after the dates). Step 3 shows "Planned with … · Change" |
| — | City changed → pace and times kept, types and meals reset; the choices are always visible before building |

![after](ux-changes/batch-46/after-f28-build-like-last-time.png)

**Tests:** `node` syntax check on itin_tab_v6.js, planner_v6.js, trip_form_v6.js; harness (390 px iframe, POSTs intercepted): tab keys/roving/tabpanel, 6/6 fixes + apply + Undo, day move with verification, pin / booking clear / day name+note / Add as day Undo round-trips, re-plan diff expand + notes + Cancel with a delayed planner, prefs saved and reused; no page errors; localStorage restored (36 keys). Not checked: VoiceOver on a device.

## 2026-12-24 · Batch 45: facts vs controls in the day header, honest guesses, a trip-form draft, "Jump to now", real switches and radios

**Release:** service worker `save2go-v5-r84` → `save2go-v5-r85`. Files: `itin_tab_v6.js`, `trip_form_v6.js`, `style.css`, `sw.js`. Screenshots: `ux-changes/batch-45/`.

**Why these five:** all small Trips-tab items from PLAN_45_54 (batch 45): the day header and agenda people look at every trip day (F-21, F-24, F-36) and the New trip form (F-29, F-37), where a lost form or an unlabelled control costs a whole re-entry.

### 1 · Interactive summary chips look different from static ones (UX-F-21)
| Before | After |
|---|---|
| 5 identical 28 px pills (stops, time span, walking, cost, weather); only cost acted (5 s toast) | Facts are one plain 13 px text line with `·` separators ("7 stops · 5 done · 12:26 am–8:16 am · 960 m on foot · 9°C"); the cost pill is the only pill: 30 px visual + 44 px hit area, `#7d869a` border, info icon, pointer |
| Cost explanation in a toast that vanished after 5 s | Tap toggles an explanation line under the header (`aria-expanded`, `aria-controls`) |
| Weather temperature 9 px inside the badge | 13 px text, 12 px icon |
| Day note: full-length button, no affordance | Chevron, 44 px min height, 2-line clamp, `aria-label` with the note + "Open day options" |
| Walking fact hidden under 0.3 km made the pill row jump | It's inline text now, so the line just gets shorter |

![before](ux-changes/batch-45/before-f21-f36-day-header.png) ![after](ux-changes/batch-45/after-f21-day-header-cost-note.png)

### 2 · Say what is uncertain: unknown legs and very long links (UX-F-24)
| Before | After |
|---|---|
| Leg to/from a stop without a map position: "15 min by train or car" (read as a real estimate) | "~16 min · no location" in the warning colour, dashed question icon (works without colour), and a "Fix" button (44 px hit area) that opens "Add location" for that spot |
| A day with 3 such stops: one guess per leg | One banner "3 stops have no location, so travel times to them are guesses (~)" + "Add locations"; legs show just "~15 min" |
| Link over 6000 characters: toast "Link copied — it's long, so some apps may shorten it" (no way out) | 8 s snackbar "Link copied. It's long, so some apps may cut it off." + **Send as text** (times and places, no booking codes), on the header Share and on Share and export › Share read-only link |

![after](ux-changes/batch-45/after-f24-f36-guess-legs-now-pill.png) ![after](ux-changes/batch-45/after-f24-long-link-snack.png)

### 3 · Keep a draft of the trip form (UX-F-29)
| Before | After |
|---|---|
| Form state only in memory: iOS evicting the PWA, a refresh or an update lost city, dates, places, meals, pace and times | Steps 1–2 of a **new** trip are saved per profile in `s2g_trip_draft_<user>` on every change, title/address typing, and when the page is hidden (`visibilitychange` / `pagehide`) |
| — | Next "New trip" restores it at the saved step with "Draft restored · Clear" (44 px Clear, Undo snackbar for 7 s) |
| — | Past days dropped with a note ("Draft restored · 2 past days removed"); a draft for a city with no saved spots any more is ignored; expires after 7 days; "New trip in Rome" from the map leaves a Paris draft alone |
| — | Deleted on a successful build and when the form is closed through the "Discard this trip?" guard (batch 36/43, unchanged) or closed empty. Re-plan and "Copy to new dates" are not drafted |

![after](ux-changes/batch-45/after-f29-draft-restored.png)

### 4 · "Jump to now" pill and a scroll cue on the day strip (UX-F-36)
| Before | After |
|---|---|
| After scrolling away from the now / next stop, no way back but scrolling | On today's day, when the Now / first Overdue / Up next stop is out of view, a 44 px pill "Overdue · Champs-Élysées Luxury Spot 6:16 am ↓" sits at the bottom of the agenda; tap → scrolls there (instant with Reduce Motion), flashes the row 600 ms, focuses it; arrow ↑/↓ shows the direction; hidden when the stop is in view, in All days, and while a snackbar shows |
| Strip had no scrollbar and no edge cue (10-day trip: 846 px of chips in 390 px) | 16 px mask fade on whichever side has more days (`is-fade-l` / `is-fade-r`, updated on scroll and resize) |
| Day name cut to 14 characters with no full name for screen readers | Each chip's `aria-label`: "Day 1, Thursday, 18 June" (+ day name, "today", "all done") |

### 5 · Meal and pace controls as real switches and radio choices (UX-F-37)
| Before | After |
|---|---|
| Meals: `aria-pressed` buttons, `aria-label="breakfast"` (lowercase, no group) | `role="switch"` + `aria-checked`, named by the visible "Breakfast" title, described by its time line; group "Meals"; the whole 66 px row toggles (batch 28 switch rows, ✓ knob) |
| Disabled meal switch explained only by a hint under the group | `aria-disabled` + `aria-describedby` pointing at "Save some food spots in this city to plan meals."; a tap flashes the hint |
| Pace: two `aria-pressed` buttons | `role="radiogroup"` "Pace", `role="radio"` + `aria-checked`, roving tabindex, arrows / Home / End (56 px tall) |
| Day-time presets: chips with no group | Radio group "Day starts and ends" (none checked for custom times, first chip then in the Tab order) |
| Places chips: group named by `aria-label` | `role="group"` named by the visible "Places" label |
| Every tap re-rendered the step, scrolled to the top and dropped focus | Scroll position and focus stay on the control |

![after](ux-changes/batch-45/after-f37-step2-switches.png)

**Tests:** `node` syntax check on both JS files. Harness (390×780 iframe, POSTs intercepted): facts line + cost pill (30 px, aria-expanded false → true, note shown); weather "9°C" in the facts; guessed legs "~16 min · no location" with Fix → "Add location" sheet listing the stop; 3 missing → banner, 0 Fix buttons; 7000-character test name → long-link snackbar with Send as text; "Jump to now" pill shown when scrolled away, ↓ arrow, tap flashes the row, focuses it and hides the pill; strip `is-fade-r` at Day 1; chip aria-label read back. Trip form: 2 date taps → draft saved (3 dates, Paris); step 2 switches `role=switch` with labels, row tap toggles, ArrowRight on pace selects Relaxed with focus kept, preset click keeps focus; reboot (simulated kill) → opens at Step 2 with "Draft restored" and Relaxed / Breakfast / Early intact; Clear → Step 1 + key removed, Undo → Step 2 again; ✕ → "Discard this trip?" (Keep editing only; draft kept); Build trip → 1 trip added in the iframe, draft key removed, 1 sync POST intercepted; 8-day-old draft ignored and removed; draft with 2 past days → "2 past days removed". localStorage restored (36 keys). Not checked: a real iOS background kill and VoiceOver on a device.

## 2026-12-24 · Batch 44: a predictable range calendar, one-tap Share, Reduce Motion for the star, a clean trip card, an honest "Show all"
**Release:** `save2go-v5-r83` → `save2go-v5-r84` · files: `trip_form_v6.js`, `itin_tab_v6.js`, `itinerary.js`, `aap.js`, `index.html`, `style.css`, `sw.js` · screenshots: `ux-changes/batch-44/`

**Why these five:** the last Trips-tab items in the 35–44 plan. Batch 35 explicitly left the trip card and "Show all" for this batch; the range calendar was the one place where one tap could silently throw away a picked trip, and Share still took three taps to reach the system sheet.

### 1 · Range calendar: one tap, one predictable result (UX-F-09)
| | Before | After |
|---|---|---|
| Tap away from a 6–8 Jan range | selection silently replaced by 20 Jan (tested) | "Start new dates?" · "Your dates (6 Jan – 8 Jan, 3 days) will be replaced…" · **New dates** / **Keep**; Keep leaves 6–8 Jan (tested). A single picked day is still replaced without asking |
| Tap before the start while picking the end | started a new range (same as today) | same, now the stated rule: it becomes the new start |
| Start / end | same flat accent tile as the middle; anchor = white ring | one band, rounded caps on start and end, square middle days (shape, not colour); aria-label "Wednesday, 6 January, selected, start" / "…, end" |
| Summary | 13 px under the grid: "Wed, 6 Jan – Fri, 8 Jan · 3 days"; gaps as "4 days · 6, 7, 8, 12 Jan" | 14 px text-2 above the grid: "Start Wed, 6 Jan · pick the last day" → "6 Jan – 8 Jan · 3 days"; gaps "15 Jan and 17 Jan · 2 days"; announced in a polite live region |
| Clear | 13 px "Clear" link | "Clear dates" 44 px tall |
| Hint | "Tap a selected day to remove it (for trips with a gap)" always | "Need a gap? Tap a selected day to take it out." only after a range, until first used |
| First weekday | always Sunday (`getDay()`) | locale (`Intl.Locale` weekInfo, region fallback): en-GB → M T W T F S S; en-IN / en-US stay Sunday (tested) |
| Keyboard | Tab through ~31 buttons; focus lost on every tap (body re-rendered and scrolled to top) | one day in the Tab order; ←/→ day, ↑/↓ week, Home/End week, PageUp/PageDown month; focus and scroll position kept after a tap |

![before](ux-changes/batch-44/before-range-calendar.png) ![after](ux-changes/batch-44/after-range-calendar.png) ![after](ux-changes/batch-44/after-start-new-dates-confirm.png)

### 2 · Share in one tap; one place for calendar and print (UX-F-12)
| | Before | After |
|---|---|---|
| Path to the system share sheet | ⋯ → Share trip → row → sheet (3 taps) | Share button in the trip header (between Star and ⋯) → `navigator.share({title, text: "Test_3 · Paris · 18–27 Jun", url})` (1 tap, tested with a stub) |
| Cancel the system sheet | swallowed; the link row then fell through to copy + toast | AbortError is silent (0 toasts, tested) |
| No Web Share | — | link copied + "Read-only link copied · times and places only, not your notes or booking codes" (tested) |
| Trip with no stops | — | "Add a stop first · there is nothing to share yet" |
| ⋯ menu | "Share trip" + "Add trip to calendar" | "Share and export" (sub: text, link, calendar file, print or PDF); "Add trip to calendar" removed from the menu, so it appears once |
| Custom sheet | "Share trip": text, link, print in one group; calendar below | "Share and export": **Send** (text, link) and **Export** (Print or save as PDF, Add trip / this day to calendar, reminders) |

"Print or save as PDF" stays: it is the only way to get a PDF, and the only export that carries notes and booking codes. The header icon has no visible text label (the 360 px header already holds back, title, Star, ⋯ and avatar).

![after](ux-changes/batch-44/after-trip-header-share.png) ![after](ux-changes/batch-44/after-share-and-export-sheet.png)

### 3 · Reduce Motion for the star burst and the FLIP reorder (UX-F-18)
| | Before | After |
|---|---|---|
| Star a trip, Reduce Motion on | JS still ran the burst + FLIP (near-0 ms under the batch-24 CSS rule, but the card jumped through a transform and nothing said it moved) | list re-renders in place: 0 inline transforms (MutationObserver), live note "Starred · Test_3 moved to the top" |
| Saved spots `renderListAnimated`, Reduce Motion on | slide-out / flash / FLIP with 440 ms and animationend waits | `renderList()` at once |
| Star a trip, normal motion | **bug found:** the flash CSS only matched the old `.itin-master-card`, so on the V6 card `animationend` never fired and the starred trip did not move until something else re-rendered | flash also on `.v6-trip` (animation `listCardStarFlash` seen) + 700 ms fallback; starred trip moves to the top with the FLIP (tested; unstar FLIP moved 9 cards) |
| Spinner `.v6-spin` | — | already static under Reduce Motion (batch 24 global rule: one ~0 ms iteration); no change |

The check is the shared live `s2gReduceMotion()` (map.js, batch 35), so changing the OS setting applies without a reload. The burst animates box-shadow, not transform/opacity; it lasts 0.52 s and is skipped under Reduce Motion, so it was left as is.

### 4 · Trip card: no button inside a button, the card reads its content (UX-F-19)
| | Before | After |
|---|---|---|
| Card semantics | `div role="button" tabindex="0" aria-label="Patna_test, Ended 30 May"` holding Star and Copy to new dates | plain container; the title is the open `<button>` stretched over the card (`::after`), Star and Copy to new dates are sibling buttons above it |
| Accessible name / description | label hid city, dates, up next, progress | name = visible title ("Patna_test"); `aria-describedby` = "Ended 30 May · Patna · 29–30 May · 2 days · 0 of 3 done" (+ up next, not synced, search hit when shown) |
| Nested interactive in the Trips tab | 2 per card | 0 (`[role=button] button, button button` scan: the only remaining hit is the sky legend pill on the map, outside this item) |
| Whole card tappable | yes | yes: a point on the city line hits the open button; the star centre and its 44 px edge hit Star (elementFromPoint) |
| Star name | "Star trip" on every card | "Star Patna_test" + `aria-pressed` |

![after](ux-changes/batch-44/after-trips-all-cities-note.png)

### 5 · "Show all" changes only the list, and says so (UX-F-20)
| | Before | After |
|---|---|---|
| Label | "7 trips hidden by the city filter · Show all" | "7 trips hidden by the city filter (Patna) · Show trips in all cities"; Starred: "Show all trips"; both on: "hidden by Starred and the city filter · Show all trips" (clears both for this list) |
| Effect | cleared `checkedCitiesStateArray` + `compass_active_cities` (Map and Spots changed too) | list-only override in sessionStorage tied to the exact city filter; `compass_active_cities` stays `["Patna"]`, Past · 2 → Past · 9 (tested) |
| While overridden | — | "Showing trips in all cities · the map still shows Patna only · Filter by city again" (role=status) |
| Reset | — | changing the city filter drops the override (tested Patna → Paris → Patna: back to 2) |
| Target | 51×20 (48 tall with the batch-35 pseudo area) | real button 144×44 |
| Empty card | "Clear the city filter to see all trips" | "Only this list changes · the map keeps its city filter." + same action |

![before](ux-changes/batch-44/before-trips-showall-card.png) ![after](ux-changes/batch-44/after-trips-all-cities-note.png)

**Tests:** harness (390×780 iframe, POSTs intercepted: 12 trip syncs from star toggles, none sent); `node` syntax check on the 4 JS files; calendar: 6–8 Jan → 20 Jan asks, Keep keeps, New dates restarts, tap before start restarts, remove → gap summary, arrows/Home/End/PageDown move focus, en-GB Monday-first, Clear dates 44 px; share: stubbed `navigator.share` got title/text/url, AbortError silent, no-share fallback copied + toast, menu lists "Share and export" without "Add trip to calendar"; star with `s2gReduceMotion` forced true/false; card hit-tests and describedby; "Show trips in all cities" left the global filter unchanged. localStorage restored to the 36-key snapshot. Not tested on a device: iOS/Android system share sheet, VoiceOver reading order.

---

## 2026-12-23 · Batch 43: say what is hidden, preview moved stops, reorder without dragging, a short stop sheet

**Release:** service worker `save2go-v5-r82` → `save2go-v5-r83`. Files: `spots_v6.js` (hidden-items line, Show with Undo, Filters button), `filter_v6.js` (`v6HideDoneSpots`), `planner_v6.js` (`computeRecalc` dry run, `recalcDiff`, `previewRecalc`, `s2gUndoMoveStops`; `promptRecalculateItinerary` no longer asks first), `itin_tab_v6.js` (drag engine, `moveStop` focus + position, stop sheet disclosures, `updateStopSheet` in place, "moved here · Undo" row, grip hidden on 1-stop days), `trip_form_v6.js` (`snapOf` + `tryClose` copy), `style.css` (batch 43 block at the end), `sw.js`. Screenshots: `ux-changes/batch-43/`.

**Why these five:** the trip-day loop after something goes wrong: spots that seem lost from the list (E-38), stops that need to move to later days (F-02), reordering a day (F-06), editing one stop (F-07) and changing the whole plan (F-11). Built on batch 9 / 17 / 29 (visited-hidden line, one filter count), 12 (action names), 36 (one drag-to-dismiss routed through `tryClose`), 37 (`s2gUndo` service, Recent changes), 38 (vocabulary: visited, trip, day, stop).

### 1 · Say what is being hidden in Saved spots (UX-E-38)

| | Before | After |
|---|---|---|
| Header for Paris, hide visited on (683 saved) | "310 spots in Paris" and, below, "3 visited spots hidden · Show"; 290 spots removed by the global filters were not mentioned anywhere | "310 spots in Paris" + one line "290 filtered out · **Filters (1)**" and "3 visited hidden · **Show**" (44 px buttons, filter count from the batch 29 helper) |
| Show (visited) | turned hide-visited off, no Undo | turns off only hide-visited → 312 spots, snack "Showing visited spots · Undo"; Undo → back to 310 and the line returns (tested) |
| Filters | — | opens the filter sheet |
| Day plan mode | — | line not shown (day mode already lists every stop, batch 33) |

![after](ux-changes/batch-43/e38-hidden-line.png)

### 2 · Show what "Move unfinished stops" will change, then Undo where you look (UX-F-02)

| | Before | After |
|---|---|---|
| Order | generic yes/no ("Fits the rest of today…") → 350 ms loader → plan rewritten | dry run on a copy (loader only if > 300 ms) → confirm that lists the changes → apply |
| Confirm copy (test trip, 12 stops today at 22:xx, 3 left over from yesterday) | no counts | "Too late to fit more today, so today's unfinished stops go to later days. · 11 stops move: Palais Royal → Day 3, Petit Palais → Day 4, … and 7 more · 5 stops get a new time: … · 1 extra day suggested · Booked times stay put. You can undo this right after." Button "Move to later days" (else "Move stops") |
| Nothing to move | loader, then a "Nothing to change" sheet | dialog "Nothing to move · Your plan already works. No stop needs a new day or time." before anything changes |
| After applying | "Plan updated" sheet with only "Done"; Undo only in ⋯ › Trip actions | 9 s snackbar "11 stops moved · 1 extra day suggested · Undo" (s2gUndo, also in Recent changes) + "Unfinished stops were moved here or re-timed · Undo" on each changed day when the older banners (which already carry "Undo moved stops") are not shown |
| Undo | — | restores days, notes, banners and snapshots exactly (days JSON identical to before: true) and syncs (1 POST, I-02) |
| Error | days restored, banners not, sheet | nothing was changed yet (dry run): "Couldn't work out the moves … Your trip was not changed" (I-16) |

![after](ux-changes/batch-43/f02-preview-confirm.png)
![after](ux-changes/batch-43/f02-after-apply-undo.png)

### 3 · Reorder without dragging, and a scroll-aware drag (UX-F-06)

| | Before | After |
|---|---|---|
| Hit test during drag | row rects measured once; after auto-scroll the stop landed rows away from the finger | content coordinates (start rects + scroll delta) every frame |
| Edge scroll | 8 px only while the finger moved | `requestAnimationFrame` loop, speed ∝ depth into the 60 px zone, also while holding still |
| Synthetic test, 12-stop day: drag stop 1 to the bottom edge and hold 2.5 s | — | list scrolled 30 → 3800 of 3838 px; stop landed at position 12 of 12 |
| pointercancel | still committed the move | snaps back, nothing moves (tested: order unchanged) |
| Arrow keys on the grip | moved, re-rendered, focus lost to `<body>` | focus stays on the moved grip (tested) |
| Non-drag route | none | stop sheet: "Stop 4 of 12 · Move up · Move down · Move to day…" (44 px); sheet stays open and updates |
| Announcement | "X moved · times updated" | "X moved to position 2 of 12 · times updated" in the snackbar live region |
| 1-stop day | draggable grip | no grip |

### 4 · A short stop sheet that is not rebuilt on every time edit (UX-F-07)

| | Before | After |
|---|---|---|
| Rows on open | ~18 (4 quick, 3 time, 6 booking/notes/price, up to 5 change) | 6: quick actions · Time (summary "6:05 pm–7:35 pm · 1 h 30 min · time kept") · Booking and notes (summary) · Order row · Change (swap, move day, skip) · Remove from trip (last, separate) |
| Booked stop | — | Booking and notes opens by default; open/closed state remembered |
| Visited stop | disabled time rows | no Time row |
| Change Starts | whole sheet rebuilt (`openStop`), focus lost, scroll reset | same DOM node (sameNode true), focus kept on the field, header/summary/"Time is kept" patched |
| Change Time there | rebuilt | scroll 101 → 101, focus kept |
| Silent pin on Starts | not said | "Time is kept" beside Starts (role=status) and "· time kept" in the summary |

![after](ux-changes/batch-43/f07-short-stop-sheet.png)

### 5 · Protect re-plan edits and name the outcome (UX-F-11)

| | Before | After |
|---|---|---|
| Re-plan, step 1–2, after a change, overlay / Esc / ✕ / drag-down | closed silently, edits lost | "Discard changes?" · Discard / Keep editing (tested overlay on step 2 and drag-down on step 1) |
| Changed, then changed back | — | closes without asking (snapshot compare) |
| Opened and closed without changes | — | closes without asking |
| Step 3 | "Keep the current plan?" / "Keep current plan" | "Leave without re-planning?" · Leave / Stay |
| Back / Next | values kept (state object) | still kept (pace "Relaxed" survives Back → Next) |
| New trip / Copy to new dates | "Discard this trip?" / Discard / Cancel | Discard / Keep editing |

**Tests:** `node` parse of all touched JS; harness 390×780 iframe with a temporary test trip (4 days, 12 stops today) created inside the iframe only: E-38 counts and Show/Undo; F-02 dry-run confirm, apply (1 POST captured), day-header Undo (exact restore, 1 POST); F-06 synthetic long-day drag with held edge scroll, pointercancel, Arrow-key focus, sheet Move up; F-07 row census, Starts / Time there in place; F-11 five close routes across steps. No console errors. localStorage restored (36 keys, identical); 10 sync POSTs intercepted, none sent. Not done: long-press-to-lift on touch (grip keeps `touch-action: none`, so a scroll that starts on the grip still drags), day-chip "2 moved" badges.

---

## 2026-12-23 · Batch 42: Add spot waits for the server, starts from a link, list headers stay put

**Release:** service worker `save2go-v5-r81` → `save2go-v5-r82`. Files: `aap.js` (`submitNewSpotToCloud`, new add outbox `s2g_spot_adds`: `_s2gPostAdd`, `_s2gQueueAddFromForm`, `_s2gApplyAddQueue`, `s2gFlushSpotAdds`; `syncData` keeps queued adds; `switchMasterMenuDashboardTab` re-tap), `index.html` (Add a spot order, paste box, Links group, `#new-save-err`), `ui_v6.js` (paste router `s2gAddSpotRouteLinks`, Paste button, share-target launch, validation order/copy, `s2gRunSync` flushes adds), `spots_v6.js` (queued rows, `addretry`, star/visited acknowledgment, sticky header state, `v6SpotsToTop`), `style.css` (batch 42 block), `manifest.json` (`share_target`), `sw.js` (share-target navigation served from cache). Screenshots: `ux-changes/batch-42/`.

**Why these five:** they are the add-a-spot loop end to end: getting the link in (E-33), the form's order (E-35), not losing what was typed (E-29), then finding and acting on the spot in a 300-row list (E-36, E-37). Built on batch 11 (inline validation, suggestions), 21 (Saved X · Show, pending row, duplicate note), 33 (write queue and row states, reused for the add queue's pattern), 40/41 (sheet, labels, Star switch).

### 1 · Keep the form until the server confirms; queue offline adds (UX-E-29)

| | Before | After |
|---|---|---|
| Request | `no-cors` POST; opaque reply always counted as success | `cors` + text/plain (simple request), reads `{result}`; 20 s limit |
| Server error (stubbed `{"result":"error"}`) | fields cleared, sheet closed, spot lost | sheet stays open, all values kept: "Couldn't save Rooftop bar test. The server couldn't save it, so nothing was added. Your details are still here." · Try again · Save on this phone, send later |
| Network error while "online" | blocking dialog | same inline box: "Couldn't reach the server, so it may not have been added"; Try again reuses the same `client_id` |
| Offline Save | dialog "You're offline…" (nothing kept beyond the open form) | sheet closes, snack "Saved X on this phone. It will be added when you're online (2 waiting)"; row "Will add when online"; header "2 new spots will be added when online" |
| Back online | — | queue sent in order once (2 queued → 2 POSTs; a second `online` event → 0), rows become "Saved, syncing", then the sync; a retried entry already in the synced list is dropped with no POST |

![after](ux-changes/batch-42/after-e29-server-error-keeps-form.png)
![after](ux-changes/batch-42/after-e29-offline-queued-row.png)

### 2 · Start from the link the user already has (UX-E-33) ◐

| | Before | After |
|---|---|---|
| First thing in the sheet | empty "Link (Instagram or website)" field | "Paste a Google Maps or Instagram link" box + 48 px Paste button (reads the clipboard only on that tap) |
| Routing | user picks one of two fields | by host: Maps (google.*/maps, maps.app.goo.gl) → Google Maps link, else → Instagram/website link; several links in one text are split |
| Prefill | none | Maps `/place/<Name>,…/` fills an empty Name ("Café Kitsuné Palais Royal") and City when the text names one of your cities; tested: 1 paste → 4 fields |
| Feedback | — | "✓ Added: Google Maps link, name, city, Instagram or website link. Check the fields below." / "⚠ That isn't a link…" / "⚠ Nothing to paste…" / clipboard refused → "Long-press the box above and choose Paste" (live region) |
| Share from Instagram (Android) | not possible | `share_target` → `./?share=1&url=…` opens Add a spot prefilled (not tested on a device; iOS has no Web Share Target, the Paste button covers it) |

Not done: "Let AI fill this in" inside the form.

![before](ux-changes/batch-42/before-e33-e35-add-form-order.png)
![after](ux-changes/batch-42/after-e33-e35-paste-first-form.png)

### 3 · Order by what is required, one link rule (UX-E-35)

| | Before | After |
|---|---|---|
| Order | Link, Google Maps link, City, Category, Name (5th), Notes, Star | Paste box, Name (required), City, Category, Notes (optional), Links group, Star |
| Optional fields | unmarked; empty Category silently became "General" | "(optional)"; Category hint "Left empty, it's saved under General." |
| Link rule | only after a failed Save ("Add a link or a Google Maps link") | stated once, before Save, in the Links legend: "Add at least one. A Google Maps link puts the spot on the map." |
| First error focused | Instagram link | Name (tested: empty Save → focus `new-keyword`) |

### 4 · Sticky group headers, re-tap the tab to go to top (UX-E-36)

| | Before | After |
|---|---|---|
| Header at scrollTop 3000 | none on screen (`position: static`) | "Near Conciergerie 48" pinned under the list header, hairline when stuck; the next group's header pushes it up |
| Re-tap active Saved spots tab | nothing (returned at once) | scrolls to top (3000 → 0; smooth, instant with Reduce Motion), focus on the "Saved spots" heading |

![before](ux-changes/batch-42/before-e36-list-scrolled-no-header.png)
![after](ux-changes/batch-42/after-e36-sticky-group-header.png)

### 5 · Star and visited acknowledge on the row (UX-E-37) ◐

| | Before | After |
|---|---|---|
| Honest state | batch 33: Syncing / Will sync when online / Not saved + Retry / Undo change (kept) | unchanged |
| Tapped control | swapped for a new element, colour change only | new star / check pops 1 → 1.3 → 1 in 180 ms with a ring; repaints from the write queue wait 520 ms so the pop isn't cut; Reduce Motion: no scale |
| Row position after a star | moved by re-ranking (148 px and 2397 px in two taps) | stays under the finger: 0 px at tap and after 900 ms (3 taps) |
| Time to feedback | — | ~155 ms (list still rebuilt; in-place patch not done, target 100 ms) |

![after](ux-changes/batch-42/after-e37-star-pop.png)

**Tests:** syntax check on `aap.js`, `ui_v6.js`, `spots_v6.js`, `sw.js`; `manifest.json` parses. Harness at 390×780 with every Sheet POST captured and answered locally (success, `{"result":"error"}`, network failure; nothing sent): server error and network error keep the form, success closes with "Saved X · Show", offline queue of 2 → rows + header line → sent once on `online`, dedupe of an already-synced retry, paste routing (Maps + Instagram in one text, non-link, empty, clipboard refused), validation focus and link-rule copy, sticky header at scrollTop 3000, tab re-tap to 0 with heading focus, star/visited pop and row position. localStorage restored (`[true, 36]`). Needs the user: test the share target on an Android phone after deploying; server-side de-duplication by `client_id` would need an Apps Script change + redeploy (not done).

## 2026-12-23 · Batch 41: honest AI steps and copy, a real Star switch, kept drafts, banners with buttons

**Release:** service worker `save2go-v5-r80` → `save2go-v5-r81`. Files: `aap.js` (`_AI_ASSIST_STEPS`, `_aiAssistStep1/3`, `_aiAssistSetProgressStep`, `_s2gAiError`, draft restore/expiry, `_aiAssistClearDraft`, `s2gSetFormStar`, `toggleFormPriorityState`, `toggleQuickAddModal`, `submitNewSpotToCloud`), `index.html` (Add a spot labels, Star switch row, AI step labels, Draft restored note, "Add with AI", "Try again"), `ui_v6.js` ("Save spot" after the duplicate note), `spots_v6.js` (Saved spots banners), `style.css` (batch 41 block), `sw.js`. Screenshots: `ux-changes/batch-41/`.

**Why these five:** all five are places where the add flows said one thing and did another: progress dots one step behind the title, a star pill that silently starred the next spot, an error that promised a kept result that closing threw away, a draft that came back with no cue, and banners that asked for an action without offering one. Reused, not duplicated: batch 28 switch (`role=switch`, ✓ knob, row tap), batch 38 location ask (via `handleGpsBadgeClickAction`), batch 33 Submit hint, batch 21 success copy. `ai_assist.js` is not loaded by `index.html` (only listed in `sw.js`), so nothing there changed.

### 1 · AI progress steps match the title (UX-E-21)

| | Before | After |
|---|---|---|
| Titles | "Reading your text…" → "Response received" (900 ms cosmetic pause, "2 spots extracted — verifying data structure…") → "Saving…" | "Reading your text…" → "Saving…" ("Found 2 spots. Adding them to your saved spots.") → "2 spots added"; no fake pause |
| Dot labels | "AI Analysis" / "Saving" / "Verified": during "Response received" the active dot said "Saving", during "Saving…" it said "Verified" | "Reading" / "Saving" / "Added": active dot label = title word at every step (tested: step 1 → "Reading", step 2 → "Saving") |
| Label size / colour | 12 px, pending #8c95a8 (batch 21) | unchanged (12 px, ≥ 4.5:1); stepper `aria-hidden`, the title stays the one live region; database icon → cloud-upload |

![after](ux-changes/batch-41/after-ai-saving-step.png)

### 2 · Sentence-case, outcome words in add/AI copy (UX-E-24)

| | Before | After |
|---|---|---|
| Add a spot labels | "Reference link", "Maps link", "Spot name" (batch 40 had already removed ALL CAPS and "Add New Spot") | "Link (Instagram or website)", "Google Maps link", "Name" |
| Buttons | "Save" (also restored to "Save" after the duplicate note), AI "Submit", "Retry" | "Save spot" everywhere, "Add with AI", "Try again" |
| Star control | "Prioritize?" → "Normal" / "★ Starred" pill | "Star this spot" switch (change 3) |
| Saved spots name | "Check Saved Spots before…" | "Check Saved spots before…"; no "database" or "..." left in either sheet (grep) |

### 3 · "Star this spot" is a real switch and resets (UX-E-25)

| | Before | After |
|---|---|---|
| Semantics | `<button>` text "Normal" ↔ "Starred", no role / state | `role=switch`, `aria-checked`, named by its label "Star this spot"; ✓ knob; whole 52 px row toggles |
| After a starred save | form reopened with `formPriorityState = "Starred"`; next spot posted `priority: "Starred"` silently | switch off, state "Normal" (tested: save starred → reopen → `aria-checked=false`) |
| Failed save | — | switch keeps its state with the rest of the form (tested offline) |
| Open | — | a form that opens empty starts off; a kept draft keeps its switch |

![after](ux-changes/batch-41/after-star-switch-on.png)

### 4 · AI error copy promises only what is kept; visible draft (UX-E-26)

What actually happens (checked in `aap.js`): nothing is written before the AI answers; the text draft is kept in `localStorage`; the AI's answer is kept in memory only while the sheet is open (Try again reuses it without a second AI call) and is dropped on close.

| | Before | After |
|---|---|---|
| Save failure | "The AI read your text, but saving failed. Nothing was added. Tap Retry to save the same result." / "Retry" | "Nothing was added. Your text is saved. Try again to add the spots." / "Try again" (tested: Try again sent only `ai_assist_write`, no new `ai_assist_process`) |
| Save timeout | "It may still have been saved. Check Saved Spots…" | "The spots may still have been added. Check Saved spots before you try again, so they aren't added twice." |
| Reopen with a draft | old text back silently, any age | "Draft restored" + 44 px "Clear"; drafts older than 7 days dropped (`ai_assist_notepad_draft_at`); cleared after a successful add |

![before](ux-changes/batch-41/before-ai-save-error.png) ![after](ux-changes/batch-41/after-ai-save-error.png) ![after](ux-changes/batch-41/after-ai-draft-restored.png)

### 5 · Saved spots banners get real buttons (UX-E-27)

| | Before | After |
|---|---|---|
| "You're far from these spots…" | inline underlined "Group by area" link inside the sentence, 38 px | sentence + "Group by area" button, 44 px |
| "Turn on location…" | no action | "Turn on location" button, 44 px → batch 38 just-in-time ask or blocked-location help; the list re-sorts on the first fix (tested with a simulated fix); "This browser can't share location" with no button when unsupported |

![before](ux-changes/batch-41/before-location-banner.png) ![after](ux-changes/batch-41/after-location-banner.png)

**Tests:** syntax check on `aap.js`, `spots_v6.js`, `ui_v6.js`; harness at 390×780 with AI calls stubbed (`ai_assist_process` answered locally; `ai_assist_write` captured by the POST interceptor, never sent): step labels at each stage, save error copy, Try again without a second AI call, stubbed success "2 spots added" and draft cleared, draft cue / Clear / 7-day expiry, Star switch role/state/row tap/reset after save/kept after failed save, banner button heights and Turn on location wiring. localStorage restored (`[true, 36]`). Not changed: duplicate rows after a lost save response need an idempotency key in the Apps Script (register E-7).

---

## 2026-12-23 · Batch 40: share tonight's sky, edge chips, reversible trip delete, add/AI sheets, visible duplicates

**Release:** service worker `save2go-v5-r79` → `save2go-v5-r80`. Files: `aap.js` (`_sgShareText`, `sgShareTonight`, share context in the sky render, AI Assist opener), `index.html` (Share tonight button; Add a spot and AI Assist shells), `itin_map_v6.js` (off-screen chip layout), `itin_tab_v6.js` (soft delete, Undo, deferred cloud delete, Recently deleted), `spots_v6.js` (folded saves), `ui_v6.js` (one backdrop rule), `back_v6.js` (focus return to the + button, `s2gNoteOpener`), `style.css`, `sw.js`. Screenshots: `ux-changes/batch-40/`.

**Why these five:** each one is a place where the app hid something from the person: the sky verdict couldn't leave the app, far stops floated over the route as tiny chips, a trip delete claimed to be final while not being so, the two add sheets looked and behaved unlike every other sheet, and folded duplicates acted on a twin nobody could see. Reused, not duplicated: batch 20/34 verdict sentence, batch 24 safe-area tokens, batch 25 z-index scale, batch 35 dialog semantics, batch 36 drag-to-close, batch 37 `s2gUndo`.

### 1 · Share Tonight's sky (UX-D-33)

| | Before | After |
|---|---|---|
| Share action | none (no `navigator.share` in sky code) | "Share tonight" under the best window, 44 px, hidden while loading / on error |
| Text | — | "Tonight's sky in Paris, Wed, 23 Dec: Poor night for stars. A bright moon (100% lit) is up all night; best for the moon and planets. No clear spell tonight. Score 31 of 100 (Poor). via Save2Go" + app link |
| Privacy | — | city name only, no coordinates (checked: no `dd.ddd` numbers in the text) |
| No Web Share | — | copied to the clipboard + "Copied" toast (3 s); copy failure says how to copy by hand |
| Measure | — | local counter `s2g_sky_shares` (never sent) |

![after](ux-changes/batch-40/d33-after-share-tonight.png)

### 2 · Off-screen chips at the edge (UX-B-21)

| | Before | After |
|---|---|---|
| Size | 30 px tall, 12 px text | 44 px tall, 13 px text, tabular figures, solid surface |
| Position | inset ellipse 85 px inside the side edges, over the route (e.g. "3 · 504 km" on stop 2's leg) | 8 px inside the free map area, measured live: below header + chips, above day bar / FAB / tab bar, off the rail, info pill and map credit; frame inset by `--v6-safe-left/right` |
| Same direction | second 150 km group pushed to the next sector; −4/+4 (west) not treated as one | one chip per direction; west −4/+4 merged ("3, 8 · 307 km"); > 3 stops → "5 stops · 176 km"; a chip with no free spot merges into its neighbour |
| Layer | raw `z-index: 350` | `--z-map-chips` token in the batch 25 scale |
| Measured (8-stop test day, 4 zooms) | — | chip overlaps 0, chips on controls 0, min height 44 px |

![before](ux-changes/batch-40/b21-before-offchips.png) ![after](ux-changes/batch-40/b21-after-offchips-edge.png)

### 3 · Delete trip is reversible and honest (UX-F-27)

| | Before | After |
|---|---|---|
| Dialog | always: "…will be removed from all your devices. This can't be undone." | none for trips without bookings; trips with booked times, codes or tickets: "It has 2 booked stops… It leaves this phone now and your other devices when it syncs. You can undo right after, or restore it from Recently deleted in Trips for 7 days." |
| After delete | toast "Deleted “X”", no Undo | "Deleted “X”" · Undo (10 s, `s2gUndo`, also in Account › Recent changes) |
| Cloud | delete POST at once | queued, sent only after the Undo window (tested: 0 POSTs at Undo, 1 `sync_itinerary:delete` after 10.5 s); reload inside the window → sent at next start (tested) |
| Recovery | none | "Recently deleted · N" under the trips list (and on the empty screen), 7 days, per profile, Restore; Restore after the delete was sent re-uploads (tested: 1 `sync_itinerary:save`, toast "Restored “X” · syncing it to your other devices") |
| Map | day filter could point at a deleted trip | itinerary day filter cleared if it was that trip |
| Still open | — | tombstones so another device cannot bring a deleted trip back (I-06) |

![after](ux-changes/batch-40/f27-after-deleted-undo-snack.png) ![after](ux-changes/batch-40/f27-after-recently-deleted-sheet.png)

### 4 · Add a spot and AI Assist on the V6 sheet (UX-E-11)

| | Before | After |
|---|---|---|
| Shell | slate-900, `rounded-t-3xl`, blurred slate scrim | `.v6-sheet-body` (#121826, 20 px radius, grabber, batch 36 drag-to-close), 45 % black scrim |
| Title | gradient-clipped text; "AI Assist Smart Entry" 13 px black | 18 px weight 500, accent icon; "Add a spot" / "AI Assist" |
| Primary | pink→purple gradient | solid `--v6-accent-fill` (rgb 109 90 230), 48 px |
| Inputs | 16 px (batch 11) on slate fields | 16 px on V6 fields, 2 px accent focus ring |
| Backdrop | Add a spot: nothing; AI: closes | both close; first tap with the keyboard up only hides it |
| Focus | Escape closed, focus fell to `<body>` | focus in on open, back to + on close (back_v6 now un-hides + before returning focus, counts fixed elements as visible, and AI Assist names its opener) |
| Kept | — | inline validation, City/Category chips, duplicate note, AI data-use line, draft; no "Discard?" because closing never loses typed text |

![after](ux-changes/batch-40/e11-after-add-spot-sheet.png) ![after](ux-changes/batch-40/e11-after-ai-assist-sheet.png)

### 5 · Folded duplicates you can see (UX-E-16)

| | Before | After |
|---|---|---|
| Label | "· 2 saves", 12.5 px text inside the row button | "Saved 2 times · Show both ⌄" button, 44 px, `aria-expanded` |
| Twins | hidden; their notes/link invisible | listed in place: "Save 1 of 2 · Category: Food · Link: instagram.com/p/AAA · Maps link: none · Notes: From Instagram" (only fields that differ) |
| Actions | star/visited went to the representative, which could then swap | each save has its own Open / Visited / Star (tested: star on save 2 → one POST for 99902 only); marking the top row visited no longer swaps it (tested: row stays 99901, Visited) |
| End line | "80 duplicate saves folded in" | "81 duplicate saves combined" |

![before](ux-changes/batch-40/e16-before-2saves-label.png) ![after](ux-changes/batch-40/e16-after-show-both-button.png) ![after](ux-changes/batch-40/e16-after-expanded-saves.png)

**Tests:** harness iframe 390×780, POSTs intercepted. D-33: builder fixtures (Lisbon, no city, empty verdict → ""), stubbed `navigator.share` (payload checked), AbortError (no toast), no Web Share → stubbed clipboard + "Copied"; the OS share sheet was not opened. B-21: synthetic 8-stop day, zooms 7/8/12/16, overlaps and control hits measured. F-27: synthetic trips only (no real trip deleted); no-booking delete, Undo, window expiry, reload in window, Restore, booked-trip dialog opened and cancelled. E-11: role/name, computed styles, Escape, backdrop with keyboard up, focus return for both. E-16: two synthetic duplicates. `node` syntax check on every JS file touched; no console errors; localStorage restored (36 keys, identical).

---

## 2026-12-23 · Batch 39: one feedback tier table, a labelled "+" menu, readable sky scores, landscape map, weather units

**Release:** service worker `save2go-v5-r78` → `save2go-v5-r79`. Files: `ui_v6.js` (tier table comment, `s2gInlineError`), `aap.js` (speech bubble → toast, result modals → toast/inline, "+" menu keys and focus, Best sky spots list, numeric legend ends, `s2gFmtPrecip` / `s2gFmtVisibility`, rain amount, visibility line), `itinerary.js` (alerts → toast/inline), `map.js` (sky label and hourly strip sizes), `index.html` ("+" rows, Best sky spots list), `style.css` (speed-dial, best-spots list, landscape block), `sw.js`. Screenshots: `ux-changes/batch-39/`

**Why these five:** they are the "how the app speaks and fits" set: the same kind of message reached people through four channels, the "+" hid three verbs behind glyphs, sky scores lived only in canvas pixels, the map broke in landscape, and the last weather amounts ignored the person's units. Reused, not duplicated: batch 13/25 toast (tones, waits behind dialogs), batch 24/37 Undo snackbar, batch 19/23/31 sky legend, ramp and controls sheet, batch 36 dvh sheets, batch 23/37 unit and locale helpers.

### 1 · One feedback tier table (UX-A-29)

| Tier | Channel | Use for |
|---|---|---|
| 1 | Inline / status at the source (`s2gInlineError`, row status, pill text, role=status counts) | form errors, disabled-with-reason, per-row state ("Not saved · Retry") |
| 2 | Snackbar `v6Snack(msg, 'Undo'\|'Show'\|'Retry', fn)` | a result that can be undone or has one next step |
| 3 | Toast `v6Toast(msg, ms, tone)` | brief info or success, non-blocking errors; nothing to decide |
| 4 | Dialog `v6Alert` / `v6Confirm` / settings confirm | the person must decide, or is blocked by an irreversible failure |

Higher tier wins if two fire for one event; toasts wait behind dialogs (UX-A-34).

| What moved | Before | After |
|---|---|---|
| Speech bubble (7 call sites: "This spot has no map location yet", "No spots on the map for this day / city", "Pick a city first", "No starred spots in …", "No spots scheduled for this day", "Added to Day N") | own 2.6 s bubble, own timer, no live region | tier-3 toast (role=status, "Added…" in the success tone) via `triggerCuteSpeechBubbleHUD`; bubble code kept only as fallback |
| "Switched to X" · "Profile renamed" · "Trips removed from this phone" | result modals with OK | tier-3 toasts (reversible) |
| Rename "No change" | result modal | tier 1 under the rename field |
| "Pick a spot first" · "Already in Day N" | modal `v6Alert` | tier-3 toast (warn / info) |
| Day builder "Pick a city" | modal `v6Alert` | tier 1 under the city select (role=alert, aria-invalid, aria-describedby; clears on change) |
| Day builder "Pick a type of place" | modal `v6Alert` | tier-3 warn toast |
| Kept at tier 4 on purpose | | admin purge results, "Not everything synced" (offers Remove anyway), "Couldn't save the spot", Support info |

### 2 · A labelled "+" menu (UX-B-04)

| | Before | After |
|---|---|---|
| Items | 3 circles 40×40, 11–12 px glyphs, no text (one `title`), on a 75 px arc; route straight up first | 3 rows 48 px tall, icon + 15 px label: **Add a spot** (accent), **Ask AI to add spots**, **Route on map**; stacked above the "+" (56 px step) |
| Order / keys | DOM route → pencil → wand | DOM = visual top → bottom; focus moves to "Add a spot" on open; ↑/↓/Home/End; Escape / phone Back close and return focus to "+" (tested) |
| Outside tap | nothing (glow was pointer-events:none) | dimmed map layer closes the menu (tested) |
| "+" name | "Add a spot or get directions" | "Add a spot, ask AI or plan a route" / "Close add menu" |
| Actions | | same ids and handlers: Add a spot opened the Add sheet, Route on map opened the route sheet |

![after](ux-changes/batch-39/after-portrait-plus-menu-labelled.png)

### 3 · Sky overlay: readable scores and a text route (UX-B-17)

Already done earlier: one band table with numbers (batch 19), single-hue brightness ramp instead of red→green (batch 23), "Colours" switch that stays off and keeps labels (batch 31, UX-D-08).

| | Before | After |
|---|---|---|
| Canvas score labels | bold 10–14 px | bold 12–15 px, dark halo kept |
| Hourly strip labels | 9 px `#64748b` (3.7:1), chips 46 px | 12 px `#a3abbb`, chips 58 px; empty text "No dark hours tonight in this forecast" 13 px |
| Legend bar ends | "Hidden" / "Excellent", 11.5 px | "0 Hidden" / "Excellent 100", 12 px; moon, darkness, window 12 px |
| Screen reader / keyboard | scores only in canvas pixels | **Best sky spots** in the controls sheet: top 5 as 54 px buttons ("82 · Excellent · 38 km NE · best 9 – 10 PM", aria-label "Score 82, Excellent, …"); tap closes the sheet, centres the area and opens its detail bar (82 % shown) |

![after](ux-changes/batch-39/after-sky-best-spots-list.png)

### 4 · Landscape map (UX-B-36)

| 780×390 | Before | After |
|---|---|---|
| Header | 86 px (search row, then chips) | 46 px (search + chips on one row) |
| Bottom bar | 76 px, icon over label | 48 px, icon beside label |
| Rail / info pill top | 124 px | 68 px |
| Rail vs "N spots here" pill | rail 124–272 overlaps pill 258–298 | rail 68–216, pill 286–326, no overlap |
| Free map band | 210 px (104–314) | 284 px (58–342) |
| Spot card | bottom sheet across the middle | right-side panel 380 px, scrolls inside, 51 % of the width free |
| Sheets | 72 dvh, 448 px | up to 100dvh − 12 px, ≤ 560 px, body scrolls (route sheet 378 px, body 371/312 scrolls) |
| "+" menu | | fits: rows 102–262, "+" 274–322 |

Same measurements at 844×390. Portrait is unchanged (rule is `orientation: landscape and max-height: 500px`). Manifest orientation not locked.

![before](ux-changes/batch-39/before-landscape-780x390-map.png)
![after](ux-changes/batch-39/after-landscape-780x390-map.png)
![after](ux-changes/batch-39/after-landscape-plus-menu-labelled.png)
![after](ux-changes/batch-39/after-landscape-spot-card-right-panel.png)
![after](ux-changes/batch-39/after-landscape-route-sheet.png)

### 5 · Weather and sky follow the person's units (UX-D-27)

Already done: batch 37 (UX-0-20) locale dates, the phone's 12/24 h, Temperature Automatic/°C/°F, wind mph with miles; batch 23 Distance units.

| | Before | After |
|---|---|---|
| Precipitation amount | never shown | `s2gFmtPrecip`: "3.6 mm" / "< 0.1 mm"; miles → "0.14 in"; rain sentence adds the 24 h amount ("Showers likely 2 – 5 PM (70%) · about 4.2 mm") |
| Visibility | fetched, never shown | `s2gFmtVisibility` via the distance formatter: "800 m" / "4.2 km", miles "0.5 mi" / "2.6 mi"; Tonight's sky humidity line adds "· visibility 800 m" when under 10 km |
| Wind | | follows Distance units (no separate m/s option) |

**Tests:** `node` syntax check on aap.js, map.js, ui_v6.js, itinerary.js. Harness 780×390 before/after measurements above, 844×390 same; "+" menu: labels 15 px, rows 48 px, focus on first, ArrowDown/ArrowUp wrap, Escape closes with focus on "+", dim-layer tap closes, Add a spot and Route on map open their sheets. Sky: injected 6 samples → 5 rows sorted 82/71/64/47/31, tap → sheet closed, detail bar 82 %, hour label 12 px rgb(163,171,187). Feedback: bubble call → toast text, bubble stays hidden; empty city → inline error with role=alert, aria-invalid, no dialog; cleared on change. Units: mm/in and m/km/mi outputs above. No Sheet POSTs; localStorage restored (36 keys).

## 2026-12-23 · Batch 38: first run, Help and About, Export my data, one word per concept, location asked on first use

**Release:** service worker `save2go-v5-r77` → `save2go-v5-r78`. Files: `ui_v6.js` (new batch-38 block: sheet helper, first run, Help, About, Export, location pre-prompt; first-run hook in the spots pill; copy), `map.js` (location gate), `aap.js` (launch GPS decision, About sub-line, removal dialog note, copy), `index.html` (Settings rows, first-run card, AI Assist data line, Privacy sheet Export button, copy), `style.css`, `itin_tab_v6.js`, `itin_map_v6.js`, `spots_v6.js`, `filter_v6.js`, `trip_form_v6.js`, `planner_v6.js`, `itinerary.js` (copy), `sw.js`. Screenshots: `ux-changes/batch-38/`.

**Why these five:** they are the "first contact and leaving" set. A new user met a browser location prompt before anything else, then an empty map with a bare card; there was no help, no way to take your data with you, and the same things had two or three names ("Itinerary"/"trip", "done"/"visited", "place"/"spot"). Reused, not duplicated: the batch-15 empty-map card, the batch-14 Privacy sheet and Location row, batch-13/23 support info and Report a problem, batch-19 "Sky terms explained", batch-21/26 "Mark visited".

### 1 · First run: one orientation, one action, one visible win (UX-0-16)

| | Before | After |
|---|---|---|
| Empty map, first session of a profile | "No saved spots yet · Add your first spot, or paste a Google Maps link" (no way to hide it) | **"Save spots, then plan trips"** · "Save places you find, from a link or by hand. They go on the map, ready to plan into days." · one button **Add your first spot** (opens Add a spot) · X (28 px visual, 44×44 hit area) hides it for this profile |
| Later sessions with 0 spots | same card | the plain batch-15 card ("No saved spots yet · Add a spot"), unless hidden |
| First save | nothing beyond the "Saved X" snack | the card turns into **"First spot saved"** · "It's on the map and in Saved spots. Save a few more, then plan a day in Trips." · **Plan a trip** (opens Trips) · `aria-live=polite`; once per profile, gone after 20 s, X or the button |
| Tips again | n/a | Settings › Help › **Show first-run tips again** |
| State | none | `s2g_firstrun_v1` {profile: seen, dismissed, won}; local only, no network |

Taps from the map to the first saved spot: 1 (Add your first spot) + fill + Save. Tested: welcome shown with 0 spots and the flag written; button opened `quickAddForm`; adding a spot switched the card to the win (also when the city filter hides the new spot, a case fixed during testing by running the hook before the "No spots match" early return); Plan a trip → `activeTabID` "itinerary"; X → `dismissed` set, card stays hidden on refresh.

![after](ux-changes/batch-38/0-16-firstrun-welcome-after.png)
![after](ux-changes/batch-38/0-16-firstrun-win-after.png)

### 2 · Help sheet and a human About (UX-0-18)

| | Before | After |
|---|---|---|
| Help | none anywhere | Settings › Help and privacy › **Help** (2 taps) → 8 task answers as expandable rows (48 px): Save a spot, Plan a trip, Mark a stop visited, Use it offline, Share a trip, Search with AI, Why location?, Report a problem; 27–34 words each (limit 40); 3 have a button to the control (Add a spot, Open Trips, Report a problem); all text bundled (works offline) |
| About row | "Version 6.0.0", not tappable (long press = admin) | "Save2Go 6.0.0 · What's new and credits" → **About** sheet: name and version, build (from the cache name when installed), What's new (4 lines for this release), Credits (the batch-19 data-source line + Leaflet/OSM, Font Awesome), "Details for support" disclosure (device ID ending, phone type, Copy support info). A 1.5 s press still reveals Admin and doesn't open the sheet |
| Jargon | — | already covered by "Sky terms explained" (batch 19); not duplicated |

The sheets are `.v6-sheet` (raised over Settings, z 1000/1001): Escape closed Help in the test; focus starts on Close.

![after](ux-changes/batch-38/0-18-settings-help-privacy-group-after.png)
![after](ux-changes/batch-38/0-18-help-sheet-after.png)
![after](ux-changes/batch-38/0-18-about-sheet-after.png)

### 3 · Export my data and an honest reversal audit (UX-0-22)

| | Before | After |
|---|---|---|
| Export | none | Settings › **Export my data** (also a button in Privacy and data) → sheet: "683 spots · 9 trips · 0 saved searches", two buttons: **Everything (JSON file)** and **Spots as a spreadsheet (CSV)**; built on the phone from `travelSpots`, `savedItineraries`, `_ssFilters`; nothing is sent |
| File (test profile) | — | `save2go-<profile>-2026-12-23.json`, 1,047,653 bytes, `application/json`, keys app/version/exported_at/profile/counts/spots/trips/saved_searches, counts match memory (683/9/0). CSV `save2go-<profile>-spots-2026-12-23.csv`, 79,920 bytes, UTF-8 BOM, 683 rows, 13 columns (name, city, category, visited, starred, lat, lng, link, ticket link, opening hours, booking, notes, description); quotes/commas/newlines escaped; cells starting with = + - @ prefixed with ' (tested with "=HYPERLINK(1)") |
| Delivery | — | iPhone: share sheet with the file (Save to Files); elsewhere `a[download]`. In the harness only blob generation was tested (no download triggered). On a real iPhone: unverified |
| Empty profile | — | both buttons disabled with "Nothing to export yet. Save a spot first." |
| Unsynced trips | — | note "N trip changes aren't synced yet. They are included in the file." |
| Reversal wording | "Remove data from this phone?" and "Delete trip" were already honest (say what goes, cloud kept / can't be undone, plain Cancel) | both now add "To keep your own copy first, use Export my data" |
| AI Assist | no data-use line | "The text you paste goes to Google Gemini to find the place. Your saved spots aren't sent." (AI search had one since batch 30) |

Audit result (dark-patterns checklist): no confirmshaming (Cancel/Keep data), no pre-checked sharing (booking codes off, batch 22), admin purge hidden (batch 24), no notification prompts. **Open:** there is still no self-service way to delete a profile and its rows from the Google Sheet; that needs an Apps Script action and a product decision.

![after](ux-changes/batch-38/0-22-export-sheet-after.png)

### 4 · One word for each concept (UX-0-24)

Glossary: **spot** = a place you saved · **stop** = a spot placed on a trip day · **trip** = a dated plan (tab "Trips") · **day** = one day of a trip · **visited** = a spot or stop you've been to (data keeps `status: done`) · **saved search** = a search kept in Filters · **place** = any real-world location (a city, an address, a weather place).

| | Before | After |
|---|---|---|
| Tab bar / Tasks tab | "Itinerary" | "Trips" |
| Stops | "Done" / "Not done" / "Mark done" / "All stops done" / "Mark done or skip" / "All of today's stops are done" / "Keeps done, booked…" | "Visited" / "Not visited" / "Mark visited" / "All stops visited" / "Mark visited or skip" / "…are visited" / "Keeps visited, booked…" |
| Spots | "Show done spots", "N done spots hidden", "All matching spots are done", "Places you've already visited", legacy card "Mark done" | "Show visited spots", "N visited spots hidden", "…are visited", "Spots you've already visited", "Mark visited" |
| Saved places as items | "Save a few places first", "3 saved places in a city", "save a place from a link", "Save places you want to visit", day empty "Add places from your saved spots." | "spots" in each; day empty "Add spots from Saved spots to make stops." |
| Itinerary as a word | "Starred itineraries", "Filter itineraries", "Itinerary day", "Filter by itinerary", "Itinerary Days", "No saved itineraries found", "Build Your Itinerary", "An itinerary with this title already exists", "Itinerary Name", "Delete Itinerary", switch-profile "…'s itineraries" | trip in each ("Starred trips", "Filter trips", "Trip day", "Plan a trip", "Trip name", "Delete trip"…) |

Visible-text scan after the change (Map, Settings, Trips tab, a trip day): 0 × "Itinerary", "itineraries", "Mark done", "Not done", "done spots", "are done". Kept on purpose: "Saved places" in the weather sheet (weather locations, not spots), "Change dates and places" (cities and dates), code names and `status: done`. Recalculate/Re-plan naming was already settled (batch 12, "was Recalculate").

![after](ux-changes/batch-38/0-24-trip-day-words-after.png)

### 5 · Location is asked for on first use, with a reason (UX-A-02)

| | Before | After |
|---|---|---|
| Launch | `startLiveHardwareGPSTracking()` on every boot → browser prompt over the loader/landing on a first visit | launch starts GPS only if it can't prompt: permission `granted` (or `denied`, so the batch 5/14 blocked handling still runs), or no permissions API and an earlier fix on this phone; otherwise the pill says "GPS off" (state `not_asked`) |
| First location tap (recenter, GPS pill, hub/Settings Location row, "From my location") | browser prompt with no context (if not already shown at launch) | sheet **"Show where you are?"** "Save2Go uses your location to show you on the map, start routes from where you are and get local weather. Your browser will ask next." · **Show my location** / **Not now** |
| Not now | — | no API call (permission stays `prompt`), toast "Location stays off. Tap the location button any time to turn it on." |
| Returning user | blue dot at launch | unchanged (tested: permission granted → 1 `watchPosition` at launch, state "on") |

Measured with a geolocation call counter: fresh phone (`prompt`, no earlier fix) → **0 calls at launch** (was 1); recenter tap → 0 calls + pre-prompt; Not now → still 0; "From my location" → pre-prompt again; Show my location → 1 call and `s2g_loc_asked_v1=yes`, after which no more pre-prompts.

![after](ux-changes/batch-38/a02-location-preprompt-after.png)

**Tests:** `node` syntax check on all 10 JS files touched; harness at 390×780 with POSTs intercepted (0 sent); permission states faked with a `permissions.query` override; first run with an in-memory test profile; export blobs built and parsed (no download); delete-trip dialog opened and cancelled (9 trips kept); localStorage restored (36 keys, identical). Not tested on a device: iOS share-sheet export, iOS standalone `permissions.query` behaviour.

---

## 2026-12-23 · Batch 37: one Undo model, tabular numbers, and dates, times and temperatures that follow the phone

**Release:** service worker `save2go-v5-r76` → `save2go-v5-r77`. Files: `filter_v6.js` (undo service), `ui_v6.js`, `aap.js` (date/time and temperature helpers), `itinerary.js`, `itin_tab_v6.js`, `itin_map_v6.js`, `trip_form_v6.js`, `spots_v6.js`, `planner_v6.js`, `map.js`, `ai_assist.js`, `index.html`, `style.css`, `sw.js`. Screenshots: `ux-changes/batch-37/`.

**Why these five:** Undo had been patched in six batches (18, 24, 25, 29, 32, 34) but the third quick action still dropped the oldest Undo and nothing listed what could be undone (UX-0-07, UX-E-15 and UX-F-03 are one problem seen from three tabs). The type and locale items are app-wide craft fixes in the same renderers (weather, sky, planner, itinerary, sync stamps).

### 1 · One Undo service with a session history (UX-0-07, UX-E-15, UX-F-03)

| | Before | After |
|---|---|---|
| Model | `v6Snack(msg, 'Undo', fn)` only; newest snack + one stacked older one | `window.s2gUndo.push({label, undo, ttl})`; every `v6Snack(…, 'Undo', fn)` is routed to it, so all 25 Undo call sites use it with their own undo unchanged |
| 3 quick actions (A, B, C) | A's Undo silently gone; B stacked above C | One snackbar: "C done" / "3 changes · all in Account › Recent changes" / **Undo last**; A, B, C all kept |
| Second Undo | not possible once replaced | Undo last → newest undone; the change before it (if under 1 min old) returns on the snackbar for 8 s → Undo → undone too (tested with two real "Filters cleared": Paris restored, then Starred restored) |
| History | none | Account menu › **Recent changes** (row appears once there is one): last 5 of this session for this profile, 15 min max, ages, "Undone"; last in, first out, so an older snapshot never overwrites a newer edit |
| Duration | 8 s default; itinerary 6 s, trip form 7 s | 8–10 s for every Undo (6/7 s raised to 8 s, 9 s kept); paused on press/hover/focus (batch 24) **and while the app is in the background** |
| Target / announce | 59×44 px | 86×44 px ("Undo last"); sheet Undo 67×44 px; snackbar `role=status` polite; sheet list `aria-live=polite`; sheet is a `.v6-sheet` (Back/Escape/focus via back_v6.js; Escape tested) |
| Measure | none | local counters `s2g_undo_stats` {shown, tapped}; never sent |

![after](ux-changes/batch-37/after-undo-snack-2-changes.png)
![after](ux-changes/batch-37/after-recent-changes-sheet.png)

Not migrated (own mechanisms, left as they are): itinerary.js "Undo moved stops" (persistent recalculation notice with confirm and its own snapshot), the legacy done-card "Undo" toggle, Saved spots "Undo change" for failed writes (batch 34, tied to the write queue). Non-Undo snack actions ("Show", "Retry", "Try again", "Back to tasks", "Add to Day N") stay plain snacks.

### 2 · System font stack and tabular figures (UX-0-14)

| | Before | After |
|---|---|---|
| font-family in style.css | none for html/body (only Tailwind's runtime `font-sans`) → browser serif if the CDN fails | `--s2g-font` system stack on `html, body, body.font-sans`; `--s2g-mono`; form controls inherit; `text-size-adjust: 100%` |
| Tailwind script removed (test) | no rule to fall back on | body and sheets still `system-ui, -apple-system, …` |
| ai_assist.js | named `'Inter'` (never loaded) | `var(--s2g-font)` |
| Tabular figures | 9 rules | one rule over hourly times/temperatures, weather hero, sky scores, counts, chips, row subs, stop times, distances, currency input/result/rate, calendar grid, snackbar, `.num` (computed `lining-nums tabular-nums` checked) |

### 3 · Dates, 12/24 h and units follow the phone (UX-0-20)

| | Before | After |
|---|---|---|
| Helper | ~12 forced `'en-US'`/`'en-GB'` calls, 6 hand-built AM/PM strings, the rest browser default | `s2gFmt` (time, hm, hour, hourRange, day, date, weekday, monthYear) + `s2gUiLocale()` / `s2gTimeOpts()`: English words, the phone's order and hour cycle (de-DE → en-DE, ja-JP → en-JP) |
| Weather, en-US | 9 PM, °C | 9 PM, 48°F |
| Weather, de-DE | 9 PM, sunrise 8:42 AM | 21:00, 9°, sunrise 08:42 · 16:57, golden hour 15:57 – 16:52 |
| Planner day | "Thu 17 Dec" for everyone | en-US "Thu Dec 17"; en-GB/de "Thu 17 Dec" |
| Sky range | "9 – 11 PM" | en-US "9 – 11 PM"; en-GB/de/ja "21:00 – 23:00" |
| Itinerary times | "09:30 AM" (itinerary.js), browser default (V6) | en-US "9:30 AM"; en-GB/de/ja "09:30" |
| Temperature | always °C | Settings › **Temperature**: Automatic / °C / °F next to Distance units; Automatic = °F in the US (and LR, MM, BS, BZ, KY, PW…); data stays °C, only display converts |
| Wind | always km/h | follows Distance units: mph with miles (en-US, en-GB), km/h otherwise |

![after](ux-changes/batch-37/after-weather-en-US-12h-F.png)
![after](ux-changes/batch-37/after-weather-de-DE-24h-C.png)

Left as is: the legacy itinerary time drum picker (AM/PM wheels) is still 12 h; `smart_search.js` sends `language: 'en-US'` to the search API (a request, not display); `_s2gTzOffsetMin` keeps `en-US` for parsing only; currency code disambiguation (US$, CA$) not done.

**Tests:** `node` syntax check on all 11 touched JS files. Harness before: 3 quick Undo snacks → only B and C visible (A lost), Undo 59×44. After: one snackbar "3 changes · Undo last" 86×44; history capped at 5; Undo last twice reverts X2 then X1; two real "Filters cleared" undone in reverse order; Recent changes opens from the hub (59 px row), Undo 67×44 with focus, Escape closes; ttl 5000 → 8000. Locale stubs (`navigator.language` in the iframe) en-US / en-GB / de-DE / ja-JP: hours "3 PM" / "15:00", ranges and dates as above, °F only for en-US, mph for en-US/en-GB. Tailwind script removed → body font still the system stack. Temperature row: °F → "48°F", hint "Always Fahrenheit.", back to Automatic (key removed). localStorage restored (36 keys, identical).

## 2026-12-23 · Batch 36: one sheet behaviour everywhere: drag to close, nothing behind closed sheets, dvh and 320 px / 200 % reflow

**Release:** service worker `save2go-v5-r75` → `save2go-v5-r76`. Files: `back_v6.js`, `style.css`, `index.html`, `sw.js`. Screenshots: `ux-changes/batch-36/`.

**Why these five:** four backlog items describe the same false promise: every sheet draws a grabber that does nothing (filter sheet, spot card, trip sheets). Batch 35 also left two problems: controls in closed sheets could still be reached with Tab, and the + button could be drawn over the currency sheet. UX-0-23 belongs here too, because sheet heights in `vh` and reflow at small sizes decide whether a sheet's header and button stay on screen. Everything is built as one helper in `back_v6.js`, and it uses the same close actions as Back and Escape.

### 1 · One sheet behaviour: drag, Escape, Back, focus, closed sheets unreachable (UX-0-06)

| | Before | After |
|---|---|---|
| Drag-to-dismiss | none (0 handlers; only the agenda reorder used pointer events) | one helper for the top open layer: grabber, header, top 32 px, or content scrolled to the top; the sheet follows the finger (CSS `translate`) |
| Close rule | — | release past 25 % of height, or a flick ≥ 0.5 px/ms after ≥ 30 px → the layer's own close action (LAYERS / ✕), so prompts, focus return and the history guard stay the same; otherwise it springs back in 0.2 s |
| Reduce Motion | — | no slide or spring: the sheet just closes or goes back |
| Never starts a dismiss | — | inputs, sliders, the map, the agenda reorder grip, sideways drags, content that is scrolled (`scrollTop > 0`); an input that has focus is blurred first; the tap at the end of a drag doesn't count as a click |
| Grabber rule | 36×4 decoration, read by nothing / sometimes unlabelled | one rule everywhere: decorative (`aria-hidden`, 13 of 13), 44 px tall × 132 px touch strip; ✕, Escape and Back stay the routes for keyboard and VoiceOver |
| Controls in closed, off-screen sheets reachable by Tab | **41** (filter, route, privacy, day, spots, trip sheets, old filter panels) | **0**: `.v6-sheet:not(.is-open)` is `visibility:hidden` once it has slid away; the older parked panels get `inert` + `aria-hidden` (removed as soon as they open) |
| + button while the currency sheet is open and some close path calls `_setFabsVisible(true)` | drawn on top of the sheet (batch 35 screenshot) | hidden: `body.s2g-layer-open` hides the + and its satellites while any sheet or dialog is open |

![after](ux-changes/batch-36/after-filter-sheet-mid-drag-150px.png)

### 2 · Spot card, filter sheet and trip sheets: the grabber works (UX-B-02, UX-C-08, UX-F-08)

| Sheet (390×780 harness, dispatched PointerEvents) | Short drag | Long drag | Focus after |
|---|---|---|---|
| Filter sheet (702 px) | 60 px → springs back | 260 px → closes | back on the opener |
| Filter sheet, content | scrolled list: 250 px drag → stays open | list at top: 250 px → closes | — |
| Filter sheet, sideways 120 px | stays open | — | — |
| Spot card | 40 px → follows to 35 px, springs back | 300 px from the head → closes via `dismissMapDetailTrayHUDCard` | back on the opener |
| Spots in view | — | 70 px flick in 60 ms → closes | — |
| Settings, Profile (sheet body), Weather, Currency (header), Route, Privacy, Sky overlay, Trip actions | — | 300 px → each closes | back on the opener (all 6 checked) |
| Trip form with a name typed | — | 350 px → field blurred, **"Discard this trip?"**, sheet springs back under it | dialog's Cancel |
| Touch | `touchmove` during a drag is `preventDefault`ed (content does not scroll under the finger) | | |

![after](ux-changes/batch-36/after-trip-form-drag-asks-discard.png)

### 3 · Dynamic viewport units and 320 px / 200 % reflow (UX-0-23, part)

| | Before | After |
|---|---|---|
| Sheet heights in `vh` with no `dvh` | 16 declarations in `style.css`, 13 in `index.html` | each has a `dvh` line after the `vh` fallback (Tailwind `max-h-[90vh]` → `max-h-[90dvh]`); 0 vh-only sheet heights left |
| Horizontal scroll at 320×568, root font 200 % (Map, Saved spots, Itinerary) | none | none |
| Filter sheet, Settings, spot card, trip form at 320 / 200 % | header and primary button visible | same (checked) |
| + button at 200 % | 96×96 (rem `w-12 h-12`), covered the list; its satellites opened in the old place | 48×48 at 16 px (px like its satellites) |
| Saved spots count at 320 / 200 % | "310 spots in …" (title column squeezed to 91 px) | the row wraps; "310 spots in Paris" in full (288 px) |

![before](ux-changes/batch-36/before-saved-320px-200pct-fab-96px.png) ![after](ux-changes/batch-36/after-saved-320px-200pct.png)

Left for later: landscape rules (spot card: UX-B-36, batch 39; sheets: no `orientation` query yet); lifting the footer above the keyboard with `visualViewport`; V6 text is set in px, so it doesn't grow with the root font size. That needs a rem/`-apple-system-body` decision (UX-0-04).

**Tests:** 390×780 harness with dispatched PointerEvents and a TouchEvent, on 13 surfaces (filter, spot card, spots in view, settings, profile, weather, currency, route, privacy, sky overlay, trip actions, trip form, plus Escape on currency and the Discard dialog, and Back via `v6Back.stepBack` on trip actions). Reduce Motion was stubbed: release left no transition, the sheet closed or returned at once. Tab probe of off-screen focusables: 41 → 0 (map markers excluded). + button over currency with a forced `_setFabsVisible(true)`: hidden, and visible again after Escape. Reflow probe at 320×568 / 200 % on 3 tabs and 4 sheets. `node` syntax check on `back_v6.js`. 0 POSTs. localStorage restored (36 keys, identical).

---

## 2026-12-23 · Batch 35: cross-cutting sweep — 44 px targets, dialog names, focus ring, Reduce Motion, copy

**Release:** service worker `save2go-v5-r74` → `save2go-v5-r75`. Files: `style.css`, `back_v6.js`, `map.js`, `itin_map_v6.js`, `aap.js`, `itinerary.js`, `smart_search.js`, `index.html`, `sw.js`. Screenshots and the audit script: `ux-changes/batch-35/`.

**Why these five:** they are app-wide rules that earlier batches fixed screen by screen. This batch measured what was left with one audit script run inside the 390×780 harness on 18 screens (Map, Saved spots, Itinerary, a trip day, spot card, filters, weather, currency, hub, settings, profile, tasks, add spot, AI Assist, route, trip form, settings confirm, the shared v6 dialog), fixed the rest centrally and re-ran the same script.

| Audit (18 screens, unique offenders) | Before | After |
|---|---|---|
| Controls under 44 px (≥ 28) | 26 | 4 (route credit links "OSRM", "FOSSGIS", "OpenStreetMap", "Fix the map", now 30 px tall: inline attribution, documented exception) |
| Controls under 28 px | 9 | 0 |
| Focusable controls with no visible focus ring | 6 | 0 |
| Modal roots without role + aria-modal + name (all 39–43 in the DOM) | 25 | 0 |
| Visible elements animating > 200 ms or looping with Reduce Motion on | 0 (CSS rule from batch 24) | 0, plus 3 JS gaps closed |
| UI labels in Title Case / dev words (whole DOM, user data excluded) | 14 | 1 ("AI Assist Smart Entry", left for batch 41, UX-E-24) |

### 1 · Every primary target 44 px, nothing under 28 px (UX-0-05)

| | Before | After |
|---|---|---|
| `.v6-btn` base (New trip, Show 5 more, dialog buttons) | 40 px (New trip 100×36) | min-height 44 px |
| Star trip | 32×32 | 44×44 hit area (`::after` −6 px), visual 32 |
| "Show all" (hidden-trips note) / "Copy to new dates" | 51×20 / 121×27 | 67×48 / 121×44 |
| Filter sheet chips | 34 visual, 40 hit, row gap 6 | row gap 10, hit 44 (−5 px each side, so neighbours never share a zone) |
| Filter search Go | 34×34 | 44×44 hit |
| Currency: currency buttons, Swap, quick amounts, amount field | 36 / 34×34 / 32 / 36 | 44 / 44×44 / 44 (scroller padding so the hit area isn't clipped) / 44 |
| Settings switches | 44×24 | 44×44 |
| Spots pill on the map | 190×40 | 190×44 (inset limited to 2 px on the map, per the edge case) |
| Sort spots | 137×40 | 137×44 |
| Rename profile, tasks "Muted"/"Not needed" | 36×36, 76×28 | 44×44, 76×44 |
| Add spot: priority pill, city "Clear" | 78×30, 32×18 | 78×44, 44×44 |
| Route: Maps link / Coordinates / Car / On foot | 32 / 34 tall | 44 |

![before](ux-changes/batch-35/before-currency-no-focus-ring-32px-amounts.png) ![after](ux-changes/batch-35/after-currency-focus-ring-44px-amounts.png)

### 2 · Real dialog semantics for every modal (UX-0-08)

| | Before | After |
|---|---|---|
| Where semantics come from | `back_v6.js` added role + aria-modal only to the top layer, never a name; Profile / Tasks / Settings bodies had role but no aria-modal; a wrapper could become a dialog inside a dialog | One shared helper `dialogize()` / `window.s2gDialogize` in `back_v6.js`, run at start, 4 s later and on every open: role (`alertdialog` for settings confirm/purge/result, thematic confirm, GPS), `aria-modal="true"`, `aria-labelledby` → the visible title (or a `[id$=Title]` filled on open, or an aria-label), never on scrims, never nested; if a child dialog left the title/Close outside the modal the semantics move up to the sheet |
| Static check (all modal roots) | 25 of 39 incomplete | 0 of 40 |
| Settings open → Escape | — | role/aria-modal/name present, focus inside; Escape closes, focus back on the avatar button |

### 3 · Visible keyboard / switch focus (UX-0-09)

| | Before | After |
|---|---|---|
| Rule | ~45 per-component `:focus-visible` rules; 12 `outline:none` with no replacement on search fields, sort select, trip-form inputs, currency amount, the v6 dialog's primary button | One global `:focus-visible { outline: 2px solid #7d869a; outline-offset: 2px }` (3:1 on #161c28, touch never shows it); field wrappers (`.v6-search`, `.v6-fsearch`, `.v6-sl-sortsel`, `.v6-conv-row`) get the ring via `:focus-within`; `.v6-input`, the saved-search name and v6 dialog buttons get it explicitly |
| Real Tab presses from the search field (8×) | — | search (ring on the field) → avatar → 6 chips → Filters: every stop 2 px ring |

![after](ux-changes/batch-35/after-map-keyboard-focus-ring.png)

### 4 · Reduce Motion gaps closed (UX-0-10)

| | Before | After |
|---|---|---|
| CSS animations/transitions on 18 screens (Reduce Motion simulated by applying every `reduce` block) | 0 offenders (batch 24's global rule) | 0 |
| One live check | `S2G_REDUCE_MQ` private to map.js; `itin_map_v6.js` read the setting once at load | `window.s2gReduceMotion()` shared; itinerary map reads it per call (day fan-in, stop fly-to) |
| Leaflet zoom animation | pinch / wheel / double-tap zoom always animated | `zoomAnimation` and `markerZoomAnimation` off when Reduce Motion is on at launch (tested: both `false` with Reduce Motion stubbed on) |
| Hidden-pins bubble wiggle | re-fired every 6 s | skipped under Reduce Motion |

### 5 · Copy pass (UX-0-12)

| Before | After |
|---|---|
| Clear Filter (×2), Run Search, Swap User, Create List, Build Itinerary (HTML + JS), Month Year, Confirm Dates, Unscheduled Spots, Unhide All, Confirm Time, Select Itinerary (×2), Select Day | Clear filter, Run search, Switch user, Create list, Build itinerary, Choose dates, Confirm dates, Unscheduled spots, Unhide all, Confirm time, Select trip, Select day |
| GPS Active / GPS Syncing... / GPS Off | GPS on / Finding you… / GPS off (mapped centrally, any caller) |
| Weather words "Partly Cloudy", "Thunderstorm w/ Hail"; moon "Waxing Gibbous" | "Partly cloudy", "Thunderstorm with hail", "Waxing gibbous" |
| Profile list: "Select User" / "Server Error" | "Choose your profile" / "Couldn't load profiles. Check your connection, then reopen." |
| "AI is refining..." , "All Cities", "Hide Completed" | real ellipsis, "All cities", "Hide completed" |
| grep for "OSRM", "Raw:", "AI_ASSIST_CONFIG", "undefined" in user-visible strings | "OSRM" only as a routing credit (proper name); `OSRM error …` stays in console only; AI_ASSIST_CONFIG is in the Apps Script file, not the PWA |

Left on purpose (owned by later batches): "AI Assist Smart Entry" title and "— verifying data structure…" AI progress text (batch 41: UX-E-21, UX-E-24); closed sheets' controls still reachable by Tab and the + button drawn over the currency sheet (batch 36, UX-0-06); the trip card and "Show all" redesign (batch 44).

**Tests:** `node` parse check on all 15 JS files; audit before/after above (18 screens, harness iframe 390×780); static dialog check 0/40; 8 real Tab presses on Map; Settings open → Escape → focus returns to the avatar; Reduce Motion stubbed on: `s2gReduceMotion()` true, Leaflet zoom/marker animation false, 0 motion offenders on Map, filters, hub, trip day; no Sheet POSTs; localStorage restored (36 keys, identical).

## 2026-12-23 · Batch 34: decisions applied — per-profile filters, Undo change for failed writes, moon in the sky score

**Release:** service worker `save2go-v5-r73` → `save2go-v5-r74`. Files: `aap.js`, `filter_v6.js`, `spots_v6.js`, `ui_v6.js`, `map.js`, `style.css`, `sw.js`. Screenshots: `ux-changes/2026-12-23k/`.

**Why these three:** product decisions the user approved on 23 Dec 2026 for UX-A-23, UX-E-01 and UX-D-37/UX-D-30.

### 1 · Each profile keeps its own filters (UX-A-23)

| | Before | After |
|---|---|---|
| Aryan sets Paris + Starred, switches to TestB | TestB saw Paris + Starred (filters were global); Aryan's saved searches stayed in memory | TestB sees its own saved filters (Spain, keyword mode) or defaults (all cities, Starred off, done hidden, no searches, AI mode) |
| Switch back to Aryan | Whatever TestB left on | Paris + Starred + Aryan's active search, badge 2 |
| Undo on "Switched to TestB" | Profile only | Profile and its exact filters (Paris + Starred) |
| Storage | — | `s2g_filters_<user>` (city, categories, Starred, Show done, active search ids, day filter + paused categories, search mode); saved searches reloaded from `compass_custom_filters_<user>`; a day filter for another profile's trip is dropped |

![after](ux-changes/2026-12-23k/a-switched-to-testb-own-filters.png) ![after](ux-changes/2026-12-23k/a-undo-back-to-aryan-paris-starred.png)

### 2 · "Undo change" for failed star / visited writes (UX-E-01)

| | Before | After |
|---|---|---|
| Failed write | Change stays, "Not saved", Retry only | Same, plus **Undo change** on the row's own line ("Not saved · Retry · Undo change"), the header line and the warning toast (second action) |
| Undo change | — | Puts that spot back to the last confirmed value (stored as `prev` on the first unsent change), updates `compass_cache`, removes its queue entry, toast "Change undone · <spot>"; nothing is sent |
| Queue | One entry per spot + action | Unchanged: star → unstar → star gave 1 entry with `prev: "Normal"` |

![after](ux-changes/2026-12-23k/b-failed-star-retry-undo-change.png)

### 3 · The moon counts only while it is in the sky (UX-D-37, UX-D-30)

| Case (Paris, clear sky unless noted) | Before | After |
|---|---|---|
| Full moon up all night | 96 Excellent · "Best 5 PM – 8 AM" | 50 Fair · "Moon up all night" · "A bright moon (100% lit) is up all night; best for the moon and planets." |
| Full moon setting 1:44 AM | 96 Excellent · whole night | 70 Good · "Best window: 2 – 8 AM" · "Bright moon until 1:44 AM — best after it sets (2 – 8 AM)." |
| New moon | 99 Excellent | 99 Excellent (unchanged) |
| 100% cloud + full moon | 10 Hidden | 10 Hidden (cloud cap still on top) |
| 64% moon setting 1:44 AM, light haze | 92 | 76 Good · "Best 5 PM – 8 AM; moon sets at 1:44 AM, darkest after." |
| 99% moon up, 40% low cloud | 86 | 45 Fair |
| Map overlay point (clear, Bortle 3) | 67 for every hour (illum × 0.30) | 88 moon down / 44 full moon up |

How: `s2gMoonGlare` (altitude from `s2gMoonAltRel` at mid-hour, place clock via `_sgSlotDate`) → an hour with the moon up loses illumination × `SG_MOON_MAX` (0.5); down costs nothing. Used by `_sgHourScore` (gauge, sentence, best window, hourly strip), `_sgpDayScore` (planner nights, saved places) and `_sgPointScore` (overlay). Without a known place the old formula is kept.

![after](ux-changes/2026-12-23k/c-moon-sets-144am-verdict.png)

### Decided, no change

- UX-C-19: the Filters badge counts Starred.
- UX-C-32: Recent keeps 8 searches; the restore bin keeps 30 days.
- UX-B-25: closing the spot card after stepping returns to the original view.

**Tests:** harness at 390×780, POSTs intercepted (4 captured, none sent). A: Aryan Paris+Starred → TestB (own/default, no leak) → Aryan (Paris+Starred) → TestB → snack Undo (Paris+Starred). B: stubbed `{"result":"error"}` replies; star and visited failures, row Undo and toast Undo, queue cleared, cache restored. C: synthetic payloads through `_renderStargazingPanel` with `_fetchWeatherDrawerData` stubbed; no weather API calls. `node` syntax check on all touched JS. localStorage restored from the start snapshot (36 keys, identical).

---

## 2026-12-23 · Batch 33: Saved spots — honest star/visited writes, Refresh button, day plan numbers, sort names, AI Submit

**Release:** service worker `save2go-v5-r72` → `save2go-v5-r73`. Files: `aap.js`, `spots_v6.js`, `ui_v6.js`, `index.html`, `style.css`, `sw.js`. Screenshots: `ux-changes/2026-12-23j/`.

**Why these five:** they are the remaining Saved-spots items where the list says something that isn't true (a star "saved" offline, a day plan with renumbered stops, an opaque "Smart order") or where a control only works one way (pull-only refresh, a dim Submit that is still "enabled").

### 1 · Star / visited writes are honest (UX-E-01)

| | Before | After |
|---|---|---|
| Request | `no-cors` POST with an empty `catch`; result unreadable | `cors` POST (text/plain body, a simple request like `register_new_user`); `{result:"error"}` or a network error = failed |
| Offline tap | Same snack as online ("Starred X · Undo"), POST still attempted (1 POST captured with `navigator.onLine=false`) | Snack "Unstarred X. Saved on this phone · will sync when online · Undo"; no POST; row shows "☁ Will sync when online"; header "1 change will sync when online" |
| Local cache | `compass_cache` only written on a full sync → offline reload reverted the star | Written in the same tick, plus queue `s2g_spot_writes` (one entry per spot + action, last wins). Offline reload: star kept, row still "Will sync when online" |
| Reconnect | Nothing | Queue sent on `online`, on return to the app (`visibilitychange`), 4 s after launch and before any sync; queued values are re-applied over a fresh sheet download. Test: 1 POST on `online`, queue `null`, row cleared |
| Failure | Invisible | Row "⚠ Not saved"; header "1 change not saved · Retry"; sticky warn toast "Couldn't save the visited mark for X. It's kept on this phone. Try again." + Retry; cleared (and the toast hidden) once sent |
| Undo | The only feedback, read as proof | Still Undo (reverses the change, queued the same way); the row / header line carry the sync state |
| Row spoken label | no sync state | adds ", syncing" / ", will sync when online" / ", not saved" |

![after offline reload](ux-changes/2026-12-23j/after-e01-offline-row-after-reload.png)
![after failed write](ux-changes/2026-12-23j/after-e01-failed-retry.png)

### 2 · Refresh without the gesture, and a pull that shows progress (UX-E-18)

| | Before (batch 14 already routed the pull through "Sync now" with a result toast) | After |
|---|---|---|
| Non-touch route | None in the list | 44 × 44 Refresh button next to the sort (spins while syncing, `aria-busy`) |
| Indicator text | "Release to refresh…" 11 px `#475569` (≈2.3:1), shown from the first pixel | "Pull to refresh" → "Release to refresh" at 70 px travel (28 px indicator; was a 64 px trigger with a ~26 px indicator) · 13 px `#a3abbb` |
| While syncing | Collapsed to 0 px at release | Held at 40 px with a spinner, "Checking for changes…" until the sync answers (min 500 ms), then "Updated just now" / "Couldn't refresh" / "You're offline" for 1.6 s |
| Early release | — | Snaps back (30 px pull → 0 px) |
| Status line | — | Under the title: "Updated just now" / "Updated 14:05" / "Checking for changes…" / waiting or failed changes (polite live region) |

![after pull](ux-changes/2026-12-23j/after-e18-pull-checking.png)

### 3 · Day plan keeps every stop and the plan's numbers (UX-E-19)

| | Before | After |
|---|---|---|
| Test_1 · Day 2 (8 stops) with Starred only | "0 spots", "No starred spots here", no mention of the day | Tinted band "Day 2 · Fri 29 May / Test_1 · 8 stops · plan order", rows numbered 1–8 as in the plan, note "Every stop in this day is shown, including 8 your filters would hide (8 not starred)." |
| Numbering | 1..K over visible rows only | The plan's position (timeline index + 1) |
| Sort control | Dimmed select (opacity .45), no reason | Hidden; a "Plan order" label in its place |
| Missing spot | Dropped silently | "N stops are no longer in your saved spots." |
| Empty day | Generic filter message | "Day N of <trip> has no stops yet" + Show all spots (not exercised in the harness) |
| "Show all spots" | 34 px | 44 px |

![before](ux-changes/2026-12-23j/before-e19-day-starred-only.png)
![after](ux-changes/2026-12-23j/after-e19-day-plan-order.png)

### 4 · Sort and group names (UX-E-20)

| | Before | After |
|---|---|---|
| Default option | "Smart order", rule only in a desktop `title` | "Automatic"; meta line "310 spots in Paris · by area" (or "· nearest first") |
| A–Z | "A–Z" | "Name" |
| Group labels | "Elsewhere in the city", "Spots", "Barbizon area · 50 km out", "Further out" | "Elsewhere", "Around the centre", "Barbizon · 50 km away", "Further away" ("Near X" unchanged) |
| Group count | Plain 13 px number | Quiet pill badge (12 px, `#1a2030`); section name "Near Conciergerie, 48 spots" |

![after](ux-changes/2026-12-23j/after-e20-automatic-by-area.png)

### 5 · AI Assist Submit is really dim and explains itself (UX-E-23)

| | Before | After |
|---|---|---|
| Empty state | `opacity:.45; pointer-events:none`; focusable and announced as enabled; Enter/Space went through | `aria-disabled="true"` (announced dimmed), still focusable and tappable |
| Empty Submit | Red banner "⚠ Please paste or type some travel data before submitting" | Inline 13 px hint with an info icon "Paste a link or describe a place first." (`role=status`), focus moved to the text box, 0 requests |
| Typing | — | Hint hides, `aria-disabled="false"`, opacity 1 |

![after](ux-changes/2026-12-23j/after-e23-empty-submit-hint.png)

**Tests:** harness (390 × 780 iframe, POSTs intercepted, never sent): online star → 1 POST, `mode:"cors"`, no `Content-Type` header, queue cleared; offline (`navigator.onLine=false`) star → no POST, queue + cache written, snack/row/header text above; reboot offline → state kept; `online` event → 1 POST, cleared; `{result:"error"}` reply and a rejected fetch → "Not saved", header Retry and toast Retry → cleared; synthetic touch pull 40 px / 75 px / release / early release; `__block` → "Couldn't refresh"; day mode with Starred only on Test_1 Day 2 → 8 rows numbered 1–8, note, Plan order label, 44 px button; Automatic meta; AI Submit empty → hint + focus, typing → enabled. `node` syntax check on aap.js, spots_v6.js, ui_v6.js. localStorage restored (36 keys, identical). **Not verified:** a live write to the real Apps Script with `cors` (needs the deployed script; no write was sent).

## 2026-12-23 · Batch 32: Weather and sky polish — Undo for saved places, rain sentence, one "as of" line, real moon times

**Release:** service worker `save2go-v5-r71` → `save2go-v5-r72`. Files: `aap.js`, `index.html`, `style.css`, `map.js`, `ui_v6.js`, `sw.js`. Screenshots: `ux-changes/2026-12-23i/`.
**Why these five:** they are the remaining polish items on the weather sheet and Tonight's sky. D-34 adds the shared as-of helper that D-24 (stamp wording) and the saved-place cards (D-21) also use; D-28 and D-24 both rebuild the hourly chips; D-37 is the last untrustworthy number on the sky tab. Weather APIs rate-limit, so `_fetchWeatherDrawerData` was stubbed with synthetic payloads (rain in 2 h, all-day rain, one shower, rain tomorrow only, missing data, dry) and a 2-day-old seeded cache.

### 1 · Undo for removing a saved stargazing place (UX-D-21)
| | Before | After |
|---|---|---|
| Trash button (44×44 since batch 20) | Deleted at once, no message, no Undo | Snackbar "Removed Matera · Undo" (8 s, the app's Undo length; `role=status`); Undo puts the same object (with its cached forecast and `fetchedAt`) back at the same index, no refetch, then "Matera is back" |
| "Saved" toggle on a result | Same silent delete | Same helper (`_sgpRemoveWithUndo`), same snackbar |
| "Is this the result on screen?" | Compared latitude only (Oslo vs a place at 59.9° hid the result) | Lat **and** lon (`_sgpSameLoc`); the result stays visible with its button back to "Save", so Undo has something to return to |
| Two quick deletes | — | Both snackbars stack (batch 18 stack); both Undos restore the original order |
| Undo when 10 places are kept again | — | Error toast "Couldn't put Matera back: you already keep 10 places. Remove one first." (never drops a place silently) |

![after](ux-changes/2026-12-23i/after-saved-place-removed-undo.png)

### 2 · Weather sheet loading and layout polish (UX-D-24)
| | Before | After |
|---|---|---|
| Stamp | "Updated 2880 mins ago" (minutes forever), 9 px emerald in JS, 12.5 px text-3 by CSS | "Updated 2 days ago" via the shared helper; 12.5 px `--v6-text-2` (7.4:1) |
| Hour labels | 11.5 px `--v6-text-3` | 12 px `--v6-text-2` (measured 7.39:1 on the chip); applies to every `.v6-hours` strip |
| "Feels like" line, UV advice | text-3 | text-2 |
| Grabber | 40×4 px bar that did nothing | Removed (close = ✕, backdrop, Escape, Back); `overscroll-behavior: contain` on the sheet |
| Strip | Plain overflow, no keyboard access | Edge fade + 28 px end padding as the scroll cue; `tabindex=0`, labelled by "Next hours", focus ring #7d869a; chips are list items with a spoken label ("2 PM, 6°, 70% chance of rain"); tabular figures |

![before](ux-changes/2026-12-23i/before-weather-sheet-2880-mins.png) ![after](ux-changes/2026-12-23i/after-weather-sheet-rain-soon-asof-retry.png)

### 3 · Hourly strip: every chip shows its rain chance, plus one sentence (UX-D-28)
| | Before | After |
|---|---|---|
| Dry hour | Transparent "0%" at 8 px (20 of 24 chips blank) | "0%" 12 px `--v6-text-3` (5.7:1); 0 transparent nodes |
| No data | Same blank | "—" and "rain chance unknown" in the chip's label |
| ≥ 40 % | 8 px blue number | Drop icon + blue tint + bold number (not colour alone) |
| Summary | None | 14 px line above the strip. Fixtures: rain in 2 h → "Rain soon: likely from 2 PM (70%)"; all day → "Rain likely all day (up to 80%)"; one shower → "Showers likely around 3 PM (45%)"; rain tomorrow only → "Showers likely 6 AM – 10 AM tomorrow (80%)"; missing → "Rain forecast unavailable"; dry → "Dry for the next 24 h". Snow codes say "Snow". Hours are the place's clock (the payload is place-local). |

### 4 · One "as of" pattern (UX-D-34)
`s2gAgo(ts)` / `s2gAsOf(ts, {offline, failed, kind})` / `s2gAsOfAnnounce(key, state, text)` in aap.js. Fixtures: 0 min "Updated just now", 59 min "Updated 59 min ago", 61 min "Updated 1 h ago", 25 h "Updated 25 h ago", 3 d "Updated 3 days ago", 10 d "Updated on 13 Dec".

| Surface | Before | After |
|---|---|---|
| Weather sheet header | "Syncing…" / "Updated N mins ago" / "Couldn't refresh · updated 3 h ago" (no way to retry) | "Updated 2 days ago · updating…" → "Updated just now"; failure "Couldn't refresh · updated 2 days ago · **Retry**" (amber, Retry has a 44 px tall hit area; tested: Retry → "Updated just now") |
| Tonight's sky | Reopening the sheet on the sky tab did not refresh (D-S6); refresh failures silent (D-S9) | Reopen refreshes (tested: 1 sky load on reopen); the header shows updating → as-of or the Retry line |
| Weather pill | Age never shown | Tooltip and name "…, overcast. Updated 3 h ago. Opens forecast" (offline: "Offline · updated 3 h ago") |
| Currency | Own strings | Same words from the helper: "Rate of 18 Dec · currency-api" (tooltip "Updated 1 h ago"), "Offline rate from 18 Dec" |
| Sky overlay sheet | "updated 7:40 PM" | "Sky data for all 27 areas · Updated 5 min ago" (repainted whenever the sheet opens) |
| Saved places / planner result | "3h ago", "2d ago" at 8 px slate-600 | "Updated 3 h ago" at 12.5 px text-2 |
| Screen readers | Nothing, or every minute if live | One polite announcement per state change (fresh → "couldn't refresh" → fresh); the 60 s tick is silent; first fresh open says nothing extra |

App sync ("Up to date · 10:42") was left as is: it is Part A's clock-time line, not a cached number.

### 5 · Real moonrise and moonset (UX-D-37)
| | Before | After |
|---|---|---|
| Method | Interpolated from the phase between sunrise and sunset; "sets" = rise + 12 h | `s2gMoonTimes`: Moon position from a low-precision Meeus series (no network, ~40 lines), rise/set at h0 = 0.7275·parallax − 34′, 10-min search + interpolation over the 24 h from 6 h before sunset |
| Accuracy | Hours off (this test: "Rises ~4:00 PM, Sets ~4:00 AM" for a moon that set at 8:30 AM) | Within 1.6–2.7 min of PyEphem for Matera, London, Tokyo, Sydney, New York and Paris (6 dates); Tromsø in July: "Not up tonight", matching PyEphem's NeverUp |
| Display | "~4:00 PM" | "Rises 2:58 PM · Sets 8:31 AM" on the place's clock; "Up all night" / "Not up tonight" / "Not tonight" in words |
| Score | Moon penalty assumes no rise/set | Unchanged on purpose (feeding real times into the score changes every verdict; left for a separate decision) |

![after](ux-changes/2026-12-23i/after-moon-real-rise-set.png)

**Tests:** harness (390×780 iframe, stubbed weather fetch, POSTs intercepted: 0). Contrast by script (hour labels 7.39:1, dry 0% 5.67:1, stamp text-2). Rain summary for 6 fixtures. As-of fixtures 0/59/61 min, 25 h, 3 d, 10 d; 2-day cache + failed refresh → Retry line + announcement; Retry → fresh. Saved places: delete middle + Undo 5/5 (one at 4.9 s), same position and `fetchedAt`; two rapid deletes, both undone, order restored. Moon vs PyEphem (6 cases). Reopen on Tonight's sky → 1 refresh. `node -e new Function(…)` on aap.js, map.js, ui_v6.js. localStorage restored (true, 36 keys); tabs closed.

---

## 2026-12-23 · Batch 31: Sky overlay and stargazing planner — real controls sheet, radius on the map, honest partial data, one night format, sentence case

**Release:** service worker `save2go-v5-r70` → `save2go-v5-r71`. Files: `map.js`, `aap.js`, `index.html`, `style.css`, `sw.js`. Screenshots: `ux-changes/2026-12-23h/`.
**Why these five:** they are the last open items on the two sky surfaces. D-07 and D-08 rebuild the same controls sheet (the radius row needs the sheet to exist), D-11 adds the status line that sheet and the sky bar now show, and D-18 and D-19 are the planner's two copy/consistency items that share one date format. Open-Meteo rate-limits the grid, so D-11 was tested with a stubbed grid fetch (every 3rd area failing, all failing with 429, offline), never against the real API.

### 1 · Sky overlay controls are a real V6 sheet with switches (UX-D-07)
| | Before | After |
|---|---|---|
| Container | Legacy side drawer (`top:108px`, 256 px) restyled with `!important` overrides; no `role`; Escape did nothing (measured: still open after Esc) | `.v6-sheet` bottom sheet, `role="dialog"` `aria-modal="true"`, title "Sky overlay"; closes by backdrop, 44 px close, Escape and phone Back (back_v6 picks up every `.v6-sheet.is-open`; tested `v6Back.stepBack()`); closed sheet is `visibility:hidden` (no Tab into it); focus goes to the close button and back to the sky bar (now `tabindex=0`, Enter/Space open it) |
| Switches | 40×20 buttons, no `role`/`aria-checked` on "Colour layer", state by colour + knob position | The batch 28 component: `.v6-switch` `role="switch"` + `aria-checked`, ✓ knob, 3:1 off edge; the whole 66 px row toggles it (row 354×66) |
| Text | 9 px uppercase caption "Sky score", 11 px legend | "What the colours mean" 12.5 px; legend 13 px; no text under 12 px in the sheet (scan: 0 nodes) |
| Order | Legend, toggles, red-filled button | Status → legend → "Show on the map" switches → Search area → "Turn off sky overlay" (ghost, muted red) → sources |

![before](ux-changes/2026-12-23h/d07-before-sky-drawer.png) ![after](ux-changes/2026-12-23h/d07-d08-after-sky-sheet.png)

### 2 · Radius and a real "Colours" switch in the same sheet (UX-D-08)
| | Before | After |
|---|---|---|
| Radius control with overlay on | Only in Tonight's sky, which closes when the overlay starts (unreachable) | "Search radius" row in the overlay sheet: tap the sky bar → drag = 2 taps; kept in step with the Tonight's sky slider |
| Fetches while dragging | `oninput` refetched the 13–49-call grid on every 25 km step | Label + "Checks 37 areas within 300 km · uses more mobile data" update on `input`; one grid on `change` (test: 6 drag steps = 0 calls, release = 37 calls, one grid) |
| Same radius / pan | Every pan or zoom refetched the whole grid after 800 ms | Refetch only when the centre or radius changes (test: pan = 0 calls) |
| Persistence | Reset to 150 km | `s2g_sky_radius` (next activation started at 300 km, 37 areas) |
| "Colour layer" | Turned the whole overlay off | "Colours" hides only the colour (blobs + light-pollution tiles); labels stay; the choice persists (`s2g_sky_colours`). Colours and Score labels can't both be off: the other turns back on with "Score labels turned on so the map still shows the sky." |
| Offline | — | Slider disabled: "Offline. Changing the radius needs a connection." |

### 3 · Load failures and partial data shown honestly (UX-D-11)
| | Before | After |
|---|---|---|
| Failed areas | Scored with default weather (cloud 50, humidity 70) and drawn like real ones (stub, 9 of 27 failing: 27 blobs drawn, no message) | Left out, never guessed (18 blobs); sky bar: "Sky data for 18 of 27 areas · **Retry missing**"; sheet adds "Areas without data are left blank, not guessed." Retry fetches only the 9 missing areas and merges them (→ 27) |
| Progress | "Fetching grid data…" hidden by a fixed 4 s timer | "Loading sky data · 5 of 27" counting per chunk, until the fetch ends; old blobs are cleared when a new grid starts |
| Total failure | Nothing drawn, console only | `role="alert"` in the bar with icon: "Couldn't load sky data. Check your connection." + Retry; 429 → "The weather service is busy. Try again in a minute."; no blobs. A snackbar was tried but sat on the bar's own Retry, so it now appears only when the bar isn't on screen |
| Offline | Nothing drawn | "Offline. The sky overlay needs a connection." (alert); refreshes itself on `online` (test: 37 areas loaded) |
| Success | Nothing | Bar shows nothing (tier 3); sheet: "Sky data for all 27 areas · updated 12:33" |
| Closing mid-fetch | Status could linger | Status cleared with the overlay |

![partial](ux-changes/2026-12-23h/d11-after-partial-bar.png) ![failed](ux-changes/2026-12-23h/d11-after-total-failure-with-snack-dropped.png) (the second shot is the first try, with the snackbar that was then dropped from this case)

### 4 · Stargazing date picker matches its trigger (UX-D-18)
| | Before | After |
|---|---|---|
| Trigger caption | "Forecast covers up to 16 nights ahead" / "Viewing Night of Mon 28 Dec" | "Up to 16 nights ahead" / "Night of Mon 28 Dec" |
| Sheet subtitle / footer | "Forecast covers today to Thu 7 Jan · less reliable after 7 days" / "Showing this week" or "Showing night of …" in the phone's format | "Up to 16 nights ahead, until Thu 7 Jan. Nights after Tue 29 Dec are less reliable." / "Showing the next 7 nights" or "Selected: Night of Mon 28 Dec": same text as the trigger and the conditions header (one formatter `_sgpDayShort` + `_sgpNightName`) |
| Today | Phone's date | Place's date (`_sgpPlaceToday`, as the results); last night = min(today + 15, last forecast day) |
| Day states | Past and beyond-forecast identical (#3d4559); nights 8–16 unmarked | Past: dim number; no forecast yet: lighter number + dashed ring; nights 8–16: dot; key line "• Less reliable · ◌ No forecast yet · 9 Past"; labels "…, past" / "…, no forecast yet" / "…, less reliable forecast" / "…, tonight" (+ `aria-current="date"`) |
| Focus after choosing | Planner panel (`DIV#sgPlannerPanel`) | The new "Change night" button (`#sgpDateBtn`) |
| Reset | "Back to this week" | "Back to next 7 nights" |

![before](ux-changes/2026-12-23h/d18-before-calendar.png) ![after](ux-changes/2026-12-23h/d18-after-calendar-dec.png) ![after, January](ux-changes/2026-12-23h/d18-after-calendar-jan.png)

### 5 · Sentence case and one name across the planner (UX-D-19)
| | Before | After |
|---|---|---|
| Feature name | Tonight's sky row "Plan a stargazing trip"; header "Stargazing" kicker + "Location Planner" | "Stargazing planner" in both (header is an `h2`) |
| Title Case strings | "Saved Locations", "Full Moon Tonight", "Next New Moon", "New Moon — Tonight", "Astronomical Events (7 Days)", "What to Wear", "Full Moon", "First Quarter", "(Peak)" | "Saved places", "Full moon tonight", "Next new moon", "New moon tonight", "Sky events, next 7 nights", "What to wear", "Full moon", "First quarter", "(peak)"; shower and place names stay proper nouns |
| Other copy | "Tap to refresh & view", "Scanning the skies…" (uppercase), "faint DSOs", "Active window (peak 12-14)", "Thu, Jan 7" | "Tap one to update it", "Loading the forecast…", "faint galaxies and the Milky Way", "Active · peak 14 Dec", "Thu 7 Jan"; empty state "Search a place, coordinates or a Google Maps link to see the next 16 nights." |
| 7 vs 16 days | Tonight's sky row already said "up to 16 nights ahead" (batch 20); trigger said "Forecast covers up to 16 nights ahead" | "Up to 16 nights ahead" for the picker range everywhere; "Next 7 nights" / "Sky events, next 7 nights" only for the 7-night strip and events |
| Lint | — | Harness scan of all visible planner text for a capital after the first word: only proper nouns and weekday names remain |

![after](ux-changes/2026-12-23h/d18-d19-after-planner-trigger.png)

**Tests:** `node` syntax check on `aap.js` and `map.js`. Harness (390×780, grid fetch stubbed; light-pollution, 7Timer and air-quality hosts blocked): partial (9/27 failing) → 18 blobs + "Retry missing" → 27; all failing with 429 → alert, 0 blobs, no snackbar over the bar; offline → alert + disabled radius, `online` → 37 loaded; sheet role/modal/focus, row tap, both-off guard, drag = 0 calls / release = 1 grid, Escape, backdrop, `v6Back.stepBack()` close with focus back on the sky bar, Turn off clears the status; planner: one real coordinate search, calendar states in December and January, select 28 Dec → trigger, footer and header all "Night of Mon 28 Dec", focus on `#sgpDateBtn`. localStorage restored (36 keys, identical).

## 2026-12-23 · Batch 30: Search — AI privacy note and examples, suggestions under the field, Recent vs Saved, filters from last time, empty library

**Release:** service worker `save2go-v5-r69` → `save2go-v5-r70`. Files: `filter_v6.js`, `ui_v6.js`, `style.css`, `index.html`, `sw.js`. Screenshots: `ux-changes/2026-12-23g/`.
**Why these five:** the remaining search items in Part C all touch the same two places (the header field and the filter sheet's search block) and share one new idea, Saved vs Recent searches, which the suggestions panel and the AI examples both read. C-13 had been half done by batch 14 (Settings › Privacy and data); this batch adds the in-flow notice with the same words.

### 1 · AI search says what it sends and where, and offers examples (UX-C-13)
| | Before | After |
|---|---|---|
| Disclosure | None in the panel: "Describe the vibe. AI turns it into tags you can switch on or off." | Note under the field: "AI search sends only the words you type to LanguageTool and Google Gemini, not your spots. Keyword search stays on this phone. **Learn more**" (opens Settings › Privacy and data, same words). × hides it; shown for the first 3 AI searches (`v6_ai_note_seen`), then a "What's sent?" link stays in the hint line |
| What is really sent (verified) | — | Harness capture of the AI step: `{"action":"smart_search_process","input":"Quiet cafe in Paris"}` only; the spell check posts only the text. Privacy and data row now also says "Only the words you type are sent, never your saved spots." |
| Examples | One placeholder ("Quiet garden near the river") | 3 tappable chips from the user's own spots while the field is empty: "Quiet cafe in Paris", "Must-see landmark spots", "Sunset viewpoints" (40 px). Tap = fill + run; hidden while typing or running |

![before](ux-changes/2026-12-23g/c13-before-ai-panel.png) ![after](ux-changes/2026-12-23g/c13-after-privacy-note-examples.png)

### 2 · Suggestions when the header field is focused and empty (UX-C-31)
| | Before | After |
|---|---|---|
| Focus on empty field | Placeholder only | Panel under the header: Saved searches (★), then Recent (clock), max 5 rows of 44 px (3 when the visible height is < 560 px), "Clear recent searches" (Undo, 10 s) |
| First use (< 5 searches) | — | "Try" rows from the user's data: top category as a keyword search ("Nature") and one AI sentence ("Quiet cafe in Paris", tagged AI) |
| Tap a row | — | Turns the search on (replaces the one that's on, "Showing “Tower” · 92 spots · “Quiet cafe in” turned off · Keep both"), closes keyboard and panel, chip pulses |
| Typing / keys | — | Rows filter live ("to" → Tower); Enter still runs the typed text; ↓ enters the list, ↑/↓ move, Escape closes and returns to the field; `aria-expanded`/`aria-controls` on the field. Hidden on the Itinerary tab and with 0 spots |

![after](ux-changes/2026-12-23g/c31-after-header-suggestions.png) ![after](ux-changes/2026-12-23g/c31-after-first-use-examples.png)

### 3 · Recent and Saved searches (UX-C-32)
| | Before | After |
|---|---|---|
| Every search | Saved for good, no limit, one "Saved searches" block | **Recent** by default (newest first, last 8); **Saved** only by the star ("Save" on a result, or the star in Edit) or by renaming |
| 12 distinct searches, 1 starred | 12 permanent entries | 8 Recent + 1 Saved; the 3 oldest went to a per-profile bin (`compass_search_dropped_<user>`, max 30); the starred one survived; a search that is on never drops |
| Dropping off | — | Never silent: "“Bar” dropped off · Recent keeps the last 8. **Undo**" in the sheet; Edit offers "Bring back 2 older searches" (return as Saved, Undo) |
| Migration | — | Storage untouched; entries the user renamed count as Saved, the rest as Recent. Re-running a search keeps its tier and the user's name (also fixed: keyword re-runs used to drop `userNamed`) |
| Result lines | "“Louvre” · 21 spots · saved", "AI refined · saved as …" | "· in Recent" / "· saved", "AI refined · added to Recent as …"; a star **Save** button (aria-pressed) next to them |
| Edit view | "Saved searches" list, "Delete all saved searches" | "Your searches": "Saved · kept until you delete them" and "Recent · last 8", star per row, "Clear recent searches", "Delete all searches" (all with Undo) |

![after](ux-changes/2026-12-23g/c32-after-saved-recent-sheet.png) ![after](ux-changes/2026-12-23g/c32-after-edit-view-stars.png)

### 4 · Filters from last time are named at launch (UX-C-36)
| | Before | After |
|---|---|---|
| Cold start with City = Paris persisted | Map and list already filtered, no word (390 of 683 spots shown) | Once, after the spots load, under the header: "Filters from last time: Paris · 390 of 683 spots" + **Clear** (→ "Filters cleared · Undo"); also names searches, categories, Starred, "Done spots shown" |
| No filters on / fresh install | — | Nothing shown |
| Repeats | — | The same filter set is mentioned at most 3 launches in a row (`v6_launch_filters_note`); a role="status" snack, announced once |

![after](ux-changes/2026-12-23g/c36-after-launch-filters-note.png)

### 5 · Empty library shows one line instead of useless chips (UX-C-37)
| | Before | After |
|---|---|---|
| 0 spots, no filter on (load finished) | Starred · All cities · Filters | "⊕ Add your first spot with the + button" |
| 0 spots but a filter on (e.g. Paris) | — | Chips stay (Starred · Paris · Filters 1), they are the way out |
| First spot appears | — | Chips come back at once (150 ms fade, none with Reduce Motion); suggestions panel stays hidden while there are 0 spots |

![before](ux-changes/2026-12-23g/c37-before-empty-library-chips.png) ![after](ux-changes/2026-12-23g/c37-after-empty-library-line.png)

**Tests:** harness (390×780 iframe, 683 spots, LanguageTool blocked, Sheet POSTs intercepted): launch note with Paris shown and counted 1→3, absent with no filters; Clear → "Filters cleared · Undo"; 12 keyword searches → 8 Recent + 1 Saved, bin 3, chip row only the active one; Undo drop, star/unstar + Undo, Clear recent (7) + Undo, Bring back (2) + Undo, rename → Saved; isPinned migration checks; keyword "Louvre" Save → "Saved"; examples hide while typing; Learn more opens Privacy (z 1001 over 901), × hides note and focus moves to "What's sent?"; example tap posts only `{action,input}`; header focus panel (6 × 44 px rows), tap → replace + Keep both, live filter, ↓/Escape, Clear recent + Undo, blur closes; first-use "Try" rows run "Nature"; `travelSpots=[]` in the iframe → one line, Paris on → chips, one spot → chips back. `node` syntax check on `filter_v6.js`, `ui_v6.js`. localStorage restored (36 keys, identical).

---

## 2026-12-23 · Batch 29: Search and filter sheet — tag states by shape, one filter count, snackbar clears the footer, legacy panel copy removed, one day number

**Release:** service worker `save2go-v5-r68` → `save2go-v5-r69`. Files: `filter_v6.js`, `ui_v6.js`, `style.css`, `index.html`, `sw.js`. Screenshots: `ux-changes/2026-12-23f/`.
**Why these five:** the last small items in the filter sheet (Part C): chip states, the count in two places, the snackbar over the footer, dead legacy copy and the day label all render from the same sheet code; C-23 was mostly done by batches 18, 24 and 25, so only the footer clearance was left.

### 1 · AI tags: on, off and "nothing here" look different without colour (UX-C-16)
| | Before | After |
|---|---|---|
| On tag | Fill only | Check icon + fill |
| Off tag | Dashed 1 px grey border, text "+ museum" | Plus icon + solid `#7d869a` border (4.85:1 on the sheet, ≥ 3:1); text is just "museum" |
| Off tag with 0 matches | Same as off (dashed) | 45 % opacity, no icon, `aria-disabled`, spoken "zzqqnomatch, no spots match"; tap does nothing |
| City / category with 0 | Dashed, same as an off tag | Same faded "0" look (still tappable) |
| Size | 34 px chips, 6 px gaps | 40 px chips, 8 px gaps, long tags wrap to 2 lines |
| Count colour | `--v6-text-2` (batch 17, 7.7:1) | Unchanged |
| Turning off the last tag | Snackbar "Keep at least one tag on…" | Inline note in the hint line (`role=status`): "Keep at least one tag on. To stop this search, switch it off under Saved searches." |

![before](ux-changes/2026-12-23f/c16-before-ai-tags.png)
![after](ux-changes/2026-12-23f/c16-after-ai-tags.png)

### 2 · One count for the Filters badge and "Clear all (N)" (UX-C-19)
| | Before | After |
|---|---|---|
| Source | Badge: own sum in `ui_v6.js` (no Starred); sheet: `activeFilterCount()` (with Starred) | Both from `v6ActiveFilterCount()` (`filter_v6.js`) |
| Decision | — | **Starred counts** (it changes the results and Clear all turns it off). Batch 9's "Starred is not in the badge" rule is replaced. |
| Paris + Starred | Badge "1", sheet "Clear all (2)" | "2" and "Clear all (2)" |
| Paris + Starred + Show done | "2" vs "(3)" | "4"/"(4)" with a search on; all 5 combinations tested equal |
| Itinerary tab + Starred trips | "1" vs "(2)" | "2" / "(2)" |
| Badge text | White on `#6d5ae6` = 4.93:1 (already passed after the batch 1 token change) | Same, plus tabular figures |

### 3 · Snackbar keeps clear of the sheet footer and the keyboard (UX-C-23)
| | Before | After |
|---|---|---|
| Duration | 8 s with an action (batch 18) | Unchanged |
| Pause on hold / focus, 59×44 px Undo | Done in batch 24 | Unchanged |
| Under a dialog | Waits (batch 25) | Unchanged |
| Action contrast | `#534ab7` on `#e6e9ef` = 5.70:1 | Unchanged |
| Position with a sheet open | Fixed at 96 px; cleared the 69 px filter footer by 27 px only by chance; a taller footer (safe area) was covered | Placed 12 px above the top-most open sheet footer, and above the on-screen keyboard (`visualViewport`); footer made 60 px taller in the test → snack 12 px above it, the stacked earlier snack 8 px above that |
| No sheet open | 96 px | 96 px (unchanged) |

![after](ux-changes/2026-12-23f/c23-after-snack-above-tall-footer.png)

### 4 · Legacy "AI Smart Search" panel copy removed (UX-C-25)
| | Before | After |
|---|---|---|
| Visible copy in the hidden legacy panel | "AI Smart Search" / "Keyword Search" titles, 10 px hints "Ask AI to filter based on your keyword…" and "Search across all spot fields…" | Removed (no id, no JS reference) |
| JS-referenced ids | `aiAssistFilterInput`, `kwSearchInput`, `ssResultArea`, `ssChipStrip`, `customFiltersSection`, `ssFilterNotice`, send buttons… used by `smart_search.js`, `filter_v6.js`, `ui_v6.js` | Kept (grep showed live references), so migrated not deleted |
| `text-[9/10/11px]` in the panel | 9 | 0 (all 12 px) |

### 5 · One day number and an honest stop count (UX-C-26)
| | Before | After |
|---|---|---|
| Trip whose Day 1 is a suggested (hidden) day, real day 2 on | Sheet row / snacks "Day 2", chip and days view "Day 1" | "Day 1" in the chip, the days view, the sheet row and every snack (`visDayNo`, same rule as `v6ItinDayContext().dayNo`) |
| Row sub-line, Starred on | "9 spots · tap to change" (map showed 0) | "9 stops · 0 shown · tap to change" ("· N shown" only when filters hide some) |
| Days view | "0 spots" / "No spots yet" | "1 stop" / "9 stops" / "No stops yet" |
| Date | Days view parsed "2026-07-15" as UTC (the day before west of UTC); chip used `[]` locale | Both local date, same locale argument |

![after](ux-changes/2026-12-23f/c26-after-day-row.png)

**Tests:** harness at 390×780 after `boot()`: badge vs "Clear all (N)" equal in 7 combinations (none, Starred, Paris + Starred, + Show done, + search, Itinerary tab, Itinerary + Starred); AI tags from a saved AI search via Refine: on/off/zero classes, icons, 40 px height, 8 px gap, zero tag tap ignored, last-tag tap shows the inline note and no snack; snack bottom 684 vs footer top 711 (normal), 651 vs 663 with a 60 px taller footer, 96 px with no sheet; day row/chip/days view all "Day 1" with day 0 marked suggested; legacy ids all present, `submitKeywordSearch()` via `#kwSearchInput` still saves a search; `node` syntax check on `filter_v6.js`, `ui_v6.js`, `sw.js`; 0 POSTs; localStorage restored `[true, 36]`.

---

## 2026-12-23 · Batch 28: Search and filter sheet — header search confirms itself, honest footer, real switches, radio-group search type, sentence-case search names

**Release:** service worker `save2go-v5-r67` → `save2go-v5-r68`. Files: `filter_v6.js`, `smart_search.js`, `ui_v6.js`, `style.css`, `sw.js`. Screenshots: `ux-changes/2026-12-23e/`.
**Why these five:** all five sit in the search-and-filter flow (Part C), are small, and touch the same render code; C-07 and C-14 share the search label, C-09/C-11/C-12 share the sheet's controls.

### 1 · Header keyword search confirms itself (UX-C-07)
| | Before | After |
|---|---|---|
| Success feedback | A chip appeared in the chip row (maybe scrolled off); count only inside the closed sheet | One snack: "“Tower” · 82 of 92 spots in Paris" + **Undo** (8 s, `role=status`, announced once); new chip scrolls into view and pulses once (outline under Reduce Motion) |
| Same search again | Silent | "Updated “Tower” · 82 of 92 spots in Paris" + Undo |
| Replaced another search | "Showing “Cafe” · “Tower” turned off · Keep both" | Same, with the count: "Showing “Cafe” · 15 of 35 spots in Paris · “Tower” turned off · Keep both" (one message, not two) |
| Undo | — | Puts the saved-search list and on/off state back exactly (new search removed; re-run restores the earlier version) |
| Sheet searches | In-sheet banner | Unchanged (no extra snack) |

![after](ux-changes/2026-12-23e/c07-header-search-snack-after.png)

### 2 · Footer: "No spots match" instead of "Show 0 spots"; Clear all as a text button (UX-C-09)
| | Before | After |
|---|---|---|
| 0 results | "Show 0 spots", enabled, only closed the sheet | "No spots match" / "No itineraries match", disabled, `aria-describedby` → the hint with its one-tap fix ("All cities (35)"); dashed edge, text `--v6-text-2` (7.7:1), opacity 1 |
| AI search running | Stale count | "Updating…" |
| Clear all, nothing on | Ghost button at 40 % opacity (< 3:1) | Hidden; when shown it is a tertiary underlined text button "Clear all (3)" |
| Numbers | Proportional | Tabular numerals, `toLocaleString` ("1,204") |

![after](ux-changes/2026-12-23e/c09-zero-footer-after.png)

### 3 · Switches are switches (UX-C-11)
| | Before | After |
|---|---|---|
| Semantics | `<button aria-pressed>` | `role="switch"` + `aria-checked` ("Starred only, switch, off"); on the Itinerary tab the name is "Starred itineraries only" |
| Hit area | Knob 44×26 (+ `::after` to 46 tall); row text not tappable | Whole row toggles (52 px / 68 px rows) |
| State cue | Colour + knob position; off edge #343d52 (≈1.6:1) | ✓ in the on knob (shape), off edge #7d869a (3:1); applied to every `.v6-switch` (also trip-form meals, keep-this-time, share codes, sky overlay) |
| Motion | 0.2 s slide | Same; none under Reduce Motion |

![after](ux-changes/2026-12-23e/c11-c09-sheet-switches-after.png)

### 4 · AI / Keyword is a radio group (UX-C-12)
| | Before | After |
|---|---|---|
| Role | `tablist`/`tab` with no panel | `radiogroup`/`radio` + `aria-checked`, roving tabindex (0 / −1) |
| Keyboard | Tab only; no arrows | ←/→/↑/↓/Home/End switch mode, focus follows |
| Focus after switching | Jumped to the text field after 30 ms | Stays on the chosen option; placeholder + hint change at once |
| Size | 38 px visual, 44 px hit (batch 16) | Unchanged; icons marked `aria-hidden` |

### 5 · Saved-search names in sentence case (UX-C-14)
| | Before | After |
|---|---|---|
| "rooftop bar" | "Rooftop Bar" | "Rooftop bar" |
| "MoMA shop" | "Moma Shop" | "MoMA shop" (user's case kept after the first letter) |
| 40-char query | Cut at 22 chars mid-word | "A very long query…" (word boundary, "…", 24 chars, emoji-safe); full words in the chip's spoken label |
| No-match message | "No spots match “Rooftop Bar”" | "No spots match “rooftop bar”" (words as typed) |
| AI names | Title Case from the generator / Gemini | Sentence case on creation (words the user typed with capitals kept) |
| Existing stored names | — | Not rewritten. Display only: old auto-made Title Case names show in sentence case; any name the user types in Saved searches is kept exactly as typed (`userNamed`) |

**Tests (harness, 390×780):** `_ssQueryLabel` cases above; header "tower" → snack + Undo, chip pulse found, Undo → 0 searches/none on; re-run → "Updated …", Undo restores the earlier object and keeps it on; "cafe" after "tower" → replace snack with count; sheet: 2 switches `role=switch`, row tap toggles (true → false), ✓ via `::before`, off border rgb(125,134,154); radiogroup ArrowRight → keyword, focus on Keyword radio; France (0) → "No spots match", disabled, describedby hint, live "0 spots"; Clear all → hidden; rename "Eiffel Tower VIEWS" kept as typed; sheet keyword "paris CAFE" → "“Paris CAFE” · 15 spots · saved", no snack. `node` parse OK on the 3 JS files. localStorage restored `[true, 36]`, tab closed. Before evidence is from the backlog measurements and code (captured from source, not screenshots).

## 2026-12-23 · Batch 27: Map tab — choosable alternative routes, 44 px pins with a spread-out fan, names on pins when zoomed in, readable long names, consistent haptics

**Release:** service worker `save2go-v5-r66` → `save2go-v5-r67`. Files changed: `map.js`, `index.html`, `style.css`, `sw.js`. Screenshots in `ux-changes/2026-12-23d/`. No backend change (no Apps Script redeploy).

**Why these five:** the remaining Map-tab items about reading and choosing on the map itself: routes the app fetched but nobody could use, pins too small and too close to tap, a map you could only read by opening every card, names cut off on the card, and haptics on one event only.

### 1 · Alternative routes look different and can be chosen (UX-B-07)

| | Before | After |
|---|---|---|
| Alternative routes | same 6 px pink line, 90 % opacity, as the best route; `interactive:false` | 4 px grey (`#94a3b8`) dashed (8 8) at 60 % under the chosen route; chosen route stays the 6 px pink line on top |
| Choosing | impossible | tap the grey line (invisible 24 px hit line; the route pane stays `pointer-events:none`, only the hit lines opt in) or its on-line label "57 min · 4.2 km" (44 px, keyboard button, Enter/Space) |
| HUD | "+2 alt" (9 px tag) | "Route 2 of 3" (12 px, 44 px button that cycles to the next route); distance/time and aria-label are the chosen route's ("Walking · 4.2 km · about 57 min") |
| After a choice | — | instant restyle (no animation, so Reduce Motion needs nothing extra), view kept, status "Route 2 of 3 chosen: 4.2 km, about 57 min", choice saved as `sel` in `save2go_rte_v1` and restored after reload |

![after](ux-changes/2026-12-23d/b07-after-three-routes.png) ![after](ux-changes/2026-12-23d/b07-after-route-2-chosen.png)

### 2 · Pins: 32 px visual in a 44 px hit box, a fan that separates, a spoken name (UX-B-10)

| | Before | After |
|---|---|---|
| Pin | 30 px cube in a 36 px box | 32 px cube centred in a 44×44 box (measured 44×44 / 32×32) |
| Cluster | 34 px disc in a 40 px box, 12 px number | 36 px disc in a 44 px box, 14 px number (`#e6e4ff` on `#262c44`, already > 4.5:1) |
| Fan-out (zoom ≥ 15) | fixed 0.00018° / 0.00022° offsets (4–10 px) | ring in screen pixels, r = 22 / sin(π/n) (min 30 px) → 5 coincident spots measured 45.2 px apart; thin leader lines to the shared point |
| Accessibility | `title` only | `role="button"`, focusable, aria-label "Name, category, starred, visited", Enter/Space opens the card (tested: Enter → card "Test coincident 2"); pressed scale 0.97, focus ring `#7d869a` |

Not changed: markers are still rebuilt on every map move, so keyboard focus on a pin is lost after a pan; the "spots here" list stays hidden while the sky overlay is on.

### 3 · Haptics: one helper, used consistently, never the only feedback (UX-B-23)

| | Before | After |
|---|---|---|
| Where | "You're here" pulse only (`navigator.vibrate(12)`) | `s2gHaptic()`: light on Star/Unstar, recenter, route shown, route chosen; medium on Mark visited / Not visited; double on route failed |
| Unsupported (iOS) | — | returns silently (tested with `navigator.vibrate` removed: no error, `false`) |
| Reduce Motion | ignored | no vibration |
| Double taps | — | 120 ms debounce (second call within 120 ms → no buzz) |

No copy promises haptics; every event keeps its visual feedback (label, flash, live text, card close).

### 4 · Long spot names can be read in full (UX-B-33)

| | Before | After |
|---|---|---|
| 69-character name at 360 px | one line, "Restaurante O Velho Eurico - Cozinh…" (`truncate` overrode the V6 two-line clamp) | two lines (48 px), wraps anywhere; when cut off, a tap or Enter shows all of it (72 px) and folds back; short names are not tappable |
| Category / city badge | uppercase spans, could push the row | each part capped at 45 % with "…", full text in `title`; row stays one line (19 px) |
| Card name for screen readers | "Spot details" | "<full name>, spot details" |

![before](ux-changes/2026-12-23d/b33-before-card-long-name.png) ![after](ux-changes/2026-12-23d/b33-after-card-long-name-expanded.png)

### 5 · Names on pins when zoomed in (UX-B-34)

| | Before | After |
|---|---|---|
| Labels | none: tap each pin to learn its name | zoom ≥ 16: name beside each pin in view, 12.5 px, one line, ≤ 18 characters + "…", dark 2 px halo; visited at 60 % |
| Clutter | — | priority selected → starred → nearest the centre; a label that would overlap a pin or another label tries the left side, else is skipped; max 12; kept out of the header, control rail and bottom bar; none in sky or day mode; fade 150 ms (none with Reduce Motion); `aria-hidden` (the name is already the pin's label) |
| Measured (Paris, 683 spots) | — | zoom 15: 0 labels; zoom 16: 8 labels; zoom 17: 5 labels for 7 pins in view; 0 label–label and 0 label–pin overlaps; label pass 0.1–0.2 ms (whole marker pass 19–23 ms, unchanged) |

![after](ux-changes/2026-12-23d/b34-b10-after-labels-zoom16.png) (first pass, before keeping labels out from under the header: `b34-labels-first-pass-under-header.png`)

**Tests:** harness at 390×780 (and 360 for the card): `node` syntax check on `map.js`; routes with a stubbed router (one stubbed request, no live calls) — 3 routes drawn, real tap on the grey line chose route 2 (HUD, live text, storage), badge cycled, Enter on a route label, reload restored "Route 2 of 3"; 5 coincident pins at zoom 15 ≥ 44 px apart, pin box 44×44, Enter opens card; label counts and overlap checks at zoom 15/16/17 and sky mode; haptics with `vibrate` stubbed / removed / Reduce Motion; Star posts intercepted (never sent). localStorage restored (36 keys), tab closed.

## 2026-12-23 · Batch 26: Map tab — honest card copy, visited spots stay usable, overdue legs with a shape cue, steady stop stepping, the whole spots list

**Release:** service worker `save2go-v5-r65` → `save2go-v5-r66`. Files changed: `map.js`, `itin_map_v6.js`, `ui_v6.js`, `aap.js`, `itinerary.js`, `spots_v6.js`, `index.html`, `style.css`, `sw.js`. Screenshots in `ux-changes/2026-12-23c/`. No backend change (no Apps Script redeploy).

**Why these five:** the last Map-tab items about trust in what the card and lists say: invented data ("General • Global"), visited spots whose actions were switched off without a reason, an overdue leg that only differed by hue, a camera that jumped about while stepping stops, and a sheet title that promised more rows than it listed.

### 1 · Card copy: one "no location" string, no invented city, "No weather" (UX-B-13)

| | Before | After |
|---|---|---|
| Strings for "no saved location" | "Missing Location" (`itinerary.js`), "No location" (`spots_v6.js`) | one constant `S2G_NO_LOCATION` = "No location saved" (`aap.js`) used by both; amber check matches both old and new wording |
| Empty category / city | "General • Global" shown as real data | parts that exist only; dot only between two parts; empty → no badge (values now HTML-escaped) |
| Weather fact, no coordinates | crossed-out cloud glyph, no text | cloud + "No weather" (`--v6-text-2`), title "Weather needs an exact location" |
| Visited toggle | "Mark done" / "Not done" | "Mark visited" / "Not visited" (same words as the Saved list, batch 21) |
| Spots sheet fallback name | "Untitled spot" | "Unnamed spot" (same as the card) |

![before](ux-changes/2026-12-23c/b13-before-no-location-card.png) ![after](ux-changes/2026-12-23c/b13-after-no-location-card.png)

### 2 · Visited spots: every action still works, with a reason for the quieter look (UX-B-14)

| | Before | After |
|---|---|---|
| Open in Maps, Open link, Details, Star | opacity 0.4 + `pointer-events:none` (text ≈ 1.9–2.6:1) | opacity 1, tappable; text #e6e9ef / #a3abbb (≥ 4.5:1 on the card) |
| Primary button | — | outlined (surface fill) instead of the violet fill: weight drops, function stays |
| Badges | category/city 0.35, weather 0.30, distance greyed 0.4 | full strength |
| Reason | none | green "✓ Visited" tag next to the category |
| Visited pin | 40 % opacity + grayscale | 70 % opacity in colour + green ✓ badge; marker title adds "(visited)" |
| Spots-in-view row | whole row 50 % opacity | name `--v6-text-2`, meta "· ✓ Visited" |

![before](ux-changes/2026-12-23c/b14-before-visited-card.png) ![after](ux-changes/2026-12-23c/b14-after-visited-card.png) ![pin](ux-changes/2026-12-23c/b14-after-visited-pin.png)

### 3 · Day legs and states: "Up next" vs "Overdue" not by hue alone (UX-B-20)

| | Before | After |
|---|---|---|
| Overdue leg | dotted `1 8`, amber (same pattern as "up") | dash-dot `10 6 1 6`, 3 px, amber; amber direction arrow on every overdue leg (> 70 px) |
| Up / next legs | dotted / solid | unchanged (four shapes: solid next, dotted up, dash-dot overdue, grey solid done) |
| State text (day sheet, card chip) | "Was due 10:42" (amber) vs "Up next · in 9 min" (violet) | "⚠ Overdue · 1 h 11 min" vs "→ Up next · in 9 min"; day bar "⚠ 8 stops overdue"; pin label keeps "Was due HH:MM" |
| Contrast | — | #fbbf24 and #b9b2fa on #161c28 ≈ 10:1 and 8:1 |

Greyscale test: overdue legs read as dash-dot against the dotted "up" legs.

![greyscale](ux-changes/2026-12-23c/b20-after-overdue-legs-greyscale.png) ![colour](ux-changes/2026-12-23c/b20-after-overdue-legs-colour.png) ![day sheet](ux-changes/2026-12-23c/b20-after-day-sheet-states.png)

### 4 · Day mode: one steady camera move per ‹ › step (UX-B-25)

| | Before | After |
|---|---|---|
| Step move | `panTo(stop)` then, 60 ms later, the selected-pin `panBy` from a mid-animation point | running move stopped (`map.stop()`), then one pan that puts the stop mid-strip above the card (jump under Reduce Motion) |
| Where the stop lands (3→4→5) | stop 4 at map centre (behind the card edge), stop 5 above the card: inconsistent | selected pin at y = 219 px for stops 3, 4, 5 and after 3 rapid taps (card top 333 px) |
| Rapid taps | moves queued/fought | last tap wins (ends on stop 8 of 8) |
| Close | returned to the pre-open view | unchanged by design: batch 7 rule, the saved view is kept for the whole stepping session and restored once on close (48.8675, 2.3233, z12 = before) |
| ‹ › with no located stops that way | enabled, did nothing | disabled with "No earlier stops on the map" / "No later stops on the map" |

### 5 · Spots in view: the title and the list agree (UX-B-28)

| | Before | After |
|---|---|---|
| 390 spots in view | title "390 spots in view", 150 rows, no footer; rows 151–390 unreachable | title "390 spots in view", 50 rows nearest first + "Show 50 more · 340 not shown yet" (44 px); all 390 reachable (8 taps), focus moves to the first new row |
| Screen reader | — | `role="status"`: "Showing 100 of 390 spots" … "Showing all 390 spots" |
| Last page | — | "Show the last N" |
| Boundaries 0 / 1 / 50 / 51 / 150 / 151 | — | empty text / 1 row / 50 rows, no button / 50 + "Show the last 1" / 50 + "Show 50 more · 100 not shown yet" / 50 + "… 101 not shown yet" |
| pickSpot on row 390 | unreachable | opens the matching spot (same sorted array) |

![after](ux-changes/2026-12-23c/b28-after-show-more.png)

**Tests:** harness at 390×780 with POSTs intercepted (0 sent). B-13: no-coordinates spot with empty city/category: badge empty, "No weather", amber "No exact location · Add", `S2G_NO_LOCATION` = "No location saved". B-14: done spot: 4 actions opacity 1 / pointer-events auto, "✓ Visited" tag, "Not visited"; visited pins 4 found at 0.7, no filter, 4 ✓ badges. B-20: a today test trip in memory (8 overdue; then 4 overdue + next + up): 7 overdue legs `10 6 1 6`, 6 arrows, day sheet texts with icons, greyscale screenshot. B-25: stops 3→4→5, 3 rapid taps, close (numbers above). B-28: 390 and 680 spots, boundaries, pickSpot. `node` syntax check on 6 JS files. localStorage restored (36 keys, identical), tab closed.

## 2026-12-23 · Batch 25: app shell — 44 px task controls, one-tap profile switch with Undo, the hub inside trips, one overlay stack, reopen where you left off

**Release:** service worker `save2go-v5-r64` → `save2go-v5-r65`. Files changed: `index.html`, `style.css`, `aap.js`, `ui_v6.js`, `filter_v6.js`, `back_v6.js`, `sw.js`. Screenshots in `ux-changes/2026-12-23b/`. No backend change (no Apps Script redeploy).

**Why these five:** the remaining app-shell items about getting around: small, crowded task controls; a two-modal profile switch; the account hub missing inside a trip; layers fighting over z-index (a toast lost under a dialog); and every cold start or update throwing people back to Map.

### 1 · Task rows: 44 px check and bell, no button inside a button, Undo (UX-A-18)

| | Before | After |
|---|---|---|
| Row structure | `role="button"` row wrapping a check and a bell | plain row with three sibling buttons: check · name ("Open details for X") · bell; 0 nested buttons in the Tasks sheet |
| Check / bell hit area | 26×26 / 36×36 | 44×44 / 44×44 (26 px circle kept), 268 px apart at 390 px |
| Meta text | 12.5 px `--v6-text-3` (3.85–4.31:1) | 12.5 px `--v6-text-2` #a3abbb |
| Long names | one line, cut with … | clamp to 2 lines |
| Mark booked / Not needed | silent toggle | snackbar "Marked booked · Undo" / "Marked not needed · Undo" (8 s); `aria-label="Mark X as booked"`, `aria-pressed` |
| Tapping the check | **closed the whole Tasks sheet** (the re-rendered button counted as an "outside" tap) | sheet stays open; taps on detached targets, the snackbar and the toast are never "outside" taps |
| Hub row | a count without its scope | "83 saved-spot tasks to do" (says what is counted) |

![after](ux-changes/2026-12-23b/a18-tasks-rows-undo-after.png)

### 2 · Switch profile in one tap, with Undo (UX-A-23)

| | Before | After |
|---|---|---|
| Steps | tap profile → confirm "Switch to Raj?" → result modal "Switched to Raj" | tap profile → switched; snackbar "Switched to Raj · Undo" (8 s); 0 modals |
| Unsynced trip changes | said in the confirm body | in the snackbar: "Switched to Raj. Aryan's 2 changes wait on this phone" |
| Open trip of the previous profile | stayed on screen with the focus class stuck | closes to the new profile's trips list; Undo reopens the same trip and day (tested: trip id and day 1 restored) |
| Same profile | result modal "Already using this profile" | no-op, no message |
| Undo | — | restores profile, trip and day; "Back to Aryan" |

![after](ux-changes/2026-12-23b/a23-switched-undo-snack-after.png)

Not done: smart-search chips and the day filter of the previous profile are kept (register A-15) — kept on purpose so Undo can restore them; two-letter initials for clashing names not added.

### 3 · The hub inside a trip, and a visible Search button (UX-A-24)

| | Before | After |
|---|---|---|
| Inside an open trip | header hidden: Profile, Sync, Tasks, Location, Settings unreachable | 32 px avatar (44 px hit area) with the sync dot in the trip header → same hub; Settings in 2 taps; title still 176 px at 360 px |
| Focus after closing a sheet opened from the hub | fell to `<body>` | returns to the avatar that opened the hub (trip header or main header) |
| Search submit | keyboard Return only | 32 px arrow button (44 px hit area) in the field while there is text; runs the same search (tested: "louvre" → Louvre chip) |

![after](ux-changes/2026-12-23b/a24-trip-header-avatar-hub-after.png)
![after](ux-changes/2026-12-23b/a24-search-button-360-after.png)

### 4 · One overlay stack (UX-A-34)

| | Before | After |
|---|---|---|
| z-index values | raw numbers 490 … 100001 in CSS, Tailwind `z-[9999…99999]` classes and an inline 99999 | 15 tokens in `:root` (`--z-nav` 490 · `--z-sheet` 900 · `--z-hub` 990 · `--z-drawer` 999 · `--z-sheet-raised` 1000 · 1050 · `--z-toast` 2000 · `--z-snack` 2100 · `--z-modal` 3000 · `--z-shared` 3500 · `--z-popover` 3600 · `--z-blocking` 3800 · `--z-launch` 3900 · `--z-dialog` 4000 · `--z-alert-toast` 4002); 0 raw values above 1000 outside the token block; 18 Tailwind classes removed; relative order unchanged |
| Toast raised while a dialog is open | z 2000 under the dialog (z 100000): never seen | waits and shows when the dialog closes (tested: toast and snackbar hidden during the dialog, both shown after) |
| Warn / error toast with a dialog | above (100001) | above (4002 > 4000) |
| Two dialogs | queue (batch 14) | unchanged: second waits (tested A → B) |
| `back_v6.js` LAYERS | sorts by z-index | still sorts correctly (computed z checked for 18 layers) |

### 5 · Reopen where you left off (UX-A-36)

| | Before | After |
|---|---|---|
| Cold start, update reload, iOS eviction | always Map | tab, open trip and day and list scroll come back (one key `s2g_resume_v1`, ≤ 12 h, same profile) |
| Saved when | — | tab / trip change, every 4 s if changed, when the app is hidden |
| Tested | — | trip day 1 → reload → same trip, day 1 · Saved spots scrolled 900 px → reload → Saved spots at 900 · 13 h old → Map · deleted trip → trips list · other profile's state → Map |
| Never restored | — | sheets and dialogs; a `#trip=` share link wins |

**Tests:** harness at 390 and 360 px; every JS file passes `new Function`; 0 POSTs captured; no new entries in the error log (only harness service-worker noise); localStorage restored to the 36-key snapshot.

## 2026-12-23 · Batch 24: app shell — safe areas, a smaller Settings without the admin purge, house-style copy, Undo that waits for you, Reduce Motion everywhere

**Release:** service worker `save2go-v5-r63` → `save2go-v5-r64`. Files changed: `index.html`, `style.css`, `aap.js`, `ui_v6.js`, `filter_v6.js`, `sw.js`. Screenshots in `ux-changes/2026-12-23a/`. No backend change (no Apps Script redeploy).

**Why these five:** they are the remaining app-shell items (Part A) that every user meets on every launch: the header and tab bar on notched iPhones, the Settings sheet that had grown to 13 rows with an admin trap in it, mixed-case status text, Undo that could vanish under a finger, and loops that ignored Reduce Motion. Three were partly done by earlier batches (10, 15, 16, 18) and are finished here.

### 1 · Overlay chrome clears the status bar and home indicator (UX-A-09)

| | Before | After |
|---|---|---|
| Viewport | `width=device-width, initial-scale=1.0` (no insets reported on iOS) | `…, viewport-fit=cover` |
| Header | fixed `padding-top: 12px`, height 108 px | `12px + --v6-safe-top`, height `108px + --v6-safe-top`; left/right insets added for landscape |
| Tab bar | fixed 76 px, nothing for the home indicator | `--v6-nav-h = max(76px, 56px + --v6-safe-bottom)`, inset as bottom padding |
| Offsets tied to the bar / header | literals 92 / 96 / 100 / 116 / 124 / 168 px in 15 rules | all derived from `--v6-nav-h` / `--v6-safe-top` (FAB, satellites, rail, spots pill, day bar, first-run card, heat legend, holiday badge, snackbar, toast, info pill, route HUD, map credit, spot HUD, view panels) |
| No insets (Android, browser tab), measured | header 0–108, search 12–56, nav 704–780 | identical: 0–108, 12–56, 704–780 |
| Simulated 47 px top / 34 px bottom inset | nothing moved: search at 12 px (under the status bar), tab labels at 747–763 (inside the home-indicator zone 746–780) | search 59–103 (12 px below the status bar), nav 690–780, tab icons 698–717 (29 px above the indicator), labels end at 739; FAB, rail, info pill and Saved spots panel (155–690) move with it |

![after](ux-changes/2026-12-23a/a09-simulated-insets-47-34.png)

Not verified on a real iPhone: the insets were simulated by overriding `--v6-safe-top/bottom` in the harness. The installed-PWA check on a Dynamic Island phone and an SE stays open as UX-B-35.

### 2 · Settings in four groups, admin purge off the consumer sheet (UX-A-13)

| | Before | After |
|---|---|---|
| Groups | Map (5) · Data (5) · Danger zone (3) = 13 rows | Map (4) · Location and sync (2) · Help and privacy (4) · On this phone (2) = 12 rows; no new rows added |
| Admin purge | "Delete online history — Admin password required" visible to everyone | Hidden. Shown in an "Admin" group only after a 1.5 s press on About (a 0.7 s press does nothing) or with `?admin=1`; still opens the same admin-password dialog first. Code kept; never run in tests (opened and cancelled, 0 POSTs) |
| Clear trips row | "Clear itinerary — Removes all saved itineraries on this device"; confirm "Every saved itinerary and day plan will be deleted. This can't be undone."; result "Itinerary Cleared / All itinerary data has been wiped…" | "Remove trips from this phone — Your trips stay in your account and come back next time you sync"; confirm "Remove trips from this phone? <Profile>'s trips are removed from this phone only. They stay in your account and come back next time you sync." / "Remove trips"; result "Trips removed from this phone / They come back next time you sync." |
| About | "Version: v6.0.0 · Device ID: DEV-AU8VM Model: Unknown OS" | "Version 6.0.0" (device id and model stay in Copy support info) |
| Purge result copy | "Logs Purged", "Access Denied … Purge request rejected.", "Connection Failed … Check your web app script setup." | "Online history deleted", "Wrong password … Nothing was deleted.", "Couldn't connect … Check your connection and try again." |

![before](ux-changes/2026-12-23a/a13-settings-before.png) ![after](ux-changes/2026-12-23a/a13-settings-after.png) ![admin path](ux-changes/2026-12-23a/a13-admin-purge-hidden-path-password.png)

Open: the server action may also delete every registered profile (A-20) and a wrong password still closes the dialog and Settings (A-21); the "Map tiles: Stadia | CARTO" row was kept (removing a choice is a product decision).

### 3 · Sentence-case copy without internal words (UX-A-14)

| Before | After |
|---|---|
| "Synced Live Data" / "Offline Mode" / "Loading Cache..." / "Checking cloud..." | "Up to date" / "Offline" / "Loading saved spots…" / "Checking…" |
| Tab "Saved Spots" | "Saved spots" |
| Sync sub-text "Get the latest spots from the sheet" | "Get the latest spots" |
| GPS dialog "Got It" (runtime "OK") | "OK" |
| "Session Switched / Now signed in as "X". Loading your itineraries..." | "Switched to X / Loading your trips…" |
| "Already Active", "No Change", "Profile Updated" | "Already using this profile", "No change", "Profile renamed / You're now X. Syncing…" |
| "Saving to database...", "Checking data structure...", "Syncing...", "Deleting...", "Refresh...", "Thinking...", "Analyzing locations...", "Building Itinerary" | "Saving…", "Reading the details…", "Syncing…", "Deleting…", "Release to refresh…", "Thinking…", "Checking places…", "Building your trip" |
| String scan (visible `...` in index.html / aap.js / ui_v6.js) | 13 → 0 (the 2 remaining hits are code comments) |

Not done: the 8-row glossary in `Save2Go_UI_Strings.xlsx`.

### 4 · Undo waits while you reach for it, and is a real 44 px button (UX-A-16)

| | Before | After |
|---|---|---|
| Two quick removes | Already kept since batch 18: two stacked snacks, 8 s each | Same; tested: both Undo buttons restore (A and B fired) |
| Timer while pressed / hovered / focused | Kept counting (Undo could vanish mid-reach) | Pauses for both snacks; resumes with the time left (≥ 2 s). Tested: held 9 s → still shown; released → still shown after 1 s, gone after its remaining time |
| Action target | 30 px box + invisible `::after` (batch 15) | 59×44 px visible box; focus ring |
| Position | `bottom: 96px` literal | `--v6-nav-h + 20px` (20 px above the bar at any inset) |

![after](ux-changes/2026-12-23a/a16-two-undo-snacks.png)

Not done: merging into one "2 spots removed" snack, and deferring the server write until the window ends.

### 5 · Reduce Motion stops every loop (UX-A-20)

| | Before | After |
|---|---|---|
| Holiday shake | Already 3 cycles, none under Reduce Motion, holiday named in the bubble (batch 10, UX-D-22) | unchanged |
| Map area loops | Already stopped (batch 16, UX-B-22) | unchanged |
| Other loops (sync dot `v6Pulse`, skeletons, spinners, weather/currency tickers, launch bar, AI rings, sheet slide) | Still ran under Reduce Motion | One global `prefers-reduced-motion: reduce` rule: animations run once at 0.01 ms (so `animationend` handlers still fire), transitions instant |
| Infinite animations on the map screen (measured) | 20 running | 0 with the rule's body applied (the media query itself cannot be switched from JS in this harness) |

**Tests:** harness at 390×780 on localhost: Settings census before/after, long-press (0.7 s → nothing, 1.7 s → Admin group), `?admin=1` reveal, purge dialog opened and cancelled, Remove-trips confirm opened and cancelled, 0 POSTs; inset positions with and without simulated 47/34 px insets; two Undo snacks with hold/release timing; infinite-animation count with the reduce rule applied. `node` syntax check on aap.js, ui_v6.js, filter_v6.js. localStorage restored ([true, 36]); tab closed. Real-device notch check and VoiceOver remain (UX-B-35).

## 2026-12-22 · Batch 23: decisions applied — report a problem by email, clouds cap the sky score, offline profiles sync, 2-letter names, miles, no motion switch, no offline tiles, colour-blind-safe sky colours

**Release:** service worker `save2go-v5-r62` → `save2go-v5-r63`. Files changed: `aap.js`, `map.js`, `ui_v6.js`, `itin_tab_v6.js`, `planner_v6.js`, `spots_v6.js`, `index.html`, `style.css`, `sw.js`. Screenshots in `ux-changes/2026-12-22a/`. No backend change (no Apps Script redeploy).

**Why these eight:** Raj approved eight product decisions that earlier batches had parked as ◐ or "product decision". Six change code; two (in-app Reduce Motion switch, offline map tiles) are recorded as "no change" with the reason.

### 1 · "Report a problem" opens an email draft (UX-A-35)

| | Before | After |
|---|---|---|
| Settings › Data | "Copy support info" only; no address to send it to (◐ since batch 13) | plus **"Report a problem"** ("Opens an email draft with the support info. You review and send it") |
| What it does | — | `mailto:outsidekashyap@gmail.com`, subject "Save2Go problem report", body "What happened (please describe):" + the same support info as Copy (`s2gSupportInfo`: version, build, device-id tail, connection, counts, launch times, last errors; no spot names, trip names or coordinates) |
| Long logs | — | URL kept ≤ 1800 characters: oldest error lines dropped first with "- (N older lines left out to fit an email link. Use "Copy support info" for all of it.)" (test: info + 60 error lines → 1752 chars, "52 older lines left out") |
| Sending | — | nothing is sent by the app; the draft opens in the person's own mail app. Privacy and data lists "Report a problem" |

![after](ux-changes/2026-12-22a/settings-report-a-problem.png)

### 2 · Clouds are a ceiling on the sky score (UX-D-30, UX-D-09)

One function `_sgCloudCap(cloud%)` (aap.js): effective cloud ≥ 95% → score ≤ 10, ≥ 80% → ≤ 20, ≥ 60% → ≤ 40, below 60% unchanged. Applied in `_sgHourScore` (every hour → hourly strip, best window), `_sgNightScore` (Tonight's sky gauge and planner nights / saved places via `_sgpDayScore`, also capped by the night's average cloud) and `_sgPointScore` + the overlay's night average (map.js). New lowest band **Hidden (0–10)**; Very poor is now 11–19. The verdict sentence takes its word from the gauge's band, and "Stars hidden tonight" is said exactly when the gauge says Hidden.

| Synthetic night (low cloud, dark rural sky, harness stub of `_fetchWeatherDrawerData`) | Before (uncapped score) | After: gauge · label · sentence |
|---|---|---|
| 100% cloud | ~70 "Good" (sentence already said "Stars hidden" → contradiction) | **10 · Hidden** · "Stars hidden tonight: the sky stays overcast (about 100% cloud)." |
| 85% cloud | ~73 "Good" | **20 · Poor** · "Poor night for stars: mostly cloudy (about 85% cloud)." |
| 70% cloud | ~77 "Good" | **40 · Fair** · "Fair night for stars: mostly cloudy (about 70% cloud)." |
| 30% cloud | 87 Excellent | 87 · Excellent (unchanged) |
| Overlay point (`_sgPointScore`, Bortle 2) at 100 / 85 / 70 / 30% | uncapped | 10 / 20 / 40 / 66 |

![after](ux-changes/2026-12-22a/sky-gauge-100cloud-hidden.png)
![after](ux-changes/2026-12-22a/sky-gauge-30cloud-excellent.png)

### 3 · Profiles created offline are queued and sent when back online (UX-A-21)

| | Before | After |
|---|---|---|
| Create profile offline | one POST attempt; on failure a sticky "isn't online yet" toast, never retried (register A-11) | no attempt while `navigator.onLine` is false; queued in `localStorage` **`s2g_pending_profile`** (`{name, at, attempted, status}`); toast and account hub say "Saved on this phone · will sync when online" |
| Back online (`online` event, and 2.5 s after launch) | — | `get_users` first. Name free → one `register_new_user` (in-flight guard + `sending` state), queue cleared, "Profile synced", waiting trip changes flushed. Name now taken by someone else → **never sent**, sheet "Pick a new profile name" ("Someone else created a profile called "Kim" while you were offline. Your trips are safe on this phone…"); hub "Profile not online yet · pick a new name" |
| New name in that sheet | — | same rules (≥ 2 characters, not taken); this phone's profile keys move to the new name, then it is sent once |
| Trip changes of a waiting profile | sent under a name the sheet didn't have | wait in the trip queue until "Profile synced" (no merge into someone else's profile) |

Harness (POSTs intercepted, `get_users` stubbed, nothing reached the sheet): offline create "Zq" → 0 POSTs, queue saved; `online` → exactly 1 `register_new_user:Zq`, queue cleared, "Profile synced"; a second `online` → still 1. Offline "Kim" with `get_users` = [Aryan, Maya, kim] → 0 POSTs, status `conflict`, sheet open with focus in the field; "K" → "Use at least 2 characters", "maya" → "That name is taken too. Try another.", "Kim B" → 1 POST, queue cleared.

![after](ux-changes/2026-12-22a/profile-name-taken-prompt.png)

### 4 · Names need 2 characters, counted as people see them (UX-A-21)

| | Before | After |
|---|---|---|
| Rule | `value.trim().length >= 3` (UTF-16 units) | `s2gNameLength()` ≥ 2: trimmed, graphemes via `Intl.Segmenter` (fallback `Array.from`); same rule in the landing and Settings › rename |
| "Al" / "A" / "李明" / "  " | refused / refused / refused / refused | accepted / refused / accepted / refused (button stays off, no warning for blank) |
| Copy | "Use at least 3 characters", placeholder "At least 3 characters" | "Use at least 2 characters", "At least 2 characters". Duplicate-name check unchanged |

### 5 · Distance units: Automatic / km / mi (UX-B-37)

| | Before | After |
|---|---|---|
| Setting | kilometres only | Settings › Map › **Distance units** (segmented, `aria-pressed`, live hint "Automatic follows your phone's region: miles here.") stored in `s2g_distance_units` (absent = Automatic) |
| Automatic | — | miles when the region of `Intl.Locale(navigator.language).maximize().region` (fallback: the "-XX" part) is US, GB, LR or MM: en-US, en-GB, `my`, xx-LR → mi; de-DE, en-IN → km |
| Formatter | 150 m · 850 m · 3.2 km · 12 km | km unchanged; mi: **500 ft** (< 0.1 mi, feet to 10) · 0.5 mi · 2.0 mi · 25 mi (locale decimals) |
| Where | — | everything already on `s2gFmtDistance` (route HUD/status via `_rteFormatDistance` → "3.1 mi", spot card, spots-in-view sheet, itinerary legs, day bar, nearby rows) plus, newly: trip "N km on foot" total, planner day-trip distances and "more than 40 km away" note, Saved Spots distance groups ("Within ¼ mi / 1 mi / 5 mi / 30 mi"), sky overlay radius label ("93 mi"). No user-facing walking pace in km/h exists |

Harness: with `mi` stored and an en-US locale stub, Saved Spots groups read "Barbizon area · 31 mi out" (was "50 km out") and the radius "93 mi".

![after](ux-changes/2026-12-22a/settings-distance-units.png)

### 6 · In-app Reduce Motion switch (UX-B-22)

**Decision: no change, because** the app already follows the system Reduce Motion setting everywhere in the map area (batch 16) and a second switch would be one more setting to explain. Follow the system setting; revisit only if users report motion issues. Recorded on UX-B-22.

### 7 · Offline map tiles (UX-A-25)

**Decision: no change, because** the OpenStreetMap tile usage policy forbids bulk downloading, and the free Stadia Maps and CARTO plans don't allow storing tiles for offline use. The "say the map needs a connection" half was done in batch 16 (UX-B-31: offline strip "Map tiles may be missing", failing-tiles cue). Settings › Privacy and data › Map images now ends "Map images need a connection; they aren't saved for offline use." No copy promises offline maps. UX-A-25 marked ☑.

### 8 · Colour-blind-safe sky colours (UX-D-09)

| | Before | After |
|---|---|---|
| Ramp (`_sgScoreToRgb`, map.js) | red → orange → amber → emerald → violet (red/green pair) | one blue-violet family, dim → bright, stops at band midpoints: Hidden `#5f6589` · Very poor `#7277bf` · Poor `#8a8fdd` · Fair `#a6aaee` · Good `#c5c8f9` · Excellent `#e6e9ff` |
| Contrast | — | every swatch ≥ 3:1 on the sheet `#161c28` (3.01, 4.15, 5.73, 7.80, 10.56, 14.19); neighbours ≈ 1.35:1 apart in brightness and differ in saturation. Where the colour is text (gauge word, hourly strip, map score labels, HUD, planner/saved cards) `_sgScoreTextRgb` lightens it only until ≥ 4.5:1 |
| Consumers | own colour lists in `_sgSeeingLabel`, sub-scores, planner card borders, saved-place dots | all from the one ramp: legend list + bar, overlay blobs and labels, gauge arc, Clarity/Steadiness chips, planner borders, saved-place dots (ringed) and "Best night" text |
| Legend bar | "Very poor" in red ↔ "Excellent" in violet | "Hidden" (grey text) ↔ "Excellent" (bright); note "Brighter means a better sky; dim means stars are hidden by cloud." Score numbers stay on the map |

![after](ux-changes/2026-12-22a/sky-overlay-ramp-legendbar.png)
![after](ux-changes/2026-12-22a/sky-legend-bands.png)

**Tests:** `node` syntax check on aap.js, map.js, ui_v6.js, itin_tab_v6.js, planner_v6.js, spots_v6.js (all pass). Harness (Chrome, 390×780 iframe, POSTs intercepted, weather fetch and overlay grid stubbed with synthetic 100/85/70/30% cloud payloads): all rows above. The mailto row was checked by building the URL (prefix, length, no coordinates); the button was not tapped so no mail app was opened. localStorage restored afterwards.

---

## 2026-12-21 · Batch 22: plan trips offline, share without booking codes, honest trip status, no dead end from the map, fewer calendar alarms

**Release:** service worker `save2go-v5-r61` → `save2go-v5-r62`. Files changed: `itinerary.js`, `itin_tab_v6.js`, `trip_form_v6.js`, `index.html`, `style.css`, `sw.js`. Screenshots in `ux-changes/2026-12-21j/`.

**Why these five:** they finish the Itinerary area. One unblocks the core job when there is no signal (the airport case), two stop the app leaking or over-notifying through what it exports, one stops trip cards claiming things that are not true, and one turns a dead-end alert on the map into a path to a trip.

### 1 · "New trip" works while loading, after a failed load and offline (UX-F-14)

| | Before | After |
|---|---|---|
| Empty list, loading | "New trip" disabled, "Fetching saved data…" (11 px slate-500) | "New trip" enabled; "Checking for saved trips…" (12 px, `role="status"`) |
| Empty list, load failed | "New trip" disabled (opacity .4), pink "Failed to load. Tap to retry" (11 px) | "New trip" enabled; "Couldn't load your saved trips. New trips are saved on this phone and sync later." (offline: "You're offline, so we couldn't load…") + "Try again" (13 px, 44 px tall) |
| Trips on the phone, load failed | nothing said the list might be stale | inline row "You're offline · showing trips saved on this phone" / "Couldn't refresh your trips · showing the copy on this phone" + "Try again" (calls `retryItinerarySync`) |
| Trip built offline | header "1 change waiting to sync" only | card tag "Not synced yet · saved on this phone" (12 px amber, icon + text), removed when the queue flushes (`paintSync`) |
| Acceptance run (harness: `get_itineraries` blocked, `navigator.onLine=false`) | could not start | form opened, 2-day Paris trip built (20 stops), header "1 change waiting to sync", card tag shown, 0 POSTs; back online → `v6FlushItinSync` sent 1 `sync_itinerary:save` (intercepted), tag and header cleared |

The "Works offline" pill the backlog mentions was already removed in batch 12 (UX-F-30).

![before](ux-changes/2026-12-21j/f14-before-error-disabled.png)
![after](ux-changes/2026-12-21j/f14-after-empty-enabled.png)
![after](ux-changes/2026-12-21j/f14-after-offline-list-row.png)
![after](ux-changes/2026-12-21j/f14-after-not-synced-tag.png)

### 2 · Each share format says what it includes; booking codes stay out unless you switch them on (UX-F-26)

| | Before | After |
|---|---|---|
| Send as text | "Days and times, ready for any chat"; always appended "(booking ABC123)" | "Times and places only"; codes only with the switch ("Times, places and booking codes") |
| Read-only link | "Opens in Save2Go — no account needed to view" | "Times and places only · opens in Save2Go, no account needed" (link never carries codes) |
| Print | no subtitle | "Everything, including notes and booking codes" (stays on the person's paper) |
| Calendar file | `DESCRIPTION` always had "Confirmation: CODE" and the ticket URL | no confirmation line or ticket URL unless the switch is on; notes kept ("Times, places and your notes") |
| Switch | – | "Include booking codes" (`v6-switch`, `aria-pressed`, off), only when the trip has a code or ticket link; this trip, this session only, never stored; row subtitles update at once |
| Footer hint | "Links and text don't include your notes… except booking codes in the text version." | removed (the rows say it) |
| Function test | – | `textSummary(it)` has no "ABC123"; with `{codes:true}` it does. `icsText` default: no `Confirmation`, no ticket URL, note kept; `{codes:true}`: "Confirmation: ABC123" |

![after](ux-changes/2026-12-21j/f26-f38-after-share-sheet.png)

### 3 · No borrowed status: gap days, skipped stops, far-off weather (UX-F-31)

| | Before | After |
|---|---|---|
| Card badge on a day between two trip days (trip 20, 22, 23 Dec; today 21) | "Day 2 of 3" | "Between days · next is Day 2" (card `aria-label` matches) |
| "Up next" when the next day's first stop is skipped | named the skipped stop (Sacré-Cœur Steps) | names the first open stop (Place de la Concorde · Tue 10:30) |
| Day time-span chip with a skipped first stop | 09:00–13:00 (from the skipped stop) | 10:30–13:00 |
| Legacy trip weather strip, trip 60 days away | showed this week's first N forecast days as the trip's | "No forecast yet" (12 px); a date inside the window still shows "Dec 22 (Tue) · 7° → 7°" |

The per-day weather chip was already fixed in batch 20 (UX-D-23); the list card's weather was already limited to trips within 6 days.

![after](ux-changes/2026-12-21j/f31-after-gap-day-card.png)

### 4 · "Add to trip" with no trip for that city leads to a new trip (UX-F-34)

| | Before | After |
|---|---|---|
| No current trip for the spot's city | alert "No trip for this city yet / Create a trip for Paris in the Itinerary tab first." (dead end) | dialog "No trip for Paris yet" · "Start a trip for Paris and plan <spot> into it." · **New trip in Paris** / Not now |
| New trip in Paris | – | trip form opens on step 1 with Paris selected (categories and meals for Paris); after Build it switches to the Itinerary tab and opens the trip |
| Spot left out by the planner | – | snack "<spot> isn't in the plan yet · Add to Day 1" (9 s); tested: tap added it to Day 1 |
| Running trip | every day offered, including past days | only today and later (trip 20–23 Dec on 21 Dec: Day 2 and Day 3 only) |
| Spot already in the trip | all day chips disabled + "Already on Day 1." | one status line "✓ Already on Day 1 · Wed 23", no chips |
| Auto trip name when the city changes in the form | stayed "Spain in December" after switching to Paris | renames to "Paris in December" (only if the name was automatic) |

![after](ux-changes/2026-12-21j/f34-after-no-trip-dialog.png)
![after](ux-changes/2026-12-21j/f34-after-offer-spot-snack.png)

### 5 · One alarm per day by default in the calendar file (UX-F-38)

| | Before | After |
|---|---|---|
| 9-stop day, one booked stop | 9 `VALARM`s, all `-PT30M` | 2: first stop of the day `-PT60M`, booked stop `-PT30M` |
| Choice | none | "Calendar reminders": Booked + first / Every stop (9 alarms, old behaviour) / None (0) — radio group, 44 px, remembered for the session |
| Subtitle | "Every stop with a 30 min reminder" (share sheet and ⋯ menu) | "Booked stops 30 min before, first stop of each day 1 hour before · your calendar app shows them, not Save2Go"; ⋯ menu "Times, places and notes · reminders for booked stops and the first stop of each day" |
| Toast after export | "Calendar file with 12 stops ready" | "Calendar file with 12 stops · 2 reminders — open it to add them" |

**Tests:** `node` syntax check on the three JS files. Harness (390×780 iframe, POSTs intercepted): `textSummary`/`icsText` unit checks with and without codes and in all three alarm modes (2 / 9 / 0); share sheet switch and reminder radios (subtitles, `aria-pressed`, `aria-checked`, focus kept); `tripInfo` gap and skipped cases; weather strip at 60 days and 1 day; Add to trip with a running trip, an already-added spot and no trip (Spain and Paris); full offline build from the map with the spot offer, queue and flush. localStorage restored (36 keys, identical), tab closed. Not done: importing the `.ics` into iOS / Google Calendar on a device.

## 2026-12-21 · Batch 21: saves you can see, a warning before saving twice, one-tap visited, bigger chips and sort, readable AI Assist

**Release:** service worker `save2go-v5-r60` → `save2go-v5-r61`. Files changed: `spots_v6.js`, `aap.js`, `ui_v6.js`, `index.html`, `style.css`, `sw.js`. Screenshots in `ux-changes/2026-12-21i/`.

**Why these five:** they close the Saved spots / Add a spot / AI Assist area after batch 11. Two are about trust when adding (no confirmation after Save, no warning before saving the same place twice), one removes two taps and a screen change from the most repeated trip action (marking a spot visited), and two are the remaining small targets and small, low-contrast text in this area.

### 1 · Saving a spot says so and shows it (UX-E-05)

| | Before | After |
|---|---|---|
| After Save in Add a spot | sheet closes, no message; the row appeared only after a sync started 1 s later (fixed delay) | snack "Saved Café Kitsuné · Show" at once (344 ms in the harness, POST intercepted); a local row "Saved, syncing" is in the list immediately; the sync starts with no delay and replaces it with the real row (with the "New" pill) |
| Show | – | switches to Saved spots only on tap (not automatically from the Map), scrolls the row to the centre, tints it violet for 1.4 s (background only; no smooth scroll under reduced motion) and focuses it |
| Spot hidden by filters | – | snack "Saved X. Hidden by your filters · Show anyway"; Show anyway clears quick chips and filters and highlights the row (tested with the "No location" chip on) |
| Star / visited on the not-yet-synced row | would POST a change for a row with no sheet id | toast "Still syncing this spot. Try again in a moment.", no POST (0 sent) |
| Sync fails after the save | – | the row stays as "Saved, syncing"; the existing sync result toast says "Couldn't reach the server…" with Retry |
| AI Assist success | "2 spots added!" / "2 locations saved to Database (IDs #813–#817)", "Saved to Database (Row #812)"; list not refreshed; user closes manually | "2 spots added" / "They're in your saved spots." (one: "Spot added" / "Saved to your spots."); primary "View in Saved spots" (48 px, focused) closes the sheet and highlights the first new row; the list refreshes as soon as the save succeeds |

`s2gRunSync` now returns the sync result so the add flows can wait for it. Spoken row label adds "saved, syncing".

![after](ux-changes/2026-12-21i/after-e05-show-highlight.png)
![after](ux-changes/2026-12-21i/after-e05-saved-syncing-row.png)
![after](ux-changes/2026-12-21i/after-e05-ai-success.png)

(The "saved, syncing" screenshot was taken before the label's "·" was changed to a comma, so it doesn't read as two separate bits.)

### 2 · Quick chips and sort control: 44 px hit areas, whole pill opens the picker (UX-E-12)

| | Before | After |
|---|---|---|
| Quick chips ("Open today 181") | 120×30, 12.5 px text, 6 px gap, hit area 30 px tall | 122×36 visual, 13 px text, 8 px gap, 44 px tall hit area (`::before` 4 px outside the border; the scroller has 6 px vertical padding so it is not clipped). Hit-tested 3.5 px above and below the chip: chip |
| Sort pill | 129×34 pill, the `<select>` inside only 73×20, so edge taps only focused it | 137×40 pill; the `<select>` fills it (135×38); taps at all four edges and on the icon hit the `<select>` (5/5) |
| Focus | border colour change only | 2 px `#7d869a` ring around the pill |

![before](ux-changes/2026-12-21i/before-list-header.png)
![after](ux-changes/2026-12-21i/after-e31-e12-marked-visited-chips-sort.png)

### 3 · AI Assist text: nothing below 12 px, all at least 4.5:1 (UX-E-22)

| | Before | After |
|---|---|---|
| Subtitle | 10 px slate-500 "Paste links, notes, or text. Gemini handles the rest." | 13 px text-2 (#a3abbb) "Paste a link or describe a place. We'll pull out the details." |
| Helper | 10 px slate-500 + 10 px violet/50 info icon | 13 px text-2 "Works with Instagram, TikTok and Google Maps links, or a few words about the place."; icon removed |
| Textarea | 12 px (iOS zooms on focus), placeholder default | 16 px, `overflow-wrap:anywhere`, placeholder text-3 (#8c95a8) at full opacity |
| Footer | "Data entry powered by Gemini AI Assistant", 10 px slate-600 (about 2.3:1) | removed |
| Progress / error sub-line | 11 px slate-500 | 13 px text-2 |
| Step labels | 9 px; pending ones #475569 (about 2.3:1) | 12 px; pending #8c95a8 |

Measured text nodes in the form, progress and success panels: smallest 12 px (step labels), all colours text-2/text-3/violet-400/green or brighter.

![after](ux-changes/2026-12-21i/after-e22-ai-form.png)

### 4 · Warning before adding a spot that is already saved (UX-E-30)

| | Before | After |
|---|---|---|
| Same name + city | saved again with no check | on leaving the name, city or a link field: note under Spot name "You already saved **X** in Paris." with Open existing / Add anyway; Save reads "Save anyway" |
| Matching | – | same normaliser as the list's duplicate folding (accents and articles ignored: "cafe batch vingt et un" / "paris" matched "Café Batch Vingt-et-un" in Paris); same reference link with the query dropped (`?igsh=abc` matched); same Maps link (tracking dropped); or the same name within 30 m of the Maps link's position. Same name in another city (Lyon): no note. No fuzzy matching |
| Tapping Save right as the note appears | – | stops once (0 POSTs) and focuses Open existing; a second Save / Add anyway saves (1 POST) |
| Open existing | – | closes the form (fields kept) and opens the existing spot's card |

The note is `role="status"` `aria-live="polite"`; the buttons are 44 px. AI Assist has no review step yet (UX-E-03), so its batch save is not checked.

![after](ux-changes/2026-12-21i/after-e30-already-saved-note.png)

### 5 · Mark visited from the list in one tap (UX-E-31)

| | Before | After |
|---|---|---|
| Row triggers | open card, star | open card, **Mark visited** check (44 px, full row height), star (44 px; was 48) |
| Mark visited | spot card or planner only (2 taps + a screen change) | one tap: check fills green (150 ms colour, none under reduced motion), row shows "✓ Visited", snack "X marked visited · Undo" (existing Undo), POST `update_status` Done (intercepted) |
| With done spots hidden | – | the row stays in place for the Undo window (8.5 s) and then leaves; tested at positions 1, 2, 3 and 5: same position and same list order before and after the tap, Undo restores |
| Screen readers | – | `aria-label="Mark visited: <name>"` with `aria-pressed` |

Found while testing: the area grouping cache was keyed on row ids only, so a re-render with the same ids could reuse stale spot copies (the row didn't show as visited). The key now includes visited and starred state.

![after](ux-changes/2026-12-21i/after-e31-e12-marked-visited-chips-sort.png)

**Tests:** `node` syntax check on `spots_v6.js`, `aap.js`, `ui_v6.js`. Harness (390×780 iframe, POSTs intercepted, nothing written to the Sheet): E-05 add from the Map tab, snack in 344 ms, local row present, sync with a simulated server reply that includes the new row, Show → Saved spots tab, row centred, tinted and focused; hidden-by-chip path; offline sync (GET blocked) keeps the row; star/visited on the local row sends 0 POSTs; AI success panel copy and View → first new row highlighted. E-12 sizes and `elementFromPoint` hit tests. E-22 computed font sizes and colours of every text node. E-30 name+city, other city, link with `?igsh`, Maps link, stop-once, Save anyway, Open existing. E-31 four positions + Undo, star still toggles. localStorage restored ([true, 36]), tab closed.

---

## 2026-12-21 · Batch 20: a sky verdict in one sentence, windows that are real windows, nights named as nights, saved places you choose to remove, and 44 px targets

**Release:** service worker `save2go-v5-r59` → `save2go-v5-r60`. Files changed: `aap.js`, `itinerary.js`, `index.html`, `style.css`, `back_v6.js`, `sw.js`. Screenshots in `ux-changes/2026-12-21h/`.

**Why these five:** they finish the weather sheet, Tonight's sky and stargazing planner area after batch 19. Two are truthfulness bugs seen in testing (a best window of "3 AM – 3 AM", nights labelled as days), one is silent data loss (the 11th saved place deleted the oldest), one is the "is it worth going out?" answer that took eleven numbers to work out, and one is the remaining small tap targets.

### 1 · 44 px hit areas in the weather sheet, sky tab and planner (UX-D-14)

| | Before | After |
|---|---|---|
| Today / Tonight's sky | 174×32 | 174×38 visual, 174×44 hit (`::after` inside the track padding) |
| Sky overlay switch | 44×26 | 44×46 hit |
| Overlay controls switches (colour layer, labels) | 40×20, rows 12 px apart | 44×44 hit, rows 24 px apart (zones touch, no overlap) |
| Calendar day cells | 38 high | 44 high; sheet 524 px at a 780 px viewport, fits 88 vh of a 640 px screen without scrolling |
| Planner back | 34×34 | 44×44 hit |
| Go | 32 high | 36 visual, 49×44 hit |
| Save (planner) | about 28 high, 9 px text | 75×44, 13 px text |
| Reset (custom date) | about 20 high, 8 px text | 44 high, 13 px text |
| Saved-place trash | 28×28, 9 px icon | 44×44, 13 px icon, 12 px from the row button |
| Already fine (verified) | sheet close and calendar months 32 visual / 44 hit (batch 1), sky term ⓘ 24 / 44 hit (batch 19), "Sky terms explained" 44 | unchanged |

Currency-sheet controls listed in the item's evidence (swap, currency buttons, quick amounts) are a different area and were not changed in this batch.

### 2 · No wrong-day or contradictory labels (UX-D-23)

| | Before | After |
|---|---|---|
| Best window, one good hour | "Best window: 3 AM – 3 AM" | "Best around 3 AM" |
| Best window end | start of the last hour ("10 PM – 1 AM" for 10, 11, 12) | end of the last hour ("10 PM – 2 AM"); same AM/PM shortened ("9 – 11 PM") |
| Which hours count as tonight | every night hour of the next 24 h, so tomorrow evening (5–7 PM) was averaged in and could join the window | the first unbroken run of night hours (`_sgTonightHours`); runs must be hour-contiguous |
| Hourly strip | "100%☁" for a clear sky (it printed the clear-sky score) | "0% cloud" (effective cloud) |
| Cloud row | low cloud only | effective cloud (low + 0.65 mid + 0.25 high, as the score uses it) with "low 100%, mid 100%, high 38%" |
| Footnote | "cloud cover 50%, humidity and dew point 25%, wind 15%, moon 10%" (not the code) | "clarity (cloud, damp air, rain) and steadiness (high and ground wind, air stability) count half each; the moon counts about 12%" (matches `_sgHourScore`), same words in the planner |
| Trip-day weather outside the forecast | another day's weather (day-index fallback) | "No forecast yet" (detail badge) / faded icon with "No forecast yet" for screen readers (activity badges) |
| Planner footer | "Days 4–7 blend two models" (blend runs to day 16) | "From day 4 on, two weather models are blended" |
| Planner banner in a custom-date view | "Best night this week" for a ±3-day window | "Best night of these 7" |

![before](ux-changes/2026-12-21h/before-sky-top-3am-3am.png)

### 3 · Tonight's sky leads with a verdict sentence (UX-D-30)

| | Before | After |
|---|---|---|
| Top of the card | gauge, "Fair", window, zone note, dark-sky line, three chips (eleven numbers before an answer) | 16 px sentence first, e.g. "Good night for stars. Best 10 PM – 2 AM; held back by a bright moon (72% lit)." |
| Rules | none | verdict from the 80/60/40/20 bands; one reason = weakest factor (cloud, rain, damp air, moon, wind, unsteady air); window from `_sgBestWindowInfo`; overcast or rain overrides the band ("Stars hidden tonight: the sky stays overcast (about 100% cloud).", "Few stars tonight: mostly cloudy (about 82% cloud). Clearest around 11 PM.") |
| No dark hours | window said "No night hours in forecast" | "No dark hours tonight. The sky stays light all night here at this time of year." |
| Clarity / Steadiness / cross-check chips | always shown | behind "Details" (44 px hit) |
| Conditions | first night hour, often not the recommended hour | "Conditions at 3 AM" = first hour of the best window |
| Refresh | n/a | only the text changes (150 ms fade, none under reduced motion, announced politely after the first render); the gauge does not replay |

![after](ux-changes/2026-12-21h/after-sky-top-verdict.png)

Open point: with a 100% overcast payload the score model still gives 52 ("Fair") because cloud weighs about a quarter of the score. The sentence now says "Stars hidden tonight", but the gauge word still reads "Fair" (see report).

### 4 · The planner scores nights and names them as nights (UX-D-31)

| | Before | After |
|---|---|---|
| What a card scores | dark hours of one calendar day (early morning of the previous night + evening of that date) | sunset that date → sunrise next morning, on the place's clock (`_sgpNightOf`); last day marked "forecast ends mid-night" |
| Card | "21 Mon" | "Mon 21" + "to Tue"; spoken "Night of Mon 21 to Tue, 5 PM – 9 AM: score 52, Fair …"; polar → "No dark hours" |
| Banner | "Wednesday, Dec 28" | "Night of Sunday 27 Dec" |
| Conditions header | "Tonight's Conditions" / "date · Conditions" | "Tonight · 5 PM – 9 AM" / "Night of Wed 28 Dec · 5 PM – 9 AM", values averaged over that night, night low from those hours |
| Grid / picker / calendar | "7-day sky forecast", "Pick a Date", day labels "Monday 21 December" | "Next 7 nights", "Pick a night" / "Change night", "Night of Monday 21 December", "Showing night of …" |
| Saved cards | calendar-day scores | same night scores as the cards |
| "Today" | phone's date | place's date (D-P11) |

![after](ux-changes/2026-12-21h/after-planner-tonight-night-hours.png)

### 5 · Saving never deletes a place on its own and never fails silently (UX-D-32)

| | Before | After |
|---|---|---|
| 11th save | `saved.shift()` deleted the oldest, no message | sheet "You can keep 10 places · Choose one to remove so … fits. Nothing is removed until you choose." listing every place (oldest marked) with Cancel; Escape / Back close it |
| After choosing | n/a | "Removed Lisbon and saved …" with Undo (8 s) that restores the exact previous list |
| Normal save | silent | "Saved · 9 of 10"; re-saving the same place says "Updated" |
| Storage full | `catch (_) {}`, Save looked fine | "Couldn't save: storage is full. Remove a saved place and try again." (error toast); stored list unchanged |
| Background refresh of a saved place | wrote back the list read before the fetch (could bring back a removed place) | re-reads and updates that place only |

![after](ux-changes/2026-12-21h/after-planner-keep-10-chooser.png)
![after](ux-changes/2026-12-21h/after-planner-storage-full-message.png)

**Tests:** harness at 390×780 with Open-Meteo / 7Timer responses cached in the parent page (one live fetch per URL). Live Paris payload: before "Best window: 3 AM – 3 AM", after "Best around 3 AM" and "Conditions at 3 AM". Fixtures through `_sgBestWindow` / `_sgSkyVerdict`: clear new moon (100, "clear and calm"), clear full moon (97, moon reason), high cirrus only, overcast, one clear hour (82% cloud, "Clearest around 11 PM"), rain, damp and windy (47, "No clear spell tonight"), two nights with a gap ("8 – 11 PM", not joined), polar day ("No dark hours"). Hit rects measured by script including `::after` (table above). Planner: Paris search, card / banner / header / calendar labels checked; 10 fake saved places → 11th opens the chooser with storage unchanged, remove Lisbon → 10 places, Undo → original 10 back, Escape closes the chooser, forced `QuotaExceededError` → message shown and list byte-identical. `node` syntax check on aap.js, itinerary.js, back_v6.js. localStorage restored ([true, 36]). Not re-run in the harness after the last two copy edits ("From day 4 on…", "Best night of these 7"); both are string-only.

## 2026-12-21 · Batch 19: a sky legend that matches the map, times on the place's clock, coordinates that work, every source credited, and sky words anyone can read

**Release:** service worker `save2go-v5-r58` → `save2go-v5-r59`. Files changed: `aap.js`, `map.js`, `itinerary.js`, `index.html`, `style.css`, `sw.js`. Screenshots in `ux-changes/2026-12-21g/`.

**Why these five:** they are the sky and weather moments where the app showed something that wasn't true or wasn't readable: a legend whose colours and bands didn't match the map, a best window printed in UTC with no zone, a planner that rejected the coordinates its placeholder asked for, sources missing or wrong (and the map's tile credit hidden under the tab bar), and astronomy jargon with hover-only help.

### 1 · The overlay legend matches what is drawn (UX-D-09)

| | Before | After |
|---|---|---|
| Legend swatches | hand-picked #a78bfa / #34d399 / #fbbf24 / #f97316 / #dc2626 with glow | drawn from the canvas colour function `_sgScoreToRgb` at each band's midpoint (tested: 5 of 5 swatches equal the canvas colour) |
| Bands | legend 90/70/50/30, sheet 80/60/40/20 | one `SG_BANDS` table: 80/60/40/20, words Excellent / Good / Fair / Poor / Very poor; 75, 45, 15, 85 give the same word in sheet and legend |
| Bottom bar | "Poor ▬ Best", fixed CSS gradient | "Very poor ▬ Excellent", gradient built from the canvas colours (11 stops), `role="img"` with a text label |
| Swatch contrast on #121826 | #dc2626 under 3:1 | 3.11 / 6.84 / 5.53 / 4.95 / 3.98 : 1 |
| Score labels (the non-colour channel) | forced on at every activation, user choice lost | on by default, choice kept (`s2g_sky_labels`); switch has `role="switch"` + `aria-checked` (tested: off → overlay off/on → still off) |
| Daylight | not mentioned | "In daylight the colours are dimmed; scores apply after dark." under the legend |

Not done: the five-hue ramp itself (the skill review suggests a single-hue violet ramp); that is a visual change to the canvas the user should decide on. The numbers stay as the second channel.

![before](ux-changes/2026-12-21g/d09-d12-overlay-legend-before.png)
![after](ux-changes/2026-12-21g/d09-d12-overlay-legend-after.png)
![after](ux-changes/2026-12-21g/d09-d26-overlay-controls-after.png)

### 2 · Overlay and spot times in the place's local time (UX-D-12)

| | Before | After |
|---|---|---|
| Overlay best window (trip city Paris, phone in Lisbon) | "18:00–20:00" (bare UTC) | "9 – 10 PM GMT+1" (Paris clock, 12-hour like the sheet, zone tag because it differs from the phone) |
| Same window, other centres | — | Tokyo "5 – 6 AM JST", New York "3 – 4 PM EST", Auckland "9 – 10 AM NZDT", Kolkata "1:30 – 2:30 AM GMT+5:30", Lisbon (= phone) "8 – 9 PM" with no tag |
| Spot HUD hourly strip | UTC "19:00" | "8 PM" on the place's clock |
| Where the zone comes from | — | the overlay's existing AOD request (`timezone=auto`), so no new request; falls back to the trip city's zone |
| Weather sheet, Tonight's sky, planner | times were the place's clock with no hint | one line when the zones differ: "Times are Paris time (GMT+1), 1 h ahead of you." |
| Weather "now" | the strip started from the phone's hour | starts from the place's hour (`utc_offset_seconds`) |

The grid itself stays on UTC (its hour indices depend on it); only labels change. Wrong-day windows such as "3 AM – 3 AM" in Tonight's sky are UX-D-23 (batch 20). Helpers: `_s2gFmtHourIn`, `_s2gTzDiffers`, `_s2gTzAbbr`, `_s2gTzNote` (DST-aware via `Intl`: Paris is +60 min in December, +120 in July).

### 3 · Planner search accepts common coordinate formats and explains the field (UX-D-20)

| | Before | After |
|---|---|---|
| `48.8566,2.3522` · `-33.8688 151.2093` · `48.85N 2.35E` · `N48 51.4 E2 21.1` · `geo:48.8566,2.3522` · `48°51'24"N 2°21'8"E` · quoted pair | 1 of 6 tested formats resolved | 8 of 8 resolve (one `_sgpParseCoords`); ranges checked |
| Coordinate typo ("91, 10") | "Couldn't find … or enter GPS coordinates." | "That doesn't look like a latitude and longitude. Try 48.8566, 2.3522." + red field, `aria-invalid` |
| Not found / network | told to "enter GPS coordinates" / "Network error." | "No place called “x”. Try adding the country, e.g. “Matera, Italy”." / "Couldn't reach the place search. Check your connection and try again." |
| What was understood | the coordinates were replaced by a city name | header "48.8566, 2.3522 · near Paris" |
| Empty Go | nothing happened | focus moves to the field + "Type a place, coordinates or a Maps link." |
| Double tap Go (+ a hint tap) | each started a search | one search (3 requests counted: 1 place name + 2 forecasts); Go shows "Searching…", disabled, `aria-busy` |
| Field | placeholder only | `aria-label`, `inputmode/enterkeyhint="search"`, always-visible example line (12.5 px) |
| Hint pills / saved cards / back / trash | 31 px `span onclick`; div rows; unnamed buttons | 44 px `<button>`s; saved card body is a `<button>`; "Close planner", "Remove Matera" labels; error is `role="alert"` |

![after](ux-changes/2026-12-21g/d20-planner-coords-after.png)

### 4 · Every data source credited where the data is shown (UX-D-26)

| | Before | After |
|---|---|---|
| Map tile credit | 8 px line at bottom-right, under the tab bar (`elementFromPoint` hit the Itinerary tab) | 28 px "©" button (44 px hit area) under the weather pill; opens the live credit at 12 px ("© Stadia Maps © OpenMapTiles © OpenStreetMap"), Esc / pan closes; doesn't reach the right rail |
| Light-pollution layer | "Falchi LP 2022" | "Light pollution © David J. Lorenz, atlas 2022" (the tiles come from djlorenz.github.io/lp2022) |
| Weather sheet | no Open-Meteo credit | "Weather and air quality by Open-Meteo. Place names by OpenStreetMap." |
| Tonight's sky | "7Timer ✓" with a hover-only title | "Weather by Open-Meteo, astronomy forecast by 7Timer. Sky darkness here is estimated from the size of the place; the map overlay uses the David J. Lorenz light pollution atlas 2022." |
| Planner | 7.5 px slate-700 "Weather: Open-Meteo" | 12.5 px "Weather and place search by Open-Meteo. Place names for coordinates by OpenStreetMap. Moon times are calculated on this phone." |
| Sky overlay controls | none | Open-Meteo, 7Timer, Lorenz atlas |
| Holidays | no credit | "Holiday dates from Nager.Date." in the itinerary banner; the holiday bubble ends "Source: Nager.Date." |
| Currency | already "currency-api" (batch 10); "ECB" appears on no screen | unchanged |
| Privacy and data | hosts only | new "Data sources" paragraph from the same `S2G_SOURCES` table |

All source lines are 12–13 px `--v6-text-2`; links open in a new tab with `rel="noopener noreferrer"` (tested: every link).

![after](ux-changes/2026-12-21g/d26-map-credit-open-after.png)

### 5 · Plain sky words with a one-tap explanation (UX-D-38)

| | Before | After |
|---|---|---|
| Chips | "☁ Transparency 18", "✦ Seeing 81", "7Timer ✓" (hover title) | "Clarity 20", "Steadiness 78", "Cross-checked with 7Timer", each with an ⓘ (44 px hit area, `aria-expanded`, `aria-controls`) that opens a two-line explanation that names the astronomy term; one open at a time; stays open on refresh |
| Sky darkness | "City Sky (Bortle 8) — …" | "Dark sky: city (Bortle 8) — …" + ⓘ ("Astronomers rate it on the Bortle scale, 1 (darkest) to 9 (inner city).") |
| Headings | "Seeing by hour", "Seeing score across the map", "7-Day Seeing Forecast", overlay "Seeing conditions" | "Sky score by hour", "Sky score across the map", "7-day sky forecast", "Sky score" |
| Planner sky tag | "City sky · Bortle 8 of 9" | "Dark sky: city · Bortle 8 of 9" |
| Glossary | none | "Sky terms explained" (`<details>`, 44 px) at the end of Tonight's sky: sky score bands, clarity, steadiness, dark sky, moon, dew point |
| Planner footnote | "Score = Transparency (…) × 50% + Seeing (jet stream …)" at 7.5 px | plain-words "How the score works…" at 12.5 px |

Not done: a "Sky terms" row in Settings › Help (there is no Help group; the glossary lives in context in Tonight's sky instead) and the hint dot for the first 3 opens.

![before](ux-changes/2026-12-21g/d38-d12-tonight-sky-before.png)
![after](ux-changes/2026-12-21g/d38-d12-tonight-sky-after.png)

**Tests:** harness at 390×780 (trip city Paris, phone zone Europe/Lisbon): credit button rect 12,168 28×28 and on top; credit text 12 px; tz note in Today, Tonight's sky and planner; overlay label "9 – 10 PM GMT+1" and 5 more zones; legend swatches = canvas colours (5/5), contrast ≥ 3.11:1; labels choice persisted across overlay off/on; parser 8 valid / 6 invalid cases; double-tap Go = one search; hint buttons 44 px and tabbable; no "ECB", "Seeing" or "Transparency" visible; `node` syntax check on `aap.js`, `map.js`, `itinerary.js`; localStorage restored (36 keys). Note: most overlay grid points returned no hourly data in the harness today (Open-Meteo rate limit after repeated runs; unchanged code), so the overlay label was also checked with a fixed 3-hour sample.

## 2026-12-21 · Batch 18: an AI banner that says which job it's doing, searches that replace, Undo for every clear, search that works on the Itinerary tab, and your own words kept on screen

**Release:** service worker `save2go-v5-r57` → `save2go-v5-r58`. Files changed: `filter_v6.js`, `ui_v6.js`, `itin_tab_v6.js`, `style.css`, `sw.js`. Screenshots in `ux-changes/2026-12-21f/`.

**Why these five:** they are the search moments where the app changed what you see without saying so, or left you without a next step: one dot for four AI states and no action on 0 results, a second search that quietly widened the first, three filter clears with no Undo, a search typed on the Itinerary tab that went nowhere visible, and an AI result screen that dropped the words you typed.

### 1 · The AI banner shows which job it's doing and always offers the next step (UX-C-15)

Already there before this batch: Cancel, the 12 s timeout, the offline line and "Try AI again" (batch 1, UX-C-30), `role="status"` (batch 7), hint text 13 px `--v6-text-2` 7.68:1 (batch 17).

| | Before | After |
|---|---|---|
| State cue | one 7 px dot, colour only (pulsing for busy) | icon per job: spinner = working, check = done, info = fallback, triangle = failed (red-tinted border, #fecaca text) |
| AI unavailable / timed out / stopped | "Try AI again" | "Retry AI" (re-runs the same words; tested with a canned reply: → "AI refined · saved as “Book Cafe”") |
| Failure | "Search failed. Check your connection and try again." (no button) | "Couldn't reach AI search. Check your connection." + **Try again**; the words stay in the field |
| 0 results | "No spots match that. Try fewer or different words." (no button, didn't say it wasn't saved) | "No spots match “xqzv plorkish…”, so nothing was saved. Try fewer words, or a keyword search." + **Keyword search** (switches mode and runs the same words; works offline) |
| Offline / AI down with 0 quick matches (register C-01) | search saved and left **on** with 0 spots, banner "showing quick matches" | treated as 0 results once AI has finished or failed: not saved, earlier searches stay on (tested offline: Museum still on, 58 spots), words back in the field |
| Reduce Motion | spinners and dot keep moving | `.fa-spin` in the sheet / header message and the busy dot stop |

Not done: an elapsed-time line after 8 s (the 12 s timeout from batch 1 ends the wait).

![before](ux-changes/2026-12-21f/c15-c17-c35-before-ai-fallback-4-searches.png)
![after](ux-changes/2026-12-21f/c15-after-zero-keyword-search.png)
![after](ux-changes/2026-12-21f/c15-after-error-try-again.png)

### 2 · A new search replaces the one that's on; "Keep both" combines (UX-C-17)

| | Before | After |
|---|---|---|
| "museum" then "cafe" (Paris) | 58 → 69 spots (museums **or** cafes), both on | 58 → 15 (cafes only); "Museum" stays in Saved searches, switched off |
| Feedback | 12.5 px hint in the sheet only, after 2+ were on | snack "Showing “Cafe” · “Museum” turned off" + **Keep both** (8 s); with several: "2 earlier searches turned off · Keep all" (tested: Keep both → 69 again) |
| Two searches with the same short name | — | the snack names them by their words ("quiet garden near the park" / "…river") |
| Search that finds nothing | — | never changes what is on (keyword returns early; AI 0 results puts the earlier ones back) |
| Sheet, Saved searches | "Showing spots that match any of the 4 searches." | 2+ on: "…any of 2 searches."; 1 on: "A new search replaces the one that's on. Tap more searches here to combine them." |

Behaviour change for existing users: searches already on stay on after the update; the first new search turns them off and the snack says so with one tap back. The 5-user test in the backlog item is still worth running.

![after](ux-changes/2026-12-21f/c17-after-replace-keep-all-snack.png)

### 3 · Every filter clear has Undo, and a second snack keeps the first Undo (UX-C-18)

| | Before | After |
|---|---|---|
| Categories "Clear" | immediate, no Undo | "2 categories cleared" + **Undo** |
| City change that drops categories | "Photo, Nature not in France" (no action) | same + **Undo** → city, categories and itinerary day all restored (tested Spain → France → Undo) |
| Delete all saved searches | confirm dialog, no Undo | no dialog; "Deleted 2 saved searches" + **Undo** for 10 s, restoring each search and its on/off state (they live only on this phone; AI results stay cached) |
| Undo time | 5 s | 8 s for any snack with an action (10 s for Delete all) |
| Two snacks in a row | the second replaced the first, its Undo lost | the older one moves up (8 px gap, keeps its own action and time); at most 2 visible (tested: categories Undo from the upper snack after a Delete all) |

![after](ux-changes/2026-12-21f/c18-after-stacked-undo-snacks.png)

### 4 · The header searches trips on the Itinerary tab (UX-C-27, Option A)

| | Before | After |
|---|---|---|
| Placeholder on Itinerary | "Search in Paris or ask a question" | "Search trips and stops in Paris" / "Search all trips and stops"; spoken rule "Searches trip names, cities and stops. Works offline."; mode label always "Search" |
| "louvre" / "petit palais" | saved as a hidden spot search (3rd one on), field cleared, list unchanged | list filtered: "5 of 7 trips match “petit palais” · Clear search", each card "Stop: Petit Palais", all matching past trips shown; chip “petit palais” × in the chip row; Filters badge and "Show 5 itineraries" count it |
| 4-word question | opened "Filter itineraries" with no search field while AI ran and saved a 4th spot search | no AI; "No trips match “quiet garden near the river”" in the header and the list + **Search spots instead** (moves to Saved Spots and runs it there, with the AI sheet and the query) |
| Sheet on Itinerary | no trace of the search | "Trip search · Trips matching “…” · Clear search"; Clear all clears it, Undo brings it back |
| Stored / sent | a spot search in localStorage, AI request | nothing (session only, no request) |

Matching is accent- and case-insensitive; every word must appear somewhere in the trip (title, city, "staying at", stop names, categories).

![before](ux-changes/2026-12-21f/c27-before-itinerary-ai-sheet-no-search.png)
![after](ux-changes/2026-12-21f/c27-after-itinerary-trip-search.png)
![after](ux-changes/2026-12-21f/c27-after-itinerary-no-match-search-spots.png)

### 5 · Your AI query stays on screen, one tap from editing (UX-C-35)

| | Before | After |
|---|---|---|
| After an AI run | both fields emptied; only the model's name ("Green Riverside Calm") shown | "Results for “a quiet green place by the river where I can read for an hour”" above the tags, 14 px, wraps to 2 lines at 390 px (never cut) |
| Edit | retype from memory | **Edit** (40 × 44 px + hit area) puts the words back, focused, cursor at the end; changing "river" → "park" and submitting replaces the result (one edit, one submit) |
| After a tag tap / reopening the sheet | — | the line stays |
| 0 results from AI | field already emptied | words go back in the field |

![after](ux-changes/2026-12-21f/c35-after-results-for-query-edit.png)

**Tests:** `node` syntax check on `filter_v6.js`, `ui_v6.js`, `itin_tab_v6.js`. Harness at 390 × 780 with the backend intercepted (AI replies stubbed inside the iframe for refined / 0-result cases; `submitSmartSearch` stubbed for the failure state; `navigator.onLine = false` for offline): replace + Keep both / Keep all counts; Retry AI, Try again, Keyword search; offline 0 quick matches not saved; Results for + Edit focus and caret; categories Clear / city change / Delete all with Undo and the stacked snack; Itinerary-tab search, card stop line, chip ×, sheet count, Clear all + Undo, Search spots instead; Reduce Motion rule present. No console errors; no POSTs left the harness; localStorage restored (36 keys).

## 2026-12-21 · Batch 17: a search mode you can hear, an honest way to AI, paused chips that explain, readable sheet text, and counts in your city

**Release:** service worker `save2go-v5-r56` → `save2go-v5-r57`. Files changed: `index.html`, `ui_v6.js`, `filter_v6.js`, `style.css`, `sw.js`. Screenshots in `ux-changes/2026-12-21e/`.

**Why these five:** they are the header search and filter sheet moments where the app knew something the user didn't: which mode Enter will use (and that it sends text to AI), what to do after a 0-result search, why a chip does nothing during a day filter, what the small grey help text says, and why "10 spots" shows an empty map.

### 1 · The search mode is spoken, and the placeholder says what the second mode is (UX-C-05)

| | Before | After |
|---|---|---|
| `#v6SearchMode` | `aria-hidden="true"`, 11 px | read as the field's description (`aria-describedby="v6SearchMode v6SearchRule"`), 12 px (accent 5.13:1) |
| Screen-reader announcement | none | polite live region `#v6SearchModeLive`, 400 ms after typing stops and only when the mode flips: 3 words → "Search.", 4th word → "Ask AI. Press search to start.", "cafe?" → "Ask AI…" (tested: no announcement while typing "quiet roof") |
| The rule | invisible | description text "4 or more words, or a question mark, asks AI." |
| Placeholder / label | "Search in Paris or ask AI" | "Search in Paris or ask a question" (210 px in a 252 px field at 390 px; typed text scrolls inside the field, never under the label) |

Not done: the visual "4+ words or a ? asks AI" helper for the first 3 sessions (it would cut the scope placeholder at 360 px).

![before](ux-changes/2026-12-21e/c05-c06-before-header-3-words.png)
![after](ux-changes/2026-12-21e/c05-after-header-ask-ai-12px.png)

### 2 · 0 results: one tap to AI when it can run, an honest line when it can't (UX-C-06)

| | Before | After |
|---|---|---|
| 3-word query with 0 matches, online | "No spots match “quiet rooftop bar”." + **Try AI search** (batch 1, UX-C-01) | unchanged; tapping it opens the AI panel and runs the query (tested with the backend blocked: "AI is unavailable right now · showing quick matches") |
| Same, offline | **Try AI search** offered, then fails | "No spots match “quiet rooftop bar”. Try fewer words (AI search needs a connection)." and no AI button |
| Auto-escalation to AI | none | still none, on purpose: it sends the text to a third party, so it stays one deliberate tap (C-13 consent not built) |
| Action hit area | 36 px | 36 px visual, 44 px hit area (`::after`) |

![after](ux-changes/2026-12-21e/c06-after-header-offline-no-ai.png)

### 3 · Paused chips say why and offer the way out (UX-C-21)

| | Before | After |
|---|---|---|
| Paused saved searches / categories (day filter on) | whole group at 45 % opacity: label 2.59:1, count 2.22:1 | no group opacity; tertiary label colour 5.89:1, dashed outline |
| Screen reader | read as normal toggles | `aria-disabled="true"` + `aria-describedby` → "Paused while Day 2 · Test_1 is on. They come back when you turn the day off." |
| Tap a paused saved search | silently toggled it off (`_ssActiveIds` lost the id) | no change; snack "Saved searches are paused while an itinerary day is on" + **Turn day off** (same helper as categories) |
| Paused line | "Paused while Day 2 · Test_1 is on" | + "They come back when you turn the day off." + **Turn day off** button (tested: turns the day off, chips come back on) |
| "Showing spots that match any of the 4 searches." | shown while paused | hidden while paused |

![before](ux-changes/2026-12-21e/c21-before-paused-saved-search.png)
![after](ux-changes/2026-12-21e/c21-after-paused-turn-day-off.png)

### 4 · Filter sheet text at 13 px; help text and counts darker than labels (UX-C-24)

| | Before | After |
|---|---|---|
| Section titles (`.v6-gl`) | 12.5 px `--v6-text-3` | 13 px `--v6-text-3` (5.89:1 on the sheet; the lighter "label" tier) |
| Hints (`.v6-fhint`), sub-lines (`.v6-fsubtle`, `.v6-row-sub`), Edit/Clear links | 12.5 px / 12 px, `--v6-text-3` | 13 px, `--v6-text-2` (7.68:1), hints `text-wrap: balance`, line-height 1.4 |
| Chip counts | 12 px `--v6-text-3` | 12.5 px `--v6-text-2`, tabular figures (on-chips keep #b9b2fa) |
| Empty hint | 12.5 px | 13 px |
| Contrast scan of every visible text node in the sheet | — | default state 50 nodes, 0 under 4.5:1; day-filter state 0 under 4.5:1 and none dimmed by opacity |

Scoped to `.v6-fbody`, so other sheets that reuse `.v6-gl` / `.v6-fhint` are unchanged.

![after](ux-changes/2026-12-21e/c24-after-sheet-text-13px.png)

### 5 · Keyword counts are in your current scope, with "Show all cities" when they're all elsewhere (UX-C-29)

| | Before | After |
|---|---|---|
| Sheet, City = Paris, "tapas" (10 matches, all in Spain) | "“Tapas” · 10 spots · saved"; footer "Show 0 spots" | "“Tapas” · 10 spots, none in Paris" + **Show all cities** → "“Tapas” · 10 spots · saved", city cleared |
| Sheet, partial ("museum") | "“Museum” · 91 spots · saved" | "“Museum” · 58 of 91 spots in Paris · saved" |
| Header, City = Paris, "paella" (2, both in Spain) | field cleared, no message, 0 paella pins | "“Paella” · 2 spots, none in Paris" + **Show all cities** (tested: city cleared, both paella spots visible) |
| Hidden only by Starred / done | — | same pattern with **Turn off Starred** / **Show done spots** |
| What is stored | all ids | unchanged (the saved search keeps every match); scope = city + Starred + done hidden, the same as the saved-search chip counts |

![before](ux-changes/2026-12-21e/c29-before-sheet-tapas-paris.png)
![after](ux-changes/2026-12-21e/c29-after-sheet-show-all-cities.png)
![after](ux-changes/2026-12-21e/c29-after-header-none-in-paris.png)

**Tests:** `node` syntax check on `ui_v6.js`, `filter_v6.js`. Harness at 390 × 780 (backend blocked for the AI tap): mode label and live-region text after each typed step; 0-result message online / `navigator.onLine = false`; Try AI search opens the AI panel; header and sheet scope messages and both "Show all cities" actions; paused chip attributes, tap with no state change + snack, Turn day off; computed sizes and a contrast scan of the sheet in default and day-filter states. No POSTs left the harness; localStorage restored (36 keys).

## 2026-12-21 · Batch 16: a calmer map under Reduce Motion, saved routes that say what and when, an honest offline map, one way to write distances, and a recenter that always lands somewhere

**Release:** service worker `save2go-v5-r55` → `save2go-v5-r56`. Files changed: `index.html`, `aap.js`, `map.js`, `ui_v6.js`, `spots_v6.js`, `itin_map_v6.js`, `itin_tab_v6.js`, `itinerary.js`, `style.css`, `sw.js`. Screenshots in `ux-changes/2026-12-21d/`.

**Why these five:** they are the Map tab's states that nobody designed: what moves when the phone asks for less motion, what an old route means a week later, what the map looks like without a connection, how a distance is written, and what the compass does when there is no position to go to. Each one left the user guessing.

### 1 · Motion in the map area follows Reduce Motion (UX-B-22)

| | Before | After (Reduce Motion on) |
|---|---|---|
| Looping animations on the map screen | compass explore border pulse 2.4 s, user-dot offline pulse 1.8 s, proximity ripple 10 s, GPS crosshair pulse 1.4 s, all infinite | all `animation: none` (computed `animationName: none`); "free" compass keeps a static pink ring; offline dot static at 60 % |
| Press feedback | recenter press bounce, lens zoom, pink glow | none (state change is the feedback) |
| + menu satellites | 0.42 s spring with overshoot from the + button | fade only, 0.15 s, no travel (computed `transform: translate(0,-75px)`, `transition: opacity 0.15s linear`) |
| Map card open/close | 0.28 s / 0.2 s slide | 0.01 ms, so `animationend` still fires: card hides and + returns (tested) |
| Camera moves (`flyTo`, `fitBounds`, `panTo`, `setView` in any file) | animated; only 3 call sites checked the setting | one Leaflet patch in `map.js` (`s2gReduceMotion()`, read live): every programmatic move jumps; `flyTo` → 1 move event, centre correct synchronously |
| Compass spin on every press | already removed in batch 8 | unchanged |

Not done: an in-app "Reduce motion" setting for phones where the OS setting is off (RUI-65); ticker marquees in the weather strip are outside the map area.

### 2 · A saved route names its ends and its age; old routes wait for you (UX-B-29)

| | Before | After |
|---|---|---|
| Stored with the route | start, end, mode, routes, savedAt | + `fromName`, `toName` ("My location", the saved spot's name, or the place names in a Google Maps link), + profile |
| Route HUD | "Walking · 2.1 km" / "about 28 min" | "My location → Time Out Market" / "Walking · 2.2 km" / "about 28 min · saved 3 days ago" (unknown end: "Dropped pin"; age shown after 1 h; screen-reader name includes both) |
| Route older than 24 h at launch | drawn across the city with no explanation | not drawn; chip "Saved route · 3 days ago / My location → Time Out Market · Walking" with **Show** (44 px) and × (44 px, clears with Undo; Undo brings the chip back) |
| Clear from the HUD × | "Route cleared · Undo", 6 s (batch 8) | 8 s; Undo redraws even an old route; still pending at 7 s (tested) |
| Route saved by another profile on this phone | drawn | left alone (not drawn, not deleted) |

![before](ux-changes/2026-12-21d/before-b29-restored-route-3-days.png)
![after](ux-changes/2026-12-21d/after-b29-saved-route-chip-3-days.png)
![after](ux-changes/2026-12-21d/after-b29-route-hud-names-age.png)

### 3 · The map says when it is offline or tiles are failing (UX-B-31)

| | Before | After |
|---|---|---|
| Tiles failing while "online" (captive or bad Wi-Fi) | no `tileerror` handler; grey map, nothing said | 6 failures in 5 s → strip "Map tiles aren’t loading. Your saved spots still work." (`role=status`), shown 112 ms after the burst in test; clears on the next load cycle with no errors; going online redraws failed tiles |
| Offline strip (batch 14) | "Offline. Showing the spots and trips saved on this phone." | + "Map tiles may be missing."; 44 px × hides it until the state changes (returns on the next failure after a recovery, tested) |
| Route HUD / saved-route chip under the strip | overlapped (both near 168 px) | moved below the strip (`--v6-offstrip-bottom`) |
| Weather pill offline | "Weather" or a last reading, no hint | no reading → "Offline"; a last reading keeps its number and its name ends "offline, last reading" |
| Show route offline | enabled; failed after the tap | disabled, with "Routes need a connection. Saved routes still show on the map." (`aria-describedby`); re-checked on `online`/`offline` and when the sheet opens |
| Route error offline | "You're offline. Routes need a connection." | "Can’t plan a route offline. Try again when you’re connected." |

Note: the harness `__block` only affects `fetch`; Leaflet tiles are `<img>`, so tile failure was simulated with an unreachable tile URL. Caching visited tiles in `sw.js` is not added (tile providers' terms).

![before](ux-changes/2026-12-21d/before-b31-offline-banner-no-tiles-word.png)
![after](ux-changes/2026-12-21d/after-b31-offline-strip-tiles-dismiss.png)
![after](ux-changes/2026-12-21d/after-b31-route-sheet-offline.png)

### 4 · One distance formatter (UX-B-37)

| Input | Before (varies by screen) | After (`s2gFmtDistance`, everywhere) |
|---|---|---|
| 4 m | "4m" / "0 m" | "0 m" |
| 950 m | "950m" / "950 m" | "950 m" |
| 995 m | "995m" / "1000 m" / "1.0 km" | "1.0 km" (never "1000 m") |
| 2,150 m | "2.1km" / "2.1 km" | "2.2 km" (locale rounding; "2,2 km" in de/fr) |
| 12,345 m | "12.3 km" (route) / "12 km" (sheet) | "12 km" |
| 1,240 km | "1240.0 km" (route) / "1,240 km" (day bar) | "1,240 km" |

Where: list badge (2 in `aap.js`), spot card, Spots sheet (`ui_v6.js`), Saved Spots + 2 group labels (`spots_v6.js`), itinerary legs and off-screen chips (`itin_map_v6.js`), day walk totals and nearby spots (4 in `itin_tab_v6.js`), `itinerary.js`, route HUD and route status (`_rteFormatDistance` now delegates). No-break space before the unit; Latin digits; device locale for decimals and grouping. Kilometres only: there is no units setting. **Decision for you:** miles for US/UK (and a Settings "Distance: Auto / Kilometres / Miles" row).

### 5 · Recenter always lands somewhere and says why (UX-B-38)

Already done before this batch (verified): batch 8 locks the camera so the first fix centres the map, shows the finding ring and speaks "Finding your location…" / "Centered on you"; batch 14 gave the blocked dialog numbered steps and Try again. Added here:

| | Before | After |
|---|---|---|
| No fix, press | spoken only ("Finding your location…"); map stays put indefinitely | on screen too, within 80 ms; no fix in 15 s (or a GPS timeout) → map moves to the trip city's median pin, "Can’t find you yet. Showing Paris." + Try again (one message, tested over 23 s); no city → "Showing your last view" |
| Fix arrives in time | "Centered on you" spoken | + "Centered on you" on screen, fallback cancelled |
| Location blocked, first press | dialog "Location is blocked" · Try again / Not now | same dialog; second button "Show Paris instead" (moves the map) when a city is chosen |
| Location blocked, later presses | the same dialog every time, map does not move | no dialog: map moves to the city, "Location is off. Showing Paris." + "How to turn it on" (re-opens the steps) |

![after](ux-changes/2026-12-21d/after-b38-finding-visible.png)
![after](ux-changes/2026-12-21d/after-b38-blocked-press-shows-city.png)

**Tests:** harness (390×780, POSTs intercepted, 0 sent). B-22: `matchMedia` reduce stubbed in the iframe and the reduce media rules copied into a plain sheet: computed styles above; `flyTo` Paris → centre 48.86, 2.35 synchronously, 1 move event; map card open → close hides it and returns the +. B-29: 3-day-old route in storage → chip, 0 layers; Show → 2 layers + HUD with names and age; × → 0 layers, storage cleared, snackbar still on at 7 s; Undo → redrawn. Picker route (My location → 59 Rivoli, walking, live FOSSGIS) saved `fromName`/`toName`/user; `_rteLinkNames` on an `/maps/dir/Eiffel+Tower,+Paris/48.86,2.33` link → "Eiffel Tower" / coordinates. B-31: unreachable tile URL → strip in 112 ms; × hides; real URL → cleared; failing again → back; `navigator.onLine` stubbed false → strip text, Show route disabled with note, pill name "…offline, last reading". B-37: values above from `s2gFmtDistance`; `_rteFormatDistance(3200)` = "3.2 km" = spot card badge. B-38: hanging GPS stub → "Finding your location…" at 80 ms, fallback at 15.0 s to 48.858, 2.337, no second message by 23 s; denied stub → dialog once with "Show Paris instead" → Paris; second press → no dialog, Paris, "How to turn it on" opens the steps; fix delivered after a press → centred, "Centered on you", timer cleared. `node` syntax check on every JS file touched. localStorage restored (36 keys, identical).

## 2026-12-21 · Batch 15: one word per map action, a day bar that leads with the walk, cluster taps that answer, and an empty map that says what to do

**Release:** service worker `save2go-v5-r54` → `save2go-v5-r55`. Files changed: `index.html`, `aap.js`, `map.js`, `ui_v6.js`, `itin_map_v6.js`, `itin_tab_v6.js`, `filter_v6.js`, `style.css`, `sw.js`. Screenshots in `ux-changes/2026-12-21c/`.

**Why these five:** they are the Map tab's first impressions and its most-used taps. Three controls said "Directions" with three different results, the day bar showed the walk time (the one value you act on) in the faintest style, a cluster tap zoomed to one member and never split spots at one address, and a new account saw a bare map with no words and no action.

### 1 · No two controls say "Directions" (UX-B-05)

| | Before | After |
|---|---|---|
| Map card primary (opens Google Maps) | "Directions" | "Open in Maps" + external-link glyph |
| Itinerary stop card quick action (opens Google Maps) | "Directions" | "Open in Maps" |
| + menu satellite and sheet title (draws a route in the app) | "Directions" (aria-label, title, sheet name) | "Route on map" |
| Tasks spot panel | "Directions" | "Show on map" (see change 3) |
| Card with no location | "No location" | "No map location saved", `aria-disabled="true"`, tap still explains in a bubble |
| Route from here to a saved spot | paste a Google Maps link or type two coordinate pairs | "From my location" (44 px; uses the current fix, asks for GPS only when tapped) + "To a saved spot…" list (655 spots with a map location, grouped by city, cities on screen first). 2 picks fill the Coordinates fields and enable "Show route" |
| GPS off or refused | n/a | "Location is off or not allowed. Type the start as coordinates, e.g. 48.8584, 2.2945." (error tone, status line) |
| Privacy screen | "Directions and map links send…" | "\"Open in Maps\" and map links send…" |

grep: 0 visible controls with the label "Directions" (was 5 elements). The legacy list template in `aap.js` was renamed too.

![after](ux-changes/2026-12-21c/b05-after-tray-open-in-maps.png)
![after](ux-changes/2026-12-21c/b05-after-route-sheet-pickers.png)

### 2 · Day bar: the walk time is the brightest part of the line (UX-B-19)

| | Before | After |
|---|---|---|
| Sub line | 12 px `#8c95a8` (5.67:1 since UX-0-01) "14:00–15:00 · ~52 min walk" | 13 px `#a3abbb` (7.39:1); walk first: walking icon + "~52 min walk" 13 px `#e6e9ef` weight 500 (14.0:1), then the time range |
| Where the walk starts | "~8 min walk" meant "from you" or "from the previous stop" | "from you" or "from stop 4" |
| At 390 px | the walk time was at the end of the line | the time range is what gets cut; the top line already says "in 21 min" |
| Side count | 11 px icon colour `#8c95a8`, count 12.5 px | 12 px / 13 px `#a3abbb` |
| Spoken label | "Up next · in 29 min. 5 · Eiffel Tower… . 14:00–15:00 · ~52 min walk. Open day plan" | "… ~52 min walk from stop 4, 14:00–15:00. 4 of 8 done. Open day plan" |
| Top line | 12 px `#b9b2fa` 8.78:1 / green 8.87:1 / amber 10.2:1, with words | unchanged (already colour plus word) |

![before](ux-changes/2026-12-21c/b19-before-daybar.png)
![after](ux-changes/2026-12-21c/b19-after-daybar.png)

### 3 · Tasks "Show on map" says what it does, and there is a way back (UX-B-26)

| | Before | After |
|---|---|---|
| Label | HTML "Directions"; JS later wrote "Show on map" with a generic map icon | "Show on map" with a pin icon from the start |
| Spot with no location | "No location", still tappable: jumped to the map with nothing to show | "No location saved", `disabled` |
| After the jump | Map tab + card; no way back to Tasks | snackbar "Showing on map · Back to tasks" for 8 s, placed under the header (top 104 px) so it doesn't cover the card; focus moves to the card title |
| "Back to tasks" | n/a | closes the card, reopens Tasks on the same tab (Saved / From trips) and filter, and reopens the spot's panel |
| Bug found | the panel's close animation listener could hide a reopened panel when it had been closed while hidden | the listener only hides the panel if it is still closed |

![after](ux-changes/2026-12-21c/b26-after-show-on-map-snackbar.png)

### 4 · Cluster tap fits its members, or lists them when they share one place (UX-B-27)

| | Before | After |
|---|---|---|
| Tap on a spread cluster | `setView(lead point, zoom + 2)`: centred on one member, others could be off screen | `fitBounds(all members)`, padding clear of header and bottom bar, max zoom 17. Cluster of 5 at z13 → z17, 0 cubes left, all pins separate; cluster of 21 → z15, all 37 nearby spots in view |
| Spots at one address (span < 15 m; 44 such groups in the test data) | repeated taps never split them into separate pins | one tap opens the spots sheet with only those members, titled "2 spots here"; a row opens the card (same `openSpotsSheet`, no second list) |
| Spoken label | none | "5 spots. Zooms in to show them" / "2 spots at the same place. Opens a list" |
| Feedback | none | 0.97 press scale within 100 ms; a second tap stops the first camera move; no animation with reduced motion |

![after](ux-changes/2026-12-21c/b27-after-cluster-of-5-fitted.png)
![after](ux-changes/2026-12-21c/b27-after-same-place-list.png)

### 5 · The empty map has a first-run card and a way back to your spots (UX-B-32)

| | Before | After |
|---|---|---|
| 0 saved spots, load finished | bare map, pill hidden, no text | card above the + button: "No saved spots yet" / "Add your first spot, or paste a Google Maps link." / one primary "Add a spot" (44 px) → opens Add a spot. Same words and action as the Saved Spots empty state |
| While loading | n/a | no card (never "No saved spots" while the load is running) |
| After the first spot | n/a | card hidden on the next render; it only returns if the library is emptied again |
| Spots saved, none in view | pill hidden | pill "0 spots here · Show all" → fits the map to every spot the filters show |
| Other tabs, day mode, sky mode, + menu open | n/a | card hidden |

![before](ux-changes/2026-12-21c/b32-before-empty-map.png)
![after](ux-changes/2026-12-21c/b32-after-first-run-card.png)
![after](ux-changes/2026-12-21c/b32-after-zero-in-view-pill.png)

**Tests:** harness (390×780, POSTs intercepted, 0 sent). B-05: grep of rendered controls for "Directions" → 0; tray label "Open in Maps" (173 px) and "No map location saved" (203 px, fits); route sheet: "From my location" filled 38.748675, -9.294102, saved spot filled 48.859400, 2.346100 and enabled Show route; refused GPS (stubbed) → error status. B-19: computed styles above on a Test_5 day dated today in memory only. B-26: no-location → disabled; jump → Map tab, card open, focus on title, snackbar 8 s at top; Back to tasks → drawer open on "From trips", panel reopened; close by X still works. B-27: 60 clusters at z13, labels as above, spread cluster fit, same-place cluster → 2-row list → card. B-32: `travelSpots = []` inside the iframe only: loading → no card, ok → card; Add a spot → Add a spot form; Saved Spots tab → hidden; one spot → hidden; Lisbon view → "0 spots here · Show all" → fit. `node` syntax check on every JS file touched. localStorage restored (36 keys, identical).

## 2026-12-21 · Batch 14: every sync says how it went, one dialog at a time, the real location state, waiting trip changes you can see, and a privacy screen

**Release:** service worker `save2go-v5-r53` → `save2go-v5-r54`. Files changed: `aap.js`, `ui_v6.js`, `map.js`, `itin_tab_v6.js`, `index.html`, `style.css`, `sw.js`. Screenshots in `ux-changes/2026-12-21b/`. No Apps Script change.

**Why these five:** they decide whether people can trust what the app says about their data: whether a refresh worked, whether a red button is readable and safe, whether location is blocked or just off, whether a trip edit made on a train has really left the phone, and what leaves the phone at all. Before this batch a pull-to-refresh showed nothing, an Apps Script error reply still said "Synced · 683 spots", the danger fill was 4.19:1, a second dialog silently cancelled the first, "blocked" and "off" read the same, queued trip changes were only visible on the trips list, and no screen said where data goes.

### 1 · Pull-to-refresh and boot sync give the same visible result as "Sync now" (UX-A-05)

| | Before | After |
|---|---|---|
| Entry points | only hub / Settings "Sync now" showed progress and a result | one `runSync({ source })` for Sync now, pull-to-refresh, boot and after adding a spot; `syncData()` now returns `{ ok, offline, error, count, prevCount }` |
| Pull-to-refresh | "Refresh..." strip, then nothing; threshold 40 px | avatar ring at once, result toast after a 600 ms minimum; threshold 64 px and only at scroll top; a second pull within 5 s is ignored |
| Boot / after add | silent, failures too | ring only on success; a warning toast with Retry if it failed |
| Non-list reply (`{"error":"Exceeded quota"}`, HTML) | "Synced · 683 spots" | "Couldn't load your spots from the server. Showing saved spots." + Retry (sticky) |
| Network failure | "Couldn't reach the server…" (batch 13) | same, now for pull and boot too |
| Offline pull | fetch, then nothing | instant "You're offline. Showing the spots saved on this phone." (no fetch) |
| Success copy | "Synced · 683 spots" | "Up to date · 683 spots" / "3 new spots · 686 in total" (+ "· 2 trip changes sent") |
| Partial | not possible to express | "Spots updated. Couldn't send 1 trip change. Try again." / "Spots updated. Trips couldn't sync. Try again." |
| Queued trip edits | a pull could run before they were sent | sent first (`v6FlushItinSync`), then spots are loaded |

![after](ux-changes/2026-12-21b/a05-after-pull-up-to-date.png)
![after](ux-changes/2026-12-21b/a05-after-pull-error-reply-retry.png)

### 2 · Danger button contrast and one dialog at a time (UX-A-08)

| | Before | After |
|---|---|---|
| Danger fill (white 15 px/500 label) | #dc4646, **4.19:1** | #dc2626 (`--v6-danger-fill`), **4.83:1**; pressed #b91c1c (6.47:1); in all 4 places (v6 dialog, settings confirm, purge, itinerary confirm) |
| Primary fill | #6d5ae6, 4.93:1 (already fixed by UX-0-02) | unchanged, verified |
| Second dialog while one is open | the open confirm resolved as Cancel (`false`) | queued: first stays "pending" until answered, then the second opens; the settings confirm and "Location is blocked" join the same queue (tested: confirm + alert + GPS blocked → shown one by one) |
| Layers | z 2000 / 2001 / 9999 / 99998 / 100000 | all 100000 (result 100001); only one visible thanks to the queue |
| Default focus, destructive | the red button | Cancel (v6 dialog and red settings confirms, e.g. "Remove anyway" → focus on "Keep data") |
| States | no pressed / disabled spec | press: scale 0.97 + darker fill (none with reduced motion); disabled 40 %; focus ring #7d869a |
| Long body on small screens | could push buttons off-screen | card `max-height: calc(100dvh - 48px)`, scrolls inside; labels wrap |
| Button order | stacked, action above Cancel | kept (the app's existing pattern), now documented in style.css |

![before](ux-changes/2026-12-21b/a08-before-danger-dialog.png)
![after](ux-changes/2026-12-21b/a08-a28-after-remove-data-dialog.png)

### 3 · The real location state in the hub and Settings, with steps when blocked (UX-A-27)

| | Before | After |
|---|---|---|
| Hub row text | HUD label + "· Tap to turn on" ("GPS off · Tap to turn on" for blocked, never asked and no signal alike); "—" when unknown | 8 distinct states from `s2gLocationState()`: "On · Show me on the map", "Searching…", "Blocked · Tap for steps", "Not turned on · Tap to allow", "No GPS signal · Tap to try again", "Can't get a position · Check location services are on", "Off · Tap to turn on", "Not available in this browser" |
| Settings | no location row | Map › Location row with the same words and action |
| Permission tracking | `monitorNativeGpsPermissions()` defined but never called | called at start and on every return to the foreground (feature-detected); fixing the permission in settings clears the block and starts location without a tap |
| Tap when blocked | "Turning on location…" toast, then the dialog | dialog straight away, no toast |
| Tap while a request runs | "Turning on location…" again | nothing, no toast (tested) |
| Blocked dialog | "Allow location for this site in your browser or phone settings, then try again." + OK | "Location is blocked", 3 numbered steps for the detected platform (iPhone home-screen app, Safari on iPhone, Android app, Chrome on Android, desktop), "Try again" re-checks without reload and says "Still blocked. Follow the steps above, then try again." if nothing changed, plus "Not now" |
| Dismissed prompt | treated as blocked | "Not turned on · Tap to allow" (permission still "prompt") |

![after](ux-changes/2026-12-21b/a27-after-hub-blocked.png)
![after](ux-changes/2026-12-21b/a27-a08-after-blocked-steps-queued.png)

### 4 · Queued trip changes are visible outside the Itinerary tab and say whose they are (UX-A-28)

| | Before | After |
|---|---|---|
| Where the count shows | only `#v6TripsSync` on the trips list | hub sync row, Settings sync row, avatar name, offline strip, switch-profile dialog, remove-data dialog |
| Hub row (offline, 2 mine + 1 Raj) | "Offline · last synced 13:06" | "Offline · 2 trip changes will sync when online · 1 waiting for Raj" (wraps, no ellipsis) |
| Hub row (online) | "Up to date · 13:15" | "Up to date · 13:15 · 2 trip changes waiting" → "Up to date · 13:15" after sending |
| Avatar name | "Account, Aryan. Offline. 83 open tasks." | "… 83 open tasks. 2 trip changes waiting to sync." |
| Offline strip | "Offline. Showing the spots and trips saved on this phone." | + "2 trip changes will sync when online." |
| Switch profile | "You'll see Raj's itineraries. Saved spots stay the same." | + "Aryan has 2 trip changes saved on this phone that will sync when online. They stay here and sync when you pick Aryan again." |
| Remove data | "(1 from another profile on this phone)" | "(2 yours, 1 from Raj)" |
| Sync now | spots only | sends the queue first; "· 2 trip changes sent", or "Couldn't send 1 trip change. Try again." with Retry |
| Reconnect | flush ran, nothing outside the trip list changed | count 2 → 0 in 0.25 s, hub "Up to date" |
| Storage full | queue write failed silently | "Couldn't save this change on the phone: storage is full. Stay online so it can sync." (error toast) |

![after](ux-changes/2026-12-21b/a28-after-hub-offline-waiting-changes.png)

### 5 · Settings › Privacy and data (UX-A-37)

| | Before | After |
|---|---|---|
| Disclosure | none ("privacy" not found in index.html / aap.js) | Settings › Data › "Privacy and data" opens a sheet (over Settings; Escape / Back / ✕ close only the sheet, focus returns to the row) |
| Content | — | 12 rows, each ≤ 18 words, checked against the code: spots/trips/profile name/phone type → Google Sheet; location → Open-Meteo, 7Timer, OpenStreetMap; AI text → Gemini via the Apps Script, AI search text → LanguageTool; keyword search and filters stay on the phone; map images → Stadia/CARTO/Esri/GitHub Pages; routes → OSRM/FOSSGIS; spot cities and typed places → OpenStreetMap/Open-Meteo; country + year → Nager.Date; currency code only → currency-api (Cloudflare, jsDelivr); links → Google Maps when tapped; app files → GitHub Pages, Tailwind, unpkg, cdnjs; what stays on the phone |
| Unfavourable facts | — | stated up front: every service sees your IP; "Profiles have no password. Anyone with the app link can pick your profile and open your trips." |
| Claims | — | no "stays on this device" claim where a request is made; coordinates are not described as approximate (Open-Meteo/7Timer get 4 decimals, Nominatim gets full precision) |
| Host list | `sw.js` NETWORK_ONLY_HOSTS missed FOSSGIS, Nager.Date, LanguageTool | added (behaviour unchanged: they already went to the network), with a note to keep the list and the sheet in step |
| Exit to removal | — | "Remove data from this phone…" at the bottom opens the existing confirm |

![after](ux-changes/2026-12-21b/a37-after-privacy-sheet.png)

**Tests:** harness (390×780, POSTs intercepted). A-05: manual sync "Syncing…" → "Up to date · 683 spots"; JSON error and HTML replies → failure toast with Retry (before: "Synced · 683 spots"); blocked GET → "Couldn't reach the server"; synthetic touch pull 50 px → nothing, 90 px → ring + result; second pull within 5 s ignored; offline pull instant warning, no ring; boot success → ring, no toast; flush POST rejected → partial toast; `get_itineraries` blocked → "Trips couldn't sync". A-08: contrast 4.83:1 / 4.93:1 computed from computed styles; confirm + alert + GPS blocked → shown in order, first not cancelled; focus on Cancel; z-indexes read back. A-27: geolocation and permissions stubbed per state; all 8 hub texts differ; blocked tap → dialog, no toast; second tap while searching → no toast; Try again while denied → "Still blocked…"; permission flipped to granted → "On". A-28: 2 offline edits + 1 for Raj → hub, avatar, strip, switch-profile and remove-data dialogs (opened and cancelled only); online → count 0 in 0.25 s; Sync now with 2 queued → "· 2 trip changes sent". A-37: 12 rows, longest 18 words, min font 14 px, Escape and ✕ keep Settings open, remove-data link opened and cancelled. No destructive dialog was confirmed. `node` syntax check on every JS file touched; no page errors; localStorage restored (36 keys).

---

## 2026-12-21 · Batch 13: a launch screen with a way out, an honest account menu, toasts you can read, a safer landing, and one place for errors

**Release:** service worker `save2go-v5-r52` → `save2go-v5-r53`. Files changed: `index.html`, `ui_v6.js`, `aap.js`, `map.js`, `style.css`, `sw.js`. Screenshots in `ux-changes/2026-12-21a/`.

**Why these five:** they are the app shell every session goes through: the launch screen, the account menu, the shared toast, the first-run landing, and what happens when code fails. Before this batch a missing Leaflet left an endless loader, the avatar menu claimed to be an ARIA menu it wasn't, a 55-character sync failure vanished in 2.4 s with colour as the only cue, a double tap on "Create profile" sent two registrations, and an uncaught error left no trace and no way to report it.

### 1 · The launch loader says what is happening and has a way out (UX-A-03)

| | Before | After |
|---|---|---|
| Status text | constant "Loading your map…" | 0–4 s "Loading your map…"; 4 s "Still loading. You can keep waiting."; offline at 0.6 s "You're offline. Showing saved spots." (polite, one announcement per change) |
| Way out | none (taps swallowed until a 3 s / 10 s timer) | "Continue anyway" (44 px) at 8 s, or immediately on any uncaught error during launch |
| Leaflet blocked | endless bar, still up at 12 s | error state at once: "Couldn't load the map. Check your connection and try again." + "Try again" / "Continue anyway"; the automatic 3 s / 10 s timers no longer hide it; start-up continues, so Saved Spots works after Continue (310 cards rendered) |
| Layout | — | action row reserves its 44 px (visibility, not display): no shift when the buttons appear |
| Measurement | none | last 10 launch times in `s2g_launch_log` (e.g. 0.9–1.1 s normal, "22.0s user" when continued), shown in Support info |

![before](ux-changes/2026-12-21a/a03-before-leaflet-blocked-12s.png)
![after](ux-changes/2026-12-21a/a03-after-leaflet-blocked-error-state.png)
![after](ux-changes/2026-12-21a/a03-after-slow-8s-continue.png)

### 2 · The avatar menu announces its state and count (UX-A-11)

| | Before | After |
|---|---|---|
| Role | `role="menu"` + 5 `menuitem` without arrow-key support | `role="dialog"` "Account" of plain buttons; avatar `aria-haspopup="dialog"`, `aria-controls`, `aria-expanded` false → true → false |
| Avatar name | "Account: Aryan. Online. 83 tasks. Sync, tasks and settings" | "Account, Aryan. Online. 83 open tasks." (+ collapsed/expanded); badge is `aria-hidden` |
| Badge | #c4406c, 11 px / 500 (4.89:1) | #b83b66, 12 px / 700 (5.45:1) |
| Count cap | avatar "9+", hub "99+" | "9+" in both; Tasks row reads "Tasks, 83 open tasks" |
| Focus | stayed on the avatar / hub container | first row (profile) on open; back to the avatar on Escape and backdrop tap |
| Hub sub-text | --v6-text-3 (3.85:1) | --v6-text-2 (7.39:1) |
| Rows | 57–60 px | 59–62 px (min 48), focus ring #7d869a; long names ellipsised; initials keep emoji whole |

![after](ux-changes/2026-12-21a/a11-after-hub-open-focus.png)

### 3 · Toasts have a tone icon, last long enough, and are announced (UX-A-15)

| | Before | After |
|---|---|---|
| Tone | 1 px border colour only | icon + colour: check (ok), triangle (warn), cross (error) |
| Duration | 2.4 s for everything | ok/info max(ms ?? 2.4 s, 60 ms × chars); warn max(6 s, 60 ms × chars) or sticky; error sticky unless ms given. 55-char warn: still up at 3.8 s, gone at 6.4 s |
| Sync failure | "Couldn't sync. You're offline, showing saved data." 2.6 s | "Couldn't reach the server. Showing saved spots." + Retry + ✕ (44 px each), stays until dismissed |
| Interaction | `pointer-events:none` | interactive when it has controls; timer pauses on hover/touch/focus |
| Announcements | region created lazily in the same task; repeats silent | `#v6ToastLive` (status) and `#v6ToastAlert` (alert) exist from boot; cleared then set 60 ms later: two identical toasts gave "", text, "", text |
| Position | fixed `top:116px` | 8 px under the header / chip row / offline strip (112 px on Map today) |
| Under a dialog | hidden (z 2000 < 100000) | warn/error at z 100001 |

![after](ux-changes/2026-12-21a/a15-after-sync-fail-toast-retry.png)

### 4 · The landing explains a profile and cannot double-submit (UX-A-21)

| | Before | After |
|---|---|---|
| Explanation | none | "Your name keeps your trips separate. No password needed." (linked with `aria-describedby`) |
| Double tap | 2 POSTs possible | tap, tap, Enter and a direct call while busy → 1 `register_new_user` (intercepted); button "Creating…" with spinner, `aria-busy`, button and field disabled; name kept if it throws |
| Loading profiles | nothing | 2 skeleton rows (`aria-busy`) only when nothing is cached |
| Load failed | bare create form | "Couldn't load existing profiles. Check your connection, or create a new one." + Try again (44 px) |
| Offline | silent local profile | note above the button: "You're offline. Your profile will be saved on this phone only."; if the POST fails: warn toast "Profile saved on this phone. Couldn't reach the server, so it isn't online yet." |
| Name length | unlimited | `maxlength="30"` |

![after](ux-changes/2026-12-21a/a21-after-load-failed-and-creating.png)

### 5 · One place catches unexpected errors, and Settings can copy support info (UX-A-35)

| | Before | After |
|---|---|---|
| Uncaught errors | no `error` / `unhandledrejection` listener | handler in `<head>` logs time, message, file:line (last 20, `s2g_error_log`); identical repeats within 60 s become one entry with ×N; logger never throws |
| Feedback | none | at most one toast a minute: "Something went wrong. Reload if the app stops responding." + Reload (error tone, alert); 10 identical errors → 1 entry (×10), 1 announcement; UI still usable |
| Network rejections | — | "Failed to fetch" rejections logged without a toast (the sync UI already reports them) |
| Report a problem | no row | Settings › Data › "Copy support info": version, build (from the SW cache name), device id tail, connection, last sync, spot count, unsynced trip changes, launch times, last errors; no spot names or coordinates; "Copied. Paste it into your message."; if the clipboard is blocked or hangs (1.5 s), the text opens in a dialog to copy by hand |
| Sending | — | nothing is sent from the app; a "Report a problem" destination is left for the owner to choose |

![after](ux-changes/2026-12-21a/a35-after-error-toast-reload.png)
![after](ux-changes/2026-12-21a/a35-after-support-info-fallback.png)

**Tests:** all five in the 390×780 harness. Loader: normal launch (hidden at ~1 s, logged), slow launch simulated by delaying `window.onload` 14 s (text at 4.8 s, Continue visible at 8.5 s), forced offline (offline text at 0.6 s), Leaflet URL broken (error state at 12 s, Continue → Saved Spots list). Hub: aria-expanded, role, focus on open, Escape and backdrop return focus, badge colour/size, "9+" in both, row heights. Toasts: 55-char warn timing, icon, ✕, pointer-events, position vs chip row, repeated message announcement, real sync with the Sheet blocked (Retry toast). Landing: shown in the iframe only; POSTs made to hang so no profile was created, 1 POST for 4 submits; profile list with fetch held (2 skeleton rows) then failed (message + Try again); `compass_user` unchanged. Errors: throws in a click handler (×10), a timer, a rejected promise, a "Failed to fetch" rejection; support info text checked. Fixed during testing: clipboard write never settled in the iframe (timeout + dialog fallback), dialog body lost line breaks (`pre-line`), busy button was grey (selector order), load message icon wrapped alone. Harness note: the iframe's stubbed `navigator.serviceWorker` makes the dev SW-cleanup script throw once; it is logged (not toasted) and does not happen in a real browser. `node` syntax check on `aap.js`, `ui_v6.js`, `map.js` and the three inline scripts; localStorage restored (36 keys, identical).

## 2026-12-18 · Batch 12: a trip form you can hear, honest sync words, and Tasks that say why

**Release:** service worker `save2go-v5-r51` → `save2go-v5-r52`. Files changed: `trip_form_v6.js`, `itin_tab_v6.js`, `itinerary.js`, `planner_v6.js`, `aap.js`, `index.html`, `style.css`, `sw.js`. Screenshots in `ux-changes/2026-12-18j/`.

**Why these five:** creating and changing a trip is the planner's main job, and Tasks is the only list the app writes for you. Before this batch a screen reader never heard which form step it was on or why Next did nothing, a no-cors POST whose result can't be read was shown as a green "Saved", four actions used "re-plan"-style verbs, a new user with no spots could open a form with an empty City list, and Tasks never said where a task came from while every empty case wore the same "done" check.

### 1 · Step progress and errors are announced in the trip form (UX-F-10)

| | Before | After |
|---|---|---|
| Step text | inside `aria-hidden="true"`: never read | only the bars are hidden; dialog name is "New trip, Step 1 of 3 · Where and when" (`aria-labelledby="v6TfTitle v6TfStepTxt"`) |
| Next / Back | focus stayed on the sheet | focus moves to the step label (`tabindex="-1"`), so "Step 2 of 3 · What to include" is read; tested on Next and Back |
| Errors | plain `<em>`, no role, field not linked | `role="alert"`, warning icon (not colour alone), field gets `aria-invalid="true"` + `aria-describedby="tfErr-title"`; Dates and Places groups linked the same way |
| Title check | only after Next | also on leaving the field ("ab" → "Use at least 3 characters"); updates only the message so focus isn't lost |
| Duplicate name | "You already have a trip with this name" (even for the placeholder you never typed) | typed: "… Add a month or a year."; blank: names the placeholder: "You already have a trip called “Test_1”. Type a different name, e.g. add a year." |
| 2+ errors | none | "2 things to fix below" line at the top of the step |

![before](ux-changes/2026-12-18j/f10-before-form-errors.png)
![after](ux-changes/2026-12-18j/f10-after-form-errors.png)

### 2 · An unconfirmed save is no longer called "Saved" (UX-F-15)

| | Before | After |
|---|---|---|
| While sending | "Saving…" | "Saved on this phone · syncing" |
| After the no-cors POST | green check "Saved" (`.is-ok`) | "Saved on this phone · sent 22:33", neutral colour and cloud icon, no green check (the reply can't be read, so nothing is claimed beyond "sent") |
| Offline | "Offline · will sync", often cut off by the ellipsis | "Will sync when online" (amber), screen readers also hear "saved on this phone"; failed fetch while online: "Will retry sync" |
| Layout | one 12 px line, scrollWidth 316 > 246 px: the state was truncated | the sync state has its own line under city · dates (246/246 px, nothing cut) |
| Announcements | none | polite live region `#v6TripSyncLive` reads each change |
| Toasts | "Saved" after a day note or stop field | "Saved on this phone" |

The hub's spot sync text ("Up to date · 14:32" from `s2g_last_sync_at`) is unchanged; trips now use the same honest tone. A real confirmation needs the backend to return readable JSON (backlog I-13).

![before](ux-changes/2026-12-18j/f15-before-saved.png)
![after](ux-changes/2026-12-18j/f15-after-offline.png)

### 3 · Each "re-do" action is named by what it changes (UX-F-16)

| | Before | After |
|---|---|---|
| Trip actions | "Recalculate" (sub "Re-plan the rest of today…"), "Undo recalculate", "Re-plan trip" | "Move unfinished stops" (sub "Fits what's left into today and later days · was Recalculate"), "Undo moved stops", "Change dates and places" (sub "Rebuilds the plan, keeps done, booked and noted stops") |
| Confirm | "Recalculate plan" / "Recalculate" | "Move unfinished stops?" / "Move stops" |
| Form titles | "Plan a trip", "Re-plan trip", "Plan again"; last button "Re-plan trip" | "New trip", "Change dates and places", "Copy to new dates"; last button "Apply changes" |
| First-run button | "New Itinerary" | "New trip" (matches the header) |
| Past trip card | "Plan again" | "Copy to new dates" |
| Other copy | "Undo recalculation", "before Recalculate", "Recalculate won't move it", "Recalculation undone…", "re-planned" toasts | "Undo moved stops", "before you moved unfinished stops", "It won't be moved to another day", "Moved stops are back where they were.", "“Trip” updated" |

"Plan this day again" (Day options) keeps its name. Not changed: `Save2Go_UI_Strings.xlsx` and the legacy result-bubble default title (never shown in V6).

![after](ux-changes/2026-12-18j/f16-after-trip-actions.png)

### 4 · No empty form for a new user; first-run card trimmed (UX-F-30)

| | Before | After |
|---|---|---|
| 0 saved spots | "New Itinerary" opened the form with an empty City select | card reads "Save a few places first / Trips are built from the places you save." with one button "Save your first spots" → Map tab, search field focused, hint "Search for a place, then save it to your spots" |
| Header or Tasks "New trip" with 0 spots | empty form | dialog "Save a few places first" with "Go to the map" / "Not now"; the form never opens (checked: `is-open` false) |
| Spots loading | n/a | the "no spots" card is shown only once the spot load has finished (`s2gSpotsSync.state === 'ok'`), so it never flashes |
| Spots, no trips | "New Itinerary" + 3 feature pills | "Plan your first trip / Turn your saved spots into a day-by-day plan." + "New trip"; pills removed (0, was 3) |
| City with < 3 spots | nothing | step 1 hint "Trips work best with at least 3 saved places in a city." |
| Card text | sync/retry line 11 px, icon 9 px | no text under 12 px; button 44 px, retry 44 px |

![before](ux-changes/2026-12-18j/f30-before-first-run.png)
![after](ux-changes/2026-12-18j/f30-after-no-spots.png)

### 5 · Tasks say where they come from; each empty state has its own message (UX-A-33)

| | Before | After |
|---|---|---|
| Row reason | "Booking required" | "Booking required · from booking info" / "· from your note" / "· from the spot details"; the label clamps, the source never does (5/5 rows checked) |
| Caption | none | first open only: "Suggested from your spots' notes and booking info. Tick when booked, or mark Not needed." (`s2g_tasks_caption_seen`) |
| No spots | check icon "No saved spots yet"; badge stayed at 83 | bookmark icon "Save a spot to get booking reminders" + "Save your first spots" button; badge hidden, summary 0/0 |
| No spots in this city | same | location icon "No open spots in this city" |
| No trips | check icon "No itineraries yet" | route icon "Plan a trip to see tasks by day" + "New trip" (closes Tasks, opens the Itinerary tab and the form) |
| Nothing to book | check icon "No action items found…" | clipboard icon "Nothing to book" |
| All done | "All booked. Nothing left to do." | green check "All caught up" (the only state that uses the check); badge hidden |
| Mute | "Muted" link, bell "Don't remind me" | "Not needed" link and aria-label "Not needed: Conciergerie"; empty view "Nothing marked Not needed" |
| Hub row | "Open tasks for your spots" | "83 to do", or "Booking reminders from your spots" at 0 |

The phrase matching is English only (noted in code).

![before](ux-changes/2026-12-18j/a33-before-tasks.png)
![after](ux-changes/2026-12-18j/a33-after-tasks-reasons.png)
![after](ux-changes/2026-12-18j/a33-after-no-trips.png)

**Tests:** all five in the 390×780 harness. Form: dialog name, step text after Next and Back, focus target, blur error with role/aria-invalid/describedby, blank-title duplicate naming the placeholder, 2-error summary, re-plan title. Sync: syncing → sent text and class (no `.is-ok`), offline label and live region, flush on reconnect (one intercepted `sync_itinerary` POST each time; nothing reached the Sheet), subline width 246/246. Labels: Trip actions, confirm (opened and cancelled), past card, form titles. First run: 0 spots card, guard dialog (cancelled), button → Map with search focused, spots-but-no-trips card, < 3 spots hint, font-size scan (0 elements under 12 px). Tasks: reasons on all 83 rows, caption once, five empty states with icons, badge and hub text at 0, "New trip" button route. Trips created or changed only in the iframe's memory. Fixed during testing: the longer sync text was cut off (moved to its own line, offline wording shortened); long booking labels hid the source (split into two spans). `node` syntax check on the five JS files touched; no new console errors; localStorage restored (36 keys, identical).

## 2026-12-18 · Batch 11: an Add a spot form that helps, and rows that keep their state

**Release:** service worker `save2go-v5-r50` → `save2go-v5-r51`. Files changed: `aap.js`, `ui_v6.js`, `spots_v6.js`, `index.html`, `style.css`, `sw.js`. Screenshots in `ux-changes/2026-12-18i/`.

**Why these five:** adding a spot is the app's core loop, and the Saved Spots list is where you check what you added. Before this batch a missing name or link stopped you with a dialog, a name of only spaces was saved, any text passed as a link, "paris" and "Paris" became two cities, the close × was a 28 px red button, 64 of 310 rows at 360 px lost "Book ahead", "No location" or the opening hours off the end of the line, and a new or AI-added spot was hidden among 300 rows with no way to sort by recency.

### 1 · Errors show next to the field, not in a dialog (UX-E-07)

| | Before | After |
|---|---|---|
| Empty name | blocking `v6Alert` "Add a name" | under Spot name: warning icon + "Add a name so you can find this spot", 1 px `--v6-bad` border, `aria-invalid`, `aria-describedby` → the message; no dialog (0 open in the test) |
| Name "   " | accepted: the harness caught a POST with `spot_name: "   "` | rejected with the same message; names are trimmed and inner spaces collapsed ("  Test   spot  " → "Test spot") |
| No link | blocking dialog "Add a link" | "Add a link or a Google Maps link" under Reference link; both link fields marked; typing in either clears it |
| Bad link | any text accepted | checked on leaving the field and on Save: "That doesn't look like a link. Check it and try again." for "not a link", `javascript:…`, `ftp:…`; "instagram.com/p/abc" gets `https://`; `igsh`, `utm_*`, `fbclid` removed |
| Long name | no limit | "Shorten the name to 100 characters or fewer (now 120)" |
| Focus | stayed on Save behind the dialog | first invalid field (top-down) gets focus and is scrolled into view; with 2+ errors a line above Save says "Fix the 2 fields marked above to save." (`role="status"`), updated as fields are fixed |
| Clearing | n/a | each error clears as soon as that field is edited; Save stays enabled |

Network errors still use the dialog from UX-E-04 (they are not field errors). A local counter `v6_addspot_fail` (sessionStorage) counts failed Saves for the Measure line.

### 2 · City and Category offer what you already use (UX-E-09)

| | Before | After |
|---|---|---|
| Fields | two half-width free-text inputs | full-width inputs, each with a row of up to 5 chips from your spots, most used first (City: Paris · Spain · France; Category: Nature · Landmark · Culture · Photo · Food) |
| Typing | nothing offered | chips filter as you type, accent- and case-insensitive ("ca" → Camping); once a value matches, the other values stay offered so switching is one tap |
| Chip size | n/a | 36 px chips in a 44 px row; tapping keeps focus (and the keyboard) in the field |
| Default | empty | when exactly one city filter is on, City is filled with it, with "Filled from your city filter. Clear" under it (Clear empties it in one tap) |
| Spelling | saved as typed: "paris" ≠ "Paris" | matched on leaving the field and again on Save: "  pARIS " → intercepted POST `city: "Paris"`; unknown values keep the typed spelling (trimmed) |
| First add | n/a | no spots → no chip row |

![after](ux-changes/2026-12-18i/e07-e09-e10-after-inline-errors-chips-close.png)
![before](ux-changes/2026-12-18i/e07-e10-before-name-dialog-red-close.png)

### 3 · A neutral, labelled close in both add sheets (UX-E-10)

| | Before | After |
|---|---|---|
| Add a spot × | 28×28 px, red fill `rgba(69,10,10,.4)`, red icon `#f87171` | `.v6-sheet-close`: 32×32 px circle, 44×44 px hit area (`::after` inset −6 px), `--v6-text-2` icon on `--v6-surface-solid` with a `--v6-line` border, `type="button"`, 2 px `#7d869a` focus ring |
| AI Assist × | same 28 px red, no `aria-label` | same neutral button, `aria-label="Close"` |

Both still close their sheet (checked); Back/Escape handling from `back_v6.js` is unchanged.

### 4 · Row sub-lines keep the states that matter (UX-E-32)

| | Before | After |
|---|---|---|
| Order | category · distance · Book ahead · opening · No location · Ticket · Visited | Visited · opening · Book ahead · No location · Ticket · category · distance |
| Overflow | one line, ellipsis: at 360 px 64 of 310 rows cut, all of them losing a state bit (11 at 390 px) | wraps between bits (each bit `nowrap`) up to 2 lines: 0 rows cut at 360 and 390 px; 73 rows use a second line at 360 px (11 at 390) |
| Example | "Food · Book ahead · 12:00–14:30, 18:…" | "12:00–14:30, 18:30–22:30 · Book ahead · Food"; a row with all three warnings: "09:30–23:45 · Book ahead · No location · Landmark" |
| "· 2 saves" | inside the ellipsis: cut on 14 of 53 folded rows at 360 px | never shrinks (name ellipsizes before it): 0 of 53 cut |

![before](ux-changes/2026-12-18i/e32-before-subline-truncated.png)
![after](ux-changes/2026-12-18i/e32-after-subline-wraps.png)

### 5 · "Newest first" sort and a "New" pill (UX-E-34)

| | Before | After |
|---|---|---|
| Sort options | Smart order, By area, Nearest, By category, A–Z | + **Newest first**: one flat group "Newest first", by the sheet's id column descending (the Apps Script gives each new row max id + 1, so id = add order); folded twins sort by their newest save |
| Persisted | n/a | yes, in `v6_spots_sort` (reload kept "new") |
| New marker | none | "New" pill (12 px, violet) on spots with an id above a baseline stored in `v6_spots_new_base`; the baseline moves up once it is 24 h old, so a spot added here, by AI or on another device stays "New" for 24–48 h; screen readers hear "…, new, …" in the row label |
| Test | n/a | 3 spots added in memory with ids 685–687: Newest first listed them 1–3, each with "New" |

![after](ux-changes/2026-12-18i/e34-after-newest-first-new-pill.png)

**Tests:** all five in the 390×780 harness (and the list again at 360 px). Add a spot: empty Save, spaces-only name, no link, "not a link", `javascript:`, 120-char name, error clearing on input, summary line count, focus target; chips on focus, filter, a real click on a chip (value set, focus kept), city default + Clear, blur matching "paris" → "Paris". One valid Save was sent only to the harness interceptor to check the payload (city "Paris", trimmed name, normalised link, nothing reached the Sheet). Close buttons measured and clicked in both sheets. List: truncation counts at 360/390 px before and after, "N saves" visibility, Newest first order, pill and aria-label, persistence after reload. Fixed during testing: the City chip row was empty when the default city already matched; the 2+ error summary kept the old count after a fix; chips are re-rendered after blur matching. `node` syntax check on `aap.js`, `ui_v6.js`, `spots_v6.js`; localStorage restored (36 keys, identical).

---

## 2026-12-18 · Batch 10: weather and currency sheets that explain themselves

**Release:** service worker `save2go-v5-r49` → `save2go-v5-r50`. Files changed: `aap.js`, `ui_v6.js`, `index.html`, `style.css`, `sw.js`. Screenshots in `ux-changes/2026-12-18h/` (after only: the batch was implemented before testing, so "before" is taken from the code and the code comments).

**Why these five:** the weather and currency sheets are opened on most trip days. VoiceOver heard neither sheet as a dialog nor which tab was on; the sky gauge had no text alternative and a 6 px label; the converter went blank with no reason (and kept another pair's rate under it), printed "1,500.00" yen and rejected "12,50"; and the holiday badge shook forever without saying which holiday it was. Testing also found that the holiday badge sat exactly under the + button, so nobody could see it.

### 1 · The sky gauge has one text alternative and no 6 px label (UX-D-06)

| | Before | After |
|---|---|---|
| Screen reader | unlabelled SVG; "47" and "SEEING" read as loose text | `role="img"`, "Tonight's sky score 47 of 100, fair" (adds "No dark hours tonight" when there are none); inner text `aria-hidden` |
| Sub-label | "SEEING", `font-size="7"` in a 120-unit viewBox = about 6.3 px, 65 % opacity | removed; the only SVG text left is the 26-unit score (23.5 px rendered) |
| Arc animation | 1.1 s `stroke-dashoffset`, no reduced-motion rule; endless glow at ≥ 80 | 400 ms ease-out; under reduced motion no transition and a static glow |
| Changed verdict | not announced | quality word becomes `aria-live="polite"` after the first render (checked: null on first render, "polite" on refresh) |
| Labels | "Very Poor" | "Very poor" (sentence case) |

![after](ux-changes/2026-12-18h/d06-d13-gauge-tonights-sky-tab-after.png)

### 2 · Weather and currency sheets are named dialogs; the tabs carry state (UX-D-13)

| | Before | After |
|---|---|---|
| Sheets | plain `div`s, readable by VoiceOver even while parked off-screen | `role="dialog"`, `aria-modal="true"`, named "Weather" / "Currency"; `inert` + `aria-hidden="true"` while closed |
| Tabs | `role="tab"` only, both in the Tab order | `aria-selected`, `aria-controls` → `role="tabpanel"` panels, roving `tabindex` (0 / −1); ArrowLeft/Right, Home/End select and keep focus on the tab; 2 px `#7d869a` focus ring |
| Esc / focus | (from back_v6.js since batch 1) | still works: focus moves into the sheet on open, Esc closes, focus returns to the opener (`v6InfoWeather` in the test); with the currency list open, Esc closes the list first |
| Converted amount | no announcement | separate `role="status"` region, `aria-atomic`, announces "€12.50 is about ¥2,158" 600 ms after typing stops (not every keystroke) |

### 3 · Currency: say why the result is blank, keep the stale rate (UX-D-16)

| | Before | After |
|---|---|---|
| Picking a currency | cleared the whole rate cache | cache kept (entries are per pair, 24 h fresh) |
| Offline after 24 h | no rate, though one was cached | last cached rate of any age is used: "¥17,262 JPY" with "Offline rate from 17 Dec" under the result and in the source line (amber dot) |
| No rate at all | "—", no message, the previous pair's rate line still shown; whole converter hidden on first load | rate line cleared; "Rate unavailable for EUR → KWD. Check your connection." with **Try again** (shows "Trying…"); typed amount kept; first-ever offline open says "Rates need a connection once." |
| Bad input | "—" or "0", silent | inline under the field after 300 ms, `aria-invalid`: "Enter an amount, like 12.50" / "Enter a positive amount" / "Amount is too large. Enter up to 1,000,000,000,000." |
| Swap with no rate | silent "—" | tries to fetch the rate |

![after](ux-changes/2026-12-18h/d16-d36-offline-rate-jpy-after.png)
![after](ux-changes/2026-12-18h/d16-d36-no-rate-invalid-amount-after.png)

### 4 · The holiday badge names the holiday and stops (UX-D-22)

| | Before | After |
|---|---|---|
| Motion | `holidayShakeAnim 2.8s infinite`, outside any media query | 3 cycles (8.4 s, measured: 1 animation at 0 s, 0 at 9 s), only under `prefers-reduced-motion: no-preference`; once per city per day (`s2g_holiday_seen`); stops when tapped |
| Colour | red (`bg-red-600`, the app's error hue) | amber `#fbbf24` with a dark icon |
| Name | "Public holiday reminder" | "Public holiday today in Paris: Bastille Day" (+ "and 1 more") |
| Bubble | "Public holiday reminder! Check the calendar of the selected city.", 2.6 s | "Today is Bastille Day in Paris." (+ "(and 1 more holiday)"), 6 s |
| Position (found in testing) | 48×48 at left 16 / bottom 96 px, exactly under the + button (z 452 over z 400): never visible | 12 px above the + button (top 576 vs 636 px); fades out while the + menu is open |

![after](ux-changes/2026-12-18h/d22-holiday-badge-bubble-after.png)
![found](ux-changes/2026-12-18h/d22-holiday-badge-hidden-under-fab-found.png)

### 5 · Money formatted per currency and locale; "12,50" accepted (UX-D-36)

| | Before | After |
|---|---|---|
| Format | decimals from the size of the number: "1,500.00" yen, KWD cut to 2 dp, no code | `Intl.NumberFormat` currency style: "¥3,452 JPY", "KWD 33.363" (3 dp), "$5.00"; ISO code in `--v6-text-2` (not repeated when Intl already shows it); unknown codes fall back to "5.00 ZZZ"; quick-amount chips use the same formatter |
| Tiny amounts | rounded to 0 | 3 significant digits ("¥0.069") |
| Input | `type=number min=0`, "12,50" browser-dependent | `type=text inputmode=decimal`; "12,50" → 12.5, "1.234,56" → 1,234.56, "1,234.50" → 1,234.5, "1.234.567,89", "€ 20", "0,0004" all parse; "12..5" and "1.23.4" are rejected as typos |
| Overflow | "0" | "Amount is too large…" (limit 1e12) |
| Figures | proportional | `tabular-nums` |

**Tests:** all five in the 390×780 harness (weather sheet open/close, arrows on the tabs, Esc and focus return, Tonight's sky render and refresh; currency sheet with `_populateCurrencyDrawerContent('JP','Tokyo')`, 9 typed values, KWD / INR / USD / unknown formats, picker Esc order, a 3-day-old cached rate with `__block=/currency-api|jsdelivr/`, an uncached pair offline, Try again offline then online; holiday simulated by stubbing `_fetchPublicHolidaysRich` for today in Paris). Fixed during testing: the parser accepted "12..5" as 125; the bubble read "Paris. (and 1 more)"; the badge was hidden under the + button; the amount error is now `aria-live`. `node` syntax check on `aap.js`; no POSTs; localStorage restored (36 keys, identical).

---

## 2026-12-18 · Batch 9: filter chips and search that say what they do

**Release:** service worker `save2go-v5-r48` → `save2go-v5-r49`. Files changed: `ui_v6.js`, `filter_v6.js`, `spots_v6.js`, `smart_search.js`, `index.html`, `style.css`, `sw.js`. Screenshots in `ux-changes/2026-12-18g/`.

**Why these five:** the chip row and the search field are used on almost every visit. Chips were hard to hit and read wrongly to VoiceOver, done spots disappeared without a word, the phone keyboard covered sheet results, and keyword search matched links ("www" found 680 of 683 spots).

### 1 · Chip names contain the visible label and match the role (UX-C-03)

| | Before | After |
|---|---|---|
| City chip | "Choose city, toggle button, on" (city name never read) | "City: Paris, button", `aria-haspopup="dialog"`, no pressed state; "City: all cities" when none |
| Filters chip | "All filters" (count not in the name) | "Filters, 2 active" (or "Filters"), `aria-haspopup="dialog"` |
| Removable chips (day, saved search) | "Remove Lanchatra filter, on" | "Lanchatra, remove filter" (no `aria-pressed`; "·" in day labels read as a comma) |
| Starred, categories | toggle with `aria-pressed` | unchanged (they are toggles) |
| Chip row | `role="toolbar"` without arrow-key support | `role="group"`, label "Filters" |

Test: read `aria-label` / `aria-pressed` / `aria-haspopup` of every chip on the Map and Itinerary tabs, with a city on, a saved search on and the badge at 1 and 2.

![after](ux-changes/2026-12-18g/after-all-done-empty-state-and-remove-chip.png)

### 2 · 44 px chip targets with no change in pill height (UX-C-04)

| | Before | After |
|---|---|---|
| Header chip target | 32 px tall, 6 px apart | 44 px tall (measured hit 58–102 px), pill still 32 px, 8 px apart (gaps hit the row, not a neighbour) |
| Filters chip (sticky) | 32 px | 44 px (hit 5 px above and below the pill lands on it) |
| Remove "×" | 10 px at 70 % opacity | 12 px, full opacity (whole chip still removes) |
| Pressed state | scale 0.97 | scale 0.97 plus a darker fill |
| Sheet chips | 34 px | 40 px hit (rows 6 px apart, so hit areas are flush, no overlap) |
| Sheet "Edit" / "Clear" links | ~20 px | 44 px tall, no overlap with the chips below (397–441 px, chips start at 441) |
| Header height | 108 px | 108 px (row clip box grows with negative margins) |

![before](ux-changes/2026-12-18g/before-chip-row.png)
![after](ux-changes/2026-12-18g/after-spots-list-done-hidden-line.png)

### 3 · Hidden done spots are counted on screen (UX-C-28)

| | Before | After |
|---|---|---|
| Spots list | Done spots vanished; nothing said so | "3 done spots hidden · Show" line at the top of the list (fades in 150 ms, not with reduced motion); none when 0, none in a day plan |
| Mark a spot done | Card slides out, list silent | Line goes 3 → 4; Undo brings it back to 3 |
| Sheet switch | "Hide done spots", on by default (double negative) | "Show done spots", off by default, sub-line "3 done spots hidden now" |
| Everything matching is done | "Nothing matches your filters or search · Clear filters" | "All your spots here are done · Done spots are hidden by default · Show done spots" |
| Counts | Show done on: "Clear all (2)" but badge 1 | Show done on: "Clear all (2)", badge "Filters, 2 active"; off again: both 1 |

![before](ux-changes/2026-12-18g/before-sheet-show-hide-done.png)
![after](ux-changes/2026-12-18g/after-sheet-show-done-switch.png)
![before](ux-changes/2026-12-18g/before-spots-list-top.png)

### 4 · Sheet search closes the keyboard and shows the result (UX-C-33)

| | Before | After |
|---|---|---|
| Keyword submit that finds spots | Field kept focus (keyboard stays up over the result) | Field blurs, "“Bakery” · 3 spots · saved" scrolled into view |
| Keyword with 0 results | Focus kept, text not selected | Focus kept, text kept and selected for retyping |
| AI submit | Focus kept during and after | Blurs at once; banner scrolled into view at start and when done; zero / error puts the words back, focused and selected |
| Sheet height | `90vh` | `90dvh` where supported (fits the visible area on iOS) |
| Rename in Saved searches | Could sit under the keyboard | Scrolled to the centre 300 ms after focus |

Test: `requestSubmit()` in keyword and AI mode (AI offline via `__block`, falls back to quick matches); checked `activeElement`, banner inside the sheet body box, selection range [0,5] on "zzqxv". Phone keyboard behaviour itself not verified on a device.

![after](ux-changes/2026-12-18g/after-sheet-ai-submit-banner-visible.png)

### 5 · Keyword search matches readable text only (UX-C-34)

| Query (683 spots) | Before | After |
|---|---|---|
| instagram | 680 | 11 (spots that mention it in text) |
| www / https | 680 / 680 | 0 / 0 |
| tickets | 8 | 2 |
| done | 199 (status + fuzzy "dine", "bone"…) | 5 (words in text; status no longer searched) |
| park / bar | 109 / 159 | 94 / 159 |
| bakery / "bakry" (typo) | 3 / – | 3 / 1 (fuzzy still works on names) |

Searched fields: names, city, categories, notes, descriptions, opening hours, search keywords. Removed: links, status, priority. Fuzzy (1 edit, 4+ letters) now only on names, city, categories and search keywords. Hint: "Exact words in names, notes and descriptions" → "Words in names, notes, descriptions, cities and categories. Works offline." Saved keyword searches re-run on load and may show smaller counts (this profile has none saved).

**Tests:** all five in the 390×780 harness (Map, Spots and Itinerary tabs, sheet open/closed, offline AI); `node` syntax check on every touched JS file; POSTs intercepted (2 captured from the mark-done / Undo test, none sent); localStorage restored (35 keys, identical).

---

## 2026-12-18 · Batch 8: map controls you can hit, read and hear

**Release:** service worker `save2go-v5-r47` → `save2go-v5-r48`. Files changed: `map.js`, `ui_v6.js`, `aap.js`, `back_v6.js`, `index.html`, `style.css`, `sw.js`. Screenshots in `ux-changes/2026-12-18f/` (one before shot for the style menu; the other before states are measured or described from the code).

**Why these five:** all on the Map tab, which every session opens: the controls people press most (recenter, layers, route ×, info pill) were too small, unnamed or silent, and the "Closed today" hint pointed at a button that does not exist.

### 1 · Secondary map controls get 44 px targets (UX-B-08)

| | Before | After |
|---|---|---|
| Route HUD × | 24×24, 10 px glyph, no name | 32 px visual, 44×44 hit area, "Clear route" |
| Clearing a route by mistake | Gone for good | "Route cleared" snackbar with **Undo** (6 s) restores route and HUD |
| Sky bar × | 26×26 | 32 px visual, 44×44 hit area |
| Stop ‹ › (day context) | 30×30, 6 px gap | Two touching 44×44 buttons, 32 px circle drawn inside (hit areas do not overlap) |
| Spot card tool row | 40 px high | 44 px, pressed scale 0.97 |
| Card / sheet close | 44 px hit already (UX-A-17) | unchanged |

Test: measured hit boxes 44×44 for each control; HUD shown, × → hidden and stored route removed → Undo → HUD and storage back.

![after](ux-changes/2026-12-18f/b08-b16-after-route-hud-info-pill.png)

### 2 · Compass button shows and says its state (UX-B-09)

| | Before | After |
|---|---|---|
| Following | Same look as GPS off | Filled violet arrow on a tinted button, `aria-pressed=true`, "Following your location" |
| Free (moved away) | Pink border pulse only | Outline arrow (plus the pulse, which stops with reduced motion) |
| Off / blocked | Same look as following | Slashed arrow, "Location is off" |
| Waiting for a fix | Icon spin only, map did not follow the first fix | Spinning ring (dashed and still with reduced motion), camera locked so the first fix centres the map |
| Spoken feedback | Only "already here" | Every press: "Centered on you" / "You're already at your location" / "Finding your location…" / "Location is off. Allow it in your browser settings." |
| 360° spin | Every press, even when nothing moved | Removed; the press scale and the state change are the feedback |

Test: drag → `free`, `aria-pressed=false`; press → `following`, "Centered on you"; press again → "You're already at your location"; denied → slashed, dialog + message; no cached fix → ring, camera locked, "Finding your location…". Not done: an "approximate" state for coarse Wi-Fi fixes.

![after](ux-changes/2026-12-18f/b09-after-compass-states.png)

### 3 · "Closed today" names the real button and stays on the card (UX-B-12)

| | Before | After |
|---|---|---|
| Bubble text | "Closed today — tap Extra Info for the full schedule." | "Closed today. See hours under Details." |
| Bubble lifetime | Until the next tap, even after the card closed | 4 s or any tap; cancelled if the card closes within 480 ms |
| Lasting signal | None | Amber "Closed today" chip next to weather and distance |
| Half-day closure ("9–12, closed 12–14") | Counted as closed today | Not counted; only "Monday: Closed" |
| Legacy "Extra Info" labels | 3 in code | 0 in UI copy (renamed "Details") |

Test: bubble visible at 0.6 s and 3.6 s, gone at 4.6 s, chip still shown; open → close within 200 ms → no bubble; normal spot → no chip, no bubble.

![after](ux-changes/2026-12-18f/b12-after-closed-today.png)

### 4 · Map style menu beside the Layers button (UX-B-15)

| | Before | After |
|---|---|---|
| Layout | 4 cards in a row, 53–55×73 px | 200 px menu, four 44 px rows, 8 px left of the Layers button, top-aligned |
| Labels | 11 px (8 px in markup), "Sat" | 14 px, "Satellite" |
| Selected | Pink/violet border only | Accent border + tint + check, `aria-pressed` |
| Layers button | No state | `aria-expanded`, focus moves into the menu and back |
| Closing | Outside tap | Outside tap, Escape / phone Back (added to `back_v6.js` layers), picking a style |

Test: open → `aria-expanded=true`, focus on "Dark"; Escape → closed, focus on Layers; pick Satellite → `aria-pressed` moves, menu closes. Not done: "Needs internet" on Terrain/Satellite when offline.

![before](ux-changes/2026-12-18f/b15-before-layers.png)
![after](ux-changes/2026-12-18f/b15-after-style-menu.png)

### 5 · Info pill reads the temperature and the rate (UX-B-16)

| | Before | After |
|---|---|---|
| Weather name | "Open weather" | "Weather, 11 degrees Celsius, cloudy. Opens forecast" ("minus 3" for −3°) |
| Currency name | "Open currency exchange" | "Currency, €1 is ₹99. Opens converter" |
| No reading | "—°" | "Weather", `aria-busy=true`, "Weather, no reading yet" |
| Source of the number | Regex on the hidden widget's text | `data-temp` / `data-desc` set from the weather data (regex only as fallback) |
| Hit area | 57×36 / 89×36 | 61×44 / 91×44 (visual stays 36 px), tabular numbers |

Test: fallback → "Weather" + busy; data −3 °C code 2 → "−3°", "minus 3 degrees Celsius, partly cloudy"; cached reading without code → description from the icon. Not done: data age in the pill.

**Tests:** harness (390×780 iframe, POSTs intercepted), `node` syntax check on every JS file touched, fresh boot with no new console errors (the only error is the harness's disabled service worker), localStorage restored (`[true, 35]`).

## 2026-12-18 · Batch 7: five more High items

**Release:** service worker `save2go-v5-r45` → `save2go-v5-r47` (r46 was an internal step). Files changed: `map.js`, `aap.js`, `filter_v6.js`, `ui_v6.js`, `index.html`, `style.css`, `sw.js`. Screenshots in `ux-changes/2026-12-18e/` (after only; the before states are described from the code).

**Why these five:** open High items with the widest reach and medium effort: every spot open (B-01), every filter change for keyboard and screen-reader users (C-10), every cold weather open on a bad connection (D-05), every trip abroad (D-15), every zero-result filter (C-20).

### 1 · Tapped pin stays visible above the card (UX-B-01)

| | Before | After |
|---|---|---|
| Pin in the lower part of the map | Hidden behind the ≈300 px card; 45 % scrim dimmed everything | Map pans (250 ms, in parallel with the card) so the pin sits mid-way in the strip above the card |
| Which pin is open | Nothing showed it | Selected pin drawn above the scrim at 1.25× with a violet ring |
| Close | View restored | Same; swapping cards no longer overwrites the saved view |

Test: pin at y≈600 → shown at 277–322 px, card top at 492 px; close → centre and zoom back to 48.8606, 2.3376 · z16.

![after](ux-changes/2026-12-18e/b01-after-selected-pin.png)

### 2 · Filter sheet keeps focus and speaks the count (UX-C-10)

| | Before | After |
|---|---|---|
| Toggle a chip/switch by keyboard or VoiceOver | `innerHTML` rebuild sent focus back to the page start | Focus returns to the same control (or nearest), scroll kept |
| Result count | Silent | Polite live region: "74 spots", "0 spots" |

Test: focus "Nature", press → focus still on "Nature" (`aria-pressed=true`); same for the Starred switch.

### 3 · Weather and sky: no more endless loading (UX-D-05)

| | Before | After |
|---|---|---|
| Cold open, fetch fails | "LOADING LIVE DATA..." forever (11 px caps) | Skeleton + "Loading weather…" → "Still loading…" at 3 s → at 8 s (or on failure) "Couldn't load weather. Check your connection and try again." + **Try again** |
| Tonight's sky fails | "DATA UNAVAILABLE" / "NETWORK ERROR" for good | "Couldn't load tonight's sky" + Try again, same component |
| Refresh fails with old data | Still said "Updated …" | "Couldn't refresh · updated just now" / "Offline · updated 3 h ago" (amber) |
| Header while failed | "Syncing…" | "No data yet" |

Tests: blocked host → error at once; hanging host → 1 s "Loading weather…", 3.5 s "Still loading…", 8.5 s error; Try again after unblocking → content shown; same for the sky tab.

![after](ux-changes/2026-12-18e/d05-after-weather-error.png)

### 4 · Currency header and converter agree (UX-D-15)

| | Before | After |
|---|---|---|
| In Japan with a saved EUR→INR pair | Header "Japan — Japanese Yen", converter EUR→INR, nothing to reconcile them | Chip "Convert to Japanese Yen (JPY)" (✕ keeps INR); tap → "To Japanese Yen (JPY)", 1 € = ¥173, 100 € = 17,283 |
| Unknown local currency | Silent | "We don't know the local currency here…" |
| Source line | Static "ECB · Updated daily" (wrong source, no date) | "Rate of 18 Dec · currency-api" from the API's own date |

Not done: a "Home currency" setting (register D-C8). The skill review advises shipping the chip first and measuring.

![after](ux-changes/2026-12-18e/d15-after-currency-chip.png)

### 5 · Empty states with a way out (UX-C-20)

| | Before | After |
|---|---|---|
| Map with 0 results | Empty map, no message | Amber pill "No spots match · Clear filters" (Undo snack), or "All matching spots are done · Show them" |
| Sheet hint | "Nothing matches all of these. Try turning one filter off." | "No spots match: Paris · Starred." + the one fix that works: "Turn off Starred (390)", "All cities (n)" or "Show done spots" |
| Saved searches, none | "No saved searches yet." | Adds what appears there and why |

| Sheet | Map |
|---|---|
| ![sheet](ux-changes/2026-12-18e/c20-after-sheet-empty-hint.png) | ![map](ux-changes/2026-12-18e/c20-after-map-empty-pill.png) |

**Tests:** `node` syntax checks; 390×780 harness with Sheet writes intercepted (none sent); localStorage restored byte-for-byte (35 keys).

**Harness note:** two earlier runs blanked the test frame when a sheet closed. This happened because the test frame (built with `document.write`) has no page history of its own, so the Back-button guard's `history.back()` unloaded it. The real app is not affected; later runs stub `history.back`.

## 2026-12-18 · Batch 6: real walking routes, and no more guessed pins

**Release:** service worker `save2go-v5-r44` → `save2go-v5-r45`. Files changed: `map.js`, `aap.js`, `index.html`, `style.css`, `sw.js`, `google_sheet_appscript.gs.txt`. Screenshots in `ux-changes/2026-12-18d/`.

**Why:** the two limits left by batch 5. Both showed something the app wasn't sure of as if it were exact (DET-38, DET-81, Nielsen H2, Jobs honesty test, MI-15).

### 1 · "On foot" really walks (UX-B-06 follow-up, register B-11)

| | Before | After |
|---|---|---|
| Server for "On foot" | `router.project-osrm.org` with profile `foot`, which only has a car graph | FOSSGIS walking server `routing.openstreetmap.de/routed-foot` |
| Eiffel Tower → Louvre | **4.3 km · 11 min** (≈24 km/h, a car route labelled walking) | **3.7 km · 50 min** (4.5 km/h) |
| Car | Demo server only | Demo server, FOSSGIS car server as backup |
| Speed check | none | A "walking" time faster than 7 km/h is re-estimated at 4.8 km/h and labelled "(estimate)"; also applied to walking routes saved before this change |
| Walking server down | — | "Walking route unavailable right now. Straight-line distance: 3.2 km. Try again in a minute." Never a car route |
| Route pill | "4.3 km" / "11 min" at 12 / 9 px, no mode | "Walking · 3.7 km" / "about 50 min" at 13 / 12 px, walking or car icon, spoken label |
| Status line | "Route shown (walking)" | "Walking · 3.7 km · about 50 min · 1 other route shown" |
| Credit | none | "Routes by OSRM and FOSSGIS · Map data © OpenStreetMap contributors · Fix the map" (FOSSGIS policy; requests throttled to ≤ 1/second) |

Lean UX check (pre-committed: every walking route 3–7 km/h): **10 of 10** city routes (Paris ×2, London, New York, Rome, Tokyo, Amsterdam, Barcelona, Delhi, Sydney) came back at 4.5 km/h, 1.2–4.4 km.

![after](ux-changes/2026-12-18d/walk-after-route-hud.png)

### 2 · Guessed pins replaced by one "no exact location" bubble (UX-B-11 follow-up, register B-9)

| | Before (batch 5) | After |
|---|---|---|
| Spots without coordinates | 22 dashed pins with "~" stacked on the centre of Paris, looking like a real cluster | Not drawn as pins. One dashed amber bubble per city: "**22** spots · no exact location" (above normal pins, role button, spoken label) |
| Fixing them | Edit the Sheet by hand | Tap the bubble → sheet "No exact location · Paris" lists them; each row has **Add location**: "Find in Google Maps" (search for name + city), paste the full link, live check (✓ Location found / ⚠ short link / ⚠ no position), **Save location** enabled only with valid coordinates |
| After saving | — | Pin appears at once (stored on this device), bubble drops to 21, "Location saved. … is now on the map." Sent to the Sheet as `update_location` |
| Spot card chip | "Approximate: city centre" | "No exact location · Add", which opens the same flow for that spot |

| Before | After | Add location |
|---|---|---|
| ![before](ux-changes/2026-12-18d/approx-before-stacked-pins.png) | ![after](ux-changes/2026-12-18d/approx-after-city-bubble.png) | ![sheet](ux-changes/2026-12-18d/approx-after-add-location-sheet.png) |

**Needs one step from you:** the Sheet only receives saved locations after the updated Apps Script (`google_sheet_appscript.gs.txt`, new `update_location` action) is pasted into the script editor and deployed as a new version. Until then locations stay on the device that added them.

Lean UX target: spots without a location drop from 22 to under 5 within 2 weeks.

**Tests:** `node` syntax checks; 390×780 harness with POSTs intercepted (one `update_location` captured, nothing written); real requests to both routing servers; walking-server failure simulated; Escape closes the new sheet; localStorage restored byte-for-byte (35 keys).

## 2026-12-18 · Batch 5: five more high-impact fixes

**Release:** service worker `save2go-v5-r43` → `save2go-v5-r44`. Files changed: `map.js`, `aap.js`, `ui_v6.js`, `index.html`, `style.css`, `sw.js`. Screenshots are in `ux-changes/2026-12-18c/`.

**Pending check before picking:** batches 1–4 have no part-done (◐) items left; old follow-ups are closed or tracked by their own backlog items. So these are new items: the remaining High items with the most reach (GPS, routes, map trust, daily itinerary taps, adding spots).

### 1 · GPS errors no longer block the map (UX-A-01)

| | Before | After |
|---|---|---|
| Weak signal / no fix | Full-screen dialog over whatever you were doing, every time; tracking stopped | No dialog. HUD says "Searching for GPS…"; quiet retry every 15 s, 3 per session |
| What you're told | Modal with Try again | One non-blocking snack per session: "Still no GPS. Try near a window or outdoors." + Try again; immediately if you tapped GPS yourself |
| Location blocked | Dialog (no role) | Still a dialog (you must act in settings), now `role="alertdialog"`, `aria-modal`, title + message linked |

| Before | After |
|---|---|
| ![before](ux-changes/2026-12-18c/a01-before-gps-modal.png) | ![after](ux-changes/2026-12-18c/a01-after-gps-snack.png) |

Test (geolocation stubbed): TIMEOUT → modal stays hidden, snack shown, retry count 1; second background failure → no second snack, retry count 2; PERMISSION_DENIED → "Location is blocked" dialog.

### 2 · Route errors readable and plain (UX-B-06)

| | Before | After |
|---|---|---|
| Status text | 9 px, not announced | 13 px, `role="status"` + `aria-live`, icon + word + colour per tone |
| Errors | Raw "OSRM error: …" / HTTP codes | "We couldn't plan that route. Check both places are on a road and try again." (offline variant) |
| Short link | "Please use the full Maps link" | "That's a short link. Open it in Google Maps, then copy the full address from the browser bar." |
| Labels | Title Case mix ("On Foot", "Show Route") | Sentence case: "Maps link", "On foot", "Show route", "Clear route" |

| Before | After |
|---|---|
| ![before](ux-changes/2026-12-18c/b06-before-route-sheet.png) | ![after](ux-changes/2026-12-18c/b06-after-route-status.png) |

### 3 · Approximate pins marked (UX-B-11)

Spots without their own coordinates were drawn at the city centre in the same style as exact pins. Now: dashed amber outline, "~" badge, tooltip "(approximate: Paris centre)", card chip "Approximate: city centre" / "No location". Test data: 22 approximate pins rendered, 22 badges.

![after](ux-changes/2026-12-18c/b11-after-approx-pins.png)

Follow-up: approximate pins in one city still stack on the same point.

### 4 · Itinerary targets 44 px (UX-F-04)

| Control | Before | After |
|---|---|---|
| Done check | 28×28 hit area, faint border | 28 px look, **44×44** hit area (`::after` −8 px), border #7d869a (4.67:1) |
| Drag grip | 32 px wide | **44 px** wide, same contrast |
| Agenda actions | 97×38 | height **44 px** |

Measured with computed styles in the harness.

### 5 · Maps link checked while adding a spot (UX-E-08)

| Link typed | Hint after |
|---|---|
| `google.com/maps/place/…/@48.85,2.29,17z` or `?q=48.85,2.29` | ✓ Location found. The spot will be placed on the map. (green) |
| `maps.app.goo.gl/…` | ⚠ Short links can't be placed on the map. Open it in Google Maps and copy the full link from the address bar. |
| Maps link without a position | ⚠ This link has no map position… (it contains @ and two numbers) |
| Other text | ⚠ This doesn't look like a Google Maps link. Without one, the spot only shows in the list. |

Uses the same two patterns as the Apps Script; hint is `aria-live`; placeholder now a full `google.com/maps/…` link. Before, nothing was said and the spot was saved with "No location".

![after](ux-changes/2026-12-18c/e08-after-short-link-warning.png)

**Tests:** `node` syntax check on `map.js`, `aap.js`, `ui_v6.js`, `sw.js`; all checks in the 390×780 harness with POSTs intercepted; localStorage restored byte-for-byte (35 keys).

## 2026-12-18 · Batch 4: five more high-impact fixes

**Release:** service worker `save2go-v5-r42` → `save2go-v5-r43`. Files changed: `aap.js`, `map.js`, `ui_v6.js`, `style.css`, `sw.js`. Screenshots are in `ux-changes/2026-12-18b/`; before screenshots were captured before any code change.

**Why these five:** the Critical item (UX-D-01, with UX-D-25 and UX-D-02 in the same template) plus the four remaining High items with the best reach for their effort.

### 1 · Stargazing planner readable (UX-D-01 Critical, UX-D-25, UX-D-02)

| | Before | After |
|---|---|---|
| Text under 12 px in results | **55 of 75** text nodes (6.5–11 px) | **0 of 72**; also 0 under 4.5:1 contrast |
| Day card | Date 8.5 px; quality word 7.5 px cut to "Very"; "72%" at 7 px; "92% conf" at 6.5 px slate-700; past cards 38% opacity | Date 12 px; score 24–28 px; full word "Fair" / "Very poor"; "Moon 72% lit"; "Low reliability" only when confidence < 60%; past cards labelled, dashed border; spoken label per card |
| Legend | "Moon % = illumination · Conf % = forecast confidence" at 7.5 px | Removed; each card says what it means |
| Sky darkness | "**Bortle undefined**" / "**Bundefined**" (code read `.class`, data has `.bortle`) | "City sky · Bortle 8 of 9"; saved places "City sky · 2h ago" |

| Before | After |
|---|---|
| ![before](ux-changes/2026-12-18b/d01-before-planner-cards.png) | ![after](ux-changes/2026-12-18b/d01-after-planner-cards.png) |

### 2 · Filters chip always reachable (UX-C-02)

| Before | After |
|---|---|
| Last chip in a scroller with a hidden scrollbar: at 390 px it sat at x = 414, **off screen**, with no hint the row scrolls | Docked to the right edge (`position: sticky`), at x 320–390 at every scroll position, with a fade over the chips passing under it |
| ![before](ux-changes/2026-12-18b/c02-before-filters-chip-offscreen.png) | ![after](ux-changes/2026-12-18b/c02-after-filters-chip-docked.png) |

### 3 · Sky overlay no longer blocks the map (UX-D-10, register B-2 / D-O1)

| Before | After |
|---|---|
| With score labels on (forced on each time), the full-map canvas switched to `pointer-events: auto`; a tap at the map centre landed on the canvas | The canvas is always `pointer-events: none`. Label taps are hit-tested from Leaflet's map click, so pan, pinch and marker taps reach the map. Tested: the centre no longer hits the canvas, and a simulated label tap still opens the spot detail. |

### 4 · Plain AI error messages (UX-E-04, register E-23)

| Server said | Before (shown to the user) | After |
|---|---|---|
| Quota / 429 | "Quota exceeded for gemini-2.0-flash. Try switching to gemini-1.5-flash in AI_ASSIST_CONFIG. Raw: {"code":429}" | "**The AI is busy.** Too many requests right now. Wait a minute and try again. Your text is saved." |
| Unreadable result | "Could not parse Gemini response: SyntaxError…" | "**The AI couldn't read that.** Try adding the place name and city, or paste a single link." |
| Anything else | "A server error occurred: …" | "**Something went wrong on our side.** Your text is saved. Try again in a moment." |
| Network | "No Response from Server" | "**Couldn't reach the server.** You might be offline…" |
| Save step | "Database Error: Failed to write to the sheet: …" | "**Couldn't save the spots.** … Nothing was added. Tap Retry to save the same result." |
| Add-spot form failure | Always "The connection timed out" | Offline: "You're offline…"; otherwise: "Couldn't reach the server. Your details are still in the form…" |

The raw text is logged to the console for debugging. Tested: no "gemini", "AI_ASSIST_CONFIG", "Raw:" or "SyntaxError" appeared in any of the messages.

| Before | After |
|---|---|
| ![before](ux-changes/2026-12-18b/e04-before-ai-error-dev-text.png) | ![after](ux-changes/2026-12-18b/e04-after-ai-error-plain.png) |

### 5 · Spots refresh when the app comes back (UX-A-26)

| Before | After |
|---|---|
| A resumed home-screen app never re-synced spots (measured: 0 syncs on `visibilitychange`); it could stay days behind the sheet | `refreshIfStale()` on resume and on network-back. It syncs quietly when the last sync is over 5 min old, at most once a minute, and flushes queued trip changes first. It waits while you type or add a spot, and stops after 3 failures until the next resume. Tested: fresh resume → 0 syncs; resume after 6 min → 1 sync, hub updated to the new time; repeat within 60 s → throttled. |

### Checks
- **Every row above**, run in the 390 px phone frame with real data.
- **Safety:** 0 JavaScript errors; 0 writes reached the backend; the browser's saved data was restored byte for byte afterwards; `node` syntax check passes on `aap.js`, `map.js` and `ui_v6.js`.
- **Not tested on a phone yet:** overlay gestures on a real touch screen, and the chip row in landscape.

---

## 2026-12-18 · Change 10: spoken spot rows (UX-E-14) and the move-guidance ✕ (register I-05)

**Release:** service worker `save2go-v5-r41` → `save2go-v5-r42`. Files changed: `spots_v6.js`, `itinerary.js`, `sw.js`. These were the two items left open after batch 3.

### UX-E-14 · Spot rows tell screen readers what they show

| | Before | After |
|---|---|---|
| Row label (VoiceOver / TalkBack) | Name only, e.g. "Saint-Eustache Church". The visible sub-line was never announced. | "Saint-Eustache Church, Landmark, open 10:00 to 18:00, not visited yet" |
| Visited row | "Galeries Lafayette Haussmann" | "Galeries Lafayette Haussmann, saved 2 times, Shopping, visited" |
| Other states | Not announced | "450 m away" (when shown), "book ahead", "no location on the map", "has a ticket", "starred"; in day mode "Stop 3, 10:30, …" |
| Header count (live region) | Rewritten on every render, so each star tap re-read "310 spots in Paris" | Only rewritten when the text changes; 0 mutations across two re-renders |

`spots_v6.js` builds the spoken label from the same data as the visible sub-line (`row()`), and the visible sub-line is unchanged. `paintHead()` only writes the count when it differs.

### Register I-05 · The move-guidance banner's ✕

**Before:** after a recalculation, an "Activities redistributed" banner showed an unlabelled red 28 px ✕. That ✕ tried to revert using `_recalcBaseSnapshot` only. While suggested days were pending, that snapshot is empty, so **nothing was restored but `_preRecalcSnapshot` was wiped**: stops stayed moved and no Undo was left anywhere. The text was 10 px uppercase slate.

**After:** it is the same V6 card as the suggested-days banner (batch 3).

| Control | Behaviour (tested) |
|---|---|
| **Hide** (44 px, `aria-label="Hide notice"`) | Dismisses the notice only. Days unchanged and undo snapshot kept, so the menu's Undo still works. |
| **See the moved stops on Day 2** | Unchanged jump to the day that received the stops |
| **Undo recalculation** | Confirm "Restore the plan from before?" (Restore / Keep changes), then restores from `_recalcBaseSnapshot` **or** `_preRecalcSnapshot` and clears all recalc state ("Plan restored"). Tested with suggested days pending: restored correctly. |
| No snapshot at all | The Undo button is not shown, so it never offers an undo it can't do |

![move-guidance](ux-changes/2026-12-18/i05-after-move-guidance-hide-undo.png)

**Checks:**
- Row labels checked on normal, visited and booking rows.
- Header count checked for live-region rewrites.
- Guidance banner: Hide, Undo with only `_preRecalcSnapshot`, and no-snapshot cases.
- Safety: 0 JavaScript errors; backend writes intercepted; the browser's saved data restored byte for byte afterwards; `node` syntax check passes.
- **Not tested on a phone yet:** a VoiceOver or TalkBack listen-through on a phone is still recommended.

---

## 2026-12-17 · Batch 3: the 7 part-done items finished, plus 5 more

**Release:** service worker `save2go-v5-r40` → `save2go-v5-r41`. Files changed: `style.css`, `index.html`, `aap.js`, `ui_v6.js`, `filter_v6.js`, `spots_v6.js`, `itinerary.js`, `itin_map_v6.js`, `back_v6.js`, `sw.js`. Screenshots are in `ux-changes/2026-12-17c/`.

**Why some items were "part done":** each of those 7 items had a shared core that an earlier batch fixed for every screen, plus extra scope specific to the item, which was left open.

| Item | Shared part done earlier | What was left |
|---|---|---|
| UX-A-17 | Phone Back closes sheets (batch 1) | Focus trap and return, Escape behaviour, `aria-modal`, 44 px close targets, close animation |
| UX-E-13 | Contrast token (batch 1) | Larger sub-line, "Visited" word and icon, section headers |
| UX-F-05 | Contrast token, opacity removed (batch 1) | Done-stop name colour; legs, tags and small times |
| UX-B-18 | Violet fill token (batch 1) | "Now" green pin (2.54:1), skipped pins, 44 px pin tap box |
| UX-E-06 | 16 px inputs on iOS (batch 2) | Form, labels tied to fields, keyboard hints, focus ring, field hints |
| UX-C-22 | 16 px inputs on iOS (batch 2) | Clear buttons, placeholder that names the scope |
| UX-D-17 | 16 px inputs on iOS (batch 2) | Picker title, suggested currencies, labelled 44 px close, row sizes |

Before screenshots were not captured for this batch. "Before" values come from the backlog evidence (code lines and measurements).

### The 7 finished items

| Item | Before | After (tested in the phone frame) |
|---|---|---|
| **UX-A-17** Modals | No `aria-modal`, focus move, trap or return on Profile, Settings, Tasks, GPS and confirm. Escape could close a dialog *and* the sheet under it. 32 px close targets. Sheets vanished on close. | `back_v6.js` manages focus for the top layer: role and `aria-modal`, focus moves in, Tab stays in (40 presses, 0 escapes), Escape closes exactly one layer (dialog first, then the sheet), and focus returns to the opener (Settings → Escape → avatar). Close buttons have a 44 px hit area (a point 4 px outside the 32 px circle still hits). Sheets slide out in 0.2 s. The avatar exposes `aria-expanded`. |
| **UX-E-13** Spot rows | Sub-line 12.5 px text-3; "Visited" only in dimmed text | Sub-line 13 px text-2; "✓ Visited" in green at full opacity; name line-through in text-2; headers 13 px text-2. Scan: 0 low-contrast nodes, with visited rows shown |
| **UX-F-05** Trip agenda | Done stop at 0.6 opacity; legs, tags and times 11–12 px text-3 | Done name in text-2 with line-through; legs, tags and times ≥ 12 px text-2. Trip-detail scan: 0 low-contrast nodes |
| **UX-B-18** Day pins | "Now" white on `#10b981` = 2.54:1; skipped `#8b93a7` = 4.22:1; tap box 28/34 px | "Now" `#047857` = 5.48:1; next and upcoming 4.93:1; skipped `#b4bccd` = 6.81:1; tap box 44×44 px |
| **UX-E-06** Add a spot | 12 px inputs, labels not tied to fields, no form, no hints, no focus style, "Add New Spot" | `<form>`, 6/6 labels with `for`, 16 px inputs, per-field keyboard hints, 2 px focus ring, hints under both links, `role=dialog`, "Add a spot", Escape closes |
| **UX-C-22** Search fields | No clear button; placeholder didn't name the scope | × clear button in both search fields (44 px hit area, shown only with text; it clears and refocuses); "Search in Paris or ask AI" / "Search all cities or ask AI" |
| **UX-D-17** Currency picker | "Select Target Currency" (Title Case), A–Z only, 14 px search, unlabelled 13 px close | "Convert to" / "You pay in"; a "Suggested" group (local, the two in use, recent) then "All currencies"; 16 px search, "Search currency or country…"; labelled 44 px close; 52–59 px rows; Escape closes the picker before its sheet; result is `aria-live` |

| Add a spot | Currency picker |
|---|---|
| ![add](ux-changes/2026-12-17c/e06-after-add-spot-form.png) | ![picker](ux-changes/2026-12-17c/d17-after-currency-picker.png) |

### The 5 new items

Chosen as the next High items with the most reach for their effort.

| Item | Before | After |
|---|---|---|
| **UX-D-03** Default location | With no GPS fix, the Lisbon fallback was labelled **"Near you"** in the weather and currency sheets | "**Default location**" plus a **Use my location** button that asks for permission in context; "Near you" only for a real fix |
| **UX-D-04** Failed air quality | Failed fetch → "—" with a green "**Good**"; missing temperature → "0°" | "— **Unavailable**" in grey; missing temperature → "—°"; a real 0 still reads "0 Good" (tested by blocking the air-quality request) |
| **UX-F-01** Suggested-days banner | Unlabelled red 28 px **✕** silently reverted the whole recalculation; 10 px slate text | V6 card: **Hide** (44 px, `aria-label`) only collapses it to "2 suggested days waiting · Show" (days unchanged); **Undo recalculation** is its own button behind "Restore the plan from before?" (Restore / Keep changes); 13 px text-2 |
| **UX-B-03** "+" button | Unnamed button, no state; invisible satellites still focusable | "Add a spot or get directions" / "Close add menu", `aria-expanded`, `aria-controls`; closed satellites `inert`; Escape closes the menu; focus returns to "+" |
| **UX-A-04** Offline state | A dot that stayed green offline (the listeners were never wired); static avatar label; "Synced Live Data" text | Offline: a strip "Offline. Showing the spots and trips saved on this phone.", a hollow amber dot (shape cue), avatar label "…Offline…", hub "Offline · last synced 23:19". Online: strip hides, "Back online · syncing", automatic sync, hub "Up to date · 23:21" |

| Default location | AQI unavailable | Suggested-days banner | Offline strip |
|---|---|---|---|
| ![d03](ux-changes/2026-12-17c/d03-after-default-location-use-my-location.png) | ![d04](ux-changes/2026-12-17c/d04-after-aqi-unavailable.png) | ![f01](ux-changes/2026-12-17c/f01-after-banner-hide-undo.png) | ![a04](ux-changes/2026-12-17c/a04-after-offline-strip.png) |

### Checks run
- **Every row above**, run in the 390 px phone frame:
  - Focus and Escape on Settings, the filter sheet with a dialog on top, the currency picker, the hub and the "+" menu.
  - Contrast scans on Saved Spots, including visited rows, and on trip detail.
  - Add-spot form attributes; both clear buttons; the picker order.
  - Default location; a blocked air-quality request.
  - Banner Hide, Show and Undo, with the Undo cancelled.
  - Offline and online events.
- **Safety:** 0 JavaScript errors; 0 writes reached the backend; the browser's saved data was restored byte for byte afterwards; `node` syntax check passes on every changed script.
- **Not tested on a phone yet:** VoiceOver and TalkBack announcements, and how the offline strip and pins look on a real screen.

**Still open (not in this batch):** the spot-row label still hides visited, distance and opening info (UX-E-14), and the move-guidance banner's ✕ (register I-05) is unchanged. *Closed 18 Dec 2026 in change 10.*

---

## 2026-12-17 · Change 9: Log out keeps your data; "Remove data from this phone" is separate (UX-A-06 follow-up)

**Release:** service worker `save2go-v5-r39` → `save2go-v5-r40`. Files changed: `aap.js`, `index.html`, `sw.js`.

**Why:** this was the decision left open in batch 2, and it follows the backlog's skill review:
- Remove the need for a warning instead of polishing the warning (SJ-11, DET-46).
- Logging out usually needs no scary confirm (IOS-39).
- Leaving should be as easy as joining, and should say what it deletes (UXH-81).

The app has no passwords. Trips, saved searches and the sync queue are already stored per profile, and spots are shared. So nothing needs deleting to "log out".

**Before (batch 2):**
- **Log out** wiped everything stored on the phone, for every profile: the spot cache, trips, saved searches, settings and unsynced trip changes.
- It warned first when unsynced changes existed.

![before](ux-changes/2026-12-17b/a06-after-logout-sync-first.png)

**What changed**
- **Log out** (Profile sheet) now only forgets which profile is signed in.
  - It removes `compass_user`, plus the map's trip-day filter, which points at that profile's trip. Then it reloads to the profile list.
  - Everything else stays: unsynced trip changes, cached spots, trips, saved searches, settings and the AI Assist draft.
  - Queued changes sync the next time that profile is picked (the existing boot-time flush).
  - The dialog is calm (violet, not red): "Log out of Aryan? … Nothing is deleted." The row subtitle now reads "Nothing is deleted. Pick your profile again to continue".
- **Remove data from this phone** (new row in Settings › Danger zone) is the old full wipe, honestly named.
  - It keeps batch 2's protection.
  - **No unsynced changes:** "Remove data from this phone? This signs you out and deletes everything Save2Go keeps on this phone: cached spots, trips, saved searches and settings, for every profile. Your spots and trips in the cloud are not affected." Buttons: **Remove data** / Cancel.
  - **Unsynced changes:** "Remove data with unsynced changes?" with the count. Buttons: **Sync, then remove** / **Remove anyway** / **Keep data**.
  - **Offline, or only another profile's changes:** **Remove anyway** / **Keep data**, with the reason.
- `aap.js`:
  - New `_s2gLogoutProfileOnly()` and `removeDataFromThisDevice()`.
  - `clearDeviceSessionAndLogout()` is now the calm log out.
  - The wipe itself (`_s2gLogoutNow`) is unchanged and only reachable from "Remove data".

| | Before | After |
|---|---|---|
| Log out with 1 unsynced change | "Log out with unsynced changes?"; red; could delete it | "Log out of Aryan? Your unsynced trip change stays on this phone and will sync when you pick Aryan again. Nothing is deleted." |
| What Log out deletes | Everything on the phone, every profile | Only the signed-in profile name (+ its map day filter). Tested: 36 → 35 keys; spot cache and pending queue kept; landing shown |
| Full wipe | Hidden behind "Log out" | Its own Danger zone row, "Remove data from this phone", with the unsynced-changes warning |

| Log out | Remove data from this phone | After Log out |
|---|---|---|
| ![logout](ux-changes/2026-12-17b/a06-v2-logout-keeps-data.png) | ![remove](ux-changes/2026-12-17b/a06-v2-remove-data-from-phone.png) | ![landing](ux-changes/2026-12-17b/a06-v2-after-logout-landing.png) |

**Checks:**
- Log out dialog copy, with and without unsynced changes.
- A real Log out: reloads to the profile list, the queue and caches survive, `compass_user` is removed.
- Both "Remove data" dialog variants. The actual wipe was not run.
- Safety: 0 writes reached the backend, and the browser's saved data was restored byte for byte afterwards.

**Note:** the profile list on the landing screen still shows every profile without a password (UX-A-07, still open). Logging out does not make a profile private from other people using the same phone.

---

## 2026-12-17 · Batch 2: next five high-impact fixes

**Release:** service worker `save2go-v5-r38` → `save2go-v5-r39`. Files changed: `index.html`, `style.css`, `ui_v6.js`, `filter_v6.js`, `smart_search.js`, `spots_v6.js`, `aap.js`, `sw.js`. Screenshots are in `ux-changes/2026-12-17b/`. Change numbers continue from batch 1.

### Why these five

They are the next items by the same rule as batch 1: reach × severity ÷ effort, with low regression risk. All five are High in the backlog.

| # | Change | Backlog items | Reach | Why now |
|---|---|---|---|---|
| 4 | Pinch-zoom allowed, 16 px inputs on iOS | UX-0-03 + UX-A-19 (part of UX-E-06, UX-C-22, UX-D-17) | Every person who needs larger text; every text field on iPhone | Accessibility floor: the viewport blocked zoom. The two have to ship together, or iOS zooms on every field focus. |
| 5 | Search keeps what you typed | UX-C-01 (register C-02, C-05) | Every header search with no result, a 1-letter query or a busy AI | Lost input is the most common search frustration. Smallest fix with the biggest daily payoff. |
| 6 | AI search: Cancel, timeout, offline | UX-C-30 | Every AI search on a slow or no connection | The same "stuck with no way out" class as batch 1's AI Assist fix, on the app's main search. |
| 7 | Honest empty Saved Spots | UX-E-17 (register E-4) | Every new user, and anyone whose first load fails | First run is the worst touchpoint (Jobs review). An endless spinner is a dead end. |
| 8 | Honest log out | UX-A-06 (register A-18) | Anyone logging out with unsynced trip edits | The only remaining silent **data-loss** path in the shell. |

Deferred again: UX-D-01 (large rebuild), UX-E-01 (needs backend responses; writes are `no-cors`), UX-E-28 (needs new backend actions).

---

### Change 4 · Pinch-zoom allowed, 16 px inputs on iOS (UX-0-03, UX-A-19)

| | Before | After |
|---|---|---|
| Viewport (`index.html:5`) | `width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no` | `width=device-width, initial-scale=1.0` |
| Page zoom | Blocked where the browser honours it (some Android browsers) | Allowed everywhere; the map keeps Leaflet's own pinch (`touch-action: none` on the map container) |
| Text fields on iPhone | 13–15 px, so iOS would zoom on focus once zoom was allowed | 16 px on iOS only (`@supports (-webkit-touch-callout: none)`); other platforms unchanged |
| Double tap on a button or chip | Could zoom the page once zoom was allowed | `touch-action: manipulation` on buttons, links, labels, selects and chips, so no double-tap zoom and no 300 ms delay |

**To check on a device:** on Android Chrome, pinch on Saved Spots or Itinerary zooms the page. On iPhone, tapping into the search field, the trip form or the currency amount does **not** zoom.

---

### Change 5 · Search keeps what you typed (UX-C-01)

**Before:** the header always cleared the field after Enter, whatever happened. Typing "zzzz" left an empty field and a 5-second snackbar, "No spots match “Zzzz”". A 1-letter query showed nothing at all (the message went to the closed filter sheet). A second Enter during an AI search cleared the field silently.

![before](ux-changes/2026-12-17b/c01-before-query-cleared.png)

**What changed**
- `filter_v6.js`: `v6FilterSearch` returns `{status: 'ok' | 'none' | 'short' | 'busy'}`.
- `ui_v6.js`:
  - `submitSearch` clears the field only on `ok`.
  - For any other status it keeps the text, selects it, outlines the field in amber, and shows an inline `role="status"` message under the search bar.
  - The message hides when you edit the text, switch tab, dismiss it or search again.
  - An Enter that confirms a Japanese or Chinese keyboard candidate (`isComposing`) no longer submits.
- `style.css`: the `.v6-search-msg` style.

| Case | Before | After |
|---|---|---|
| No match ("skyline tapas") | Field emptied; 5 s snackbar | Text kept and selected; "No spots match “skyline tapas”." with a **Try AI search** button |
| 1 letter ("a") | Field emptied; no feedback | Text kept; "Type at least 2 letters." |
| AI still busy | Field emptied silently | Text kept; "Still working on your last AI search. Try again in a moment." |
| Match ("louvre") | Field cleared, chip added | Unchanged |
| IME candidate Enter | Submitted half a query | Ignored until the composition ends |

![after](ux-changes/2026-12-17b/c01-after-query-kept-inline-message.png)

---

### Change 6 · AI search: Cancel, timeout, offline (UX-C-30)

**Before:** neither the spell check (LanguageTool) nor the AI call (Gemini via Apps Script) had a timeout or a way to stop. With a hung connection the sheet still said "Checking spelling and finding matches…" after 15 s, with a spinner on the disabled submit button and no Cancel.

![before](ux-changes/2026-12-17b/c30-before-ai-stuck-15s.png)

**What changed**
- `smart_search.js`:
  - The spell check has an `AbortController` and gives up quietly after **3 s**. The AI call stops after **12 s** and keeps the quick matches.
  - `window._ssCancelAI()` stops both calls.
  - Offline, no request is made.
  - `_ssP2Outcome` records why AI didn't refine: offline, cancelled, timeout or error.
- `filter_v6.js`:
  - The status line is now `role="status"` with an action button: **Cancel** while working, **Try AI again** after a cancel, timeout or error.
  - New honest states: "You're offline · showing quick matches from your saved spots", "Stopped · showing quick matches", "AI took too long · showing quick matches".
- `style.css`: the `.v6-fmsg-act` style.

| Scenario (tested) | Before | After |
|---|---|---|
| Hung connection | Stuck on "Checking spelling…" with no exit | Cancel from the first second. Quick matches after about 3 s. "AI took too long" plus **Try AI again** at about 15 s. |
| Tap Cancel while AI refines | Not possible | "Stopped · showing quick matches" within 0.6 s |
| Tap Cancel during the spell check | Not possible | Same result; the AI call never starts |
| Offline | Spinner, then "AI is unavailable" after the requests fail | Quick matches at once, plus "You're offline · showing quick matches from your saved spots"; no network request |
| Try AI again | — | Runs the same query again |
| AI answers normally | "AI refined · saved as …" | Unchanged |

| While AI refines | After a timeout |
|---|---|
| ![cancel](ux-changes/2026-12-17b/c30-after-cancel-while-refining.png) | ![timeout](ux-changes/2026-12-17b/c30-after-timeout-try-again.png) |

---

### Change 7 · Honest empty Saved Spots (UX-E-17)

**Before:** with no spots, the tab showed "Loading your spots…" with a spinner **forever**: for a new user, when the server returned an empty list, and when the load failed. The real empty message in the code could never appear.

![before](ux-changes/2026-12-17b/e17-before-endless-spinner.png)

**What changed**
- `aap.js` `syncData`: records `window.s2gSpotsSync` as `loading`, `ok` or `failed`, and redraws the list when a load ends with no spots.
- `spots_v6.js`: a new `emptyLibrary()` with three states:
  - **Loading:** 3 skeleton rows, `aria-busy`, at most 10 s. After that: "This is taking longer than usual" with Try again.
  - **First run:** "No saved spots yet", a one-line purpose, **Add a spot** (opens the add form) and **Paste a link or note** (opens AI Assist).
  - **Failed:** "Couldn't load your spots", the reason (offline or connection), and **Try again** (runs a real sync).
- `style.css`: skeleton and empty-state styles, with a reduced-motion rule.

| Case | Before | After |
|---|---|---|
| Server returns no spots | Endless spinner | First-run state with 2 actions, each 44 px tall |
| Load failed | Endless spinner | "Couldn't load your spots" + Try again; tested: Try again reloaded 683 spots |
| Load still running after 10 s | Endless spinner | "This is taking longer than usual" + Try again |

| First run | Failed |
|---|---|
| ![first run](ux-changes/2026-12-17b/e17-after-first-run-empty-state.png) | ![failed](ux-changes/2026-12-17b/e17-after-failed-try-again.png) |

---

### Change 8 · Honest log out (UX-A-06)

**Before:** everyone saw the same dialog, "Log out? Offline data on this device will be cleared. Your spots stay safe in the cloud.", even with 2 trip edits waiting to sync. Logging out ran `localStorage.clear()`, which deleted those edits, and every other profile's queue on the phone, without saying so.

![before](ux-changes/2026-12-17b/a06-before-logout-2-unsynced.png)

**What changed**
- `aap.js`:
  - `_s2gUnsyncedTripChanges()` counts queued trip changes for this profile and for others on the phone.
  - `clearDeviceSessionAndLogout()` picks the right dialog (table below).
  - It also warns when an unsent AI Assist note will be removed.
  - The logout itself is unchanged (`_s2gLogoutNow`).
- `index.html` / `aap.js`: the settings confirm dialog gained an optional second button (`#sConfirmAltBtn`) and a custom cancel label.

| Situation | Before | After |
|---|---|---|
| Nothing unsynced | "Offline data on this device will be cleared…" | "Log out? This clears your settings on this phone. Your spots and trips stay in the cloud." |
| 2 of your changes unsynced, online | Same generic dialog; edits lost | "Log out with unsynced changes? 2 trip changes haven't synced yet and will be lost if you log out now." Buttons: **Sync, then log out** · **Log out anyway** · **Stay signed in** |
| Sync, then log out | — | Sends the queue and logs out only when it is empty; otherwise you stay signed in and are told how many couldn't be sent |
| Offline | Same generic dialog | "…You're offline, so it can't sync now. Logging out deletes it." with **Log out anyway** / **Stay signed in** |
| Only another profile's changes | Wiped silently | Says they belong to another profile and can only sync from there |

![after](ux-changes/2026-12-17b/a06-after-logout-sync-first.png)

**Follow-up:** done in change 9. Log out now only forgets the profile, and the wipe is its own Settings row.

---

### Checks run for this batch
- **Every scenario in the tables above**, run in the 390 px phone frame:
  - Search: no match, 1 letter, match, IME.
  - AI search: hang, cancel in both phases, 12 s timeout, offline, retry, normal success.
  - Empty library: first-run, failed, slow and retry.
  - Log out: none, mine, offline, others, both buttons. Logout was stubbed so nothing was wiped.
- **Batch 1 regression check:** Back still closes the filter sheet, the tabs carry `aria-current`, and the Saved Spots and Itinerary lists render.
- **Safety:**
  - 0 JavaScript errors.
  - 0 writes reached the backend (POSTs were intercepted).
  - The browser's saved data was restored byte for byte afterwards.
  - `node` syntax check passes on all changed scripts.
- **Not tested on a phone yet:** iOS focus-zoom on inputs and Android pinch-zoom (change 4).

### How to undo this batch
- **Change 4:** restore the old viewport line, and delete the CSS blocks marked `UX-0-03`.
- **Change 5:** restore `submitSearch` in `ui_v6.js` and `v6FilterSearch` in `filter_v6.js`, and delete the `UX-C-01` CSS.
- **Change 6:** remove the `UX-C-30` blocks in `smart_search.js` and `filter_v6.js`, plus their CSS.
- **Change 7:** remove `emptyLibrary()` and the `s2gSpotsSync` lines.
- **Change 8:** point `clearDeviceSessionAndLogout()` back to the old single dialog.

Then bump the service worker version again.

---

## 2026-12-17 · Batch 1: the three highest-impact fixes

**Release:** service worker `save2go-v5-r37` → `save2go-v5-r38`. Files changed: `style.css`, `ui_v6.js`, `aap.js`, `index.html`, `sw.js`, plus the new `back_v6.js`.

### Why these three

I ranked the backlog by **reach** (how many people and screens it touches) × **severity** (after the skill review) ÷ **effort**, and preferred fixes with low regression risk.

| Rank | Change | Backlog items | Reach | Severity | Effort | Why it is in the top 3 |
|---|---|---|---|---|---|---|
| 1 | Readable text and tabs | UX-0-01, UX-0-02, UX-A-10 (plus parts of UX-E-13, UX-F-05, UX-B-18) | Every screen, every user, every session | High ×3 | S | The biggest measured failure in the app: grey meta text and white-on-violet failed contrast everywhere, and the inactive tab labels were 1.87:1. One token change fixes most of it. |
| 2 | AI Assist always has a way out | UX-E-02 | Every AI Assist use on a slow or failed network | **Critical** (the only Critical that is quick to fix) | M | A hung request locked the whole app with no exit until it was force-quit. Nielsen severity 4. |
| 3 | Phone Back closes the top layer | UX-F-33 (+ the Back part of UX-A-17) | Every sheet, dialog and trip on Android and in browser tabs | High | M | Back left the app from anywhere and lost the user's place. It touches every flow. |

Considered and deferred: UX-D-01 (Critical, but a large rebuild of the stargazing cards), UX-E-01 (honest write status, which needs backend changes because writes are `no-cors`), and UX-0-03 (zoom, which needs every input at 16 px first, or iOS will zoom on focus).

---

### Change 1 · Readable text and tabs (UX-0-01, UX-0-02, UX-A-10)

**Before**

| Measure (390 px phone frame, real data) | Before |
|---|---|
| Low-contrast text nodes, Saved Spots | **24** of 48 (row meta `#6f788b` at 12–12.5 px = 3.85–4.31:1) |
| Low-contrast text nodes, Itinerary list | **10** of 24 ("New trip" white on `#8b7cf6` = 3.33:1; past-trip meta 2.86:1 because of `opacity .78`) |
| Low-contrast text nodes, Map | **3** of 12 |
| Inactive tab labels | **1.87:1**: `text-slate-500` *and* Tailwind `opacity-50` (the v1 scan reported 3.87:1 because it missed the opacity) |
| Tab hit areas | Map **23×42 px**, Saved Spots 67×42, Itinerary 45×42 (content-sized buttons) |
| Selected tab exposed to screen readers | No (colour only) |
| Avatar badge "9+" | white on `#d4537e` = 3.93:1 |

| Map | Saved Spots | Itinerary |
|---|---|---|
| ![before map](ux-changes/2026-12-17/fix1-before-map.png) | ![before spots](ux-changes/2026-12-17/fix1-before-spots.png) | ![before itinerary](ux-changes/2026-12-17/fix1-before-itinerary.png) |

**What changed**

- `style.css` tokens (around line 1633):
  - `--v6-text-3` is now `#8c95a8` (was `#6f788b`).
  - New `--v6-accent-fill: #6d5ae6` and `--v6-accent-fill-press: #5b49d1`.
  - All 29 `background: var(--v6-accent)` fills now use `--v6-accent-fill`. `--v6-accent` stays for icons, rings and accent text, where it passes.
- `style.css`, legacy greys: `.text-slate-500, .text-slate-600, .text-slate-700` now render as `--v6-text-3` (end of file).
- `style.css`, dimming by opacity removed. Each row keeps a non-colour cue instead:
  - Past trips: `.v6-trip.is-past` was `.78`; the "Ended" pill and the section heading mark them.
  - Done stops: `.v6-stop.is-done` was `.6`; they keep the check and the line-through.
  - Visited spots: `.v6-sl-row.is-done` was `.55`; the name is now line-through in `--v6-text-2`.
  - Done tasks: `.v6-task-row.is-done` was `.5`; the name is now in `--v6-text-2`.
- `style.css`, bottom tabs:
  - Each tab is `flex: 1` and at least 49 px tall.
  - Inactive tabs use `--v6-text-3` at full opacity.
  - The active tab uses `#a89cf8`, weight 600 and a 3 px top bar, and gets a `:focus-visible` ring.
- `style.css`, avatar badge: now `#c4406c`.
- `ui_v6.js` `syncBodyTab()`: sets `aria-current="page"` on the selected tab.

**After**

| Measure | Before | After |
|---|---|---|
| Low-contrast text, Saved Spots | 24 | **0** |
| Low-contrast text, Itinerary list | 10 | **0** |
| Low-contrast text, Map | 3 | **0** |
| Low-contrast text, trip detail · currency · filter sheet · account menu | — | **0 · 0 · 0 · 0** |
| Weather sheet | — | 3 flagged, all the intentionally transparent "0 %" rain labels (`text-transparent`, see UX-D-28), so not visible text |
| Trip form calendar | — | 16 flagged, all *disabled* past days (`.v6-cal-d:disabled`), which WCAG 1.4.3 exempts |
| Inactive tab labels | 1.87:1 | **6.12:1** |
| Active tab label | 5.53:1 (colour only) | **7.69:1** + weight + top bar + `aria-current` |
| Tab hit areas | 23–67 × 42 px | **125 × 75 px** each |
| White on filled violet ("New trip", primary buttons, counts, day-pin labels) | 3.33:1 | **4.93:1** |
| Avatar badge | 3.93:1 | **4.89:1** |
| Row meta text (e.g. "Landmark · 10:00–18:00") | 3.85:1 | **5.67:1** on the surface, 5.89:1 on sheets |

| Map | Saved Spots | Itinerary |
|---|---|---|
| ![after map](ux-changes/2026-12-17/fix1-after-map.png) | ![after spots](ux-changes/2026-12-17/fix1-after-spots.png) | ![after itinerary](ux-changes/2026-12-17/fix1-after-itinerary.png) |

**Follow-ups left open** *(18 Dec 2026: both are tracked as backlog items — design tokens UX-0-13 and text scale UX-0-04 / UX-E-22; nothing here is half-done)*
- Chips still sit on `#283044`, where `#8c95a8` measures 4.37:1. Chip labels use `--v6-text-2` today, so they pass. Moving chips to surface 3 is in the "Design token proposal" section of the backlog.
- The legacy greys inside JavaScript inline styles (for example `color:#475569` in the AI Assist step labels) are not covered by the class override. They are covered later by UX-0-04 and UX-E-22.

---

### Change 2 · AI Assist always has a way out (UX-E-02)

**Before**
- During processing the × was hidden, a tap on the backdrop and Escape were ignored, and the request had **no timeout and no Cancel**.
- Measured: after 25 s on a hung request the panel showed 0 buttons, and backdrop tap + Escape left it open. The only way out was force-quitting the app.
- Copy: "Sending to AI..." with the sub-line "Gemini is analysing your travel data" in 11 px `slate-500`.

![before: no way out](ux-changes/2026-12-17/fix2-before-ai-progress-no-exit.png)

**What changed**
- `index.html`: a **Cancel** button (`#aiAssistCancelBtn`, 44 px tall) on the progress panel. The progress title is now `role="status"` with `aria-live="polite"`.
- `aap.js` (AI Assist section):
  - `_aiAssistArm()` gives each request an `AbortController` plus two timers. At **20 s** the sub-line changes to "Still working. This can take up to a minute." At **60 s** the request stops and the panel shows "This is taking too long", with Retry.
  - `_aiAssistCancel()` aborts the request, returns to the form with the text kept, and shows "Stopped. Your text is still here."
  - An offline check runs before sending: "You're offline. Your text is saved here; try again when you're connected."
  - Late responses from a cancelled request are ignored.
  - Cancel is hidden during the Step 3 save, because stopping a write halfway would leave its result unknown. The 60 s timeout is the way out there, and it says "It may still have been saved. Check Saved Spots before you try again, so it isn't added twice."
  - Copy: "Reading your text…" with "This usually takes a few seconds."
- `style.css`: the `.v6-ai-cancel` style. The sub-line is now 13 px in `--v6-text-2`.

**After**

| Scenario (tested in the phone frame) | Before | After |
|---|---|---|
| Hung request, first second | No controls | "Reading your text…" with Cancel visible within 0.8 s |
| Hung request at 20 s | Same, silent | "Still working. This can take up to a minute." |
| Tap Cancel | Not possible | Back to the form, text kept, "Stopped. Your text is still here." |
| Phone Back while processing | Left the app | Same as Cancel (via `back_v6.js`) |
| Hung request at 60 s | Stuck forever | Stops; "This is taking too long" with Retry and Close |
| Submit while offline | Spinner, then a network error | No request; inline "You're offline…" message |
| Normal success | "Spot added!" | Unchanged ("Spot added!"; Cancel hidden, × back) |

| Working, Cancel visible | At 20 s | After Cancel |
|---|---|---|
| ![after progress](ux-changes/2026-12-17/fix2-after-progress-with-cancel.png) | ![after 20 s](ux-changes/2026-12-17/fix2-after-20s-reassurance.png) | ![after cancel](ux-changes/2026-12-17/fix2-after-cancelled-text-kept.png) |

**Follow-ups left open:** a review step before AI results are saved (UX-E-03), and plain-language error copy for server errors (UX-E-04). *UX-E-04 closed in batch 4; UX-E-03 is a separate backlog item (needs backend work).*

---

### Change 3 · Phone Back closes the top layer (UX-F-33, the Back part of UX-A-17)

**Before**
- There was no `pushState` or `popstate` anywhere in the code, and opening a sheet did not add a history entry (measured: `history.length` stayed at 2 after opening the filter sheet).
- So Android Back, or the browser back button, **left Save2Go** from any sheet, dialog, open trip or tab.

**What changed:** a new file, `back_v6.js`, loaded last (`index.html`) and cached by the service worker (`sw.js`).
- While anything "back-able" is on screen, it keeps exactly one guard entry in history.
- Back closes, in order:
  1. The top-most open layer: dialogs, V6 sheets, legacy drawers and modals, the spot card, the account menu or the "+" menu, chosen by z-index. Each layer is closed through its own close function or button, so its own rules still apply (the trip form's unsaved-changes check, AI Assist Cancel).
  2. The open trip, back to the trips list.
  3. The Saved Spots or Itinerary tab, back to Map.
- With nothing open on Map, the guard is released and the next Back leaves the app.
- Layers closed with their own controls release the guard automatically.
- Blocking loaders consume Back and do nothing.
- iOS home-screen apps have no Back gesture, so nothing changes there.

**After (test log, phone frame, `history.back()`)**

| Start state | Back 1 | Back 2 | Back 3 | Back 4 |
|---|---|---|---|---|
| Filter sheet open | Sheet closes, app stays | — | — | — |
| Itinerary → trip → stop sheet → alert on top | Alert closes | Stop sheet closes | Trip closes (list) | Tab → Map, guard released |
| Weather sheet / currency sheet / account menu / "+" menu | Each closes; nothing else changes | — | — | — |
| Saved Spots tab | → Map | (next Back would leave the app) | — | — |
| New trip form | Form closes (via its own close) | — | — | — |
| AI Assist while processing | Cancel (text kept) | — | — | — |
| Weather sheet closed with its × | Guard released at once (no extra history entry left behind) | — | — | — |

---

### Checks run for this batch

- **Contrast and target scans** on Map, Saved Spots, Itinerary list, trip detail, Weather, Currency, the filter sheet, the trip form and the account menu (method below).
- **Interaction tests:**
  - AI Assist: hang, 20 s, Cancel, phone Back, 60 s timeout, offline and success.
  - Back: every layer in the table above, plus closing layers with their own controls.
- **Safety:**
  - No JavaScript errors during the test run.
  - Writes to the backend were blocked during tests: 0 attempted.
  - The browser's saved data was snapshotted before testing and restored afterwards, byte for byte.
  - `node` syntax check passes on `aap.js` and `back_v6.js`.
- **Not tested on a physical phone yet.** On an Android phone, check: Back from a sheet, from a trip, and from the Map with nothing open (that last one should leave). On an iPhone, check that the tab bar looks right with the home indicator.

### How to undo this batch
Revert the commit, or restore these specific lines:
- `--v6-text-3` back to `#6f788b`.
- Remove the `--v6-accent-fill` lines and rename the 29 fills back to `--v6-accent`.
- Delete the two new CSS blocks marked `UX-A-10` and `UX-0-01 (17 Dec 2026)`.
- Delete the `<script src="back_v6.js">` line and its `sw.js` entry.
- Remove the `UX-E-02` blocks in `aap.js` and `index.html`.

Then bump the service worker version again.

---

## Scan method (use the same one for every entry)

- **Setup:** serve the folder on localhost and render `index.html` in a 390×780 iframe. Intercept `POST` requests so nothing is written to the backend, and snapshot and restore the browser's saved data.
- **Contrast:**
  - For every visible, hit-testable text node, compute the WCAG contrast of its colour against the nearest opaque background.
  - Include the opacity of the element and its ancestors.
  - Text passes at **4.5:1**, or at **3:1** for text ≥ 24 px, or bold text ≥ 18.66 px.
- **Targets:** take each control's `getBoundingClientRect()`. The target is **44 px** (28 px is the absolute minimum).
- **Exemptions:** disabled controls and intentionally transparent text are excluded, and are listed in the entry.
- **Screenshots:** the phone frame, captured before and after in the same state.
