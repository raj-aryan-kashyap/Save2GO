# Save2Go — Backlog

Items that were reviewed and agreed but are **not built yet**. Each entry has enough context to pick it up cold: what's wrong today, the agreed design, where the code lives, and any open decisions.

Status key: 🟣 Ready to build · 🟡 Needs a decision first · ⚪ Idea / investigate

---

## Conventions (V6 design language)

Use these for anything new, so it matches what's already shipped:

- **Surfaces:** sheets rise from the bottom with a drag handle (`.v6-sheet` / `.v6-sheet-body`), grey close button (`.v6-x`), no red X.
- **Colour:** one accent, violet `--v6-accent` (#8b7cf6). Red only for destructive actions, amber for warnings/urgency, green for done/success.
- **Type:** sentence case, two weights (400/500), nothing smaller than ~12px, no all-caps labels, no gradients or glows.
- **Lists:** grouped rows (`.v6-grp` + `.v6-row`), chips with counts (`.v6-fchip`), segmented controls (`.v6-seg`).
- **Feedback:** `v6Toast(msg)`, `v6Alert(title, body, tone)`, `v6Confirm({title, body, action, danger})`, snackbar with Undo (in `filter_v6.js`).
- **Never remove a user's choice silently** — pause it, or show a message with Undo.
- **Code layout:** new UI lives in `ui_v6.js` / `filter_v6.js` + `style.css` (V6 sections at the end). Old logic in `aap.js`, `map.js`, `itinerary.js`, `smart_search.js` is reused, not rewritten. Old DOM is kept hidden where JS still references it.
- **Testing:** phone preview at 390×780 (iframe in Chrome against `http://localhost:8080`). On localhost the service worker is off; add `?sw=1` to test offline/PWA. Bump `CACHE_VERSION` in `sw.js` on every release.

---

## 1. ✅ Itinerary on the map — sequence, time and "Up next" (built 30 Nov, `itin_map_v6.js`)

**Shipped:** numbered pins with states (done / now / up next / upcoming / overdue / skipped / not done), range clusters ("1, 3–4") with zoom → fan-out, progress-aware route + arrows, long legs as arcs with "900 km", off-screen chips grouped by area, smart fit on the main group, day bar (replaces spots pill), day sheet with prev/next day + Turn off day, stop card context (Stop 4 of 10 ‹ ›, time, relative time, walk estimate + leave-by, Skip/Undo), header chip "Day 1 · Tue 14 Jul", "Order updated" toast, 60 s refresh, reduced-motion support. Skip = this device only (`localStorage v6_itin_skipped`); walk time = straight line ×1.3 at 4.8 km/h. Stops with no real coordinates are left off the map with a note (no city-centre guess).

**Still open (follow-ups):** swipe between days on the bar; other days shown faint ("D2"); real walking routes via OSRM; sync Skip to the backend; label collision handling at street zoom.

<details><summary>Original review notes</summary>


**Reviewed:** 30 Nov 2026 with "Public Holiday test 2 · Day 1" (10 stops, 9:00–20:15, 1 done, 3 stops in Italy/Provence ~900 km away).

### What's wrong today
- Order is barely visible: the stop number is a 14px corner badge (8px text) on the category tile; the category icon dominates.
- Cluster circles show a **count** ("7") in the same style as order numbers → confusing; the order inside a cluster is lost.
- One dashed fuchsia line for the whole day: no direction, no start/end, no done vs upcoming, crossing legs are unreadable.
- No time on the map at all; no "Up next", "in 25 min", progress ("3 of 10 done"), or overdue state.
- Tapping a stop opens the normal spot card — no "Stop 3 of 10", time slot, prev/next, or travel time. Distance shows "1455.6 km" from the user (meaningless).
- Day chip in the header truncates; the date isn't shown.
- "N spots here" pill is the wrong tool during a day (unordered list).
- Far-away stops (5–7 in Italy) draw lines across countries and zoom the whole day out to Europe.
- No animation; badges too small to tap while walking; done vs upcoming relies on colour only.

### Agreed design (mockups shown in chat 30 Nov)
1. **Sequence-first pins:** pin = order number in a solid circle (24px; next stop 30px with white ring + soft halo). Category icon secondary / on zoom. Done = muted grey ✓. Start label on stop 1, flag on last.
2. **Clusters show ranges** ("1–3", "8–10"), never counts, while a day is on. Tap = zoom or fan out.
3. **Progress-aware route:** done legs solid grey · next leg solid violet with a mid-leg arrow · upcoming dotted violet with occasional arrows. Legs > ~50 km = thin arc labelled "900 km". Off-screen stops = edge chip ("↘ 5–7 · Italy, 900 km"); initial fit uses the main cluster only.
4. **Time on demand:** only the next stop gets a label ("12:15 · Up next"); other times appear at street zoom or on tap.
5. **Day bar** replaces the "spots here" pill while a day is on: "Up next · in 25 min · 4 · La Suite Girafe · 12:15–13:15 · 12 min walk", "3 of 10 done", scrollable numbered stop strip; swipe up = full day timeline.
6. **Day chip:** "Day 1 · Tue 14 Jul" with prev/next day in the same sheet.
7. **Stop card with day context:** "Stop 4 of 10" + ‹ › (map follows), chips "12:15–13:15" / "in 25 min" / "Fixed time", Getting there (walk time, distance, "Leave by 12:03"), booking note, actions Directions · Mark done · Skip stop · Details. Distance from user only when in the same city.
8. **States (shape + colour, accessible):**

   | State | Pin | Line into it | Card / bar |
   |---|---|---|---|
   | Done | grey ✓ | solid grey | "Done 10:02" |
   | Up next | violet, ring + halo | solid violet + arrow | "Up next · in 25 min" |
   | Upcoming | violet number | dotted | time slot |
   | Overdue | amber outline + ! | dotted amber | "Was due 11:00 · mark done or skip" |
   | Skipped | grey, struck | thin grey | "Skipped" + undo |
   | Now (inside slot) | pulsing ring | — | "Now · until 13:15" |

9. **Zoom levels:** day view = ranges, no labels, off-screen chip · neighbourhood = all numbers + "Up next" + direction · street = numbers + category + times. Labels never collide (next stop wins).
10. **Animation** (respect `prefers-reduced-motion`): line draws stop 1 → last (~0.8 s) with pins popping in order; slow 2 s halo on the next stop only; Mark done → pin morphs to ✓, done segment grows, "Up next" slides; stepping stops = smooth map glide.
11. **Other cases:** multi-day (swipe days; other days faint with "D2"), reorder in Itinerary tab → redraw + "Order updated", empty day "No stops planned", stop without location excluded from the line with a note, past/future days show times without countdowns.

Must keep: day selection via filter, auto-fit, Mark done, Star, Details, Directions.

### Data already available (no backend change needed for most of it)
Day: `savedItineraries[].days[i] = { date: 'YYYY-MM-DD', timeline: [...] }`.
Each timeline item has: `rowid, spot_name, category, latitude, longitude, sch_start, sch_end` (minutes since midnight, e.g. 735 = 12:15), `logicDur`, `isAnchored`, `anchoredTime`, `logicOpen`, `logicClose`, `isDone`, `status`, `booking_requirement`, `opening_hours`.
Active day: `activeItineraryFilter = { itineraryId, dayIndex }`.

### Where the code is
- Markers, clusters, route line: `map.js` → `plotDynamicMarkersOnCanvasMap()` (cluster loop + "Draw itinerary path" block), `renderSingleMarkerElement(spot, latOff, lonOff, itinBadge)`.
- Auto-fit: `map.js` → `autoFitMapToItineraryDaySpots()`.
- Apply/clear day: `aap.js` → `applyItineraryDayFilter()`; V6 wrapper + paused categories in `filter_v6.js` (`chooseDay`, `clearDay`, `hookApplyDay`).
- Spot card: `map.js` → `revealMapItemDetailTrayHUD()`; V6 polish in `ui_v6.js` → `polishSpotCard()`.
- Spots pill (to swap for the day bar): `ui_v6.js` → `refreshSpotsPill()` / `#v6SpotsPill`.
- Badge CSS: `.itin-map-badge` in `style.css` (old styling).

### Open decisions (answer before building)
1. **Skip stop** — save a new `isSkipped` state in itinerary data (synced to the sheet backend) **or** a local-only "hide for today"?
2. **Walking time** — estimate from straight-line distance (instant, offline) **or** ask OSRM `foot` for real routes (accurate, 1 request per leg; OSRM demo server is already used by Directions)?

### Suggested build order
Pins + ranges → route styling + direction → day bar + "Up next" → stop card context → states (overdue/skipped/now) → far-away legs + off-screen chip → animations → multi-day swipe.

</details>

---

## 10. ✅ Itinerary planner revamp (built 2 Dec, `planner_v6.js`)

Replaces `generateIntelligentItinerary()` and `executeRecalculateEngine()` (same data shape). Uses real per-weekday opening hours (incl. split hours), visit length for every sheet category, fixed times only for real bookings ("booked for 19:30"), optional **Staying at** base (saved spot / address via Nominatim / "My location" / city centre), one dense area per day, lunch + dinner at meal times (number of "Food" entries = meals), distance-based travel (walk / transit / train-or-car), sunset for viewpoints, rain → outdoor last, Relaxed = max 5 sights + 30 min break, near-duplicate rows skipped, `_reason` on every stop, `_planNotes` (day notes, trip notes, day trips ≤ 200 km with "Add as day", too-far list). Recalculate re-plans the rest of today from now + GPS/last done stop, keeps bookings, carried stops only fill spare time on future days, overflow → existing suggested-day banner + Undo.

Before/after on the 7 Paris test itineraries: closed-venue clashes 12 → 0, too-tight gaps 28 → 0, legs > 50 km 8 → 0, meals at odd times 12 → 0, false fixed times 9 → 0.

**Follow-ups:** sync `config.base` + `_planNotes` size check with the Apps Script sheet; real transit times (OSRM/GTFS); let users pin a stop's time manually; data clean-up of far-away spots filed under Paris (see item 7).

---

## 11. ✅ Itinerary tab V6 (built 2 Dec, `itin_tab_v6.js`)

Trips list grouped Happening now / Upcoming / Past (progress, next stop, weather, star), day agenda with travel legs, day summary (stops, hours, km on foot, cost, weather) and Route · Add stop · Share. One sheet per stop: directions, done, star, details, start time, length, keep this time (pin), booked time, confirmation code, ticket link, note, price, swap (3 nearby + open + similar), move to another day, skip (stays greyed), remove. Drag (or arrow keys on the handle) to reorder; times re-flow and warn about closed places, tight travel and odd meal times. Undo snackbar on every change. Add stop picker (also "Add to trip" on the map spot card). Google Maps route for the rest of the day, .ics export (trip or day, 30 min reminders), share as text / read-only `#trip=` link (compressed, viewer with "Save a copy") / print-PDF. Sync: slim payload (~60% smaller), `updatedAt` newest-wins merge with a notice, offline queue with Saved / Saving / Offline status. Creation form, calendar, empty state, menu, recalc results and delete dialog restyled.

**Follow-ups:** Apps Script could return real success for saves (currently no-cors = "sent"); suggested/move banners still use old inline styles (CSS-overridden); swipe gestures between days; share link for very large trips can get long (~1.5 KB for 31 stops).

---

## 12. ✅ Saved Spots V6 (built 3 Dec, `spots_v6.js`)

Compact rows (~60–76 px, 7–8 per screen vs 2), grouped list. Sort: Smart (Nearest when you're within 30 km, else By area) · By area (neighbourhoods named after a well-known spot, small ones → "Elsewhere in the city", far spots grouped by town with km) · Nearest (distance bands) · By category · A–Z. Quick chips with counts: Open now / Open today · Book ahead · Has ticket · No location. Same place saved twice (same name within 400 m) folds into one row ("6 saves"). Itinerary-day mode lists the day's stops in order with times + "Show all spots". Row tap → shared V6 spot card (distance only when < 50 km); star from the row. Undo snackbar for star / visited everywhere (wraps `updateCloudAction`). "No booking required" no longer shown as an amber alert. Fixed an app-wide bug where a stale close animation hid the next spot card (map.js `dismissMapDetailTrayHUDCard`).

**Follow-ups:** real "Merge duplicates" and "Fix missing location" need Apps Script actions; swipe gestures on rows (Visited / Add to trip); opening hours use the phone's clock (fine when you're in the city).

---

## 13. ✅ Itinerary tab — audit 5 Dec; UX points 1–8 built 5 Dec (`trip_form_v6.js`, `itin_tab_v6.js`, `planner_v6.js`)

**Built:** non-destructive Edit trip details + Re-plan that keeps done / booked / pinned stops, notes, tickets, prices, day names and stops you added, with a "What changes" preview and Undo · trip focus mode (no search bar / map chips / + inside a trip; +106 px) · Map button per day and "Open in trip" from the map day sheet · 3-step trip form (range calendar, city + category counts, Breakfast/Lunch/Dinner switches, pace, time presets incl. past midnight, live preview with warnings) · success toasts vs inline errors; Recalculate says why it's off · day tools (+ add day, rename, day note, plan this day again, remove day, all with Undo) · today plans start from now · trips list "N trips hidden by …" + Plan again on past trips + Duplicate trip · "All days" overview with totals.

**Still open from the audit:** phone back button (history navigation), GPS error dialog interrupting tasks, and the tech list below. Also: deleting the trip that the map's day filter points at clears the city filter too (old guard in `getFilteredDatasetRows`).

Audited every flow in the phone preview (create, validation, date + time pickers, categories, build, day view, stop sheet, edit/rebuild, recalc, share, delete, long trips, city filter). Test trips only lived in memory; nothing was sent to the sheet.

### Bugs / risks found
- **Rebuild wipes progress (critical).** "Edit and rebuild" — even just renaming — regenerates the trip: done ticks, notes, confirmation codes, booked/pinned times, manually added stops are lost, with no warning and no undo.
- **Success shown as an error.** Build result and form errors both use `showFormErrorSpeechBubble`, so "“Trip” created — 2 days, 19 stops" appears under the heading "Missing Information:".
- **Overnight day window rejected.** 18:00–02:00 (nightlife) fails with "must be at least an hour" (and the same wrong heading).
- **Today-blind build.** A trip that starts today is planned from the morning start time even if it's already afternoon.
- **Categories with no spots in the city are accepted silently** (e.g. Beach in Paris → nothing, no message). The category list shows every category from every city, without counts.
- **"Tap in order" is misleading.** The planner no longer follows the order; tapping a category twice adds it twice ("Landmark → … → Landmark"). Meals are an invisible rule (number of "Food" taps = number of meals).
- **Disabled without a reason.** Build button (until all fields are valid) and Recalculate (future trips) are greyed with no explanation.
- **Location error dialog interrupts tasks.** "Can't find your location" pops over the trip form / time picker (map.js `_showGpsErrorModal`).
- **City filter hides trips silently.** With "Paris" selected, 2 of 9 trips disappear with no note.
- **No trip ↔ map link.** You can't jump from a day to the map's day view (only through the filter sheet), or back.
- **Screen space.** In a trip, the global search + map chips (108 px) and the trip header (123 px) leave ~460 px for stops; map chips don't apply here.
- **Date picker.** Tap every single day (no range); label says "2 Days Selected" without the dates; a "Non-sequential days" warning for something that's allowed.
- **Time picker** still the old pink drum style; no presets.
- **No day management.** Can't add/remove/rename a day or give it a note without rebuilding.
- **Phone back button** leaves the app instead of closing the open trip/sheet.

### Proposed UX direction (build order)
1. **Protect progress:** "Edit trip" becomes non-destructive (rename, base, notes, add/remove day) and "Re-plan" is a separate action that keeps done / booked / pinned / notes / added stops, shows what will change, and has Undo.
2. **Trip focus mode:** hide global search + map chips and the FAB inside a trip; add "View on map" on each day (and "Open in trip" from the map day bar).
3. **Create in 3 short steps:** Where & when (city, date range, staying at) → What (categories with counts for that city, meals as explicit Breakfast/Lunch/Dinner toggles, pace, evening option) → Preview (days, est. stops, warnings like "Beach: 0 in Paris") → Build.
4. **Pickers:** range date picker with "Sun 6 – Tue 8 · 3 days"; V6 time sheet with presets, end time may pass midnight.
5. **Honest feedback:** success toasts vs inline field errors; disabled actions explain why ("Recalculate works once your trip has started").
6. **Day tools:** add / remove / rename day, day note, "today" starts from now.
7. **Trips list:** "2 trips hidden by city filter · Show all", duplicate trip, "Plan again" for past trips.
8. **Trip overview:** all days at a glance (stops, km, cost per day + totals).

### Tech improvements (to raise usability)
- **Non-destructive re-plan:** merge new plan with user fields keyed by rowid; lock done / pinned / booked; diff summary + undo snapshot.
- **History-based navigation** (`history.pushState` per sheet / trip / day) so the phone back button behaves.
- **Itinerary schema version + migration** (v1 → v2) and light validation on load/sync; tombstones for deletes.
- **Apps Script JSON responses with CORS** for itineraries (real "saved" confirmation, server `updatedAt`, conflict detection) instead of no-cors fire-and-forget.
- **Per-trip timezone** (from Open-Meteo `timezone`) so "open now", "today" and times are right when planning from another country.
- **Real routing** for walking/transit legs (OSRM foot, cached per leg) with the current estimate as offline fallback.
- **Push reminders** via a free push service (e.g. Firebase Cloud Messaging free tier) or keep the .ics export as the reliable path.
- **Split `itinerary.js` (4.7k lines)** into modules; remove dead code (old renderers, `itineraryItems` D1–D3 deck, wizard, swap stub); replace wrapper chains with a small event bus.
- **Automated tests:** planner unit tests (Node) + Playwright smoke tests of the PWA on GitHub Actions (free for public repos).
- **Short share links** via an Apps Script read-only endpoint instead of long `#trip=` URLs.
- **GPS errors:** non-blocking banner, once per session.
- **Accessibility:** focus trap + return focus for sheets, `aria-modal`, reduced-motion, 44 px targets audit.

---

## 14. ✅ Bug — Stargazing planner "Pick a date" opened behind the planner (fixed 5 Dec)

**Cause:** the date overlay used z-index 70 while the restyled planner sits at 995, so the calendar opened invisibly *behind* it and only showed up after leaving the planner (then picking a date re-rendered a closed panel). **Fixed in `aap.js`:** new V6 date sheet above the planner (z 1000), single-night pick within the 16-day forecast (past/beyond disabled), month switch when the window crosses a month, "Back to this week", Cancel / tap outside / Esc, focus on the chosen day, closing the planner removes the sheet, double-tap can't open two, after picking it scrolls to the forecast and centres the chosen night (the old `scrollIntoView` pushed it under the sticky header).

---

## 2. ⚪ Stargazing data quirks

- Tonight's sky showed **"Best window: 12 AM – 12 AM"** (likely an empty/unsorted window when all hours score similarly). Code: `aap.js` → `_sgLoadAndRender()` / best-window calculation.
- Trip planner result for Matera showed **"Bortle undefined"**. Code: `aap.js` → planner (`_sgpSearch`, result rendering) and `map.js` light-pollution sampling (`_sgFetchLpTileImageData`).

## 3. 🟡 Rename profile when the server fails

`commitProfileRename()` in `aap.js` renames locally even if the backend call fails (errors are swallowed), so device and server names drift. Needs the Apps Script `rename_user` action to return success/failure, then show an error and keep the old name on failure.

## 4. 🟡 Tasks badge meaning

Avatar badge shows "9+" (Paris has 83 booking tasks). Option: count only urgency 3 ("Booking required", 46) for the badge, keep the full list in the sheet. Code: `aap.js` → `initTasksBadge()`, `_tasksComputeAction()`.

## 5. 🟡 Spell-check privacy

AI search sends every query to LanguageTool (`api.languagetool.org`) before searching. Decide: keep, or rely only on the built-in typo matching. Code: `smart_search.js` → `_ssSpellCorrect()`. The filter sheet now shows "Spelling corrected · searched for …" so the effect is visible.

## 6. ⚪ AI search quality on nonsense queries

"xqzvv plorbs wumbleton grink" was spell-corrected into real words and the AI returned "Azov Ports and Drinks" (152 spots). Server-side (`ai_assist_backend.gs`, `smart_search_process`) could reject low-confidence / no-vocabulary queries. Client already hides weak tags by default.

## 7. ⚪ City data clean-up (Google Sheet)

The `city` column mixes cities and countries ("Paris", "Spain", "France" with 1 spot). Give Spain/France spots real city names (Madrid, Barcelona…). Improves filter chips, currency and weather per city. Optional app feature: group cities under their country in the filter sheet.

## 8. ⚪ Weather/API load

List weather badges now fetch per ~10 km cell with caching and back-off (fixed 30 Nov), but ~170 cells across all spots still means many Open-Meteo calls on a cold load. Option: only fetch for cards in view (IntersectionObserver) in `aap.js` → `refreshAllWeatherBadges()`.

## 9. ⚪ Screens not yet reviewed in the V6 pass

- **Add spot** form and **AI assist** notepad (FAB satellites).
- **Stargazing spot detail** bottom HUD and **public holiday** notifier.

---

_Last updated: 5 Dec 2026_
