# Save2Go — User Flows & Behaviour Reference

_Single source of truth for every screen, control, user journey, state and known problem in the Save2Go PWA. Built 11 Dec 2026 from a full code audit of the project folder (cache version `save2go-v5-r37`)._

## How to read this document

- **What it is.** A code-verified description of how the app behaves today, plus every inconsistency, bug and gap found. Every non-trivial claim points to `file:line` in this folder so it can be re-checked after changes.
- **How it was built.** Six independent audits (one per area) read the code end to end, following the override chain (later `*_v6.js` files replace earlier functions). A review pass then merged them, removed contradictions, and re-checked every **High** issue directly in the code (marked _Reviewer cross-check_). Nothing in Parts A–F was taken from memory or assumed; items that need a real device or the live backend to confirm are marked **Unverified**.
- **Three kinds of content are kept apart:**
  - ✅ **Existing behaviour** — the flow, element and state descriptions in Parts A–F.
  - ⚠️ **Issues** — numbered (`A-01`, `B-3`, `C-04`, `D-W1`, `E-2`, `I-07` …) with severity and evidence; all collected in the Issue register (§3) and repeated in each Part.
  - 💡 **Suggestions** — at the end of each Part.
- **Severity.** **High** = data loss, user stuck, security risk, or wrong data shown as right. **Med** = wrong or misleading behaviour in a common flow. **Low** = polish, rare edge case, accessibility gap, maintainability.
- **Line numbers** refer to the files as of this audit; re-run a search for the function name if code has moved.
- **Related docs.** `BACKLOG.md` (agreed work and history). Where an issue here is already tracked there, the Part says so.

## Contents

1. [App overview](#1-app-overview) — screens, navigation, architecture, files
2. [Data, storage and external services](#2-data-storage-and-external-services)
3. [Issue register (all areas)](#3-issue-register-all-areas)
4. [Part A — App shell, account, settings, sync, GPS, notifications, feedback components](#part-a) — App shell, account, settings, sync, GPS, notifications, feedback components
5. [Part B — Map tab](#part-b) — Map tab: canvas, rail, pills, spot card, FAB & Directions, sky overlay, itinerary day on map
6. [Part C — Search & filters](#part-c) — Search & filters: header search, chips row, filter sheet, AI/keyword engine
7. [Part D — Weather, Tonight’s sky, stargazing planner, map sky overlay, currency, holidays](#part-d) — Weather, Tonight’s sky, stargazing planner, map sky overlay, currency, holidays
8. [Part E — Saved Spots tab, star/visited, Add spot manually, AI Assist](#part-e) — Saved Spots tab, star/visited, Add spot manually, AI Assist
9. [Part F — Itinerary](#part-f) — Itinerary: trips, trip detail, stops, planning, re-plan, share/export, sync, reminders
10. [Regression test checklist](#10-regression-test-checklist)
11. [Review log, coverage and limits](#11-review-log-coverage-and-limits)

---

## 1. App overview

### 1.1 What the app does
Save2Go keeps a personal library of travel spots (mostly saved from Instagram links) in a Google Sheet, shows them on a map and in a list, searches and filters them (keyword or AI), and turns them into day-by-day itineraries with opening hours, meals, travel times, weather and sunset. It also offers weather, a stargazing ("Tonight’s sky") score and location planner, a currency converter, public-holiday notices, directions, and sharing/export of trips. It is a single-page PWA (vanilla JS, Leaflet, Tailwind CDN) hosted on GitHub Pages at `https://raj-aryan-kashyap.github.io/Save2GO/`.

### 1.2 Screen and navigation map
```
Launch loader ─► Landing (choose / create profile) ─► App
App
├─ Header (all tabs except inside a trip): search bar · avatar ► Account hub
│     Account hub ► Profile sheet · Sync · Tasks sheet · Location · Settings sheet
│     Filter chips row ► Filter sheet (search, saved searches, city, show, categories, itinerary day)
├─ Tab: Map
│     Info pill ► Weather sheet (Today | Tonight’s sky ► Stargazing planner ► Date sheet) · Currency sheet
│     Right rail ► Layers/style · Fit to city · Compass/recenter ("You’re here" pulse)
│     Spots-in-view pill ► Spots sheet ► Spot card
│     Marker ► Spot card (front ⇄ Details) ► Directions · Link · Tickets · Star · Mark done · Add to trip
│     FAB + ► Directions sheet · Add spot manually · AI Assist
│     Sky overlay + legend bar · Holiday notifier
│     Itinerary day on: numbered pins · Day bar ► Day sheet ► Open in trip / Turn off day
├─ Tab: Saved Spots
│     Sort select · Quick chips · Grouped rows ► Spot card · Star · Day mode ► Show all spots
└─ Tab: Itinerary
      Trips list (Happening now · Upcoming · Past) ► New trip (3-step form) · Plan again · Star
      Trip (focus mode) ► Day strip (All days · Day n · + Day) ► Day view
           Day view ► Map · Route · Add stop · Day options · Stop ► Stop sheet
           Trip actions ► Add stop · Route · Share ► (text · link · PDF · calendar) · Calendar · Recalculate · Undo · Edit details · Re-plan · Duplicate · Delete
      Shared link #trip=… ► Read-only viewer ► Save a copy
```

### 1.3 Code architecture (why "which function runs" matters)
- Classic `<script>` files share globals. Load order (index.html): `aap.js` → `smart_search.js` → `map.js` → `itinerary.js` → `ui_v6.js` → `filter_v6.js` → `itin_map_v6.js` → `planner_v6.js` → `itin_tab_v6.js` → `spots_v6.js` → `trip_form_v6.js`.
- V6 files **replace or wrap** older functions by reassigning `window.<name>` on `DOMContentLoaded`; the **last** assignment wins. Old markup is often kept but hidden. Each Part lists the override chain for its area (see Part A intro, Part B intro, Part E §0, Part F intro).
- **Not loaded by `index.html`:** `notification.js` (client reminders — see A-01) and `ai_assist.js` (server-side Apps Script; AI Assist in the app runs from `aap.js`). Backend: `google_sheet_appscript.gs.txt`, `ai_assist_backend.gs` (repo copies; deployed versions not checked).

| File | Role |
|---|---|
| `index.html` | All markup (screens, sheets, dialogs), SW registration, script order |
| `aap.js` | Core: boot, profiles, sync, settings, tasks, filters state, weather, sky, planner (stargazing), currency, AI Assist, add spot, legacy list |
| `map.js` | Leaflet map, tiles, markers/clusters, spot card, GPS, recenter, route planner, sky overlay |
| `itinerary.js` | Legacy itinerary: storage, cloud load, banners, undo recalculate, star, legacy renderers (mostly overridden) |
| `smart_search.js` | AI / keyword search engine, saved searches (custom filters) |
| `ui_v6.js` | V6 header, avatar hub, chips row, info pill, spots pill/sheet, dialogs, toasts, sky bar, Directions sheet, spot card polish |
| `filter_v6.js` | V6 filter sheet, snackbar `v6Snack`, clear-all |
| `itin_map_v6.js` | Itinerary day on the map (pins, legs, day bar, day sheet, stop context) |
| `planner_v6.js` | Planner engine, recalculate, plan notes, day trips |
| `itin_tab_v6.js` | Itinerary tab UI, stops, sharing, export, sync queue |
| `spots_v6.js` | Saved Spots tab, undo wrapper for star/visited |
| `trip_form_v6.js` | 3-step trip form, re-plan with progress kept, edit details, duplicate, plan again, feedback override |
| `sw.js / manifest.json` | Offline cache (`CACHE_VERSION`), install identity (`id: "./"`) |
| `style.css` | All styles; V6 sections appended at the end |

## 2. Data, storage and external services

### 2.1 Where data lives
- **Spots:** Google Sheet via Apps Script (`API_URL`); local copy `compass_cache`. Writes (star, status, add) are `no-cors` POSTs — the app cannot see failures (see E-2).
- **Itineraries:** Apps Script `get_itineraries` / `sync_itinerary`; local per-user `compass_itins_<user>` (+ legacy `compass_saved_itineraries`); offline queue `v6_itin_pending_<user>`; newest `updatedAt` wins on load (Part F §9).
- **Saved searches:** `compass_custom_filters_<user>`, active one `compass_active_custom_filter_<user>`.

### 2.2 localStorage / sessionStorage keys (found in code)
| Key | Purpose |
|---|---|
| `compass_user` | current profile |
| `compass_registered_users` | profile list cache |
| `compass_device_id` | device id sent with writes |
| `compass_cache` | spots cache |
| `compass_active_cities` | city filter |
| `compass_active_filters` | category filter |
| `compass_starred_only` | spots: starred only |
| `compass_itin_starred_only` | trips: starred only |
| `compass_hide_completed` | hide done spots |
| `compass_itinerary_filter` | map itinerary-day filter {itineraryId, dayIndex} |
| `compass_itins_<user> / compass_saved_itineraries` | itineraries (per user / legacy) |
| `compass_itin_sync_<user>` | itinerary load state |
| `compass_itinerary_cache` | legacy D1–D3 deck (dead feature) |
| `v6_itin_pending_<user>` | offline itinerary sync queue |
| `v6_itin_skipped` | map stop skips (device only) |
| `v6_paused_categories` | categories paused while a day is on |
| `v6_search_mode` | AI | Keyword switch |
| `v6_spots_sort` | Saved Spots sort |
| `compass_custom_filters_<user> / compass_active_custom_filter_<user>` | saved searches |
| `compass_map_state_lat/lng/zoom` | last map view |
| `compass_map_style` | map style |
| `save2go_tile_provider` | Stadia | CARTO |
| `compass_user_live_lat/lng/ts` | last GPS fix |
| `compass_city_centers` | geocoded city centres |
| `save2go_rte_v1` | last route |
| `compass_show_weather_capsule / compass_show_currency_capsule` | info pill parts |
| `compass_home_currency, compass_cd_from/to/amount` | currency settings |
| `compass_fx_cache, compass_fx_cache_v2` | FX rate caches |
| `compass_wx_cache_v2, compass_wd_cache_v5` | weather caches |
| `compass_sg_planner_v1` | saved stargazing places |
| `save2go_tasks_done_v1, save2go_tasks_muted_v1` | Tasks sheet state |
| `ai_assist_notepad_draft` | AI Assist draft |
| `v6_plan_notes_open (sessionStorage)` | plan notes card open/closed |

Log out runs `localStorage.clear()` (aap.js:7693), wiping all of the above including unsynced itinerary edits — see A-18.

### 2.3 External services
| Service | Used for | Failure behaviour (see Parts) |
|---|---|---|
| Google Apps Script (Sheets) | spots, profiles, itineraries, AI | no-cors writes: silent; reads: retry / cached |
| Stadia Maps / CARTO | map tiles | blank tiles |
| Open-Meteo (forecast, air quality, geocoding) | weather, sky, sunset, planner search | spinners / "no forecast" (D) |
| 7Timer | astro seeing calibration | falls back to model |
| Nominatim (OSM) | reverse geocode, addresses, base location | city-centre fallback |
| OSRM demo server | Directions routes | error in sheet |
| LanguageTool | AI query spell-check | skipped |
| fawazahmed0 currency API (+jsDelivr) | FX rates | cached rate / error |
| Nager.Date | public holidays | treated as none |
| Falchi LP 2022 tiles (djlorenz.github.io) | light pollution | overlay missing |
| Google Maps (links) | directions, route, search | opens externally |

## 3. Issue register (all areas)

**221 issues:** 14 High · 74 Med · 133 Low. Sorted by severity, then area. Full wording, evidence and context are in each Part.

| ID | Area | Sev | Issue (summary) | Evidence |
|---|---|---|---|---|
| A-01 | Shell & account | High | `notification.js` is never loaded, so proximity, schedule and lateness notifications never run; no setting exposes them either. `ai_assist.js` is also not loaded (AI notepad logic lives in aap.js, so it may be dead duplicate code). — _Reviewer cross-check: confirmed `notification.js` has no `<script>` tag and `initNotifications()` is never called. `ai_assist.js` is a Google Apps Script **server** file (see Part E §0), so only its pre-cache entry in `sw.js` is wrong — not a missing client feature._ ✅ **Fixed 24 Dec 2026, batch 55** (UX-A-22): decided absent — still not loaded, removed from the SW precache, 0 permission prompts; Privacy and data says the app sends no notifications (calendar for reminders). | index.html:2197, 2830-2839 (no tag); notification.js:947 never called; sw.js:29-30 precache only |
| A-04 | Shell & account | High | GPS errors during a live session (watch TIMEOUT/UNAVAILABLE) open a blocking dialog over any task and **stop tracking**; also a 20 s hard timeout dialog on start. Known in BACKLOG §13. ✅ **Fixed 18 Dec 2026, batch 5** (UX-A-01): timeouts and no-fix errors no longer open a dialog; quiet retries + one snack (see `UX_CHANGELOG.md`). | map.js:747-761, 822-862, 863 |
| A-18 | Shell & account | High | Log out clears all localStorage, including unsynced itinerary edits, device id and all preferences, without checking the pending queue; confirm copy says only "offline data". — _Reviewer cross-check: `localStorage.clear()` confirmed at aap.js:7693._ ✅ **Fixed 17 Dec 2026, batch 2** (see `UX_CHANGELOG.md`). | aap.js:7680-7698; itin_tab_v6.js:110-121 |
| B-1 | Map | High | **Tasks "Directions" crashes the map card.** `tasksSpotPanelViewOnMap` passes a raw `travelSpots` row (no `distStr`) to `revealMapItemDetailTrayHUD`; `spotObj.distStr.includes(...)` throws. By then the FAB is hidden, the blur backdrop is shown and … — _Reviewer cross-check: confirmed `tasksSpotPanelViewOnMap` passes the raw row (aap.js:8982-8996) and `spotObj.distStr.includes` (map.js:1732) throws when `distStr` is missing._ ✅ **Fixed 21 Dec 2026, batch 15** (UX-B-26): the button is "Show on map" (disabled "No location saved" without a location), focus lands on the card title and "Back to tasks" reopens the same row. | `aap.js:8982-8996`, `aap.js:8699` (comment: rows never carry distStr), `map.js:1679-1702,1730-1732`, `index.html:1631` |
| B-2 | Map | High | **Sky overlay blocks pin taps.** With score labels on (default every activation) the full-map canvas switches to `pointer-events:auto` at z-index 450 inside the Leaflet container, above the map pane (markers). Taps that miss a label hitbox do nothing; markers … — _Same root cause as D-O1 (overlay canvas sets `pointer-events:auto` with labels on, map.js:3274-3279 — re-verified). Fix once._ ✅ **Fixed 18 Dec 2026, batch 4** (see `UX_CHANGELOG.md`). ✅ **Fixed 23 Dec 2026, batch 39** (UX-B-17): score labels ≥ 12 px with halo, hourly labels 12 px #a3abbb, numeric legend ends, keyboard "Best sky spots" list in the controls sheet. | `map.js:2436-2438,3274-3279`, `aap.js:9041-9047` |
| C-01 | Search & filters | High | Offline (or P2 failure) AI search whose Phase 1 finds no tags is saved and left **switched on with 0 matches**: map and list go empty while the status says "showing quick matches". Breaks the sheet's own rule "Searches with 0 results are never saved / … ✅ **Fixed 21 Dec 2026, batch 18** (UX-C-15): an AI search with 0 quick matches is no longer saved or left on once AI has finished or failed (offline too); the banner says nothing was saved and offers Keyword search. | filter_v6.js:18, 347-355 (`cs.phase !== 'p1'` skips the check), 686-687; smart_search.js:889-937 (saves + activates even with 0 tags), … |
| D-W1 | Weather · sky · currency | High | With GPS off and no stored fix, every "Near you" view (weather sheet, sky, overlay centre, currency) uses the hard-coded **Lisbon** default, labelled "Near you". The map pill instead shows the animated placeholder (it reads LS coords, not `userLat`), so pill … — _Reviewer cross-check: Lisbon fallback confirmed at aap.js:74-75._ ✅ **Fixed 17 Dec 2026, batch 3** (see `UX_CHANGELOG.md`). | aap.js:76-79, 139-161, 2757-2760; map.js:2259-2273 |
| D-O1 | Weather · sky · currency | High | With score labels on (forced on at each activation), the full-size canvas gets `pointer-events:auto`. It is a sibling of Leaflet's map pane, so drags/taps on the map likely hit the canvas, not the map (no panning, no marker taps). Clicks are only handled near … — _Same root cause as B-2 (map.js:3274-3279 re-verified). Fix once._ ✅ **Fixed 18 Dec 2026, batch 4** (see `UX_CHANGELOG.md`). | aap.js:9036-9047; map.js:2434-2440, 3274-3278 |
| D-C1 | Weather · sky · currency | High | **The location never updates the pair after the first open**: `_initCurrencyConverter` persists FROM/TO, and the saved TO always wins over the local currency. The header says "Japan — Japanese Yen" while converting EUR→INR. In GPS mode the first render with … ✅ **Fixed 18 Dec 2026, batch 7** (UX-D-15): "Convert to <local currency>" chip. ✅ **Fixed 24 Dec 2026, batch 54** (UX-D-15): a late place lookup can no longer rewrite the header ("France — Euro" over a JPY pair); render sequence number. | aap.js:5279-5282, 5743-5752, 5172-5181 |
| E-1 | Saved Spots · add · AI | High | **Manual add drops the Maps link.** Server writes it under key `maps_url`, but header keys are normalised by stripping `_` (`mapsurl`), so the value never lands in a column (`parsed_query` too). Coordinates are still extracted from long links. Verified in the … — _Reviewer cross-check: confirmed in the repo copy — row key `maps_url` (gs.txt:647) vs headers normalised by stripping `_` (gs.txt:844). Deployed script not checked._ | google_sheet_appscript.gs.txt:647, 651, 654-657, 844; compare AI path gs:780, 784 |
| E-2 | Saved Spots · add · AI | High | **Star / visited changes can be silently lost.** `no-cors` POST, empty `catch`, no offline queue, `compass_cache` not updated. Offline change → gone after reload; a failed server write → reverted by the next sync. The Undo snackbar implies success. ✅ **Fixed 21 Dec 2026, batch 21** (UX-E-31): one-tap Mark visited check on list rows, with Undo. ✅ **Fixed 23 Dec 2026, batch 33** (UX-E-01): star/visited writes queued with row state "Syncing / Will sync when online / Not saved" and Retry. ✅ **Fixed 23 Dec 2026, batch 34** (UX-E-01): failed changes also offer "Undo change" (back to the last confirmed value). | aap.js:599-604, 531, 56; sw.js:107-113; spots_v6.js:322-327 |
| E-3 | Saved Spots · add · AI | High | **AI Assist can trap the user.** No fetch timeout/AbortController; during Steps 1–3 the × is hidden and the backdrop is blocked, so a hung request (Apps Script can run up to minutes, flaky mobile network) leaves a full-screen modal with no exit except … ✅ **Fixed 17 Dec 2026** (see `UX_CHANGELOG.md`). | aap.js:885, 912-916, 961-965, 1025-1028 |
| I-01 | Itinerary | High | **XSS in the shared-trip viewer.** • The 📍 link uses unescaped `s[4]` / `s[5]` (lat/lon taken straight from the URL) inside `href="…query=${s[4]},${s[5]}"`. • A crafted `#trip=` link with `s[4] = '1" autofocus onfocus="…'` runs script with no click needed … — _Reviewer cross-check: confirmed `s[4]`/`s[5]` are interpolated unescaped at itin_tab_v6.js:1212._ | itin_tab_v6.js:1212 (other fields are escaped with `esc()`; these two are not). Decoding happens at itin_tab_v6.js:1145-1152 with no type … |
| I-02 | Itinerary | High | **Undo recalculate is never synced and does not bump `updatedAt`.** • The cloud keeps the recalculated plan. • On the next load, the cloud copy replaces local (`updatedAt` is equal, so local doesn't win). • Result: the undo silently reverts on reload or on … — _Reviewer cross-check: confirmed `undoRecalculate` only calls `_saveItineraries()` (itinerary.js:4073)._ ◐ **Part fixed 23 Dec 2026, batch 43** (UX-F-02): the new Undo (snackbar and day header) syncs; the older ⋯ › Undo recalculate path is unchanged. ✅ **Fixed 24 Dec 2026, batch 47** (UX-F-02): ⋯ › Undo moved stops now syncs (runs the snackbar Undo when it is newest, else restores and calls syncItineraryToCloud). | itinerary.js:4073 (only `_saveItineraries`); itin_tab_v6.js:135, 174-175 |
| A-02 | Shell & account | Med | SW update guard checks the *new* controller, so the first install (skipWaiting + clients.claim) also triggers `location.reload()` — the landing/boot runs twice and anything typed is lost. Code-verified, runtime Unverified. ✅ **Fixed 24 Dec 2026, batch 48** (UX-A-12): the page reloads only after a waiting update is accepted ("Update ready · Reload") or applied while hidden; the first install's controllerchange no longer reloads, and nothing reloads over a field being typed in. | index.html:42-47; sw.js:78, 97 |
| A-03 | Shell & account | Med | If Leaflet (CDN) fails, `L.map` throws inside `window.onload` before the 10 s loader safety net and before the landing/session code → the app can be stuck on "Loading your map…". ✅ **Fixed 21 Dec 2026, batch 13** (UX-A-03): a missing Leaflet shows "Couldn't load the map" with Try again / Continue anyway; map start is wrapped so the rest of start-up runs. | map.js:363; aap.js:7737, 7752, 7843 |
| A-05 | Shell & account | Med | Sync response that is JSON but not an array leaves "Checking cloud..." forever and the V6 toast still says "Synced · N spots"; invalid JSON while online is reported as "You're offline". ◐ **Part fixed 21 Dec 2026, batch 13** (UX-A-15): the sticky "Syncing…" toast is always replaced (try/catch) and a failure stays with Retry; the non-array JSON case is unchanged. ✅ **Fixed 21 Dec 2026, batch 14** (UX-A-05): `syncData` returns `{ok, offline, error, count}`; a non-list reply now shows "Couldn't load your spots from the server. Showing saved spots." with Retry, never "Synced". | aap.js:528-567; ui_v6.js:170-173 |
| A-06 | Shell & account | Med | `setupNetworkListeners()` is defined but never called → avatar/hub online state does not react to going offline/online. ✅ **Fixed 17 Dec 2026, batch 3** (see `UX_CHANGELOG.md`). | aap.js:6956-6959 (no callers) |
| A-08 | Shell & account | Med | Pull-to-refresh calls `syncData` directly: no V6 toast, no avatar ring, no result, no double-run guard; only available on Saved Spots. ✅ **Fixed 21 Dec 2026, batch 14** (UX-A-05): pull-to-refresh goes through `runSync({source:"pull"})`: avatar ring, result toast, 64 px threshold, second pull within 5 s ignored. | aap.js:301-303; ui_v6.js:159-176 |
| A-09 | Shell & account | Med | "Create profile" has no busy state or in-flight guard; double tap / Enter+tap registers twice and starts two sessions/syncs. ✅ **Fixed 21 Dec 2026, batch 13** (UX-A-21): one request at a time; "Creating…" with spinner, button and field disabled; 4 submits → 1 POST. | aap.js:359-418; index.html:1848-1852 |
| A-15 | Shell & account | Med | Switching profile keeps the previous user's smart-search filters/chips and the map itinerary-day filter until reload. ◐ **Part fixed 23 Dec 2026, batch 25** (UX-A-23): switching is one tap with an Undo snackbar and the open trip closes; previous-profile search chips/day filter are still kept (so Undo can restore them). ✅ **Fixed 23 Dec 2026, batch 34** (UX-A-23): each profile keeps its own filters (s2g_filters_<user>); switch loads them, Undo restores them. ✅ **Fixed 24 Dec 2026, batch 52** (UX-A-23): two-letter initials for profiles sharing a first letter, also in the switch snackbar. | aap.js:7492-7523; smart_search.js:425 |
| A-16 | Shell & account | Med | Rename: server errors swallowed (BACKLOG #3); backend renames only RegisteredUsers, not ItineraryVault → cloud trips orphaned; copy says "on every device". | aap.js:7602, 7609-7624; google_sheet_appscript.gs.txt:512-555 |
| A-17 | Shell & account | Med | Rename does not migrate `v6_itin_pending_<slug>` or smart-search per-user keys → queued edits and saved filters lost. ✅ **Fixed 24 Dec 2026, batch 55** (UX-A-30): rename now moves the trip queue and smart-search keys, needs a connection, checks the name, renames locally only after `{result:"success"}` and re-saves this phone's trips under the new name; server still doesn't move ItineraryVault rows (Apps Script change listed). | aap.js:7650-7663; itin_tab_v6.js:110; smart_search.js:392-400 |
| A-19 | Shell & account | Med | "Clear itinerary" is local only; next sync restores every cloud trip, yet the confirm/result say "deleted… can't be undone" / "wiped". ✅ **Fixed 23 Dec 2026, batch 24** (UX-A-13): row is "Remove trips from this phone"; confirm and result say trips come back next time you sync. | aap.js:7442-7468; itinerary.js:455-468 |
| A-20 | Shell & account | Med | "Delete online history" (backend copy) also deletes all registered profiles; UI does not say so and clients keep a stale cached list. Deployed script Unverified. ◐ **Part fixed 23 Dec 2026, batch 24** (UX-A-13): the purge row is hidden from normal users (1.5 s press on About or `?admin=1`); what the server deletes is unchanged. | google_sheet_appscript.gs.txt:463-485; aap.js:7386-7388 |
| A-30 | Shell & account | Med | Pinch-zoom disabled (`maximum-scale=1, user-scalable=no`). ✅ **Fixed 17 Dec 2026, batch 2** (see `UX_CHANGELOG.md`). | index.html:5 |
| A-41 | Shell & account | Med | Phone back button is not handled (no history entries for sheets) → back exits the app from any sheet/dialog (BACKLOG §13). ✅ **Fixed 17 Dec 2026** (see `UX_CHANGELOG.md`). | grep across all JS: no `pushState`/`popstate` (only `replaceState` for share links, itin_tab_v6.js:1236) |
| B-3 | Map | Med | **Recenter doesn't move the map when there is no cached fix.** If `cachedUserCoords` is null (first use, or after the stream failed), the press only starts GPS; the camera is not locked, and the success handler deliberately doesn't lock, so the first fix … ✅ **Fixed 18 Dec 2026, batch 8** (UX-B-09): with no cached fix the press now locks the camera, so the first fix centres the map; the button shows a "finding" ring and announces "Finding your location…", then "Centered on you". ✅ **Fixed 21 Dec 2026, batch 16** (UX-B-38): the press now says "Finding your location…" on screen at once; with no fix in 15 s (or a GPS timeout) the map moves to the trip city with "Can’t find you yet. Showing Paris." + Try again. ✅ **Fixed 24 Dec 2026, batch 53** (UX-B-09): a rough first fix is announced as approximate, with a dashed accuracy circle. | `map.js:1090-1102,1158-1162`, `792-795,816-818`, `756,831,842,853` |
| B-4 | Map | Med | **watchPosition `timeout:15000` + `maximumAge:0` can fire TIMEOUT on a still device**, which shows the "No GPS signal" dialog mid-task and stops the stream. Matches the open BACKLOG item "Location error dialog interrupts tasks". ◐ **Part fixed 21 Dec 2026, batch 16** (UX-B-38): a timeout after a compass press now moves the map to the trip city and offers Try again (the dialog was already replaced by a snackbar in batch 5); the 15 s / maximumAge:0 stream settings are unchanged. | `map.js:839-849,863`, `BACKLOG.md:125,137,167` |
| B-5 | Map | Med | **Unescaped sheet data in the card's `innerHTML`.** Category and city (badge), opening-hours tokens and `distStr` are injected as HTML. Data comes from the sheet / Add-spot form / AI Assist, so a value like `<img onerror=…>` would run. (`polishSpotCard` … | `map.js:1715-1719,1730,1860`, `ui_v6.js:635` |
| B-6 | Map | Med | **Stepping stops (‹ ›) then closing snaps back.** `stepStop` starts an animated `panTo`, then immediately re-opens the card, which re-snapshots the view while the pan is just starting; on close the map restores that (old) view, not the stop you ended on. ✅ **Fixed 23 Dec 2026, batch 26** (UX-B-25): one pan per ‹ › step (running move stopped); saved view restored once on close. | `itin_map_v6.js:430-438`, `map.js:1682-1686,1988-1995` |
| B-7 | Map | Med | **Two different "fit the day" rules.** The rail's Fit button in day mode uses classic logic (includes city-centre guesses, maxZoom 15, all stops → zooms out to the continent if one stop is abroad) while the automatic fit uses the V6 main-group rule (real … | `map.js:1210-1236` vs `itin_map_v6.js:313-324` |
| B-8 | Map | Med | **Fanned-out pins still overlap.** Fan-out uses fixed degree offsets (0.00018° lat / 0.00022° lon ≈ 4–5 px at zoom 15, ~10 px at 16) for 36 px pins, so pins in a fanned cluster can't be tapped individually until about zoom 18. ✅ **Part fixed 21 Dec 2026, batch 15** (UX-B-27): a cluster tap now fits all members (max zoom 17) or lists spots at one place; the fan-out spacing itself is unchanged (UX-B-10). ✅ **Fixed 23 Dec 2026, batch 27** (UX-B-10): fan-out in screen pixels, 5 coincident pins ≥ 44 px apart; 44 px pin hit boxes. ✅ **Fixed 24 Dec 2026, batch 53** (UX-B-10): keyboard focus returns to the same pin after a pan; spots pill stays with the sky overlay. | `map.js:1548-1553` |
| B-9 | Map | Med | **City-centre fallback pins look exact.** Spots without coordinates are drawn at the city centre with the same pin style (they pile into one cluster at the centre), while the day view intentionally refuses this guess. ✅ **Fixed 18 Dec 2026, batch 5** (UX-B-11): approximate pins are dashed amber with a "~" badge (see `UX_CHANGELOG.md`). Batch 6: guessed pins replaced by one bubble per city that opens "Add location". | `map.js:177-192,1663-1666`, `itin_map_v6.js:91`, `BACKLOG.md:26` |
| B-10 | Map | Med | **Sky overlay re-downloads everything on every pan/zoom.** 800 ms after any move it aborts and refetches 13–49 Open-Meteo forecasts, AOD, 7Timer and all LP tiles (cache cleared) — even though the centre is the fixed place target, not the view. ✅ **Fixed 23 Dec 2026, batch 39** (UX-B-17): score labels ≥ 12 px with halo, hourly labels 12 px #a3abbb, numeric legend ends, keyboard "Best sky spots" list in the controls sheet. | `map.js:2480-2493,2899-2951,2922,2971-2979,3025-3060` |
| B-11 | Map | Med | **"On Foot" likely returns car routes.** The public `router.project-osrm.org` demo is generally car-only; the `foot` profile may be ignored, so walking times are driving times. ✅ **Fixed 18 Dec 2026, batch 6**: walking uses the FOSSGIS foot server (Eiffel → Louvre 3.7 km, 50 min; was 4.3 km, 11 min), with a speed check and no car fallback (see `UX_CHANGELOG.md`). ✅ **Fixed 23 Dec 2026, batch 27** (UX-B-07): alternative routes drawn grey dashed under the chosen one and tappable; HUD "Route 2 of 3". | `map.js:3654-3655,3763` |
| B-12 | Map | Med | **Phone share links rejected.** `maps.app.goo.gl` / `goo.gl` (what Google Maps "Share" gives on phones) are refused with "Please use the full Maps link". ◐ **Better 18 Dec 2026, batch 5** (UX-B-06): short links are still refused, but the message now says how to get the full link. | `aap.js:6890-6892` |
| B-13 | Map | Med | **Map markers are not accessible.** Normal pins and cluster cubes have no `title`, label or keyboard access (only day pins do). ✅ **Fixed 23 Dec 2026, batch 27** (UX-B-10): pins have role=button, a spoken name, keyboard focus and Enter opens the card; clusters labelled since batch 15. ✅ **Fixed 24 Dec 2026, batch 53** (UX-B-10): spots list route kept while the sky overlay is on; pin focus survives re-render. | `map.js:1569-1571,1655-1669` vs `itin_map_v6.js:205` |
| C-02 | Search & filters | Med | Header search clears the input before knowing the outcome. On 0 results, 1-letter query, or AI busy the user loses what they typed. ✅ **Fixed 17 Dec 2026, batch 2** (see `UX_CHANGELOG.md`). | ui_v6.js:81; filter_v6.js:270, 274-276, 297 |
| C-03 | Search & filters | Med | Deleting the trip behind the active map day silently clears the city as well, with no message; the paused-categories stash (`v6_paused_categories`) is left behind. The stale stash then blocks the next day's stash (`!localStorage.getItem(LS_PAUSED)`) and is … | aap.js:6285-6296; itin_tab_v6.js:1291-1302; filter_v6.js:659, 203-208; BACKLOG.md:125 |
| C-04 | Search & filters | Med | AI normalisation keeps only ASCII `\w`: accented words are mangled ("café"→"caf") and every fully non-Latin query normalises to `""`, so different non-Latin queries share one cache entry and overwrite each other's saved search. Keyword search returns nothing … | smart_search.js:457-464, 838, 852, 902; 1406-1411, 1444 |
| C-05 | Search & filters | Med | 1-character keyword search from the header gives no feedback (message is set on a closed sheet). ✅ **Fixed 17 Dec 2026, batch 2** (see `UX_CHANGELOG.md`). | filter_v6.js:270, 414; ui_v6.js:81 |
| C-06 | Search & filters | Med | Itinerary-tab sheet changes shared map state: picking a city can turn off the map's day and drop map categories (snack appears on the trips screen); "Clear all" there clears the map city despite the comment "map filters stay untouched". | filter_v6.js:143-165, 245-248 |
| C-07 | Search & filters | Med | Day counts ignore Starred-only and Hide-done, which still apply to the day. "Day 2 · 5 spots" can show 2 or 0 on the map with no explanation. ✅ **Fixed 23 Dec 2026, batch 29** (UX-C-26): day row says "9 stops · 0 shown" when Starred / Hide done hide stops. | filter_v6.js:552, 573; aap.js:6334-6339 |
| C-09 | Search & filters | Med | A new AI or keyword search is added to the already-active ones (OR union), widening results instead of replacing them; easy to end up with a large, confusing union. ✅ **Fixed 21 Dec 2026, batch 18** (UX-C-17): a new search replaces the active one; earlier ones stay saved, switched off, with a "Keep both" snack to combine. | smart_search.js:867, 935; filter_v6.js:287, 499 |
| C-12 | Search & filters | Med | Accessibility: dialog does not move focus in, trap focus, or restore it; segmented control uses `role=tab` without tabpanel or arrow-key support; header mode hint is `aria-hidden`; chip `×` is not a separate target; result count changes are not announced. ✅ **Fixed 18 Dec 2026, batch 7** (UX-C-10): focus kept across re-renders, live count. ✅ **Fixed 18 Dec 2026, batch 9** (UX-C-03, UX-C-04): chip names contain the visible label and match the role (City/Filters open a dialog, removable chips "…, remove filter"); chip row is a group; chip targets 44 px tall, × 12 px, sheet links 44 px. ✅ **Fixed 21 Dec 2026, batch 17** (UX-C-05): header mode hint is read as the field description and announced on change ("Ask AI. Press search to start"), 12 px. ✅ **Fixed 23 Dec 2026, batch 28** (UX-C-12): search type is a radio group with arrow keys; focus stays on it. | filter_v6.js:630-646, 434-436; index.html:114, 1124; ui_v6.js:214 |
| D-W2 | Weather · sky · currency | Med | Cold open with a failed fetch: infinite spinner + "Syncing…", no error and no retry (acknowledged in a comment) ✅ **Fixed 18 Dec 2026, batch 7** (UX-D-05): error + Try again after 8 s. | aap.js:2790-2803 |
| D-W3 | Weather · sky · currency | Med | Destination-TZ strings parsed as device time: hourly strip starts at the wrong hour, UV night clamp wrong, 7Timer slot offset (trip city in another time zone) ✅ **Fixed 21 Dec 2026, batch 19** (UX-D-12): weather "now" uses the place's clock; sheets note the place's zone when it differs. | aap.js:2897-2919, 3027-3031, 3453-3469 |
| D-W4 | Weather · sky · currency | Med | AQI request failure → value "—" but label **"Good"** (green) ✅ **Fixed 17 Dec 2026, batch 3** (see `UX_CHANGELOG.md`). | aap.js:2903-2908, 3017-3021, 6035-6037 |
| D-W9 | Weather · sky · currency | Med | Weather/currency sheets: no `role=dialog`/`aria-modal`, no focus handling, no Esc; tabs lack `aria-selected`/`tabpanel` ✅ **Fixed 18 Dec 2026, batch 10** (UX-D-13): both sheets are named modal dialogs, inert while closed; tabs have aria-selected, tabpanels, arrow keys. | index.html:2377-2410, 2691-2700 |
| D-S1 | Weather · sky · currency | Med | **"Bortle undefined"** in the planner header and "**Bundefined**" in saved cards: reads `bortle.class`, but `_sgBortleEstimate` returns `.bortle` (root cause of BACKLOG §2, which points at map.js) ✅ **Fixed 18 Dec 2026, batch 4** (see `UX_CHANGELOG.md`). ✅ **Fixed 21 Dec 2026, batch 19** (UX-D-38): plain words "Dark sky: city (Bortle 8)" with a tap-to-explain ⓘ. | aap.js:4453, 4504, 4877 vs 3164-3168; BACKLOG.md:181 |
| D-S2 | Weather · sky · currency | Med | **"Best window: 12 AM – 12 AM"**: a single qualifying hour prints start = end, and every window end is one hour early. Night slots from two different nights are treated as consecutive, so a "window" can span daytime ✅ **Fixed 21 Dec 2026, batch 20** (UX-D-23): one good hour reads "Best around 3 AM"; window end is the end of the last hour; tonight's hours only. | aap.js:3355-3389, 3584; BACKLOG.md:180 |
| D-P1 | Weather · sky · currency | Med | Coordinate regex rejects common formats (`48.8566,2.3522`, `-33.8688 151.2093` — the example in its own comment, `48.85N 2.35E`). They fall through to name search → "Couldn't find…" (verified by running the regex in node) ✅ **Fixed 21 Dec 2026, batch 19** (UX-D-20): `_sgpParseCoords` accepts 8 common formats; format errors say what to type. | aap.js:3862 |
| D-P2 | Weather · sky · currency | Med | A day's score averages the morning of the previous night with the evening of that date (calendar-day split), and today's card includes past hours ✅ **Fixed 21 Dec 2026, batch 20** (UX-D-31): a night is sunset to next sunrise; cards, banner, conditions and saved cards use it. | aap.js:4258-4262, 4846-4858 |
| D-P3 | Weather · sky · currency | Med | Saved-card background refresh writes back a stale copy of the saved array (undoes deletes/saves made meanwhile) and overwrites the visible result even if the user has searched another place or picked a date | aap.js:4800-4826 |
| D-P4 | Weather · sky · currency | Med | Place/city names are injected into `innerHTML` without escaping (geocoder and OSM data; saved names persist) | aap.js:4446, 4874 |
| D-O2 | Weather · sky · currency | Med | Every pan/zoom refetches the whole grid (13–49 Open-Meteo calls + LP tiles; the tile cache is cleared) 800 ms later, though the grid centre is the fixed place target. Radius `oninput` refetches on every step. Risk of 429s ✅ **Fixed 23 Dec 2026, batch 31** (UX-D-08): pan/zoom refetches only when the centre or radius changes; the radius slider fetches once on release. | map.js:2480-2493, 2920-2930; index.html:2580 |
| D-O3 | Weather · sky · currency | Med | Legend and spot HUD times are UTC "HH:MM" (`timezone=UTC`, UTC timeStr) ✅ **Fixed 21 Dec 2026, batch 19** (UX-D-12): overlay/HUD times on the place's clock with a zone tag (e.g. "9 – 10 PM GMT+1"). | map.js:2784-2796, 3060, 3375-3376 |
| D-O4 | Weather · sky · currency | Med | Failed grid points are scored with default weather (cloud 50, humidity 70…) and look real. The "Fetching grid data…" status hides after a fixed 4 s; errors are console-only ✅ **Fixed 23 Dec 2026, batch 31** (UX-D-11): failed areas are left out, counted status until done, "Sky data for 18 of 27 areas · Retry missing", alerts for failure/busy/offline. | map.js:3005-3019, 3125-3135, 2947-2949; aap.js:9049-9050 |
| D-C2 | Weather · sky · currency | Med | No stale-rate fallback: after 24 h offline the converter is unusable although an older rate is cached ✅ **Fixed 18 Dec 2026, batch 10** (UX-D-16): the last cached rate of any age is used offline and flagged "Offline rate from <date>". ✅ **Fixed 23 Dec 2026, batch 32** (UX-D-34): rate line wording now comes from the shared as-of helper ("Rate of 18 Dec" / "Offline rate from 18 Dec"). | aap.js:5052-5053, 5079 |
| D-C3 | Weather · sky · currency | Med | Choosing any currency clears the whole FX cache. If the refetch fails, the result is "—" with no error, and the rate line still shows the **previous pair's rate** ✅ **Fixed 18 Dec 2026, batch 10** (UX-D-16): the cache is kept on pick; a failed fetch clears the rate line and shows "Rate unavailable…" with Try again. | aap.js:5555-5556, 5674-5689 |
| D-C4 | Weather · sky · currency | Med | The Nominatim fallback sends a hard-coded `User-Agent` with a personal email from every client (privacy). Browsers generally ignore/forbid setting UA from fetch (Unverified per browser) | aap.js:5139-5142 |
| D-H1 | Weather · sky · currency | Med | Network errors and timeouts are cached as "no holidays" for the whole session | aap.js:8070-8086, 8095-8110 |
| D-H2 | Weather · sky · currency | Med | Regional holidays (Nager `global:false`) are treated as nationwide, so the notifier can fire for a holiday that doesn't apply to the city ✅ **Fixed 24 Dec 2026, batch 50** (UX-D-35): Nager `global`/`counties` kept; regional days show only in their region ("Regional holiday in Bavaria, not nationwide"), "may not apply" when the region is unknown. | aap.js:8080, 8102-8104 |
| D-I1 | Weather · sky · currency | Med | Trip-day weather chip falls back to "forecast day `min(dayIndex,6)`" when the date is outside the 7-day forecast, showing the wrong day's weather as the trip day's ✅ **Fixed 21 Dec 2026, batch 20** (UX-D-23): days outside the forecast show "No forecast yet" instead of another day's weather. | itinerary.js:2145-2151; itin_tab_v6.js:434 |
| E-4 | Saved Spots · add · AI | Med | **Empty library shows an endless spinner.** `travelSpots` empty → "Loading your spots…" forever (new user, first launch offline, server returns `[]`). The "No saved spots yet — Use +…" state is unreachable. ✅ **Fixed 17 Dec 2026, batch 2** (see `UX_CHANGELOG.md`). ✅ **Fixed 21 Dec 2026, batch 21** (UX-E-05): after an add the list refreshes right away (no fixed 1 s delay). | spots_v6.js:202, 220-221; aap.js:529, 566-567 |
| E-5 | Saved Spots · add · AI | Med | **AI-added spots don't appear until a manual sync.** Success path never calls `syncData`, unlike manual add. ◐ **Part fixed 18 Dec 2026, batch 11** (UX-E-34): "Newest first" sort and a "New" pill make new and AI-added spots easy to find; the sync timing itself is unchanged. ✅ **Fixed 21 Dec 2026, batch 21** (UX-E-05): adds confirmed by name with Show; local row at once; AI success has "View in Saved spots" and refreshes the list. ✅ **Fixed 23 Dec 2026, batch 42** (UX-E-29): Add spot waits for the server's answer, keeps the form on failure with Try again, and queues offline adds as "Will add when online" rows sent once when back online. | aap.js:981-985 vs 643 |
| E-6 | Saved Spots · add · AI | Med | **No review before AI data is saved.** Gemini output (name, city, category, coordinates, hours, booking) is written straight to the shared sheet; only fix is editing the sheet. ✅ **Fixed 24 Dec 2026, batch 51** (UX-E-03): AI results are shown for review (switch, editable name/city, location, duplicate warning) and only "Add N spots" writes the kept ones. | aap.js:931-938, 957-966; gs.txt:749-801 |
| E-7 | Saved Spots · add · AI | Med | **AI retry can create duplicates.** If the Step 3 response is lost after the server appended rows, Retry appends them again; no idempotency key, no duplicate check. ◐ **Part fixed 23 Dec 2026, batch 41** (UX-E-26): timeout copy warns to check Saved spots first; a backend idempotency key is still needed. | aap.js:987-997; gs.txt:749-801 |
| E-8 | Saved Spots · add · AI | Med | **Status changes on a folded row look ignored.** Folding prefers starred, then not-visited representatives. Marking the representative visited (or unstarring it) makes its twin the representative on the next render, so the row stays "not visited"/starred. … ✅ **Fixed 21 Dec 2026, batch 21** (UX-E-30): Add a spot warns "You already saved X" before a duplicate is created. ✅ **Fixed 23 Dec 2026, batch 40** (UX-E-16): "Saved 2 times · Show both" expands the folded saves in place; each save has its own Visited/Star, so a tap changes the row it sits on. ✅ **Fixed 24 Dec 2026, batch 51** (UX-E-30): AI Assist saves are duplicate-checked in the review step too. | spots_v6.js:89-90, 207, 302; map.js:1801 |
| E-9 | Saved Spots · add · AI | Med | **Non-Latin names fold together wrongly.** `norm()` removes every non `[a-z0-9]` character, so Japanese/Arabic/Cyrillic names (and emoji-only names) all get key `""`+city; any two of them within 400 m merge into one row "· 2 saves". ◐ **Part fixed 23 Dec 2026, batch 40** (UX-E-16): any fold can now be opened ("Show both") to see each save and its differences; the `norm()` rule for non-Latin names is unchanged. | spots_v6.js:36, 85, 89 |
| E-10 | Saved Spots · add · AI | Med | **Rapid star taps can end in the wrong server state.** No debounce; each tap sends an independent `no-cors` POST; arrival order is not guaranteed, so the sheet can end Starred while UI shows Normal (or vice versa). ✅ **Fixed 23 Dec 2026, batch 33** (UX-E-01): offline star/visited saved to cache + queue, sent on reconnect. | spots_v6.js:302; map.js:1806-1845; aap.js:600-603 |
| E-11 | Saved Spots · add · AI | Med | **City in Add spot is free text.** "paris" or "Paris " creates a separate city because the list filter is an exact match; no suggestions from existing cities. ✅ **Fixed 18 Dec 2026, batch 11** (UX-E-09): City/Category offer your existing values as chips; "paris" is saved as "Paris". | index.html:1332; aap.js:610, 627; aap.js:6340 |
| E-12 | Saved Spots · add · AI | Med | **Sync can revert a just-made change.** `syncData` replaces `travelSpots` wholesale; a star tapped while a sync is in flight (e.g. the 1 s post-add sync, pull-to-refresh) is overwritten by the older server copy until the next sync. ✅ **Fixed 23 Dec 2026, batch 33** (UX-E-01): one queued write per spot + action, last wins; queued values re-applied after a sync. | aap.js:527-531, 643, 302 |
| I-03 | Itinerary | Med | **Snapshot restores throw away later edits.** • Undo recalculate and both banner ✕ actions restore the plan from before the recalc. • Done ticks, notes, tickets and stops added after the recalc are lost, with no warning. ◐ **Part fixed 23 Dec 2026, batch 43** (UX-F-02): the new Undo restores the exact pre-move snapshot via the LIFO undo service, so it never overwrites a newer edit. ◐ **Part fixed 24 Dec 2026, batch 47** (UX-F-02): the ⋯ Undo path syncs and clears "moved here" marks; snapshot restore still drops edits made after the move. | itinerary.js:4056, 2575, 2707 |
| I-04 | Itinerary | Med | **✕ on the suggested-days banner reverts the whole recalculation with no confirm.** Users read ✕ as "hide". ✅ **Fixed 17 Dec 2026, batch 3** (see `UX_CHANGELOG.md`). | itinerary.js:2535, 2567-2586 |
| I-05 | Itinerary | Med | **✕ on the move-guidance banner can make a recalculation permanent.** • When suggested days are pending, `_recalcBaseSnapshot` is null, so nothing is restored. • But `_preRecalcSnapshot` is cleared anyway. • Result: stops stay moved and no Undo is possible. ✅ **Fixed 18 Dec 2026, change 10**: "Hide" dismisses the notice only; "Undo recalculation" is confirmed and restores from `_recalcBaseSnapshot` or `_preRecalcSnapshot`. | itinerary.js:2706-2718; planner_v6.js:865-867 |
| I-06 | Itinerary | Med | **Deletes do not reach other devices (no tombstones).** • Local-only trips are kept when merging with the cloud. • An empty cloud list means "trust local". • So a trip deleted on device B comes back on device A, and is re-uploaded if edited there. ◐ **Part fixed 23 Dec 2026, batch 40** (UX-F-27): the cloud delete waits for the 10 s Undo window and a copy stays in "Recently deleted" for 7 days; tombstones (other devices) still not added. ◐ **Part fixed 24 Dec 2026, batch 56** (UX-F-35): a newer copy from another device keeps this phone's version as a backup with "Updated from another device · View changes · Keep mine"; deletes still have no tombstones. ✅ **Fixed 24 Dec 2026, batch 58** (UX-F-27 / UX-F-35): with the batch 57 script, trips deleted on another device are dropped into Recently deleted ("deleted on another device"); a newer local edit asks Keep it / Remove. | itinerary.js:470-478 |
| I-07 | Itinerary | Med | **Can't create a first trip offline or after a load error.** • The create button is disabled in the `error` state. • This contradicts the "Works offline" pill on the same screen. ◐ **Part fixed 18 Dec 2026, batch 12** (UX-F-30): the contradicting "Works offline" pill is gone and 0 spots routes to "Save your first spots" instead of an empty form; offline create after a load error is unchanged. ✅ **Fixed 21 Dec 2026, batch 22** (UX-F-14): New trip stays enabled while loading, after a failed load and offline; trips built offline are queued and tagged "Not synced yet". ✅ **Fixed 24 Dec 2026, batch 47** (UX-F-14): failed-load messages say "last updated 3 h ago" (stored lastOk of the last good load). | itinerary.js:1825-1827; index.html:883 |
| I-08 | Itinerary | Med | **Reminders fire for stops already done or skipped in the app.** Only the sheet's `status==='done'` is checked. ◐ **Part fixed 21 Dec 2026, batch 22** (UX-F-38): the calendar file no longer adds an alarm to every stop (default: booked stops + first stop of the day; choice Every stop / None); in-app reminders unchanged. | notification.js:708 |
| I-09 | Itinerary | Med | **Overnight windows (end after 00:00) break after midnight.** • Stops with `sch_start ≥ 1440` show "missed" once the date rolls over. • The trip turns `past` at midnight on its last day. • `.ics` DTSTART uses the wrong date (only DTEND is advanced). • … | itin_tab_v6.js:373, 85, 1085, 1092-1094; notification.js:535, 710 |
| I-10 | Itinerary | Med | **The map day filter is stored by day index.** • Add day, remove day, add day trip and suggested-day promotion all re-sort or splice `days`. • The map then shows a different day, and "Open in trip" opens the wrong day. | aap.js:1495, 6302; itin_tab_v6.js:630, 667; planner_v6.js:920 |
| I-11 | Itinerary | Med | **Deleting the trip used by the map day filter also clears the user's city filter.** • The same guard fires whenever `savedItineraries` doesn't (yet) contain the trip, e.g. before the cloud load on a fresh device. That timing is **Unverified**. | aap.js:6285-6295 |
| I-13 | Itinerary | Med | **"Saved" is shown without confirmation.** • `no-cors` responses are opaque, so server errors still count as success and are dropped from the queue. • Known; BACKLOG 11. ◐ **Part fixed 18 Dec 2026, batch 12** (UX-F-15): UX side only: the subline says "Saved on this phone · sent 14:05" (no green "Saved") and "Will sync when online"; real confirmation still needs readable JSON from the backend. | itin_tab_v6.js:147-149 |
| I-15 | Itinerary | Med | **Re-planning a day-trip day replaces the day-trip places with city places.** • Applies to "Plan this day again" and "Re-plan trip". • The planner pool is the city within 40 km of the base. • The `isDayTrip` flag and the day note carry over, so the label is … | trip_form_v6.js:394-404, 306; planner_v6.js:541-544 |
| I-18 | Itinerary | Med | **Directions do nothing, with no feedback**, for stops whose rowid is not in the sheet (deleted spots, `shared-*` copies). | itin_tab_v6.js:857-860; aap.js:6413-6414 |
| I-27 | Itinerary | Med | **Accessibility gaps.** • Sheets have no focus trap and don't return focus on close. • The Trip actions drawer has no `aria-modal` and no Esc. • Keyboard reorder re-renders the list and loses focus. • Day-strip tabs have no arrow-key navigation. • Drag has no … ◐ **Part fixed 18 Dec 2026, batch 12** (UX-F-10): trip form step text is in the dialog name and takes focus on Next/Back; errors are role="alert" with aria-invalid/aria-describedby; title checked on blur. ◐ **Part fixed 23 Dec 2026, batch 43** (UX-F-06, UX-F-07): Arrow-key reorder keeps focus on the grip, moves are announced, stop sheet Move up/down, time edits keep focus. ◐ **Part fixed 24 Dec 2026, batch 45** (UX-F-37): trip form meals are real switches, pace and day times radio groups with arrow keys, focus kept after taps. ✅ **Fixed 24 Dec 2026, batch 46** (UX-F-23): day tabs are a real tablist (arrows, Home/End, roving tabindex, tabpanel); focus kept after re-render and sheet close. ◐ **Part fixed 24 Dec 2026, batch 47** (UX-F-06): long-press (450 ms) on a stop starts the drag on touch; grip and Move up/down/to day kept. | itin_tab_v6.js:767-783, 713-718, 534; index.html:2073-2074 |
| I-36 | Itinerary | Med | **If the sheet has no `id` column, rowid falls back to the row index.** • Deleting or reordering rows makes `hydrate()` overwrite stop names and coordinates with another spot's. • Whether this happens depends on the sheet data (**Unverified**). | google_sheet_appscript.gs.txt:872; itin_tab_v6.js:59-64 |
| A-07 | Shell & account | Low | Sign-in shows "Synced Live Data" before the first sync finishes. | aap.js:506-507, 522, 6968 |
| A-10 | Shell & account | Low | When the user list can't load (and no cache), the error is written to a hidden select; the landing just shows "create profile". ✅ **Fixed 21 Dec 2026, batch 13** (UX-A-21): skeleton rows while loading; inline "Couldn't load existing profiles…" with Try again. | aap.js:351-354; index.html:1840 |
| A-11 | Shell & account | Low | Registration while offline is never retried → profile never appears on other devices. ◐ **Part fixed 21 Dec 2026, batch 13** (UX-A-21): offline note on the landing and a warn toast when the POST fails; retrying the registration later is a product decision. ✅ **Fixed 22 Dec 2026, batch 23** (UX-A-21): a profile created offline is queued (`s2g_pending_profile`), shows "Saved on this phone · will sync when online", and is sent once when back online after a `get_users` check; a name taken meanwhile is never sent, the user is asked for a new one. | aap.js:373-385 |
| A-12 | Shell & account | Low | `get_users` result not type-checked; a non-array breaks name validation. Unverified at runtime. | aap.js:343-346, 453 |
| A-13 | Shell & account | Low | Unescaped data in HTML: user names in `<option>` markup; category/city and opening-hours tokens in the Tasks spot panel. | aap.js:318-319, 8752-8756, 8844 |
| A-14 | Shell & account | Low | Hub "Location" shows "Turning on location…" even when the request is ignored (already in flight). | ui_v6.js:151-152; map.js:696 |
| A-21 | Shell & account | Low | Wrong admin password closes the modal and Settings instead of showing the inline error; no Enter-to-submit. ◐ **Part fixed 23 Dec 2026, batch 24** (UX-A-13): the admin row is no longer in the consumer sheet; wrong-password behaviour unchanged. ✅ **Fixed 24 Dec 2026, batch 54** (UX-A-13): wrong password keeps the dialog and Settings open with an inline error; Enter submits. | aap.js:7383-7390; index.html:1788-1798 |
| A-22 | Shell & account | Low | Trip focus mode hides the whole header, so sync/profile/settings are unreachable inside a trip. ✅ **Fixed 23 Dec 2026, batch 25** (UX-A-24): the trip header has a compact avatar that opens the hub (Settings in 2 taps, sync dot visible). | style.css:3048; itin_tab_v6.js:1267-1271 |
| A-23 | Shell & account | Low | Itinerary tasks use UTC "today". | aap.js:8590 |
| A-24 | Shell & account | Low | Tasks summary/badge not reset on some empty-state paths. ✅ **Fixed 18 Dec 2026, batch 12** (UX-A-33): badge and "to do" summary reset to 0 on every Tasks empty state; each empty case has its own message. | aap.js:8533, 8588 |
| A-25 | Shell & account | Low | `monitorNativeGpsPermissions()` never called despite the boot comment. ✅ **Fixed 21 Dec 2026, batch 14** (UX-A-27): called at start and on every return to the foreground; feeds the hub/Settings location state. | map.js:704-716; aap.js:7742 |
| A-26 | Shell & account | Low | Badge meaning: counts only Saved-spot tasks of the selected city; hub count caps at 99+ while avatar caps at 9+ (BACKLOG #4). ◐ **Part fixed 21 Dec 2026, batch 13** (UX-A-11): avatar and hub both cap at "9+" and the count is spoken ("83 open tasks"); what is counted is unchanged. ◐ **Part fixed 23 Dec 2026, batch 25** (UX-A-18): the hub row names the scope ("N saved-spot tasks to do"); the sheet header still counts the Saved tab only. | aap.js:8454-8465; ui_v6.js:123-126 |
| A-27 | Shell & account | Low | Opening a v6 dialog while a confirm is pending silently resolves that confirm as "Cancel"; `window.alert` replacement is non-blocking. ◐ **Part fixed 21 Dec 2026, batch 14** (UX-A-08): a second dialog is queued, the pending confirm is no longer cancelled; settings confirm and GPS "blocked" share the queue. The `window.alert` replacement is still non-blocking. | ui_v6.js:600, 619 |
| A-28 | Shell & account | Low | Multi-line messages passed to `v6Alert` (`list.join('\n')`) render on one line. | trip_form_v6.js:469; ui_v6.js:605; style.css:2363 |
| A-29 | Shell & account | Low | Informational messages routed through `showFormErrorSpeechBubble` show as warnings ("Check this"). | trip_form_v6.js:466-470; itinerary.js:610, 4132 |
| A-31 | Shell & account | Low | A11y gaps: sheets/hub/GPS/settings modals lack Escape (except hub & v6 dialog), focus trap/return, `aria-modal`; avatar lacks `aria-expanded`; nav lacks `aria-current`; landing rows `role=listitem` on buttons; task rows nest buttons in `role=button`. ✅ **Fixed 17 Dec 2026, batch 3** (see `UX_CHANGELOG.md`). ◐ **Part fixed 21 Dec 2026, batch 13** (UX-A-11): hub is a dialog of plain buttons; avatar has aria-expanded/aria-controls; focus moves to the first row and back to the avatar. ✅ **Fixed 23 Dec 2026, batch 25** (UX-A-18): task rows no longer nest buttons in role=button; check and bell are 44×44 sibling buttons. | index.html:95-104, 117, 1111-1119, 1527-1828; ui_v6.js:550; aap.js:8484-8500 |
| A-32 | Shell & account | Low | Holiday notifier: no holiday name, device-local date, no reduced-motion for the infinite shake, old styling (BACKLOG §9). ✅ **Fixed 23 Dec 2026, batch 24** (UX-A-20): with batch 10, plus one global Reduce Motion rule. | aap.js:8181-8227, 8138-8140; style.css:1263-1274 |
| A-33 | Shell & account | Low | No in-app install prompt; on localhost an installed PWA unregisters its own SW (no `?sw=1` in start_url). ✅ **Fixed 24 Dec 2026, batch 48** (UX-A-12): iPhone tip "Add Save2Go to your Home Screen" after a saved spot ("Open in Safari" in in-app browsers), Help › Add to Home Screen, Android Install via beforeinstallprompt; localhost SW behaviour unchanged (dev only). | index.html:24-31; manifest.json:4 |
| A-34 | Shell & account | Low | Map tiles are not cached → offline map is blank even though the shell works. ✅ **Closed 22 Dec 2026, batch 23** (UX-A-25): decided not to cache tiles (OSM tile policy; Stadia/CARTO free plans forbid offline storage); the app says the map needs a connection (batch 16 offline cue + Privacy and data copy). | sw.js:159-160 |
| A-35 | Shell & account | Low | Switching away from and back to Itinerary always closes the open trip (returns to the list). | aap.js:678-681 |
| A-36 | Shell & account | Low | Bottom sheets close instantly (no exit animation), open with a 0.28 s slide that ignores reduced motion. ✅ **Fixed 23 Dec 2026, batch 24** (UX-A-20): sheet slide and all other transitions are instant under Reduce Motion. | style.css:1959, 1968, 1976 |
| A-37 | Shell & account | Low | CARTO key is domain-restricted; selecting CARTO on localhost silently gives broken tiles. Runtime Unverified. | map.js:471, 514-529 |
| A-38 | Shell & account | Low | A new snackbar replaces the previous one, dropping its Undo. ✅ **Fixed 23 Dec 2026, batch 24** (UX-A-16): with batch 18 (two stacked Undo snacks, 8 s), snacks now pause while touched or focused; 44 px action. | filter_v6.js:111-128 |
| A-39 | Shell & account | Low | Itineraries are also written to a shared legacy key; first load for a profile with no per-user key copies legacy items without a `user` field → possible cross-profile leak. Unverified (depends on whether items carry `user`). | itinerary.js:61-65, 430-435 |
| A-40 | Shell & account | Low | Loader status text never changes (no "offline", "taking longer…"). ✅ **Fixed 21 Dec 2026, batch 13** (UX-A-03): status changes at 4 s ("Still loading…"), says when offline, and offers "Continue anyway" at 8 s. | index.html:61 |
| B-14 | Map | Low | Async tray weather can land on the wrong card: the result for spot A is written into the badge even if spot B is now open (no id check). | `map.js:1752-1758` |
| B-15 | Map | Low | "Closed today" bubble timer (480 ms) isn't cancelled when the card closes quickly → bubble appears pointing at a hidden button. ✅ **Fixed 18 Dec 2026, batch 8** (UX-B-12): the 480 ms timer is cancelled when the card closes; the bubble now says "Closed today. See hours under Details.", disappears after 4 s, and the card keeps a "Closed today" chip. | `map.js:1971-1980` |
| B-16 | Map | Low | Distance badge colour rule checks only "Missing Location"; Saved-list opens pass "No location", shown in pink instead of amber. ✅ **Fixed 23 Dec 2026, batch 26** (UX-B-13): one "No location saved" string for both inputs; amber check covers both. | `map.js:1732-1736`, `spots_v6.js:308` |
| B-17 | Map | Low | Done spots: Details, Directions, Open link and Star are disabled, so you can't read hours/description or navigate back to a visited place. ✅ **Fixed 23 Dec 2026, batch 26** (UX-B-14): visited spots keep Open in Maps, Open link, Details and Star; "✓ Visited" tag; ✓ pin at 70 %. | `map.js:1904-1922` |
| B-18 | Map | Low | Prev/Next stop buttons are enabled by index only; if all earlier/later stops have no location the tap does nothing. | `itin_map_v6.js:433-434,471-472` |
| B-19 | Map | Low | "Order updated" toast fires on any change to the stop list (add/remove too), not only reorders. | `itin_map_v6.js:132-135` |
| B-20 | Map | Low | Off-screen chips: sector −4 and +4 are the same direction (west) but aren't treated as a clash, so two chips can overlap on the left edge. ✅ **Fixed 23 Dec 2026, batch 40** (UX-B-21): one off-screen chip per direction (west −4/+4 merged), 44 px, pinned 8 px inside the free map edge, no overlaps (measured 0 at 4 zooms). | `itin_map_v6.js:294-296` |
| B-21 | Map | Low | Day "enter" pop animation replays on any re-render within 1.2 s (e.g. the `moveend` from the automatic fit 380 ms later), so pins pop twice. | `itin_map_v6.js:133,185`, `aap.js:1519-1521` |
| B-22 | Map | Low | Every `moveend/zoomend` clears and rebuilds all markers (and in day mode recomputes context, legs and chips); with many spots this can stutter on low-end phones. | `map.js:396-410,1453-1455`, `itin_map_v6.js:126-129` |
| B-23 | Map | Low | Camera tug-of-war at launch: saved view → route-restore `fitBounds` at 900 ms → GPS first fix `setView` (pre-locked). "Resume where I left off" only holds when GPS is off. | `map.js:321-334,425,3740`, `aap.js:7745-7748` |
| B-24 | Map | Low | Compass "following" and "GPS off" look identical; only free-explore has a cue. No `aria-pressed`/state text. ✅ **Fixed 18 Dec 2026, batch 8** (UX-B-09): three shapes (filled violet arrow = following, outline = free, slashed = off) plus a spinning ring while finding; `aria-pressed`, a state label and a spoken message on every press. ✅ **Fixed 24 Dec 2026, batch 53** (UX-B-09): "approximate" compass state (dotted ring + ≈, "Approximate location (± 1.2 km)") for fixes over 500 m. | `map.js:1180-1190` |
| B-25 | Map | Low | Route HUD and sky spot HUD are body-level and are not hidden on the Saved / Itinerary tabs (**Unverified** visually). ✅ **Fixed 24 Dec 2026, batch 60** (UX-B-39): route HUD, sky spot HUD, day bar, sky legend and off-screen chips are hidden whenever the Map tab isn't active (measured: 2 overlays on Saved / Trips → 0); verified at 390×780, 360×640 and 780×390. | `index.html:1000,1030`, `style.css:2121` |
| B-26 | Map | Low | Escape doesn't close the spot card; card/spots/route sheets don't move or trap focus; spots and route sheets lack `aria-modal`. ✅ **Fixed 23 Dec 2026, batch 36** (UX-B-02, UX-0-06): the spot card, spots and route sheets drag down to close, Escape/Back close one layer and focus returns. | `ui_v6.js:670`, `index.html:940,1165,1267` |
| B-27 | Map | Low | FAB has no `aria-label`/`aria-expanded`; closed satellites stay in the tab order. ✅ **Fixed 17 Dec 2026, batch 3** (see `UX_CHANGELOG.md`). | `index.html:1286-1308`, `style.css:858-861` |
| B-28 | Map | Low | Spots sheet silently caps at 150 rows. ✅ **Fixed 23 Dec 2026, batch 26** (UX-B-28): 50 rows at a time with "Show 50 more"; title keeps the true count. | `ui_v6.js:356` |
| B-29 | Map | Low | Nominatim call sets a `User-Agent` header (ignored by browsers) that hard-codes a personal email in shipped code. | `map.js:205` |
| B-30 | Map | Low | "Add to trip" only offers trips whose city string matches exactly; Directions on a stop whose spot no longer exists in `travelSpots` is a silent no-op. | `itin_tab_v6.js:998`, `aap.js:6413-6414` |
| B-31 | Map | Low | No offline cue on the map: tiles fail silently (curtain lifts at 3 s), weather stays "—°", routes fail with a raw error. ◐ **Part fixed 18 Dec 2026, batch 5** (UX-B-06): route errors are plain and say when you're offline; tiles/weather cue still open. ✅ **Fixed 21 Dec 2026, batch 16** (UX-B-31): tile failures (6 in 5 s) show "Map tiles aren’t loading. Your saved spots still work."; the offline strip adds "Map tiles may be missing." and can be hidden; weather pill says "Offline"; Show route is disabled offline with "Routes need a connection". | `map.js:453`, `ui_v6.js:296`, `aap.js:6929-6930` |
| B-32 | Map | Low | Stale CSS comment: compass spin "only plays when actually moving" — it now plays on every press (intended). Weather throttle comment says 15 min, constant is 10 min. | `style.css:296`, `map.js:2192,2201,2290` |
| C-08 | Search & filters | Low | Count vs filter mismatches: city counts use trimmed names, filter uses untrimmed exact match; "All" count excludes spots without a city but the filter shows them; category counts are case-sensitive keys, filter is case-insensitive; trip city counts trimmed vs … | filter_v6.js:81, 84, 92-95, 106, 624; aap.js:6340-6344 |
| C-10 | Search & filters | Low | AI/keyword routing is word-count based: 1-3 word natural phrases go to strict AND keyword search and often return 0, with no "Try AI search" offer. ✅ **Fixed 21 Dec 2026, batch 17** (UX-C-06): 0-result keyword search offers "Try AI search" only when online; offline says "Try fewer words". | ui_v6.js:49-52; smart_search.js:1459 |
| C-11 | Search & filters | Low | One shared snackbar: a second action (e.g. deleting two searches quickly) replaces the first Undo, which is then lost. ✅ **Fixed 23 Dec 2026, batch 29** (UX-C-23): snack sits 12 px above an open sheet footer and the keyboard (8 s Undo, pause, 44 px Undo from batches 18/24). | filter_v6.js:112-128, 392 |
| C-13 | Search & filters | Low | If Phase 2 arrives after the user edited P1 tags, the saved filter gets P2 tags/rows while `activeTags` holds P1 names; after reload/Refine the active set can reference tags that no longer exist (possible empty result). ✅ **Fixed 23 Dec 2026, batch 29** (UX-C-16): AI tag chips show on/off/no-matches by icon and shape (check / plus / faded, not tappable); last-tag guard is an inline note. | smart_search.js:763-772; filter_v6.js:344, 371 |
| C-14 | Search & filters | Low | Filter chip badge count excludes Starred and Hide-done-off; sheet "Clear all (N)" includes them. ✅ **Fixed 23 Dec 2026, batch 29** (UX-C-19): badge and "Clear all (N)" share one count; Starred counts in both. | ui_v6.js:255; filter_v6.js:233-241 |
| C-15 | Search & filters | Low | `commitFilterChanges` does not exist anywhere; callers rely on `has()` guard so the call is a no-op (Itinerary "Show all" city; Saved Spots clear fallback). | itin_tab_v6.js:315; spots_v6.js:297 (grep: no definition) |
| C-16 | Search & filters | Low | Saved-search counts differ between main view (scoped to city + Show) and Edit view (all spots). | filter_v6.js:495-497 vs 590 |
| C-17 | Search & filters | Low | In a city where every category has ≤2 spots (e.g. a city with 1 spot), the Categories section shows only a "+N more" button and no chips. | filter_v6.js:534-536, 542 |
| C-18 | Search & filters | Low | Day numbering differs: sheet row/snack use raw `dayIndex+1`, days view and map use visible index (suggested days skipped); Saved Spots uses raw index. ✅ **Fixed 23 Dec 2026, batch 29** (UX-C-26): one visible day number (suggested days skipped) in sheet row, snacks, days view and chip. | filter_v6.js:139, 577; itin_map_v6.js:84; spots_v6.js:231 |
| C-19 | Search & filters | Low | "Paused" saved-search chips are only dimmed; tapping still toggles them, with no visible effect until the day is off. ✅ **Fixed 21 Dec 2026, batch 17** (UX-C-21): paused chips are aria-disabled, no longer toggle, show a "Turn day off" snack; paused line has a Turn day off button; no 45 % opacity. | filter_v6.js:381-385, 494; style.css:2563 |
| C-20 | Search & filters | Low | "Show 0 spots" button remains enabled; only a hint explains. ✅ **Fixed 18 Dec 2026, batch 7** (UX-C-20): empty hint names the filters and offers the fix; map pill. ✅ **Fixed 23 Dec 2026, batch 28** (UX-C-09): "No spots match" disabled footer with hint, Clear all hidden when nothing is on. | filter_v6.js:614-619 |
| C-21 | Search & filters | Low | Every AI query is sent to a third party (LanguageTool) before searching; no user notice. ◐ **Part fixed 21 Dec 2026, batch 14** (UX-A-37): Settings › Privacy and data says AI search text goes to LanguageTool; no in-flow notice yet (UX-C). ✅ **Fixed 23 Dec 2026, batch 30** (UX-C-13): the AI search panel now says the typed words go to LanguageTool and Google Gemini (not your spots), with Learn more → Privacy and data. | smart_search.js:671-675; BACKLOG.md:193 |
| C-22 | Search & filters | Low | AI saved searches never re-match spots added later (only keyword searches are re-run on load). | smart_search.js:442-448 |
| C-23 | Search & filters | Low | City switch dropping categories and "Clear" categories have no Undo; "Delete all saved searches" has confirm but no Undo — inconsistent with the stated "toast + Undo" rule. ✅ **Fixed 21 Dec 2026, batch 18** (UX-C-18): categories Clear, city change dropping categories and Delete all saved searches all apply at once with Undo (8 s / 10 s); snacks stack so a second one keeps the first Undo. | filter_v6.js:16, 159-164, 175, 404-410 |
| C-24 | Search & filters | Low | Trips note attributes hidden trips to "the Starred filter" when both Starred and city hide trips. | itin_tab_v6.js:298 |
| C-25 | Search & filters | Low | Esc listener closes the filter sheet even when a `v6Confirm` dialog is on top (e.g. Delete all). | filter_v6.js:737; ui_v6.js:614 |
| D-W5 | Weather · sky · currency | Low | Missing temperature shows "0°" (`?? 0`), not "—" | aap.js:2954-2955, 2620-2621 |
| D-W6 | Weather · sky · currency | Low | 30-min background refresh warms GPS coords, not `getPlaceTarget()`, so in trip mode the sheet still cold-loads | aap.js:4911-4919 |
| D-W7 | Weather · sky · currency | Low | `refreshAllWeatherBadges` awaits every spot **sequentially** across all `travelSpots` (not just visible), so badges fill slowly; cold load is many cells (BACKLOG #8) | aap.js:2636-2648; BACKLOG.md:203-205 |
| D-W8 | Weather · sky · currency | Low | "Updated N mins ago" never switches to hours/days (old LS cache → "Updated 2880 mins ago") ✅ **Fixed 23 Dec 2026, batch 32** (UX-D-24, UX-D-34): stamp reads "Updated 2 days ago" via one shared as-of helper (min → h → days → date). | aap.js:2708-2711 |
| D-W10 | Weather · sky · currency | Low | Code comments disagree with behaviour (map pill "15-min" throttle is 10 min; header says "Fetches … via GAS proxy") | map.js:2189-2201, 2289; aap.js:2653-2657 |
| D-S3 | Weather · sky · currency | Low | The footnote describes a different formula from the code (cloud 50/humidity 25/wind 15/moon 10 vs transparency/seeing 50/50, moon 12%, 7Timer 25%) ✅ **Fixed 21 Dec 2026, batch 19** (UX-D-38): sky terms in plain words; planner footnote rewritten. ✅ **Fixed 21 Dec 2026, batch 20** (UX-D-23): footnote states the model the code uses, same words as the planner. | index.html:2590 vs aap.js:3166-3176, 3292-3317 |
| D-S4 | Weather · sky · currency | Low | After any error, `#sgLoading` innerHTML is replaced permanently; later loads show the error icon/text instead of a spinner ✅ **Fixed 18 Dec 2026, batch 7** (UX-D-05): sky tab error has Try again. | aap.js:3490-3495, 3510-3513, 3519-3523 |
| D-S5 | Weather · sky · currency | Low | Hourly strip "N%☁" shows the cloud *score* (clear = "100%☁") ✅ **Fixed 21 Dec 2026, batch 20** (UX-D-23): strip shows "0% cloud" (effective cloud), not the clear-sky score. | aap.js:3790 |
| D-S6 | Weather · sky · currency | Low | Reopening the sheet on "Tonight's sky" does not refresh it (only the tab tap does) ✅ **Fixed 23 Dec 2026, batch 32** (UX-D-34): reopening the sheet on Tonight's sky refreshes it and the header shows updating → "Updated just now". | aap.js:2753-2754, 3416-3421 |
| D-S7 | Weather · sky · currency | Low | "Cloud cover" cards show **low** cloud only, so a sky full of mid/high cloud reads "Clear" ✅ **Fixed 21 Dec 2026, batch 20** (UX-D-23): cloud row shows effective cloud with low/mid/high split. | aap.js:3696; 4537-4539 |
| D-S8 | Weather · sky · currency | Low | Moonrise/moonset are rough phase interpolations shown as times ("~9:00 PM"); "sets" is always rise+12 h ✅ **Fixed 23 Dec 2026, batch 32** (UX-D-37): moonrise/moonset are calculated (within ~3 min of PyEphem) on the place's clock; "+12 h" rule removed. ✅ **Fixed 23 Dec 2026, batch 34** (UX-D-37): the sky score counts the moon only while it is up; the sentence names moonset/rise. | aap.js:3664-3677 |
| D-S9 | Weather · sky · currency | Low | Background refresh failures are silent: stale content stays with no hint ✅ **Fixed 18 Dec 2026, batch 7** (UX-D-05): "Couldn't refresh · updated …". ✅ **Fixed 23 Dec 2026, batch 32** (UX-D-34): a failed refresh shows "Couldn't refresh · updated 3 h ago · Retry" and is announced once. | aap.js:3506-3523 |
| D-P5 | Weather · sky · currency | Low | Each saved place stores the full 16-day hourly payload; quota errors are swallowed, so Save can silently do nothing ◐ **Part fixed 21 Dec 2026, batch 20** (UX-D-32): quota errors now show a message and keep the list; the 16-day payload is still stored. ✅ **Fixed 23 Dec 2026, batch 32** (UX-D-34): saved places show "Updated 3 h ago" in the shared wording (payload size unchanged). ✅ **Fixed 24 Dec 2026, batch 60** (UX-D-32): the stored copy keeps hourly data for nights 1–7 and one summary per night for nights 8–16 (planner and cards still show all 16); existing places migrated on load; 3 test places 337,171 → 168,365 characters (−50 %). | aap.js:4165-4174, 4741-4752 |
| D-P6 | Weather · sky · currency | Low | Labels contradict data: "7-Day…" fetch is 16 days; ECMWF blend applies to days 4–16 but the footer says 4–7; "Best Night This Week" is computed inside a ±3 window; moon banner/events always start today; clothing uses the 16-day minimum. `models=ecmwf_ifs04` … ◐ **Part fixed 21 Dec 2026, batch 20** (UX-D-23): footer says the blend runs from day 4 on; "Best night of these 7" in custom views; clothing still uses the 16-day low. | aap.js:3934-3960, 4280, 4291, 4415, 4429-4431, 4575 |
| D-P7 | Weather · sky · currency | Low | Date sheet: no focus trap; after selecting a date the opener is destroyed by the re-render, so focus drops to `<body>`. Dates beyond a stale saved result's data show a raw `YYYY-MM-DD` header ✅ **Fixed 23 Dec 2026, batch 31** (UX-D-18): focus lands on the new "Change night" button; trigger and calendar share "Night of Mon 28 Dec"; calendar stops at the last forecast day. | aap.js:4655-4674, 4680-4685, 4502 |
| D-P8 | Weather · sky · currency | Low | Delete has no confirm/undo; the "is current result" check compares latitude only. Max 10 saved, oldest silently dropped ◐ **Part fixed 21 Dec 2026, batch 20** (UX-D-32): no silent eviction at 10 (user chooses, with Undo); delete undo is UX-D-21. ✅ **Fixed 23 Dec 2026, batch 32** (UX-D-21): removing a saved place shows "Removed X · Undo"; Undo restores it in the same position with its data; shown-result check uses lat and lon. | aap.js:4764-4783, 4746-4747 |
| D-P9 | Weather · sky · currency | Low | Not keyboard/screen-reader friendly: hint pills and saved cards are span/div with onclick; back and trash buttons have no aria-label; the error banner has no `role=alert`; no Esc for the planner ✅ **Fixed 21 Dec 2026, batch 19** (UX-D-20): hint pills and saved cards are buttons; back and trash named. | index.html:2610-2655, 2662; aap.js:4865-4885 |
| D-P10 | Weather · sky · currency | Low | No in-flight guard/abort: rapid searches race ✅ **Fixed 21 Dec 2026, batch 19** (UX-D-20): one search in flight (Go disabled, sequence token). | aap.js:4132-4191 |
| D-P11 | Weather · sky · currency | Low | Planner device "today" vs destination daily dates can be off by one across far time zones ✅ **Fixed 21 Dec 2026, batch 20** (UX-D-31): planner "today" comes from the place's zone. | aap.js:4243-4252, 4599-4601 |
| D-O5 | Weather · sky · currency | Low | Three different "best window" algorithms and two colour/label scales (sheet ≥80/60/40/20 vs overlay 90/70/50/30) ✅ **Fixed 21 Dec 2026, batch 19** (UX-D-09): one band table (80/60/40/20) and legend colours drawn from the canvas. ✅ **Updated 22 Dec 2026, batch 23** (UX-D-09 follow-up): colour-blind-safe single-hue ramp (dim → bright) and a "Hidden" band (0–10) for overcast nights; cloud caps the score. | aap.js:3334-3341, 3355; map.js:2799-2818; index.html:700-727 |
| D-O6 | Weather · sky · currency | Low | The "Colour layer" switch actually turns the whole overlay off; the radius control lives only in the weather sheet, which auto-closes when the overlay turns on ✅ **Fixed 23 Dec 2026, batch 31** (UX-D-07, UX-D-08): controls are a V6 sheet with real switches; "Colours" hides colour only; radius row in the sheet, fetch on release. | aap.js:9120-9143, 9024-9029 |
| D-O7 | Weather · sky · currency | Low | The overlay grid follows the trip/GPS place, not the visible map area (panning elsewhere shows nothing new) | map.js:2496-2511, 2903 |
| D-C5 | Weather · sky · currency | Low | Outdated mappings: Croatia → HRK (EUR since 2023); Bulgaria → BGN (euro switch Unverified). Many countries missing → INR/USD defaults | aap.js:4945-4962 |
| D-C6 | Weather · sky · currency | Low | Attribution "ECB · Updated daily" is static; the source is fawazahmed0 currency-api and no rate date is shown ✅ **Fixed 21 Dec 2026, batch 19** (UX-D-26): currency already credited currency-api (batch 10); every sky/weather surface now names its source. | index.html:2779; aap.js:5041-5048 |
| D-C7 | Weather · sky · currency | Low | Overflow amounts show "0" (`_fmtAmount(Infinity)`); negative/invalid input shows "—" without a message; behaviour with comma decimals depends on the browser (Unverified) ✅ **Fixed 18 Dec 2026, batch 10** (UX-D-16, UX-D-36): text + inputmode=decimal accepts "12,50"; inline "Enter an amount, like 12.50" / "Enter a positive amount" / "Amount is too large"; Intl currency format. | aap.js:5614-5616, 5786-5795; index.html:2709 |
| D-C8 | Weather · sky · currency | Low | "Home currency" exists only as a side effect of the FROM picker; the default FROM is EUR regardless; legacy home-currency functions are stubs Batch 7: still open (home currency setting deferred). ✅ **Fixed 24 Dec 2026, batch 59** (UX-D-15): the FROM side is labelled "Your currency" (picker title and button name too) and stays between visits; no separate Settings row (decided). | aap.js:4941, 5279, 5541-5546, 5586-5588 |
| D-C9 | Weather · sky · currency | Low | Picker close X has no aria-label; no Esc; the result has no `aria-live` ✅ **Fixed 17 Dec 2026, batch 3** (see `UX_CHANGELOG.md`). ✅ **Fixed 18 Dec 2026, batch 10** (UX-D-13): the result is announced once via a debounced status region. | index.html:2733-2737, 2721 |
| D-H3 | Weather · sky · currency | Low | Only works for ~130 hard-coded city names (exact lowercase match); uses the device date, not the city date; requires exactly one city selected ◐ **Part fixed 24 Dec 2026, batch 50** (UX-D-35): coverage stated in the credit line, failed fetches retried after 5 min, trips that day listed; still device date and exact name match. | aap.js:7923-8062, 8136-8140, 8162-8166 |
| D-H4 | Weather · sky · currency | Low | The notifier bubble never names the holiday (rich data exists); the same endpoint is fetched twice (two caches) ✅ **Fixed 18 Dec 2026, batch 10** (UX-D-22): label and bubble name the holiday; the badge shakes 3 cycles once a day, is amber and no longer hidden under the + button. | aap.js:8193, 8069-8111 |
| E-13 | Saved Spots · add · AI | Low | GPS turning on/off does not re-render the list; Smart order/distances/"Open now" stay stale until another trigger. The first live fix is ignored if < 200 m from the cached anchor. | map.js:770-789; aap.js:81-84, 94-108; spots_v6.js:351-354 |
| E-14 | Saved Spots · add · AI | Low | Spot-card star label goes stale after snackbar Undo (closure `isStarredBool` not updated); next card tap re-sends the same value. ◐ **Part fixed 23 Dec 2026, batch 37** (UX-E-15): Undo goes through the one undo service (history, 8 s); stale star label not re-checked. | map.js:1806-1809; spots_v6.js:326 |
| E-15 | Saved Spots · add · AI | Low | Add-spot "Prioritize" stays on "Starred" for the next spot (not reset after save). ✅ **Fixed 23 Dec 2026, batch 41** (UX-E-25): "Star this spot" switch resets to off after every save. | aap.js:637-643, 1263-1272 |
| E-16 | Saved Spots · add · AI | Low | Add-spot validation: name not trimmed (spaces pass); URL fields not validated (no `<form>`); any network error is described as "connection timed out"; server errors invisible due to `no-cors`. ✅ **Fixed 18 Dec 2026, batch 11** (UX-E-07): name trimmed (spaces rejected), links checked and normalised, errors inline under the field instead of dialogs. | aap.js:616-617, 623-644; index.html:1320-1353 |
| E-17 | Saved Spots · add · AI | Low | Short Maps links (`maps.app.goo.gl`) and Instagram-only adds get no coordinates → "No location yet"; nothing tells the user at save time. ✅ **Fixed 18 Dec 2026, batch 5** (UX-E-08): the Maps link field warns about short links and links without a position at entry time. | gs.txt:898-913; spots_v6.js:139, 266 |
| E-18 | Saved Spots · add · AI | Low | Spot card distance pill: list passes "No location", map.js checks for "Missing Location", so amber styling never applies; when GPS is off or > 50 km an empty pill is rendered. | spots_v6.js:308; map.js:1730-1736 |
| E-19 | Saved Spots · add · AI | Low | By-category sort calls `a.s.spot_name.localeCompare` without `String()` — a non-string name (e.g. a numeric cell) would throw and blank the list. A–Z sort guards this. Unverified whether the API ever returns non-string names. | spots_v6.js:173 vs 177 |
| E-20 | Saved Spots · add · AI | Low | Day mode: hide-visited and starred-only still apply, so visited/non-starred stops vanish and remaining stops are renumbered 1..K (numbers differ from the trip tab). ✅ **Fixed 23 Dec 2026, batch 33** (UX-E-19): day plan shows every stop with plan numbers; "Plan order" label. | aap.js:6334-6339; spots_v6.js:230-233 |
| E-21 | Saved Spots · add · AI | Low | Chip counts ignore other active chips, and meta "N of T" uses the folded total — counts can disagree with what a second chip will show. | spots_v6.js:210-213, 280 |
| E-22 | Saved Spots · add · AI | Low | Area cluster cache is keyed only by rowids, so names/membership don't update after starring (density +3, notability +4) or coordinate fixes from a sync, until the sort is changed. | spots_v6.js:98-99, 103, 108, 140, 364 |
| E-23 | Saved Spots · add · AI | Low | AI errors show developer/raw text ("…switch to gemini-1.5-flash in AI_ASSIST_CONFIG", "GEMINI_API_KEY not found…", "Raw: {…", JSON SyntaxError); Safari's offline message "Load failed" is not recognised as a network error. ✅ **Fixed 18 Dec 2026, batch 4** (see `UX_CHANGELOG.md`). | aap.js:924-925, 942-950; ai_assist_backend.gs:255-256, 312-318, 519, 529 |
| E-24 | Saved Spots · add · AI | Low | AI copy says "Your result is saved", but closing the modal discards it (only the draft text remains). ✅ **Fixed 23 Dec 2026, batch 41** (UX-E-26): copy says only the text is saved; "Draft restored · Clear". | aap.js:975, 994, 889-890 |
| E-25 | Saved Spots · add · AI | Low | One shared snackbar: a second action (or "Filters cleared") replaces the first Undo; 5 s fixed timeout. ✅ **Fixed 23 Dec 2026, batch 37** (UX-E-15): one Undo service: a second action no longer replaces the first Undo; "N changes · Undo last" + Account › Recent changes. ✅ **Fixed 24 Dec 2026, batch 52** (UX-E-15): quick stars join one Undo ("3 starred · Undo all"), restored rows flash. | filter_v6.js:112-128 |
| E-26 | Saved Spots · add · AI | Low | Pull-to-refresh: touch only, no in-flight guard (parallel syncs), indicator collapses at once (no progress in the list), failure only changes hub text, non-array response is silent. ✅ **Fixed 23 Dec 2026, batch 33** (UX-E-18): Refresh button, "Release to refresh" at 70 px, spinner held until the result. | aap.js:277-312, 515-574 |
| E-27 | Saved Spots · add · AI | Low | Accessibility: row `aria-label` hides visited/distance/opening/booking info; main FAB has no label/`aria-expanded`; invisible satellites remain focusable; both modals lack `role=dialog`, focus trap and Escape; add-spot labels not associated; AI Submit only … ✅ **Fixed 17–18 Dec 2026** (batch 3 + change 10): FAB label/state, inert satellites, and row labels now include visited, distance and opening info. ◐ **Part fixed 18 Dec 2026, batch 11** (UX-E-10): both add-sheet close buttons are neutral, 44 px hit area, labelled "Close". ✅ **Fixed 21 Dec 2026, batch 21** (UX-E-12): quick chips 44 px hit area, whole 40 px sort pill opens the picker. ✅ **Fixed 23 Dec 2026, batch 33** (UX-E-23): aria-disabled Submit, inline "Paste a link or describe a place first.". ✅ **Fixed 23 Dec 2026, batch 40** (UX-E-11): Add a spot and AI Assist are V6 sheets with dialog name, focus in and back to +, Escape/Back/drag/backdrop close. ◐ **Part fixed 23 Dec 2026, batch 41** (UX-E-25): the Add a spot star is a named role=switch; row labels and FAB name are other items. | spots_v6.js:270; index.html:1286-1308, 1310-1353, 1366-1420; style.css:859-860; aap.js:1170-1171 |
| E-28 | Saved Spots · add · AI | Low | Server history logs "Unknown Explorer" for status changes and adds — client never sends `user`. | aap.js:602, 625-635, 915, 964; gs.txt:455 |
| E-29 | Saved Spots · add · AI | Low | No locking on id generation; manual add uses the mapped `id` column, AI write uses column A — concurrent or mixed adds can collide. | gs.txt:605-616, 754-762 |
| E-30 | Saved Spots · add · AI | Low | Performance: each star tap rebuilds the whole list, all map markers and the itinerary dashboard; `areas()` is O(n²); hours parsed per row per render; no virtualisation. Fine at ~hundreds, Unverified at thousands. | aap.js:590-596; spots_v6.js:103, 112, 199-254, 210 |
| E-31 | Saved Spots · add · AI | Low | Dead code / confusion: `ai_assist.js` is an Apps Script file but precached by the SW; legacy `renderList`, `renderListAnimated`, `updateLiveDistancesUI` and the note long-press overlay are unreachable from the V6 list; `lastSig` unused. | sw.js:30; ai_assist.js:1-53; aap.js:219-269, 6375, 6449, 6604, 6698; spots_v6.js:51 |
| E-32 | Saved Spots · add · AI | Low | Deleting the trip referenced by the day filter also empties the city filter silently (already noted in BACKLOG). | aap.js:6285-6295; BACKLOG.md:125 |
| I-12 | Itinerary | Low | **Undo after deleting a trip re-uploads it to the cloud only.** • The global snack outlives navigation and deletion. • `restore()` → `syncV6` posts the detached object; local stays deleted; the next load brings it back. ◐ **Part fixed 23 Dec 2026, batch 37** (UX-F-03): Undo history is per profile and last in, first out; trip-delete Undo path unchanged. ✅ **Fixed 23 Dec 2026, batch 40** (UX-F-27): Undo inside the window cancels the queued delete (nothing sent); Undo/Restore after it was sent restores locally and re-uploads. | filter_v6.js:111-128; itin_tab_v6.js:76, 134-145 |
| I-14 | Itinerary | Low | **The trip card "Up next" can be a skipped stop.** The filter only checks `isDone`. ✅ **Fixed 21 Dec 2026, batch 22** (UX-F-31): "Up next" skips skipped stops; a gap day says "Between days · next is Day N". ✅ **Fixed 24 Dec 2026, batch 47** (UX-F-31): trip card count leaves out skipped stops ("3 of 6 done · 2 skipped", was "3 of 8 done"). | itin_tab_v6.js:89-90 |
| I-16 | Itinerary | Low | **The recalc error path is incomplete.** • It restores `days` but not banners or plan notes. • It does not save or sync the restored days. ✅ **Fixed 23 Dec 2026, batch 43** (UX-F-02): the engine runs on a copy first, so an error changes nothing ("Your trip was not changed"). | planner_v6.js:886-890 |
| I-17 | Itinerary | Low | **The day weather badge can show another date's forecast** when the day is outside the forecast window (for example, a trip in 2 months shows this week's weather). ✅ **Fixed 21 Dec 2026, batch 22** (UX-F-31): the legacy trip weather strip also says "No forecast yet" outside the forecast window (day badge fixed in batch 20). | itinerary.js:2148-2151 |
| I-19 | Itinerary | Low | **Star sends `toggle_priority` with an invalid rowid** for shared/deleted stops. The mirror to `travelSpots` uses strict `===` on rowid, so it can miss on a type mismatch. | itinerary.js:3409, 3422 |
| I-20 | Itinerary | Low | **With the same rowid twice on one day, the stop sheet always edits the first one.** | itin_tab_v6.js:832 |
| I-21 | Itinerary | Low | **"Undo on every change" is not true.** Pin, clearing a booked time, day name/note and Add-as-day-trip have no undo. ◐ **Part fixed 23 Dec 2026, batch 37** (UX-F-03): every itinerary Undo kept in a 5-entry history, 8–10 s; pin / booking / day note Undo not added. ✅ **Fixed 24 Dec 2026, batch 46** (UX-F-17): pin, booking clear, day name/note and "Add as day" have Undo on the shared undo service. | itin_tab_v6.js:882-893, 649-651; planner_v6.js:919-928 |
| I-22 | Itinerary | Low | **Legs with unknown coordinates show "15 min by train or car".** ✅ **Fixed 24 Dec 2026, batch 45** (UX-F-24): unknown legs read "~15 min · no location" (warning colour, dashed icon, Fix → Add location); 3+ → one banner. | planner_v6.js:58; itin_tab_v6.js:453-454 |
| I-23 | Itinerary | Low | **`.ics` details.** • Lines are folded by JS character count, not octets (non-ASCII names break the 75-octet rule). • No TZID: events float in the device's timezone. ◐ **Part fixed 21 Dec 2026, batch 22** (UX-F-26, UX-F-38): `.ics` leaves out confirmation codes and ticket links by default and has fewer alarms; line folding and floating times remain. | itin_tab_v6.js:1104, 1085 |
| I-24 | Itinerary | Low | **Route waypoint limit assumes 9 waypoints.** Maps URLs on mobile browsers reportedly allow fewer (**Unverified**, external limit). | itin_tab_v6.js:1066-1077 |
| I-25 | Itinerary | Low | **`addSuggestedDaysToTrip` does not update `config.dates`.** Other paths do (`addDay`, `removeDay`, `addDayTrip`). | itinerary.js:4217-4222; itin_tab_v6.js:631 |
| I-26 | Itinerary | Low | **"My location" with GPS off is sent to Nominatim as the literal text.** It may resolve to an unrelated place within 80 km (**Unverified** result). | planner_v6.js:270-285 |
| I-28 | Itinerary | Low | **The phone back button leaves the app** instead of closing a sheet or trip. There is no `pushState`/`popstate` in the codebase (still open in BACKLOG 13). ✅ **Fixed 17 Dec 2026** (see `UX_CHANGELOG.md`). | grep: no `pushState` in *.js |
| I-29 | Itinerary | Low | **Trip form validation quirks.** • A blank title takes the placeholder ("Paris in December"), which can give "You already have a trip with this name" for a name the user never typed. • "Plan again" closes without confirm because dates are empty. | trip_form_v6.js:248-250, 102 |
| I-30 | Itinerary | Low | **Duplicate trip quirks.** • The copy keeps the same dates (a duplicated past trip is past). • `_pinned` is kept, so stops show "Fixed" with no booking. • Title uniqueness is case-sensitive here but case-insensitive in the form. | trip_form_v6.js:444-446, 250 |
| I-31 | Itinerary | Low | **The overview's entry-fee total ignores every currency except the first.** ✅ **Fixed 24 Dec 2026, batch 47** (UX-F-32): overview lists every currency ("≈ €37 + £42"), 3+ are converted to one currency, "Partial: CHF 25 not converted" when a rate is missing; caption says meals and unpriced stops are excluded. | itin_tab_v6.js:565-566, 575 |
| I-32 | Itinerary | Low | **Re-plan Undo does not bring back the recalc undo state.** It restores title, city, days, config and notes; the recalc snapshots stay cleared. | trip_form_v6.js:371-378 |
| I-33 | Itinerary | Low | **Preview race.** Going Back and Next quickly can let an older `runPreview` overwrite a newer one (the guard only checks `step === 3`). | trip_form_v6.js:342-361 |
| I-34 | Itinerary | Low | **Unclear share-link failures.** • Invalid characters after `#trip=` are silently ignored. • A browser without `DecompressionStream` shows "link looks incomplete" (misleading). ◐ **Part fixed 24 Dec 2026, batch 45** (UX-F-24): links over 6000 characters get a snackbar with "Send as text"; invalid-link handling unchanged. ◐ **Part fixed 24 Dec 2026, batch 56** (UX-F-13): "This link looks incomplete" and "This browser can't open shared trips" (with Copy link) are separate; the viewer works with no profile. | itin_tab_v6.js:1203, 1148, 1207 |
| I-35 | Itinerary | Low | **"Add to trip" from the map:** • offers past days of an ongoing trip • disables every day if the spot is anywhere in the trip • doesn't refresh an open trip view. ✅ **Fixed 21 Dec 2026, batch 22** (UX-F-34): only today and later days are offered; a spot already in the trip shows one "Already on Day N" line; no trip for the city offers "New trip in <city>". | itin_tab_v6.js:1004-1010, 989 |
| I-37 | Itinerary | Low | **Trips-list "Show all" clears the global city filter**, which also changes the Map and Spots tabs. ✅ **Fixed 24 Dec 2026, batch 44** (UX-F-20): "Show trips in all cities" uses a list-only override; the map and spots city filter is untouched. | itin_tab_v6.js:315 |
| I-38 | Itinerary | Low | **Conflict resolution trusts device clocks.** `updatedAt` is client `Date.now()`, so a skewed clock picks the wrong winner. ◐ **Part fixed 24 Dec 2026, batch 56** (UX-F-35): the note shows both devices' times so a skewed clock is visible; Keep mine is never older than the copy it replaces. | itin_tab_v6.js:135, 174-175 |
| I-39 | Itinerary | Low | **Small display inconsistencies.** • The day time-span chip uses `T[0]` even if it is skipped. • The gap-day badge "Day N of M" shows the next day's number. ◐ **Part fixed 21 Dec 2026, batch 22** (UX-F-31): the day time-span chip ignores skipped stops; the other inconsistencies remain. | itin_tab_v6.js:421, 92 |
| I-40 | Itinerary | Low | **Dead code still loaded.** • Legacy creation drawer + `generateV6`, `decorateTimeline`, legacy renderers. • `openSpotContextMenuAt` / `deferActivityToLastDay` are not reachable from the V6 UI (**Unverified**). • This makes wrapper chains fragile. | planner_v6.js:636-696, 934-975; itinerary.js:2783, 4096-4193 |

**Cross-area duplicates (same root cause, fix once):** B-2 ≙ D-O1 sky-overlay tap blocking; A-04 ≙ BACKLOG §13 GPS dialog; A-01 ≙ Part F §10 reminders (never run); C-03 ≙ Part F deleting the trip used by the map day filter; E-2 and F sync items both stem from `no-cors` writes with no confirmation.

---

<a id="part-a"></a>
## Part A — App shell, account, settings, sync, GPS, notifications, feedback components


_Read-only audit of the code in `V5_Broken/untitled folder/` (static code reading; nothing was run). Every claim cites `file:line`. Anything not confirmed in code is marked **Unverified**. Sections: 1 Boot · 2 Landing · 3 Profile · 4 Bottom nav · 5 Header/hub · 6 Settings · 7 Tasks · 8 Sync · 9 GPS · 10 Notifications · 11 Feedback components · 12 Holiday notifier · 13 Cross-screen flows · 14 Issues · 15 Suggestions._

Script load order (index.html:2197, 2830–2839): `aap.js` → (inline markup) → `smart_search.js` → `map.js` → `itinerary.js` → `ui_v6.js` → `filter_v6.js` → `itin_map_v6.js` → `planner_v6.js` → `itin_tab_v6.js` → `spots_v6.js` → `trip_form_v6.js`. The last script to reassign a `window[name]` wins.

> **Key finding up front:** `notification.js` and `ai_assist.js` are **not loaded by index.html** (no `<script>` tag; only pre-cached by sw.js:29–30). All notification flows (proximity, schedule reminders, tardiness) are therefore dead code at runtime. See Issues A-01.

Wrapper chain notes (verified): `ui_v6.js` `after(name, fn)` reassigns `window[name]` (ui_v6.js:401-411). All V6 `init/hook` functions run on `DOMContentLoaded` in script order (ui_v6.js:818, itin_tab_v6.js:1348, trip_form_v6.js:490), i.e. **before** `window.onload` in aap.js:7703 — so every boot-time call already goes through the wrappers. Effective chains in this area:
- `switchMasterMenuDashboardTab`: aap.js:649 → ui_v6 `after` (sync body class, chips, close hub; ui_v6.js:778) → itin_map_v6 wrapper (day bar/off-screen chips; itin_map_v6.js:523-526) → itin_tab_v6 trip-focus wrapper (itin_tab_v6.js:1272-1275).
- `showFormErrorSpeechBubble`: itinerary.js:4389 is **replaced** by trip_form_v6.js:466 (toast for success, `v6Alert` otherwise).
- `syncData`, `toggleProfileDrawer`, `_fillUserDropdowns`, `resetUserModalForm`, `_showGpsErrorModal`, `openSettingsResultModal`, `updateCloudAction`, `plotDynamicMarkersOnCanvasMap`, `toggleFabMenu`: post-hooks only (ui_v6.js:683-787); original logic runs first.
- `loadUserItineraries`: itinerary.js:426 wrapped by itin_tab_v6.js:1300-1309 (merge with pending offline edits).

---

### 1. Boot / launch

#### 1.1 Launch loader `#mapCanvasWarmupLoader.v6-launch`
Markup index.html:57-62 (fixed, z-index 99999, `pointer-events:all`, `role="status" aria-live="polite"`); styles style.css:2314-2321 (indeterminate bar `v6Indet`, reduced-motion fallback at 2321).

| Element | Action | Result | Code |
|---|---|---|---|
| Logo / "Save2Go" / bar / "Loading your map…" | none (non-interactive, blocks all touches) | Static text; status text is never updated | index.html:57-62 |
| Dismiss (tile load) | automatic | Tile layer `load` → 350 ms settle → fade 0.5 s → `display:none` | map.js:432-453 |
| Dismiss (3 s cap) | automatic | Same fade even if tiles not loaded | map.js:453 |
| Dismiss (10 s safety net) | automatic | Fade 0.45 s if still visible | aap.js:7752-7761 |
| Dismiss on resume | `visibilitychange` → visible | Instantly hidden if still present | aap.js:7767-7775 |

**Boot sequence (window.onload, aap.js:7703-7912)** — numbered happy path:
1. Parse-time globals: `currentUser` from `compass_user`, device id (`compass_device_id`, generated `DEV-XXXXX` if missing), cached spots from `compass_cache` (aap.js:53-56, 213-216).
2. `populateUserDropdown()` — paint users from `compass_registered_users`, then GET `?action=get_users` in background (aap.js:7716, 329-357).
3. FX cache migration (`compass_fx_cache_v2`), home currency, weather/currency pill visibility + Settings toggles, 30-min weather refresh (aap.js:7720-7730).
4. About text: `meta-id`, `meta-hardware` (UA-guessed model), `meta-version` = `APP_VERSION` "v6.0.0" (aap.js:1, 7732-7735).
5. `initLeafletMapEngineCanvas()` (map.js:356) — map at last saved view; loader dismiss timers start here (map.js:432-453).
6. GPS auto-start with camera pre-locked (aap.js:7744-7748) → browser permission prompt on first visit.
7. 10 s loader safety net registered (aap.js:7752).
8. Resume handler: hide loader, `invalidateSize`, restart GPS if it was live and the watch stalled (aap.js:7767-7786).
9. Pull-to-refresh wiring (aap.js:7788, 272-313), tray flip buttons, backdrops (aap.js:7790-7819).
10. If cached spots exist → default city filters, list, tasks badge, markers, itinerary dashboard (aap.js:7821-7841).
11. No user → show landing `#userModal` + reset form (aap.js:7843-7845); user → `initializeSessionDashboard()` (aap.js:7846-7847, 505-513): `syncData(true)`, network HUD, greeting, HUD cycle, `initSmartSearch()`.
12. Global outside-click handler: closes legacy dropdowns, map style deck, Settings, Profile and Tasks sheets when tapping outside their bodies (aap.js:7849-7911).
13. V6 layer (already initialised at DOMContentLoaded) re-renders at 600/1500/3500 ms and retries the weather pill at 5/15/45 s then every 2 min (ui_v6.js:804-815).

**States / edge cases**
- Offline with warm SW cache: shell + CDN scripts served from cache (sw.js:120-160); tiles are network-only (sw.js Rule 5, 159-160) → grey map; loader leaves after 3 s; `syncData` fails → "Offline Mode" (aap.js:566-567); spots from `compass_cache`.
- Leaflet failed to load (offline first visit on localhost without SW, CDN outage): `initLeafletMapEngineCanvas` calls `L.map` with no guard (map.js:363) → exception aborts `window.onload` at aap.js:7737 **before** the 10 s safety net is registered (aap.js:7752) and before the landing/session code (7843) → loader can stay up forever (map.js:453 timer also never registered). Issue A-03. (Runtime Unverified; code path is clear.)
- Logged-out first launch: loader fades over the landing (both z ≥ 9999; landing appears underneath) — the landing is visible after ≤3 s.
- Text "Loading your map…" never changes to reflect sync/GPS/offline (index.html:61).

#### 1.2 Service worker, cache versioning, localhost
| Behaviour | Detail | Code |
|---|---|---|
| Localhost / 127.0.0.1 / [::1] without `?sw=1` | Unregisters all SWs and deletes **all** Cache Storage on every load; SW never registered | index.html:24-29 |
| `?sw=1` on localhost, or any other host | `navigator.serviceWorker.register('sw.js')` | index.html:30-31 |
| Update reload | `controllerchange` → `location.reload()` once (`_swRefreshing` guard) | index.html:42-47 |
| Version | `CACHE_VERSION = 'save2go-v5-r37'` → `-shell` and `-cdn` caches | sw.js:13-15 |
| Install | Precache 20 shell assets with `cache:'reload'`; failure swallowed; `skipWaiting()` | sw.js:23-43, 66-79 |
| Activate | Delete every cache not matching current names; `clients.claim()` | sw.js:85-98 |
| Fetch: non-GET | Network only | sw.js:110-113 |
| Fetch: API/weather/geocode/OSRM/FX hosts | Network only (no offline fallback) | sw.js:46-60, 116-119 |
| Fetch: tailwind/unpkg/cdnjs/djlorenz | Cache-first, stored on first success | sw.js:122-138 |
| Fetch: same-origin | Cache-first + background refresh (stale-while-revalidate) | sw.js:141-157 |
| Fetch: everything else (map tiles, Nager.Date, LanguageTool, etc.) | Plain network | sw.js:160 |

Notes: `notification.js` and `ai_assist.js` are precached (sw.js:29-30) but never loaded by the page. The SW has no `notificationclick`/`push` handlers (the snippet lives commented-out in notification.js:977-1035). Stale-while-revalidate means a deploy is only picked up on the **second** load unless `CACHE_VERSION` is bumped (BACKLOG convention). Edge: the `controllerchange` guard checks the **new** controller, which is non-null after `clients.claim()`, so the first-ever install also reloads the page (Issue A-02).

#### 1.3 Manifest / install
manifest.json: `id "./"`, `start_url "./"`, `scope "./"`, `display standalone`, dark `background_color`/`theme_color` `#0b0f17`, icons 192/512 `any` + 512 `maskable` (same file) (manifest.json:1-31). index.html adds `apple-touch-icon`, `apple-mobile-web-app-capable`, `black-translucent` status bar, `theme-color` (index.html:13-20).
- Install flow: browser-native only. No `beforeinstallprompt` / `appinstalled` handling anywhere (grep: none) → no in-app "Install" affordance.
- Installed app on localhost opens `./` (no `?sw=1`) → SW is unregistered on launch (index.html:24-29) — installed dev build is never offline-capable.
- Maskable icon reuses the "any" artwork; safe-zone padding Unverified.
- Viewport disables zoom (`maximum-scale=1.0, user-scalable=no`, index.html:5) — accessibility concern (A-30).

#### 1.4 Offline behaviour (shell level)
1. Connectivity indicators: `updateNetworkStatusHUD` sets the (hidden) legacy dot + `syncText` "Synced Live Data"/"Offline Mode" (aap.js:6961-6974); the V6 avatar dot copies the legacy dot colour (ui_v6.js:95-108, observer 790-793).
2. `setupNetworkListeners()` (aap.js:6956-6959) is **never called** → no automatic update of the indicator/avatar dot on `online`/`offline` events; only the legacy greeting dot listens (aap.js:7016-7017). Indicator refreshes only after a sync attempt. Issue A-06.
3. Sync while offline → `fetch` rejects → "Offline Mode"; V6 toast "Couldn't sync. You're offline, showing saved data." (ui_v6.js:170-173).
4. Itinerary edits offline are queued in `v6_itin_pending_<user>` and flushed on `online` and 4 s after boot (itin_tab_v6.js:110-163, 1337, 1342).
5. No automatic re-sync of spots on reconnect or on resume (no listener; Unverified for other files — grep shows none).

---

### 2. Landing — choose / create profile (`#userModal.v6-landing`)

Reached: boot with no `compass_user` (aap.js:7843-7845) or after Log out (page reload after `localStorage.clear()`, aap.js:7693-7697). Markup index.html:1828-1855 (`role="dialog" aria-label="Choose your profile"`, z 9999). No password / authentication of any kind — profiles are display names only.

| Element | Action | Result | Code |
|---|---|---|---|
| "Continue as" list `#v6LandingProfiles` (rows with initials + name + chevron) | Tap row | Sets hidden `#user-dropdown-select` to that name (adds option if missing), clears new-name field, row shows spinner (`is-busy`), calls `handleInitialLoginSubmit()` → existing-user path | ui_v6.js:542-565, 751; aap.js:394-417 |
| "Continue as" section + "or" divider | auto | Hidden when the users list is empty | ui_v6.js:547-548 |
| Hidden `<select id="user-dropdown-select">` | (legacy) | Filled by `_fillUserDropdowns`; `onchange` → `handleLandingDropdownChange` (not reachable in V6, `aria-hidden`, `tabindex=-1`) | index.html:1840; aap.js:317-327, 464-478 |
| "Your name" input `#customUsernameInput` | Type | `validateLandingRegisterInput()`: <3 chars → "Use at least 3 characters"; case-insensitive duplicate of a known profile → "That name is taken. Pick it above or try another."; else button enabled | index.html:1846-1849; aap.js:423-461 |
| Same input | Enter | Submits only if button enabled | index.html:1848 |
| "Create profile" `#beginSessionBtn` | Tap | New-registration path (below) | index.html:1852; aap.js:367-393 |

**Flow 2.A — Continue as existing profile (happy path)**
1. Users painted from cache instantly, refreshed from `get_users` (aap.js:333-347); V6 list re-rendered after every `_fillUserDropdowns` (ui_v6.js:752).
2. Tap a row → `compass_itin_sync_<slug>` set to `syncing` if absent (aap.js:403-407) → `compass_user` saved, `currentUser` set, landing hidden, `initializeSessionDashboard()` (aap.js:414-417).
3. Session starts: `syncData(true)` → spots + this user's itineraries (aap.js:506, 515-574).

**Flow 2.B — Create profile**
1. Type ≥3 chars, unique → button enabled (aap.js:452-460).
2. Tap "Create profile" → POST `register_new_user` (`mode:'cors'`, response not read) (aap.js:373-378).
3. On fetch success: name pushed to `registeredUsersList` + cache (aap.js:380-381). On failure: logged, session continues locally (aap.js:382-385).
4. `compass_itin_sync_<slug>` = `done` so the empty Itinerary tab shows immediately (aap.js:391-392); then same as 2.A step 2.

**States / edge cases**
- Loading: no spinner while `get_users` is in flight; list simply appears/changes (aap.js:340-347).
- Server error & empty cache: legacy select shows "Server Error" (aap.js:351-354) but it is hidden in V6 → user only sees the create form; nothing explains that existing profiles could not be loaded (Issue A-10).
- Offline registration: POST rejects → name not added to the local list and never re-sent → profile exists only on this device (aap.js:379-385) (Issue A-11).
- Duplicate check relies on the client list; with an empty/failed list, a user can "create" a name that already exists on the server (server silently dedupes — google_sheet_appscript.gs.txt:487-500, deployed version Unverified) and is then signed into that existing profile.
- Double tap / Enter + tap on "Create profile": no in-flight guard or busy state; the first await does not update `registeredUsersList` until the POST resolves, so a second tap passes the dup check and runs a second registration + second `initializeSessionDashboard()` (two concurrent `syncData`) (aap.js:359-418) (Issue A-09).
- Tapping a "Continue as" row is effectively synchronous (no awaits on that path) so double taps are harmless; the `is-busy` spinner is never cleared but the landing is hidden immediately (ui_v6.js:562-564).
- `get_users` returning a non-array (e.g. a GAS error object) is stored as-is into `registeredUsersList` (aap.js:343-346) → `.some()` in validation throws (Issue A-12, Unverified at runtime).
- Names are inserted unescaped into `<option>` HTML (aap.js:318-319) — a name containing `"`/`<` breaks the option or injects markup (V6 rows are escaped, ui_v6.js:549-553) (Issue A-13).
- Accessibility: landing has `role="dialog"` but no `aria-modal`, no initial focus; rows are buttons with `role="listitem"` (overrides button semantics) (index.html:1828, ui_v6.js:550).

---

### 3. Profile sheet (`#profileDrawer`)

Reached: Avatar → hub → "Profile" row (ui_v6.js:139); legacy greeting capsule (hidden in V6, index.html:159). Closed by X, tap outside the sheet body (aap.js:7889-7901), or by opening Settings/Tasks (aap.js:6764-6772, 8363-8371). No Escape handling. Opening runs `toggleProfileDrawer(true)` (aap.js:6934-6954) then V6 `renderProfile()` + collapse rename (ui_v6.js:683-686). Sheet animates up (`v6SheetUp` 0.28 s, style.css:1960-1976); closing is instant (`display:none`).

| Element | Action | Result | Code |
|---|---|---|---|
| X "Close profile" | Tap | Hides sheet | index.html:1531 |
| Identity row: initials, name ("Guest" if none), "Active on this device" | — | From `currentUser` | index.html:1535-1537; ui_v6.js:419-422 |
| Pencil `#v6RenameToggle` (`aria-expanded`) | Tap | Toggles rename panel, focuses field after 50 ms; closing resets validation | index.html:1538; ui_v6.js:441-448 |
| "New name" `#settingsRenameField` | Type | `validateProfileRenameInput()`: empty → disabled; <3 → "Use at least 3 characters"; matches any known profile → "That's already your name" / "Name already taken by another profile"; else Save enabled | aap.js:7529-7570 |
| Cancel (rename) | Tap | Collapse + reset | index.html:1546 |
| Save `#profileRenameSubmitBtn` | Tap | Rename confirm dialog (Flow 3.B) | index.html:1547; aap.js:7586-7672 |
| "Switch profile" list `#v6ProfileList` (`role=radiogroup`, rows `role=radio aria-checked`) | Tap other profile | `switchTo(user)` → sets hidden `#settingsSwitchUserDropdown` → `switchUserSessionViaSettings()` (Flow 3.A) | ui_v6.js:423-440, 682 |
| Same list | Tap current profile | Ignored (`user === current` guard) | ui_v6.js:434 |
| Empty list | — | "No other profiles yet." | ui_v6.js:431 |
| "Log out" (danger row) | Tap | `v6Logout()` → confirm (Flow 3.C) | index.html:1562; ui_v6.js:449-454 |

**Flow 3.A — Switch profile**
1. Tap profile → confirm modal "Switch to X?" / "You'll see X's itineraries. Saved spots stay the same." / "Switch profile" (aap.js:7484-7491).
2. Confirm → `compass_user`, `currentUser` updated; greeting refreshed; `savedItineraries` replaced from `compass_itins_<slug>`; `activeItineraryId` null, day tracker 0; dashboard re-rendered (aap.js:7492-7512).
3. Profile sheet closes; result modal "Session switched" (sentence-cased by ui_v6.js:706, 474-479); background `loadUserItineraries()` (aap.js:7514-7522).
4. Cancel / X / tap backdrop → back to Profile sheet (`cancelCallback`, aap.js:7491, 7235-7248).
- Not reset on switch: smart-search filters (`initSmartSearch` is not re-run, smart_search.js:425; active custom-filter chips of the previous user remain until reload), the map itinerary-day filter (`activeItineraryFilter`, `compass_itinerary_filter`), spot filters, tasks state (device-wide keys `save2go_tasks_*`, aap.js:8241-8242). Issue A-15.
- Spots are global (one sheet for everyone): `syncData` GET has no user parameter (aap.js:527).

**Flow 3.B — Rename profile**
1. Open panel, type valid name, Save → confirm "Rename profile?" / `"old" will become "new" on every device.` (aap.js:7598-7607).
2. Confirm → loading state ("Updating Profile Name" + animated dots; X disabled; aap.js:7276-7301) → POST `rename_user` (aap.js:7612-7621). **Errors are swallowed** (aap.js:7622-7624; BACKLOG #3).
3. Local update always happens: `compass_user`, list entry replaced, both dropdowns refilled, `compass_itins_<old>` → `<new>`, sync key reset to `syncing` (aap.js:7627-7663).
4. Sheet closes, `loadUserItineraries()`, result "Profile updated" (aap.js:7665-7669).
- Server side (repo copy) only renames the RegisteredUsers row; ItineraryVault rows stay under the old name (google_sheet_appscript.gs.txt:512-555) → cloud itineraries of the old name are orphaned; other devices still signed in as the old name keep using it. "on every device" is not true (Issue A-16).
- Not migrated: `v6_itin_pending_<old>` (offline queue, itin_tab_v6.js:110) and smart-search per-user keys (smart_search.js:392-400) → queued edits and saved AI filters are lost after rename (Issue A-17).
- `oldName === newName` (exact case) → info "No Change" (aap.js:7593-7596) — unreachable in practice because validation already blocks it.
- Case-only rename ("raj" → "Raj") is blocked as "That's already your name" (aap.js:7556-7561).

**Flow 3.C — Log out** *(changed 17 Dec 2026, see `UX_CHANGELOG.md` change 9)*
1. Tap "Log out" → confirm "Log out of <name>?" / "Nothing is deleted. Your trips stay on this phone and in the cloud. Pick <name> again to continue." (with unsynced changes: "Your N unsynced trip changes stay on this phone and will sync when you pick <name> again."). Button: **Log out** (violet) / Cancel (aap.js `clearDeviceSessionAndLogout`).
2. Confirm → `_s2gLogoutProfileOnly()` removes only `compass_user` and `compass_itinerary_filter` → `location.reload()` → landing (profile list).
- Kept: cached spots, every profile's trips and saved searches, queued offline itinerary edits `v6_itin_pending_*` (they sync on the next sign-in of that profile), settings, device id, caches, AI Assist draft.

**Flow 3.D — Remove data from this phone** (Settings › Danger zone, new 17 Dec 2026)
1. Tap the row → `removeDataFromThisDevice()`. No unsynced changes: "Remove data from this phone?" (lists what is deleted, for every profile; cloud data not affected) → **Remove data** / Cancel.
2. With unsynced changes: "Remove data with unsynced changes?" + count → **Sync, then remove** (sends the queue; removes only if it empties, else explains) / **Remove anyway** / **Keep data**. Offline or only another profile's changes: **Remove anyway** / **Keep data** with the reason.
3. Remove → `localStorage.clear()` except `compass_registered_users` → reload → landing (old Log out behaviour).
- Cancel / X / backdrop: from Log out → Profile sheet re-opens (ui_v6.js `v6Logout`); from Remove data → Settings re-opens (default cancel target).

---

### 4. Bottom navigation (`#masterGlobalNavigationBarDeck`)

Markup index.html:1110-1120 (fixed bottom, 76 px, z 490). Three buttons call `switchMasterMenuDashboardTab('map'|'list'|'itinerary')`.

| Tab | Label / icon | View | Code |
|---|---|---|---|
| Map | "Map", location-dot | `#view-map` (full-bleed) | index.html:1111-1113 |
| Saved Spots | "Saved Spots", folder | `#view-list` | index.html:1114-1116 |
| Itinerary | "Itinerary", calendar-days | `#view-itinerary` | index.html:1117-1119 |

**Side effects of `switchMasterMenuDashboardTab(target)` (aap.js:649-724) + wrappers**
1. Always (even when re-tapping the active tab): kill speech bubble, dismiss map spot card, close filter sheet (aap.js:650-652); V6: close hub, re-sync `body.v6-tab-*`, re-render chips (ui_v6.js:778); itin_map day bar refresh (itin_map_v6.js:525); trip-focus class (itin_tab_v6.js:1267-1275).
2. Same tab → return (aap.js:654).
3. Button styles swapped (legacy classes: active = pink, scale 110 %; inactive = 50 % opacity — since 17 Dec 2026 V6 CSS renders equal-width ≥49 px tabs, inactive `#8c95a8` ~6.1:1, active `#a89cf8` + weight 600 + top bar, `aria-current="page"` set by ui_v6.js `syncBodyTab`) and `.active-view` moved (aap.js:656-662); view cross-fade 0.2 s via opacity/visibility (style.css:103-119).
4. Itinerary: star toggle enabled, legacy type filter dimmed, master list shown and detail view **hidden** (re-entering the tab always returns to the trips list), dashboard re-rendered (aap.js:668-683).
5. Map/List: star + type enabled, header counters updated (aap.js:684-689).
6. List with pending GPS re-sort → animated re-render (aap.js:691-699).
7. Map: after 50 ms `invalidateSize`, restore saved view from `compass_map_state_*` (or GPS at zoom 18), nearby-hidden-spots check, weather pill refresh, holiday notifier (aap.js:701-718).
8. Leaving Map: close hidden-pins drawer + HUD (aap.js:720-723).
- Accessibility: no `aria-current`/`aria-selected`, no `role=tablist`; icon + text labels present (index.html:1111-1119).
- Rapid switching: the 50 ms map timeout still runs after you leave the map; harmless (holiday notifier re-checks the tab, aap.js:8157; views use `visibility:hidden`).
- Pull-to-refresh only exists on the Saved Spots list container (aap.js:273).

---

### 5. V6 header (`#v6Header` in `#masterGlobalControlHeaderDeck`)

Markup index.html:107-125. The legacy header row (title, sync/GPS cycling slot, greeting capsule, sync, tasks, settings buttons, star/filter capsule) stays in the DOM but is hidden (style.css:1651 `#masterGlobalControlHeaderDeck > .v6-legacy { display:none }`); V6 mirrors it via MutationObservers (ui_v6.js:790-793). On the Map tab the header is transparent with pointer-events only on V6 controls (style.css:1658-1666). Inside an open trip ("trip focus") the whole header deck is hidden (style.css:3048; itin_tab_v6.js:1267-1271) → avatar/hub not reachable there.

#### 5.1 Search bar (routing only)
| Element | Action | Result | Code |
|---|---|---|---|
| `#v6SearchInput` (`type=search`, `enterkeyhint=search`) | Type | Mode hint: ≥4 words or ending "?" → "Ask AI" (wand), else "Search" (arrow) | ui_v6.js:49-60, 663 |
| Same | Enter | `submitSearch()`: empty → nothing; `v6FilterSearch(q,'ai'|'keyword')` (filter_v6.js:413-416: keyword applies directly, AI opens filter sheet); fallback to legacy `submitSmartSearch` / `submitKeywordSearch`; then clears input, blurs, re-renders chips after 120 ms | ui_v6.js:61-85, 664 |
| `#v6SearchMode` | — | `aria-hidden`; no clickable submit button (keyboard-only submit) | index.html:115 |
- Native clear (×) of `type=search` only resets text (no `search` event handler).
- Search runs from any tab; results apply to spot filters (internals: other auditor).

#### 5.2 Avatar button `#v6AvatarBtn`
| Part | Behaviour | Code |
|---|---|---|
| Initials `#v6AvatarInitials` | First letters of first two words of `currentUser`; "?" when none | ui_v6.js:90-94, 102 |
| Status dot `#v6AvatarDot` | Copies computed colour of legacy `#networkIndicator` (green online / amber offline), default `--v6-ok` | ui_v6.js:95-108 |
| Syncing ring | `body.v6-syncing` → amber pulsing dot + spinning accent ring (only during hub/Settings "Sync now") | style.css:1932-1937; ui_v6.js:162, 169 |
| Badge `#v6AvatarBadge` | Number from legacy `#tasksHudBadge`; "9+" above 9; hidden at 0 | ui_v6.js:120-124 |
| Tap | Toggle hub (`stopPropagation`) | ui_v6.js:667 |
- `aria-label="Account, sync, tasks and settings"`, `aria-haspopup="true"`; `aria-expanded` never set (index.html:117; ui_v6.js:129-130).

#### 5.3 Account hub popover `#v6Hub`
Markup index.html:1237-1263 (`role=menu`); style.css:1810-1820 (fixed top-right, z 991, pop-in 0.16 s). Opening refreshes all texts (ui_v6.js:129) and closes the FAB menu. Closes on: backdrop tap, avatar re-tap, Escape (ui_v6.js:668-670), any row tap (ui_v6.js:131-137), tab switch (ui_v6.js:778). Row actions run on the next tick so aap.js's outside-click listener cannot close the new sheet (ui_v6.js:133-136).

| Row | Sub-text (state) | Action | Code |
|---|---|---|---|
| Profile (initials + name, "View profile") | name or "Profile" | `toggleProfileDrawer(true)` | index.html:1239-1243; ui_v6.js:139 |
| Sync now | legacy `syncText` ("Synced Live Data" / "Checking cloud..." / "Offline Mode" / "Loading Cache..."), icon spins while syncing, dot = network colour | `runSync()` (§8) | index.html:1244-1248; ui_v6.js:110-112, 140 |
| Tasks ("Open tasks for your spots") | count pill (≤ "99+"), hidden at 0 | `toggleTasksDrawer(true)` | index.html:1249-1253; ui_v6.js:125-127, 141 |
| Location | "GPS active · Show me on the map" when live, else "<state> · Tap to turn on" | live → switch to Map + recenter after 120 ms; not live → `handleGpsBadgeClickAction` + toast "Turning on location…" | index.html:1254-1257; ui_v6.js:114-118, 143-154 |
| Settings ("Map, sync, about") | — | `toggleSettingsMenu(true)` | index.html:1258-1262; ui_v6.js:142 |
- Edge: GPS request already in flight → `handleGpsBadgeClickAction` returns silently (map.js:696) but the toast still says "Turning on location…" (ui_v6.js:151-152).
- Edge: avatar badge counts only Saved-spot tasks for the selected city; hub count is the same number with a higher cap (9+ vs 99+) (ui_v6.js:123, 126).
- A11y: no focus move into the menu, no arrow-key navigation, focus not returned to the avatar on close.

---

### 6. Settings sheet (`#settingsDrawer`)

Reached: hub → Settings (ui_v6.js:142); legacy gear (hidden). Closes: X, tap outside body (unless a settings sub-modal is open) (aap.js:7868-7887), opening Profile/Tasks. Markup index.html:1669-1743.

| Group / element | Action | Result | Persistence | Code |
|---|---|---|---|---|
| Map → "Weather on map" switch `#settingsWeatherToggle` (`aria-pressed`) | Tap | Flips `compass_show_weather_capsule`, shows/hides legacy widget → V6 info pill updates via observer; resets in-sheet "don't show" toggle when turning on | localStorage | index.html:1681; aap.js:5937-5946; ui_v6.js:281-292 |
| Map → "Currency on map" switch `#settingsCurrencyToggle` | Tap | Same for `compass_show_currency_capsule` | localStorage | index.html:1686; aap.js:5867-5876 |
| Map → "Map tiles" segmented Stadia / CARTO | Tap | `setMapTileProvider()`: CARTO without key → hint warning and falls back to Stadia; saves `save2go_tile_provider`, re-adds base layer | localStorage | index.html:1693-1697; map.js:514-529 |
| Data → "Sync now" | Tap | `v6Sync()` → `runSync()`; sub-text "Syncing…" + spinning icon while running | — | index.html:1703-1706; ui_v6.js:471, 709-714 |
| Data → About | — | `Version: v6.0.0 · Device ID: DEV-xxxxx` + guessed model | — | index.html:1707-1716; aap.js:7733-7735 |
| Danger → "Clear itinerary" | Tap | Confirm "Clear all itineraries?" → wipes local itineraries (Flow 6.A) | localStorage | index.html:1721-1724; aap.js:7438-7471 |
| Danger → "Delete online history" ("Admin password required") | Tap | Password modal (Flow 6.B) | server | index.html:1725-1728; aap.js:7674-7677 |
| Hidden tile-cache progress box | — | Legacy, not reachable | — | index.html:1731-1741 |

Notes: CARTO key is domain-restricted to the GitHub Pages host (map.js:471) → on localhost the CARTO button "succeeds" but tiles fail to load (Unverified runtime). The tile switch has no loading/error state.

**Flow 6.A — Clear itinerary**
1. Confirm (danger) → callback: legacy `itineraryItems` reset, `savedItineraries = []`, remove `compass_saved_itineraries` + `compass_itins_<slug>`, sync state `done`, close Settings, re-render, result "Itinerary cleared" (aap.js:7438-7469).
2. Cancel / X / backdrop → Settings re-opens (aap.js:7243-7246).
- Local only: no `sync_itinerary` delete is sent; the next `syncData` → `loadUserItineraries()` re-downloads every cloud itinerary (itinerary.js:455-468). Copy says "deleted. This can't be undone." / "wiped" while the row sub-text says "on this device" (Issue A-19). Pending queue and the map day filter are not cleared.

**Flow 6.B — Delete online history (admin)**
1. Modal "Admin password" with password field (focus after 120 ms), inline error, "Delete online history", Cancel, X (index.html:1775-1802; aap.js:7330-7337).
2. Blank → inline "Password cannot be blank." (aap.js:7359-7363).
3. Submit → button spinner "Deleting...", POST `purge_server_history` with `user` + `password` (aap.js:7365-7380).
4. Result: `success` → `syncData(true)` + "Logs purged"; `auth_failed` → "Access denied"; other → "Server error"; network/parse failure → "Connection failed" (aap.js:7383-7397). Settings closes in all cases.
- Backend (repo copy) also deletes **every RegisteredUsers row** (google_sheet_appscript.gs.txt:478-479) → all profiles disappear from every device's server list; UI never mentions this (Issue A-20).
- Wrong password closes the modal instead of showing the inline error → user must reopen and retype (aap.js:7383-7390) (A-21).
- No Enter-to-submit; no backdrop close; X/Cancel return to Settings (aap.js:7345-7349).

#### 6.1 Settings confirm / result modals (shared with Profile)
`#settingsConfirmModal` (z 2000; tap backdrop = cancel) index.html:1749-1770; `#settingsResultModal` (z 2001, OK only, no backdrop close) index.html:1807-1826.
| Element | Action | Result | Code |
|---|---|---|---|
| Action button | Tap | Sync path: close then callback. `showLoading` path: disable X + button, animated dots, await callback, then close | aap.js:7250-7272, 7276-7327 |
| X / Cancel / backdrop | Tap | Ignored while loading; else close and run `cancelCallback` or reopen Settings | aap.js:7235-7248 |
| Result OK | Tap | Close | aap.js:7431-7433 |
- No Escape support, no focus management; titles are sentence-cased for the result modal only (ui_v6.js:706).

---

### 7. Tasks sheet (`#tasksDrawer`)

Reached: hub → Tasks (ui_v6.js:141); legacy clipboard button (hidden). Opening resets to "Saved spots" tab + to-do filter and closes the spot panel (aap.js:8363-8382). Closes: X, tap outside `#tasksDrawerBody` (aap.js:7903-7910). Markup index.html:1576-1667.

| Element | Action | Result | Code |
|---|---|---|---|
| Title "Tasks · <city>" / "· All cities" (Saved tab only) | — | Scope label | aap.js:8445-8451 |
| Segmented "Saved spots" / "Itinerary" (`role=tab`, `aria-selected`) | Tap | Switch source list | index.html:1586-1589; aap.js:8385-8404 |
| Summary "N to do of M" | — | Pending vs total for the current tab | aap.js:8423-8428, 8552, 8626 |
| "Muted" / "Back to tasks" link | Tap | Toggle list between to-do and muted items | index.html:1593; aap.js:8394-8410 |
| Task row (name + urgency dot + label) | Tap / Enter | Opens the in-sheet spot panel (`tasksOpenTray`) | aap.js:8475-8501, 8676-8927 |
| Round check (`aria-pressed`) | Tap | Toggle "Booked" (`save2go_tasks_done_v1`) | aap.js:8489-8491, 8654-8659 |
| Bell / bell-slash | Tap | Mute / "Remind me again" (`save2go_tasks_muted_v1`) | aap.js:8497-8500, 8661-8666 |
| Spot panel: X / tap scrim | Tap | Spring-out close | index.html:1609-1611, 1623; aap.js:8929-8948 |
| Spot panel: "Show on map" / "No location" | Tap | Close Tasks, switch to Map, open spot card after 300 ms | aap.js:8786-8801, 8982-8999 |
| Spot panel: Open link / Tickets and booking | Tap | External link (`target=_blank`) | index.html:1632-1636; aap.js:8781-8807 |
| Spot panel: Star / Mark done | Tap | Updates row + `updateCloudAction` (no-cors POST), re-render list + panel; V6 polishes star state | aap.js:8951-8979; ui_v6.js:743-747 |
| Spot panel: Details › / back arrow | Tap | 3-D flip to back (description, booking, hours) | index.html:1640, 1646 |

**Lists**
- Saved spots: rows = selected city (or all), excluding visited (`status=done`) (aap.js:8436-8443); action from `_tasksComputeAction` (booking text parsing → urgency 3/2; else category + keyword scoring) (aap.js:8260-8360). Groups "Book now" (urgency 3), "Recommended", "Booked" (aap.js:8573-8582). Empty states: "No saved spots yet", "No action items found in your saved spots.", "All booked. Nothing left to do.", "Nothing muted." (aap.js:8533-8559).
- Itinerary: future days (`date >= today`, not suggested) of every trip, enriched with the full spot row by rowid then by name; grouped by trip title, sorted by date then urgency (aap.js:8586-8651). Empty: "No itineraries yet", "No upcoming itinerary items need action." Itinerary task keys are `itin:<id>:<rowid|name>` — independent of the Saved-tab key.

**Badge logic** — `initTasksBadge()` counts Saved-tab tasks not booked and not muted for the current scope (aap.js:8454-8465) → legacy `#tasksHudBadge` → V6 avatar badge / hub count (ui_v6.js:120-127). Recomputed after sync (aap.js:560), boot (7824), city change, `updateCloudAction`, filter clear (ui_v6.js:780-781), and whenever the Saved tab renders (aap.js:8551). Itinerary tasks never affect the badge. BACKLOG #4 (badge meaning) still open.

**Edge cases**
- "Today" for itinerary tasks uses UTC (`toISOString`, aap.js:8590) → off by one near midnight outside UTC (A-23).
- Itinerary row whose spot is not in `travelSpots` (matched only by name or deleted) → tap does nothing (`tasksOpenTray` returns when no row, aap.js:8678-8679).
- "Mark done" in the panel marks the spot **visited** (different from the task "Booked" check); the task then disappears from the Saved list because visited spots are excluded (aap.js:8442, 8951-8963).
- When the scoped list is empty the summary/badge are not reset (early returns at aap.js:8533) → stale "N to do" possible (A-24).
- City/category text injected unescaped into the panel badge and hours grid (aap.js:8752-8756, 8844) (A-13).
- A11y: rows are `role=button` divs containing buttons (nested interactive) (aap.js:8484-8500).

---

### 8. Sync

#### 8.1 Entry points
| Trigger | Function | Visible feedback in V6 | Code |
|---|---|---|---|
| Boot / sign-in / switch | `initializeSessionDashboard()` → `syncData(true)` | none (hidden HUD only) | aap.js:505-506 |
| Hub "Sync now", Settings "Sync now" | `runSync()` → `syncData(true)` | sticky toast "Syncing your spots…", avatar ring, then "Synced · N spots" or warning toast | ui_v6.js:159-176, 471 |
| Pull-to-refresh (Saved Spots list, pull > 40 px) | `syncData(true)` directly | "Refresh..." strip during the pull only; **no result feedback** | aap.js:272-313, index.html:830-832 |
| After adding a spot | `syncData(true)` after 1 s | none | aap.js:643 |
| After admin purge | `syncData(true)` | result modal only | aap.js:7387 |

#### 8.2 `syncData(isManualForce)` (aap.js:515-574)
1. Collapse pull indicator; if manual: `syncText` = "Checking cloud...", legacy icon spins, HUD locked on the sync row (aap.js:520-524, 7100-7104).
2. GET `API_URL` (all spots, not per user) → if JSON array: replace `travelSpots`, save `compass_cache`, prefetch missing city centres, default city filters, render list, first-time viewport fit (only if no saved map position), markers, itinerary checklist, `await loadUserItineraries()`, network HUD ("Synced Live Data"), tasks badge, border tiles (aap.js:527-565).
3. Exception → `syncText` "Offline Mode" (aap.js:566-567).
4. Finally: stop spin after 400 ms, unlock HUD (aap.js:568-573). V6 post-hook refreshes chips/avatar/pills after 300 ms (ui_v6.js:787).

#### 8.3 Sync toast logic (`runSync`)
- Guard `_syncing` blocks repeat taps from the hub/Settings only (ui_v6.js:160); pull-to-refresh and boot bypass it.
- Result toast after ≥600 ms: offline if `syncText` contains "offline" **or** `navigator.onLine` false; else "Synced · N spot(s)" (ui_v6.js:166-173).

**Edge cases**
- Initial sign-in: `updateNetworkStatusHUD()` runs synchronously right after `syncData` starts (aap.js:506-507) → status reads "Synced Live Data" while the request is still in flight (A-07).
- Server returns non-array JSON (GAS error object): nothing updated, `syncText` stays "Checking cloud..." and the toast still says "Synced · N spots" with the old count (aap.js:529-565; ui_v6.js:170-173) (A-05).
- Server returns HTML / invalid JSON while online → treated as "Offline Mode" → toast "You're offline" (misleading) (aap.js:566-567).
- No concurrency guard inside `syncData`: boot sync + pull + hub sync can overlap and render several times (aap.js:515).
- No "last synced" time anywhere.

---

### 9. Location / GPS

#### 9.1 Start and live tracking (`startLiveHardwareGPSTracking`, map.js:718-865)
> ✅ **Changed 23 Dec 2026, batch 38** (UX-A-02): launch no longer calls this unless permission is already granted or denied (or an earlier fix exists where `permissions.query` is missing). Otherwise the first tap on recenter, the GPS pill, a Location row or "From my location" shows "Show where you are?" (Show my location / Not now) before the browser prompt.

1. No Geolocation API → status "Unsupported" (map.js:719-723).
2. In-flight guard `_gpsSyncingInProgress` (map.js:727-728); clear old watch + timeout; status "GPS Syncing..." amber (map.js:731-742, 607-638).
3. 20 s hard timeout → GPS Off + "No GPS signal" dialog (map.js:747-761).
4. `watchPosition` (`enableHighAccuracy`, `timeout 15000`, `maximumAge 0`) (map.js:763-864).
5. Success: `gpsStatusCachedBool=true`, save `compass_user_live_lat/lng/ts`, hidden-spots check, proximity ripple (100 m, map.js:2105-2168), weather refresh, list re-sort hint (≥200 m), status "GPS Active" emerald, blue dot + accuracy circle, follow camera if locked (map.js:765-819).
6. Errors (map.js:822-862): PERMISSION_DENIED → dialog "Location is blocked" (OK); TIMEOUT → "No GPS signal" (Try again / Not now); other → **"Can't find your location"** / "Check that location services are on, then try again." (Try again / Not now). All stop the watch and set GPS Off.

#### 9.2 GPS error dialog `#gpsInstructionsOverlayModal`
Markup index.html:95-104 (z 9999, `bg-slate-950/80`); content set by `_showGpsErrorModal` (map.js:647-687); V6 adds "Not now" visible only when the primary is "Try again" (ui_v6.js:717-727).
| Variant | Icon / title / message | Buttons | Code |
|---|---|---|---|
| permission_denied | ban / "Location is blocked" / "Allow location for this site in your browser or phone settings, then try again." | OK | map.js:662-668 |
| signal_timeout | satellite dish / "No GPS signal" / "We couldn't get a GPS fix. Move near a window or outside, then try again." | Try again (restart tracking), Not now | map.js:669-675 |
| unavailable | crosshairs / "Can't find your location" / "Check that location services are on, then try again." | Try again, Not now | map.js:676-684 |
- No backdrop close, no Escape, no `role=dialog`/focus management (index.html:95-104).
- Opens over whatever the user is doing (trip form, time picker, etc.) — also mid-session, because `watchPosition` errors (e.g. TIMEOUT after a stretch without a new fix) raise the dialog and **stop tracking** (map.js:839-849) (A-04; BACKLOG §13 "GPS error dialog interrupting tasks").
- Boot with denied permission while logged out: the GPS dialog sits under the landing (same z 9999, earlier in DOM) and appears after sign-in (index.html:95 vs 1828).

#### 9.3 Entry points
| Control | Behaviour | Code |
|---|---|---|
| Boot | Auto start with camera lock | aap.js:7744-7748 |
| Resume (`visibilitychange`) | Restart only if live and watch is null | aap.js:7783-7785 |
| Hub "Location" | See §5.3 | ui_v6.js:143-154 |
| Recenter button (map rail) | Already centred → "You're here" pulse (+ aria-live text); else snap to cached coords at z18 and lock camera; denied → blocked dialog; dialog open → recovery poll | map.js:1048-1130, 1018-1046, 938-1006 |
| Legacy GPS badge (hidden) | `handleGpsBadgeClickAction` | index.html:144; map.js:689-702 |
| Manual map drag | Unlocks camera follow | map.js:383-389 |
- `monitorNativeGpsPermissions()` (map.js:704-716) is never called (comment at aap.js:7742 says it is) → mid-session revocation is only noticed on the next error (A-25).
- `silentPassiveHardwareLocationPingRefresh` referenced at aap.js:598 is not defined anywhere (guarded no-op).
- V6 code trusts the user position only when GPS is live (ui_v6.js:36-37); `getPlaceTarget` uses cached coords from the last session (aap.js:125-164).

---

### 10. Notifications (`notification.js`)

**Status: not active.** The file is not referenced by any `<script>` tag (index.html:2197, 2830-2839) and `initNotifications()` is never called (grep: only defined, notification.js:947). Everything below is what the code *would* do if loaded — **Unverified at runtime**.
- Init: build canvas icons/banners, request permission (`Notification.requestPermission` at first run), start a 60 s poll (notification.js:947-966, 356-362, 906-913).
- Dispatch only when the page is hidden or unfocused; dedup keys in `compass_notif_dedup` with TTLs 2 h / 23 h / 30 min (notification.js:35-70, 369-410, 864-895).
- Proximity: ≥1 not-done spot within 500 m of a GPS fix < 15 min old → "📍 N Spots Nearby", once per day (notification.js:634-686, 512-519).
- Schedule reminders: today's itinerary stops 300/180/60/30 min before `sch_start` (notification.js:700-761).
- Tardiness: booking time parsed from notes, ≥5 min late, 05:00-23:00 → "🚨 Running Late" every 30 min (notification.js:776-842, 561-630).
- Action buttons need the SW snippet that was never added to sw.js (notification.js:977-1035; sw.js has no `notificationclick`).
- No opt-in/opt-out UI anywhere in Settings.

---

### 11. Global feedback components

| Component | API / trigger | Look & behaviour | States / edge cases | Code |
|---|---|---|---|---|
| **v6Toast** | `v6Toast(msg, ms=2400, tone)`; `ms=0` = sticky | Single `#v6Toast` (created lazily), fixed top 116 px centre, z 2000, fade/slide 0.2 s; tones `ok` / `warn` border | New toast replaces the previous text and timer; `role=status aria-live=polite` (identical consecutive text may not be re-announced) | ui_v6.js:178-192, 616; style.css:1939-1950 |
| **v6Alert** | `v6Alert(title, body, tone)` → Promise | Centered dialog `#v6Dialog` (z 100000), tone icon, OK; Esc / backdrop = close | `window.alert` is replaced by it (non-blocking) | ui_v6.js:572-619; style.css:2348-2372 |
| **v6Confirm** | `v6Confirm({title, body, action, cancel, danger})` → Promise<boolean> | Same dialog with Cancel; danger → red button + trash icon | Opening another dialog resolves the pending one as `false` (ui_v6.js:600); body uses `textContent` so `\n` lists collapse (no `white-space` rule, style.css:2363) | ui_v6.js:598-615 |
| **v6Snack** (Undo snackbar) | `v6Snack(msg, label, onAction, ms=5000)` | Light bar bottom 96 px, z 2100, action button | New snack replaces the old one (previous Undo lost); action hides then runs callback | filter_v6.js:111-130; style.css:2592-2601 |
| Speech bubble | `triggerCuteSpeechBubbleHUD(msg, anchor)` | `#globalToastSpeechBubbleHUD` anchored above element, pop-in 0.4 s, auto-hide 2.6 s; killed on tab switch | Used for "no location", "No spots…" etc. (aap.js:6425; itinerary.js:1097, 1178; map.js:1240-1289) | aap.js:726-787; index.html:76-81; style.css:431-440 |
| `showFormErrorSpeechBubble` | itinerary/planner messages | **Overridden**: success-like text (created/rebuilt/re-planned/added/swapped) → toast 3.5 s; otherwise `v6Alert('Check this' / 'A few things to fix', …, 'warn')` | Informational messages such as "Deferred to Day N…" or "Spot picker coming soon!" appear as warnings | trip_form_v6.js:466-470; itinerary.js:610, 4132 |
| Thematic confirm | `openThematicConfirm(title, desc, btn, cb, theme, cancelCb)` | `#thematicConfirmModal` fade/scale 0.3 s, X, V6-added Cancel | Cancel/X fire `cancelCb`; no backdrop close, no Esc | itinerary.js:1592-1630; ui_v6.js:730-739; index.html:2182-2195 |
| Settings confirm/result | see §6.1 | | | aap.js:7205-7433 |
| Holiday bubble | see §12 | | | aap.js:8181-8227 |

---

### 12. Public holiday notifier (shell)

- Button `#holidayNotifierBtn` (red round calendar, infinite shake 2.8 s, `aria-label="Public holiday reminder"`) fixed bottom-left on the Map view (index.html:635-645; style.css:1263-1272).
- Visibility: Map tab + exactly one selected city + city in the built-in city→country map + today in Nager.Date holidays (6 s timeout, cached per session) (aap.js:8152-8174, 8133-8144, 8069-8087, 7923-8062). Re-evaluated on switching to Map (aap.js:717) and on city label change (aap.js:1406).
- Tap: speech bubble "Public holiday reminder! Check the calendar of the selected city." for 2.6 s (aap.js:8181-8227). The holiday **name is not shown** even though `_fetchPublicHolidaysRich` exists (aap.js:8094-8113); the comment's "or on any tap" dismissal is not implemented.
- States: unknown city / offline / API error → hidden silently. Uses device-local date, not the city's time zone.
- Not reviewed in the V6 pass (BACKLOG §9); still old styling and no `prefers-reduced-motion` override for the infinite shake (style.css:1263-1274).

---

### 13. Cross-screen flows (numbered)

**F1. First-ever launch (online, production host)**
1. Loader → SW registers & precaches (index.html:30-31; sw.js:66-79) → GPS prompt (aap.js:7747) → landing after ≤3 s (map.js:453).
2. SW activates + claims → `controllerchange` → page reloads once (A-02) → landing again.
3. Create profile → session → `syncData` → map populated.

**F2. Returning user, offline**
1. Shell from SW cache, spots from `compass_cache`, itineraries from `compass_itins_<slug>`; tiles missing (A-34).
2. `syncData` fails → "Offline Mode"; hub shows amber dot only after this (A-06).
3. Itinerary edits queue; flush on `online` (itin_tab_v6.js:1337).

**F3. Sync from the hub, double tap / rapid**
1. Avatar → Sync now → toast "Syncing your spots…" (sticky) → hub closed.
2. Second tap via Settings while running → ignored (`_syncing`, ui_v6.js:160).
3. Pull-to-refresh at the same time → second concurrent `syncData` (no guard).

**F4. Location denied**
1. Boot → PERMISSION_DENIED → "Location is blocked" (map.js:827-838); hub row "GPS off · Tap to turn on".
2. Hub → Location → retries → denied again instantly → same dialog + toast "Turning on location…".
3. Recenter → blocked dialog without retrying (map.js:1071-1074); while the dialog is open, recenter runs a recovery poll (map.js:1065-1067).

**F5. Switch profile and come back**
Profile → tap other → confirm → result modal → itineraries of B (cache then cloud). Smart-search chips and the map day filter of A are still shown (A-15).

**F6. Log out with unsynced trip edits**
Offline edit → pending queue → Log out → `localStorage.clear()` → edits gone, no warning (A-18).

---

### 14. Issues

| ID | Severity | Issue | Evidence |
|---|---|---|---|
| A-01 | High | `notification.js` is never loaded, so proximity, schedule and lateness notifications never run; no setting exposes them either. `ai_assist.js` is also not loaded (AI notepad logic lives in aap.js, so it may be dead duplicate code). ✅ **Fixed 24 Dec 2026, batch 55** (UX-A-22): decided absent — still not loaded, removed from the SW precache, 0 permission prompts; Privacy and data says the app sends no notifications (calendar for reminders). | index.html:2197, 2830-2839 (no tag); notification.js:947 never called; sw.js:29-30 precache only |
| A-02 | Med | SW update guard checks the *new* controller, so the first install (skipWaiting + clients.claim) also triggers `location.reload()` — the landing/boot runs twice and anything typed is lost. Code-verified, runtime Unverified. ✅ **Fixed 24 Dec 2026, batch 48** (UX-A-12): the page reloads only after a waiting update is accepted ("Update ready · Reload") or applied while hidden; the first install's controllerchange no longer reloads, and nothing reloads over a field being typed in. | index.html:42-47; sw.js:78, 97 |
| A-03 | Med | If Leaflet (CDN) fails, `L.map` throws inside `window.onload` before the 10 s loader safety net and before the landing/session code → the app can be stuck on "Loading your map…". ✅ **Fixed 21 Dec 2026, batch 13** (UX-A-03): a missing Leaflet shows "Couldn't load the map" with Try again / Continue anyway; map start is wrapped so the rest of start-up runs. | map.js:363; aap.js:7737, 7752, 7843 |
| A-04 | High | GPS errors during a live session (watch TIMEOUT/UNAVAILABLE) open a blocking dialog over any task and **stop tracking**; also a 20 s hard timeout dialog on start. Known in BACKLOG §13. ✅ **Fixed 18 Dec 2026, batch 5** (UX-A-01): timeouts and no-fix errors no longer open a dialog; quiet retries + one snack (see `UX_CHANGELOG.md`). | map.js:747-761, 822-862, 863 |
| A-05 | Med | Sync response that is JSON but not an array leaves "Checking cloud..." forever and the V6 toast still says "Synced · N spots"; invalid JSON while online is reported as "You're offline". ◐ **Part fixed 21 Dec 2026, batch 13** (UX-A-15): the sticky "Syncing…" toast is always replaced (try/catch) and a failure stays with Retry; the non-array JSON case is unchanged. ✅ **Fixed 21 Dec 2026, batch 14** (UX-A-05): `syncData` returns `{ok, offline, error, count}`; a non-list reply now shows "Couldn't load your spots from the server. Showing saved spots." with Retry, never "Synced". | aap.js:528-567; ui_v6.js:170-173 |
| A-06 | Med | `setupNetworkListeners()` is defined but never called → avatar/hub online state does not react to going offline/online. ✅ **Fixed 17 Dec 2026, batch 3** (see `UX_CHANGELOG.md`). | aap.js:6956-6959 (no callers) |
| A-07 | Low | Sign-in shows "Synced Live Data" before the first sync finishes. | aap.js:506-507, 522, 6968 |
| A-08 | Med | Pull-to-refresh calls `syncData` directly: no V6 toast, no avatar ring, no result, no double-run guard; only available on Saved Spots. ✅ **Fixed 21 Dec 2026, batch 14** (UX-A-05): pull-to-refresh goes through `runSync({source:"pull"})`: avatar ring, result toast, 64 px threshold, second pull within 5 s ignored. | aap.js:301-303; ui_v6.js:159-176 |
| A-09 | Med | "Create profile" has no busy state or in-flight guard; double tap / Enter+tap registers twice and starts two sessions/syncs. ✅ **Fixed 21 Dec 2026, batch 13** (UX-A-21): one request at a time; "Creating…" with spinner, button and field disabled; 4 submits → 1 POST. | aap.js:359-418; index.html:1848-1852 |
| A-10 | Low | When the user list can't load (and no cache), the error is written to a hidden select; the landing just shows "create profile". ✅ **Fixed 21 Dec 2026, batch 13** (UX-A-21): skeleton rows while loading; inline "Couldn't load existing profiles…" with Try again. | aap.js:351-354; index.html:1840 |
| A-11 | Low | Registration while offline is never retried → profile never appears on other devices. ◐ **Part fixed 21 Dec 2026, batch 13** (UX-A-21): offline note on the landing and a warn toast when the POST fails; retrying the registration later is a product decision. ✅ **Fixed 22 Dec 2026, batch 23** (UX-A-21): a profile created offline is queued (`s2g_pending_profile`), shows "Saved on this phone · will sync when online", and is sent once when back online after a `get_users` check; a name taken meanwhile is never sent, the user is asked for a new one. | aap.js:373-385 |
| A-12 | Low | `get_users` result not type-checked; a non-array breaks name validation. Unverified at runtime. | aap.js:343-346, 453 |
| A-13 | Low | Unescaped data in HTML: user names in `<option>` markup; category/city and opening-hours tokens in the Tasks spot panel. | aap.js:318-319, 8752-8756, 8844 |
| A-14 | Low | Hub "Location" shows "Turning on location…" even when the request is ignored (already in flight). | ui_v6.js:151-152; map.js:696 |
| A-15 | Med | Switching profile keeps the previous user's smart-search filters/chips and the map itinerary-day filter until reload. ◐ **Part fixed 23 Dec 2026, batch 25** (UX-A-23): switching is one tap with an Undo snackbar and the open trip closes; previous-profile search chips/day filter are still kept (so Undo can restore them). ✅ **Fixed 23 Dec 2026, batch 34** (UX-A-23): each profile keeps its own filters (s2g_filters_<user>); switch loads them, Undo restores them. ✅ **Fixed 24 Dec 2026, batch 52** (UX-A-23): two-letter initials for profiles sharing a first letter, also in the switch snackbar. | aap.js:7492-7523; smart_search.js:425 |
| A-16 | Med | Rename: server errors swallowed (BACKLOG #3); backend renames only RegisteredUsers, not ItineraryVault → cloud trips orphaned; copy says "on every device". | aap.js:7602, 7609-7624; google_sheet_appscript.gs.txt:512-555 |
| A-17 | Med | Rename does not migrate `v6_itin_pending_<slug>` or smart-search per-user keys → queued edits and saved filters lost. ✅ **Fixed 24 Dec 2026, batch 55** (UX-A-30): rename now moves the trip queue and smart-search keys, needs a connection, checks the name, renames locally only after `{result:"success"}` and re-saves this phone's trips under the new name; server still doesn't move ItineraryVault rows (Apps Script change listed). | aap.js:7650-7663; itin_tab_v6.js:110; smart_search.js:392-400 |
| A-18 | High | Log out clears all localStorage, including unsynced itinerary edits, device id and all preferences, without checking the pending queue; confirm copy says only "offline data". ✅ **Fixed 17 Dec 2026, batch 2** (see `UX_CHANGELOG.md`). | aap.js:7680-7698; itin_tab_v6.js:110-121 |
| A-19 | Med | "Clear itinerary" is local only; next sync restores every cloud trip, yet the confirm/result say "deleted… can't be undone" / "wiped". ✅ **Fixed 23 Dec 2026, batch 24** (UX-A-13): row is "Remove trips from this phone"; confirm and result say trips come back next time you sync. | aap.js:7442-7468; itinerary.js:455-468 |
| A-20 | Med | "Delete online history" (backend copy) also deletes all registered profiles; UI does not say so and clients keep a stale cached list. Deployed script Unverified. ◐ **Part fixed 23 Dec 2026, batch 24** (UX-A-13): the purge row is hidden from normal users (1.5 s press on About or `?admin=1`); what the server deletes is unchanged. | google_sheet_appscript.gs.txt:463-485; aap.js:7386-7388 |
| A-21 | Low | Wrong admin password closes the modal and Settings instead of showing the inline error; no Enter-to-submit. ◐ **Part fixed 23 Dec 2026, batch 24** (UX-A-13): the admin row is no longer in the consumer sheet; wrong-password behaviour unchanged. ✅ **Fixed 24 Dec 2026, batch 54** (UX-A-13): wrong password keeps the dialog and Settings open with an inline error; Enter submits. | aap.js:7383-7390; index.html:1788-1798 |
| A-22 | Low | Trip focus mode hides the whole header, so sync/profile/settings are unreachable inside a trip. ✅ **Fixed 23 Dec 2026, batch 25** (UX-A-24): the trip header has a compact avatar that opens the hub (Settings in 2 taps, sync dot visible). | style.css:3048; itin_tab_v6.js:1267-1271 |
| A-23 | Low | Itinerary tasks use UTC "today". | aap.js:8590 |
| A-24 | Low | Tasks summary/badge not reset on some empty-state paths. ✅ **Fixed 18 Dec 2026, batch 12** (UX-A-33): badge and "to do" summary reset to 0 on every Tasks empty state; each empty case has its own message. | aap.js:8533, 8588 |
| A-25 | Low | `monitorNativeGpsPermissions()` never called despite the boot comment. ✅ **Fixed 21 Dec 2026, batch 14** (UX-A-27): called at start and on every return to the foreground; feeds the hub/Settings location state. | map.js:704-716; aap.js:7742 |
| A-26 | Low | Badge meaning: counts only Saved-spot tasks of the selected city; hub count caps at 99+ while avatar caps at 9+ (BACKLOG #4). ◐ **Part fixed 21 Dec 2026, batch 13** (UX-A-11): avatar and hub both cap at "9+" and the count is spoken ("83 open tasks"); what is counted is unchanged. ◐ **Part fixed 23 Dec 2026, batch 25** (UX-A-18): the hub row names the scope ("N saved-spot tasks to do"); the sheet header still counts the Saved tab only. | aap.js:8454-8465; ui_v6.js:123-126 |
| A-27 | Low | Opening a v6 dialog while a confirm is pending silently resolves that confirm as "Cancel"; `window.alert` replacement is non-blocking. ◐ **Part fixed 21 Dec 2026, batch 14** (UX-A-08): a second dialog is queued, the pending confirm is no longer cancelled; settings confirm and GPS "blocked" share the queue. The `window.alert` replacement is still non-blocking. | ui_v6.js:600, 619 |
| A-28 | Low | Multi-line messages passed to `v6Alert` (`list.join('\n')`) render on one line. | trip_form_v6.js:469; ui_v6.js:605; style.css:2363 |
| A-29 | Low | Informational messages routed through `showFormErrorSpeechBubble` show as warnings ("Check this"). | trip_form_v6.js:466-470; itinerary.js:610, 4132 |
| A-30 | Med | Pinch-zoom disabled (`maximum-scale=1, user-scalable=no`). ✅ **Fixed 17 Dec 2026, batch 2** (see `UX_CHANGELOG.md`). | index.html:5 |
| A-31 | Low | A11y gaps: sheets/hub/GPS/settings modals lack Escape (except hub & v6 dialog), focus trap/return, `aria-modal`; avatar lacks `aria-expanded`; nav lacks `aria-current`; landing rows `role=listitem` on buttons; task rows nest buttons in `role=button`. ✅ **Fixed 17 Dec 2026, batch 3** (see `UX_CHANGELOG.md`). ◐ **Part fixed 21 Dec 2026, batch 13** (UX-A-11): hub is a dialog of plain buttons; avatar has aria-expanded/aria-controls; focus moves to the first row and back to the avatar. ✅ **Fixed 23 Dec 2026, batch 25** (UX-A-18): task rows no longer nest buttons in role=button; check and bell are 44×44 sibling buttons. | index.html:95-104, 117, 1111-1119, 1527-1828; ui_v6.js:550; aap.js:8484-8500 |
| A-32 | Low | Holiday notifier: no holiday name, device-local date, no reduced-motion for the infinite shake, old styling (BACKLOG §9). ✅ **Fixed 23 Dec 2026, batch 24** (UX-A-20): with batch 10, plus one global Reduce Motion rule. | aap.js:8181-8227, 8138-8140; style.css:1263-1274 |
| A-33 | Low | No in-app install prompt; on localhost an installed PWA unregisters its own SW (no `?sw=1` in start_url). ✅ **Fixed 24 Dec 2026, batch 48** (UX-A-12): iPhone tip "Add Save2Go to your Home Screen" after a saved spot ("Open in Safari" in in-app browsers), Help › Add to Home Screen, Android Install via beforeinstallprompt; localhost SW behaviour unchanged (dev only). | index.html:24-31; manifest.json:4 |
| A-34 | Low | Map tiles are not cached → offline map is blank even though the shell works. ✅ **Closed 22 Dec 2026, batch 23** (UX-A-25): decided not to cache tiles (OSM tile policy; Stadia/CARTO free plans forbid offline storage); the app says the map needs a connection (batch 16 offline cue + Privacy and data copy). | sw.js:159-160 |
| A-35 | Low | Switching away from and back to Itinerary always closes the open trip (returns to the list). | aap.js:678-681 |
| A-36 | Low | Bottom sheets close instantly (no exit animation), open with a 0.28 s slide that ignores reduced motion. ✅ **Fixed 23 Dec 2026, batch 24** (UX-A-20): sheet slide and all other transitions are instant under Reduce Motion. | style.css:1959, 1968, 1976 |
| A-37 | Low | CARTO key is domain-restricted; selecting CARTO on localhost silently gives broken tiles. Runtime Unverified. | map.js:471, 514-529 |
| A-38 | Low | A new snackbar replaces the previous one, dropping its Undo. ✅ **Fixed 23 Dec 2026, batch 24** (UX-A-16): with batch 18 (two stacked Undo snacks, 8 s), snacks now pause while touched or focused; 44 px action. | filter_v6.js:111-128 |
| A-39 | Low | Itineraries are also written to a shared legacy key; first load for a profile with no per-user key copies legacy items without a `user` field → possible cross-profile leak. Unverified (depends on whether items carry `user`). | itinerary.js:61-65, 430-435 |
| A-40 | Low | Loader status text never changes (no "offline", "taking longer…"). ✅ **Fixed 21 Dec 2026, batch 13** (UX-A-03): status changes at 4 s ("Still loading…"), says when offline, and offers "Continue anyway" at 8 s. | index.html:61 |
| A-41 | Med | Phone back button is not handled (no history entries for sheets) → back exits the app from any sheet/dialog (BACKLOG §13). ✅ **Fixed 17 Dec 2026** (see `UX_CHANGELOG.md`). | grep across all JS: no `pushState`/`popstate` (only `replaceState` for share links, itin_tab_v6.js:1236) |

---

### 15. Suggestions

1. Load `notification.js` after login (or delete it); add a Settings switch "Trip reminders" and the SW `notificationclick` handler (A-01).
2. Capture `hadController = !!navigator.serviceWorker.controller` before registering and reload only if true (A-02).
3. Guard `initLeafletMapEngineCanvas` (`typeof L`) and register the loader safety net first in `window.onload` (A-03).
4. GPS: keep the watch running on TIMEOUT, show a small non-blocking banner once per session, use `maximumAge` > 0 (A-04).
5. One `syncData` entry with an in-flight promise, explicit result `{ok, offline, error}`, used by boot, hub, Settings and pull-to-refresh; toast from that result; show "Last synced hh:mm" (A-05, A-07, A-08).
6. Call `setupNetworkListeners()` in `window.onload` and auto-sync on `online` (A-06).
7. Busy/disabled state on "Create profile"; queue registration for retry (A-09, A-11).
8. On switch/rename: re-run `initSmartSearch()`, clear the day filter, migrate all per-user keys (one helper listing them) (A-15, A-17).
9. Log out: if `v6_itin_pending_*` is non-empty, flush first or warn ("2 changes not synced"); keep device id and display preferences (A-18).
10. "Clear itinerary": either send `delete` for each trip or relabel "Remove from this device (cloud copies return on next sync)" (A-19).
11. Purge: state that profiles are removed too, keep the modal open on wrong password, Enter submits (A-20, A-21).
12. Re-enable zoom; add Escape + focus management to all sheets via one helper (A-30, A-31).
13. Escape HTML in `_fillUserDropdowns` and the Tasks panel (A-13).
14. Avatar badge: count urgency-3 only (BACKLOG #4) and match caps (A-26).
15. Holiday notifier: show the holiday name in a V6 toast/sheet; honour reduced motion (A-32).
16. Add `history.pushState` per sheet so the back button closes sheets (A-41).


---

<a id="part-b"></a>
## Part B — Map tab: canvas, rail, pills, spot card, FAB & Directions, sky overlay, itinerary day on map


Scope: Map tab canvas, right rail, info pill, spots pill/sheet, spot card tray, FAB radial menu + Directions sheet, sky overlay, itinerary-day-on-map (`itin_map_v6.js`), cross-tab interactions. Filter-sheet internals are out of scope (only the header chips' visible map behaviour is covered).

Method: read-only static reading of code. Paths are relative to the project folder. `file:line` citations refer to the current files. Anything not provable from code is marked **Unverified**.

**Override chain (who wins)** — scripts load in this order (`index.html:2197,2830-2839`): `aap.js` → `smart_search.js` → `map.js` → `itinerary.js` → `ui_v6.js` → `filter_v6.js` → `itin_map_v6.js` → `planner_v6.js` → `itin_tab_v6.js` → `spots_v6.js` → `trip_form_v6.js`. The V6 files wrap globals with `window[name] = wrapper` on `DOMContentLoaded`, so for the functions this audit cares about the effective call order is:

| Global | Base | Wrappers (inner → outer) |
|---|---|---|
| `plotDynamicMarkersOnCanvasMap` | `map.js:1453` | `ui_v6.js:782` (refresh spots pill after) → `itin_map_v6.js:503` (day mode takes over and returns early; else calls inner + clears off-chips + `updateBar`) |
| `revealMapItemDetailTrayHUD` | `map.js:1678` | `ui_v6.js:742` (`polishSpotCard('tray')`) → `itin_map_v6.js:520` (`injectCardContext`) → `spots_v6.js:337` (booking "calm" style) |
| `autoFitMapToItineraryDaySpots` | `map.js:1386` | replaced outright by `fitDay` (`itin_map_v6.js:515`) |
| `switchMasterMenuDashboardTab` | `aap.js:649` | `ui_v6.js:778` (body tab class, chips, close hub) → `itin_map_v6.js:525` (day bar + off-chips) |
| `sgActivateRoute` | `map.js:3761` | `ui_v6.js:696` (close Directions sheet on `ok`) |
| `updateCloudAction` | `aap.js` | `spots_v6.js:323` (Undo snackbar) |

Note: because the day-mode wrapper (`itin_map_v6.js:504-505`) returns before calling the inner function, the `ui_v6` "refresh spots pill" hook does not run on day renders. It doesn't matter much because the pill is hidden in day mode anyway (`style.css:2687`), and it is also refreshed on `moveend` (`ui_v6.js:799`).

---

### 1. Map canvas

#### 1.1 Boot and first view

| Step | What happens | Code |
|---|---|---|
| Launch | Full-screen launch curtain `#mapCanvasWarmupLoader` (`role=status`, `aria-live=polite`) covers everything | `index.html:57` |
| Initial view resolution | Priority 1: last saved view in `localStorage` (`compass_map_state_lat/lng/zoom`, zoom 1–20, rejects 0,0) → Priority 2: a random city among the cities with the most spots, first spot with non-zero coords, zoom 12 → Priority 3: Lisbon at zoom 12 | `map.js:321-348`, `280-315` |
| Map created | Leaflet with `zoomControl:false`, no default attribution (re-added bottom-right without prefix), `bounceAtZoomLimits:false`, `fadeAnimation:false`; `invalidateSize` on next frame | `map.js:363-380` |
| Curtain dismiss | On first tile `load` + 350 ms settle, fade 0.5 s, then `display:none`. Hard cap 3 s (offline / slow tiles) | `map.js:432-453` |
| Weather pill | First fetch at 600 ms | `map.js:421` |
| Route restore | Last route restored at 900 ms (`_rteRestoreFromStorage`) | `map.js:425`, `3824` |
| Itinerary day | If a day filter is saved, re-plot in day mode at 300 ms | `itin_map_v6.js:561` |

#### 1.2 Tiles / base style

| Element | Action | Result | Code |
|---|---|---|---|
| Provider (Settings) | Pick Stadia / CARTO | Stored in `save2go_tile_provider`; CARTO without key falls back to Stadia with a hint. Tile layer rebuilt | `map.js:505-529` |
| Style | Dark / Light / Terrain / Sat (dropdown, see §2.1) | Old layer removed, new `L.tileLayer` added (maxZoom 20; Sat = Esri, maxZoom 18). Saved to `compass_map_style`. Container background set to a palette-matched colour so loading tiles don't show black squares. Label + style-card highlight updated; dropdown closed; markers re-plotted (marker chrome depends on style) | `map.js:541-605`, `1623-1632` |
| Attribution | Always visible bottom-right | `map.js:374` |
| Tile pruning | 10 s after each move, `_pruneTiles()` | `map.js:412-415` |

States: **offline** → tiles fail silently; the curtain still lifts at 3 s (`map.js:453`); no "offline map" message (see Issues). CARTO key is domain-restricted, so CARTO on localhost shows blank tiles (comment `map.js:471`) — **Unverified** at runtime.

#### 1.3 Pan / zoom / rotate

| Gesture | Result | Code |
|---|---|---|
| Drag | Closes layers dropdown (`movestart/zoomstart/dragstart`). Breaks the camera follow-lock (only on `dragstart`, so programmatic moves never unlock) | `map.js:382-394` |
| Any move end | Saves the centre and zoom to localStorage (that's the "saved view restore"); re-plots markers on the next frame if any spots; schedules tile prune; spots pill refresh (120 ms debounce) | `map.js:396-417`, `ui_v6.js:331-338,799` |
| Two-finger rotate | Only if `ENABLE_MAP_ROTATION`; rotates `.leaflet-map-pane` with CSS and counter-rotates the compass icon. Not persisted; nothing resets bearing (compass press resets only the icon) | `map.js:3-50`, `1106-1116` |
| Pinch zoom / double-tap zoom | Leaflet defaults (not overridden) | — |

Edge: rotation is applied via CSS on the map pane, which Leaflet does not know about, so hit-testing and `latLngToContainerPoint` (used by `_isMapAlreadyOnUser`, off-screen chips, legs) are wrong while rotated — **Unverified** whether `ENABLE_MAP_ROTATION` is true.

#### 1.4 Markers (normal mode — no itinerary day)

`plotDynamicMarkersOnCanvasMap` (`map.js:1453-1604`).

**Re-render triggers** (each one clears and rebuilds every marker): every `moveend/zoomend/viewreset/animationend` (`map.js:396-410`), style change (`map.js:599`), city-centre geocode finished (`map.js:266`), filter changes / sync / star / done via aap callers, star / done / skip in day mode (`itin_map_v6.js:495`), 60 s day ticker (`itin_map_v6.js:559`), range-cluster fan-out (`itin_map_v6.js:236`), filter-chip removal (`ui_v6.js:275`).

| Rule | Detail | Code |
|---|---|---|
| Data | `getFilteredDatasetRows()` (filters, starred, city, etc.) | `map.js:1458` |
| Coordinates | Real lat/lon, else the city-centre cache (90 hard-coded cities + Nominatim, rate-limited 1.1 s, saved in `compass_city_centers`), else not drawn | `map.js:177-192`, `61-170`, `199-278` |
| Clustering | Greedy screen-space grouping: radius 28 px (zoom ≤13), 14 px (14–15), 6 px (≥16); exact same coords always group | `map.js:1465-1505` |
| Cluster < zoom 15 | Square "cube" with count; tap → zoom +2 on the cluster's lead point | `map.js:1569-1578` |
| Cluster ≥ zoom 15 | Fan-out ring with fixed degree offsets (≈20 m × 25 m) | `map.js:1548-1560` |
| Single pin | Category icon + colour; style-aware chrome; starred = amber ring + `zIndexOffset 1000`; done = 40 % opacity + grayscale | `map.js:1606-1669` |
| Tap pin | Stops propagation → opens spot card (§5) | `map.js:1671-1674` |
| Legacy itinerary path | Only reached if day mode fails (falls back) or on the Itinerary tab: numbered badges + fuchsia dashed polyline | `map.js:1507-1602` |

Accessibility: normal markers are `divIcon`s with no `title`/`alt`/aria label; cluster cubes the same (`map.js:1570,1658`). Itinerary pins have `title` + `keyboard:true` (`itin_map_v6.js:205`).

Edge cases:
- Spot with no coords and no known city → not drawn, no notice on the map (the Saved list "No location" chip is the only hint, `spots_v6.js:287`).
- Spot with no coords but known city → drawn at the city centre, looking like a real pin (no visual "approximate" marker). Many such spots stack and become a cluster at the centre.
- Rapid pan/zoom → full rebuild on every move end; each rebuild also calls `prefetchMissingCityCenters()` (guarded by `_prefetchRunning`) (`map.js:1463`).

#### 1.5 Camera lock / follow

| State | How it gets set | Effect | Code |
|---|---|---|---|
| Locked (follow) | Recenter press with coords; recovery poll success | Each GPS fix → `setView(user, currentZoom)` | `map.js:1092`, `978`, `816-818` |
| Unlocked | User drag; fit-to-city; day fit; GPS errors; GPS hard timeout | Map stays put; compass shows pink "explore" breathing border if GPS stream is live | `map.js:389-394`, `1225,1360`, `321`, `756,831,842,853`, `1183-1186` |
| Pre-locked at boot | `isCameraLocked = true` before the first GPS request, so the first fix centres the map on the user (at the current zoom) | `aap.js:7745-7748`, `map.js:816-818` |

Note: the compass button looks the same when following and when GPS is off (`map.js:1180-1190`); only the free-explore state (GPS live, not following) has a visual cue (`compass-explore-glow`). See Issues.

#### 1.6 Saved view restore

| Moment | Behaviour | Code |
|---|---|---|
| Cold launch | Saved centre/zoom (§1.1). But GPS is pre-locked (§1.5), so if location is granted the first fix moves the map to the user, overriding the saved view | `map.js:321-334`, `aap.js:7745` |
| Return to Map tab | 50 ms after the switch: `invalidateSize()`, then `setView(saved, animate:false)`; if nothing saved and GPS live → user at zoom 18. Also re-checks hidden nearby spots, weather, holiday notifier | `aap.js:701-718` |
| Close spot card | Restores the exact view captured when the card opened (`_savedMapViewForTray`) without animation | `map.js:1682-1686`, `1988-1995` |
| Route restore | 900 ms after boot, a saved route is redrawn and the map `fitBounds` to it — competes with the GPS first-fix centring | `map.js:425`, `3824-3840`, `3740` |

#### 1.7 Proximity ripple and nearby-hidden banner (passive)

| Trigger | Result | Code |
|---|---|---|
| GPS fix within 100 m of any saved spot (real coords only) | Three pink rings behind the blue dot; follows the dot; removed when you leave | `map.js:2105-2168` |
| GPS fix, on Map tab, city + type filter active, spots hidden by the type filter within 500 m | "Nearby spots are hidden" banner with **Show them** / **Dismiss** (dismiss → red mini bubble that reopens it) | `aap.js:2315-2345`, `index.html:774-809` |
| Leave Map tab | Banner and drawer cleared | `aap.js:719-723` |

---

### 2. Right rail (bottom-right, `#mapNavigationShortcutsStack`)

`index.html:619-630`. Three 48 px round buttons, stacked: Layers, Fit, Recenter.

#### 2.1 Layers / style dropdown

| Element | Action | Result | Code |
|---|---|---|---|
| Layers button `#v6LayersBtn` (`aria-label="Map layers and style"`) | Tap | Toggles `#mapLayerStyleDropdownDeck` (4 cards). The deck lives in the legacy HUD column, repositioned to top-right (`top:124px; right:64px`) | `index.html:620-623,575`, `style.css:1752` |
| Style card (Dark / Light / Terrain / Sat) | Tap | §1.2; active card gets accent border + `scale-105`; deck closes | `map.js:585-597` |
| Map drag / zoom / GPS badge / fit button | — | Deck closes | `map.js:382-384`, `693`, `1200-1201` |

Gaps: no outside-tap close other than map gestures (**Unverified** whether the global document click handler closes it); no `aria-expanded` on the button; the style cards have visible text only at 8–11 px. The legacy "Style: Dark" button and legacy weather/currency widgets are hidden by CSS (`style.css:1748-1751`).

#### 2.2 Fit to city (`#shortcutMagnifyingButton`, expand icon)

`snapMapViewportToSelectedCityBounds` (`map.js:1196-1373`). Always first: kills speech bubble, closes layers deck.

| Condition | Result | Feedback | Code |
|---|---|---|---|
| Map not ready or no spots at all | Nothing | none | `map.js:1205` |
| Itinerary day on, day has mappable spots | Unlock camera; 1 spot → `setView` z15; many → `fitBounds` (pad 50, maxZoom 15) | lens-zoom animation | `map.js:1210-1236` |
| Itinerary day on, no mappable spots | No move | Bubble "No spots on the map for this day" | `map.js:1238-1241` |
| No city selected | No move | Pink glow + "Pick a city first" | `map.js:1244-1252` |
| City has no mappable spots | No move | Pink glow + "No spots on the map for this city" | `map.js:1259-1267` |
| Starred filter on, no starred in city | No move | "No starred spots in {city}. Turn off Starred to see all." | `map.js:1273-1295` |
| Already fitted (1 pin: zoom ≥16 and within 250 m; many: current zoom within ±1.5 of fit zoom and all pins in view) | No move | Pink glow pulse ("you're already here") | `map.js:1318-1351` |
| Otherwise | Unlock camera; 1 pin → z18; many → `fitBounds` pad 50, 0.6 s | lens-zoom animation | `map.js:1353-1372` |

Notes: in day mode this button uses classic day logic (all day spots incl. city-centre fallbacks, maxZoom 15), not the V6 smart fit (`fitDay`, main group ≤50 km, real coords only) — two different "fit the day" results (see Issues). Fallback (city-centre) pins are included in bounds.

#### 2.3 Compass / recenter (`#hardwareCompassRecenterButtonNode`)

`triggerRecenterToGpsHardwareAction` (`map.js:1048-1166`).

**Flow 2.3.1 — normal press (GPS allowed, cached coords exist)**
1. Press-scale animation plays on every tap (`recenter-button-press`, 0.38 s) (`map.js:1057-1062`, `style.css:287-294`).
2. If the map centre is already within 40 px of your cached position **and** the blue dot exists → no camera move; lock on; play "You're here" pulse (`map.js:1081-1086`).
3. Otherwise → instant `setView(cached, 18)`, lock on, blue dot placed/moved (`map.js:1090-1102`).
4. Compass icon spin (360°, 0.65 s) plays on every press, including the "already here" case (`map.js:1104-1117`, `style.css:297-303`). (The CSS comment "only plays when actually moving" is outdated.)
5. Background refresh: if the watch stream runs → one `getCurrentPosition` (8 s timeout, 10 s max age); if moved >~5 m, move dot/accuracy circle and `panTo` (0.5 s) while locked. If the stream is stopped and nothing is syncing → start it (`map.js:1119-1162`).

**"You're here" pulse** (`map.js:1029-1046`, `style.css:3143-3164`): `divIcon` at the user (z +5000, non-interactive) with 3 expanding rings (staggered 0.28 s), dot pop and a "You're here" label (2.1 s); removed after 2.2 s. Re-pressing clears the old one first (no stacking). Screen readers: `#v6HereLive` (`aria-live=polite`) announces "You're already at your location". Haptic `navigator.vibrate(12)`. Reduced motion: one ring fades, label fades, no scale.

**States**

| State | Trigger | Recenter press result | Code |
|---|---|---|---|
| A. GPS live + cache | normal | Flow 2.3.1 | above |
| B. No cache, GPS not denied | first-ever use, or after an error | No camera move; spin + press anim; starts the stream. On first fix the map **does not** centre unless the camera was already locked (see Issues) | `map.js:1090,1158-1162`, `792-795,816` |
| C. Known denied / no Geolocation API | `gpsLastKnownDenied` | "Location is blocked" dialog (OK), HUD "GPS Off", no move, **no spin** (returns before) | `map.js:1071-1075`, `662-668` |
| D. GPS error dialog already open | user pressed recenter behind the dialog (dialog z-9999 normally covers it) | One recovery poll (10 s, 12 s cap); success → close dialog, lock, `setView(user,18)`, start stream; failure → dialog stays, HUD red | `map.js:1064-1068`, `938-1006` |
| Syncing | `_gpsSyncingInProgress` | Snap still happens from cache; stream start skipped | `map.js:1158,1163-1165` |

**GPS stream** (`startLiveHardwareGPSTracking`, `map.js:718-865`): high accuracy, 15 s timeout, `maximumAge:0`; HUD "GPS Syncing…" (amber pulse) → "GPS Active" (emerald) / "GPS Off" (red). 20 s hard timeout. On each fix: persist to `compass_user_live_*`, nearby-hidden check, proximity ripple, weather pill, list re-sort notice, blue dot (r 8) + accuracy circle, follow if locked.
Errors → dialog `#gpsInstructionsOverlayModal`: denied = "Location is blocked" (OK); timeout = "No GPS signal" (Try again); unavailable = "Can't find your location" (Try again). V6 adds a "Not now" button when the action is "Try again" (`ui_v6.js:717-727`). Mid-session permission revoke → HUD "GPS Off" (`map.js:704-716`). Returning to the app resumes a stalled stream (`aap.js:7782-7785`).

Edge cases:
- Double/triple tap: every tap re-runs press + spin (restart via reflow) and a fresh `getCurrentPosition`; the pulse restarts cleanly. No debounce on the snap by design (`map.js:1008-1016`).
- Rotated map (flag off by default, `aap.js:192`) would break the 40 px check.
- Huge accuracy radius (e.g. 5 km on Wi-Fi) is drawn as-is; zoom 18 then shows only the inside of the accuracy circle.

---

### 3. Info pill (weather · currency) — top of map

`#v6InfoPill` (`index.html:550-558`), driven by `refreshInfoPill` (`ui_v6.js:281-304`).

| Element | Action | Result | Code |
|---|---|---|---|
| Weather half `#v6InfoWeather` | Tap | `openWeatherDrawer()` (weather sheet — another auditor) | `index.html:551` |
| Currency half `#v6InfoCurrency` | Tap | `openCurrencyDrawer()` | `index.html:555` |
| Visibility | Settings toggles `compass_show_weather_capsule` / `compass_show_currency_capsule`; whole pill hidden if both off; separator only when both | `ui_v6.js:284-292` |
| Tabs | Hidden on non-map tabs | `style.css:1753` |

**Data path:** the hidden legacy widget `#mapWeatherWidget` is rendered by `refreshMapWeatherWidget` (`map.js:2244-2309`); a `MutationObserver` mirrors it into the pill (`ui_v6.js:790-793`) by regex-reading "NN°C" and copying the FA icon class.
- Place rule: trip city if one is selected and you're not there, else live GPS, else last-known GPS (`map.js:2251-2267`, `aap.js:132+`).
- No coords → animated sun/cloud/rain fallback in the hidden widget → pill shows "—°" (`map.js:2214-2224`, `ui_v6.js:296`).
- Cache hit (weatherCache TTL) → instant; else at most 1 network call per 10 min (comment says 15) (`map.js:2201,2275-2296`).
- Retry while "—°": at 5 s, 15 s, 45 s, then every 2 min (`ui_v6.js:804-811`). Trip city change → forced refresh (`ui_v6.js:768-771`).
- Currency text = `#mapCurrencyRateA` text, "Exchange" → "Currency" (`ui_v6.js:302-303`).

States: loading/no data "—°" + "Currency"; offline → stays "—°" (no offline label); error → silent.
Accessibility: both halves are buttons with `aria-label`; the temperature itself is not in the label (screen reader hears "Open weather" only).

---

### 4. Spots-in-view pill and sheet

#### 4.1 Pill `#v6SpotsPill` (`index.html:562-564`)

| Rule | Detail | Code |
|---|---|---|
| Count | Spots from `getFilteredDatasetRows()` whose real-or-city-centre coords are inside the current bounds | `ui_v6.js:309-321` |
| Text | "1 spot here" / "N spots here"; hidden when 0 | `ui_v6.js:331-338` |
| Refresh | 120 ms debounce on `moveend/zoomend` and after every classic marker plot | `ui_v6.js:799,782` |
| Hidden when | not Map tab; itinerary day on (day bar replaces it); sky overlay on; FAB open (faded) | `style.css:1754,2687,2267,1807` |

#### 4.2 Sheet `#v6SpotsSheet`

**Flow 4.2.1 — browse spots in view**
1. Tap pill → closes FAB menu, hides FAB, overlay shown, sheet slides up (`ui_v6.js:341-374`).
2. Title "N spots in view". Rows: category icon, name, "★" + category, "· Done" (done rows at 50 % opacity), distance.
3. Sort: starred first, then distance. Distance origin = you if your position is inside the view, else map centre (`ui_v6.js:345-349`).
4. Max 150 rows rendered (no "more" notice) (`ui_v6.js:356`).
5. Tap a row → sheet closes, map `setView(spot, max(zoom,16))`, after 380 ms the spot card opens (`ui_v6.js:380-390`).
6. Close: X, overlay tap, Escape (`ui_v6.js:670,677-678`).

Empty: "No spots in this area. Zoom out or change filters." (`ui_v6.js:353-354`) — normally unreachable because the pill hides at 0.
Distance format: <1 km → nearest 10 m; <10 km → 1 decimal; else integer km (`ui_v6.js:328`).
Accessibility: sheet `role=dialog` but no `aria-modal`, no focus move into the sheet, no focus return.

---

### 5. Spot card tray (`#mapDetailTrayHUD`)

Markup `index.html:940-989` (body-level, `role=dialog`, `aria-label="Spot details"`). Opened by `revealMapItemDetailTrayHUD(spot, isStarred)` from: map pin tap (`map.js:1671`), spots sheet (`ui_v6.js:388`), day pin / day sheet row / stop ‹ › (`itin_map_v6.js:428`), Saved list row (`spots_v6.js:309`), tasks panel (`aap.js:8991-8996`).

#### 5.1 Open

| Step | Detail | Code |
|---|---|---|
| Freeze | `_mapDetailTrayVisible = true` (blocks auto-fit, geocode re-fit, day fit) and snapshot of centre+zoom | `map.js:1679-1687`, `272`, `1390`, `itin_map_v6.js:315` |
| Stale-close fix | If a close animation is still pending, its `animationend` handler (`tray._closeHandler`) is removed so it can't hide the new card; `flipped` and `tray-spring-out` removed (always opens on the front) | `map.js:1694-1696` |
| Chrome | FAB hidden; `#trayBlurBackdrop` (z-488, below the nav z-490 so tabs stay tappable) shown | `map.js:1689-1702`, `index.html:74` |
| Animation | `tray-spring-in` → V6 override `v6SheetUp` 0.28 s; class removed on `animationend` | `map.js:1962-1966`, `style.css:2521` |
| V6 polish | hours split into day/time columns + today highlighted; Star shows "Starred" with `aria-pressed`; "Open link" hidden when no link | `ui_v6.js:625-653,742` |
| Day context | If an itinerary day is on and the spot is a stop → "Stop N of M" block (§8.8) | `itin_map_v6.js:439-479,520` |
| Booking calm | "No booking required" style on the back face when not needed | `spots_v6.js:334-346` |
| Closed today | If today's hours line contains "closed" and the spot isn't done → bubble at the Details button after 480 ms: "Closed today — tap Extra Info for the full schedule." Stays until any tap | `map.js:1971-1980`, `2042-2098` |

#### 5.2 Front face

| Element | Action | Result | Code |
|---|---|---|---|
| Category • City badge | — | Icon + category (default "General") + city (default "Global") | `map.js:1710-1719` |
| Title | — | Name or "Unnamed spot"; done = grey + strike-through | `map.js:1707,1721-1727` |
| Weather fact | — | No real coords → crossed-out cloud. Coords → faint cloud, then async "icon NN°" | `map.js:1738-1761` |
| Distance fact | — | `spot.distStr` (HTML). Contains "Missing Location" → amber; else pink. Hidden in day mode when you're not within 30 km of the stop (`v6-day-farcard`) | `map.js:1729-1736`, `itin_map_v6.js:455`, `style.css:2749` |
| Notes | Long-press / drag gestures (`handleNote*`) | Note-copy gesture handlers (owned by aap) — "No notes yet." if empty | `index.html:955`, `map.js:1708` |
| Directions `#trayActionBtn` | Tap | `maps_url` → open in new tab; else real lat/lon → Google Maps `?q=`; else bubble "This spot has no map location yet". Label switches to "No location" when no destination | `aap.js:6410-6427`, `map.js:1768-1779` |
| Open link `#trayOpenReferenceBtn` | Tap | Opens `instagram_url` in a new tab (`noopener`). Hidden when empty | `map.js:1763`, `ui_v6.js:648-652`, `index.html:958` |
| Tickets and booking | Tap | Opens `ticket_url`; row only if a ticket URL exists and the spot isn't done | `map.js:1781-1787,1912-1914` |
| Star / Unstar | Tap | Label + gold glow swap at once; amber flash; on the 2nd frame `updateCloudAction(rowid,'toggle_priority','Starred'|'Normal')` → Undo snackbar "Starred X" / "Unstarred X" (5 s). Repeat taps toggle (closure kept in sync). Card stays open | `map.js:1805-1846`, `spots_v6.js:320-333`, `filter_v6.js:107-128` |
| Mark done / Not done | Tap | `updateCloudAction(rowid,'update_status','Done'|'Pending')` then card closes; snackbar "X marked visited / not visited" + Undo | `map.js:1799-1803`, `spots_v6.js:328-330` |
| Add to trip (V6) | Tap | Finds future/current trips in the **same city**. None → dialog "No trip for this city yet". Else card closes and the "Add {spot}" sheet lists trips × days (days already holding the spot disabled, "Already on Day N."). Pick a day → inserted, re-timed, saved; snackbar "{spot} added to Day N at HH:MM" + Undo | `itin_tab_v6.js:1327-1334,996-1010,976-989` |
| Details › | Tap | Adds `flipped` (3D flip to back) | `aap.js:7790-7794` |
| X | Tap | Close (§5.4) | `index.html:949` |

#### 5.3 Back face ("Details")

| Element | Content / action | Code |
|---|---|---|
| ← | Flip to front | `aap.js:7795-7798` |
| X | Close | `index.html:974` |
| About | `long_description` or "No description added yet." | `map.js:1848-1849` |
| Booking | Shown when `booking_requirement` is set and not "none"/"N/A"; calm style when no booking needed | `map.js:1867-1875`, `spots_v6.js:340-341` |
| Opening hours | Split on newline/`;`; V6 day/time columns; today row highlighted; empty → "Opening hours not added yet." | `map.js:1851-1865`, `ui_v6.js:627-638` |

#### 5.4 Close and the undo snackbar

Close paths: X (front/back), backdrop tap (`aap.js:7814-7819`), shared dropdown backdrop (`aap.js:7808-7810`), Mark done, Add to trip, any tab switch (`aap.js:651`), re-tap Map tab (same function, then early return).

`dismissMapDetailTrayHUDCard` (`map.js:1983-2035`):
1. Unfreeze + restore the snapshot view instantly (`animate:false`).
2. If the card is visible: remove any previous `_closeHandler`, add `tray-spring-out` (V6: `v6SheetDown` 0.2 s), and on the card's own `animationend` (child animations ignored) hide card, un-flip, hide both backdrops, show FAB. The handler is stored on `tray._closeHandler` so a re-open within 200 ms cancels it (the "stale close" fix, also noted in `BACKLOG.md:115`).
3. If already hidden → immediate cleanup.

Undo snackbar: `#v6Snack` (`role=status`, `aria-live=polite`), 5 s, one at a time (a new one replaces the old) (`filter_v6.js:107-128`).

#### 5.5 Distance rules on the card

| Opened from | distStr | Code |
|---|---|---|
| Map pin / spots sheet | Enriched row from `getFilteredDatasetRows()` (`aap.js:6330`): "Missing Location", GPS-off text, or distance | `aap.js:6330` |
| Saved list (V6) | "No location" when no coords; empty when no GPS or > 50 km; else km text | `spots_v6.js:305-309` |
| Day pin | Filtered row if present, else `''`; hidden unless you're within 30 km | `itin_map_v6.js:426-427,455` |

Inconsistency: the amber style checks for "Missing Location" only, so the Saved list's "No location" shows in pink (`map.js:1732` vs `spots_v6.js:308`).

#### 5.6 Done spots on the card

Everything dimmed individually so Undo stays live (`map.js:1877-1927`): grey face, badges 35 %, weather 30 %, distance grey; Open link, Directions, Details, Star get `opacity-40 pointer-events-none`; tickets hidden; "Not done" button active (muted pink). Result: for a done spot you cannot open Details (hours/description) or get Directions.

#### 5.7 No-location spots
- No real coords, known city → pin at the city centre (looks exact); card says "No location" on Directions, weather crossed out, distance "Missing Location" (amber) (`map.js:1771-1775,1744-1747`).
- Unknown city → no pin; reachable only from the Saved list.

---

### 6. FAB "+" radial menu and Directions (route planner)

#### 6.1 FAB

`#globalFloatingActionPlusButton` (`index.html:1304-1308`, bottom-left, accent rounded square `style.css:1886-1891`).

| Element | Action | Result | Code |
|---|---|---|---|
| + | Tap | `toggleFabMenu()`: 3 satellites spring out on a quarter-circle (staggered 0/70/140 ms), cone glow, + rotates 45° to ×; `body.v6-fab-open` fades spots pill and off-screen chips | `aap.js:1201-1216`, `style.css:838-905,1807,2684`, `ui_v6.js:783-786` |
| × (open) | Tap | Collapses (reverse stagger) | same |
| Anywhere else | Tap (capture phase) | Collapses | `aap.js:1254-1261` |
| Satellite 1 "Directions" | Tap | Close menu → `v6OpenRouteSheet()` | `index.html:1286-1289` |
| Satellite 2 "Add spot manually" | Tap | Close menu → Quick Add modal (`#quickAddModal`, close via its × ) | `index.html:1292-1295`, `aap.js:838` |
| Satellite 3 "AI Assist" | Tap | Close menu → `openAIAssistNotepad()` | `index.html:1298-1301`, `aap.js:864` |

Hidden when: spot card open (`map.js:1701`); any V6 sheet open (`_setFabsVisible(false)` → `fab-drawer-suppressed`) (`aap.js:1228-1237`); inside a trip (`style.css:3051`). The FAB is not limited to the Map tab.
Accessibility: main FAB has no `aria-label`/`aria-expanded` (icon only). Closed satellites are `scale(0)`, `opacity:0`, `pointer-events:none` but still in the tab order (no `hidden`/`tabindex=-1`) (`style.css:858-861`).

#### 6.2 Directions sheet `#v6RouteSheet`

**Open:** satellite 1 → switches to Map tab if needed, overlay + slide-up, FAB hidden, Show Route state re-evaluated (`ui_v6.js:459-465`).
**Close:** × , overlay tap, Escape (`ui_v6.js:466-470,670,690-691`), or automatically when a route is drawn successfully (`ui_v6.js:694-702`).

| Control | Action | Result | Code |
|---|---|---|---|
| Broom (Clear inputs) | Tap | Empties link/start/end, hides status, disables Show Route | `index.html:1170`, `aap.js:6852-6863` |
| Maps Link / Coordinates tabs | Tap | Switches input panel; highlight | `aap.js:6784-6806` |
| Link textarea | Type/paste | Show Route enabled when >10 chars | `aap.js:6828-6849` |
| Start / End inputs | Type | Enabled when both >2 chars | same |
| Car / On Foot | Tap | Sets OSRM profile `driving` / `foot`; Car default; not persisted | `aap.js:6809-6825`, `map.js:3763` |
| Show Route | Tap | Flow 6.2.1 | `aap.js:6869-6935` |
| Clear Route | Tap (only when a route exists; replaces Show Route) | `sgClearRoute()` | `index.html:1227-1230`, `map.js:3808-3815,3877-3884` |

**Flow 6.2.1 — show a route**
1. Status "Finding route…", button disabled.
2. Link mode: empty → "Paste a Google Maps link first"; `goo.gl` / `maps.app` → "Please use the full Maps link, not a short URL"; parse `saddr/daddr`, `/maps/dir/A/B` numeric, Google data blob `!1d!2d`, then Nominatim by place name; fail → "Couldn't read coordinates from that link — try the Coordinates tab" (`aap.js:6886-6899`, `map.js:3560-3623`).
3. Coordinates mode: decimal "lat, lon" or DMS; bad → "Invalid start/end — use "lat, lon" format" (`aap.js:6902-6908`, `map.js:3510-3544`).
4. "Fetching routes…" → OSRM public demo, up to 3 alternatives, previous request aborted (`map.js:3649-3678,3761-3767`).
5. Success: all routes drawn pink with a dark casing in a pane below markers; map `fitBounds` (pad 56); route HUD `#rteInfoHUD` (distance, duration of the best route, "+N alt", ×); saved to `save2go_rte_v1`; sheet closes (`map.js:3694-3743,3777-3795`, `ui_v6.js:698`).
6. Failure: red status ("OSRM error 400: …", "No route found between those points", etc.); button re-enabled; sheet stays open (`aap.js:6929-6933`).

Route HUD × → `sgClearRoute` (abort, remove lines, hide HUD, swap buttons, delete storage) (`index.html:1017-1020`).
Offline: OSRM fetch rejects → "Failed to fetch"-style message in red (**Unverified** exact text). Restored routes need no network (`map.js:3824-3847`).

#### 6.3 Add spot manually / AI Assist (open/close only)
- Add spot: `toggleQuickAddModal(true)` shows a full-screen bottom form (`index.html:1310+`); × calls `toggleQuickAddModal(false)`. The FAB is not suppressed while it is open (z-9999 modal covers it).
- AI Assist: `openAIAssistNotepad()` (`aap.js:864`) — internals belong to another auditor.

---

### 7. Sky overlay (stargazing / light pollution) and daylight mode

#### 7.1 Turning it on/off

| Entry | Result | Code |
|---|---|---|
| Weather sheet → "Show sky overlay on map" (`v6ShowSkyOnMap`) | Turns on if off, closes weather sheet, switches to Map, `flyTo` trip city / you at ≤ zoom 9 (0.8 s) | `ui_v6.js:487-496` |
| Weather sheet toggle `#sgHeatmapToggle` (`sgToggleHeatmap`) | On: radius row, closes weather sheet, `sgActivateOverlay(km)`, legend bar, labels on. Off: hides bar, closes controls, labels reset, deactivates | `aap.js:9008-9075` |
| Sky bar × (V6) | `sgTurnOffHeatmap()` | `ui_v6.js:521-525`, `aap.js:9160-9167` |
| Sky controls "Turn off sky overlay" | same | `index.html:764` |
| Controls "Colour layer" off | Treated as full turn-off (toggle snaps back on) | `aap.js:9131-9140` |

#### 7.2 What the overlay does (`map.js:2341-3470`)
- Light-pollution tiles (Falchi 2022, opacity 0.55, z 3–12) (`map.js:2348-2362`).
- Canvas over the map with colour blobs (score 0–100 → red…violet) from a Fibonacci grid of 13–49 points depending on radius (default 150 km) (`map.js:2971-3003`, `3205-3240`).
- Centre = the "one place rule" (trip city or you), not the map view (`map.js:2496-2512`).
- Data: Open-Meteo hourly per point (chunks of 5), LP tile pixel → Bortle, aerosol (AOD), 7Timer calibration, solar altitude, moon (`map.js:2899-2951,3025+`).
- While loading: dashed violet ring of the radius (`map.js:2954-2969`).
- Pan/zoom: instant redraw; full refetch 800 ms after the last move (`map.js:2480-2493`).
- Score labels ("NN%") on by default; tap a label → `setView` z15 + bottom "spot detail" HUD (`#sgSpotHUD`) with score, best window, moon, Bortle, cloud, humidity, hourly strip; More/Less expands (`map.js:2441-2459,3344-3460`).

#### 7.3 Sky legend bar (V6)
- The old vertical pill is restyled to a bottom bar: "★ Sky overlay", note, ×, Poor→Best gradient, moon %, darkness status, best window (`ui_v6.js:511-528`, `style.css:2247-2266`). Moves up to 160 px when the day bar is on (`style.css:2688`).
- Tap bar → controls drawer (`sgOpenHeatmapControls`, lifted to `<body>` by V6, FAB hidden while open) (`index.html:653`, `ui_v6.js:760-762`, `aap.js:9089-9116`). Drawer: colour guide, Colour layer toggle, Score labels toggle, Turn off.
- Spots pill hidden while sky is on (`style.css:2267`).

#### 7.4 Daylight mode
`syncSky` sets `body.v6-sky-day` when the darkness chip text matches /day/ ("Daytime"); the canvas drops to 28 % opacity and the bar note reads "Daylight now – scores apply after dark" (`ui_v6.js:498-508`, `style.css:2268`, `map.js:2746`). Re-synced by a `MutationObserver` on `#sgDarknessStatus` (`ui_v6.js:764-765`).

States: offline → grid fetches return null → blobs from fallback scores or nothing (**Unverified** visual); no error message.

---

### 8. Itinerary day on the map (`itin_map_v6.js`)

Active when `activeItineraryFilter` is set and the tab isn't Itinerary (`itin_map_v6.js:504`). Entry points: filter sheet / day picker (`applyItineraryDayFilter`, `aap.js:1487-1522`), trip "Map" button per day (`BACKLOG.md:123`), day sheet ‹ › (§8.7). Turning on a day clears category filters and auto-selects the trip city if none (`aap.js:1489-1509`).

#### 8.1 Day context and states (`ctx`, `itin_map_v6.js:79-118`)
- Only real coordinates count; stops without them are "no location" (left off the map, noted in the day sheet) (`itin_map_v6.js:91-96,408`).
- Day is past / today / future / unknown (no date).

| State | Rule | Pin look | Code |
|---|---|---|---|
| done | `isDone` or spot status Done | ✓ | `:95,106` |
| skipped | in `localStorage v6_itin_skipped` (this device only) | ⏩ | `:73-75,97` |
| now | today, start ≤ now < end | big pin, "Now · until HH:MM", halo | `:108,191` |
| overdue | today, now ≥ end, not done | "Was due HH:MM", amber leg | `:109,193` |
| next | first open stop that is now/upcoming | big pin, "HH:MM · Up next" (today) / "Next · HH:MM" / "First · HH:MM" (future) | `:113-115,192` |
| upcoming | otherwise | number; time label only at zoom ≥ 16 | `:110,112,194` |
| missed | past day, not done/skipped | "Not done" | `:111,337` |

Stop 1 (not done) gets a "Start" flag (`:199`).

#### 8.2 Pins, ranges, fan-out (`renderDayOnMap`, `:126-187`)
- Stops within 34 px on screen group into a **range** pill ("1–3", "1, 4"); all done → ✓ prefix; the next/now stop keeps its label below ("4 · 12:15 · Up next") (`:140-171,209-239`).
- Tap range at zoom < 17 → `fitBounds` the group (pad 90, maxZoom 18). At ≥ 17 → **fan-out**: pins spread on a 34 px circle around the group centre; stays fanned until the day changes (`:230-237,150-160`).
- Tap pin → spot card with day context (§8.8) (`:206`).
- z-order: now/next 2000 > range with next 1900 > upcoming (1000 − index) > done 0 (`:205,229`).
- Accessibility: pins have `title` and `keyboard:true`; inner HTML has `aria-label` "Stop N: name" (`:197,205`).

#### 8.3 Legs and arcs (`addLeg`, `:240-276`)

| Leg kind | Rule | Style |
|---|---|---|
| done | before the next stop, or all legs on a past day | solid grey |
| next | into the next stop | solid violet, 4 px, arrow |
| up | later | dotted violet, arrow every 3rd leg |
| overdue | into an overdue stop | dotted amber |
| > 50 km | any kind | curved arc (2 px, dashed) + "NNN km" label at the midpoint |

Arrows only when the leg is > 70 px on screen. Legs between stops drawn at the same spot are skipped (`:178`).

#### 8.4 Off-screen chips (`updateOffscreen`, `:279-310`)
- Only on the Map tab, only when some (not all) stops are outside the view.
- Off-screen stops within 150 km of each other form one chip "→ 5–7 · 900 km" (distance from the map centre to the nearest), placed on an inset ellipse in that direction (8 sectors), clear of the header and day bar.
- Tap chip → 1 stop: `setView` z15; many: `fitBounds` (maxZoom 16) (`:549-556`).
- Faded while the FAB menu is open (`style.css:2684`).

#### 8.5 Smart fit (`fitDay`, `:313-324`, replaces `autoFitMapToItineraryDaySpots`)
Runs 380 ms after a day is applied (`aap.js:1519-1521`) and after the type filter closes (`aap.js:830-832`). Skipped while the spot card is open. Picks the stop with the most neighbours within 50 km → fits that group (top pad 140, bottom 170, maxZoom 17); 1 stop → z16. Far stops become off-screen chips. Unlocks the camera.

#### 8.6 Day bar `#v6DayBar` (`updateBar`, `:341-363`)

| Situation | Top line | Main | Sub |
|---|---|---|---|
| No stops | "Tue 14 Jul · Day 2" | No stops planned | — |
| Past day | date · Day N | This day is over | "3 of 10 done" |
| Has next/now | "Up next · in 25 min" / "Now · until 13:15" / "Next stop · Tue 14 Jul" | "4 · Name" | "12:15–13:15 · ~8 min walk" (walk from you if within 30 km today, else from previous stop; > 50 km → "900 km away") |
| Only overdue left | "2 stops overdue" (amber) | first overdue | "Mark done or skip" |
| All done | All stops done | "Trip · Day N" | — |

Right side "done/total" and ↑ chevron. `aria-label` = full sentence + "Open day plan". Hidden off the Map tab. Tap → day sheet. Replaces the spots pill (`style.css:2687`).

#### 8.7 Day sheet `#v6DaySheet` (`:373-416`, `index.html:1139-1151`)
- Header: ‹ previous day / › next day (suggested days skipped; disabled at ends), trip title · city, progress bar, "N of M done" + "this day is over" / date.
- Rows: state pin, name, time ("No time set"), "· fixed time", "· no location", state text. Tap → sheet closes, map `setView(stop, ≥16)`, card opens after 380 ms (0 with reduced motion). No-location rows open the card without moving the map.
- Hint "N stops have no location and aren't on the map."
- **Open in trip** → closes sheet, `v6OpenTripDay(itinId, dayIndex)` (Itinerary tab at that day) (`:536`, `itin_tab_v6.js:602`).
- **Turn off day** → closes sheet, `v6ClearItineraryDay()` (restores paused categories), bar hidden (`:537`, `filter_v6.js:197-212`).
- Close: ×, overlay, Escape. FAB returns 200 ms after close.
- `role=dialog`, `aria-modal=true`, `aria-labelledby`.

#### 8.8 Stop card context (`injectCardContext`, `:439-479`)
Inserted under the facts row when the opened spot is a stop of the active day:
- "Stop N of M · Day D" with ‹ › (disabled at first/last). ‹ › skip no-location stops, `panTo` the stop and re-open the card (`:430-438`).
- Chips: time ("No time set"), state text, "Fixed time".
- Getting there: "~8 min walk · 650 m from stop 3 · leave by 12:07" (leave-by only today, for next/upcoming); > 50 km → "900 km from stop 3".
- Planner reason (💡) when present and not done.
- **Skip this stop / Undo skip** → toggles device-local skip, re-renders map + bar + sheet, toast "Skipped X" (no toast on un-skip) (`:480-489`).
- Distance badge hidden unless you're within 30 km (`:455`).
- Opening a non-stop spot removes the block (`:446`).

#### 8.9 Refresh, toast, motion
- 60 s ticker re-renders while a day is on, Map tab visible and page visible (`:559`).
- "Order updated" toast whenever the stop order signature changes within the same day (`:132-135`).
- Enter animation (pins pop staggered 60 ms, legs draw) for 1.2 s after a day change; off with `prefers-reduced-motion` (also halos static) (`:30,133,185`, `style.css:2669-2671,2741-2744`).
- Errors in the day renderer fall back to the classic renderer (`:505`).

---

### 9. Header chips — visible effect on the map

`renderChips` (`ui_v6.js:217-258`); row `#v6ChipRow`.

| Chip | Tap | Map effect | Code |
|---|---|---|---|
| ★ Starred | `togglePriorityFilterCapsule()` | Only starred pins; fit button uses starred subset | `ui_v6.js:261`, `map.js:1273-1298` |
| 📍 City / "All cities" | Opens filter sheet | City change → re-plot; geocode re-fit if needed | `ui_v6.js:262`, `map.js:272-277` |
| "Day 1 · Tue 14 Jul" × | Turn off day | Back to classic pins; categories restored | `ui_v6.js:233-241,265,269-276` |
| Custom filter × | Turn off that filter | Re-plot | `ui_v6.js:243-245,264` |
| Category chips (top 3 for the city; hidden while a day is on) | Toggle category | Re-plot | `ui_v6.js:248-252,263` |
| Sliders "Filters" (+count) | Opens filter sheet | — | `ui_v6.js:256,262` |

Chips re-render twice after a tap (0 and 340 ms) and after many state functions (`ui_v6.js:266-267,775-778`).

---

### 10. Cross-tab and global interactions

| Scenario | What happens | Code |
|---|---|---|
| Switch tab with card open | Card closes with its 0.2 s animation (it is body-level so it finishes over the new tab), saved view restored, FAB back | `aap.js:651`, `map.js:1983-2022` |
| Re-tap Map tab | Card closes, filter sheet closes, nothing else | `aap.js:650-654` |
| Return to Map | `invalidateSize` + saved view at 50 ms (no animation), hidden-spots check, weather, holiday button; day bar + off-chips recomputed | `aap.js:701-718`, `itin_map_v6.js:525` |
| Leave Map | Hidden-pins UI cleared; day bar and off-chips hidden; info/spots pill hidden by CSS | `aap.js:719-723`, `itin_map_v6.js:281,345`, `style.css:1753-1754` |
| Directions from another tab | Switches to Map, then sheet opens | `ui_v6.js:460` |
| Sky "show on map" from weather | Switches to Map, flies to place | `ui_v6.js:490-494` |
| Route HUD / sky spot HUD | Body-level, **not** hidden on other tabs | `index.html:1000,1030` |
| Escape key | Closes hub, spots sheet, Directions sheet, day sheet (not the spot card) | `ui_v6.js:670`, `itin_map_v6.js:557` |
| GPS fixes while on another tab | Still update dot and (if locked) move the hidden map | `map.js:797-818` |

---

### 11. Numbered end-to-end flows (quick reference)

1. **Look around** — open app → curtain (≤3 s) → map at saved view → GPS fix moves map to you (pre-locked) → drag to explore (lock breaks; compass gets the pink "explore" border) → pins re-plot on each stop.
2. **Find myself** — tap compass → press + spin → map snaps to you at z18 (or, if already centred, rings + "You're here") → background fine-tune.
3. **GPS blocked** — tap compass → "Location is blocked" dialog → OK. Recenter does nothing else until permission changes (then the poll path recovers).
4. **Fit my city** — pick a city chip → tap expand → fits all city pins (pink pulse if already fitted; bubble if no city / no pins / no starred).
5. **Open a spot** — tap pin → card springs up over a blur → Directions / Open link / Tickets / Star (stays open, Undo snackbar) / Mark done (closes, Undo) / Add to trip (sheet) / Details (flip) → × or backdrop → view restored.
6. **Spots in view** — tap "N spots here" → sheet sorted starred-then-near → tap row → map zooms (≥16) → card opens.
7. **Route** — + → Directions → paste full Google Maps link or coordinates → Car/On Foot → Show Route → sheet closes, pink route + HUD → × on HUD clears it.
8. **Sky** — weather sheet → "Show sky overlay on map" → map flies out (≤ z9) → colour blobs + % labels → tap a % → z15 + detail HUD → bar × to turn off.
9. **Day on map** — choose a day → classic pins become numbered stops, legs, day bar "Up next · in 25 min" → smart fit → tap bar → day sheet (‹ › days, rows, Open in trip, Turn off day) → tap stop → card with "Stop 4 of 10", ‹ ›, Skip.

---

### 12. Issues

Severity: **High** = broken flow or likely user-visible failure; **Med** = wrong/inconsistent behaviour or notable risk; **Low** = polish, edge case, a11y nit.

| # | Sev | Issue | Evidence |
|---|---|---|---|
| 1 | High | **Tasks "Directions" crashes the map card.** `tasksSpotPanelViewOnMap` passes a raw `travelSpots` row (no `distStr`) to `revealMapItemDetailTrayHUD`; `spotObj.distStr.includes(...)` throws. By then the FAB is hidden, the blur backdrop is shown and `_mapDetailTrayVisible` is true, but the card never appears — the user sees a blurred map until they tap it. | `aap.js:8982-8996`, `aap.js:8699` (comment: rows never carry distStr), `map.js:1679-1702,1730-1732`, `index.html:1631` |
| 2 | High (Unverified at runtime) | **Sky overlay blocks pin taps.** With score labels on (default every activation) the full-map canvas switches to `pointer-events:auto` at z-index 450 inside the Leaflet container, above the map pane (markers). Taps that miss a label hitbox do nothing; markers can't be opened while the overlay is on. Panning still works because events bubble to the container. | `map.js:2436-2438,3274-3279`, `aap.js:9041-9047` |
| 3 | Med | **Recenter doesn't move the map when there is no cached fix.** If `cachedUserCoords` is null (first use, or after the stream failed), the press only starts GPS; the camera is not locked, and the success handler deliberately doesn't lock, so the first fix doesn't centre the map. After any GPS error the lock is also cleared (`isCameraLocked=false`), so "Try again" → fix → map stays put. | `map.js:1090-1102,1158-1162`, `792-795,816-818`, `756,831,842,853` |
| 4 | Med (Unverified) | **watchPosition `timeout:15000` + `maximumAge:0` can fire TIMEOUT on a still device**, which shows the "No GPS signal" dialog mid-task and stops the stream. Matches the open BACKLOG item "Location error dialog interrupts tasks". | `map.js:839-849,863`, `BACKLOG.md:125,137,167` |
| 5 | Med | **Unescaped sheet data in the card's `innerHTML`.** Category and city (badge), opening-hours tokens and `distStr` are injected as HTML. Data comes from the sheet / Add-spot form / AI Assist, so a value like `<img onerror=…>` would run. (`polishSpotCard` escapes hours later, but only after the first injection.) | `map.js:1715-1719,1730,1860`, `ui_v6.js:635` |
| 6 | Med | **Stepping stops (‹ ›) then closing snaps back.** `stepStop` starts an animated `panTo`, then immediately re-opens the card, which re-snapshots the view while the pan is just starting; on close the map restores that (old) view, not the stop you ended on. | `itin_map_v6.js:430-438`, `map.js:1682-1686,1988-1995` |
| 7 | Med | **Two different "fit the day" rules.** The rail's Fit button in day mode uses classic logic (includes city-centre guesses, maxZoom 15, all stops → zooms out to the continent if one stop is abroad) while the automatic fit uses the V6 main-group rule (real coords only, ≤50 km group, far ones as chips). | `map.js:1210-1236` vs `itin_map_v6.js:313-324` |
| 8 | Med | **Fanned-out pins still overlap.** Fan-out uses fixed degree offsets (0.00018° lat / 0.00022° lon ≈ 4–5 px at zoom 15, ~10 px at 16) for 36 px pins, so pins in a fanned cluster can't be tapped individually until about zoom 18. | `map.js:1548-1553` |
| 9 | Med | **City-centre fallback pins look exact.** Spots without coordinates are drawn at the city centre with the same pin style (they pile into one cluster at the centre), while the day view intentionally refuses this guess. | `map.js:177-192,1663-1666`, `itin_map_v6.js:91`, `BACKLOG.md:26` |
| 10 | Med | **Sky overlay re-downloads everything on every pan/zoom.** 800 ms after any move it aborts and refetches 13–49 Open-Meteo forecasts, AOD, 7Timer and all LP tiles (cache cleared) — even though the centre is the fixed place target, not the view. | `map.js:2480-2493,2899-2951,2922,2971-2979,3025-3060` |
| 11 | Med (Unverified) | **"On Foot" likely returns car routes.** The public `router.project-osrm.org` demo is generally car-only; the `foot` profile may be ignored, so walking times are driving times. | `map.js:3654-3655,3763` |
| 12 | Med | **Phone share links rejected.** `maps.app.goo.gl` / `goo.gl` (what Google Maps "Share" gives on phones) are refused with "Please use the full Maps link". | `aap.js:6890-6892` |
| 13 | Med | **Map markers are not accessible.** Normal pins and cluster cubes have no `title`, label or keyboard access (only day pins do). | `map.js:1569-1571,1655-1669` vs `itin_map_v6.js:205` |
| 14 | Low | Async tray weather can land on the wrong card: the result for spot A is written into the badge even if spot B is now open (no id check). | `map.js:1752-1758` |
| 15 | Low | "Closed today" bubble timer (480 ms) isn't cancelled when the card closes quickly → bubble appears pointing at a hidden button. | `map.js:1971-1980` |
| 16 | Low | Distance badge colour rule checks only "Missing Location"; Saved-list opens pass "No location", shown in pink instead of amber. | `map.js:1732-1736`, `spots_v6.js:308` |
| 17 | Low | Done spots: Details, Directions, Open link and Star are disabled, so you can't read hours/description or navigate back to a visited place. | `map.js:1904-1922` |
| 18 | Low | Prev/Next stop buttons are enabled by index only; if all earlier/later stops have no location the tap does nothing. | `itin_map_v6.js:433-434,471-472` |
| 19 | Low | "Order updated" toast fires on any change to the stop list (add/remove too), not only reorders. | `itin_map_v6.js:132-135` |
| 20 | Low | Off-screen chips: sector −4 and +4 are the same direction (west) but aren't treated as a clash, so two chips can overlap on the left edge. | `itin_map_v6.js:294-296` |
| 21 | Low | Day "enter" pop animation replays on any re-render within 1.2 s (e.g. the `moveend` from the automatic fit 380 ms later), so pins pop twice. | `itin_map_v6.js:133,185`, `aap.js:1519-1521` |
| 22 | Low | Every `moveend/zoomend` clears and rebuilds all markers (and in day mode recomputes context, legs and chips); with many spots this can stutter on low-end phones. | `map.js:396-410,1453-1455`, `itin_map_v6.js:126-129` |
| 23 | Low | Camera tug-of-war at launch: saved view → route-restore `fitBounds` at 900 ms → GPS first fix `setView` (pre-locked). "Resume where I left off" only holds when GPS is off. | `map.js:321-334,425,3740`, `aap.js:7745-7748` |
| 24 | Low | Compass "following" and "GPS off" look identical; only free-explore has a cue. No `aria-pressed`/state text. | `map.js:1180-1190` |
| 25 | Low | Route HUD and sky spot HUD are body-level and are not hidden on the Saved / Itinerary tabs (**Unverified** visually). | `index.html:1000,1030`, `style.css:2121` |
| 26 | Low | Escape doesn't close the spot card; card/spots/route sheets don't move or trap focus; spots and route sheets lack `aria-modal`. | `ui_v6.js:670`, `index.html:940,1165,1267` |
| 27 | Low | FAB has no `aria-label`/`aria-expanded`; closed satellites stay in the tab order. | `index.html:1286-1308`, `style.css:858-861` |
| 28 | Low | Spots sheet silently caps at 150 rows. | `ui_v6.js:356` |
| 29 | Low | Nominatim call sets a `User-Agent` header (ignored by browsers) that hard-codes a personal email in shipped code. | `map.js:205` |
| 30 | Low | "Add to trip" only offers trips whose city string matches exactly; Directions on a stop whose spot no longer exists in `travelSpots` is a silent no-op. | `itin_tab_v6.js:998`, `aap.js:6413-6414` |
| 31 | Low | No offline cue on the map: tiles fail silently (curtain lifts at 3 s), weather stays "—°", routes fail with a raw error. | `map.js:453`, `ui_v6.js:296`, `aap.js:6929-6930` |
| 32 | Low | Stale CSS comment: compass spin "only plays when actually moving" — it now plays on every press (intended). Weather throttle comment says 15 min, constant is 10 min. | `style.css:296`, `map.js:2192,2201,2290` |

---

### 13. Suggestions

1. **Fix #1 at the source:** in `revealMapItemDetailTrayHUD` default `distStr` (`const d = spotObj.distStr || ''`) or have `tasksSpotPanelViewOnMap` look up the enriched row via `getFilteredDatasetRows()` (same pattern as `itin_map_v6.js:426-427`). Also rename the tasks button (it opens the map, not directions).
2. **Sky labels without blocking the map:** keep the canvas `pointer-events:none` always and hit-test label taps from a Leaflet `map.on('click')` handler using `_sgLabelHitboxes`.
3. **Recenter with no fix:** set `isCameraLocked = true` when the user presses recenter even without cached coords, so the first fix centres the map; show "Finding you…" on the button meanwhile.
4. **GPS errors:** use `getCurrentPosition` for the first fix and a `watchPosition` without a short timeout (or ignore TIMEOUT after a first success); show errors as a non-blocking banner once per session (already planned in BACKLOG).
5. **Escape everything injected into `innerHTML`** (reuse the `esc` helper from the V6 files) in `map.js:1715-1719,1860`.
6. **Stop stepping:** after `panTo`, update `_savedMapViewForTray` to the target stop (or skip snapshotting when the card is already open).
7. **One "fit the day" rule:** make the rail Fit button call `fitDay` when a day is on.
8. **Fan-out in pixels:** compute fan offsets in screen pixels (like `itin_map_v6.js:155-158`) instead of fixed degrees.
9. **Approximate pins:** draw city-centre fallbacks with a dashed/hollow style and "Approximate location" on the card, or hide them like the day view does.
10. **Sky refetch:** only refetch when the place target or radius changes; on pan just redraw.
11. **Routing:** use a foot-capable OSRM server (e.g. routing.openstreetmap.de foot profile) or label On Foot as an estimate; resolve `maps.app.goo.gl` via a tiny redirect-follow proxy or explain how to copy the full link.
12. **Accessibility:** give pins/clusters `title` + `keyboard:true`; FAB `aria-label="Add"` + `aria-expanded`; `inert`/`tabindex=-1` on closed satellites; Escape closes the card; focus into sheets and back.
13. **Done spots:** keep Details and Directions enabled (only dim them).
14. **Small fixes:** guard tray weather with the current rowid; cancel the closed-today timer on dismiss; unify "No location"/"Missing Location" styling; show "Showing 150 of N" in the spots sheet; hide route/sky HUDs off the Map tab; distinguish "Order updated" from "Stop added/removed".
15. **Offline cue:** a small "Offline — map tiles may be missing" pill when `navigator.onLine` is false.


---

<a id="part-c"></a>
## Part C — Search & filters: header search, chips row, filter sheet, AI/keyword engine


Scope: header search bar, V6 filter sheet, filter chips row, AI/keyword search engine, effects on Map / Saved Spots / Itinerary tabs.
Method: read-only static analysis of `filter_v6.js`, `smart_search.js`, `ui_v6.js`, `aap.js`, `itinerary.js`, `index.html`, `BACKLOG.md`. All citations are `file:line` in the project folder. Anything not traced end-to-end in code is marked **Unverified**.

Script override model: classic scripts share globals; `filter_v6.js` reassigns `window.openUnifiedFilterSheet` / `closeUnifiedFilterSheet` (filter_v6.js:650-651) and wraps `applyItineraryDayFilter`, `_ssPhase2AI`, `_ssSetAiBadge` (filter_v6.js:654-694). Latest assignment wins.



### 0. Shared state and persistence (source of truth)

| State | Declared | localStorage key | Written by | Notes |
|---|---|---|---|---|
| `checkedCitiesStateArray` (single city in V6) | aap.js:58 | `compass_active_cities` | filter_v6.js:47-52, aap.js:1363/1377/1503/2064/6294 | Shared by Map, Saved Spots **and** Itinerary tab (itin_tab_v6.js:282-283). |
| `checkedFilterStateArray` (categories) | aap.js:57 | `compass_active_filters` | filter_v6.js:53-56, aap.js:1867/1490/2065 | Match is case-insensitive in the filter (aap.js:6343-6344). |
| `showStarredOnly` (spots) | aap.js:59 | `compass_starred_only` | aap.js:1284-1285 | Applied even while a day is on (aap.js:6335). |
| `itinShowStarredOnly` (trips) | itinerary.js:110 | `compass_itin_starred_only` | itinerary.js:1782-1786 | Used only on the Itinerary tab. |
| `hideCompletedSpotsStateBool` | aap.js:60 | `compass_hide_completed` (default **true**) | filter_v6.js:181-186 | Default on; turning it **off** counts as a filter (filter_v6.js:237). |
| `activeItineraryFilter` `{itineraryId, dayIndex}` | aap.js:63 | `compass_itinerary_filter` | aap.js:1495-1496, filter_v6.js:199-200 | Overrides city/category/search (aap.js:6339). |
| Paused categories | — | `v6_paused_categories` | filter_v6.js:191, 659; read 203-204 | Stash of categories while a day is on. |
| Search mode (AI/Keyword) | — | `v6_search_mode` | filter_v6.js:423-424 | Default `ai`. |
| Saved searches `_ssFilters` | smart_search.js:410 | `compass_custom_filters_<user>` | smart_search.js:1329-1339 | Per-user key (smart_search.js:395-403). |
| Active searches `_ssActiveIds` (OR union) | smart_search.js:412 | `compass_active_custom_filter_<user>` | smart_search.js:1332-1336 | Validated against filters on load (smart_search.js:429-435). |
| AI result cache | smart_search.js:411 | `compass_search_cache_v2_<user>` | smart_search.js:786-792 | Survives "Delete all saved searches" (filter_v6.js:406). |
| `_ssChipState` (tag on/off for current AI search) | smart_search.js:414 | **not persisted** | smart_search.js:868, 925; filter_v6.js:374 | Refinement survives reload only via `f.matchedRowIds` / `f.activeTags` (filter_v6.js:344). |

**Filter pipeline** `getFilteredDatasetRows()` (aap.js:6281-6373), applied in this order:
1. Deleted-itinerary guard: if the day's itinerary no longer exists, clear the day **and the city** (aap.js:6285-6296).
2. Hide done (aap.js:6334) → Starred only (aap.js:6335).
3. If a day is on: return only that day's rowids — city, categories and searches are ignored (aap.js:6339).
4. City (exact, untrimmed `includes(s.city)`, aap.js:6340) → categories, any-of, case-insensitive (aap.js:6341-6345) → saved searches, any-of union (aap.js:6348-6351, smart_search.js:1162-1182).
5. Sort: not-done first, starred first, distance zone, distance, rowid (aap.js:6353-6372).

Consumers: Map markers `plotDynamicMarkersOnCanvasMap` (map.js:1457-1458), Saved Spots list (spots_v6.js:203), filter sheet "Show N" (filter_v6.js:76). Itinerary trips list does **not** use it; it filters trips by city + `itinShowStarredOnly` only (itin_tab_v6.js:281-283).

---

### 1. Header search bar (`#v6SearchInput`)

Purpose: one box for both keyword and AI search. Markup index.html:110-114 (`type="search"`, `enterkeyhint="search"`, `aria-label="Search spots or ask AI"`, **no maxlength**). Logic ui_v6.js:47-85, wired ui_v6.js:662-664.

| Element | Action | Result | Code |
|---|---|---|---|
| Input | Type | Mode hint updates live: empty → nothing; ≥4 words or ends with `?` → "Ask AI"; else "Search" | ui_v6.js:49-60, 663 |
| Mode hint `#v6SearchMode` | — | Visual only, `aria-hidden="true"` (screen readers never hear which mode will run) | index.html:114 |
| Input | Enter | `submitSearch()`; empty/whitespace → nothing happens | ui_v6.js:61-64, 664 |
| Input | Enter, keyword query | `v6FilterSearch(q,'keyword')` → `keywordSearch(q,{fromHeader:true})`; sheet stays closed | ui_v6.js:68, filter_v6.js:413-414 |
| Input | Enter, AI query | Sets sheet mode to AI, opens filter sheet, puts query in sheet box, runs `aiSearch` | filter_v6.js:415 |
| Input | After any submit | Input cleared, hint cleared, keyboard dismissed (blur), chip row re-rendered after 120 ms | ui_v6.js:81-84 |
| Clear (native `×` of `type=search`) | Tap | Clears text only; fires `input` → hint cleared. Does **not** turn off any active search (searches are turned off from chips) | ui_v6.js:663 |

Flows
1. **Keyword, matches** → new/updated saved search `kw_<ts>` (same normalised query reuses id, filter_v6.js:280-286), switched on, persisted, list + map refresh (filter_v6.js:287-290). No toast; the new search appears as a chip with × in the chip row (ui_v6.js:243-245).
2. **Keyword, 0 matches** → snackbar `No spots match “Label”` (filter_v6.js:274-276); nothing saved; input already cleared (ui_v6.js:81) so the user must retype.
3. **Keyword, 1 character** (e.g. "a") → `kwResult` error set but sheet is closed and no snack → **silent no-op**, and input is cleared (filter_v6.js:270; ui_v6.js:81). See Issue C-05.
4. **AI query** (≥4 words or `?`) → sheet opens with spinner state "Checking spelling and finding matches…" (filter_v6.js:299, 458) → see §6 AI states.
5. **AI while a previous AI search is still running** → `aiSearch` returns early on `busy` (filter_v6.js:297); sheet opens with old state, query was cleared from header. Silent.
6. **Offline**: keyword works fully offline (client-side, smart_search.js:1441-1472; hint says so filter_v6.js:444). AI offline → spell-check fails silently (smart_search.js:701-705), Phase 1 local tags run, Phase 2 fails → "AI is unavailable right now · showing quick matches" (filter_v6.js:462, 686).
7. **Very long query** (no maxlength): ≥4 words → AI. Spell-check skipped above 2048 chars (smart_search.js:662). P1 name = first 3 words (smart_search.js:905-909); keyword label truncated to 22 chars (filter_v6.js:273). Whole query is sent to LanguageTool and GAS (smart_search.js:671-675, 720-726).
8. **Special characters / non-Latin**: keyword `_kwNorm` strips diacritics then all non-`\w` (smart_search.js:1406-1411) — "café" works ("cafe"), but CJK/Cyrillic/Arabic queries normalise to empty → always "No spots match". AI `_ssNormalise` strips non-ASCII without removing diacritics first (smart_search.js:457-464) — "café" → "caf"; a fully non-Latin query normalises to `""` (Issue C-04). HTML is escaped on render (filter_v6.js:25; ui_v6.js:20).
9. **Heuristic edge**: 3-word phrase like "quiet rooftop bar" runs as keyword with AND logic (smart_search.js:1459) → often 0 results, no "try AI" offer (Issue C-10).

Accessibility: labelled input; mode hint hidden from AT; Enter handled on keydown so IME composition Enter may submit early (Unverified).

---

### 2. Filter chips row (`#v6ChipRow`)

Markup index.html:122 (`role="toolbar"`, `aria-label="Filters"`; no roving tabindex). Render ui_v6.js:217-258, click ui_v6.js:259-268, re-rendered after many app functions (ui_v6.js:775-778).

| Chip | Shown on | Label / state | Tap | Code |
|---|---|---|---|---|
| Starred | all tabs | `is-on` when spots-starred (Map/Saved) or trips-starred (Itinerary) | `togglePriorityFilterCapsule()` → `setPriorityFilterState`; on Itinerary tab → `setItinFilterState`. 320 ms lock vs double-tap | ui_v6.js:229, 261; aap.js:1304-1321, 1275-1289 |
| City | all tabs | city name or "All cities" | Opens filter sheet (does not cycle city) | ui_v6.js:230, 262 |
| Itinerary day (`×`) | Map/Saved, when a day is on | "Day N · Tue 14 Jul" (from `v6ItinDayContext`), fallback "Day N · Trip" | Whole chip removes the day → `v6ClearItineraryDay()` (restores paused categories) | ui_v6.js:233-242, 265, 269-276; filter_v6.js:212 |
| Saved search (`×`) | Map/Saved, per active search | name, wand (AI) or magnifier (keyword) icon | Whole chip toggles it off via `activateCustomFilter(id)` | ui_v6.js:243-245, 264; smart_search.js:1189-1206 |
| Category quick chips | Map/Saved, no day on | active categories first, then top 3 by spot count in city; at least 3 | Toggle category via `_filterSheetSelectCategory` (also clears a day if one is on, aap.js:1860-1863, but chips are hidden while a day is on) | ui_v6.js:246-252, 263, 197-206 |
| Filters | all tabs | "Filters" or count badge = categories + day + searches + city (Itinerary tab: city only) | Opens filter sheet | ui_v6.js:255-256, 262 |

Notes / edge cases
- The `×` is decorative (`aria-hidden`); any tap on the chip removes the filter (ui_v6.js:214). Accessible name comes from `title` → `aria-label` ("Remove … filter") (ui_v6.js:210, 241, 244).
- Badge count excludes Starred and "Hide done off", while the sheet's "Clear all (N)" includes them (ui_v6.js:255 vs filter_v6.js:233-241) — Issue C-14.
- Rapid tapping Starred: guarded by `_priorityToggleLocked` 320 ms (aap.js:1305-1320); the row re-renders at 0 and 340 ms (ui_v6.js:266-267).
- Category quick chip ignores counts (no number), unlike the sheet.
- On the Itinerary tab only Starred, City, Filters show (ui_v6.js:232).

---
### 3. Filter sheet — container (`#v6FSheet`)

Markup index.html:1122-1136 (`role="dialog"`, `aria-modal="true"`, `aria-labelledby="v6FTitle"`). Code filter_v6.js (IIFE). Body is fully re-rendered on each change (filter_v6.js:602-621); the typed search text survives re-renders (filter_v6.js:609-611).

| Element | Action | Result | Code |
|---|---|---|---|
| Entry: Filters chip / City chip / header AI search / legacy callers | Tap | `open()`: closes speech bubble + FAB menu, hides FABs, resets view to main, folds categories, clears keyword message, clears AI status if no AI search in progress, renders, slides up | ui_v6.js:262; filter_v6.js:415, 630-640, 650 |
| Title | — | "Filters" on Map/Saved, "Filter itineraries" on Itinerary tab | filter_v6.js:620 |
| Close `×` / overlay tap / Esc | Tap/key | `close()`: slide down, overlay hidden, FABs back after 200 ms. Filters already applied live — closing never discards | filter_v6.js:641-646, 733-737 |
| Footer "Show N spots" / "Show N itineraries" | Tap | Just closes (all changes were applied live) | filter_v6.js:614-616, 735 |
| Footer "Clear all (N)" | Tap | `clearAll()` with Undo snackbar; disabled when N = 0 | filter_v6.js:617-618, 242-263, 736 |
| Empty hint | — | "Nothing matches all of these. Try turning one filter off." when N = 0 (Show button still enabled, says "Show 0 spots") | index.html:1131; filter_v6.js:619 |
| Views | — | `main` / `days` / `saved` (sub-views have a back arrow `aria-label="Back to filters"`) | filter_v6.js:421, 565, 587, 606-608 |

Main view order (Map/Saved tab): Search → Saved searches → City → Show → Categories → Itinerary day (filter_v6.js:608). Itinerary tab: City → Show (Starred only) (filter_v6.js:608).

Accessibility: no focus is moved into the dialog on open and none returned on close; no focus trap (filter_v6.js:630-646) — Issue C-12. Live updates have no announcement except the snackbar (`role=status`, `aria-live=polite`, filter_v6.js:116).

#### 3.1 Search section (AI | Keyword)

| Element | Action | Result | Code |
|---|---|---|---|
| Segmented "AI search" / "Keyword" (`role=tablist`/`tab`, `aria-selected`) | Tap | Saves mode to `v6_search_mode`, clears keyword message, re-renders, focuses input after 30 ms | filter_v6.js:433-437, 702, 424 |
| Input `#v6FInput` | Type | Placeholder per mode ("Quiet garden near the river" / "Rooftop, bakery, Louvre…") | filter_v6.js:439-440 |
| Submit (arrow) / Enter | Tap | Keyword: `keywordSearch`, input cleared on success; AI: `aiSearch` | filter_v6.js:718-723 |
| Submit while AI busy | — | Button disabled + spinner icon | filter_v6.js:441-442 |
| Hint | — | AI: "Describe the vibe…"; Keyword: "Exact words in names, notes and descriptions. Works offline." | filter_v6.js:444 |
| Keyword result line | — | Green "“Label” · N spots · saved" or amber error | filter_v6.js:445-448, 289 |

Keyword engine: every query word (≥2 chars) must match the joined fields (name, city, category, notes, long description, opening hours, status, priority, search keywords, instagram, ticket URL); words ≥4 chars allow 1 typo (smart_search.js:1441-1472). Saved keyword searches are re-run on app start so new spots join (smart_search.js:442-448) but not mid-session.

#### 3.2 AI tag groups

| Element | Action | Result | Code |
|---|---|---|---|
| Status line | — | See §6 (spell, p1, p2, refine, local, zero, error) with "Spelling corrected · searched for “…”" sub-line | filter_v6.js:456-468 |
| Tag groups | — | Phase 1 with only medium tags → one group "Quick matches"; otherwise "Best matches" (high), "Related" (medium), "Suggestions" (low) | filter_v6.js:471-482 |
| Tag chip (`+ name` when off) | Tap | Toggle tag; phase becomes `user`; search switched on if it wasn't; matched rows recomputed and saved to the filter; list/map refresh | filter_v6.js:356-365, 341-346 |
| Last active tag | Tap | Refused with snack "Keep at least one tag on, or turn the search off" | filter_v6.js:359 |
| Count on each tag | — | Spots matching that tag inside current city + Show scope (categories/searches ignored) | filter_v6.js:470, 99-103, 332-340 |
| Footer hint | — | "Tap a tag to include or leave it out · combined with <City>" | filter_v6.js:483-484 |

Defaults (`applyDefaultTags`, filter_v6.js:315-331): after Phase 2 (or cache hit) low-confidence tags start **off**; medium tags start off if scope > 20 spots and the tag matches > 35 % of them; never switches all tags off; runs once per chip state (`v6Defaulted`). Not applied when the user already edited tags (`phase==='user'`).

#### 3.3 Saved searches (main view)

| Element | Action | Result | Code |
|---|---|---|---|
| Section | — | Hidden when there are no saved searches | filter_v6.js:489 |
| Chip per search (icon AI/keyword, count) | Tap | `activateCustomFilter(id)` toggles on/off (OR union). Turning off the current AI search clears its tag panel | filter_v6.js:381-385; smart_search.js:1189-1206 |
| Count | — | Matches inside current city + Show scope, using live refined ids for the current AI search | filter_v6.js:495-497 |
| Hint when >1 on | — | "Showing spots that match any of the N searches." | filter_v6.js:499 |
| Paused state | — | When a day is on: "Paused while Day N · Trip is on" + dimmed chips (opacity only, still tappable) | filter_v6.js:492-494; style.css:2563 |
| "Edit" link | Tap | Opens saved view | filter_v6.js:493, 712 |

#### 3.4 Saved searches — Edit view

| Element | Action | Result | Code |
|---|---|---|---|
| Name input (maxlength 40) | Edit + blur/Enter | `renameSearch`: trimmed, sliced to 40, persisted; blank → old name restored | filter_v6.js:593, 398-403, 731-732 |
| Sub-line | — | “query” · N spots (all spots, not scoped — differs from main-view count) | filter_v6.js:590, 594 |
| Refine (sliders) — AI searches with tags only | Tap | Rebuilds chip state from saved tags/activeTags, switches it on, status "Refining “Name”", returns to main view scrolled to top | filter_v6.js:595, 367-380 |
| Delete (trash) | Tap | Removes immediately; snack "Deleted “Name”" + Undo (re-inserts at same index, re-activates if it was on). 5 s | filter_v6.js:596, 386-397, 112-128 |
| "Delete all saved searches" | Tap | `v6Confirm` (danger) "Delete all saved searches? AI results stay cached…" → `clearAllCustomFilters()`; **no Undo** | filter_v6.js:598, 404-410; ui_v6.js:614; smart_search.js:1253-1267 |
| Empty | — | "No saved searches yet." | filter_v6.js:588 |

#### 3.5 City

| Element | Action | Result | Code |
|---|---|---|---|
| "All" chip (count = spots with a city passing Show + searches) | Tap | `chooseCity(null)` → no city; day and categories untouched | filter_v6.js:513-514, 143-165 |
| City chip (sorted by count desc, dimmed when 0) | Tap | Single-select. If a day from another city is on → day turned off. Categories not present in the new city are dropped; others kept. Snack lists what changed, e.g. "Day 2 · Paris trip turned off · Museum not in Lyon" (no Undo) | filter_v6.js:515, 143-165 |
| Same city again | Tap | No-op (cannot deselect by re-tapping; use "All") | filter_v6.js:145 |
| Itinerary tab | — | Chips built from trip cities, counts = trips; "All" = total trips | filter_v6.js:504-511, 104-108 |

City counts ignore categories (so a city count can be larger than what you'll see) and use trimmed city names (filter_v6.js:81) while the real filter compares untrimmed (aap.js:6340) — Issue C-08.

#### 3.6 Show

| Element | Action | Result | Code |
|---|---|---|---|
| Starred only switch (`aria-pressed`, `aria-label`) | Tap | `setPriorityFilterState(!current)`; on Itinerary tab it is "Starred itineraries" | filter_v6.js:521-523, 177-180; aap.js:1275-1289 |
| Hide done spots switch (Map/Saved only) | Tap | Flips `hideCompletedSpotsStateBool`, persists, syncs legacy checkbox, refreshes | filter_v6.js:524-527, 181-186 |

Switches are `<button aria-pressed>` without `role="switch"` (acceptable). Starred and hide-done also apply inside an active day (aap.js:6334-6335).

#### 3.7 Categories

| Element | Action | Result | Code |
|---|---|---|---|
| Header "Categories · N" + "Clear" | Tap Clear | Removes all categories (no Undo) | filter_v6.js:537-538, 175 |
| Chips | — | Sorted by count desc then A–Z; counts within city + Show + searches; dimmed when 0 | filter_v6.js:88-98, 541 |
| Folding | — | Only categories with >2 spots (or selected) shown; rest behind "+N more" / "Fewer" | filter_v6.js:534-536, 542, 710 |
| Chip | Tap | Toggle via `_filterSheetSelectCategory` (any-of); hint "Showing spots in any of these categories." when >1 | filter_v6.js:167-174, 543; aap.js:1855-1881 |
| Chip while a day is on | Tap | Not applied; snack "Categories are paused while an itinerary day is on" + "Turn day off" action | filter_v6.js:168-171 |
| Paused display | — | "Paused while Day N · … is on", chips dimmed and shown unselected | filter_v6.js:539-541 |
| No categories | — | "No categories in <City> yet." | filter_v6.js:533 |

#### 3.8 Itinerary day (row + days view)

| Element | Action | Result | Code |
|---|---|---|---|
| Row (no day) "None · Show one day's spots and route" | Tap | Opens days view. Row hidden when no trips in current city and no day on | filter_v6.js:547-559 |
| Row (day on) "Day N · Trip — K spots · tap to change" | Tap | Opens days view | filter_v6.js:554-555 |
| Row `×` (`aria-label="Turn itinerary day off"`) | Tap | `clearDay()` → restore paused categories that exist in current city, dismiss hidden-pins HUD, refresh | filter_v6.js:556, 197-211 |
| Days view | — | Trips in current city (all if none), grouped by trip; suggested days hidden; days numbered by visible order with date; empty days disabled "No spots yet"; ✓ on active | filter_v6.js:562-583 |
| Day row | Tap | `chooseDay`: stash categories to `v6_paused_categories`, `applyItineraryDayFilter` (clears categories, sets day, sets trip city if no city), back to main, snack "Showing Day N · Trip · categories paused" if any were stashed | filter_v6.js:189-196; aap.js:1487-1523 |
| No trips | — | "No itineraries in <City> yet." | filter_v6.js:566 |

Also via any other path (Itinerary tab "View on map" itin_tab_v6.js:598, map day sheet itin_map_v6.js:414, legacy sheet itinerary.js:1101-1104) the wrapper stashes categories (filter_v6.js:654-663). Legacy sheets `openItineraryFilterSheet`/`openDayFilterSheet` (itinerary.js:913-1110) are only reachable from the hidden legacy category dropdown (index.html:247) — **Unverified** whether any visible V6 control still opens them.

#### 3.9 Footer Clear all + Undo

`activeFilterCount()` (filter_v6.js:233-241): Map/Saved = city + categories + day + active searches + (hide-done off) + starred; Itinerary tab = city + trips-starred.

`clearAll()` (filter_v6.js:242-263):
- Map/Saved: drop paused stash, `_filterSheetClearAll()` (city, categories, day, deactivate searches — aap.js:2059-2094), starred off for both spots and trips, hide-done back on, AI/keyword status cleared, snack "Filters cleared" + Undo.
- Itinerary tab: city cleared + trips-starred off only, snack + Undo.
- Undo `restore()` (filter_v6.js:221-232): restores city, categories, day, paused stash, active searches (only those still existing), both starred flags, hide-done. AI tag panel (`_ssChipState`) is not restored.

#### 3.10 Snackbar

Single shared element `#v6Snack` (`role=status`, `aria-live=polite`), 5 s, optional action (filter_v6.js:111-128). A new snack replaces the previous one and its action (Issue C-11). Exposed as `window.v6Snack` (filter_v6.js:130).

---
### 4. Itinerary-tab mode of the filter sheet

| Element | Action | Result | Code |
|---|---|---|---|
| City chips | Tap | Built from trip cities with trip counts; selects the **shared** city (also changes the Map/Saved city) and runs the same `chooseCity` logic — can turn off a map day and drop map categories with a snack | filter_v6.js:504-511, 143-165 |
| Starred only ("Starred itineraries") | Tap | `setItinFilterState` → re-render trips list | aap.js:1277-1282; itinerary.js:1782-1786 |
| Footer | — | "Show N itineraries" (N = trips matching city + starred) | filter_v6.js:614-616, 622-625 |
| Clear all (N) | Tap | Clears city + trips-starred, Undo | filter_v6.js:245-252 |

Trips list reaction (itin_tab_v6.js:281-298): trips filtered by city + starred; empty card "No starred trips" / "No trips in this city" with "Show all trips"; note "N trips hidden by the Starred filter / the city filter · Show all". "Show all" for city calls a non-existent `commitFilterChanges` (guarded by `has()`, so nothing extra runs) then re-renders (itin_tab_v6.js:315) — see Issue C-15.

---

### 5. Effects on each surface

| Surface | Reads | Day on | 0 results | Code |
|---|---|---|---|---|
| Map markers | `getFilteredDatasetRows()` | Only the day's stops (+ starred/done guards); auto-fit 380 ms after apply | Map empty (no empty-state on map itself; the sheet shows the empty hint) | map.js:1457-1458; aap.js:1519-1522 |
| Saved Spots list | `getFilteredDatasetRows()` + local quick chips | Plan-order list "Day N · date · Trip · K stops in plan order" + "Show all spots" (turns day off) | "Nothing matches your filters or search" + "Clear filters" (→ `v6ClearAllFilters`, with Undo); starred-only variant "No starred spots here" + "Show all spots" | spots_v6.js:196-245, 215-223, 297-298 |
| Itinerary trips list | city + `itinShowStarredOnly` | Not affected | Empty card + "Show all trips" | itin_tab_v6.js:281-298 |
| Header chip row | state readers | Day chip, no category chips | — | ui_v6.js:217-258 |

**Day overrides city/category/search**: aap.js:6336-6339 returns the rowid whitelist before city/category/search checks. Categories are stashed and shown "paused" (filter_v6.js:539), saved searches shown "paused" (filter_v6.js:492). Starred-only and Hide-done still apply (aap.js:6334-6335), so a day's count in the days view (timeline length, filter_v6.js:573) can exceed what the map shows (Issue C-07).

**Deleted itinerary guard**: deleting a trip (itin_tab_v6.js:1291-1302) does not clear `activeItineraryFilter`. The next `getFilteredDatasetRows()` silently clears the day **and the city** (aap.js:6285-6296; acknowledged BACKLOG.md:125). Paused categories in `v6_paused_categories` are not restored and stay stashed (Issue C-03). Before the guard runs, chips/sheet still read the stale day; labels fall back to "Day N" without trip name (filter_v6.js:139, ui_v6.js:240).

---

### 6. AI search engine states (`aiSearch` + `submitSmartSearch`)

Sequence (filter_v6.js:295-313; smart_search.js:812-957):
1. `busy=true`, status **spell** "Checking spelling and finding matches…" (blue/busy), input copied to hidden `#aiAssistFilterInput`.
2. LanguageTool spell-check, en-US, spelling/typo rules only (smart_search.js:661-706). On correction `_ssSetAiBadge('corrected', text)` → captured by hook (filter_v6.js:666-674).
3. **Cache hit** (normalised query in `compass_search_cache_v2_<user>`): build result directly as phase `p2`, filter saved + switched on (smart_search.js:838-886).
4. Otherwise **Phase 1**: local tokenise → synonym/prefix/Levenshtein → tags, all "medium"; filter (source `p1`) saved + switched on; Phase 2 scheduled (smart_search.js:888-951).
5. Back in `aiSearch`: if no chip state/filter → **error**; if phase `p2` → default tags + **p2**; else **p1** "Quick matches shown · AI is refining…". Sheet input cleared. `checkAiZero()` (skipped in p1).
6. **Phase 2** (GAS → Gemini, smart_search.js:718-805), wrapped (filter_v6.js:676-694): success → source `ai`, name from AI, tags with confidence, defaults applied, status **p2** "AI refined · saved as “Name”"; failure → status **local** "AI is unavailable right now · showing quick matches". Then `checkAiZero()`.

| State | Text | Tone | Trigger | Code |
|---|---|---|---|---|
| spell | Checking spelling and finding matches… | busy | submit | filter_v6.js:299, 458 |
| p1 | Quick matches shown · AI is refining… | busy | P1 done | filter_v6.js:309, 459 |
| p2 | AI refined · saved as “Name” | ok | cache hit or P2 success | filter_v6.js:308, 460, 685 |
| refine | Refining “Name” | ok | Refine button in Edit view | filter_v6.js:377, 461 |
| local | AI is unavailable right now · showing quick matches | warn | P2 throws (offline, HTTP error, non-JSON, malformed) | filter_v6.js:686, 462; smart_search.js:801-804 |
| zero | No spots match that. Try fewer or different words. | warn | refined ids empty and phase ≠ p1 → search deleted silently | filter_v6.js:347-355, 463 |
| error | Search failed. Check your connection and try again. | warn | `submitSmartSearch` threw or bailed (e.g. legacy `_ssBusy`) | filter_v6.js:301-306, 464 |
| corrected (sub-line) | Spelling corrected · searched for “…” | — | LanguageTool changed the query | filter_v6.js:307, 467 |

Edge cases
- **Nonsense query**: LanguageTool may "correct" it into real words; AI can then return a broad result (BACKLOG.md:195-197 example: 152 spots). Default-off of broad/low tags mitigates (filter_v6.js:315-331).
- **Zero P1 tags + Phase 2 fails (offline)**: the search is saved and switched on with 0 matches; `checkAiZero` skips phase p1, so it stays → map/list empty while status says "showing quick matches" (Issue C-01).
- **New AI search while others are on**: previous searches stay on (OR union), so results widen (smart_search.js:935; filter_v6.js:499) (Issue C-09).
- **Phase 2 arrives after user edited tags**: chip state is not replaced (smart_search.js:771-772) but the filter's `tags` and `matchedRowIds` are overwritten with P2 values (smart_search.js:763-769) while `activeTags` holds P1 names; the edited refinement wins only while the chip state lives (smart_search.js:1170-1173). After reload or Refine, saved `activeTags` may not exist in the new tag list (Issue C-13).
- **Filter deleted while Phase 2 runs**: P2 exits early (smart_search.js:744-745); wrapper finds no filter, only re-renders (filter_v6.js:681-690).
- Same query again → same filter id reused (smart_search.js:852-853, 902-903).

---
### 7. End-to-end flows (numbered)

**F1 — Quick keyword search from the header**
1. Type "bakery" → hint "Search" (ui_v6.js:57-59). 2. Enter → `keywordSearch` (filter_v6.js:414). 3. Match → search "Bakery" saved + on (filter_v6.js:284-290). 4. Map + list refresh; chip "🔍 Bakery ×" appears (ui_v6.js:243-245). 5. Tap chip → search off (smart_search.js:1189-1206); it stays in Saved searches.

**F2 — AI search from the header (online)**
1. Type "quiet garden near the river" → hint "Ask AI". 2. Enter → sheet opens in AI mode with spinner (filter_v6.js:415, 299). 3. Spell-check → P1 tags "Quick matches" (filter_v6.js:471-472) and results on map. 4. P2 returns → tags regrouped Best/Related/Suggestions, weak tags off, status "AI refined · saved as “…”" (filter_v6.js:685). 5. Tap tags to tune; last tag protected (filter_v6.js:359). 6. "Show N spots" closes.

**F3 — AI search offline** — steps 1-3 as F2; P2 fails → status "AI is unavailable right now · showing quick matches" (filter_v6.js:686). If P1 found nothing → Issue C-01.

**F4 — AI search, nothing matches (online)** — P2/cached result has 0 refined ids → search deleted silently, status "No spots match that. Try fewer or different words." (filter_v6.js:347-355).

**F5 — Rename / refine / delete a saved search**
1. Saved searches → "Edit" (filter_v6.js:493). 2. Rename inline, Enter/blur saves; blank restores (filter_v6.js:398-403). 3. Sliders → Refine: back to main with tag panel and status "Refining “…”" (filter_v6.js:367-380). 4. Trash → removed + "Deleted “…”" Undo for 5 s (filter_v6.js:386-397). 5. "Delete all saved searches" → confirm dialog → all removed, cache kept, no Undo (filter_v6.js:404-410).

**F6 — Change city while categories are on**
1. Categories "Museum", "Cafe" on in Paris. 2. Tap "Lyon" (no museums there). 3. "Cafe" kept, "Museum" dropped, snack "Museum not in Lyon" (filter_v6.js:155-164). If a Paris day was on, it is also turned off and named in the snack (filter_v6.js:147-153).

**F7 — Show one itinerary day**
1. Itinerary day row → days view (filter_v6.js:557, 562-583). 2. Tap "Day 2 · Tue 14 Jul · 5 spots". 3. Categories stashed, day applied, city set to the trip city if none (aap.js:1498-1509), back to main, snack "Showing Day 2 · Trip · categories paused" (filter_v6.js:189-196). 4. Categories and saved searches shown "Paused"; tapping a category → snack with "Turn day off" (filter_v6.js:168-170). 5. Map shows only the day's stops and auto-fits (aap.js:1519-1522); Saved Spots shows plan order (spots_v6.js:227-234).
6. Turn off via row `×`, chip row day chip, or Saved Spots "Show all spots" → paused categories that exist in the current city come back (filter_v6.js:197-211; ui_v6.js:270; spots_v6.js:298).

**F8 — Clear all with Undo** — "Clear all (N)" → everything reset (city, categories, day, searches off, starred off, hide-done on) → snack "Filters cleared" + Undo restores (filter_v6.js:242-263, 221-232).

**F9 — Starred only** — Chip row Starred or sheet switch → `setPriorityFilterState` (aap.js:1275-1289). Map/list show only high/🔥/must do/starred priority spots (aap.js:6335). Empty list → "No starred spots here" + "Show all spots" (spots_v6.js:219, 295).

**F10 — Hide done off** — Sheet switch → done spots return (sorted last, aap.js:6354-6356); counts as 1 active filter (filter_v6.js:237).

**F11 — Itinerary tab filtering** — Filters chip → "Filter itineraries" sheet with City (trip counts) + Starred itineraries (filter_v6.js:504-511, 518-528) → trips list updates with "N trips hidden by …" note (itin_tab_v6.js:297-298).

**F12 — Trip deleted while its day is shown on the map** — Delete trip (itin_tab_v6.js:1291-1302) → next render clears day **and** city silently (aap.js:6285-6296); paused categories remain stashed (Issue C-03).

**F13 — Reload persistence** — On start: city, categories, starred (both), hide-done, day, active searches restored from localStorage (aap.js:57-63; itinerary.js:110; smart_search.js:425-450). Search mode restored (filter_v6.js:423). AI tag panel not restored (session-only, smart_search.js:414) but the refined result set is (filter_v6.js:344).

---

### 8. Issues

| ID | Severity | Issue | Evidence |
|---|---|---|---|
| C-01 | **High** | Offline (or P2 failure) AI search whose Phase 1 finds no tags is saved and left **switched on with 0 matches**: map and list go empty while the status says "showing quick matches". Breaks the sheet's own rule "Searches with 0 results are never saved / switched on". ✅ **Fixed 21 Dec 2026, batch 18** (UX-C-15): an AI search with 0 quick matches is no longer saved or left on once AI has finished or failed (offline too); the banner says nothing was saved and offers Keyword search. | filter_v6.js:18, 347-355 (`cs.phase !== 'p1'` skips the check), 686-687; smart_search.js:889-937 (saves + activates even with 0 tags), 801-804 |
| C-02 | Med | Header search clears the input before knowing the outcome. On 0 results, 1-letter query, or AI busy the user loses what they typed. ✅ **Fixed 17 Dec 2026, batch 2** (see `UX_CHANGELOG.md`). | ui_v6.js:81; filter_v6.js:270, 274-276, 297 |
| C-03 | Med | Deleting the trip behind the active map day silently clears the city as well, with no message; the paused-categories stash (`v6_paused_categories`) is left behind. The stale stash then blocks the next day's stash (`!localStorage.getItem(LS_PAUSED)`) and is restored on the next day-off instead of the user's real categories. | aap.js:6285-6296; itin_tab_v6.js:1291-1302; filter_v6.js:659, 203-208; BACKLOG.md:125 |
| C-04 | Med | AI normalisation keeps only ASCII `\w`: accented words are mangled ("café"→"caf") and every fully non-Latin query normalises to `""`, so different non-Latin queries share one cache entry and overwrite each other's saved search. Keyword search returns nothing for non-Latin text. | smart_search.js:457-464, 838, 852, 902; 1406-1411, 1444 |
| C-05 | Med | 1-character keyword search from the header gives no feedback (message is set on a closed sheet). ✅ **Fixed 17 Dec 2026, batch 2** (see `UX_CHANGELOG.md`). | filter_v6.js:270, 414; ui_v6.js:81 |
| C-06 | Med | Itinerary-tab sheet changes shared map state: picking a city can turn off the map's day and drop map categories (snack appears on the trips screen); "Clear all" there clears the map city despite the comment "map filters stay untouched". | filter_v6.js:143-165, 245-248 |
| C-07 | Med | Day counts ignore Starred-only and Hide-done, which still apply to the day. "Day 2 · 5 spots" can show 2 or 0 on the map with no explanation. ✅ **Fixed 23 Dec 2026, batch 29** (UX-C-26): day row says "9 stops · 0 shown" when Starred / Hide done hide stops. | filter_v6.js:552, 573; aap.js:6334-6339 |
| C-08 | Low | Count vs filter mismatches: city counts use trimmed names, filter uses untrimmed exact match; "All" count excludes spots without a city but the filter shows them; category counts are case-sensitive keys, filter is case-insensitive; trip city counts trimmed vs `itinCount` untrimmed. | filter_v6.js:81, 84, 92-95, 106, 624; aap.js:6340-6344 |
| C-09 | Med | A new AI or keyword search is added to the already-active ones (OR union), widening results instead of replacing them; easy to end up with a large, confusing union. ✅ **Fixed 21 Dec 2026, batch 18** (UX-C-17): a new search replaces the active one; earlier ones stay saved, switched off, with a "Keep both" snack to combine. | smart_search.js:867, 935; filter_v6.js:287, 499 |
| C-10 | Low | AI/keyword routing is word-count based: 1-3 word natural phrases go to strict AND keyword search and often return 0, with no "Try AI search" offer. ✅ **Fixed 21 Dec 2026, batch 17** (UX-C-06): 0-result keyword search offers "Try AI search" only when online; offline says "Try fewer words". | ui_v6.js:49-52; smart_search.js:1459 |
| C-11 | Low | One shared snackbar: a second action (e.g. deleting two searches quickly) replaces the first Undo, which is then lost. ✅ **Fixed 23 Dec 2026, batch 29** (UX-C-23): snack sits 12 px above an open sheet footer and the keyboard (8 s Undo, pause, 44 px Undo from batches 18/24). | filter_v6.js:112-128, 392 |
| C-12 | Med | Accessibility: dialog does not move focus in, trap focus, or restore it; segmented control uses `role=tab` without tabpanel or arrow-key support; header mode hint is `aria-hidden`; chip `×` is not a separate target; result count changes are not announced. ✅ **Fixed 18 Dec 2026, batch 7** (UX-C-10): focus kept across re-renders, live count. ✅ **Fixed 18 Dec 2026, batch 9** (UX-C-03, UX-C-04): chip names contain the visible label and match the role (City/Filters open a dialog, removable chips "…, remove filter"); chip row is a group; chip targets 44 px tall, × 12 px, sheet links 44 px. ✅ **Fixed 21 Dec 2026, batch 17** (UX-C-05): header mode hint is read as the field description and announced on change ("Ask AI. Press search to start"), 12 px. ✅ **Fixed 23 Dec 2026, batch 28** (UX-C-12): search type is a radio group with arrow keys; focus stays on it. | filter_v6.js:630-646, 434-436; index.html:114, 1124; ui_v6.js:214 |
| C-13 | Low | If Phase 2 arrives after the user edited P1 tags, the saved filter gets P2 tags/rows while `activeTags` holds P1 names; after reload/Refine the active set can reference tags that no longer exist (possible empty result). ✅ **Fixed 23 Dec 2026, batch 29** (UX-C-16): AI tag chips show on/off/no-matches by icon and shape (check / plus / faded, not tappable); last-tag guard is an inline note. | smart_search.js:763-772; filter_v6.js:344, 371 |
| C-14 | Low | Filter chip badge count excludes Starred and Hide-done-off; sheet "Clear all (N)" includes them. ✅ **Fixed 23 Dec 2026, batch 29** (UX-C-19): badge and "Clear all (N)" share one count; Starred counts in both. | ui_v6.js:255; filter_v6.js:233-241 |
| C-15 | Low | `commitFilterChanges` does not exist anywhere; callers rely on `has()` guard so the call is a no-op (Itinerary "Show all" city; Saved Spots clear fallback). | itin_tab_v6.js:315; spots_v6.js:297 (grep: no definition) |
| C-16 | Low | Saved-search counts differ between main view (scoped to city + Show) and Edit view (all spots). | filter_v6.js:495-497 vs 590 |
| C-17 | Low | In a city where every category has ≤2 spots (e.g. a city with 1 spot), the Categories section shows only a "+N more" button and no chips. | filter_v6.js:534-536, 542 |
| C-18 | Low | Day numbering differs: sheet row/snack use raw `dayIndex+1`, days view and map use visible index (suggested days skipped); Saved Spots uses raw index. ✅ **Fixed 23 Dec 2026, batch 29** (UX-C-26): one visible day number (suggested days skipped) in sheet row, snacks, days view and chip. | filter_v6.js:139, 577; itin_map_v6.js:84; spots_v6.js:231 |
| C-19 | Low | "Paused" saved-search chips are only dimmed; tapping still toggles them, with no visible effect until the day is off. ✅ **Fixed 21 Dec 2026, batch 17** (UX-C-21): paused chips are aria-disabled, no longer toggle, show a "Turn day off" snack; paused line has a Turn day off button; no 45 % opacity. | filter_v6.js:381-385, 494; style.css:2563 |
| C-20 | Low | "Show 0 spots" button remains enabled; only a hint explains. ✅ **Fixed 18 Dec 2026, batch 7** (UX-C-20): empty hint names the filters and offers the fix; map pill. ✅ **Fixed 23 Dec 2026, batch 28** (UX-C-09): "No spots match" disabled footer with hint, Clear all hidden when nothing is on. | filter_v6.js:614-619 |
| C-21 | Low | Every AI query is sent to a third party (LanguageTool) before searching; no user notice. ◐ **Part fixed 21 Dec 2026, batch 14** (UX-A-37): Settings › Privacy and data says AI search text goes to LanguageTool; no in-flow notice yet (UX-C). ✅ **Fixed 23 Dec 2026, batch 30** (UX-C-13): the AI search panel now says the typed words go to LanguageTool and Google Gemini (not your spots), with Learn more → Privacy and data. | smart_search.js:671-675; BACKLOG.md:193 |
| C-22 | Low | AI saved searches never re-match spots added later (only keyword searches are re-run on load). | smart_search.js:442-448 |
| C-23 | Low | City switch dropping categories and "Clear" categories have no Undo; "Delete all saved searches" has confirm but no Undo — inconsistent with the stated "toast + Undo" rule. ✅ **Fixed 21 Dec 2026, batch 18** (UX-C-18): categories Clear, city change dropping categories and Delete all saved searches all apply at once with Undo (8 s / 10 s); snacks stack so a second one keeps the first Undo. | filter_v6.js:16, 159-164, 175, 404-410 |
| C-24 | Low | Trips note attributes hidden trips to "the Starred filter" when both Starred and city hide trips. | itin_tab_v6.js:298 |
| C-25 | Low (Unverified) | Esc listener closes the filter sheet even when a `v6Confirm` dialog is on top (e.g. Delete all). | filter_v6.js:737; ui_v6.js:614 |

---

### 9. Suggestions

1. **Fix C-01**: in `checkAiZero` also delete when phase is `p1` **and** Phase 2 has finished/failed (call it from the P2 wrapper after setting `local`), or don't activate a P1 filter with 0 rows; show "No quick matches offline. Try a keyword." with a one-tap switch to Keyword mode.
2. Keep the header query until the search succeeds; on 0 results or <2 letters show the snack and leave the text in place (C-02, C-05).
3. When a trip is deleted, call `v6ClearItineraryDay()` directly (restores categories, keeps city) and show "Day filter turned off — trip deleted"; remove the city reset from the guard (C-03).
4. Use Unicode-aware normalisation (`/[^\p{L}\p{N}\s]/gu` after NFD diacritic strip) in both `_ssNormalise` and `_kwNorm`; refuse empty normKeys (C-04).
5. Make a new search replace the previous active search by default, with an explicit "Add to current results" option (C-09).
6. Itinerary-tab sheet: don't run map-side day/category logic; consider a separate trips-city state or at least a clear note that the city is shared (C-06).
7. Count day spots with the same Starred/Hide-done rules, or show "5 stops · 3 hidden by Starred" (C-07).
8. Centralise one `spotMatchesCity()` helper (trim + case-fold) used by counts and the filter (C-08).
9. Accessibility: focus the sheet title/first control on open, trap focus, return focus to the trigger; use `role="radiogroup"`/`aria-pressed` for the mode switch; announce "N spots" via the snackbar live region after changes; expose mode ("Ask AI") as `aria-describedby` on the header input (C-12).
10. Queue snackbars or keep an Undo stack per action (C-11); add Undo for dropped categories and "Delete all" (C-23).
11. In tiny cities, always show the top 3 categories regardless of the >2 rule (C-17).
12. Unify day numbering through `v6ItinDayContext().dayNo` everywhere (C-18).
13. Disable (not just dim) paused saved-search chips, or make tapping them offer "Turn day off" like categories (C-19).
14. Remove dead `commitFilterChanges` calls or define it as `renderList + plotDynamicMarkersOnCanvasMap + updateHeaderBadgeHUDCounters` (C-15).
15. Re-run AI tag matching for saved AI searches on load (tags are stored, so this is cheap and offline) (C-22).
16. Offer "Try AI search" in the 0-result keyword snack (C-10); add `maxlength` (~200) to the header input.


---

<a id="part-d"></a>
## Part D — Weather, Tonight’s sky, stargazing planner, map sky overlay, currency, holidays


> Read-only audit, verified against source in `V5_Broken/untitled folder/`. Citations are `file:line`. "Unverified" marks claims not confirmed in code.
> Status: complete. Sections: 0 Foundations · 1 Pill & badges · 2 Weather Today · 3 Tonight's sky · 4 Planner · 5 Sky overlay · 6 Currency · 7 Holidays · 8 Itinerary weather · 9 Flows · 10 Issues · 11 Suggestions

### 0. Shared foundations

#### 0.1 "One place" rule — `getPlaceTarget()` (aap.js:139-161)
Used by the weather sheet, Tonight's sky, sky overlay fly-to, currency sheet and the map weather pill.

| Condition | Returns | Label |
|---|---|---|
| A trip city is selected (first of `checkedCitiesStateArray`) and its spots' median centre is >60 km from GPS (or there is no GPS) | city centre, `source:'trip'` | "Your trip · City" (aap.js:156-157) |
| Otherwise, if any GPS coords exist | GPS, `source:'gps'` | "Near you" (aap.js:159) |
| City selected but no spots with coords and no GPS | `null` | — (aap.js:160) |

- The city centre is the **median** lat/lon of the city's spots, ignoring 0/NaN coords (aap.js:144-150).
- "GPS" falls back to `userLat/userLon`, which start from `compass_user_live_lat/lng` or **hard-coded Lisbon 38.7223,-9.1393** (aap.js:76-79). So with GPS off on a first install, "Near you" means Lisbon (see Issue D-W1).

#### 0.2 Reverse geocoding — `_reverseGeocode()` (aap.js:23-48)
- Nominatim `reverse?zoom=10`, keyed to 0.1° and cached **in memory only** for 24 h (`_NOMINATIM_TTL`, aap.js:15-16).
- Returns `{city, country (ISO-2 upper), tier}`; tier = city/town/village/unknown feeds the Bortle estimate (aap.js:31-35).
- On any error returns blanks with `tier:'unknown'` (aap.js:45-47). `res.ok` is not checked, so a 429/HTML error page goes to the catch and gives blanks.
- No `User-Agent`/`email` and no 1 request/second limit in this function (Nominatim policy). The comment at aap.js:555-556 says place lookups only run "when asked".

#### 0.3 Caches and localStorage keys (this area)

| Key / store | Content | TTL / cap | Code |
|---|---|---|---|
| `weatherCache` (memory) + `compass_wx_cache_v2` (LS) | badge/pill weather per 0.1° cell | 10 min (`WEATHER_CACHE_TTL`) | aap.js:12-13, 2559-2576 |
| `_wdDataCache` (memory) | full drawer payload per 0.001° | 5 min | aap.js:2649-2650 |
| `compass_wd_cache_v5` (LS) | full drawer payload, newest 5 places | no expiry; used for instant render, then revalidated | aap.js:2652, 2661-2685 |
| `_nominatimCache` (memory) | reverse geocode | 24 h | aap.js:15-16 |
| `compass_sg_planner_v1` (LS) | saved stargazing places (max 10) | — | aap.js:3820-3821 |
| `compass_home_currency` | home currency (default USD) | — | aap.js:4932, 4941 |
| `compass_fx_cache` | FX rates `"A→B": {rate, fetchedAt}` | 24 h | aap.js:4933-4934, 5037-5040 |
| `compass_cd_from` / `compass_cd_to` / `compass_cd_amount` | converter state | — | aap.js:4936-4938 |
| `compass_show_weather_capsule` / `compass_show_currency_capsule` | Settings "show on map" | — | aap.js:2833, 5950; ui_v6.js:285-286 |
| `_holidayCache` / `_holidayRichCache` (memory) | Nager.Date holidays per country-year | session | aap.js:117-118 |

---

### 1. Map weather pill and list weather badges

#### 1.1 Elements

| Element | Action | Result | Code |
|---|---|---|---|
| `#v6InfoPill` > `#v6InfoWeather` (V6 info pill) | Tap | `openWeatherDrawer()` | index.html:550-552 |
| Info pill text/icon | Automatic | Copies the temperature (regex `-?\d+°C`) and icon class from the hidden legacy `#mapWeatherWidget` through a MutationObserver | ui_v6.js:281-304, 790-793 |
| `#mapWeatherWidget` (legacy capsule, the data source) | Tap | `openWeatherDrawer()` | index.html:595 |
| Pill visibility | Settings toggle | Hidden when `compass_show_weather_capsule === 'false'` or the widget has `display:none` | ui_v6.js:283-292; aap.js:5915-5949 |
| List card `#weather-badge-{rowid}` | Automatic after list render | `refreshAllWeatherBadges()` writes icon + temp | aap.js:2636-2648, 6761 |

#### 1.2 Flow — pill refresh (`refreshMapWeatherWidget`, map.js:2244-2304)
1. Called on map init (+600 ms, map.js:421), on every GPS fix (map.js:784), on trip city change (ui_v6.js:767-771; the throttle is reset first) and by retries at 5 s, 15 s, 45 s, then every 2 min while the pill still shows "—°" (ui_v6.js:804-811).
2. Coordinates: trip city (if `getPlaceTarget().source==='trip'`), else live GPS when `gpsStatusCachedBool`, else last-known LS coords (map.js:2251-2267). **Note:** it does not use the Lisbon default, unlike the drawer.
3. No coordinates → animated sun/cloud/rain placeholder (map.js:2212-2222, 2270-2273); the info pill then shows "—°".
4. Cache hit (10 min, per 0.1° cell) → instant render, and the currency country is updated (map.js:2276-2287).
5. Throttle: at most one real call per 10 min unless the placeholder is showing (map.js:2201, 2292-2295). The comment says "15-min" (map.js:2189-2190, 2289), but the code uses 10.
6. `fetchWeatherForCoords` → Open-Meteo `current=temperature_2m,apparent_temperature,weather_code,is_day` + Nominatim in parallel (aap.js:2595-2604). Requests to the same cell share one in-flight call (aap.js:2590-2594). On 429 → 5 min back-off; on other HTTP errors or network errors → 30 s back-off; returns null (aap.js:2605-2609, 2620-2622).
7. On success: renders "icon · N°C · Feels Like: N°C" ticker (map.js:2225-2240) and calls `notifyWeatherCountryForCurrency(country, "City, CC")` (map.js:2298-2303).

#### 1.3 Flow — list weather badges (`refreshAllWeatherBadges`, aap.js:2636-2648)
- Loops over **all** `travelSpots` (not only filtered/visible ones), skips spots without coords or without a badge element, and `await`s each one **in sequence** with `place:false` (no Nominatim).
- Shares the per-cell cache, so many spots in one city cost one call.
- On failure the badge keeps its render-time placeholder; there is no error state.
- spots_v6.js:355 defines a no-op fallback only if the function is missing.

#### 1.4 States
| State | Pill shows | Code |
|---|---|---|
| Loading / never fetched | "—°", cloud icon | index.html:552 |
| No location | animated three icons (legacy) → info pill "—°" | map.js:2212-2222 |
| Rate-limited | last value kept; nothing new until back-off ends | aap.js:2589 |
| Hidden by Settings | pill segment hidden; separator hidden if both are hidden | ui_v6.js:289-292 |

Units: Celsius only. There is no °F setting anywhere (no `temperature_unit` in any fetch). The info pill regex requires "°C" (ui_v6.js:295).

---

### 2. Weather sheet — "Today" tab

#### 2.1 Entry points
- Info pill weather segment (index.html:551) or legacy capsule (index.html:595) → `openWeatherDrawer()` (aap.js:2732).
- The sheet reopens on the **last-used tab** (`_wdActiveTab`, aap.js:2753-2754). Note: if it reopens on "Tonight's sky", `_wdSwitchTabUI` only switches the UI. `_sgLoadAndRender` is not called, so the sky panel shows whatever was rendered before (or its spinner if nothing was) (aap.js:3392-3421) — see Issue D-S6.

#### 2.2 Elements

| Element | Action | Result | Code |
|---|---|---|---|
| `#weatherDrawerOverlay` (backdrop) | Tap | `closeWeatherDrawer()` | index.html:2371-2374 |
| Close X (`aria-label="Close weather"`) | Tap | `closeWeatherDrawer()` | index.html:2402 |
| Drag handle | — | Visual only; no swipe-to-close handler found (Unverified for global sheet gestures in ui_v6.js) | index.html:2386-2388 |
| `#wdPlaceSource` · `#wdCity` | — | "Your trip"/"Near you"/"Weather" · "City, CC" or "Your Location" | aap.js:2759-2760, 2991-2995 |
| `#wdTempHero`, `#wdCondition` | — | Rounded temperature and WMO description + icon | aap.js:2996-3004 |
| `#wdFeelsLine` | — | "Feels like N°" (hidden until data) | aap.js:3005-3008 |
| `#wdSyncStatus` | — | "Syncing..." spinner, then "Updated Just Now"/"Updated N mins ago", updated every 60 s | aap.js:2693-2729 |
| Tabs `#wdTabWeather` "Today" / `#wdTabStargazing` "Tonight's sky" | Tap | `switchWeatherTab()`; Stargazing always triggers a fresh load | index.html:2408-2409; aap.js:3416-3421 |
| `#wdForecastStrip` "Next hours" | Horizontal scroll | 24 hourly chips: hour (12 h), icon, temp, precipitation % (blank if 0) | aap.js:3080-3105 |
| Air quality `#wdAqiValue/Label` | — | US AQI (Open-Meteo `us_aqi`, else EPA formula from PM2.5) | aap.js:2903-2908, 3012-3022, 5995-6014 |
| UV index | — | Value, label, advice; forced to 0 / "No UV at night" outside sunrise–sunset; pulse at ≥6 | aap.js:3024-3051 |
| Sunrise · sunset | — | 12 h times or "—" | aap.js:3072-3077 |
| Golden hour / Blue hour | — | sunset−60→sunset−5 min / sunset→+30 min; "Unavailable" if no sunset | aap.js:3056-3068, 5957-5970 |
| `#wdHideCapsuleToggle` (hidden) | — | Kept in hidden DOM for JS. On close, if active, writes `compass_show_weather_capsule=false`. It is reset to off on every open, so it is effectively dead UI | index.html:2468-2473; aap.js:2751, 2831-2839 |

#### 2.3 Flow — open, load, refresh, close
1. FABs and bottom nav are hidden; the overlay is shown; the sheet slides up with a double rAF (aap.js:2737-2749).
2. Place = `getPlaceTarget()` (falls back to `userLat/userLon`) (aap.js:2757-2758).
3. **Cache in LS** (`compass_wd_cache_v5`, key `lat.toFixed(3)`): renders at once, shows "Syncing...", clears the memory cache and refetches. On success it re-renders and shows "Updated Just Now". On failure it restores "Updated N mins ago" from the cache age (aap.js:2769-2789).
4. **No cache**: spinner "Loading live data..." and fetch. **If the fetch fails, the spinner stays forever and the status stays "Syncing..."**; there is no error or retry UI (aap.js:2790-2803, comment at 2801).
5. Fetch (`_fetchWeatherDrawerData`, aap.js:2862-2974): Open-Meteo forecast (current + 24 hourly fields incl. cloud layers, dew point, visibility, CAPE, lifted index, 250 hPa wind; daily sunrise/sunset; `timezone=auto&forecast_days=2`), Open-Meteo air-quality (its failure is tolerated), and Nominatim, all in parallel. `wxResp.ok` is **not** checked. A non-JSON body throws → caught → null (aap.js:2970-2973).
6. While open: a 5-minute live refresh (aap.js:2810-2821) and a 60-second "Updated N mins ago" tick (aap.js:2722-2729).
7. While closed: a background refresh every 30 min keeps the LS cache warm. It is skipped while the sheet is open and is started at app init (aap.js:4904-4921, 7730). It uses **GPS coords, not `getPlaceTarget()`** (aap.js:4912-4913), so in trip mode it warms the wrong cache key.
8. Close: optionally saves the hidden-capsule preference, hides the overlay at once, slides the sheet down, clears both timers, and restores nav + FABs after 340 ms (aap.js:2827-2856). Esc does **not** close the sheet (no keydown handler; the only Escape handler in aap.js is the date picker, aap.js:4652).

#### 2.4 Missing / edge data
| Case | Behaviour | Code |
|---|---|---|
| City lookup failed | "Your Location" | aap.js:2994 |
| AQI API failed | `aqi=0` → value shows "—" but the label shows **"Good"** in green | aap.js:2903-2908, 3017-3021, 6035-6037 |
| UV missing | 0 → "Low" | aap.js:3031 |
| No hourly slots | "Forecast unavailable" | aap.js:3102-3104 |
| Temperature null | `?? 0` → shows **0°** instead of "—" | aap.js:2954-2955 |
| Destination in another time zone | Open-Meteo returns destination wall-clock ISO strings (`timezone=auto`), but the code parses them as *device* local time. Displayed sunrise/sunset/golden/blue times come out right (the parse and `_wdFormatTime` errors cancel), but (a) the hourly strip's "now" index compares the device hour with destination strings, so it starts hours early or late (aap.js:2912-2919), (b) the UV night clamp compares real `Date.now()` with shifted sunrise/sunset unix (aap.js:2897-2899, 3027-3031), and (c) 7Timer slot matching is offset (aap.js:3467-3469) | see Issue D-W3 |

#### 2.5 Accessibility
- Close X has `aria-label` (index.html:2402). Tabs have `role="tab"` inside `role="tablist"` but no `aria-selected`, no `aria-controls`, and the panels have no `role="tabpanel"` (index.html:2406-2410, 2418, 2482).
- The sheet has no `role="dialog"`/`aria-modal`, no focus move on open, no focus trap, no Esc. Live-updating values have no `aria-live` region.
- Status uses colour together with text (labels), which is good. The forecast strip is only reachable by horizontal scrolling.

---

### 3. Weather sheet — "Tonight's sky" tab (stargazing score)

#### 3.1 Entry points
- Tab `#wdTabStargazing` → `switchWeatherTab('stargazing')` → `_sgLoadAndRender()` (index.html:2409; aap.js:3416-3421). Each tab tap forces a fresh fetch (the memory cache is cleared, aap.js:3499-3501).
- Reopening the sheet while the last tab was "Tonight's sky" shows the panel **without** reloading (aap.js:2753-2754, 3392-3410).

#### 3.2 Data
- `_fetchWeatherDrawerData` (same payload as Today, 24 hourly slots from "now") + 7Timer ASTRO `www.7timer.info/bin/api.pl?product=astro` in parallel. A 7Timer failure is non-fatal (returns null) (aap.js:3433-3446, 3503-3517).
- Each 7Timer 3-hour slot is matched by rounding the hour offset from `init` (UTC). Open-Meteo slot strings (location-local, no TZ suffix) are parsed as device-local (aap.js:3453-3473). With a TZ mismatch this picks the wrong 7Timer slot (see Issue D-W3).
- Moon: simplified mean-longitude elongation (aap.js:3116-3140). Moonrise/set are **not** from an API (`null`, aap.js:3577-3578). The displayed "Rises ~h:00 / Sets ~h:00" is a phase interpolation between device-local sunrise/sunset hours, and "set" is always rise+12 h (aap.js:3664-3677).
- Bortle: a **guess** from the city name (a list of mega-cities → 8) or the Nominatim tier (city 7 / town 5 / village 3 / unknown 4) (aap.js:3146-3168).

#### 3.3 Score model (`_sgHourScore`, aap.js:3181-3331)
- Transparency = cloud 55% (low 1.0, mid 0.65, high 0.25) + humidity/dew/fog/visibility 25% + precipitation/weather code 20%.
- Seeing = 250 hPa jet 40% + CAPE/lifted-index 35% + surface wind 25%.
- Combined = 50/50, blended 75/25 with 7Timer if available, then 88% combined + 12% moon. With no moonrise data, the penalty uses the "below horizon" weight `illum×28` (aap.js:3302-3315).
- Night hours = slots with `is_day=0`. If there are none (polar summer), all hours are used (aap.js:3584-3586).
- Overall score = mean of night hours; label: ≥80 Excellent, ≥60 Good, ≥40 Fair, ≥20 Poor, else Very Poor (aap.js:3597-3606, 3334-3341).
- **The footnote shown to users is wrong**: "cloud cover 50%, humidity and dew point 25%, wind 15%, moon 10%" (index.html:2590) vs the real formula above (planner footer at aap.js:4575 is correct).

#### 3.4 Elements

| Element | Action | Result | Code |
|---|---|---|---|
| `#sgLoading` | — | "Computing seeing conditions..." on first load; replaced by "Location unavailable" / "Data unavailable" / "Network error" messages | index.html:2484-2489; aap.js:3489-3523 |
| Gauge `#sgGaugeArc/#sgGaugeScore` | — | Arc animates to score after 80 ms; glows at ≥80 | aap.js:3618-3635 |
| `#sgQualLabel` | — | Excellent/Good/Fair/Poor/Very Poor (coloured) | aap.js:3641 |
| `#sgBestWindow` | — | "Best window: 10 PM – 2 AM" / "No clear window tonight" / "No night hours in forecast" | aap.js:3355-3389 |
| `#sgBortleText` | — | "Rural Sky (Bortle 3) — Milky Way plainly visible" | aap.js:3643 |
| Chips Transparency / Seeing / "7Timer ✓" | — | Averages; calibration badge only if any hour matched 7Timer | aap.js:3646-3664 |
| CTA "Show sky overlay on map" (`v6ShowSkyOnMap`) | Tap | Turns the overlay on if off, closes the sheet, switches to the Map tab, flies to `getPlaceTarget()` at zoom ≤9. Label becomes "View sky overlay on map" when on | index.html:2532-2534; ui_v6.js:487-503 |
| Moon card | — | Icon, phase name, % illuminated, approximate rise/set, impact text by % | aap.js:3657-3693 |
| Conditions: Cloud / Humidity / Wind / Dew point | — | From the **first night slot** (not "now"). Cloud % shows **low cloud only** (falls back to total) | aap.js:3609, 3696-3757 |
| `#sgHourlyStrip` "Seeing by hour" | Scroll | Per night hour: time, star (opacity by score), score, `cloudScore%☁`. **The "%☁" value is the cloud *score* (100−effective cloud), so a clear sky shows "100%☁"** | aap.js:3760-3784 |
| Sky overlay switch `#sgHeatmapToggle` | Tap | `sgToggleHeatmap()` (see §5) | index.html:2577 |
| Radius slider (25–600 km, step 25, default 150) | Drag | `sgOnRadiusInput` | index.html:2579-2582; aap.js:9077 |
| Row "Plan a stargazing trip" | Tap | `_sgpOpenPlanner()` | index.html:2583-2587 |

#### 3.5 Flow
1. If the panel has never rendered → spinner; else keep old content visible (stale-while-revalidate) (aap.js:3481-3485).
2. Place = `getPlaceTarget()` / userLat. "Location unavailable" only if lat/lon are falsy, which in practice never happens because of the Lisbon default (aap.js:3487-3497, 76-79).
3. Fetch → render; on silent refresh, no entry animation (aap.js:3800-3810).
4. Failure → message replaces the **innerHTML of `#sgLoading`**. That markup is never restored, so the next first-load attempt in the session shows the old error icon/text instead of the "Computing…" spinner while loading (aap.js:3490-3495, 3510-3513, 3519-3523).
5. Failure while content is already shown → silent; stale content stays with no "stale" hint.

#### 3.6 Edge cases
- **"Best window: 12 AM – 12 AM"** (BACKLOG.md:180): `_sgBestWindow` prints the start and end slot *start hours*. A single qualifying hour gives identical start and end (e.g. a lone midnight slot → "12 AM – 12 AM"), and every window ends an hour early (aap.js:3380-3389).
- **Non-contiguous nights**: the 24 slots start "now". Opened at e.g. 1 AM, the night list is `[1–6 AM, 7–11 PM, 12 AM]`. `_sgBestWindow` treats array neighbours as consecutive, so it can join 6 AM with 7 PM into one "window" across the day (aap.js:3584, 3355-3378).
- "Tonight" after midnight mixes the rest of this night and the start of the next one into one average.
- Polar day: all hours are scored (including daylight), but the label still says "No clear window tonight"/score as if dark.

---

### 4. Stargazing Location Planner

#### 4.1 Entry, open, close
| Element | Action | Result | Code |
|---|---|---|---|
| "Plan a stargazing trip" row (Tonight's sky tab) | Tap | `_sgpOpenPlanner()`: un-hides `#sgPlannerPanel` (full screen, z 995 via style.css:2309), slide-in animation, renders saved list + empty state. The weather sheet stays open underneath | index.html:2583; aap.js:3823-3831 |
| Back arrow (top-left) | Tap | `_sgpClosePlanner()`: removes any date sheet instantly, slide-out, `hidden` after `animationend` or a 400 ms fallback. The search text, results and selected date are **kept** for the next open | index.html:2610-2614; aap.js:3834-3850 |
| Esc / Android back | — | Not handled for the planner (only the date sheet handles Esc) | aap.js:4652 |

#### 4.2 Search
| Element | Action | Result | Code |
|---|---|---|---|
| `#sgpInput` "City, coordinates, or Maps URL…" | Enter | blur + `_sgpSearch()` | index.html:2627-2632 |
| "Go" button | Tap | `_sgpSearch()` | index.html:2633-2637 |
| Hint pills "Matera, Italy", "Atacama Desert", "La Palma Observatory" (searches "Roque de los Muchachos") | Tap | Fills the input and searches | index.html:2640-2655 |

**Flow `_sgpSearch` (aap.js:4132-4191):**
1. Empty/whitespace → silently does nothing (aap.js:4136).
2. Hide error, hide previous results, show "Scanning the skies…" spinner, hide empty state (aap.js:4139-4143).
3. `_sgpResolveLocation(q)` (aap.js:3858-3925):
   - **Decimal / degree coordinates** regex (aap.js:3862). Verified by running the regex: `48.8566, 2.3522` ✓, `48.8566° N, 2.3522° E` ✓, `40.7128, -74.0060` ✓; **`48.8566,2.3522` ✗, `19.0760,72.8777` ✗, `-33.8688 151.2093` ✗ (single space), `48.8566N 2.3522E` ✗**. These fall through to name geocoding and usually end in "Couldn't find…" (Issue D-P1). Out-of-range values also fall through.
   - **Full Google Maps URL** with `@lat,lon` (aap.js:3876-3885) → Nominatim reverse geocode for the name; "lat, lon" if no city.
   - **Short links** (`goo.gl/maps`, `maps.app.goo.gl`) → error message explaining how to copy the full URL (aap.js:3888-3890).
   - **Place name** → Open-Meteo Geocoding `count=1&language=en` (first hit only, no disambiguation list). The tier comes from population/feature code (aap.js:3894-3920). No result → `Couldn't find "…". Try a more specific name…` (aap.js:3902-3907). Exception → "Network error…" (aap.js:3922-3924). `res.ok` is not checked.
4. `_sgpFetch7Day` (despite the name, it fetches **16 days**) from Open-Meteo, plus an optional ECMWF `models=ecmwf_ifs04` call blended 50/50 into 5 fields for every hour ≥72, i.e. days 4–16, not only 4–7 as the comment/footer says (aap.js:3934-4007, 4575). Primary failure → "Weather data unavailable. Please try again in a moment." (aap.js:4157-4162). Whether `ecmwf_ifs04` is still served by Open-Meteo is Unverified (the failure is swallowed).
5. Result `{id, lat, lon, name, country, tier, fetchedAt, weatherData}` → `_sgpTargetDate=null` → render → if already saved, the saved copy is overwritten with fresh data (aap.js:4165-4185, 4785-4796).
6. Any throw → "Something went wrong. Check your connection and try again." (aap.js:4186-4190).
- Error banner `#sgpError` (red text) auto-hides after **7 s**. It has no `role="alert"`/`aria-live` (aap.js:4203-4210; index.html:2662-2664).
- No in-flight guard: two quick searches race and the last one to resolve wins (Unverified in runtime; follows from the code having no token/abort).

#### 4.3 Results (`_sgpRenderResults`, aap.js:4229-4580) — sections top to bottom
| Section | Content / logic | Code |
|---|---|---|
| Header | `name, CC` (**injected unescaped into innerHTML**), Bortle pill **"Bortle undefined · Rural Sky (Bortle 3)"**: the code reads `bortle.class`, which `_sgBortleEstimate` never returns (it returns `.bortle`). "Updated just now/…m ago" | aap.js:4444-4454, 3164-3168 |
| Save / Saved button `#sgpSaveBtn` | Toggle (see 4.5) | aap.js:4456-4461 |
| "Best Night This Week" | Highest score **within the visible 7-card window** (with a picked date, the ±3 window still says "This Week") | aap.js:4280-4282, 4464-4473 |
| Moon banner | New Moon tonight / Next New Moon in N days ("Soon" ≤3) / Full Moon warning. **Always relative to today**, not the picked date | aap.js:4291-4356 |
| Day cards strip | Default: days 0–6, title "7-Day Seeing Forecast". With a picked date: ±3 days around it, title "Around {date}", "Viewing: …", "±3 days shown", Reset button. Each card: date, Target/Past tag, score, label, moon icon %, confidence % (92→10 by day index). Past days dimmed | aap.js:4245-4278, 4371-4405, 4478-4508, 4029-4034 |
| "Pick a Date" / "Change Date" button | Opens the date sheet; sub-text "Forecast available up to 16 days ahead" or "Viewing …" | aap.js:4511-4531 |
| Tonight's / {date} Conditions | Cloud (**low cloud only**), Humidity, Wind, Night Low. Representative slot = first night hour ≥20:00 on that date | aap.js:4408-4412, 4534-4552 |
| Astronomical Events (7 Days) | Moon milestones + hard-coded meteor showers. **Always from today**, ignores the picked date | aap.js:4036-4099, 4415-4426, 4555-4561 |
| What to Wear | From the **lowest daily minimum over the whole 16 days** ("Based on forecast low") | aap.js:4429-4437, 4563-4571 |
| Footer | Correct formula text, plus "Days 4–7 use ECMWF + GFS blend" if ECMWF loaded | aap.js:4574-4576 |

**Day score definition issue:** a day's "night" = non-daylight hours between `T00:00` and `T23:59` of that calendar date. That is the **early morning of the night before** plus the **evening of that date**, i.e. halves of two different nights. Today's card also includes already-past early-morning hours (aap.js:4258-4262; same logic in the saved list, aap.js:4846-4858).

#### 4.4 Date picker (V6 bottom sheet, rebuilt per BACKLOG item 14) — `_sgpOpenCalendar` (aap.js:4592-4661)
| Element | Action | Result | Code |
|---|---|---|---|
| "Pick a Date"/"Change Date" | Tap | Any existing sheet is removed instantly (a double tap can't stack two). A new overlay `.v6-sgcal-ov` (z 1000, above the planner) with `role="dialog" aria-modal="true" aria-labelledby` | aap.js:4595, 4609-4619; style.css:3132 |
| Title / sub | — | "Pick a night" · "Forecast covers today to {today+15} · less reliable after 7 days" | aap.js:4612-4613 |
| Month header ‹ › | Tap | Only months that contain selectable days (1 or 2); arrows disabled at the ends; the start month is the month of the selected date | aap.js:4605-4607, 4635-4637, 4646 |
| Day buttons | Tap | Enabled only for today … today+15 (device-local). Disabled days get aria-label "…, no forecast". `aria-pressed` on the selected day; today has an outline | aap.js:4626-4632 |
| Footer text | — | "Showing this week" or "Showing {date}" | aap.js:4640 |
| "Back to this week" (only if a date is set) | Tap | `_sgpResetDate()` → close, clear the date, re-render default, scroll to forecast | aap.js:4617, 4645, 4703-4708 |
| Cancel / X / tap the dim backdrop | Tap | `_sgpCloseCalendar()` → 220 ms fade, focus returns to the opener | aap.js:4644, 4663-4674 |
| Esc | Key | Closes (document keydown listener, removed on close) | aap.js:4652-4653 |
| Select a day | Tap | `_sgpSelectDate` → close, set `_sgpTargetDate`, re-render centred on the date, `_sgpScrollToForecast()` scrolls the panel so the strip sits below the sticky header (−70 px) and centres the selected card horizontally | aap.js:4680-4701 |
| Planner closed while the sheet is open | — | `_sgpCloseCalendar(true)` removes it | aap.js:3837 |

Focus: on open, focus goes to the selected day or Close (aap.js:4655-4659). There is **no focus trap** (Tab can leave the dialog). After selecting a date, focus is returned to the opener, which the re-render immediately destroys (`container.innerHTML`), so **focus is lost to `<body>`** (aap.js:4673, 4684, 4440). Reduced motion is respected (style.css:3140).

Edge cases: the picker window is computed from *today* while a stale saved result's data starts at its fetch date. A date beyond the data gives `targetDayIdx=-1` → window falls back to index 0 and the header shows the raw `YYYY-MM-DD` (aap.js:4252-4262, 4483, 4502). Device date vs destination date can differ by ±1 across far time zones (`todayStr` is device-local, `daily[].date` is destination-local) (aap.js:4243, 4250).

#### 4.5 Save / saved list
| Element | Action | Result | Code |
|---|---|---|---|
| Save button | Tap | Not saved → append (max **10**; the oldest is silently dropped) / Saved → delete by ±0.1° match. Button restyled in place; list re-rendered | aap.js:4719-4753 |
| Saved section "Saved Locations · Tap to refresh & view" | — | Shown only when ≥1 saved; newest first | index.html:2675-2681; aap.js:4832-4898 |
| Saved card (div, `onclick`) | Tap | `_sgpLoadSaved(i)`: show the stored result at once (with "Updated Nh ago"), reset the date, scroll to results, fetch fresh 16-day data in the background, then save + re-render | aap.js:4798-4829 |
| Card content | — | Name (**unescaped**), CC, 7 coloured dots (days 0–6 of the stored data), **"Bundefined · 3h ago"** (same `.class` bug), "Best: N · Label" over all stored days | aap.js:4842-4880 |
| Trash button (no aria-label) | Tap | Deletes **without confirmation or undo**. If the deleted place is the one shown (matched on **latitude only**), results are hidden | aap.js:4881-4885, 4764-4783 |
| Empty state `#sgpEmpty` "Find a dark sky…" | — | Shown when there are no visible results and no saved section | index.html:2684-2693; aap.js:4121-4129 |

Persistence: `compass_sg_planner_v1` holds the **full 16-day hourly payload** per place (~380 hourly objects × ~17 fields). 10 places can reach the MB range. A `setItem` quota error is swallowed, so Save looks like it does nothing (aap.js:4741-4752).

Race conditions in `_sgpLoadSaved`: the background refresh writes back the `saved` array **captured before the fetch**, so a delete/save made meanwhile is undone. It also calls `_sgpRenderResults(loc)` and sets `_sgpCurrentResult = loc` even if the user has since searched another place or picked a date, which **replaces the visible result** and drops the date view while `_sgpTargetDate` stays set (aap.js:4815-4826).

#### 4.6 Accessibility (planner)
- Back button has no `aria-label` (icon only) (index.html:2610-2614). Hint pills and saved cards are `<span>`/`<div>` with onclick, so they are not focusable or keyboard operable (index.html:2641-2654; aap.js:4865-4867).
- Results have no headings semantics (all styled divs). Score colours carry meaning but are paired with text labels.
- The planner has no `role="dialog"` and no focus management on open/close.

---

### 5. Map sky overlay (light pollution + seeing heatmap)

#### 5.1 Entry points
| Entry | Result | Code |
|---|---|---|
| Tonight's sky → "Show sky overlay on map" CTA | `v6ShowSkyOnMap()`: turn on if off → close the sheet → switch to Map tab → `flyTo(getPlaceTarget(), zoom ≤9)` | ui_v6.js:487-496 |
| Tonight's sky → "Sky overlay" switch `#sgHeatmapToggle` | `sgToggleHeatmap()` (turning on also closes the weather sheet) | index.html:2577; aap.js:9008-9073 |

#### 5.2 Turn-on flow (`sgToggleHeatmap` → `sgActivateOverlay`)
1. Switch styled on, radius row and "Fetching grid data…" status shown. **The status is hidden after a fixed 4 s whatever the real progress** (aap.js:9016-9020, 9049-9050).
2. Weather sheet closed (aap.js:9024-9029).
3. `sgActivateOverlay(km)` (map.js:2341-2373):
   - Falchi 2022 light-pollution tiles from `djlorenz.github.io` (opacity 0.55, z 3–12, zIndex 350).
   - A canvas `#sg-heat-canvas` is appended to `.leaflet-container` (z 450, opacity 0.82) (map.js:2426-2466).
   - `moveend zoomend` → redraw at once + **a full refetch 800 ms later** (map.js:2480-2493).
4. `_sgRefresh` (map.js:2899-2950): centre = `getPlaceTarget()`, else user, else map centre (map.js:2496-2511). Note: **the grid follows the trip/GPS place, not the map view**, so panning away just shows blobs off-screen while still refetching the same grid.
   - Solar altitude → darkness modifier + legend chip text (Daytime / Sunset / Sunrise / Dusk / Dawn / Night / Midnight) (map.js:2726-2768, 2909-2917).
   - "Tonight" = next ≤14 future hours with sun < −18°, on a UTC-midnight 48-hour base (map.js:2770-2790).
   - Clears the LP tile cache, samples a Fibonacci spiral of 13/19/27/37/49 points by radius (map.js:2971-3002), and draws a dashed loading ring.
   - Parallel: Open-Meteo aerosol (AOD), 7Timer `astro.php` calibration (neutral 1.0 on error), and grid scores in chunks of 5 with an 80 ms gap: one Open-Meteo `hourly … timezone=UTC&forecast_days=2` request per point plus LP tile pixel sampling (z11→9→7) (map.js:2859-2897, 3025-3105, 2552-2597).
   - Errors other than abort are only `console.warn` (map.js:2947-2949). Failed points are scored with defaults (cloud 50, humidity 70…) and **look like real data** (map.js:3005-3019, 3125-3135).
5. Legend `#sgHeatLegendPill` shown. Score labels are forced **on** at each activation (aap.js:9036-9047).
6. ui_v6 restyles the legend into a bottom bar (`left:76px; right:12px; bottom:92px`) with "Sky overlay" title, a daylight note and an X (aria-label "Turn off sky overlay"), and sets `role=button` on the pill (ui_v6.js:511-528; style.css:2247-2266). Body classes `v6-sky-on` (hides the spots pill) and `v6-sky-day` (canvas opacity 0.28 + note "Daylight now – scores apply after dark") follow a MutationObserver on `#sgDarknessStatus` (ui_v6.js:498-509, 764-765; style.css:2267-2268).

#### 5.3 Elements
| Element | Action | Result | Code |
|---|---|---|---|
| Legend bar (`#sgHeatLegendPill`) | Tap | `sgOpenHeatmapControls()` → settings sheet (moved to `<body>` by ui_v6, restyled as a bottom sheet; FABs hidden) | index.html:650-683; ui_v6.js:760-762; style.css:2271-2279 |
| Legend X | Tap | `sgTurnOffHeatmap()` | ui_v6.js:521-525 |
| Legend info | — | Moon % (synodic approx.), darkness, best window "HH:MM–HH:MM" | map.js:2838-2848 |
| Settings sheet: colour guide | — | Excellent 90–100 / Good 70–89 / Fair 50–69 / Poor 30–49 / Very poor 0–29 (a different scale from the weather sheet's 80/60/40/20) | index.html:700-727 |
| "Colour layer" switch | Tap | Turning it **off turns the whole overlay off** (it does not just hide colours) | aap.js:9120-9143 |
| "Score labels" switch | Tap | Draw/hide % labels | aap.js:9145-9158; map.js:3300-3303 |
| "Turn off sky overlay" | Tap | Close sheet, hide spot HUD, toggle off | aap.js:9160-9167 |
| Sheet X / backdrop | Tap | `sgCloseHeatmapControls()` | index.html:684-699 |
| % label on map | Tap | `setView(z15)` + spot HUD (`#sgSpotHUD`): "Best stargazing tonight" window, score chip, More/Less (cloud, humidity, moon, sky glow, hourly strip), X | map.js:2442-2462, 3344-3462; index.html:1030-1106 |
| Radius slider (in the weather sheet only) | Drag | 25–600 km; refetches on every `input` event | index.html:2579-2582; aap.js:9077-9085; map.js:2407-2410 |
| Turn off | — | Aborts the fetch, removes tiles + listeners, clears canvas, hides HUD; labels reset | aap.js:9052-9072; map.js:2376-2404 |

#### 5.4 Issues specific to the overlay (details in Issues)
- With labels on (the default), the full-map canvas gets `pointer-events:auto` (map.js:3274-3278). The canvas sits outside Leaflet's map pane, so drags on it likely do not pan the map and marker taps are swallowed (Issue D-O1, verify on device).
- Times in the legend and spot HUD are **UTC** strings (`timezone=UTC`, `timeStr` built from UTC parts, shown via `slice(11,16)`) (map.js:2784-2788, 2793-2796, 3375-3376).
- A third, different best-window algorithm (best 2-hour pair, end = start+2 slots) (map.js:2799-2818) vs the sheet's ≥55 run (aap.js:3355) → the map and the sheet can disagree for the same place.
- Each pan/zoom triggers up to 49 Open-Meteo calls + LP tiles after 800 ms, even though the grid centre has not changed (map.js:2491-2492, 2925-2930). Radius drags refetch on every step.
- The radius control is hidden in the weather sheet, which auto-closes when the overlay turns on. The settings sheet has no radius control.

---

### 6. Currency

#### 6.1 Entry points
| Entry | Result | Code |
|---|---|---|
| Info pill currency segment `#v6InfoCurrency` (text mirrors `#mapCurrencyRateA`; "Exchange" → "Currency") | `openCurrencyDrawer()` | index.html:555-556; ui_v6.js:302-303 |
| Legacy capsule `#mapCurrencyWidget` | same | index.html:608 |
| Settings "Show currency on map" `#settingsCurrencyToggle` | Show/hide pill; `compass_show_currency_capsule` | index.html:1686; aap.js:5867-5878 |

#### 6.2 Pill text (`_updateCurrencyCapsuleText` / `_updateCurrencyCapsule`)
- Always "`<stronger>1 = <weaker>N`" (inverts if rate <1), formatted with `_fmtFXRate`. A null rate gives "Exchange" (aap.js:5329-5356).
- Source priority: live converter state → saved FROM/TO pair (fetches a rate) → home currency vs the country's local currency → "Exchange" (aap.js:5358-5397).
- Triggered when the weather pill resolves a country (`notifyWeatherCountryForCurrency`, aap.js:5400-5405; map.js:2283-2286, 2298-2303).

#### 6.3 Sheet elements
| Element | Action | Result | Code |
|---|---|---|---|
| Header `#cdPlaceSource · #cdLocation` | — | "Your trip"/"Near you" · country name "— Local currency name" (or city while resolving) | aap.js:5170-5171, 5241-5257 |
| `#cdLocalCurrencyLabel` | — | "To {name} ({code})" from the **TO currency** (not necessarily local) | aap.js:5287-5289, 5551-5553 |
| `#cdLoading` skeleton | — | While resolving the rate | index.html:2702; aap.js:5264-5268 |
| `#cdConverterInput` (type=number, inputmode=decimal, min 0) "You pay" | Type | `onCurrencyConverterInput()` → result, rate line and pill; valid amounts persisted to `compass_cd_amount` | index.html:2709-2710; aap.js:5786-5795 |
| FROM button `#cdConvFromSelector` | Tap | Inline picker for "from" | index.html:2711-2713; aap.js:5422-5452 |
| Swap button (aria-label "Swap currencies") | Tap | Swap codes, invert the rate (no refetch), new input = previous result (or default amount), persist | index.html:2717; aap.js:5698-5730 |
| `#cdConverterResult` "That's about" | — | `_fmtAmount(amount×rate)` or "—" / "…" while fetching | aap.js:5655-5666, 5683 |
| TO button `#cdConvToSelector` | Tap | Inline picker for "to" | index.html:2723-2725 |
| Picker `#cdPickerPanel` | — | Title, X (no aria-label), search "Type a currency or country...", list of ~70 currencies from `_CURRENCY_NAMES`, sorted by name. Search order: exact code → name starts → code starts → name contains. "No currencies found". The selected row gets a check and is scrolled into view | index.html:2726-2765; aap.js:5478-5536 |
| Picker row | Tap | `selectConverterCurrency(code)`: FROM also becomes **home currency** (`compass_home_currency`); TO updates the label. **Clears the entire FX cache (memory + LS)**, closes the picker, refetches | aap.js:5539-5560 |
| Quick amounts 10/50/100/500/1,000 | Tap | `setConverterAmount(v)`; ui_v6 prefixes the FROM symbol (€10…) | index.html:2768-2774; aap.js:5779-5784; ui_v6.js:531-537 |
| Rate line `#cdRateBlock` | — | "1 € = ₹N · 1 ₹ = €N" + static "**ECB · Updated daily**" | index.html:2777-2780; aap.js:5626-5642 |
| `#cdError` | — | "Rate for A → B unavailable" | index.html:2787-2790; aap.js:5307-5313 |
| `#cdHomeCurrencyZone` | — | Always hidden ("no zone concept") | aap.js:5266 |
| Close X / backdrop | Tap | Close the picker, slide down, restore nav/FABs after 300 ms. No Esc | index.html:2697-2700, 2687; aap.js:5209-5237 |

#### 6.4 Flow — open and first render
1. Hide FABs/nav, show the sheet, `initHomeCurrency()` (aap.js:5155-5175, 5408-5410).
2. **GPS mode** (no trip city, or within 60 km): uses the last country seen by the weather pill (`_currencyCurrentCountryCode`). If none, renders with `null` and fetches weather for the country in the background (aap.js:5172-5181).
3. **Trip mode**: `_resolveCityCountry(city)`: weather cache → `fetchWeatherForCoords` on the first spot → Nominatim `search` (with a hard-coded `User-Agent` header containing a personal email) (aap.js:5101-5152, 5182-5194).
4. `_populateCurrencyDrawerContent` (aap.js:5241-5323): FROM = saved `compass_cd_from` or **EUR**; TO = saved `compass_cd_to` → the country's local currency → INR (or USD if FROM is INR). Same currency → rate 1. Otherwise `_fetchFXRate`; null → error block + pill "Exchange".
5. `_initCurrencyConverter` **persists FROM and TO right away** (aap.js:5743-5752). The restored amount is `compass_cd_amount` if >0, else a default of 10 or 1000 (aap.js:5757-5765, 5604-5607).

**Consequence (Issue D-C1):** the location only chooses TO on the very first render. After that TO is always the saved value, so when you travel or switch trip city the header says "Japan — Japanese Yen" while the converter still converts EUR → INR. In GPS mode with no known country yet, step 2 renders `null` first, which **persists EUR→INR before the real country arrives** (aap.js:5174-5179, 5279-5282, 5748-5751).

#### 6.5 `_fetchFXRate` — sources, cache, failure (aap.js:5049-5080)
- Same code both sides → 1. Cache hit (<24 h, key "A→B") → cached rate.
- Tries `latest.currency-api.pages.dev` then `cdn.jsdelivr.net/@fawazahmed0/currency-api@latest`. Skips non-OK responses / missing rate. Success → cache in memory + `compass_fx_cache`.
- All failed → `null`. **There is no fallback to a stale (>24 h) cached rate**, so offline after a day the converter shows "Rate … unavailable" even though an older rate is stored.
- sw.js treats these hosts as network-only (sw.js:46-59, 116), so there is no service-worker cache either.

#### 6.6 Amount validation and rounding
| Input | Behaviour | Code |
|---|---|---|
| Empty | `NaN` → result "—"; not persisted (the last amount comes back on reopen) | aap.js:5789-5795 |
| Negative (typed; `min=0` does not block typing) | invalid → "—"; no message | aap.js:5791 |
| 0 | "0"; persisted as "0", but the next open ignores it (`>0`) → default amount | aap.js:5617, 5757-5762 |
| Decimals | Supported. Input values from swap/quick chips are trimmed to 0/2/4 dp by size | aap.js:5598-5602 |
| Locale separators ("12,50", "1.234,5") | `type=number` parsing is browser/locale-dependent: an invalid string gives `value===''` → "—" (Unverified per browser) | index.html:2709 |
| Huge (e.g. `1e308`) | `amount*rate` = Infinity → `_fmtAmount` returns **"0"** | aap.js:5615-5616 |
| Result formatting | ≥10 000 → 0 dp; ≥100 → ≤2 dp; ≥1 → 2 dp; ≥0.001 → 2–4 dp; else 2–6 dp, device locale grouping | aap.js:5614-5621 |
| Rate formatting | ≥100 → 0 dp (e.g. "1 € = ₹90" hides decimals); ≥10 → 1; ≥1 → 2; ≥0.01 → 3; else 4 | aap.js:5085-5091 |

#### 6.7 Failure / edge states
- Rate fetch fails after a **picker change**: the result shows "—", but `#cdRateBlock` keeps the **previous pair's rate** and the error block is not shown (aap.js:5674-5689). Because the picker cleared all cached rates, this is likely offline.
- Countries missing from `_COUNTRY_CURRENCY_MAP` (e.g. Peru, Costa Rica…) → no local currency → INR/USD defaults (aap.js:4944-4962).
- Croatia mapped to `HRK` (aap.js:4959), though Croatia has used EUR since 2023. Bulgaria mapped to `BGN` (aap.js:4955); Bulgaria's euro adoption on 1 Jan 2026 is Unverified here.
- "Home currency" is only the FROM picker's side effect. `toggleCurrencyPicker`/`saveHomeCurrency` are empty stubs (aap.js:5586-5588). The default FROM is EUR, not the home currency.
- Picker list rendering uses `button:has(...)`; on browsers without `:has` the scroll-to-selected call throws inside rAF (harmless) (aap.js:5531-5535).

#### 6.8 Accessibility
Swap and FROM/TO buttons and the input have aria-labels (index.html:2710-2724). The picker close X has none (index.html:2733-2737). No dialog role, no focus move on open, no Esc. Results have no `aria-live` (the converted value updates silently for screen readers).

---

### 7. Public holiday notices

#### 7.1 Map notifier
| Element | Action | Result | Code |
|---|---|---|---|
| `#holidayNotifierWrapper` (red calendar button, shake animation, bottom-left) | — | Shown only on the Map tab, with **exactly one** city selected, if today (device-local date) is in Nager.Date's list for that city's country | index.html:635-644; aap.js:8152-8178, 8133-8144 |
| `#holidayNotifierBtn` (aria-label "Public holiday reminder") | Tap | Speech bubble "Public holiday reminder! Check the calendar of the selected city." Auto-hides after 2.6 s. **Does not name the holiday** | aap.js:8181-8226 |
| Re-evaluated | — | On entering the Map tab (aap.js:717) and on every city filter change (aap.js:1406) | |

- City → country uses a hard-coded lowercase map `_CITY_COUNTRY_MAP` (~130 cities, aap.js:7923-8062). Unknown cities → never shown.
- Nager.Date `PublicHolidays/{year}/{CC}`, 6 s timeout (aap.js:8069-8087). **Any error caches `[]` for the session**, so one failed request hides holidays until reload. Regional holidays (Nager `global:false` / `counties`) are treated as nationwide (the fields are ignored) (aap.js:8080, 8102-8104).
- "Today" is the device date, not the destination date (aap.js:8138-8140).

#### 7.2 Itinerary day banner
| Element | Result | Code |
|---|---|---|
| `_injectItinHolidayBanner(container, itin, date)` | Hidden placeholder `#itinHolidayBanner`, then "Public Holiday · City" + English name (+ local name), all escaped; removed if no holiday / unknown city / navigated away | itinerary.js:2071-2105 |
| V6 day view | Injected into `.v6-ag-top` for each rendered day with a date | itin_tab_v6.js:404-411 |
| Legacy timeline | itinerary.js:3023 | |
- Uses a separate "rich" cache, so the same endpoint is fetched twice per country-year (aap.js:8094-8111). Same error-caching behaviour. A fixed `id` means multiple banners would duplicate IDs (itinerary.js:2078).

---

### 8. Itinerary weather helpers (brief, area overlap)
- `fetchItineraryForecast` — Open-Meteo daily, 7 days, 1 h memory cache keyed by **city name** (itinerary.js:156-231). Trip cards show "lo–hi° · rain" only when the trip starts within 6 days (itin_tab_v6.js:346-358).
- Day chip `#detailDayWeatherBadge` (itin_tab_v6.js:424, 434 → itinerary.js:2122-2163): exact date match, **else falls back to forecast day `min(dayIndex,6)`**. A day 3 weeks out therefore shows the weather of some day this week, labelled as that trip day (itinerary.js:2148-2151).
- Per-activity badges `_populateItinActivityWeatherBadge` (itinerary.js:2193+) use the same strategy (comment itinerary.js:2170-2172).

---

### 9. Numbered end-to-end flows (quick reference)

1. **Check today's weather** — tap the info pill weather → sheet opens on the last tab → cached data shown at once and "Syncing…" → fresh data, "Updated Just Now" → scroll hours/conditions/light → X or backdrop closes (aap.js:2732-2856).
2. **Weather with no cache and no network** — spinner "Loading live data..." forever, header "Syncing…" (aap.js:2790-2803).
3. **Tonight's sky** — tap "Tonight's sky" → spinner or stale panel → gauge, label, best window, Bortle, chips, moon, conditions, seeing by hour (aap.js:3475-3524, 3566-3811).
4. **Sky overlay from the sheet** — "Show sky overlay on map" → overlay on, sheet closes, Map tab, fly to the place → legend bar → tap bar → settings sheet → labels / colour layer / turn off (ui_v6.js:487-496; aap.js:9008-9167).
5. **Tap a % label** → zoom 15 + spot HUD → More/Less → X (map.js:2442-2462, 3344-3462).
6. **Plan a trip by name** — Plan a stargazing trip → type "Matera, Italy" → Enter/Go → "Scanning the skies…" → results (aap.js:4132-4191).
7. **Plan by coordinates / Maps URL** — "48.8566, 2.3522" ✓; "48.8566,2.3522" ✗ → "Couldn't find…"; full URL with `@lat,lon` ✓; short link → guidance error (aap.js:3858-3890).
8. **Pick a night** — Pick a Date → sheet → (month ›) → tap a day → strip re-centres around the day and the page scrolls to it → "Change Date" / Reset / "Back to this week" (aap.js:4592-4708).
9. **Save / revisit** — Save → appears in Saved Locations → back → reopen → tap saved card → stale result + background refresh → trash deletes (aap.js:4719-4898).
10. **Convert currency** — tap the pill currency → skeleton → converter with persisted pair and amount → type / quick chip → result, rate line, pill → swap → pickers → X (aap.js:5155-5795).
11. **Currency offline >24 h** — "Rate for A → B unavailable"; pill "Exchange" (aap.js:5056, 5307-5313).
12. **Holiday** — select one city on the Map tab → red calendar button if today is a holiday → tap → 2.6 s bubble (aap.js:8152-8226). In a trip day → amber "Public Holiday · City" banner (itinerary.js:2071-2105).

---

### 10. ISSUES

Severity: **High** = wrong data shown as right, or a core interaction broken; **Med** = noticeable bug / misleading in common cases; **Low** = polish, a11y gaps, rare edge.

#### Weather
| ID | Issue | Evidence | Sev |
|---|---|---|---|
| D-W1 | With GPS off and no stored fix, every "Near you" view (weather sheet, sky, overlay centre, currency) uses the hard-coded **Lisbon** default, labelled "Near you". The map pill instead shows the animated placeholder (it reads LS coords, not `userLat`), so pill and sheet disagree | aap.js:76-79, 139-161, 2757-2760; map.js:2259-2273 ✅ **Fixed 17 Dec 2026, batch 3** (see `UX_CHANGELOG.md`). | High |
| D-W2 | Cold open with a failed fetch: infinite spinner + "Syncing…", no error and no retry (acknowledged in a comment) | aap.js:2790-2803 ✅ **Fixed 18 Dec 2026, batch 7** (UX-D-05): error + Try again after 8 s. | Med |
| D-W3 | Destination-TZ strings parsed as device time: hourly strip starts at the wrong hour, UV night clamp wrong, 7Timer slot offset (trip city in another time zone) ✅ **Fixed 21 Dec 2026, batch 19** (UX-D-12): weather "now" uses the place's clock; sheets note the place's zone when it differs. | aap.js:2897-2919, 3027-3031, 3453-3469 | Med |
| D-W4 | AQI request failure → value "—" but label **"Good"** (green) | aap.js:2903-2908, 3017-3021, 6035-6037 ✅ **Fixed 17 Dec 2026, batch 3** (see `UX_CHANGELOG.md`). | Med |
| D-W5 | Missing temperature shows "0°" (`?? 0`), not "—" | aap.js:2954-2955, 2620-2621 | Low |
| D-W6 | 30-min background refresh warms GPS coords, not `getPlaceTarget()`, so in trip mode the sheet still cold-loads | aap.js:4911-4919 | Low |
| D-W7 | `refreshAllWeatherBadges` awaits every spot **sequentially** across all `travelSpots` (not just visible), so badges fill slowly; cold load is many cells (BACKLOG #8) | aap.js:2636-2648; BACKLOG.md:203-205 | Low |
| D-W8 | "Updated N mins ago" never switches to hours/days (old LS cache → "Updated 2880 mins ago") | aap.js:2708-2711 ✅ **Fixed 23 Dec 2026, batch 32** (UX-D-24, UX-D-34): stamp reads "Updated 2 days ago" via one shared as-of helper (min → h → days → date). | Low |
| D-W9 | Weather/currency sheets: no `role=dialog`/`aria-modal`, no focus handling, no Esc; tabs lack `aria-selected`/`tabpanel` | index.html:2377-2410, 2691-2700 ✅ **Fixed 18 Dec 2026, batch 10** (UX-D-13): both sheets are named modal dialogs, inert while closed; tabs have aria-selected, tabpanels, arrow keys. | Med |
| D-W10 | Code comments disagree with behaviour (map pill "15-min" throttle is 10 min; header says "Fetches … via GAS proxy") | map.js:2189-2201, 2289; aap.js:2653-2657 | Low |

#### Tonight's sky
| ID | Issue | Evidence | Sev |
|---|---|---|---|
| D-S1 | **"Bortle undefined"** in the planner header and "**Bundefined**" in saved cards: reads `bortle.class`, but `_sgBortleEstimate` returns `.bortle` (root cause of BACKLOG §2, which points at map.js) ✅ **Fixed 21 Dec 2026, batch 19** (UX-D-38): plain words "Dark sky: city (Bortle 8)" with a tap-to-explain ⓘ. | aap.js:4453, 4504, 4877 vs 3164-3168; BACKLOG.md:181 ✅ **Fixed 18 Dec 2026, batch 4** (see `UX_CHANGELOG.md`). | Med |
| D-S2 | **"Best window: 12 AM – 12 AM"**: a single qualifying hour prints start = end, and every window end is one hour early. Night slots from two different nights are treated as consecutive, so a "window" can span daytime ✅ **Fixed 21 Dec 2026, batch 20** (UX-D-23): one good hour reads "Best around 3 AM"; window end is the end of the last hour; tonight's hours only. | aap.js:3355-3389, 3584; BACKLOG.md:180 | Med |
| D-S3 | The footnote describes a different formula from the code (cloud 50/humidity 25/wind 15/moon 10 vs transparency/seeing 50/50, moon 12%, 7Timer 25%) ✅ **Fixed 21 Dec 2026, batch 19** (UX-D-38): sky terms in plain words; planner footnote rewritten. ✅ **Fixed 21 Dec 2026, batch 20** (UX-D-23): footnote states the model the code uses, same words as the planner. | index.html:2590 vs aap.js:3166-3176, 3292-3317 | Low |
| D-S4 | After any error, `#sgLoading` innerHTML is replaced permanently; later loads show the error icon/text instead of a spinner | aap.js:3490-3495, 3510-3513, 3519-3523 ✅ **Fixed 18 Dec 2026, batch 7** (UX-D-05): sky tab error has Try again. | Low |
| D-S5 | Hourly strip "N%☁" shows the cloud *score* (clear = "100%☁") ✅ **Fixed 21 Dec 2026, batch 20** (UX-D-23): strip shows "0% cloud" (effective cloud), not the clear-sky score. | aap.js:3790 | Low |
| D-S6 | Reopening the sheet on "Tonight's sky" does not refresh it (only the tab tap does) | aap.js:2753-2754, 3416-3421 ✅ **Fixed 23 Dec 2026, batch 32** (UX-D-34): reopening the sheet on Tonight's sky refreshes it and the header shows updating → "Updated just now". | Low |
| D-S7 | "Cloud cover" cards show **low** cloud only, so a sky full of mid/high cloud reads "Clear" ✅ **Fixed 21 Dec 2026, batch 20** (UX-D-23): cloud row shows effective cloud with low/mid/high split. | aap.js:3696; 4537-4539 | Low |
| D-S8 | Moonrise/moonset are rough phase interpolations shown as times ("~9:00 PM"); "sets" is always rise+12 h | aap.js:3664-3677 ✅ **Fixed 23 Dec 2026, batch 32** (UX-D-37): moonrise/moonset are calculated (within ~3 min of PyEphem) on the place's clock; "+12 h" rule removed. ✅ **Fixed 23 Dec 2026, batch 34** (UX-D-37): the sky score counts the moon only while it is up; the sentence names moonset/rise. | Low |
| D-S9 | Background refresh failures are silent: stale content stays with no hint | aap.js:3506-3523 ✅ **Fixed 18 Dec 2026, batch 7** (UX-D-05): "Couldn't refresh · updated …". ✅ **Fixed 23 Dec 2026, batch 32** (UX-D-34): a failed refresh shows "Couldn't refresh · updated 3 h ago · Retry" and is announced once. | Low |

#### Stargazing planner
| ID | Issue | Evidence | Sev |
|---|---|---|---|
| D-P1 | Coordinate regex rejects common formats (`48.8566,2.3522`, `-33.8688 151.2093` — the example in its own comment, `48.85N 2.35E`). They fall through to name search → "Couldn't find…" (verified by running the regex in node) ✅ **Fixed 21 Dec 2026, batch 19** (UX-D-20): `_sgpParseCoords` accepts 8 common formats; format errors say what to type. | aap.js:3862 | Med |
| D-P2 | A day's score averages the morning of the previous night with the evening of that date (calendar-day split), and today's card includes past hours ✅ **Fixed 21 Dec 2026, batch 20** (UX-D-31): a night is sunset to next sunrise; cards, banner, conditions and saved cards use it. | aap.js:4258-4262, 4846-4858 | Med |
| D-P3 | Saved-card background refresh writes back a stale copy of the saved array (undoes deletes/saves made meanwhile) and overwrites the visible result even if the user has searched another place or picked a date | aap.js:4800-4826 | Med |
| D-P4 | Place/city names are injected into `innerHTML` without escaping (geocoder and OSM data; saved names persist) | aap.js:4446, 4874 | Med |
| D-P5 | Each saved place stores the full 16-day hourly payload; quota errors are swallowed, so Save can silently do nothing ◐ **Part fixed 21 Dec 2026, batch 20** (UX-D-32): quota errors now show a message and keep the list; the 16-day payload is still stored. | aap.js:4165-4174, 4741-4752 ✅ **Fixed 23 Dec 2026, batch 32** (UX-D-34): saved places show "Updated 3 h ago" in the shared wording (payload size unchanged). ✅ **Fixed 24 Dec 2026, batch 60** (UX-D-32): the stored copy keeps hourly data for nights 1–7 and one summary per night for nights 8–16 (planner and cards still show all 16); existing places migrated on load; 3 test places 337,171 → 168,365 characters (−50 %). | Low |
| D-P6 | Labels contradict data: "7-Day…" fetch is 16 days; ECMWF blend applies to days 4–16 but the footer says 4–7; "Best Night This Week" is computed inside a ±3 window; moon banner/events always start today; clothing uses the 16-day minimum. `models=ecmwf_ifs04` availability Unverified ◐ **Part fixed 21 Dec 2026, batch 20** (UX-D-23): footer says the blend runs from day 4 on; "Best night of these 7" in custom views; clothing still uses the 16-day low. | aap.js:3934-3960, 4280, 4291, 4415, 4429-4431, 4575 | Low |
| D-P7 | Date sheet: no focus trap; after selecting a date the opener is destroyed by the re-render, so focus drops to `<body>`. Dates beyond a stale saved result's data show a raw `YYYY-MM-DD` header ✅ **Fixed 23 Dec 2026, batch 31** (UX-D-18): focus lands on the new "Change night" button; trigger and calendar share "Night of Mon 28 Dec"; calendar stops at the last forecast day. | aap.js:4655-4674, 4680-4685, 4502 | Low |
| D-P8 | Delete has no confirm/undo; the "is current result" check compares latitude only. Max 10 saved, oldest silently dropped ◐ **Part fixed 21 Dec 2026, batch 20** (UX-D-32): no silent eviction at 10 (user chooses, with Undo); delete undo is UX-D-21. | aap.js:4764-4783, 4746-4747 ✅ **Fixed 23 Dec 2026, batch 32** (UX-D-21): removing a saved place shows "Removed X · Undo"; Undo restores it in the same position with its data; shown-result check uses lat and lon. | Low |
| D-P9 | Not keyboard/screen-reader friendly: hint pills and saved cards are span/div with onclick; back and trash buttons have no aria-label; the error banner has no `role=alert`; no Esc for the planner ✅ **Fixed 21 Dec 2026, batch 19** (UX-D-20): hint pills and saved cards are buttons; back and trash named. | index.html:2610-2655, 2662; aap.js:4865-4885 | Low |
| D-P10 | No in-flight guard/abort: rapid searches race ✅ **Fixed 21 Dec 2026, batch 19** (UX-D-20): one search in flight (Go disabled, sequence token). | aap.js:4132-4191 | Low |
| D-P11 | Planner device "today" vs destination daily dates can be off by one across far time zones ✅ **Fixed 21 Dec 2026, batch 20** (UX-D-31): planner "today" comes from the place's zone. | aap.js:4243-4252, 4599-4601 | Low |

#### Map sky overlay
| ID | Issue | Evidence | Sev |
|---|---|---|---|
| D-O1 | With score labels on (forced on at each activation), the full-size canvas gets `pointer-events:auto`. It is a sibling of Leaflet's map pane, so drags/taps on the map likely hit the canvas, not the map (no panning, no marker taps). Clicks are only handled near labels. **Verify on device** | aap.js:9036-9047; map.js:2434-2440, 3274-3278 ✅ **Fixed 18 Dec 2026, batch 4** (see `UX_CHANGELOG.md`). | High |
| D-O2 | Every pan/zoom refetches the whole grid (13–49 Open-Meteo calls + LP tiles; the tile cache is cleared) 800 ms later, though the grid centre is the fixed place target. Radius `oninput` refetches on every step. Risk of 429s ✅ **Fixed 23 Dec 2026, batch 31** (UX-D-08): pan/zoom refetches only when the centre or radius changes; the radius slider fetches once on release. | map.js:2480-2493, 2920-2930; index.html:2580 | Med |
| D-O3 | Legend and spot HUD times are UTC "HH:MM" (`timezone=UTC`, UTC timeStr) ✅ **Fixed 21 Dec 2026, batch 19** (UX-D-12): overlay/HUD times on the place's clock with a zone tag (e.g. "9 – 10 PM GMT+1"). | map.js:2784-2796, 3060, 3375-3376 | Med |
| D-O4 | Failed grid points are scored with default weather (cloud 50, humidity 70…) and look real. The "Fetching grid data…" status hides after a fixed 4 s; errors are console-only ✅ **Fixed 23 Dec 2026, batch 31** (UX-D-11): failed areas are left out, counted status until done, "Sky data for 18 of 27 areas · Retry missing", alerts for failure/busy/offline. | map.js:3005-3019, 3125-3135, 2947-2949; aap.js:9049-9050 | Med |
| D-O5 | Three different "best window" algorithms and two colour/label scales (sheet ≥80/60/40/20 vs overlay 90/70/50/30) ✅ **Fixed 21 Dec 2026, batch 19** (UX-D-09): one band table (80/60/40/20) and legend colours drawn from the canvas. ✅ **Updated 22 Dec 2026, batch 23** (UX-D-09 follow-up): colour-blind-safe single-hue ramp (dim → bright) and a "Hidden" band (0–10) for overcast nights; cloud caps the score. | aap.js:3334-3341, 3355; map.js:2799-2818; index.html:700-727 | Low |
| D-O6 | The "Colour layer" switch actually turns the whole overlay off; the radius control lives only in the weather sheet, which auto-closes when the overlay turns on ✅ **Fixed 23 Dec 2026, batch 31** (UX-D-07, UX-D-08): controls are a V6 sheet with real switches; "Colours" hides colour only; radius row in the sheet, fetch on release. | aap.js:9120-9143, 9024-9029 | Low |
| D-O7 | The overlay grid follows the trip/GPS place, not the visible map area (panning elsewhere shows nothing new) | map.js:2496-2511, 2903 | Low |

#### Currency
| ID | Issue | Evidence | Sev |
|---|---|---|---|
| D-C1 | **The location never updates the pair after the first open**: `_initCurrencyConverter` persists FROM/TO, and the saved TO always wins over the local currency. The header says "Japan — Japanese Yen" while converting EUR→INR. In GPS mode the first render with an unknown country persists EUR→INR before the country arrives | aap.js:5279-5282, 5743-5752, 5172-5181 ✅ **Fixed 18 Dec 2026, batch 7** (UX-D-15): "Convert to <local currency>" chip. ✅ **Fixed 24 Dec 2026, batch 54** (UX-D-15): a late place lookup can no longer rewrite the header ("France — Euro" over a JPY pair); render sequence number. | High |
| D-C2 | No stale-rate fallback: after 24 h offline the converter is unusable although an older rate is cached | aap.js:5052-5053, 5079 ✅ **Fixed 18 Dec 2026, batch 10** (UX-D-16): the last cached rate of any age is used offline and flagged "Offline rate from <date>". ✅ **Fixed 23 Dec 2026, batch 32** (UX-D-34): rate line wording now comes from the shared as-of helper ("Rate of 18 Dec" / "Offline rate from 18 Dec"). | Med |
| D-C3 | Choosing any currency clears the whole FX cache. If the refetch fails, the result is "—" with no error, and the rate line still shows the **previous pair's rate** | aap.js:5555-5556, 5674-5689 ✅ **Fixed 18 Dec 2026, batch 10** (UX-D-16): the cache is kept on pick; a failed fetch clears the rate line and shows "Rate unavailable…" with Try again. | Med |
| D-C4 | The Nominatim fallback sends a hard-coded `User-Agent` with a personal email from every client (privacy). Browsers generally ignore/forbid setting UA from fetch (Unverified per browser) | aap.js:5139-5142 | Med |
| D-C5 | Outdated mappings: Croatia → HRK (EUR since 2023); Bulgaria → BGN (euro switch Unverified). Many countries missing → INR/USD defaults | aap.js:4945-4962 | Low |
| D-C6 | Attribution "ECB · Updated daily" is static; the source is fawazahmed0 currency-api and no rate date is shown ✅ **Fixed 21 Dec 2026, batch 19** (UX-D-26): currency already credited currency-api (batch 10); every sky/weather surface now names its source. | index.html:2779; aap.js:5041-5048 | Low |
| D-C7 | Overflow amounts show "0" (`_fmtAmount(Infinity)`); negative/invalid input shows "—" without a message; behaviour with comma decimals depends on the browser (Unverified) | aap.js:5614-5616, 5786-5795; index.html:2709 ✅ **Fixed 18 Dec 2026, batch 10** (UX-D-16, UX-D-36): text + inputmode=decimal accepts "12,50"; inline "Enter an amount, like 12.50" / "Enter a positive amount" / "Amount is too large"; Intl currency format. | Low |
| D-C8 | "Home currency" exists only as a side effect of the FROM picker; the default FROM is EUR regardless; legacy home-currency functions are stubs | aap.js:4941, 5279, 5541-5546, 5586-5588 Batch 7: still open (home currency setting deferred). ✅ **Fixed 24 Dec 2026, batch 59** (UX-D-15): the FROM side is labelled "Your currency" (picker title and button name too) and stays between visits; no separate Settings row (decided). | Low |
| D-C9 | Picker close X has no aria-label; no Esc; the result has no `aria-live` | index.html:2733-2737, 2721 ✅ **Fixed 17 Dec 2026, batch 3** (see `UX_CHANGELOG.md`). ✅ **Fixed 18 Dec 2026, batch 10** (UX-D-13): the result is announced once via a debounced status region. | Low |

#### Public holidays / itinerary weather
| ID | Issue | Evidence | Sev |
|---|---|---|---|
| D-H1 | Network errors and timeouts are cached as "no holidays" for the whole session | aap.js:8070-8086, 8095-8110 | Med |
| D-H2 | Regional holidays (Nager `global:false`) are treated as nationwide, so the notifier can fire for a holiday that doesn't apply to the city | aap.js:8080, 8102-8104 ✅ **Fixed 24 Dec 2026, batch 50** (UX-D-35): Nager `global`/`counties` kept; regional days show only in their region ("Regional holiday in Bavaria, not nationwide"), "may not apply" when the region is unknown. | Med |
| D-H3 | Only works for ~130 hard-coded city names (exact lowercase match); uses the device date, not the city date; requires exactly one city selected | aap.js:7923-8062, 8136-8140, 8162-8166 ◐ **Part fixed 24 Dec 2026, batch 50** (UX-D-35): coverage stated in the credit line, failed fetches retried after 5 min, trips that day listed; still device date and exact name match. | Low |
| D-H4 | The notifier bubble never names the holiday (rich data exists); the same endpoint is fetched twice (two caches) | aap.js:8193, 8069-8111 ✅ **Fixed 18 Dec 2026, batch 10** (UX-D-22): label and bubble name the holiday; the badge shakes 3 cycles once a day, is amber and no longer hidden under the + button. | Low |
| I-1 | Trip-day weather chip falls back to "forecast day `min(dayIndex,6)`" when the date is outside the 7-day forecast, showing the wrong day's weather as the trip day's | itinerary.js:2145-2151; itin_tab_v6.js:434 | Med |

---

### 11. SUGGESTIONS

1. **One place, honestly labelled.** Make `getPlaceTarget()` return `null` (or `source:'default'`) when there has never been a GPS fix, and show "Turn on location or pick a trip city" instead of Lisbon. Use the same rule in `_wdStartBgRefresh` and the map pill.
2. **Error + retry states** for the weather sheet cold start, Tonight's sky (restore the spinner markup before each load), sky overlay (a real "N of M points loaded / failed" status) and planner search. Add "Showing data from {time}" when the refresh fails.
3. **Time zones:** keep Open-Meteo's `utc_offset_seconds`, or request `timeformat=unixtime`. Build "now" and the UV clamp in destination time. Show overlay times in destination local time.
4. **Stargazing correctness:** fix `bortle.class` → `bortle.bortle` (D-S1). Make the best window time-contiguous (split on gaps >1 h) and print the end as last slot +1 h (D-S2). Define a "night of D" as D 12:00 → D+1 12:00 for the planner (D-P2). Show total effective cloud, not low-only. Align the footnote, and use one score→label scale and one best-window function across sheet, planner and overlay.
5. **Planner input:** relax the coordinate regex (accept `lat,lon`, single spaces, N/S/E/W suffixes) and add unit tests for the formats in §4.2. Return several geocoder hits for ambiguous names. Abort an in-flight search when a new one starts.
6. **Planner data hygiene:** escape `name`/`country` before injecting. Store only daily summaries + night hours for saved places (or cap the payload). Re-read localStorage inside the refresh callback and only re-render if the same place is still shown and no date is picked. Add Undo for delete.
7. **Date sheet a11y:** trap focus inside the dialog, and after re-render move focus to the selected day card or the "Change Date" button. Give hint pills/saved cards `<button>` semantics, add aria-labels to back/trash, and `role="alert"` on the planner error.
8. **Sky overlay:** keep the canvas `pointer-events:none` and hit-test label taps through a Leaflet map `click` handler (fixes D-O1). Refetch only when the centre/radius changes (debounce the radius on `change`), and keep the LP tile cache. Add the radius slider to the overlay settings sheet. Rename "Colour layer" or make it only hide colours.
9. **Currency:** separate "trip/local currency" from "my currency". FROM = home currency (set once, editable), TO = the place's local currency, recomputed on each open unless the user pins a manual pair (D-C1). Fall back to the last cached rate with "Rate from {date}" when offline (D-C2). Don't wipe the whole cache on selection, and clear/hide the rate line on failure (D-C3). Update HRK→EUR (and check BGN). Show the real source + rate date. Remove the hard-coded UA/email header (D-C4). Validate the amount with a small inline hint (negative, too large) and accept comma decimals via a text input + normalisation.
10. **Holidays:** don't cache failures (or cache them for ~5 min). Filter `global:false` holidays unless the city's county matches. Put the holiday name in the bubble. Use one cache for both callers. Resolve the country from spot coordinates (the reverse geocode already returns `country`) instead of the hard-coded city list.
11. **Itinerary weather:** when the date is outside the forecast, show "Forecast from {date-7}" or nothing, never another day's weather.
12. **Sheets a11y baseline:** `role="dialog" aria-modal="true"` + labelled titles, focus move/return, Esc to close, `aria-selected` on the Today/Tonight's sky tabs, `aria-live="polite"` on the converter result and sync status.
13. **Units:** offer °C/°F and km/h/mph (Open-Meteo supports `temperature_unit` / `wind_speed_unit`); the info pill regex would need to accept °F.

---
*Status: COMPLETE. All claims cite code. Items marked Unverified need a runtime/device check: D-O1 (pointer capture), the ECMWF model name, comma decimals in `type=number`, the Bulgaria currency, UA header handling, and the planner search race.*


---

<a id="part-e"></a>
## Part E — Saved Spots tab, star/visited, Add spot manually, AI Assist


Audit date: 2026-12-11. Read-only investigation of `/V5_Broken/untitled folder/`. All `file:line` references are to that folder.
Script load order (index.html:2197, 2830-2839): `aap.js` → `smart_search.js` → `map.js` → `itinerary.js` → `ui_v6.js` → `filter_v6.js` → `itin_map_v6.js` → `planner_v6.js` → `itin_tab_v6.js` → `spots_v6.js` → `trip_form_v6.js`. Later files win when they reassign `window.*`.

> **Important finding up front:** `ai_assist.js` is **not loaded** by index.html (no `<script src="ai_assist.js">` in index.html:2197-2839). It is a Google Apps Script server file (ai_assist.js:1-15, uses `HtmlService`/`SpreadsheetApp`, ai_assist.js:44-53). The PWA's live AI Assist client lives in **aap.js:840-1190**. sw.js:30 still precaches `./ai_assist.js` (dead weight).



---

### 0. Ownership map (who actually runs what)

| Concern | Live implementation | Overridden / dead code |
|---|---|---|
| List render | `render()` in spots_v6.js:196-257, installed as `window.renderList` and `window.renderListAnimated` (spots_v6.js:349-350) | Legacy `renderList` aap.js:6604 and FLIP `renderListAnimated` aap.js:6449 are never reached after `hook()` runs |
| Live distance refresh | `updateLiveDistancesUI` override spots_v6.js:351-354 (re-render only in Nearest mode, at most every 20 s) | aap.js:6375-6393 (updated `dist-badge-*` nodes that no longer exist) |
| Data rows | `getFilteredDatasetRows()` aap.js:6281-6373 (returns **copies** `{...spot}` aap.js:6327) | — |
| Status write | `updateCloudAction` aap.js:576-605, wrapped by ui_v6.js:780-781 (`after` → `initTasksBadge`) then by spots_v6.js:315-331 (Undo) | — |
| Spot card | `revealMapItemDetailTrayHUD` map.js:1678, wrapped by itin_map_v6.js:518-521 and spots_v6.js:334-346 | — |
| Snackbar | `v6Snack` filter_v6.js:112-130 (single shared element, 5 s) | — |
| Pull to refresh | aap.js:272-313, wired at aap.js:7788 | — |
| Add spot form | index.html:1310-1356 + `submitNewSpotToCloud` aap.js:607-646 + `toggleFormPriorityState` aap.js:1263-1272 | — |
| AI Assist client | aap.js:840-1190 + markup index.html:1358-1520 | `ai_assist.js` (Apps Script, not loaded) |
| AI Assist server | `google_sheet_appscript.gs.txt:722-808` router → `ai_assist_backend.gs:182-559` | — |
| FAB | aap.js:1199-1261, satellites index.html:1283-1308, ui_v6.js:783-786 adds `body.v6-fab-open` | — |

#### localStorage keys used in this area

| Key | Written by | Read by | Meaning |
|---|---|---|---|
| `v6_spots_sort` | spots_v6.js:296, 364 | spots_v6.js:50 | Sort mode `auto/area/near/cat/az` (survives reload) |
| `compass_cache` | aap.js:531 (only on successful sync) | aap.js:56 | Full spot array; **not** updated by star/visited (aap.js:576-605) |
| `compass_hide_completed`, `compass_starred_only`, `compass_active_cities`, `compass_active_filters`, `compass_itinerary_filter`, `v6_paused_categories` | filter_v6.js:47-56, 183, 197-229, aap.js:6290-6294 | getFilteredDatasetRows aap.js:6281-6351 | Global filters that shape the list |
| `ai_assist_notepad_draft` | aap.js:1160 (every keystroke) | aap.js:871 | AI notepad draft; removed only on successful save aap.js:982 |
| `compass_user_live_lat/lng/ts` | map.js:778-780 | aap.js:125-131 | Last GPS fix |
| (none) | — | — | Quick chips (`chipsOn`, spots_v6.js:49) and add-spot form values are **memory only** |

---

### 1. Saved Spots tab (`#view-list`)

**Purpose:** a compact, grouped library of every saved spot that passes the global filters, with fast sorting, quick chips, and one-tap access to the spot card and star.
**Entry points:** bottom nav "list" tab → `switchMasterMenuDashboardTab('list')` (aap.js:649-699). The list is already rendered in the background (on boot aap.js:7821-7823, on sync aap.js:538). Entering the tab only re-renders if `_listSortPending` was set by a ≥200 m GPS move while away (aap.js:94-109, 691-699).
**Markup:** header `#v6SpotsHead` (index.html:815-824), scroller `#gesture-touch-container` with the pull indicator inside it (index.html:829-833), bottom fade (index.html:835-836).

#### 1.1 Header

| Element | Action | Result | Code |
|---|---|---|---|
| Title "Saved spots" (`h2`) | — | Static | index.html:817 |
| Meta `#v6SlMeta` (`aria-live=polite`) | Updated every render | "`N spots`", "`N of T spots`" when chips hide some (T = folded total, not raw rows), "` in <City>`" only when exactly one city is selected; empty while loading | spots_v6.js:280 |
| Sort `<select id=v6SlSort>` | Change | Sets `sortMode`, saves `v6_spots_sort`, clears area cache, re-renders, scrolls to top | spots_v6.js:363-364 |
| Sort select in day mode | — | `disabled` (header gets `.is-day`; CSS dims via `:has(select:disabled)`) | spots_v6.js:282-283, style.css:3039 |
| Sort select tooltip | Hover (desktop) | When "Smart order": "Nearest first — you are in the city" or "By area — you are away from these spots" | spots_v6.js:282 |
| Quick chips `#v6SlChips` | Tap | Toggles key in `chipsOn`, re-renders, scrolls to top; `aria-pressed` reflects state | spots_v6.js:359-362, 288 |
| Hidden legacy counter `#vaultDensityHUDLabelCounter` | — | Kept hidden for legacy code | index.html:823 |

**Sort options** (index.html:819; logic spots_v6.js:59, 159-184):

| Option | value | Grouping | In-group order |
|---|---|---|---|
| Smart order | `auto` | Resolves to `near` if GPS is on **and** any filtered spot is < 30 km away, else `area` (spots_v6.js:54-59) | as resolved |
| By area | `area` | Density clusters (see 1.3) | `rank`: not-done before done (+1000), city before far (>40 km from centre, +500), located before no-location (+300), starred first (−100), open first (−10) (spots_v6.js:146-151, 183) |
| Nearest | `near` | Distance bands: Within 500 m / 2 km / 10 km / 50 km / Further away / No location yet (spots_v6.js:161-168) | not-done first, then distance |
| By category | `cat` | First category in the comma list (`firstCat`, spots_v6.js:37); groups by size desc | `rank` then name (spots_v6.js:173) |
| A–Z | `az` | First letter after stripping accents; non A–Z → `#` (spots_v6.js:175-181) | `localeCompare` base sensitivity |

**Quick chips** (spots_v6.js:209-211, 286-288). Counts are computed on the folded, unfiltered-by-chip set; a chip is shown only if its count > 0 or it is active.

| Chip | Label | Condition | Code |
|---|---|---|---|
| `open` | "Open now" when near (GPS within 30 km), else "Open today" | near: currently inside an opening range; away: has real hours today (not "Closed today"). Requires planner (`v6Planner.hoursFor`) and real parsed hours — guessed category hours do not count | spots_v6.js:62-79, 210, 287 |
| `book` | "Book ahead" | `booking_requirement` contains book/reserv/ticket/timed entry/time slot **and** an urgency word (recommend, required, advance, must…), unless it starts with "no booking / not required / free entry" without "but/however" | spots_v6.js:44-45 |
| `ticket` | "Has ticket" | `ticket_url` is an http(s) URL and not "N/A" | spots_v6.js:46 |
| `noloc` | "No location" | No valid lat/lon (missing, NaN or 0,0) | spots_v6.js:33 |

Chips combine with AND (spots_v6.js:211). Chips are ignored in day mode (spots_v6.js:212, 285).

#### 1.2 Render pipeline (every call to `renderList()`)

1. Remove previous list nodes (`.dynamic-*` legacy + `.v6-sl`), keep the pull indicator, remember `scrollTop` (spots_v6.js:197-200).
2. If `travelSpots` is empty → spinner "Loading your spots…", header cleared, stop (spots_v6.js:202).
3. `rows = getFilteredDatasetRows()` — applies hide-done, starred-only, itinerary-day whitelist (which bypasses city/category), city, category, Smart Search / keyword whitelist (`getActiveCustomFilterRowIds`) (aap.js:6333-6352).
4. `near = nearSet(rows)` (GPS on and any spot < 30 km) (spots_v6.js:54-58).
5. Day context? (`activeItineraryFilter` + existing itinerary/day) (spots_v6.js:189-195).
6. Fold duplicates (not in day mode) (spots_v6.js:82-94, 207).
7. Compute opening status per item and chip counts (spots_v6.js:209-210).
8. Apply chips → `shown`; paint header (spots_v6.js:211-213).
9. Empty → empty state (1.6). Else day mode (1.7) or grouped sections (1.3).
10. End line; bind click delegation; restore scroll (spots_v6.js:252-256).

#### 1.3 Groups

| Group label | When | Code |
|---|---|---|
| `Near <Spot>` | Area cluster of ≥ 4 spots: seeds taken in density order (spots within 1 km, +3 for starred), members within 1.2 km. Named after the most "notable" member (starred +4, landmark/monument/museum/viewpoint +2, shorter name better), cut at " -", " –", " (", " \|", " ," and 34 chars | spots_v6.js:97-119, 122 |
| `Elsewhere in the city` | All city clusters with < 4 spots merged; label becomes `Spots` when there is no big cluster | spots_v6.js:123-125 |
| `<Town> area · N km out` | Spots > 40 km from the city centre (densest point), re-grouped by 25 km radius around the most notable one; ≥ 3 spots | spots_v6.js:126-137 |
| `Further out` | Far towns with < 3 spots, sorted by distance from centre | spots_v6.js:136-138 |
| `No location yet` | Spots without coordinates (last) | spots_v6.js:139 |
| Nearest bands | `Within 500 m` … `Further away`, `No location yet`; empty bands dropped | spots_v6.js:163-168 |
| Category | Category text as written in the sheet | spots_v6.js:170-174 |
| A–Z | Letter or `#` | spots_v6.js:175-181 |

Each section: `<section aria-label=label>` with label + count header (spots_v6.js:247). Area results are cached by the joined rowid list (spots_v6.js:98-99, 140); the cache is cleared only on sort change (spots_v6.js:364).

#### 1.4 Rows

`row()` spots_v6.js:258-276. Structure: one `button.v6-sl-main` (opens the card) + one `button.v6-sl-star`.

| Part | Content | Code |
|---|---|---|
| Icon | Category icon from regex table (camera, utensils, binoculars, museum, landmark, leaf, bag, hiking, spa, martini, house, campground, bed; default pin); green check when visited | spots_v6.js:38-41, 271, style.css:3025 |
| Lead (day mode) | Planned start time instead of icon | spots_v6.js:233, style.css:3014 |
| Name | Escaped name; day mode prefixes bold stop number; folded rows append `· N saves` | spots_v6.js:272 |
| Sub-line order | 1 category · 2 distance (only if GPS and < 50 km, or always in Nearest) · 3 "Book ahead" (not visited) · 4 opening status, e.g. "Open until 18:00", "Closes 17:30" (≤ 60 min), "Opens 10:00", "Closed for today", "Closed today", "Open 24 h", or away-mode "09:00–18:00" (not visited) · 5 "No location" · 6 "Ticket" (not visited) · 7 "Visited" | spots_v6.js:262-268, 62-79 |
| Distance format | < 1 km → rounded to 10 m; < 10 km → 1 decimal; else integer km | spots_v6.js:32 |
| Visited styling | `.is-done` → main button 55 % opacity, green check icon; ranked last | spots_v6.js:269, style.css:3024-3025 |
| Star | Outline/solid star, amber when on; `aria-pressed`, `aria-label="Star/Unstar <name>"`; 48 px wide hit area | spots_v6.js:274, style.css:3022-3023 |

**Row click delegation** (spots_v6.js:290-304): finds the original spot in `travelSpots` by rowid (not the filtered copy).

| Element | Action | Result | Code |
|---|---|---|---|
| Row main button | Tap / Enter | `openSpot` → `revealMapItemDetailTrayHUD({...s, distStr}, isStar)`; `distStr` = "No location" if no coords, "" if no GPS or > 50 km, else formatted km | spots_v6.js:301, 305-310 |
| Star button | Tap | `updateCloudAction(rowid,'toggle_priority', starred ? 'Normal' : 'Starred')` → see §2 | spots_v6.js:302 |
| Spot card booking box | Card open | Booking card gets `.v6-book-calm` (muted) when the text does not really need booking | spots_v6.js:334-346, style.css:3030 |

#### 1.5 Info banners inside the list

| Banner | Condition | Action | Code |
|---|---|---|---|
| "You're far from these spots. Grouping by area is more useful while planning." + **Group by area** | Effective sort is Nearest, GPS on, no shown spot within 50 km | Sets sort `area`, saves, scrolls to top | spots_v6.js:240-241, 296 |
| "Turn on location to sort by distance. Showing by area for now." | Nearest chosen but GPS off | none (falls back to area grouping) | spots_v6.js:242-245 |

#### 1.6 Empty states (spots_v6.js:202, 215-223)

| Priority | Condition | Message | Button → result |
|---|---|---|---|
| 0 | `travelSpots` empty | Spinner "Loading your spots…" | — (no timeout, no error) |
| 1 | Chips active and nothing passes | "Nothing matches these quick filters" | **Clear quick filters** → `chipsOn.clear()` + render (spots_v6.js:294) |
| 2 | Starred-only on | "No starred spots here" + hint | **Show all spots** → `setPriorityFilterState(false)` (spots_v6.js:295) |
| 3 | Any spots exist | "Nothing matches your filters or search" | **Clear filters** → `v6ClearAllFilters()` (filter_v6.js:242-263, snackbar "Filters cleared · Undo") |
| 4 | Unreachable | "No saved spots yet — Use + to save a place from a link." | — (case 0 always fires first, see Issue E-4) |

#### 1.7 Itinerary-day mode

Trigger: an itinerary day filter is active (`activeItineraryFilter`, set by `applyItineraryDayFilter` aap.js:1487 or filter sheet `chooseDay` filter_v6.js:189-196).

| Element | Behaviour | Code |
|---|---|---|
| Day header | "Day N · Tue 14 Jul" + "<trip title> · K stops in plan order" | spots_v6.js:231 |
| **Show all spots** | `v6ClearItineraryDay()` (restores paused categories, filter_v6.js:197-211) + render | spots_v6.js:232, 298 |
| Rows | Timeline order, filtered to rows that passed `getFilteredDatasetRows` (hide-done and starred-only still apply, aap.js:6334-6339); time lead = `fmtT(sch_start)`; numbered 1..K by **visible** position; no folding; opening status evaluated for the day's date ("Open 10:00–18:00" / "Closed that day") | spots_v6.js:207, 210, 229-233 |
| Chips / sort | Chips hidden, sort disabled | spots_v6.js:282-285 |

#### 1.8 End line

"`N spots`" plus "` · M duplicate saves folded in`" when folding removed rows (spots_v6.js:252-253). M = filtered rows − folded items, so it also counts duplicates hidden by chips.

#### 1.9 Duplicate folding

Key = accent-stripped, lower-cased name with articles (the/le/la/les/l/de/des/du/d) and all non `[a-z0-9]` removed + city (spots_v6.js:36, 85). Folds only when both have coordinates within 400 m (spots_v6.js:89). The visible representative prefers starred, then not-visited (spots_v6.js:90). Same-name spots without coordinates ("All of Paris") stay separate.

#### 1.10 Scroll, re-render triggers, performance

- **Scroll preservation:** `scrollTop` captured before and restored after render (spots_v6.js:198, 256). Reset to top on sort change, chip toggle, "Group by area" (spots_v6.js:296, 361, 364). Empty states do not restore scroll.
- **Re-render triggers (all go through `window.renderList`):** boot with cache (aap.js:7823); `syncData` success (aap.js:538); `updateCloudAction` (aap.js:590-594); return to tab after ≥200 m move (aap.js:691-699); starred toggle `setPriorityFilterState` (aap.js:1287); city / category / hide-done / clear handlers (aap.js:1369, 1445, 1454, 1470, 1513, 1767, 1878, 2080, 6242); filter sheet `refreshData` (filter_v6.js:57-66); Smart Search (smart_search.js:797, 882, 943, 1050, 1067, 1094, 1203, 1264, 1539); ui_v6 itinerary chip off (ui_v6.js:269-276); live GPS in Nearest mode every ≥ 200 m and ≥ 20 s (aap.js:94-109 → spots_v6.js:351-354).
- **Not a trigger:** GPS turning on/off (map.js:770, 830-852) — list keeps the old distances/grouping until something else re-renders (Issue E-13).
- **Cost per render:** full `innerHTML` rebuild of every row (no virtualisation); `areas()` is O(n²) on located spots (spots_v6.js:103, 112) but cached by id list; `centreOf` samples ≤ 250 points (spots_v6.js:155); opening hours parsed for every row every render (spots_v6.js:210 → planner_v6.js:167-176). A single star tap also re-plots map markers and re-renders the itinerary dashboard (aap.js:595-596).

#### 1.11 Interaction with global state

| Global | Effect on list | Code |
|---|---|---|
| City filter | Exact string match on `s.city` | aap.js:6340 |
| Category filter | Any of the spot's categories (case-insensitive) | aap.js:6341-6345 |
| Smart / keyword search | Row-id whitelist, AND with city + category | aap.js:6346-6351 |
| Starred only | Hides non-starred (also inside day mode) | aap.js:6335 |
| Hide visited | Hides `status = done` (also inside day mode); default on after Clear all | aap.js:6334, filter_v6.js:258 |
| Itinerary day | Whitelist by rowid; bypasses city/category | aap.js:6297-6304, 6339 |
| Deleted itinerary still referenced | Filter cleared silently **and city filter emptied** | aap.js:6285-6295 |

#### 1.12 GPS scenarios

| GPS | Distance from spots | Smart order → | Rows show distance | Open chip |
|---|---|---|---|---|
| Off | — | By area | No | "Open today" |
| On | ≥ 30 km from all | By area | Only spots < 50 km | "Open today" |
| On | < 30 km from any | Nearest | Yes (bands) | "Open now" |
| On, Nearest forced | all > 50 km | Nearest + "You're far…" banner | Yes (always in Nearest) | "Open today" |
| Off, Nearest forced | — | By area + "Turn on location…" banner | No | "Open today" |

#### 1.13 Pull-to-refresh

| Element | Action | Result | Code |
|---|---|---|---|
| List at top (`scrollTop === 0`) | Touch down + drag | Indicator "Refresh..." grows to `min(drag×0.4, 50)` px | aap.js:277-294, index.html:830-832 |
| Release with drag > 40 px | `syncData(true)` | Indicator collapses immediately; hub sync text "Checking cloud...", sync icon spins (aap.js:516-524) | aap.js:296-303 |
| Release ≤ 40 px / touchcancel | — | Indicator collapses, nothing else | aap.js:304, 307-312 |
| Sync success | `travelSpots` replaced, `compass_cache` saved, list + markers + itineraries refreshed | aap.js:529-564 |
| Sync failure (offline / throw) | Hub text "Offline Mode"; list unchanged; no toast | aap.js:566-567 |
| Non-array response | Nothing happens, no message | aap.js:529 |

Touch only (passive listeners) — no mouse/keyboard equivalent on the list; desktop users must use the hub Sync. No in-flight guard: repeated pulls fire parallel syncs.

#### 1.14 Accessibility (list)

- Rows are real `<button>`s with focus ring (style.css:3012); star is a separate button with `aria-pressed` (spots_v6.js:274).
- Row `aria-label` is only "name[, saved N times]" (spots_v6.js:270), so it **overrides** the visible sub-line: visited state, distance, opening status, "Book ahead", stop time and stop number are not announced.
- Sections carry `aria-label`; header meta is `aria-live=polite` and re-announces on each render (index.html:817).
- Sort select has `aria-label` + `.sr-only` label (index.html:818-819). Chips have `aria-pressed` (spots_v6.js:288).
- Snackbar `role=status`, auto-hides after 5 s with no way to extend (filter_v6.js:112-127).
- Note long-press overlay (aap.js:219-269) is only wired on legacy cards (aap.js:6698) — unreachable from V6 rows; notes are visible only in the spot card.

#### 1.15 Flows — Saved Spots

1. **Open the tab (in the city, GPS on).** Tap list tab → rows already rendered; Smart order resolves to Nearest; chips show "Open now N", "Book ahead N"… (spots_v6.js:59, 287).
2. **Open the tab (planning at home).** Smart order → By area; groups such as "Near Eiffel Tower 23", "Elsewhere in the city", and for spots more than 40 km from the densest point "Giverny area · 75 km out" (≥ 3 spots) or "Further out" (spots_v6.js:117-118, 125, 137-138). Versailles (~17 km) stays inside the city clusters.
3. **Change sort.** Pick "By category" → saved to `v6_spots_sort`, scroll to top; persists after reload (spots_v6.js:50, 364).
4. **Pick Nearest without GPS.** Info banner "Turn on location…", groups by area (spots_v6.js:242-245).
5. **Pick Nearest while far.** Banner "You're far…" → tap **Group by area** → sort becomes By area (spots_v6.js:240-241, 296).
6. **Quick chip.** Tap "Book ahead 12" → list filters to 12, meta "12 of 140 spots in Paris", chip pressed. Tap again to clear (spots_v6.js:280, 359-362).
7. **Chips + nothing matches.** Empty card "Nothing matches these quick filters" → **Clear quick filters** (spots_v6.js:218, 294).
8. **Starred only, none starred.** Empty card "No starred spots here" → **Show all spots** (spots_v6.js:219, 295).
9. **Filters/search empty.** "Nothing matches your filters or search" → **Clear filters** → all global filters reset (hide-visited forced on) + snackbar Undo (filter_v6.js:254-262).
10. **Open a spot.** Tap a row → spot card slides up (FAB hidden, tray backdrop) with distance only if < 50 km (spots_v6.js:305-310, map.js:1692-1702).
11. **Star from row.** Tap ☆ → row turns ★ immediately, list re-renders in place, snackbar "Starred <name> · Undo" (see §2).
12. **Day mode.** Choose an itinerary day in the filter sheet → list shows "Day 2 · Wed 15 Jul", numbered stops with times, sort disabled, chips hidden → **Show all spots** exits (spots_v6.js:227-234, 298).
13. **Pull to refresh.** At top, drag down > ~40 px and release → sync; list re-renders when data arrives (aap.js:296-303, 538).
14. **Duplicates.** Two saves of "Musée d'Orsay" 50 m apart → one row "Musée d'Orsay · 2 saves"; end line "… · 1 duplicate save folded in" (spots_v6.js:89, 253, 272).

---

### 2. Status changes — star / unstar, visited / not visited

**Purpose:** mark interest (priority) and progress (status) on a spot from the list row or the spot card, with immediate local feedback and Undo.
**Call chain:** caller → `window.updateCloudAction` (spots_v6 Undo wrapper, spots_v6.js:318-329) → ui_v6 `after` wrapper (ui_v6.js:401-407, 780-781 → `initTasksBadge`) → original aap.js:576-605.

#### 2.1 Entry points

| Element | Action | Value sent | Code |
|---|---|---|---|
| List row star | Tap | `toggle_priority` → `Starred` / `Normal` (based on current `isStar`) | spots_v6.js:302 |
| Spot card **Star / Unstar** | Tap | `toggle_priority`; label + gold glow update synchronously, amber flash, write deferred two animation frames; card stays open; closure `isStarredBool` flips for repeated taps | map.js:1805-1846 |
| Spot card **Mark done / Not done** | Tap | `update_status` → `Done` / `Pending`; card closes | map.js:1799-1803 |
| Task sheet actions | Tap | status/priority via `updateCloudAction` | aap.js:8956, 8974 (out of scope, same chain) |

#### 2.2 What `updateCloudAction` does

| Step | Detail | Code |
|---|---|---|
| Snapshot for Undo | Finds spot (loose rowid match), stores previous status (default `Pending`) or priority (default `Normal`) | spots_v6.js:319-320 |
| Local mutation | Strict `s.rowid === rowId` match, sets `status` / `priority` on the in-memory object | aap.js:580-585 |
| Re-render | `renderListAnimated` (list tab) or `renderList` — both are the V6 `render()`; plus map markers and itinerary dashboard | aap.js:590-596, spots_v6.js:349-350 |
| Location ping | `silentPassiveHardwareLocationPingRefresh()` | aap.js:598 |
| Cloud write | `POST API_URL`, `mode:'no-cors'`, JSON `{rowId, action, value, spot, deviceMeta}`; any error swallowed | aap.js:599-604 |
| Server | Finds row by `parseInt(id)`, writes status/priority, appends history (user = "Unknown Explorer" because no `user` is sent) | google_sheet_appscript.gs.txt:455, 575-600 |
| Snackbar | "Starred X" / "Unstarred X" / "X marked visited" / "X marked not visited" + **Undo** (5 s) | spots_v6.js:322-327, filter_v6.js:112-128 |
| Undo | Calls the inner function with the previous value under `__v6UndoRun` → no new snackbar; also re-renders and POSTs again | spots_v6.js:326 |
| Tasks badge | Recomputed after every call | ui_v6.js:780-781 |

#### 2.3 States and feedback

| State | Row | Card | Code |
|---|---|---|---|
| Starred | Solid amber star, ranked first within group | "Unstar", gold glow | spots_v6.js:150, 274; map.js:1792, 1805 |
| Not starred | Outline grey star | "Star" | same |
| Visited | Dimmed, green check, "Visited", ranked last; hidden entirely when hide-visited is on | Title/notes struck through, "Not done" | spots_v6.js:259-269; map.js:1721-1723, 1799 |
| Not visited | Normal | "Mark done" | — |

#### 2.4 Persistence, offline and failure

- The cloud call is fire-and-forget with `no-cors`: the response is opaque, so a server error (e.g. "Target matching ID missing", gs.txt:599) is indistinguishable from success (aap.js:600-604).
- Offline: `fetch` rejects, the catch is empty (aap.js:604); the service worker does not queue POSTs (sw.js:110-112). The UI shows success + Undo.
- `compass_cache` is **not** updated (only `syncData` writes it, aap.js:531): an offline change is lost on reload, and an online change is overwritten by the next `syncData` if the server write failed or has not landed yet.
- No debounce: each tap is a separate POST; arrival order at Apps Script is not guaranteed.

#### 2.5 Flows — status

1. **Star from list.** Tap ☆ on "Sainte-Chapelle" → star fills, row moves to the top of its group, snackbar "Starred Sainte-Chapelle · Undo" (spots_v6.js:302, 150, 324-325).
2. **Undo.** Tap **Undo** within 5 s → priority restored to previous value, list re-renders, second POST sent, no new snackbar (spots_v6.js:326).
3. **Mark visited from card.** Open row → card → **Mark done** → card closes, row becomes dimmed "Visited" (or disappears when hide-visited is on), snackbar "<name> marked visited · Undo" (map.js:1800-1803).
4. **Star from card, repeatedly.** Each tap flips the label immediately and sends a write two frames later (map.js:1806-1845); each produces a new snackbar replacing the previous one.
5. **Offline star.** Same visuals as online; nothing tells the user it was not saved; reload or next sync reverts it (aap.js:56, 531, 604).

---

### 3. FAB radial menu (entry to Add spot and AI Assist)

| Element | Action | Result | Code |
|---|---|---|---|
| Main FAB `#globalFloatingActionPlusButton` | Tap | Toggles `_fabMenuOpen`; satellites get `.fab-open`, cone glow shows, + rotates 45° (×); body gets `v6-fab-open` | aap.js:1201-1216, ui_v6.js:783-786 |
| Any tap outside FAB group | Capture-phase click | Menu closes | aap.js:1254-1261 |
| Satellite 1 "Directions" (route icon) | Tap | Closes menu, `v6OpenRouteSheet()` | index.html:1286-1289 |
| Satellite 2 "Add spot manually" (pencil) | Tap | Closes menu, `toggleQuickAddModal(true)` | index.html:1292-1295, aap.js:838 |
| Satellite 3 "AI Assist" (wand) | Tap | Closes menu, `openAIAssistNotepad()` | index.html:1298-1301, aap.js:864 |
| FAB while drawers open | — | Suppressed via `.fab-drawer-suppressed` (weather, filter, currency) | aap.js:1228-1251, style.css:910 |
| FAB while spot card open | — | Hidden | map.js:1701 |
| FAB in trip focus | — | Hidden | style.css:3051 |

Accessibility: satellites have `aria-label`; the main FAB has **no** `aria-label` and no `aria-expanded` (index.html:1304-1308). Collapsed satellites are only `opacity:0; pointer-events:none` (style.css:859-860), not `visibility:hidden`, so they stay in the keyboard tab order while invisible.

---

### 4. Add spot manually (`#quickAddModal`)

**Purpose:** save a spot from a link without AI. **Entry:** FAB satellite 2 (index.html:1292-1293). **Markup:** index.html:1310-1356. **Submit:** aap.js:607-646. **Server:** `append_new_spot` google_sheet_appscript.gs.txt:604-665.

#### 4.1 Fields

| Field | Element | Required | Sent as | Server default / processing | Code |
|---|---|---|---|---|---|
| Reference Link | `input#new-url type=url` placeholder instagram | One of the two links | `instagram_url` | as is | index.html:1323, aap.js:608, 630; gs:646 |
| Maps Link | `input#new-maps-url type=url` | One of the two links | `maps_url` | `https://` prefixed if missing; lat/lon extracted only from `@lat,lng` or `?q=lat,lng` long links; **stored under key `maps_url` which never matches the normalised header `mapsurl`** | index.html:1327, aap.js:609, 631; gs:623-633, 647, 844 |
| City | `input#new-city` free text | No | `city` | `Global` | index.html:1332, aap.js:627; gs:637 |
| Category | `input#new-category` free text | No | `category` | `General` | index.html:1336, aap.js:629; gs:639 |
| Spot Name | `input#new-keyword` | **Yes** | `spot_name` | `Unnamed` | index.html:1341, aap.js:616, 628 |
| Notes | `textarea#new-notes` | No | `notes` | "" | index.html:1345, aap.js:632 |
| Prioritize? | `button#form-priority-btn` toggles Normal ↔ Starred | No | `priority` | `Normal` | index.html:1349, aap.js:1263-1272, 633 |
| (implicit) | — | — | `deviceMeta` | history row | aap.js:634 |
| Server-set | — | — | — | id = max+1, status Pending, long description / hours / booking "N/A", lat/lng "0" if not extracted | gs:605-652 |

#### 4.2 Controls and outcomes

| Element | Action | Result | Code |
|---|---|---|---|
| × (top right) | Tap | Hides modal; typed values kept in the inputs (memory only) | index.html:1317, aap.js:838 |
| Backdrop | Tap | Nothing (no handler) | index.html:1310 |
| Escape key | — | Nothing — the only Escape handlers are for dialogs, hub, spots/route sheets and a calendar (ui_v6.js:591, 670; aap.js:4652) | — |
| Prioritize | Tap | Label "★ Starred" amber / "Normal" | aap.js:1263-1272 |
| **Save** with no name | Tap | Dialog "Add a name — Give this spot a name so you can find it later." | aap.js:616 |
| **Save** with no link | Tap | Dialog "Add a link — Paste a reference link (Instagram, website) or a Google Maps link." | aap.js:617 |
| **Save** valid | Tap | Button → spinner "Saving to database...", disabled; POST no-cors | aap.js:619-636 |
| Success (= request did not throw) | — | Clears 6 fields (not priority), closes modal, `syncData(true)` after 1 s; no success toast | aap.js:637-643 |
| Network failure | — | Dialog "Couldn't save the spot — The connection timed out. Check your internet and try again." (error tone); fields kept | aap.js:644 |
| Finally | — | Button restored "Save", enabled | aap.js:645 |

#### 4.3 Validation gaps / edge cases

- Name check is `!keyword` (no trim): "   " passes (aap.js:616).
- `type=url` inputs are not in a `<form>`, so browser URL validation never runs; any text is sent (index.html:1323-1327).
- No link-type detection on the client: an Instagram link in "Maps Link" or a Maps link in "Reference Link" is accepted; only long Maps links yield coordinates (gs:898-913). Short `maps.app.goo.gl` links and Instagram links → spot lands in "No location yet".
- City is free text: "paris" ≠ "Paris" for the exact-match city filter (aap.js:6340) — creates a new city.
- No duplicate check client- or server-side; duplicates are only folded visually later if same name + coords within 400 m (spots_v6.js:89).
- `formPriorityState` is not reset after a successful save (aap.js:637-643, 190) — the next spot is starred too if the toggle was left on.
- no-cors → a server-side error (missing `mastervault` tab, exception) still looks like success (aap.js:623-643; gs:450-452, 835).
- ID generation has no lock → two simultaneous adds can get the same id (gs:605-616).
- Accessibility: `<label>`s have no `for` (index.html:1322, 1326, 1331, 1335, 1340, 1344); close button has no `aria-label` (index.html:1317); priority toggle has no `aria-pressed`; modal has no `role=dialog` / focus management.

#### 4.4 Flows — Add spot

1. **Happy path.** + → pencil → paste Instagram link, type name "Café Kitsuné", city "Paris", category "Food" → **Save** → spinner → modal closes → after ~1 s sync → the row appears in the list (aap.js:619-643, 538).
2. **Missing name.** **Save** → dialog "Add a name" (aap.js:616).
3. **Missing link.** **Save** → dialog "Add a link" (aap.js:617).
4. **Long Maps link.** `https://www.google.com/maps/place/...@48.86,2.33,...` → server extracts coordinates (gs:902-906) → row has distance/area. The Maps link itself is not saved in the sheet (Issue E-1).
5. **Short Maps link.** `maps.app.goo.gl/…` → no coordinates → row in "No location yet" with amber "No location" (gs:898-913, spots_v6.js:139, 266).
6. **Offline.** **Save** → error dialog, fields kept, retry by tapping Save again (aap.js:644).
7. **Close and reopen.** × keeps values; reopening shows them (aap.js:838). Reload loses them.

---

### 5. AI Assist Smart Entry (`#aiAssistNotepadModal`)

**Purpose:** paste free text / links; Gemini extracts one or many spots and writes them to the sheet. **Entry:** FAB satellite 3 (index.html:1298-1299). **Client:** aap.js:840-1190 (`ai_assist.js` is not used). **Server:** `ai_assist_process` → `aiAssistProcessWithGemini` (gs.txt:722-735, ai_assist_backend.gs:182-203) using `gemini-2.5-flash` (ai_assist_backend.gs:26); `ai_assist_write` (gs.txt:740-808).

#### 5.1 Panels (state machine, aap.js:1011-1034)

| Panel | Shown when | Close (×) | Backdrop | `_aiAssistIsProcessing` |
|---|---|---|---|---|
| Form | Open, after error→reopen | Visible | Closes | false |
| Progress | Step 1–3 running, and also used for Success | Hidden | Blocked | true (false after success, aap.js:1116) |
| Error | Any failure | Visible | Closes | false |

#### 5.2 Controls

| Element | Action | Result | Code |
|---|---|---|---|
| Open | FAB satellite | Restores draft from `ai_assist_notepad_draft`, hides banner, sets Submit enabled/disabled, shows Form, focuses textarea after 120 ms | aap.js:864-881 |
| Textarea | Type / paste | Draft saved on every input; Submit at 45 % opacity + `pointer-events:none` while empty | aap.js:1157-1172, index.html:1405-1409 |
| **Submit** empty (e.g. via keyboard) | Activate | Red banner "⚠ Please paste or type some travel data before submitting" | aap.js:894-899 |
| **Submit** | Tap | Clears previous result, starts Step 1 | aap.js:900-902 |
| × / backdrop | Tap | Ignored while processing; otherwise hides modal, clears retry + parsed data; draft kept | aap.js:883-891, index.html:1366-1371 |
| **Cancel** (progress panel, since 17 Dec 2026) | Tap, or phone Back | Shown during Steps 1–2 (hidden during the Step 3 save). Aborts the request (`AbortController`), returns to the form with the text kept, banner "Stopped. Your text is still here." After 20 s the sub-line reads "Still working. This can take up to a minute."; at 60 s the request stops with "This is taking too long" (+ Retry). Offline at Submit → banner "You're offline…" and no request. | aap.js `_aiAssistCancel`, `_aiAssistArm`; index.html `#aiAssistCancelBtn` |
| **Retry** (error panel) | Tap | Re-runs the failed step (Step 1 or Step 3 only) | aap.js:1002-1007, 920, 941, 970, 988 |
| **Close** (error panel) | Tap | Same as × | index.html:1510 |

#### 5.3 Processing steps

| Step | UI | Request | Outcome | Code |
|---|---|---|---|---|
| 1 "Sending to AI..." / "Gemini is analysing your travel data" | Dot 1 active | `POST {action:'ai_assist_process', input}` (`mode:'cors'`) | `result:'success'` → `data` array kept in memory | aap.js:907-931 |
| 2 "Response received" | Dot 2 active, sub "N spots extracted — verifying data structure…" | none (900 ms cosmetic delay) | → Step 3 | aap.js:932-938 |
| 3 "Saving to database..." | Dot 3 active | `POST {action:'ai_assist_write', data}` | server appends one row per item, returns `newIds`, `count` | aap.js:957-966, gs.txt:749-807 |
| Success | Green check, "Spot added!" / "N spots added!", "Saved to Database (Row #id)" / "(IDs #a–#b)"; × re-enabled | — | Draft removed; user closes manually | aap.js:981-985, 1075-1119 |

There is **no review / edit / accept step**: whatever Gemini returns is written immediately (aap.js:938). The list is **not** refreshed after success (no `syncData` in aap.js:981-985).

#### 5.4 Errors

| Situation | Panel title | Detail shown | Retry | Code |
|---|---|---|---|---|
| Server returns `result:'error'` at Step 1 (empty input, missing API key, Gemini HTTP error, block, unparsable JSON, empty array) | "AI Processing Failed" | Server text, e.g. "Gemini rate limit or quota exceeded. … try switching to gemini-1.5-flash in AI_ASSIST_CONFIG." or "Could not parse Gemini output as JSON. Raw: …" | Step 1 | aap.js:919-928; ai_assist_backend.gs:184-196, 252-344, 513-538 |
| 429 rate limit | same | as above (developer advice shown to user); no client back-off | Step 1 immediately | ai_assist_backend.gs:312-318 |
| Fetch throws with message matching network/timeout/connect/fetch | "No Response from Server" | "No server connection. Check your internet and try again." | Step 1 | aap.js:940-951 |
| Other throw (e.g. HTML error page → JSON SyntaxError; Safari's "Load failed") | "Connection Error" | "A server error occurred: <raw message>" | Step 1 | aap.js:942-950 |
| Step 3 `result:'error'` | "Save Error" | server text or "AI processed your data but saving failed. Your result is saved. Tap Retry…" | Step 3 only (no Gemini re-call) | aap.js:968-978 |
| Step 3 throw | "Database Error" | "Failed to write to the sheet: <msg>. Your AI result is preserved — tap Retry…" | Step 3 only | aap.js:987-997 |
| Offline | One of the two throw rows above (no `navigator.onLine` pre-check) | | | aap.js:911-952 |
| Request hangs | Progress panel forever; × hidden, backdrop blocked — no timeout / AbortController | none | — | aap.js:912-916, 1027-1028, 885 |

#### 5.5 Edge cases

- Multi-spot input: the prompt asks for one object per place (ai_assist_backend.gs:425-430); success copy handles plural (aap.js:1078-1086).
- Very long input: no client length limit; Gemini output capped at 8192 tokens (ai_assist_backend.gs:272) → many spots can truncate JSON → "Could not parse Gemini output" error.
- Duplicates: no check against existing `travelSpots` or the sheet (gs.txt:749-801); a Step 3 retry after a lost response writes the same spots twice.
- Closing after a Step 3 failure clears `_aiAssistParsedData` (aap.js:890) despite the copy "Your result is saved"; resubmitting calls Gemini again (draft still there).
- IDs in `ai_assist_write` are read from column A (gs.txt:757) while `append_new_spot` uses the mapped `id` column (gs.txt:608-609); no lock in either.
- Accessibility: modal has no `role=dialog`/`aria-modal`, no focus trap, no Escape; × has no `aria-label` (index.html:1366-1392); Submit is "disabled" only visually (`pointer-events:none`, aap.js:1170-1171), so keyboard users can still trigger it; progress/success text is not in a live region.

#### 5.6 Flows — AI Assist

1. **Happy path, one spot.** + → wand → paste "Cute café near Shinjuku station, Tokyo…" → **Submit** → "Sending to AI..." → "1 spot extracted — verifying…" → "Saving to database..." → "Spot added! Saved to Database (Row #812)" → × (aap.js:907-985). Spot appears only after the next sync (pull to refresh / reload).
2. **Several spots.** Paste a reel link listing 5 restaurants → "5 spots added! (IDs #813–#817)" (aap.js:1084-1086).
3. **Draft survives.** Type half a note, close, reopen next day → text restored (aap.js:871, 1160).
4. **Gemini failure → retry.** Error "AI Processing Failed" + server reason → **Retry** → Step 1 again (aap.js:919-928, 1002-1007).
5. **Sheet failure → retry.** "Save Error" → **Retry** → Step 3 only with the same data (aap.js:968-978).
6. **Offline.** **Submit** → progress → error "No Response from Server" (Chrome) or "Connection Error … Load failed" (Safari) → **Retry** or **Close**.
7. **Cancel.** Not possible once Step 1 starts; × reappears only on error or success (aap.js:1027-1032, 1116-1118).

---

### 6. Issues

Severity: **High** = data loss or user stuck; **Med** = wrong result or misleading feedback in a common flow; **Low** = polish, edge case, a11y, maintainability.

| # | Sev | Issue | Evidence |
|---|---|---|---|
| E-1 | High | **Manual add drops the Maps link.** Server writes it under key `maps_url`, but header keys are normalised by stripping `_` (`mapsurl`), so the value never lands in a column (`parsed_query` too). Coordinates are still extracted from long links. Verified in the repo copy of the script; whether the deployed script matches is Unverified. | google_sheet_appscript.gs.txt:647, 651, 654-657, 844; compare AI path gs:780, 784 |
| E-2 | High | **Star / visited changes can be silently lost.** `no-cors` POST, empty `catch`, no offline queue, `compass_cache` not updated. Offline change → gone after reload; a failed server write → reverted by the next sync. The Undo snackbar implies success. ✅ **Fixed 21 Dec 2026, batch 21** (UX-E-31): one-tap Mark visited check on list rows, with Undo. ✅ **Fixed 23 Dec 2026, batch 33** (UX-E-01): star/visited writes queued with row state "Syncing / Will sync when online / Not saved" and Retry. ✅ **Fixed 23 Dec 2026, batch 34** (UX-E-01): failed changes also offer "Undo change" (back to the last confirmed value). | aap.js:599-604, 531, 56; sw.js:107-113; spots_v6.js:322-327 |
| E-3 | High | **AI Assist can trap the user.** No fetch timeout/AbortController; during Steps 1–3 the × is hidden and the backdrop is blocked, so a hung request (Apps Script can run up to minutes, flaky mobile network) leaves a full-screen modal with no exit except reloading. ✅ **Fixed 17 Dec 2026** (see `UX_CHANGELOG.md`). | aap.js:885, 912-916, 961-965, 1025-1028 |
| E-4 | Med | **Empty library shows an endless spinner.** `travelSpots` empty → "Loading your spots…" forever (new user, first launch offline, server returns `[]`). The "No saved spots yet — Use +…" state is unreachable. ✅ **Fixed 17 Dec 2026, batch 2** (see `UX_CHANGELOG.md`). ✅ **Fixed 21 Dec 2026, batch 21** (UX-E-05): after an add the list refreshes right away (no fixed 1 s delay). | spots_v6.js:202, 220-221; aap.js:529, 566-567 |
| E-5 | Med | **AI-added spots don't appear until a manual sync.** Success path never calls `syncData`, unlike manual add. ◐ **Part fixed 18 Dec 2026, batch 11** (UX-E-34): "Newest first" sort and a "New" pill make new and AI-added spots easy to find; the sync timing itself is unchanged. ✅ **Fixed 21 Dec 2026, batch 21** (UX-E-05): adds confirmed by name with Show; local row at once; AI success has "View in Saved spots" and refreshes the list. ✅ **Fixed 23 Dec 2026, batch 42** (UX-E-29): Add spot waits for the server's answer, keeps the form on failure with Try again, and queues offline adds as "Will add when online" rows sent once when back online. | aap.js:981-985 vs 643 |
| E-6 | Med | **No review before AI data is saved.** Gemini output (name, city, category, coordinates, hours, booking) is written straight to the shared sheet; only fix is editing the sheet. ✅ **Fixed 24 Dec 2026, batch 51** (UX-E-03): AI results are shown for review (switch, editable name/city, location, duplicate warning) and only "Add N spots" writes the kept ones. | aap.js:931-938, 957-966; gs.txt:749-801 |
| E-7 | Med | **AI retry can create duplicates.** If the Step 3 response is lost after the server appended rows, Retry appends them again; no idempotency key, no duplicate check. ◐ **Part fixed 23 Dec 2026, batch 41** (UX-E-26): timeout copy warns to check Saved spots first; a backend idempotency key is still needed. | aap.js:987-997; gs.txt:749-801 |
| E-8 | Med | **Status changes on a folded row look ignored.** Folding prefers starred, then not-visited representatives. Marking the representative visited (or unstarring it) makes its twin the representative on the next render, so the row stays "not visited"/starred. Only the representative's rowid is written. ✅ **Fixed 21 Dec 2026, batch 21** (UX-E-30): Add a spot warns "You already saved X" before a duplicate is created. ✅ **Fixed 23 Dec 2026, batch 40** (UX-E-16): "Saved 2 times · Show both" expands the folded saves in place; each save has its own Visited/Star, so a tap changes the row it sits on. ✅ **Fixed 24 Dec 2026, batch 51** (UX-E-30): AI Assist saves are duplicate-checked in the review step too. | spots_v6.js:89-90, 207, 302; map.js:1801 |
| E-9 | Med | **Non-Latin names fold together wrongly.** `norm()` removes every non `[a-z0-9]` character, so Japanese/Arabic/Cyrillic names (and emoji-only names) all get key `""`+city; any two of them within 400 m merge into one row "· 2 saves". ◐ **Part fixed 23 Dec 2026, batch 40** (UX-E-16): any fold can now be opened ("Show both") to see each save and its differences; the `norm()` rule for non-Latin names is unchanged. | spots_v6.js:36, 85, 89 |
| E-10 | Med | **Rapid star taps can end in the wrong server state.** No debounce; each tap sends an independent `no-cors` POST; arrival order is not guaranteed, so the sheet can end Starred while UI shows Normal (or vice versa). ✅ **Fixed 23 Dec 2026, batch 33** (UX-E-01): offline star/visited saved to cache + queue, sent on reconnect. | spots_v6.js:302; map.js:1806-1845; aap.js:600-603 |
| E-11 | Med | **City in Add spot is free text.** "paris" or "Paris " creates a separate city because the list filter is an exact match; no suggestions from existing cities. ✅ **Fixed 18 Dec 2026, batch 11** (UX-E-09): City/Category offer your existing values as chips; "paris" is saved as "Paris". | index.html:1332; aap.js:610, 627; aap.js:6340 |
| E-12 | Med | **Sync can revert a just-made change.** `syncData` replaces `travelSpots` wholesale; a star tapped while a sync is in flight (e.g. the 1 s post-add sync, pull-to-refresh) is overwritten by the older server copy until the next sync. ✅ **Fixed 23 Dec 2026, batch 33** (UX-E-01): one queued write per spot + action, last wins; queued values re-applied after a sync. | aap.js:527-531, 643, 302 |
| E-13 | Low | GPS turning on/off does not re-render the list; Smart order/distances/"Open now" stay stale until another trigger. The first live fix is ignored if < 200 m from the cached anchor. | map.js:770-789; aap.js:81-84, 94-108; spots_v6.js:351-354 |
| E-14 | Low | Spot-card star label goes stale after snackbar Undo (closure `isStarredBool` not updated); next card tap re-sends the same value. ◐ **Part fixed 23 Dec 2026, batch 37** (UX-E-15): Undo goes through the one undo service (history, 8 s); stale star label not re-checked. | map.js:1806-1809; spots_v6.js:326 |
| E-15 | Low | Add-spot "Prioritize" stays on "Starred" for the next spot (not reset after save). ✅ **Fixed 23 Dec 2026, batch 41** (UX-E-25): "Star this spot" switch resets to off after every save. | aap.js:637-643, 1263-1272 |
| E-16 | Low | Add-spot validation: name not trimmed (spaces pass); URL fields not validated (no `<form>`); any network error is described as "connection timed out"; server errors invisible due to `no-cors`. ✅ **Fixed 18 Dec 2026, batch 11** (UX-E-07): name trimmed (spaces rejected), links checked and normalised, errors inline under the field instead of dialogs. | aap.js:616-617, 623-644; index.html:1320-1353 |
| E-17 | Low | Short Maps links (`maps.app.goo.gl`) and Instagram-only adds get no coordinates → "No location yet"; nothing tells the user at save time. ✅ **Fixed 18 Dec 2026, batch 5** (UX-E-08): the Maps link field warns about short links and links without a position at entry time. | gs.txt:898-913; spots_v6.js:139, 266 |
| E-18 | Low | Spot card distance pill: list passes "No location", map.js checks for "Missing Location", so amber styling never applies; when GPS is off or > 50 km an empty pill is rendered. | spots_v6.js:308; map.js:1730-1736 |
| E-19 | Low | By-category sort calls `a.s.spot_name.localeCompare` without `String()` — a non-string name (e.g. a numeric cell) would throw and blank the list. A–Z sort guards this. Unverified whether the API ever returns non-string names. | spots_v6.js:173 vs 177 |
| E-20 | Low | Day mode: hide-visited and starred-only still apply, so visited/non-starred stops vanish and remaining stops are renumbered 1..K (numbers differ from the trip tab). ✅ **Fixed 23 Dec 2026, batch 33** (UX-E-19): day plan shows every stop with plan numbers; "Plan order" label. | aap.js:6334-6339; spots_v6.js:230-233 |
| E-21 | Low | Chip counts ignore other active chips, and meta "N of T" uses the folded total — counts can disagree with what a second chip will show. | spots_v6.js:210-213, 280 |
| E-22 | Low | Area cluster cache is keyed only by rowids, so names/membership don't update after starring (density +3, notability +4) or coordinate fixes from a sync, until the sort is changed. | spots_v6.js:98-99, 103, 108, 140, 364 |
| E-23 | Low | AI errors show developer/raw text ("…switch to gemini-1.5-flash in AI_ASSIST_CONFIG", "GEMINI_API_KEY not found…", "Raw: {…", JSON SyntaxError); Safari's offline message "Load failed" is not recognised as a network error. ✅ **Fixed 18 Dec 2026, batch 4** (see `UX_CHANGELOG.md`). | aap.js:924-925, 942-950; ai_assist_backend.gs:255-256, 312-318, 519, 529 |
| E-24 | Low | AI copy says "Your result is saved", but closing the modal discards it (only the draft text remains). ✅ **Fixed 23 Dec 2026, batch 41** (UX-E-26): copy says only the text is saved; "Draft restored · Clear". | aap.js:975, 994, 889-890 |
| E-25 | Low | One shared snackbar: a second action (or "Filters cleared") replaces the first Undo; 5 s fixed timeout. ✅ **Fixed 23 Dec 2026, batch 37** (UX-E-15): one Undo service: a second action no longer replaces the first Undo; "N changes · Undo last" + Account › Recent changes. ✅ **Fixed 24 Dec 2026, batch 52** (UX-E-15): quick stars join one Undo ("3 starred · Undo all"), restored rows flash. | filter_v6.js:112-128 |
| E-26 | Low | Pull-to-refresh: touch only, no in-flight guard (parallel syncs), indicator collapses at once (no progress in the list), failure only changes hub text, non-array response is silent. ✅ **Fixed 23 Dec 2026, batch 33** (UX-E-18): Refresh button, "Release to refresh" at 70 px, spinner held until the result. | aap.js:277-312, 515-574 |
| E-27 | Low | Accessibility: row `aria-label` hides visited/distance/opening/booking info; main FAB has no label/`aria-expanded`; invisible satellites remain focusable; both modals lack `role=dialog`, focus trap and Escape; add-spot labels not associated; AI Submit only visually disabled; AI progress not announced. ✅ **Fixed 17–18 Dec 2026** (batch 3 + change 10): FAB label/state, inert satellites, and row labels now include visited, distance and opening info. ◐ **Part fixed 18 Dec 2026, batch 11** (UX-E-10): both add-sheet close buttons are neutral, 44 px hit area, labelled "Close". ✅ **Fixed 21 Dec 2026, batch 21** (UX-E-12): quick chips 44 px hit area, whole 40 px sort pill opens the picker. ✅ **Fixed 23 Dec 2026, batch 33** (UX-E-23): aria-disabled Submit, inline "Paste a link or describe a place first.". ✅ **Fixed 23 Dec 2026, batch 40** (UX-E-11): Add a spot and AI Assist are V6 sheets with dialog name, focus in and back to +, Escape/Back/drag/backdrop close. ◐ **Part fixed 23 Dec 2026, batch 41** (UX-E-25): the Add a spot star is a named role=switch; row labels and FAB name are other items. | spots_v6.js:270; index.html:1286-1308, 1310-1353, 1366-1420; style.css:859-860; aap.js:1170-1171 |
| E-28 | Low | Server history logs "Unknown Explorer" for status changes and adds — client never sends `user`. | aap.js:602, 625-635, 915, 964; gs.txt:455 |
| E-29 | Low | No locking on id generation; manual add uses the mapped `id` column, AI write uses column A — concurrent or mixed adds can collide. | gs.txt:605-616, 754-762 |
| E-30 | Low | Performance: each star tap rebuilds the whole list, all map markers and the itinerary dashboard; `areas()` is O(n²); hours parsed per row per render; no virtualisation. Fine at ~hundreds, Unverified at thousands. | aap.js:590-596; spots_v6.js:103, 112, 199-254, 210 |
| E-31 | Low | Dead code / confusion: `ai_assist.js` is an Apps Script file but precached by the SW; legacy `renderList`, `renderListAnimated`, `updateLiveDistancesUI` and the note long-press overlay are unreachable from the V6 list; `lastSig` unused. | sw.js:30; ai_assist.js:1-53; aap.js:219-269, 6375, 6449, 6604, 6698; spots_v6.js:51 |
| E-32 | Low | Deleting the trip referenced by the day filter also empties the city filter silently (already noted in BACKLOG). | aap.js:6285-6295; BACKLOG.md:125 |

---

### 7. Suggestions

1. **Make writes honest (E-2, E-10, E-12).** Switch status writes to `cors` with a JSON result (the server already returns `{result}`), keep a small pending-writes queue in localStorage (like the itinerary offline queue in BACKLOG.md:107), update `compass_cache` immediately, show "Saved / Saving / Offline" and only offer Undo after the local change; coalesce rapid taps per rowid (debounce ~400 ms, send last value). Merge pending writes on top of `syncData` results instead of overwriting.
2. **Fix the backend key (E-1).** Change `"maps_url"` → `"mapsurl"` and `"parsed_query"` → `"parsedquery"` in `append_new_spot`; add `LockService` around both id generators and use the same id column (E-29); send `user` from the client (E-28).
3. **Real empty and loading states (E-4).** Distinguish "loading" (sync in flight) from "no spots" and "couldn't load (offline, no cache)" with a Retry button.
4. **AI Assist safety (E-3, E-5, E-6, E-7, E-24).** Add an AbortController timeout (~60 s) and a Cancel button during processing; add a review step (editable cards: name, city from existing list, category, location found yes/no, Keep/Discard) before Step 3; send a client request id so the server can ignore repeated writes; call `syncData(true)` after success and offer "Show in list"; keep parsed results in localStorage until saved.
5. **Friendlier errors (E-16, E-23).** Map server/HTTP errors to user copy ("The AI is busy — try again in a minute" for 429), log raw text to console only; treat `TypeError` as network regardless of message; check `navigator.onLine` before submitting.
6. **Add-spot form polish (E-11, E-15, E-16, E-17).** Wrap in a `<form>` with `required`/URL validation, trim values, city `<datalist>` from existing cities (case-insensitive match), category suggestions from existing categories, detect link type on paste (Maps vs Instagram) and warn "No location will be found from this short link", reset the priority toggle, show a success toast, warn on likely duplicates (same normalised name + city).
7. **Folding correctness (E-8, E-9).** Apply status/priority to all twins of a folded row (or open a chooser); fall back to the raw lower-cased name when `norm()` returns an empty string.
8. **Re-render on GPS state change (E-13).** Call `renderList()` when `gpsStatusCachedBool` flips and on the first live fix.
9. **Card/list sync (E-14, E-18).** Re-open/refresh the card after Undo or read star state from `travelSpots` on each tap; align the "No location" string with map.js and hide the distance pill when empty.
10. **Day mode clarity (E-20).** In day mode ignore hide-visited/starred-only (or show visited stops dimmed) and keep the plan's stop numbers.
11. **Accessibility (E-27).** Include the sub-line in the row label (e.g. `aria-describedby` on the sub span), add `aria-label`/`aria-expanded` to the FAB and `visibility:hidden` to closed satellites, `role="dialog" aria-modal="true"` + focus trap + Escape on both modals, `for=` on labels, real `disabled` on AI Submit, `aria-live` on the AI progress title; let the snackbar persist while focused.
12. **Performance (E-30).** Update only the changed row on star/visited (and skip itinerary dashboard re-render when that tab is hidden); memoise parsed hours per spot; use `content-visibility:auto` on sections or windowing past ~500 rows.
13. **Clean-up (E-31).** Remove `./ai_assist.js` from `SHELL_ASSETS` and move the file out of the web root; delete legacy list renderer and note overlay code once V6 is final.


---

<a id="part-f"></a>
## Part F — Itinerary: trips, trip detail, stops, planning, re-plan, share/export, sync, reminders


**Scope:** the Itinerary tab: trips list, trip detail, day strip, agenda, stop sheet, add stop, share/export and sync. Also the trip form (create / re-plan / edit / duplicate / plan again), the planner engine (`planner_v6.js`), the legacy `itinerary.js` code that still runs (storage, banners, recalc undo, star, holiday, weather), "Open in trip" on the map, and itinerary reminders (`notification.js`).

**Method:** I only read the code. I did not run anything in a browser. Citations use `file:line`. Anything I could not trace end to end is marked **Unverified**.

**Override chain:** script order is `itinerary.js … itin_map_v6.js, planner_v6.js, itin_tab_v6.js, spots_v6.js, trip_form_v6.js`. Each `hook()` runs on DOMContentLoaded in that order and reassigns `window.*`. Bare-name calls in `itinerary.js` resolve to the latest global, so the last file to assign a function wins:

| Global | Final owner | Notes |
|---|---|---|
| `renderItineraryMasterDashboardWorkspace` | itin_tab_v6.js:1256 (`renderMaster`) | falls back to legacy for 0 trips (itin_tab_v6.js:272 → itinerary.js:1788) |
| `renderDetailViewTimeline` | itin_tab_v6.js:1257 (`render`) | planner_v6.js:1032 wrapper (`decorateTimeline`) is discarded; it also self-disables via `__v6ItinTab` (planner_v6.js:937) |
| `syncItineraryToCloud` | itin_tab_v6.js:1258 (`syncV6`) | legacy itinerary.js:508 is unused |
| `openItineraryCreationDrawerForm` | trip_form_v6.js:459 | the planner (planner_v6.js:1037) and itin_tab (itin_tab_v6.js:1305) wrappers are overwritten, so the legacy drawer `#itineraryCreationDrawerModal` is dead UI |
| `openEditItineraryModal` | trip_form_v6.js:460 | opens the V6 form in `replan` mode |
| `generateIntelligentItinerary` / `executeRecalculateEngine` | planner_v6.js:1011-1012 | `generateV6` can only be reached from the dead legacy drawer |
| `promptRecalculateItinerary` | planner_v6.js:1013 | |
| `_hasRecalculatableItems` | planner_v6.js:1021 (wraps itinerary.js:2417) | |
| `openItinDetailMenuDrawer` | trip_form_v6.js:474 (wraps itinerary.js:2453) | |
| `showFormErrorSpeechBubble` | trip_form_v6.js:466 | success messages become a toast |
| `showRecalcResultBubble` / `closeRecalcResultBubble` | itin_tab_v6.js:1282 / 1290 | |
| `promptDeleteItinerary` | itin_tab_v6.js:1291 | |
| `toggleActivityDoneState`, `removeActivity*`, `swapActivityInTimeline`, `openInlineUnscheduledSpotDrawer` | itin_tab_v6.js:1259-1262 | |
| `loadUserItineraries` | itin_tab_v6.js:1317 (wraps itinerary.js:426) | adds the `mergeAfterLoad` step |

---

### 0. Data model and storage

| Item | Where | Notes |
|---|---|---|
| `savedItineraries` (array of trips) | itinerary.js:72-91 | Initialised at parse time from `compass_itins_<user>`. Falls back to legacy `compass_saved_itineraries` (filtered by `user`). |
| Per-user key `compass_itins_<user>` | itinerary.js:26-30 | Each write also mirrors to `compass_saved_itineraries` (itinerary.js:61-65). |
| Load sync state `compass_itin_sync_<user>` | itinerary.js:33-55 | `pending / syncing / done / error`. Only drives the 0-trip empty state (itinerary.js:1810-1841). |
| Offline queue `v6_itin_pending_<user>` | itin_tab_v6.js:110-112 | `{id: 'save' or 'delete'}` |
| Starred-only filter `compass_itin_starred_only` | itinerary.js:110, 1782-1786 | |
| City filter `compass_active_cities` (global, shared with map) | itin_tab_v6.js:315; aap.js:1503 | |
| Map day filter `compass_itinerary_filter` = `{itineraryId, dayIndex}` | aap.js:1495-1496 | Keyed by day **index**, not date. |
| Plan-notes open state `sessionStorage.v6_plan_notes_open` | planner_v6.js:985, 996 | |

**Trip object:**
- `id` is `Date.now()` as a string (trip_form_v6.js:381).
- Other fields: `title, city, user, starred, updatedAt` (set by syncV6, itin_tab_v6.js:135), `config {dates, categories, meals, pacing, start, end, base{label,lat,lon,source,input}, engine}` (trip_form_v6.js:366-367), and `_planNotes {trip[], days{date:[]}, dayTrips[], base, placed}` (planner_v6.js:537).
- Recalc state: `_preRecalcSnapshot, _recalcBaseSnapshot, _pendingSuggestedDays, _suggestedBanner, _recalcMoveGuidance`.
- `days[] = {date, timeline[], name?, note?, isDayTrip?, isSuggested?}`.

**Stop (timeline item):**
- A copy of the sheet row plus: `sch_start, sch_end` (minutes from midnight; can be over 1440 for late windows), `logicDur, isDone, isSkipped, isAnchored`.
- User fields: `_pinned, _bookedTime, _ticketCode, _ticketUrl, _note, _price, _priceCur`.
- Planner fields: `_meal, _reason, _travelMin, _travelMode, _warn` (computed), `_planner`.

**Hydration:** on every render, empty descriptive fields are filled in from the live sheet row with the same `rowid` (`hydrateAll`, itin_tab_v6.js:65-71). `hydrate()` overwrites `spot_name, category, …, lat/lng` from the live row for display (itin_tab_v6.js:59-64). The cloud payload drops the heavy text fields (itin_tab_v6.js:99-107).

---

### 1. Screen: Trips list (`#itineraryMasterListView`)

**Purpose:** see every trip, grouped by status, and open one.
**Entry points:** the Itinerary tab; back arrow from a trip (`closeItineraryDetailView`, itinerary.js:2402); after delete (itin_tab_v6.js:1300).
**Renderer:** `renderMaster` (itin_tab_v6.js:270-323). With 0 trips it delegates to the legacy renderer (itin_tab_v6.js:272).

#### 1.1 States

| State | Condition | What shows | Code |
|---|---|---|---|
| 0 trips, loading | sync state `syncing` or `pending` | Landing card "Plan your first trip", **New Itinerary disabled**, "Fetching saved data…" | itinerary.js:1812-1824; index.html:855-891 |
| 0 trips, load error | sync state `error` | Create button **disabled**, "Failed to load. Tap to retry" → `retryItinerarySync` | itinerary.js:1825-1836, 496-499 |
| 0 trips, confirmed empty | `done`, or no user | Create button enabled | itinerary.js:1837-1841, 45 |
| All trips hidden by filter | `vis.length === 0` | Empty card "No starred trips" or "No trips in this city" + **Show all trips** | itin_tab_v6.js:293-296 |
| Some trips hidden | `hidden && vis.length` | Note "N trips hidden by the Starred filter / the city filter" + **Show all** | itin_tab_v6.js:297-298 |
| Pending changes | queue not empty | Header line "N changes waiting to sync" | itin_tab_v6.js:119-121 |
| Normal | — | Sections **Happening now**, **Upcoming**, **Past · N** (first 2 past trips, then "Show N more") | itin_tab_v6.js:299-305 |

Sorting: starred trips first in every group (itin_tab_v6.js:286). Then now = earliest start first, upcoming = soonest first (no dates sorts last), past = most recently ended first (itin_tab_v6.js:287-289).

#### 1.2 Trip status (`tripInfo`, itin_tab_v6.js:79-94)
- Real days are days that are not suggested and have a date. They are sorted by date.
- `upcoming` if there are no dates or today < first day. `past` if today > last day. Otherwise `now`. Gap days count as `now` (non-sequential trips).
- `next` (for `now` trips):
  - First choice: the first not-done stop today whose `sch_end` > now.
  - Otherwise: the first not-done stop on a later day.
  - Skipped stops are **not** excluded (see I-14).
- `dayNo` = index of the first day ≥ today, plus 1. On a gap day this shows the *next* day's number.

#### 1.3 Trip card (`card`, itin_tab_v6.js:324-345)

| Element | Action | Result | Code |
|---|---|---|---|
| Card (role=button, tabindex 0) | Tap / Enter / Space | `openItineraryDetailView(id)` | itin_tab_v6.js:318, 320 |
| Badge | — | now: "Day N of M"; upcoming: "Tomorrow", "in N days" or "No dates"; past: "Ended 3 Dec" | itin_tab_v6.js:327-329 |
| Subline | — | city · date range · N days · "from <base>" if a base is set | itin_tab_v6.js:330, 340 |
| "Up next" line (now) | — | "Up next · **Name** · [Wed] 14:30", or "All of today's stops are done" | itin_tab_v6.js:332-335 |
| Progress bar + "x of y done" | — | Percent of done stops (skipped stops count in the total) | itin_tab_v6.js:325, 342-343 |
| Star button | Tap | `toggleItineraryStar` → sync, then animated FLIP re-sort (burst, then slide) | itin_tab_v6.js:312; itinerary.js:1661-1761 |
| Weather (now/upcoming within 6 days) | — | "☁ 12–18° · rain", filled in asynchronously | itin_tab_v6.js:346-360 |
| **Plan again** (past only) | Tap | `v6TripPlanAgain(id)` → trip form in `again` mode | itin_tab_v6.js:316, 343; trip_form_v6.js:461 |
| Show N more / Show fewer | Tap | Toggles `pastOpen` (memory only) | itin_tab_v6.js:304, 313 |
| Show all (starred) | Tap | `setItinFilterState(false)` | itin_tab_v6.js:314 |
| Show all (city) | Tap | Clears the **global** city filter (map too) and re-renders | itin_tab_v6.js:315 |
| **New trip** (header) | Tap | V6 trip form | index.html:846; trip_form_v6.js:459 |

---

### 2. Screen: Trip detail (`#itineraryDetailView`)

**Entry points:**
- Trip card.
- After create, re-plan, duplicate or save-a-copy (trip_form_v6.js:377, 385, 451; itin_tab_v6.js:1230).
- Map day sheet "Open in trip" (itin_map_v6.js:536 → itin_tab_v6.js:602-607).

**Open:** `openItineraryDetailView` (itinerary.js:2382-2400) sets `activeItineraryId` and lands on the first real day dated today or later, else Day 1. A wrapper resets `overviewFor` and toggles **trip focus mode**: `body.v6-trip-focus` hides the global search, map chips and FAB (itin_tab_v6.js:1267-1276).

**Header (index.html:902-909):**

| Element | Action | Result | Code |
|---|---|---|---|
| ← Back to trips | Tap | `closeItineraryDetailView` → list | index.html:904; itinerary.js:2402 |
| Title / subline | — | Title; "City · range · [Saving… / Offline · will sync / Saved]" | itin_tab_v6.js:389-390, 365-368, 123-130 |
| ☆ Star | Tap | Toggle star; updates only the header icon while in detail | index.html:906; itinerary.js:1671-1676 |
| ⋯ Trip actions | Tap | Opens `#itinDetailMenuDrawer` (§6) | index.html:907 |

**Auto refresh:** every 60 s while the tab is Itinerary, the detail view is open, no sheet is open and nothing is being dragged (itin_tab_v6.js:1344-1346).
**Scroll:** if the same trip and day are re-rendered, scroll position is kept. Otherwise the view scrolls to the now / next / overdue / first-undone stop (itin_tab_v6.js:395-397, 490-494).

#### 2.1 Day strip (`#v6DayStrip`, `renderStrip` itin_tab_v6.js:530-548)

| Element | Action | Result | Code |
|---|---|---|---|
| **All days** chip | Tap | `overviewFor = trip id` → overview (§2.3) | itin_tab_v6.js:534, 543 |
| Day chip "Day N" / "Extra" | Tap | Select day, leave overview, render | itin_tab_v6.js:536-539, 545 |
| — sub-label | — | Day name (first 14 chars), "Today", or "Wed 3" | itin_tab_v6.js:539 |
| — ✓ | — | Shown when every stop is done or skipped | itin_tab_v6.js:537 |
| — classes | — | `is-today`, `is-extra` (suggested), `is-trip` (day trip) | itin_tab_v6.js:538 |
| **+ Day** chip | Tap | Add-day sheet (§5.1) | itin_tab_v6.js:540, 544 |
| ARIA | — | `role=tablist` with `role=tab` and `aria-selected`. There is no arrow-key navigation between tabs. | index.html:909; itin_tab_v6.js:534-538 |

The active chip scrolls into view (itin_tab_v6.js:547).

#### 2.2 Day view (`render`, itin_tab_v6.js:381-495)

Top area, in order:
1. **Recalc move-guidance banner** (when `_recalcMoveGuidance` is set and the day is not suggested) (itin_tab_v6.js:407).
2. **Suggested extra days banner** (itin_tab_v6.js:408).
3. **Public-holiday banner** (async, itinerary.js:2071-2106).
4. Banner copy is converted to sentence case (itin_tab_v6.js:497-501).

**Summary chips:**

| Chip | Content | Code |
|---|---|---|
| Stops | "N stops · x done" (skipped stops excluded) | itin_tab_v6.js:420 |
| Time span | First start – last end. Uses T[0] even if it is skipped. | itin_tab_v6.js:421 |
| Walking | "🚶 x km" when ≥ 0.3 km (walking legs only) | itin_tab_v6.js:414, 422 |
| Cost | "≈ €45[+]" (meals excluded). Tap → toast explaining the estimate. FX to home currency fills in asynchronously. | itin_tab_v6.js:423, 686, 523-529, 202-214 |
| Weather | `#detailDayWeatherBadge`. If the date has no forecast, it falls back to the forecast at the same day index. | itin_tab_v6.js:424, 434; itinerary.js:2146-2151 |
| Day note | Button with the note text → day options with the note focused | itin_tab_v6.js:426, 684 |

**Day action row:**

| Button | Enabled when | Result | Code |
|---|---|---|---|
| **Map** | any stop has coordinates | Sets the map day filter for this trip/day, switches to the Map tab, auto-fits after 450 ms | itin_tab_v6.js:428, 595-601 |
| **Route** | any stop is not done or skipped | Opens Google Maps directions (§8.1) | itin_tab_v6.js:429, 1058-1078 |
| **Add** | always | Add-stop picker (§4) | itin_tab_v6.js:430, 946 |
| **⋯** (Day options) | always | Day options sheet (§5.2) | itin_tab_v6.js:431, 636 |

**Plan notes card** "How this day was planned": collapsible. Shows day notes, trip notes and day trips with **Add as day** (planner_v6.js:978-999).

**Empty day:** "No stops planned" (or "Nothing fits this extra day") + **Add a stop** (itin_tab_v6.js:439-442).
**Trip with no days:** "This trip has no days" (itin_tab_v6.js:399).

**Agenda (`<ol class="v6-ag">`):**

*Travel leg row before each stop (except skipped stops):*
- Icon: walk / transit / car.
- Text: "12 min walk", " from your base" on the first stop, "· 40 min free" when the gap is ≥ 25 min, "· tight" in a warning style when the gap is shorter than the travel time (itin_tab_v6.js:448-455).
- When either end has no coordinates, `travel()` returns `mode:'unknown'`, 15 min (planner_v6.js:58). The UI then shows "15 min by train or car" (I-22).

*Stop row:*

| Element | Action | Result | Code |
|---|---|---|---|
| Time column | — | Start time + duration | itin_tab_v6.js:469 |
| ✓ check | Tap | Toggle done (undoable, **not** re-timed) | itin_tab_v6.js:470, 703-707 |
| Main area (role=button) | Tap / Enter / Space | Stop sheet (§3) | itin_tab_v6.js:471, 487 |
| Name / category / why | — | 🍴 icon for meals. Shows the warning text if there is one, else the planner's reason (travel part removed). | itin_tab_v6.js:457-458, 472-474, 369 |
| Tags | — | Skipped / Now / Up next / Overdue, 🔒 Booked / Fixed, 🎟 Ticket, Note, "≈ €12" or "Free", ★ | itin_tab_v6.js:460-467 |
| Grip (not on done stops) | Pointer-drag / ↑↓ keys | Reorder (§2.4) | itin_tab_v6.js:477, 710-761 |
| Footer **Add a stop** | Tap | Add-stop picker | itin_tab_v6.js:482-484 |

**Stop states** (`stopState`, itin_tab_v6.js:370-379):

| State | Rule |
|---|---|
| skipped | `isSkipped` (checked first) |
| done | `isDone` |
| missed | the day's date is before today |
| (plain) | a future day |
| now | today and `sch_start ≤ now < sch_end` |
| overdue | today and `now ≥ sch_end` |
| next | today and this is the first stop that is not done, not skipped and has `sch_end > now` |

Times are compared against `nowMin()` (0–1439). Stops after midnight (`sch_start ≥ 1440`) on an overnight window never become "now" (see I-09).

**Warnings (computed on render, nothing is moved):** `retimeWarnOnly` (itin_tab_v6.js:503-522) runs `retime` on a copy with every stop pinned, then adds:
- "Open 10:00–18:00 — outside this time"
- "Closed on Mondays"
- "Not enough time to get here (N min short)"
- "Overlaps the stop before"
- "13:45 is late for breakfast"
- "Ends after your day (21:00)" (itin_tab_v6.js:236-254)

#### 2.3 "All days" overview (`renderOverview`, itin_tab_v6.js:560-594)
- Totals: days, stops, done, km on foot, and entry fees (only the **first** currency found, itin_tab_v6.js:566).
- "Staying at …" line.
- One row per real day: date, "Day N · name · day trip", "N stops · 09:00–19:30 · 2.4 km · ≈ €30 · x done", and the day note.
- Tap a row → that day (itin_tab_v6.js:685).
- Plan-notes card titled "How this trip was planned", with day trips (itin_tab_v6.js:587-591).
- Suggested days are excluded (itin_tab_v6.js:562).

#### 2.4 Reorder: drag and keyboard
1. Pointer-down on the grip. The row follows the pointer (`translateY`), the other rows shift by row height + 8 px, and the list auto-scrolls within 60 px of the edges (itin_tab_v6.js:721-744).
2. On release, if the position changed, `moveStop(from, to)` runs (itin_tab_v6.js:745-749).
3. Keyboard: ArrowUp / ArrowDown on the focused grip moves the stop one place (itin_tab_v6.js:713-718).
4. A stop cannot move above a done stop. The app shows the toast "Stops can't move before ones you've already done" (itin_tab_v6.js:755).
5. `mutate()` → `retime(day, firstStart)`. Non-fixed stops after the moved one get new times; pinned and booked stops keep theirs and may get warnings. Then save, sync, render, and a snackbar "X moved · times updated · N warnings" with **Undo** (itin_tab_v6.js:690-702, 757-760, 219-259).
6. After a keyboard move, the whole list is re-rendered and focus is lost (I-27).

---

### 3. Sheet: Stop sheet (`openStop`, itin_tab_v6.js:790-853)

**Container:** generic V6 sheet `#v6ItSheet` (`role=dialog`, `aria-modal`). Overlay tap, ✕ or Esc closes it. FABs are hidden while it is open (index.html:1154-1159; itin_tab_v6.js:767-783, 1334-1336). There is no focus trap and focus is not returned on close (I-27).
**Header:** warning (if any), "Category · Day N · 09:00–10:30", and the planner's reason.
**Identity:** actions find the current stop **by rowid** on the active day each time they run (itin_tab_v6.js:831-832). With duplicate rowids on one day, the first match always wins (I-20).

| Group | Element | Action | Result | Code |
|---|---|---|---|---|
| Quick | Directions | Tap | `handleAdaptiveDirectionClick`: opens `maps_url` or `?q=lat,lng`. **Does nothing** if the rowid is not in the sheet. | itin_tab_v6.js:857-861; aap.js:6410-6426 |
| Quick | Done / Not done | Tap | Close the sheet, toggle done (undo) | itin_tab_v6.js:863 |
| Quick | Star / Starred | Tap | `toggleItinerarySpotStar`: sets priority on the item and mirrors it to `travelSpots` and the sheet (no-cors POST) | itin_tab_v6.js:864; itinerary.js:3391-3438 |
| Quick | Details | Tap | Close the sheet → map spot card for the hydrated item | itin_tab_v6.js:862; itinerary.js:2337-2380 |
| Time | Starts (`type=time`, 5-min step) | Change | `setTime(start)` → sets **pinned + anchored**, keeps duration, moves the stop to its time order, re-times the day, undo; the sheet re-opens | itin_tab_v6.js:809, 837, 869-881, 894 |
| Time | Time there (15 min–5 h + current) | Change | `setTime(dur)` | itin_tab_v6.js:796, 810, 838 |
| Time | Keep this time (switch) | Tap | `_pinned` on/off, toast "Time kept at 10:30" / "Time can move again". Disabled for booked or done stops. **No undo**. | itin_tab_v6.js:811-812, 839, 882-887 |
| Booking | Booked for (time) | Change | Sets `_bookedTime` → `setTime` (fixed). Clearing it removes booked, pin and anchor (toast, no undo). | itin_tab_v6.js:816, 840, 888-893 |
| Booking | Confirmation code (≤ 60) | Change | Save `_ticketCode`, toast "Saved" | itin_tab_v6.js:817, 841-842 |
| Booking | Ticket link (≤ 500) | Change | Adds `https://` if missing, saves `_ticketUrl` | itin_tab_v6.js:818, 843 |
| Booking | Open ticket | Tap | New tab (`noopener`) | itin_tab_v6.js:819 |
| Booking | Note (≤ 500) | Change | `_note` | itin_tab_v6.js:820, 844 |
| Booking | Price per person | Change | `_price` (≥ 0, comma decimals allowed). `_priceCur` = currency from the notes text, else the day's main currency, else home currency, else EUR. The placeholder shows the price parsed from the notes. | itin_tab_v6.js:821, 845-851, 189-200 |
| Change | Swap for something similar (not on done stops) | Tap | Lists up to 3 spots: same city, not already in the trip, similar category, open for the whole slot, ≤ 3 km, near-duplicate names removed. **Swap** → replaces the stop keeping its time and meal role, undo. | itin_tab_v6.js:825, 1019-1053 |
| Change | Move to another day (chips) | Tap | Removes pin; booked stops stay anchored. Inserted at the best slot, both days re-timed, snack "moved to Day N · 14:00" + Undo. | itin_tab_v6.js:827, 895-908 |
| Change | Skip / Put back in the plan | Tap | Toggle `isSkipped` (greyed, kept in the list, ignored by recalc), re-time, undo | itin_tab_v6.js:828, 866 |
| Change | Remove from trip | Tap | Splice, re-time, undo | itin_tab_v6.js:829, 867 |

**Done stops:** Start, Length and Pin are disabled. Swap, Move and Skip are hidden (itin_tab_v6.js:809-828).

---

### 4. Sheet: Add a stop (`openAddStop`, itin_tab_v6.js:946-993)

**Entry points:** day "Add" button, empty-day CTA, agenda footer, Trip actions → Add a stop (index.html:2080), and the legacy `openInlineUnscheduledSpotDrawer` (itin_tab_v6.js:1261).

**Contents:**
- Title "Add to Day N · Wed 3".
- Search field (autofocus): matches name, category or keywords.
- Hint: "Sorted by distance from this day's stops…".

**List rules:**
- Only spots with `s.city === trip.city`, sorted by distance from the day's centroid (or the base). The first 60 rows are shown (itin_tab_v6.js:952-962).
- Each row shows opening hours for that weekday, or "Closed Monday" with a 🌙 icon.
- Spots already anywhere in the trip are disabled: "already on Day N".

**Tap a row** → `addToDay`:
1. Build a new item with the category's default duration (`newItemFrom`, itin_tab_v6.js:928-935).
2. `bestSlot` scores every position after the last done stop: warnings ×1000 + travel ×2 + end ×0.2 (itin_tab_v6.js:911-927).
3. Insert, re-time, save, close the sheet, render.
4. Snack "X added to Day N at 15:20 · <warning>" + Undo (itin_tab_v6.js:979-993).

**Empty result:** "No saved spots match." (itin_tab_v6.js:962).

#### 4.1 From the map spot card: "Add to trip"
- Button `#trayAddTripBtn` is injected into the V6 spot bar (itin_tab_v6.js:1327-1333).
- `addFromMap` (itin_tab_v6.js:996-1012):
  - Candidate trips: not past, and same city as the spot.
  - If there are none: dialog "No trip for this city yet".
  - Otherwise: one chip group per trip with each non-suggested day. All chips are disabled if the spot is already in that trip ("Already on Day N").
- Tap → `addToDay(…, fromMap=true)`. The day tracker is not changed and the view is not re-rendered.

---

### 5. Day tools

#### 5.1 Add a day (`addDaySheet` / `addDay`, itin_tab_v6.js:609-635)

**Options:**
- "After your last day" (last + 1, or today if the trip has no days).
- "Before your first day" (only if that date is today or later).
- "Another date" (`<input type=date min=today>`).

**Rules:**
- A duplicate date gives the toast "That date is already in this trip".
- The new day is empty. Days are re-sorted (suggested days last) and `config.dates` is rebuilt.
- Snack "Wed 10 Dec added" + Undo, which also restores `config.dates`.
- There is no 21-day cap here (the form caps at 21).

#### 5.2 Day options (`openDayOptions`, itin_tab_v6.js:636-661)

| Element | Action | Result |
|---|---|---|
| Name (≤ 40) | Change | `day.name`, toast "Saved" (no undo) (itin_tab_v6.js:649-651) |
| Note (≤ 300) | Change | `day.note` (focused when opened from the note chip) |
| Plan this day again | Tap | `v6PlanDayAgain` (§7.6) |
| Share or add to calendar | Tap | Share sheet (§8) after 250 ms |
| Remove this day | Tap | Subtitle "N stops, x done will be removed". Blocked if this is the only real day ("A trip needs at least one day — delete the trip instead"). Otherwise splice, rebuild `config.dates`, snack + Undo (itin_tab_v6.js:662-672). |

Any button tap first calls `save()`, so pending name or note edits are not lost (itin_tab_v6.js:654).

---

### 6. Menu: Trip actions (`#itinDetailMenuDrawer`, index.html:2073-2097)

| Row | Result | Code |
|---|---|---|
| Add a stop | Add-stop picker for the current day | index.html:2080 |
| Open day route in Maps | `routeInMaps` | index.html:2081 |
| Share trip | Share sheet | index.html:2082 |
| Add trip to calendar | `.ics` for the whole trip | index.html:2083 |
| **Recalculate** | Confirm dialog, then `recalcV6` (§7.1). Disabled with a reason in the subtitle (below). | index.html:2086; planner_v6.js:1013-1017 |
| Undo recalculate (hidden unless `_recalcBaseSnapshot` is set) | `undoRecalculate` (§7.3) | index.html:2087; itinerary.js:4088-4093 |
| Edit trip details | §7.5 | index.html:2088 |
| Re-plan trip | Trip form in `replan` mode | index.html:2089 |
| Duplicate trip | §7.7 | index.html:2090 |
| Delete trip | Confirm "Delete "X"? N days and M stops will be removed from all your devices. This can't be undone." Then splice, queue the delete, close detail, toast. | index.html:2093; itin_tab_v6.js:1291-1302 |

**When Recalculate is enabled** (itinerary.js:2417-2450 OR planner_v6.js:1021-1027):
- Never while `_recalcBaseSnapshot` or `_preRecalcSnapshot` exists.
- Enabled when there is a past day with a pending stop that is not anchored and not skipped.
- Or when there is a past day and any stop anywhere is done.
- Or (V6) when today is a trip day with a pending stop.

**Disabled reasons** (trip_form_v6.js:474-484):
- "Undo the last recalculation first"
- "Works once your trip has started"
- "This trip has ended — use Re-plan trip instead"
- "Nothing to move right now"

The menu has no Esc handler, no focus management, and no `aria-modal` (index.html:2074).

---

### 7. Planning flows

#### 7.1 Recalculate (`recalcV6`, planner_v6.js:727-893)
1. Trip actions → Recalculate → `openThematicConfirm` "Recalculate plan…" (planner_v6.js:1014-1016). Confirm closes the menu.
2. The loader appears (`#buildingItineraryLoaderPopup`). After 350 ms:
   - Remove suggested days.
   - Reset the banners.
   - Save `_preRecalcSnapshot` (planner_v6.js:745-750).
3. **Lift:** take every not-done, not-skipped stop off past days. Real bookings (`booked != null && isAnchored`) stay. Deferred stops are kept separately (planner_v6.js:755-767).
4. **For each day from today on:**
   - **Today:**
     - Start = max(day start, now + 5 rounded to 5 min).
     - Start position = GPS (if within 40 km of the base), else the last done stop with coordinates, else the base (planner_v6.js:782-789).
     - If start ≥ end − 30 and there is no evening category: "Too late to fit more today" and all pending stops move on (planner_v6.js:790-795).
   - **Future days** are only touched if they receive stops. Their own stops come first; carried stops fill spare time (planner_v6.js:816-820).
   - Bookings still ahead stay fixed; bookings already passed stay where they are (planner_v6.js:798-801).
   - Meals already eaten today are not repeated (planner_v6.js:809).
   - Day notes are rewritten ("Re-planned at 14:05 from your location") (planner_v6.js:834-838).
5. **Overflow → up to 7 suggested days** after the last day are planned into `_pendingSuggestedDays` and the banner is set. If stops are still left: "N activities couldn't fit even with extra days." (planner_v6.js:842-859).
6. **Snapshot handling:**
   - Suggested days: `_preRecalcSnapshot` is kept until the banner is resolved.
   - Changed: `_recalcBaseSnapshot = _preRecalcSnapshot` (only if not already set), which shows Undo.
   - Unchanged: the snapshot is cleared (planner_v6.js:864-871).
7. Save, sync, render, update Undo, then the result sheet. Title is "Plan updated" or "Nothing to change". Messages include "Rest of today re-planned from 14:05.", "N stops no longer fit today and moved on…", "N unfinished activities moved to upcoming days.", "N extra days suggested…", "Your plan already works — nothing to change." (planner_v6.js:873-885; itin_tab_v6.js:1282-1289).
8. **Error:** "Something went wrong… Your plan was not changed." `days` is restored from the pre-snapshot. Banner and notes state are not restored, and the restored days are **not synced** (planner_v6.js:886-890).

#### 7.2 Suggested extra days banner
- Shown on every non-suggested day while `_suggestedBanner.active` (itin_tab_v6.js:408).
- Content: "N suggested extra days · N days of activities couldn't fit your schedule…" (itinerary.js:2499-2559).
- **Add these days to my trip** → `addSuggestedDaysToTrip`:
  - Promote the pending days to real days.
  - Set the undo baseline.
  - Clear the pending state.
  - Sync.
  - Jump to the first new day.
  - Toast "N days added to your trip." (itinerary.js:4199-4251).
  - `config.dates` is not updated (I-25).
- **✕ (dismiss)** → `_dismissSuggestedBanner`: restores `_preRecalcSnapshot`, so the **whole recalculation is reverted**. Syncs (itinerary.js:2567-2602).
- You cannot preview the suggested days before accepting. They live outside `days` (planner_v6.js:866).

**Move-guidance banner ("Stops moved"):**
- Built at itinerary.js:2622-2696.
- **View day N** → `_jumpToRecalcMovedDay` jumps there and clears the guidance (itinerary.js:2731-2740).
- **✕** → `_dismissRecalcMoveGuidanceBanner`: restores `_recalcBaseSnapshot` **if set** and clears all recalc state (itinerary.js:2699-2724). See I-05.

#### 7.3 Undo recalculate (`undoRecalculate`, itinerary.js:4042-4081)
- With no baseline: sheet "Nothing to undo…".
- Otherwise:
  1. Set `days = _recalcBaseSnapshot`.
  2. Clamp the day index.
  3. Clear all recalc state.
  4. `_saveItineraries()` only, **with no cloud sync** (I-02).
  5. Render.
  6. Sheet "Undone · Recalculation undone. Old schedule restored."
- The baseline is the plan from *before the first recalc*. Any manual edits made since (done ticks, notes) are lost (I-03).

#### 7.4 Create a trip (3-step form, trip_form_v6.js)
**Entry points:** "New trip" (index.html:846), "New Itinerary" on the empty state (index.html:887).
**Container:** sheet `#v6TfSheet` (`role=dialog`, `aria-modal`), created lazily (trip_form_v6.js:80-94). Close (✕ / overlay / Esc / Cancel) → `tryClose`. A confirm "Discard this trip?" appears if dates or a title were entered (trip_form_v6.js:101-105).

**Step 1 — Where and when** (trip_form_v6.js:120-171):

| Field | Behaviour |
|---|---|
| Trip name (≤ 60) | Placeholder "<City> in <Month>". If left blank, the placeholder becomes the name. Errors: "Use at least 3 characters", "You already have a trip with this name" (case-insensitive) (trip_form_v6.js:248-252). |
| City select | "Paris · 120 spots", sorted by count. Default = the single active city filter, else the biggest city. Changing it resets categories and meals (trip_form_v6.js:56-58, 226). |
| Range calendar | Past days are disabled (except days already selected).<br>• First tap = anchor; second later tap fills the range. A range over 21 days gives the toast "Trips can be up to 21 days".<br>• Tapping a selected day removes it, which allows gaps.<br>• Tapping a day next to the selection extends it.<br>• Label: "Sun 6 – Tue 8 · 3 days", "3 days · 6, 8, 9 Dec", or "… · 1 day — tap your last day".<br>• Month navigation (no going before the current month). Clear.<br>(trip_form_v6.js:132-171) |
| Staying at | Free text with a datalist of "My location" + city spots (hotels first). Blank = city centre. |

**Step 2 — What to include** (trip_form_v6.js:176-195):
- Category chips with counts for the chosen city (food and hotel excluded) + Select all / Clear.
- Meals: Breakfast, Lunch, Dinner switches. Disabled when the city has 0 food spots (hint shown).
- Pace: Full days (up to 9) or Relaxed (up to 5 + a break).
- Time presets: Early 08–20, Standard 09–21, Late 11–00, Night owl 12–02.
- Start select 05:00–14:00. End select 12:00–02:00, marked "(next day)" past midnight.
- Errors: "Pick at least one type of place" (no categories and no meals), "Leave at least 2 hours between start and end" (trip_form_v6.js:254-257).

**Step 3 — Preview** (trip_form_v6.js:198-221, 342-361):
- Spinner "Planning N days…" → `v6PlanFromConfig` (resolve base → Open-Meteo → `planTrip`).
- Totals (days, stops, start point) and per-day rows.
- "Good to know": trip notes (except "Days start from…") and day notes (except sunset), up to 8.
- If nothing was placed: error "Nothing in Paris matches — try more types of places or other dates" + Try again. Build is disabled (trip_form_v6.js:112, 354).
- **Build trip** → `commit`:
  - New id; config includes `meals` and a "Food" entry per meal.
  - Push, sync, close, open the trip.
  - Toast "“X” is ready · 3 days, 21 stops" (trip_form_v6.js:363-387).

**Planner rules** (planner_v6.js:524-611):
- **Pool:**
  - Same city; status ≠ done; not excluded.
  - Spots with no location are left out, with a note.
  - Only spots within 40 km of the base are planned. Spots further out become **day trips** if ≤ 200 km, otherwise "Too far for a day trip".
- **Today:** a day that is today starts from now + 15 min (planner_v6.js:571). Day note: "Planned from 15:30 — the morning has already passed".
- **Rain:** rainy dates are planned first and get indoor areas (planner_v6.js:565).
- **Bookings:** booking times found in the text are fixed (planner_v6.js:548, 574-578).

#### 7.5 Edit trip details (`editDetails`, trip_form_v6.js:412-439)
- Fields: Name (same validation) and Staying at.
- If the base changed: `resolveBase`. On failure: toast "Couldn't find "X" — using the city centre".
- Save → sync, close, render, toast "Trip details saved". Stops are **not** re-planned (only travel legs and warnings change on render).

#### 7.6 Re-plan trip, Plan again, Plan this day again
**Re-plan** (`openEditItineraryModal` → `fromItin(it,'replan')`, trip_form_v6.js:64-75, 460):
- The form is prefilled from the trip's config. Title "Re-plan trip", step 3 is "What changes", and the button is **Re-plan trip**.
- **Lock** (trip_form_v6.js:282-291):
  - Done, pinned or booked stops on the chosen dates are passed in as fixed (`fixedByDate`) and excluded from the pool.
  - Skipped stops are excluded.
- **Merge** (trip_form_v6.js:293-326):
  - Locked stops return exactly as they were.
  - Notes, tickets, price and priority are copied onto the same rowid (same date first, else any date).
  - Day name, note and `isDayTrip` carry over by date. Skipped stops are re-appended.
  - User-added or annotated stops that the new plan didn't pick are put back at the best slot.
- **Diff** (trip_form_v6.js:327-340):
  - "Kept as they are: 3 done · 1 booked".
  - "Notes and tickets carried over".
  - "N stops get a new time or day" (≥ 15 min or a different day).
  - "N new stops".
  - "N stops dropped" with names.
  - "Removed days had progress" (warning).
  - Plus "You can undo this right after."
- **Commit** (trip_form_v6.js:369-379):
  - Undo JSON = title, city, days, config, `_planNotes`.
  - Replace the trip, clear recalc state, sync, open the trip.
  - Snack "“X” re-planned" + **Undo** (9 s).
- Closing at step 3 asks "Keep the current plan?" (trip_form_v6.js:102-103).

**Plan again** (past trips): `fromItin(it,'again')`. Title "<title> again", dates empty, everything else copied. Commits as a **new** trip.

**Plan this day again** (`planDayAgain`, trip_form_v6.js:391-409):
- Single-date config with the trip's base.
- Locked stops are kept. Stops on other days and skipped stops are excluded.
- Toast "Planning this day…".
- Merge, replace the day, sync, render, snack "Day N planned again · N stops" + Undo (9 s).
- On error: dialog "Couldn't plan this day… Your day was not changed."

#### 7.7 Duplicate trip (`duplicate`, trip_form_v6.js:440-453)
- Deep copy with a new id and title "X (copy)" / "X (copy 2)" (exact-match uniqueness).
- Unstarred. Done, skipped, ticket code/url and booked time are cleared.
- Recalc state and `updatedAt` are removed.
- Sync, open, toast "Copied as "X (copy)" — progress and tickets cleared".
- **Same dates** as the original. `_pinned` and `_note` are kept.

#### 7.8 Day trips — "Add as day" (`addDayTrip`, planner_v6.js:898-929)
1. Plan-notes card → Day trips → **Add as day**.
2. Plan one day on (last real day + 1), using the group's spots and food within 30 km, and return to base.
3. If nothing fits: dialog "Day trip doesn't fit".
4. Confirm "Add a day trip to <label>? N stops on Sat 9 Dec · 34 km from your base · back around 19:40".
5. Push `{date, timeline, isDayTrip:true}`, sort, add to `config.dates`, remove the day trip from the list, write a day note, sync, jump, toast "Day trip added · Saturday". **No undo.**

---

### 8. Share, export and route

#### 8.1 Route in Google Maps (`routeInMaps`, itin_tab_v6.js:1058-1078)
- **Stops used:**
  - Not done, not skipped, with coordinates.
  - Today: only stops with `sch_end > now`.
- **Origin:** today with GPS on → GPS position (max 10 stops). Otherwise the first stop (max 11).
- **Travel mode:** walking if every leg is walk or ≤ 25 min.
- Opens `maps/dir/?api=1…` in a new tab.
- Toasts:
  - Nothing left: "No stops left for the rest of today" / "No stops with a location on this day".
  - Too many stops: "Opened the next N stops — Maps allows up to N".

#### 8.2 Calendar `.ics` (`icsText` / `addToCalendar`, itin_tab_v6.js:1083-1119)
- Whole trip or one day. Skipped stops excluded.
- `UID = tripId-date-rowid@save2go`.
- `GEO` field.
- `DESCRIPTION` = reason, note, confirmation code, ticket URL, maps link.
- A 30-min `VALARM` on stops that are not done.
- Floating local times (no TZID). Lines folded at 73 characters.
- File name: `<slug>[-day-N].ics`.
- Toasts: "Calendar file with N stops ready — open it to add them", or "Nothing to add yet".

#### 8.3 Share sheet (`openShare`, itin_tab_v6.js:1158-1183)

| Row | Result |
|---|---|
| Send as text | `navigator.share({text})` or copy + toast "Trip copied — paste it anywhere". The text includes booking codes (itin_tab_v6.js:1124-1132). |
| Share read-only link | `packTrip` → `#trip=z<deflate-raw base64url>` (or `j…` without CompressionStream). Share or copy. Toast "Read-only link copied" (or a long-link warning over 6000 chars) (itin_tab_v6.js:1135-1157). |
| Print or save as PDF | Hidden iframe with a print layout. `print()` after 300 ms. Fallback toast "Printing isn't available here" (itin_tab_v6.js:1185-1199). |
| Add trip to calendar / Add this day to calendar | §8.2 |

The footer hint says links and text don't include notes, ticket links or codes, except booking codes in the text version. The **print** version does include notes and booking codes (itin_tab_v6.js:1192).

#### 8.4 Shared-trip viewer (`#v6SharedTrip`, `maybeShowShared` itin_tab_v6.js:1202-1237)
- **Trigger:** on load and on `hashchange`, when the hash matches `^#trip=([A-Za-z0-9_-]+)` (itin_tab_v6.js:1339-1341).
- **Bad link:** decode, inflate or validation fails (`v !== 1` or `d` is not an array) → "This link looks incomplete. Ask for it to be sent again." with ✕. A hash like `#trip=` with no or invalid characters is silently ignored.
- **Viewer:**
  - Title, "City · range · shared with you".
  - Per day: time, name, category, 📍 link to Google Maps.
  - Close, and **Save a copy to my trips**.
- **No user:** toast "Pick your profile first, then open the link again". The viewer stays open.
- **Save a copy:**
  - A stop keeps its rowid only if *rowid + name* match one of your spots; otherwise it gets `shared-<id>-<date>-<i>`.
  - Title "X (shared)". Config has the original start/end and `pacing:'max'`.
  - Push, sync, close (removes the hash via `replaceState`), go to the Itinerary tab, open the trip, toast "Saved to your trips".
- **Close:** hides the viewer and strips the hash (itin_tab_v6.js:1234-1237).

---

### 9. Sync, offline, multi-device

**Save path (`syncV6`, itin_tab_v6.js:132-154):**
1. Set `updatedAt` = now on the live trip.
2. `_saveItineraries()`.
3. Bail out if there is no id, no user or no backend.
4. Queue `{id: save/delete}`.
5. Offline: status "Offline · will sync" (stops here).
6. Status "Saving…", then POST `sync_itinerary` (slim payload, `no-cors`).
7. When the fetch resolves: remove from the queue, status "Saved". Because `no-cors` responses are opaque, any server response counts as success.
8. If the fetch throws: status "offline" (the change stays queued).

**Flush:**
- On the `online` event (itin_tab_v6.js:1337).
- 4 s after start (itin_tab_v6.js:1342).
- After a load merge (itin_tab_v6.js:180).
- Trips that no longer exist locally are removed from the queue (itin_tab_v6.js:159).

**Load (`loadUserItineraries` + V6 wrap):**
1. Read local data before loading (itin_tab_v6.js:1319).
2. Legacy load (itinerary.js:426-490):
   - Sync state `syncing`.
   - GET `get_itineraries`.
   - If the cloud list is non-empty: cloud trips + local-only trips. If the cloud returns `[]`: **keep local**.
   - On error: local data and state `error`.
3. `mergeAfterLoad` (itin_tab_v6.js:166-182):
   - Re-apply deletes made offline.
   - For each local trip: if local `updatedAt` > cloud, local wins. If cloud is newer and there was a pending save: toast "“X” was changed on another device — showing the newer version" and drop the pending save.
   - Hydrate, save, flush.
4. Re-render the list (itin_tab_v6.js:1322).

**Status labels:** Saving… (busy) / Offline · will sync (warn) / Saved (ok) in the trip subline. "N changes waiting to sync" in the list header (itin_tab_v6.js:115-130).

---

### 10. Reminders (`notification.js`)
- Schedule reminders at 5 h / 3 h / 1 h / 30 min before `sch_start`, for today's days across **all** trips. They are read from the legacy flat key `compass_saved_itineraries` (notification.js:46, 65, 526-542, 700-757).
- Dedup key: `schedule:<date>:<rowid>:<threshold>`, 23 h TTL. The 1 h and 30 min reminders stay until dismissed.
- Done-check uses the sheet field `status === 'done'`, **not** `isDone` / `isSkipped` (notification.js:708) (I-08).
- The `.ics` export (§8.2) is the other reminder path: 30-min alarms.

---

### 11. Numbered end-to-end flows

1. **First trip, online:** Itinerary tab → "Fetching saved data…" (create disabled) → done → **New Itinerary** → Step 1 (name, city, tap first and last day, staying at) → Next → Step 2 (types, meals, pace, preset) → Next → preview spinner → summary → **Build trip** → trip opens on today's or the first day → toast "is ready".
2. **First trip, offline on a fresh device:** load fails → state `error` → **create button disabled**, only "Tap to retry" (itinerary.js:1825-1827) → the user cannot plan offline (I-07).
3. **Daily use:** open a "now" trip → lands on today → auto-scroll to Now / Up next → tick ✓ → snack "X done · Undo" → every 60 s the tags refresh (Now → Overdue).
4. **Late day:** today after the day's end → all remaining stops are "Overdue" → Recalculate → "Too late to fit more today" → pending stops move to later days or suggested days.
5. **Reorder:** drag the grip → times re-flow → snack with warning count → Undo restores the snapshot.
6. **Book a time:** stop → Booked for 19:30 → stop becomes fixed (🔒 Booked), re-sorted by time → code and link saved → the ticket tag appears.
7. **Swap:** stop → Swap for something similar → up to 3 rows → Swap → same slot → Undo.
8. **Move to another day:** stop → chip "Day 3 · Thu 5" → best slot on Day 3 → both days re-timed → snack "moved to Day 3 · 14:00" + Undo.
9. **Add from the map:** spot card → Add to trip → choose trip and day → snack (the Itinerary view is not refreshed).
10. **Add a day:** + Day → After your last day → empty day selected → Day options → Plan this day again → snack + Undo.
11. **Recalculate with overflow:** ⋯ → Recalculate → confirm → loader → result sheet → banners on days → either *Add these days* (days added, Undo recalculate appears in the menu) or *✕* (whole recalculation reverted).
12. **Undo recalculate:** ⋯ → Undo recalculate → old schedule (local only, not synced; I-02).
13. **Re-plan:** ⋯ → Re-plan trip → change pace → Step 3 "What changes" → Re-plan trip → snack Undo (9 s).
14. **Day trip:** plan notes → Add as day → confirm → new day with `is-trip` styling → note "Day trip to X · back around 19:40".
15. **Share link:** ⋯ → Share trip → Share read-only link → recipient opens the URL → viewer → Save a copy (needs a profile) → copy opens.
16. **Delete:** ⋯ → Delete trip → confirm → list → toast. The cloud delete is queued if offline.
17. **Map ↔ trip:** day **Map** → Map tab with the day filter → map day sheet **Open in trip** → back on the same day index.
18. **Past trip:** card → **Plan again** → form with the same city, types and pace, no dates → new trip.

---

### 12. Edge cases (code-derived)

| Case | Behaviour | Code |
|---|---|---|
| 0 trips | Legacy landing + sync-aware create button | itinerary.js:1800-1848 |
| 1-day trip | Remove day blocked. "Move to another day" hidden. Overview shows 1 day. | itin_tab_v6.js:664, 827 |
| 21-day trip | The form caps ranges at 21. +Day / Add suggested days / Add day trip can go past 21. The strip scrolls horizontally. Share link grows. | trip_form_v6.js:161, 168; itin_tab_v6.js:624-635 |
| Non-sequential dates | Allowed by deselecting. Label lists the day numbers. Status is `now` on gap days and "Day N" shows the next day's number. | trip_form_v6.js:147, 157; itin_tab_v6.js:85, 92 |
| Today after day end | Stops overdue. Card "Up next" points to the next day. Recalc moves everything on. A new trip starting today gets "Planned from 22:15 — the morning has already passed" and probably an empty day (**Unverified** in scheduleDay). | itin_tab_v6.js:376, 90; planner_v6.js:571, 589, 790-795 |
| Overnight window (end up to 02:00) | Allowed by the form. Stops past midnight belong to the previous date: they show "missed" after midnight, DTSTART in the .ics is wrong, no reminders. | trip_form_v6.js:175, 193; itin_tab_v6.js:373, 1085; notification.js:535 |
| Other cities / spots filed under a nearby town | Planner, add stop, swap and "Add to trip" all require `s.city === trip.city`. Day trips only cover spots in the same city list. | planner_v6.js:535; itin_tab_v6.js:952, 999, 1026 |
| Spot deleted from the sheet | The stop keeps its stored name and coordinates (slim payload keeps lat/lng). No hydration. Directions do nothing. Add / swap never offer it. | itin_tab_v6.js:58-64; aap.js:6413-6414 |
| rowid mismatch (sheet without an `id` column falls back to the row index) | `hydrate()` overwrites name, category and coordinates from whatever row now has that index | apps script line 872; itin_tab_v6.js:59-64 |
| Duplicate names | The planner skips near-duplicates. Swap hides same-name spots within 250 m. Add stop shows both. | itin_tab_v6.js:1017-1036 |
| Same rowid twice in a day | The stop sheet always edits the first occurrence | itin_tab_v6.js:832 |
| Two devices editing | Whole-trip last-writer-wins by client `updatedAt`. The losing device gets a toast only if it had a pending save. Deletes on another device are not propagated (local-only copies are kept). | itin_tab_v6.js:170-177; itinerary.js:470-477 |
| Offline edits, then reload | Local data has the edits and the queue persists. Online reload: newer local data wins and is flushed. Offline reload: fetch error, local data used. | itin_tab_v6.js:1317-1324, 166-182 |
| Delete the trip used by the map day filter | Next list render: `getFilteredDatasetRows` clears the itinerary filter **and the city filter** | aap.js:6285-6295 |
| Add or remove a day while the map day filter is on | The filter is stored by index, so it now points at a different day | aap.js:1495, 6302 |
| Undo after navigating | The snackbar is global (body). Undo restores the captured trip object even if another trip is now open. After a delete it re-uploads the deleted trip to the cloud (I-12). | filter_v6.js:111-128; itin_tab_v6.js:76 |
| Rapid taps | The form's Build button cannot create two trips (`st` is null after commit, so the 2nd `next()` throws). Add-stop rows could add twice before the sheet closes (**Unverified**). Done ✓ toggles twice. | trip_form_v6.js:261-268, 388 |
| Long names | Title maxlength 60, day name 40 (strip shows 14). Card truncation depends on CSS (**Unverified**). | trip_form_v6.js:123; itin_tab_v6.js:539, 641 |

---

### 13. ISSUES

| # | Sev | Issue | Evidence |
|---|---|---|---|
| I-01 | **High** | **XSS in the shared-trip viewer.**<br>• The 📍 link uses unescaped `s[4]` / `s[5]` (lat/lon taken straight from the URL) inside `href="…query=${s[4]},${s[5]}"`.<br>• A crafted `#trip=` link with `s[4] = '1" autofocus onfocus="…'` runs script with no click needed (pattern **Unverified** in a browser).<br>• It would run in the app origin, which holds `currentUser` and the backend URL. | itin_tab_v6.js:1212 (other fields are escaped with `esc()`; these two are not). Decoding happens at itin_tab_v6.js:1145-1152 with no type checks. |
| I-02 | **High** | **Undo recalculate is never synced and does not bump `updatedAt`.**<br>• The cloud keeps the recalculated plan.<br>• On the next load, the cloud copy replaces local (`updatedAt` is equal, so local doesn't win).<br>• Result: the undo silently reverts on reload or on another device. ◐ **Part fixed 23 Dec 2026, batch 43** (UX-F-02): the new Undo (snackbar and day header) syncs; the older ⋯ › Undo recalculate path is unchanged. ✅ **Fixed 24 Dec 2026, batch 47** (UX-F-02): ⋯ › Undo moved stops now syncs (runs the snackbar Undo when it is newest, else restores and calls syncItineraryToCloud). | itinerary.js:4073 (only `_saveItineraries`); itin_tab_v6.js:135, 174-175 |
| I-03 | Med | **Snapshot restores throw away later edits.**<br>• Undo recalculate and both banner ✕ actions restore the plan from before the recalc.<br>• Done ticks, notes, tickets and stops added after the recalc are lost, with no warning. ◐ **Part fixed 23 Dec 2026, batch 43** (UX-F-02): the new Undo restores the exact pre-move snapshot via the LIFO undo service, so it never overwrites a newer edit. ◐ **Part fixed 24 Dec 2026, batch 47** (UX-F-02): the ⋯ Undo path syncs and clears "moved here" marks; snapshot restore still drops edits made after the move. | itinerary.js:4056, 2575, 2707 |
| I-04 | Med | **✕ on the suggested-days banner reverts the whole recalculation with no confirm.** Users read ✕ as "hide". ✅ **Fixed 17 Dec 2026, batch 3** (see `UX_CHANGELOG.md`). | itinerary.js:2535, 2567-2586 |
| I-05 | Med | **✕ on the move-guidance banner can make a recalculation permanent.**<br>• When suggested days are pending, `_recalcBaseSnapshot` is null, so nothing is restored.<br>• But `_preRecalcSnapshot` is cleared anyway.<br>• Result: stops stay moved and no Undo is possible. ✅ **Fixed 18 Dec 2026, change 10**: "Hide" dismisses the notice only; "Undo recalculation" is confirmed and restores from `_recalcBaseSnapshot` or `_preRecalcSnapshot`. | itinerary.js:2706-2718; planner_v6.js:865-867 |
| I-06 | Med | **Deletes do not reach other devices (no tombstones).**<br>• Local-only trips are kept when merging with the cloud.<br>• An empty cloud list means "trust local".<br>• So a trip deleted on device B comes back on device A, and is re-uploaded if edited there. ◐ **Part fixed 23 Dec 2026, batch 40** (UX-F-27): the cloud delete waits for the 10 s Undo window and a copy stays in "Recently deleted" for 7 days; tombstones (other devices) still not added. ◐ **Part fixed 24 Dec 2026, batch 56** (UX-F-35): a newer copy from another device keeps this phone's version as a backup with "Updated from another device · View changes · Keep mine"; deletes still have no tombstones. ✅ **Fixed 24 Dec 2026, batch 58** (UX-F-27 / UX-F-35): with the batch 57 script, trips deleted on another device are dropped into Recently deleted ("deleted on another device"); a newer local edit asks Keep it / Remove. | itinerary.js:470-478 |
| I-07 | Med | **Can't create a first trip offline or after a load error.**<br>• The create button is disabled in the `error` state.<br>• This contradicts the "Works offline" pill on the same screen. ◐ **Part fixed 18 Dec 2026, batch 12** (UX-F-30): the contradicting "Works offline" pill is gone and 0 spots routes to "Save your first spots" instead of an empty form; offline create after a load error is unchanged. ✅ **Fixed 21 Dec 2026, batch 22** (UX-F-14): New trip stays enabled while loading, after a failed load and offline; trips built offline are queued and tagged "Not synced yet". ✅ **Fixed 24 Dec 2026, batch 47** (UX-F-14): failed-load messages say "last updated 3 h ago" (stored lastOk of the last good load). | itinerary.js:1825-1827; index.html:883 |
| I-08 | Med | **Reminders fire for stops already done or skipped in the app.** Only the sheet's `status==='done'` is checked. ◐ **Part fixed 21 Dec 2026, batch 22** (UX-F-38): the calendar file no longer adds an alarm to every stop (default: booked stops + first stop of the day; choice Every stop / None); in-app reminders unchanged. | notification.js:708 |
| I-09 | Med | **Overnight windows (end after 00:00) break after midnight.**<br>• Stops with `sch_start ≥ 1440` show "missed" once the date rolls over.<br>• The trip turns `past` at midnight on its last day.<br>• `.ics` DTSTART uses the wrong date (only DTEND is advanced).<br>• Reminders never fire. | itin_tab_v6.js:373, 85, 1085, 1092-1094; notification.js:535, 710 |
| I-10 | Med | **The map day filter is stored by day index.**<br>• Add day, remove day, add day trip and suggested-day promotion all re-sort or splice `days`.<br>• The map then shows a different day, and "Open in trip" opens the wrong day. | aap.js:1495, 6302; itin_tab_v6.js:630, 667; planner_v6.js:920 |
| I-11 | Med | **Deleting the trip used by the map day filter also clears the user's city filter.**<br>• The same guard fires whenever `savedItineraries` doesn't (yet) contain the trip, e.g. before the cloud load on a fresh device. That timing is **Unverified**. | aap.js:6285-6295 |
| I-12 | Low | **Undo after deleting a trip re-uploads it to the cloud only.**<br>• The global snack outlives navigation and deletion.<br>• `restore()` → `syncV6` posts the detached object; local stays deleted; the next load brings it back. ◐ **Part fixed 23 Dec 2026, batch 37** (UX-F-03): Undo history is per profile and last in, first out; trip-delete Undo path unchanged. ✅ **Fixed 23 Dec 2026, batch 40** (UX-F-27): Undo inside the window cancels the queued delete (nothing sent); Undo/Restore after it was sent restores locally and re-uploads. | filter_v6.js:111-128; itin_tab_v6.js:76, 134-145 |
| I-13 | Med | **"Saved" is shown without confirmation.**<br>• `no-cors` responses are opaque, so server errors still count as success and are dropped from the queue.<br>• Known; BACKLOG 11. ◐ **Part fixed 18 Dec 2026, batch 12** (UX-F-15): UX side only: the subline says "Saved on this phone · sent 14:05" (no green "Saved") and "Will sync when online"; real confirmation still needs readable JSON from the backend. | itin_tab_v6.js:147-149 |
| I-14 | Low | **The trip card "Up next" can be a skipped stop.** The filter only checks `isDone`. ✅ **Fixed 21 Dec 2026, batch 22** (UX-F-31): "Up next" skips skipped stops; a gap day says "Between days · next is Day N". ✅ **Fixed 24 Dec 2026, batch 47** (UX-F-31): trip card count leaves out skipped stops ("3 of 6 done · 2 skipped", was "3 of 8 done"). | itin_tab_v6.js:89-90 |
| I-15 | Med | **Re-planning a day-trip day replaces the day-trip places with city places.**<br>• Applies to "Plan this day again" and "Re-plan trip".<br>• The planner pool is the city within 40 km of the base.<br>• The `isDayTrip` flag and the day note carry over, so the label is now wrong. | trip_form_v6.js:394-404, 306; planner_v6.js:541-544 |
| I-16 | Low | **The recalc error path is incomplete.**<br>• It restores `days` but not banners or plan notes.<br>• It does not save or sync the restored days. ✅ **Fixed 23 Dec 2026, batch 43** (UX-F-02): the engine runs on a copy first, so an error changes nothing ("Your trip was not changed"). | planner_v6.js:886-890 |
| I-17 | Low | **The day weather badge can show another date's forecast** when the day is outside the forecast window (for example, a trip in 2 months shows this week's weather). ✅ **Fixed 21 Dec 2026, batch 22** (UX-F-31): the legacy trip weather strip also says "No forecast yet" outside the forecast window (day badge fixed in batch 20). | itinerary.js:2148-2151 |
| I-18 | Med | **Directions do nothing, with no feedback**, for stops whose rowid is not in the sheet (deleted spots, `shared-*` copies). | itin_tab_v6.js:857-860; aap.js:6413-6414 |
| I-19 | Low | **Star sends `toggle_priority` with an invalid rowid** for shared/deleted stops. The mirror to `travelSpots` uses strict `===` on rowid, so it can miss on a type mismatch. | itinerary.js:3409, 3422 |
| I-20 | Low | **With the same rowid twice on one day, the stop sheet always edits the first one.** | itin_tab_v6.js:832 |
| I-21 | Low | **"Undo on every change" is not true.** Pin, clearing a booked time, day name/note and Add-as-day-trip have no undo. ◐ **Part fixed 23 Dec 2026, batch 37** (UX-F-03): every itinerary Undo kept in a 5-entry history, 8–10 s; pin / booking / day note Undo not added. ✅ **Fixed 24 Dec 2026, batch 46** (UX-F-17): pin, booking clear, day name/note and "Add as day" have Undo on the shared undo service. | itin_tab_v6.js:882-893, 649-651; planner_v6.js:919-928 |
| I-22 | Low | **Legs with unknown coordinates show "15 min by train or car".** ✅ **Fixed 24 Dec 2026, batch 45** (UX-F-24): unknown legs read "~15 min · no location" (warning colour, dashed icon, Fix → Add location); 3+ → one banner. | planner_v6.js:58; itin_tab_v6.js:453-454 |
| I-23 | Low | **`.ics` details.**<br>• Lines are folded by JS character count, not octets (non-ASCII names break the 75-octet rule).<br>• No TZID: events float in the device's timezone. ◐ **Part fixed 21 Dec 2026, batch 22** (UX-F-26, UX-F-38): `.ics` leaves out confirmation codes and ticket links by default and has fewer alarms; line folding and floating times remain. | itin_tab_v6.js:1104, 1085 |
| I-24 | Low | **Route waypoint limit assumes 9 waypoints.** Maps URLs on mobile browsers reportedly allow fewer (**Unverified**, external limit). | itin_tab_v6.js:1066-1077 |
| I-25 | Low | **`addSuggestedDaysToTrip` does not update `config.dates`.** Other paths do (`addDay`, `removeDay`, `addDayTrip`). | itinerary.js:4217-4222; itin_tab_v6.js:631 |
| I-26 | Low | **"My location" with GPS off is sent to Nominatim as the literal text.** It may resolve to an unrelated place within 80 km (**Unverified** result). | planner_v6.js:270-285 |
| I-27 | Med | **Accessibility gaps.**<br>• Sheets have no focus trap and don't return focus on close.<br>• The Trip actions drawer has no `aria-modal` and no Esc.<br>• Keyboard reorder re-renders the list and loses focus.<br>• Day-strip tabs have no arrow-key navigation.<br>• Drag has no live-region announcement. ◐ **Part fixed 18 Dec 2026, batch 12** (UX-F-10): trip form step text is in the dialog name and takes focus on Next/Back; errors are role="alert" with aria-invalid/aria-describedby; title checked on blur. ◐ **Part fixed 23 Dec 2026, batch 43** (UX-F-06, UX-F-07): Arrow-key reorder keeps focus on the grip, moves are announced, stop sheet Move up/down, time edits keep focus. ◐ **Part fixed 24 Dec 2026, batch 45** (UX-F-37): trip form meals are real switches, pace and day times radio groups with arrow keys, focus kept after taps. ✅ **Fixed 24 Dec 2026, batch 46** (UX-F-23): day tabs are a real tablist (arrows, Home/End, roving tabindex, tabpanel); focus kept after re-render and sheet close. ◐ **Part fixed 24 Dec 2026, batch 47** (UX-F-06): long-press (450 ms) on a stop starts the drag on touch; grip and Move up/down/to day kept. | itin_tab_v6.js:767-783, 713-718, 534; index.html:2073-2074 |
| I-28 | Low | **The phone back button leaves the app** instead of closing a sheet or trip. There is no `pushState`/`popstate` in the codebase (still open in BACKLOG 13). ✅ **Fixed 17 Dec 2026** (see `UX_CHANGELOG.md`). | grep: no `pushState` in *.js |
| I-29 | Low | **Trip form validation quirks.**<br>• A blank title takes the placeholder ("Paris in December"), which can give "You already have a trip with this name" for a name the user never typed.<br>• "Plan again" closes without confirm because dates are empty. | trip_form_v6.js:248-250, 102 |
| I-30 | Low | **Duplicate trip quirks.**<br>• The copy keeps the same dates (a duplicated past trip is past).<br>• `_pinned` is kept, so stops show "Fixed" with no booking.<br>• Title uniqueness is case-sensitive here but case-insensitive in the form. | trip_form_v6.js:444-446, 250 |
| I-31 | Low | **The overview's entry-fee total ignores every currency except the first.** ✅ **Fixed 24 Dec 2026, batch 47** (UX-F-32): overview lists every currency ("≈ €37 + £42"), 3+ are converted to one currency, "Partial: CHF 25 not converted" when a rate is missing; caption says meals and unpriced stops are excluded. | itin_tab_v6.js:565-566, 575 |
| I-32 | Low | **Re-plan Undo does not bring back the recalc undo state.** It restores title, city, days, config and notes; the recalc snapshots stay cleared. | trip_form_v6.js:371-378 |
| I-33 | Low | **Preview race.** Going Back and Next quickly can let an older `runPreview` overwrite a newer one (the guard only checks `step === 3`). | trip_form_v6.js:342-361 |
| I-34 | Low | **Unclear share-link failures.**<br>• Invalid characters after `#trip=` are silently ignored.<br>• A browser without `DecompressionStream` shows "link looks incomplete" (misleading). ◐ **Part fixed 24 Dec 2026, batch 45** (UX-F-24): links over 6000 characters get a snackbar with "Send as text"; invalid-link handling unchanged. ◐ **Part fixed 24 Dec 2026, batch 56** (UX-F-13): "This link looks incomplete" and "This browser can't open shared trips" (with Copy link) are separate; the viewer works with no profile. | itin_tab_v6.js:1203, 1148, 1207 |
| I-35 | Low | **"Add to trip" from the map:**<br>• offers past days of an ongoing trip<br>• disables every day if the spot is anywhere in the trip<br>• doesn't refresh an open trip view. ✅ **Fixed 21 Dec 2026, batch 22** (UX-F-34): only today and later days are offered; a spot already in the trip shows one "Already on Day N" line; no trip for the city offers "New trip in <city>". | itin_tab_v6.js:1004-1010, 989 |
| I-36 | Med | **If the sheet has no `id` column, rowid falls back to the row index.**<br>• Deleting or reordering rows makes `hydrate()` overwrite stop names and coordinates with another spot's.<br>• Whether this happens depends on the sheet data (**Unverified**). | google_sheet_appscript.gs.txt:872; itin_tab_v6.js:59-64 |
| I-37 | Low | **Trips-list "Show all" clears the global city filter**, which also changes the Map and Spots tabs. ✅ **Fixed 24 Dec 2026, batch 44** (UX-F-20): "Show trips in all cities" uses a list-only override; the map and spots city filter is untouched. | itin_tab_v6.js:315 |
| I-38 | Low | **Conflict resolution trusts device clocks.** `updatedAt` is client `Date.now()`, so a skewed clock picks the wrong winner. ◐ **Part fixed 24 Dec 2026, batch 56** (UX-F-35): the note shows both devices' times so a skewed clock is visible; Keep mine is never older than the copy it replaces. | itin_tab_v6.js:135, 174-175 |
| I-39 | Low | **Small display inconsistencies.**<br>• The day time-span chip uses `T[0]` even if it is skipped.<br>• The gap-day badge "Day N of M" shows the next day's number. ◐ **Part fixed 21 Dec 2026, batch 22** (UX-F-31): the day time-span chip ignores skipped stops; the other inconsistencies remain. | itin_tab_v6.js:421, 92 |
| I-40 | Low | **Dead code still loaded.**<br>• Legacy creation drawer + `generateV6`, `decorateTimeline`, legacy renderers.<br>• `openSpotContextMenuAt` / `deferActivityToLastDay` are not reachable from the V6 UI (**Unverified**).<br>• This makes wrapper chains fragile. | planner_v6.js:636-696, 934-975; itinerary.js:2783, 4096-4193 |

---

### 14. SUGGESTIONS

1. **Fix I-01 now.**
   - Coerce decoded share data: `+s[4]` and `+s[5]` must be finite numbers, `s[2]` and `s[3]` integers, strings length-capped.
   - Escape every interpolation (or build the DOM with `textContent` and `setAttribute`).
   - Do the same on "Save a copy".
2. **One undo model.** Every mutation, including recalculate, undo-recalculate, banner dismiss and add-day-trip, goes through `mutate()`/`saveAndSync()`. That gives a cloud sync, an `updatedAt` bump and a snackbar. Replace whole-trip snapshot restores with a diff or per-stop merge so later done ticks and notes survive (I-02, I-03, I-05, I-21).
3. **Make the banners explicit.**
   - The ✕ on recalc banners should only hide them.
   - Add a separate "Undo recalculation" button, with a confirm.
   - Show suggested days as previewable "Extra" chips before the user accepts them.
4. **Key by date, not index.** Store the map day filter as `{itineraryId, date}`. Have `v6OpenTripDay` resolve the date to an index (I-10). The deleted-trip guard should only clear the itinerary filter, not the city filter (I-11).
5. **Tombstones + server timestamps.**
   - Keep `{id, deletedAt}` in the cloud.
   - Make the Apps Script return JSON with CORS for `sync_itinerary`, giving a real "Saved" and a server `updatedAt`.
   - Then drop the "trust local when the cloud is empty" rule (I-06, I-13, I-38).
6. **Allow offline creation.** In the `error` state, keep "New trip" enabled with a "Not synced yet" note (I-07).
7. **Reminders:** skip `isDone` / `isSkipped` stops, read the per-user key, and handle stops over 1440 on the previous date (I-08, I-09).
8. **Overnight support across the board.** Compute an "effective date/minute" for stops over 1440 in `stopState`, `tripInfo`, the `.ics` DTSTART and notifications.
9. **Day trips:** remember the group's rowids on the day (`dayTripRowids`) so re-plan and plan-this-day-again reuse them (I-15). Add Undo to "Add as day".
10. **Missing spots:** when a stop's rowid isn't in the sheet, Directions should fall back to the stored lat/lng, and the stop should get a "No longer in your saved spots" tag. Don't send star POSTs for `shared-*` rowids.
11. **Accessibility:** a shared sheet helper with focus trap, return focus, `aria-modal`, Esc, `inert` on the background; arrow-key navigation for the day strip; keep focus on the moved grip after a keyboard reorder plus an `aria-live` "Moved to position 3"; reduced-motion for the drag and FLIP animations.
12. **History navigation:** `pushState` when opening a trip, sheet or form; `popstate` closes the top layer (I-28).
13. **Small polish:**
    - unknown legs should say "~15 min (no location)"
    - fold `.ics` lines by UTF-8 bytes and add `TZID` from the trip's Open-Meteo timezone
    - total all currencies in the overview
    - exclude skipped stops from the time-span chip and the "Up next" card
    - a blank title should not borrow a placeholder that already exists
14. **Tests:** Node unit tests for `tripInfo`, `stopState`, `retime`, `bestSlot`, `mergeInto`/`diffOf`, `packTrip`/`unpackTrip` (including malicious payloads), `icsText` (overnight and non-ASCII), and `mergeAfterLoad` (two-device scenarios).



---

## 10. Regression test checklist

Run on a phone-sized viewport (390 × 780) and once as an installed PWA. Use a test profile; star/visited/add/itinerary actions write to the Google Sheet. ☐ = check. Issue IDs mark checks that currently fail.

### 10.1 Shell, account, system (Part A)
- ☐ Cold start shows the launch loader, then the landing screen (no profile) or the map (profile remembered). Loader never sticks > 10 s with network on. (A-03 when Leaflet fails)
- ☐ Create profile: empty name, duplicate name, double-tap Create (A-09), success lands on map with data.
- ☐ Switch profile: data, saved searches and map day filter belong to the new profile (A-15).
- ☐ Rename profile: blank name restores; success message accurate (A-16).
- ☑ Log out only forgets the signed-in profile; nothing is deleted and queued trip changes sync on the next sign-in. Settings › Danger zone › "Remove data from this phone" does the full wipe and warns about unsynced changes (A-18; 17 Dec 2026, change 9).
- ☐ Bottom nav: each tab shows its own header state; switching while a sheet/card is open closes or keeps it predictably.
- ☐ Avatar hub: every row opens the right sheet; badge count matches the Tasks sheet (A-26).
- ☐ Settings: every toggle persists across reload; map tiles switch Stadia ⇄ CARTO; danger-zone wording matches what happens (A-19, A-20).
- ☐ Sync: pull-to-refresh and hub Sync show progress and a correct result; offline shows offline (A-05–A-08).
- ☐ GPS: allow, deny, turn off mid-session — no blocking dialog over a task (A-04); recenter works after re-enabling.
- ☑ Dialogs/sheets: Esc closes exactly one layer, focus moves in, Tab stays inside and focus returns to the opener (A-31; back_v6.js, 17 Dec 2026 batch 3). ☑ Phone back closes the top layer, then the open trip, then returns to Map (A-41; back_v6.js, 17 Dec 2026).
- ☐ Install from `/Save2GO/`; launch from home screen opens the app (manifest `id`/`start_url` `./`).
- ☐ Offline after first load: app shell opens; writes are clearly marked as not saved.

### 10.2 Map (Part B)
- ☐ Markers and clusters render for the current filters; tapping a marker opens the spot card every time (including right after closing one).
- ☐ Spot card: Directions, Open link, Tickets, Star (+ Undo), Mark done (+ Undo), Add to trip, Details ⇄ back; close by ✕ and by tapping the blur.
- ☐ Spot without location: card says so, Directions explains, no crash.
- ☐ Tasks → "Directions/View on map" opens the card (B-1 currently fails).
- ☐ Compass: away → recentres with spin; already centred → no movement, spin + "You’re here" pulse; double tap shows one pulse; reduced motion = single fade.
- ☐ Fit to city fits the selected city (and the day when a day is on).
- ☐ Info pill opens weather / currency; hides parts disabled in Settings.
- ☐ Spots-in-view pill count matches markers in view; sheet rows open the card.
- ☐ FAB: opens/closes with X rotation; each satellite opens its sheet; Directions computes a route for each mode (B: "On Foot" Unverified).
- ☐ Sky overlay on/off, legend bar, daylight mode; markers still tappable with labels on (B-2).
- ☐ Itinerary day on map: numbered pins, ranges, fan-out at zoom ≥ 17, legs/arrows, long-leg arcs with km, off-screen chips, day bar states (past/today/future/empty), day sheet prev/next/Open in trip/Turn off day, stop context ‹ › and Skip/Undo.

### 10.3 Search & filters (Part C)
- ☑ Header search: keyword ("louvre") and AI ("romantic dinner with a view") route correctly; text is kept, with an inline message, when there are 0 results, a 1-letter query or a busy AI search (C-02, C-05; 17 Dec 2026).
- ☐ Offline AI search never leaves an empty, switched-on search (C-01). ☑ AI search has Cancel, a 3 s / 12 s timeout and an offline message ("You're offline · showing quick matches") (17 Dec 2026).
- ☐ Filter sheet: city chips with counts, Starred only, Hide done, categories (+N more, Clear), day row → days → choose / turn off, Clear all + Undo, "Show N spots" count is right.
- ☐ Saved searches: apply, rename (blank restores), refine with AI, delete + Undo, delete all + confirm.
- ☐ Itinerary-tab mode shows only City + Starred and does not change map-only filters (C-06).
- ☐ Deleting the trip used by the day filter keeps the city and restores paused categories (C-03).
- ☐ Accented / non-Latin queries ("café", "東京") (C-04).
- ☐ Reload keeps all filters.

### 10.4 Weather, sky, currency, holidays (Part D)
- ☐ GPS off and no stored fix: sheets say they need a location instead of showing Lisbon (D-W1).
- ☐ Weather sheet: loads, offline with/without cache (no endless spinner), units, missing data.
- ☐ Tonight’s sky: score, best window text (not "12 AM – 12 AM"), moon, hourly.
- ☐ Stargazing planner: search by city, coordinates with/without spaces, Maps URL (short links); error banner; save/unsave; saved list refresh doesn't undo deletes.
- ☐ Planner date sheet: opens above the planner, 16-day window, month switch, Back to this week, Cancel/outside/Esc, chosen night centred in the strip; closing the planner removes the sheet.
- ☐ Planner shows a Bortle class number (not "undefined").
- ☐ Currency: pair follows location (or clearly user-chosen), amount validation (empty, 0, negative, huge, comma decimals), swap, offline with old cache.
- ☐ Holidays: notifier shows on holiday dates; itinerary day banner.

### 10.5 Saved Spots, status, add, AI (Part E)
- ☐ Sort: Smart (near → Nearest, away → By area), By area (named groups, Elsewhere, km out, Further out, No location), Nearest (bands; far hint), Category, A–Z (#).
- ☐ Quick chips: Open now/Open today, Book ahead, Has ticket, No location — counts and combinations; Clear quick filters.
- ☐ Duplicates fold ("N saves"); generic names without location stay separate; acting on a folded row is visible (E: folded twin issue).
- ☐ Day mode: plan order with times and that day's hours; Show all spots.
- ☑ Empty states: new user / offline first launch shows a real empty state, not an endless spinner: loading ≤ 10 s, then "No saved spots yet" + Add a spot, or "Couldn’t load your spots" + Try again (E-4; 17 Dec 2026).
- ☐ Star / visited from row and card: Undo restores; offline change is kept or clearly failed (E-2).
- ☐ Add spot: required name + link, Maps link saved to the sheet (E-1), city casing, success refreshes list.
- ☑ AI Assist: processing can be cancelled / times out (E-3; 17 Dec 2026). ☐ Results are reviewed before saving; list refreshes after save.

### 10.6 Itinerary (Part F)
- ☐ Trips list: Happening now / Upcoming / Past, hidden-by-filter note + Show all, Plan again, star.
- ☐ New trip: 3 steps, validation messages, range calendar (extend, gap removal, 21-day cap), categories with counts, meals switches, presets incl. past midnight, preview, build; discard confirm.
- ☐ Trip focus mode hides header/FAB; back returns to list with header.
- ☐ Day strip: All days overview totals, + Day (after/before/other date), day options rename/note/plan again/remove + Undo.
- ☐ Day view: legs, free time, warnings (closed, tight, meal time), cost chip + explanation, Map / Route / Add.
- ☐ Stop sheet: time, length, keep time, booked time, code, link, note, price, swap (nearby/open/similar), move day, skip/unskip, remove; Undo after each.
- ☐ Drag and keyboard reorder update times.
- ☐ Re-plan keeps done / booked / pinned / notes / added stops; preview counts; Undo restores.
- ☐ Edit trip details never re-plans; Duplicate clears progress; Recalculate disabled reasons.
- ☐ Recalculate on a trip day; suggested extra day banner; Undo recalculate survives reload (I-02).
- ☐ Share: text, read-only link (opens viewer; bad link message; Save a copy), print/PDF, .ics trip/day.
- ☐ Crafted `#trip=` link cannot inject markup (I-01).
- ☐ Offline edits queue and sync on reconnect; two devices: newer wins with notice; deleted trips stay deleted (F sync items).

## 11. Review log, coverage and limits

**Review passes**
1. Six area audits read the live code paths (following every `window.*` override to the function that actually runs) and wrote flows, states, edge cases, issues and suggestions with `file:line` evidence.
2. Merge pass: combined the parts, removed overlap, grouped duplicates (§3), added the app map, storage keys (extracted from code, not from memory) and external services.
3. Cross-check pass: every **High** issue and several Medium claims were re-checked directly in the code (marked _Reviewer cross-check_ in §3): notifications not loaded; Bortle reads `.class` but the estimator returns `.bortle` (aap.js:3144-3164 vs 4453/4504/4877); Maps-link key mismatch in the Apps Script copy; Tasks → map card crash; unescaped lat/lon in the shared viewer; undo recalculate not synced; `localStorage.clear()` on log out; Lisbon fallback; sky overlay `pointer-events`; Saved Spots endless spinner (spots_v6.js:202); `commitFilterChanges` called but not defined anywhere.
4. Consistency pass: resolved one contradiction between audits — `ai_assist.js` is server-side Apps Script, not missing client code (Part E §0); the client AI Assist lives in `aap.js`.

**Coverage.** All 14 client files and both backend script copies in the folder were read for their areas; every screen in `index.html` that is reachable from the UI is documented, and dead/hidden UI is called out where found (legacy creation drawer, legacy list renderer, D1–D3 itinerary deck, old filter sheets).

**Limits.**
- This is a static code audit. Runtime-only behaviour (exact animation timing, device GPS quirks, iOS vs Android differences, network timing) is described from code and marked **Unverified** where it could not be proven.
- The deployed Apps Script and Google Sheet were not inspected; backend findings refer to the repo copies.
- Line numbers drift as code changes; search by function name.

**Keeping this document true.** When a flow changes: update its Part, add or close the issue ID in §3 and the Part, and add a checklist line in §10. Bump the date at the top.
