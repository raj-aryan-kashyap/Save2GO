# Save2Go — UI/UX improvement backlog (Apple HIG review)

Companion to `USER_FLOWS.md`. That file says **what the app does**; this file says **what to improve in the UI/UX, why, and how to check it is done**. Every item is tied back to a flow section and, where one exists, an issue ID from the `USER_FLOWS.md` issue register (§3).

Reviewed 12 Dec 2026 against the code in this folder (service worker `save2go-v5-r37`).

## How to read this backlog

| Field | Meaning |
|---|---|
| **ID** | `UX-X-nn` for an area item (X = A…F, same letters as the Parts of `USER_FLOWS.md`). `UX-0-nn` for a cross-cutting item that applies to the whole app. |
| **Severity** | **Critical**: an accessibility failure or a broken convention that confuses people. **High**: real friction, hard to read, or misleading. **Medium**: a weaker pattern or a small inconsistency. **Low**: polish. |
| **Lens** | The skill's five review lenses, in priority order: Accessibility → Conventions → Visual & craft → Interaction → Content & writing. |
| **Principle** | One of Apple's 8 design principles: Purpose, Agency, Responsibility, Familiarity, Flexibility, Simplicity, Craft, Delight. |
| **Flow · Register** | The `USER_FLOWS.md` section it concerns, and related register IDs. "new" means the register doesn't have it yet. A register ID means the functional bug is already logged and this item adds the UI/UX side of it; fix them together. |
| **Evidence** | What the app does today, with `file:line` and measured numbers. |
| **Why** | Apple guideline cited as `page.md › Heading` with a short quote, or "Judgment" when no page covers the point. |
| **Proposal / Acceptance** | The concrete change, and a check QA can run to close the item. |
| **Effort** | S ≤ ½ day · M 1–3 days · L more than 3 days. |

Status legend for tracking: ☐ open · ◐ in progress · ☑ done (edit the box in the heading when you work an item).

## Method, sources and limits

- **Review method:** the Apple Design skill that was supplied (`Apple_SKILL.md`): its eight principles, five lenses, severity rules and report format.
- **Guidelines:** 41 HIG pages, Apple's own text from developer.apple.com, cached for the review. Every quoted guideline was checked by script against that text; 89 quotes were checked, 3 mismatches were found and corrected. **Judgment** marks points no page covers.
- **Platform scope:** Save2Go is a web PWA, so the principles and foundations (accessibility, colour, typography, layout, writing) apply in full. iOS conventions (tab bars, sheets, gestures) are applied under *Familiarity*, because people use the app as a home-screen app on iPhone.
- **Measurements:** the app ran on localhost in a 390×780 phone frame with real data, with all writes blocked. A script measured every visible control and text node on these screens: Map, Saved Spots, Itinerary list, trip form, Weather, Currency and the open FAB. Contrast was computed from hex values with the WCAG formula, not estimated from screenshots.
- **Area reviews:** six reviews, one per Part (A–F), checked each finding against the code and against `USER_FLOWS.md`. I re-checked all 20 High items and a sample of the others in the code. Every `file:line` reference was checked by script (no out-of-range lines). Two line references were off by 2–10 lines and were corrected.
- **Limits:** these were not run on a physical iPhone: safe areas, the keyboard and focus-zoom, VoiceOver reading order, and haptics. Items that depend on them say "verify on device". The trip detail view, spot card and stargazing planner were reviewed from code; the scan didn't reach them.

## Summary

**Overall rating: Needs work.** No item is a hard Critical on its own, but app-wide contrast, the blocked zoom and the small targets come close. There are 20 High items across the areas and 5 High cross-cutting items.

- **Thesis:** "Your saved places, planned into real days, on one map." The app is at its best where planning and the map meet: numbered day pins, the "Now · until…" stop, legs with arrows and the "You're here" pulse. That is the **signature** to protect and build on.
- **What makes it feel finished already:** one violet accent, sentence-case copy, bottom sheets, and Undo snackbars instead of "Are you sure?" dialogs. The day-on-map states use shape + number + text, not colour alone. Reduced motion is handled on the newest pieces.
- **What holds it back:**
  1. Contrast: grey secondary text fails 4.5:1 almost everywhere, and white on violet buttons is 3.3:1.
  2. Fixed-px type and blocked zoom: people who need larger text have no way to get it.
  3. Controls of 32 px and below on the most-used rows (chips, close buttons, the done check, calendar days).
  4. Legacy screens that were never brought into V6: the stargazing results, the add-spot and AI modals, the route sheet, and the legacy itinerary banners. They still use 6–10 px type.
  5. Honest status: the app says "Starred" or "Saved" before the write has landed, shows "Good" air quality when the data failed, and says "Near you" when it is using the Lisbon default.
- **Remove one accessory (Craft):** the second accent colour. Pink still appears on the FAB gradient and other legacy places, next to the violet V6 accent (UX-B-24). One brand colour is enough.

### Counts

| Area | High | Medium | Low | Total |
|---|---|---|---|---|
| 0 · Cross-cutting | 5 | 6 | 1 | 12 |
| A · App shell, account, settings, sync, GPS, feedback | 3 | 15 | 7 | 25 |
| B · Map tab | 3 | 15 | 7 | 25 |
| C · Search & filters | 3 | 12 | 11 | 26 |
| D · Weather, sky, stargazing, currency, holidays | 5 | 15 | 4 | 24 |
| E · Saved Spots, add spot, AI Assist | 4 | 14 | 9 | 27 |
| F · Itinerary | 2 | 13 | 9 | 24 |
| **Total** | **25** | **90** | **48** | **163** |

No item is rated Critical. UX-0-03 (blocked zoom) is the closest; treat it as Critical if Android use matters. Area items marked "Fix with UX-0-xx" are delivered by that cross-cutting item.

## Suggested order of work

The skill's sequence is accessibility, then conventions, then craft, then polish. Items in the same bullet share code and should ship together.

**Now (one sprint): honesty and access**
- UX-0-01 contrast tokens + UX-0-02 primary button fill. This fixes about 70 % of the measured contrast failures with two token changes.
- UX-0-03 allow zoom + UX-0-04 text scaling + UX-0-05 targets ≥ 44 px on chips, close buttons, the done check and calendar days.
- Status honesty: UX-E-01 (write status), UX-F-15 ("Saved" only when confirmed), UX-D-04 (AQI), UX-D-03 ("Near you"), UX-D-15 (currency header), UX-A-06 (log-out copy + pending queue).
- Lost input and dead ends: UX-C-01 (keep the query), UX-E-02 (AI progress exit), UX-F-01 (banner ✕ reverts a plan).

**Next: conventions and consistency**
- UX-0-06 one sheet behaviour (grabber + swipe + focus), together with UX-B-02, UX-C-08, UX-F-08 and UX-A-17.
- UX-0-07 one Undo model, together with UX-A-16, UX-C-18, UX-E-15, UX-F-03, UX-F-17 and UX-D-21.
- UX-0-08 dialog semantics, together with UX-D-13 and UX-E-11.
- UX-B-01 keep the tapped pin visible, UX-B-03/04 the "+" button, UX-C-02 a pinned Filters chip, UX-C-10 the filter sheet keeping focus.
- Bring the legacy screens into V6: UX-D-01 (planner cards), UX-E-11 (add-spot / AI modals), UX-B-06 (route sheet).

**Later: craft and delight**
- UX-0-09 focus rings, UX-0-10 reduced-motion gaps, UX-0-11 increased contrast / light appearance, UX-0-12 copy pass. Then the Low items in each area.

---

## Cross-cutting items (whole app)

These came out of the measurements and repeated across several areas. Fix them once, centrally (tokens in `style.css:1633-1648`, shared helpers in `ui_v6.js` / `filter_v6.js`), rather than area by area. The area items they absorb are listed under each one.

### ☐ UX-0-01 · Raise the tertiary text colour to pass 4.5:1
- Severity: High · Lens: Accessibility · Principle: Flexibility · Effort: S
- Evidence: `--v6-text-3 #6f788b` (style.css:1643) is used for row meta, section hints, "Past · 7", "Feels like", and similar text at 12–12.5 px. Measured: 4.00:1 on the sheet `#121826`, 3.85:1 on the surface `#161c28`, and 2.97:1 on chips `#283044`. All are below 4.5:1 for text under 18.66 px bold. The weather sheet alone has 23 failing text nodes, and Saved Spots fails on every row. Legacy markup also uses Tailwind slate-500 (×112, 3.59–4.03:1), slate-600 (×67, 2.25–2.53:1) and slate-700 (×27, 1.65–1.85:1) for text.
- Why: `accessibility.md › Vision`: "Strive to meet color contrast minimum standards." The skill's floor (Lens 1) is 4.5:1 for text up to 17 pt.
- Proposal: set `--v6-text-3: #8c95a8`. That gives 5.89:1 on the sheet, 5.67:1 on the surface and 6.37:1 on the app background (computed). On chip backgrounds use `--v6-text-2` (5.70:1). Map the legacy slate text colours in a V6 override block: `.text-slate-500, .text-slate-600, .text-slate-700 { color: var(--v6-text-3) !important }` inside V6 containers. Keep hierarchy through size and weight, not ever-dimmer greys.
- Acceptance: re-run the contrast scan (method in the Method section). 0 text nodes under 4.5:1 on Map, Saved Spots, Itinerary, Weather, Currency and the filter sheet.
- Absorbs: UX-E-13, UX-F-05, UX-C-24, UX-B-19, UX-D-06 (contrast part), UX-E-22 (contrast part).

### ☐ UX-0-02 · Darken the filled-button violet so white labels pass
- Severity: High · Lens: Accessibility · Principle: Craft · Effort: S
- Evidence: white on `--v6-accent #8b7cf6` = 3.33:1. This is used for the "New trip" label (13.5 px), primary sheet buttons, day-pin numbers (UX-B-18) and the count badges ("1"). The avatar badge "9+" (white 11 px) measures 3.93:1.
- Why: `color.md › Best practices` / the skill's Lens 1: 4.5:1 for text under 18 pt. Skill Craft lens (its distillation of `branding.md`, not re-read here): brand colour belongs on primary actions, so those must be legible.
- Proposal: add `--v6-accent-fill: #6d5ae6` (white 4.93:1) for filled buttons, badges and pins. Keep `#8b7cf6` for accent text and icons on dark (5.13:1 on the surface), where it passes.
- Acceptance: every filled violet control with white text is ≥ 4.5:1 in the scan.
- Absorbs: UX-B-18, UX-A-08 (danger button: same approach with a red fill of ≥ 4.5:1).

### ☐ UX-0-03 · Allow pinch-zoom
- Severity: High (borderline Critical) · Lens: Accessibility · Principle: Flexibility · Effort: S
- Evidence: `index.html:5` sets `maximum-scale=1.0, user-scalable=no`. iOS Safari ignores it, but some Android browsers honour it. Together with the fixed-px type (UX-0-04), a person with low vision on those browsers has no way to enlarge text.
- Why: `accessibility.md › Vision`: "Support larger text sizes." Apple asks for "at least 200 percent" enlargement.
- Proposal: use `width=device-width, initial-scale=1, viewport-fit=cover`. Stop the map page from zooming with a pinch by using Leaflet's own touch handling (it already captures gestures on the map), not the viewport. **Dependency:** once the cap is removed, iOS zooms into any input under 16 px when it gets focus, so ship this together with UX-A-19 / UX-E-06 / UX-D-17 (inputs ≥ 16 px).
- Acceptance: on Android Chrome, pinch-zoom works on the Saved Spots and Itinerary tabs. Focusing any input on an iPhone doesn't auto-zoom.

### ☐ UX-0-04 · Let text follow the system text size
- Severity: High · Lens: Accessibility · Principle: Flexibility · Effort: L
- Evidence: almost all V6 type is set in px (style.css: 22 rules at 7–10.5 px and most other rules at 11–15 px). There's no `-apple-system-body` or rem-based scale, so the installed PWA ignores iOS Dynamic Type and Android font scale. The source still holds `text-[9px]` ×117, `text-[8px]` ×62 and `text-[7px]` ×11, plus inline 6–10 px in itinerary.js and map.js. These are on the legacy and secondary screens (stargazing cards, legacy itinerary banners, route sheet, tasks).
- Why: `typography.md › Supporting Dynamic Type` and `typography.md › Ensuring legibility`: the default is 17 pt and the minimum is 11 pt on iOS.
- Proposal: (1) Set `html { font: -apple-system-body }` on iOS (with a 16–17 px fallback) and convert the V6 scale to rem: body 1 rem, meta 0.8125 rem (13 px minimum), captions 0.75 rem (12 px), with nothing below 11 px. (2) Remove every `text-[6–10px]` from the reachable UI (list from `grep -n "text-\[[6-9]"`). (3) Check that layouts survive 200 % text: rows wrap, and nothing is clipped.
- Acceptance: with iOS Settings › Display › Text Size at its largest, body text grows and no reachable screen shows text under 11 px. `grep` finds no `text-[6`/`7`/`8`/`9px]` in reachable markup.
- Absorbs: UX-D-01, UX-B-06, UX-B-15, UX-C-25, UX-E-22 (size part), UX-F-01 (10 px banner copy).

### ☐ UX-0-05 · Bring every primary target up to 44 px (28 px absolute minimum with spacing)
- Severity: High · Lens: Accessibility · Principle: Flexibility · Effort: M
- Evidence (measured): filter chips 32 px tall. Quick chips 30 px. Close buttons 32×32 on weather, currency and the trip form, and 28×28 on the add-spot and AI modals. Calendar days 46×38. Done check 28×28. "Plan again" 72×27. "Show all" 51×20. Sort select 73×20. Star trip 32×32. Bottom-tab hit areas 67×42 and 45×42, and the "Map" label itself only 23×42. Currency quick amounts 32 px. Swap 34×34.
- Why: the skill's Lens 1, distilled from `accessibility.md`: 44×44 pt default and 28×28 pt minimum on mobile. "Spacing between controls matters as much as size."
- Proposal: keep the visual size but grow the hit area with padding or a `::before` inset of `-6px`: chips to 44 px hit height (visual 32), close buttons to a 44 px hit area, and calendar days to 44 px tall. The done check becomes a 44 px hit area around the 28 px ring. Make the whole bottom-tab cell tappable (each tab `flex:1`, height ≥ 49 px).
- Acceptance: the target scan reports 0 primary controls under 44 px in either dimension, and 0 controls of any kind under 28 px.
- Absorbs: UX-A-10, UX-A-11, UX-A-18, UX-B-08, UX-B-16, UX-C-04, UX-D-14, UX-E-10, UX-E-12, UX-F-04.

### ☐ UX-0-06 · One sheet behaviour everywhere: a working grabber, swipe down, Escape, focus in and out
- Severity: Medium · Lens: Conventions · Principle: Familiarity · Effort: M
- Evidence: several V6 sheets draw a grabber but have no drag-to-dismiss (filter sheet, spot card, itinerary sheets: UX-C-08, UX-B-02, UX-F-08). Focus isn't moved into a sheet when it opens or back to its trigger when it closes (UX-C-10, UX-A-17).
- Why: `sheets.md › iOS, iPadOS`: "A grabber shows people that they can drag the sheet to resize it". `modality.md › Best practices`: "Always give people an obvious way to dismiss a modal view."
- Proposal: one shared `v6Sheet` helper in `ui_v6.js` with: a grabber that drags (a dismiss threshold of 30 % or a fast flick), Escape to close, focus moved to the sheet title when it opens, focus returned to the trigger when it closes, background made `inert`, and `role="dialog" aria-modal="true" aria-labelledby`. Move all V6 sheets onto it.
- Acceptance: every sheet can be dismissed by dragging the grabber, by Escape and by its close button, and focus returns to the control that opened it.

### ☐ UX-0-07 · One Undo model
- Severity: Medium · Lens: Interaction · Principle: Agency · Effort: M
- Evidence: Undo lives only in a 5 s snackbar, and each new action replaces the previous one (UX-A-16, UX-E-15, UX-F-03). Some destructive actions have no Undo: the clear actions in the filter sheet (UX-C-18), deleting a stargazing place (UX-D-21), and pin / booking clear / day note in the itinerary (UX-F-17).
- Why: `undo-and-redo.md › Best practices`: "Help people predict the results of undo and redo as much as possible."
- Proposal: a small undo stack (last 5 actions, 10 s per snackbar, extended while touched). Every destructive or bulk change goes through `v6Snack({undo})`. The snackbar's Undo button gets a 44 px hit area and is announced by `aria-live`.
- Acceptance: each action in the list above shows Undo, and two quick actions can both be undone.

### ☐ UX-0-08 · Real dialog semantics for every modal
- Severity: Medium · Lens: Accessibility · Principle: Familiarity · Effort: M
- Evidence: `role="dialog"` appears 13 times and `aria-modal` 7 times in total. The weather, currency, add-spot and AI modals and the GPS dialog are missing one or both (UX-D-13, UX-E-11, UX-A-01).
- Proposal: route them through the UX-0-06 helper.
- Acceptance: VoiceOver announces "dialog" plus its title for every modal, and swipe navigation stays inside it.

### ☐ UX-0-09 · Visible keyboard / switch focus
- Severity: Medium · Lens: Accessibility · Principle: Flexibility · Effort: S
- Evidence: `:focus-visible` appears in only 4 rules, and `outline:none` / `outline:0` appears in 8 rules (style.css).
- Proposal: add a global `:focus-visible { outline: 2px solid var(--v6-accent); outline-offset: 2px }` and remove the blanket `outline:none`.
- Acceptance: tabbing through the Map, Spots and Itinerary tabs shows a ring on every control.

### ☐ UX-0-10 · Close the reduced-motion gaps
- Severity: Medium · Lens: Accessibility · Principle: Flexibility · Effort: S
- Evidence: reduced motion is handled in 6 places (style.css:1387, 1483, 2321, 2741, 3140, 3158; itin_map_v6.js:30). It's not handled for map fly-to, the FAB radial, the infinite holiday pulse, the star burst or the list FLIP (UX-B-22, UX-A-20, UX-D-22, UX-F-18).
- Why: `motion.md › Best practices`: "Make motion optional."
- Proposal: a single `const RM = matchMedia('(prefers-reduced-motion: reduce)')` in ui_v6.js. When it matches, use `map.setView(..., {animate:false})`, stop infinite animations, and use fades instead of slides.
- Acceptance: with Reduce Motion on, nothing animates longer than 200 ms and nothing loops.

### ☐ UX-0-11 · Answer "Increase contrast" (and decide on light appearance)
- Severity: Low · Lens: Visual & craft · Principle: Flexibility · Effort: M
- Evidence: there's no `prefers-contrast`, `prefers-reduced-transparency` or `prefers-color-scheme` handling. The app is dark-only (`theme-color #0b0f17`, index.html:20).
- Why: `dark-mode.md › Best practices`: "Avoid offering an app-specific appearance setting." Apple expects apps to follow the system appearance. Judgment: dark-only is a reasonable product choice for night use and stargazing, so keep it as the identity, but at least respond to Increase Contrast.
- Proposal: add `@media (prefers-contrast: more)` to raise the line colour to `#3a4560`, text-3 to text-2, and make sheet surfaces opaque. A light theme is optional, and only if users ask for it.
- Acceptance: with Increase Contrast on, separators and secondary text are visibly stronger.

### ☐ UX-0-12 · One copy pass: sentence case, no developer words, errors that say how to fix
- Severity: Medium · Lens: Content & writing · Principle: Craft · Effort: S
- Evidence: Title Case survives in legacy screens ("Maps Link", "Show Route", "Clear Route"; saved-search names forced to Title Case). Developer text reaches users ("verifying data structure…", "OSRM error 400", "gemini-1.5-flash in AI_ASSIST_CONFIG", "Bortle undefined"). See UX-A-14, UX-B-13, UX-C-14, UX-D-02, UX-D-19, UX-E-04, UX-E-24.
- Why: `writing.md › Best practices`: "avoiding jargon and gendered terminology". The skill's Lens 5: errors say what went wrong and how to fix it.
- Proposal: update `Save2Go_UI_Strings.xlsx` as the source of truth, then apply it. A one-line rule for every error: what happened, plus what to do next.
- Acceptance: `grep` finds no Title Case button labels and no "OSRM", "Raw:", "AI_ASSIST_CONFIG" or "undefined" in user-visible strings.

---

## Part A — App shell, account, settings, sync, GPS, feedback
Flows reference: `USER_FLOWS.md` › Part A. HIG pages used: accessibility.md, alerts.md, feedback.md, loading.md, launching.md, managing-accounts.md, privacy.md, settings.md, tab-bars.md, modality.md, writing.md, onboarding.md.

### ☐ UX-A-01 · Stop the GPS error dialog from interrupting tasks and killing tracking
- Severity: High
- Lens: Interaction
- Principle: Agency
- Flow: Part A › 9.2 GPS error dialog, 9.1 Start and live tracking · Register: A-04 (functional), A-25
- Evidence: A transient `watchPosition` TIMEOUT or UNAVAILABLE raises `#gpsInstructionsOverlayModal` (z-9999, full-screen scrim) over whatever the user is doing and stops the watch (map.js:822-862). The dialog has no backdrop dismiss, no Escape, no `role="dialog"` (index.html:95-104). A 20 s hard timeout raises it too (map.js:747-761). The same alert-style dialog is used for a recoverable signal glitch and for a hard permission block.
- Why: `alerts.md › Best practices`: "Use alerts sparingly." and "Avoid using an alert merely to provide information". Judgment: a passing signal loss is status, not an alert. `feedback.md › Best practices`: "display status information in a passive way".
- Proposal: Reserve the modal for PERMISSION_DENIED only. For TIMEOUT/UNAVAILABLE keep the watch running and show a passive status in the existing hub "Location" row and map location control ("Searching for GPS…"). Raise at most one non-modal toast per session with a "Try again" action. Add `role="alertdialog"` and focus management to the remaining modal.
- Acceptance: Simulate a TIMEOUT error while the trip form is open: no modal appears, the form keeps focus, tracking restarts, and a single passive indicator shows. PERMISSION_DENIED still shows the modal once.
- Effort: M

### ☐ UX-A-02 · Do not ask for location at launch, before sign-in and without context
- Severity: Medium
- Lens: Conventions
- Principle: Agency
- Flow: Part A › 1.1 Boot sequence step 6, 9.2 · Register: new (related A-04/A-25)
- Evidence: `startLiveHardwareGPSTracking()` runs on every boot with the camera pre-locked (aap.js:7744-7748), before the landing is dismissed and before the user has tapped anything location-related. On a first visit the browser prompt therefore appears over the loader/landing with no app-side explanation. The "blocked" dialog can then sit under the landing and surface after sign-in (flows doc 9.2).
- Why: `privacy.md › Requesting permission`: "Avoid requesting permission at launch unless the data or resource is required for your app to function."
- Proposal: Defer the first request until the user opens the Map and taps the locate control, or show a one-line pre-prompt ("Show where you are on the map? Your location stays on this device.") with "Not now". Only auto-start silently when permission is already granted (`navigator.permissions.query`).
- Acceptance: Fresh profile, first launch: no browser location prompt appears until the user taps the locate control. A returning user who already granted permission still gets the blue dot at launch.
- Effort: M

### ☐ UX-A-03 · Replace the static, blocking launch loader with progress and a fallback
- Severity: Medium
- Lens: Interaction
- Principle: Responsibility
- Flow: Part A › 1.1 Launch loader · Register: A-03, A-40 (functional), A-02
- Evidence: `#mapCanvasWarmupLoader` is fixed, z-99999, `pointer-events:all`, `touch-action:none` (index.html:57-62). The status text is a constant "Loading your map…". It blocks all touches for up to 3 s (map.js:453) or 10 s (aap.js:7752), and forever if Leaflet fails (A-03). A first install also reloads once (A-02), so the loader runs twice.
- Why: `loading.md`: "Show something as soon as possible." Also `loading.md`: "Clearly communicate that content is loading and how long it might take".
- Proposal: Keep the 64 px mark and indeterminate bar (they are quiet and on-brand). Add state-driven text: "Loading your map…", then after 4 s "Still loading… you can keep waiting or use saved data", or "You're offline. Showing saved spots" when `navigator.onLine` is false. Add a "Continue anyway" button at 8 s that hides the loader. If Leaflet is missing, show "Couldn't load the map" with Retry.
- Acceptance: With network throttled so tiles do not load, the text changes at 4 s and a "Continue anyway" control is tappable at 8 s. With Leaflet blocked, the loader shows an error state, not an endless bar.
- Effort: S

### ☐ UX-A-04 · Make the offline/sync state visible beyond a colour dot, and keep it current
- Severity: High
- Lens: Accessibility
- Principle: Responsibility
- Flow: Part A › 1.4 Offline behaviour, 5.2 Avatar button, 8 Sync · Register: A-06, A-07, A-05 (functional)
- Evidence: Connectivity is shown only as an 11×11 px dot on the avatar (style.css:1705-1709) that copies the colour of a hidden legacy indicator (ui_v6.js:95-108: green or amber). `setupNetworkListeners()` is never called (A-06), so the dot stays green after going offline. The text states ("Synced Live Data", "Offline Mode") exist only inside the closed hub row. The avatar `aria-label` is static "Account, sync, tasks and settings" (index.html:117), so VoiceOver users never hear the state. Sign-in sets "Synced Live Data" before the first sync returns (A-07). No "last synced" time anywhere.
- Why: `accessibility.md › Color and effects`: "Convey information with more than color alone." Also `feedback.md › Best practices`: "integrating status feedback into your interface" near the items it describes.
- Proposal: (1) Call `setupNetworkListeners()` on load, and on `offline` show a persistent slim banner under the header, "Offline. Showing saved spots", with `role="status"`; remove it on `online` and auto-sync. (2) Put a text state in the hub row ("Synced 14:32" / "Offline, last synced 14:32"). (3) Update the avatar `aria-label` to include state and task count: "Account. Offline. 3 tasks." (4) Add a shape cue to the dot (amber dot with a slash/cloud glyph) for colour-blind users.
- Acceptance: Toggle airplane mode with the app open: within 1 s the banner shows and the avatar label announces "Offline". The hub row shows a last-synced time. A colour-blind simulation can tell online from offline without hue.
- Effort: M

### ☐ UX-A-05 · Give pull-to-refresh and boot sync the same visible result as "Sync now"
- Severity: Medium
- Lens: Interaction
- Principle: Responsibility
- Flow: Part A › 8.1 Entry points, 8.3 Sync toast logic · Register: A-08, A-05
- Evidence: Hub/Settings "Sync now" gives a sticky toast "Syncing your spots…", an avatar ring and a result toast (ui_v6.js:159-176). Pull-to-refresh (aap.js:301-303), boot/sign-in (aap.js:506) and post-add sync (aap.js:643) show nothing once the "Refresh..." strip ends. If the response is JSON but not an array, the toast still says "Synced · N spots" (A-05).
- Why: `feedback.md › Best practices`: "display status information in a passive way so that people can view it". Also `feedback.md`: match the significance of the information to how it is delivered.
- Proposal: Route all entry points through one `runSync({source})` that returns `{ok, offline, error, count}`. Pull-to-refresh and boot show the avatar ring (passive); only manual sync and errors raise a toast. Success toast: "Up to date · 214 spots". Failure toast: "Couldn't reach the server. Showing saved spots." with a Retry action.
- Acceptance: Pull to refresh on Saved Spots: avatar ring shows while loading, then a result toast. Forcing a non-array response yields the failure toast, not "Synced".
- Effort: M

### ☐ UX-A-06 · Warn before Log out discards unsynced work, and say what is lost in plain words
- Severity: High
- Lens: Content & writing
- Principle: Responsibility
- Flow: Part A › 3.C Log out, 13 › F6 · Register: A-18 (functional); UX angle new
- Evidence: Confirm copy: "Offline data on this device will be cleared. Your spots stay safe in the cloud." (aap.js:7680-7686). The action runs `localStorage.clear()` (aap.js:7693), which also removes queued itinerary edits `v6_itin_pending_*`, the device id and all preferences. The copy implies only a cache is cleared. Log out is a one-tap red row in the profile sheet (index.html:1562).
- Why: `alerts.md › Best practices`: "when people take an uncommon destructive action that they can't undo, it's important to display an alert". The alert must then be accurate. `writing.md`: "be clear about what" happened and avoid jargon.
- Proposal: If the pending queue is non-empty: title "Log out with unsynced changes?", body "2 trip changes haven't synced yet and will be lost.", buttons "Cancel" / "Sync, then log out" (primary) / "Log out anyway" (destructive). If empty: "Log out?" / "This clears your settings on this device. Your spots and trips stay in the cloud." Do not wipe the device id.
- Acceptance: With one queued offline edit, Log out shows the changed-count warning and the "Sync, then log out" path flushes the queue first. With an empty queue the copy names settings, not "offline data".
- Effort: M

### ☐ UX-A-07 · Do not list every profile on the landing without any protection
- Severity: Medium
- Lens: Conventions
- Principle: Responsibility
- Flow: Part A › 2 Landing, 3.A Switch profile · Register: new (related A-10, A-11)
- Evidence: The landing "Continue as" list is built from the server `get_users` list (aap.js:329-357; ui_v6.js:542-565). One tap on any row signs the user in as that profile, with no password and no confirmation. Flows doc 2: "No password / authentication of any kind — profiles are display names only." Anyone with the URL sees every other person's name and can open their itineraries.
- Why: `managing-accounts.md`: "Delay sign-in for as long as possible", and a person's name is personal data (`privacy.md › Requesting permission`: ask only for what's needed). Judgment: showing other people's names to every visitor is a privacy leak.
- Proposal: Show only profiles created on this device (the `compass_registered_users` entries this device registered or switched to), not the global server list. If shared-sheet semantics must stay, rename the section "Profiles on this device" and add a short explainer. Optional later: a 4-digit PIN per profile.
- Acceptance: On a device that never used profile "X", the landing does not show "X". The create-profile path still works.
- Effort: M

### ☐ UX-A-08 · Fix the danger button contrast and make dialogs consistent
- Fix with: UX-0-02 (cross-cutting)
- Severity: Medium
- Lens: Visual & craft
- Principle: Craft
- Flow: Part A › 6.1 Settings confirm/result modals, 11 Feedback components · Register: new (A-27 related)
- Evidence: Danger confirm and purge buttons are `#dc4646` with white 15 px/500 text (style.css:2114): luminance ratio 4.20:1 (computed here), below 4.5:1 for text under 18.66 px bold. Primary buttons are white on #8b7cf6 at 3.33:1 (lead measurement). Four independent dialog systems exist: `#v6Dialog` (z 100000, ui_v6.js), `#settingsConfirmModal` (z 2000) and `#settingsResultModal` (z 2001) (index.html:1749, 1807), `#thematicConfirmModal` (index.html:2182), and `#gpsInstructionsOverlayModal` (z 9999). They are skinned by a long `!important` override block (style.css:2348-2380, 2101-2125), so they could stack in any order (A-27).
- Why: `accessibility.md › Color and effects`: "Strive to meet color contrast minimum standards." Judgment: one visual language for all dialogs.
- Proposal: Darken the destructive fill to #b42c2c or lower (white contrast about 6.5:1) and the primary fill to #6d5ce0 or lower (white contrast about 4.7:1). Funnel all dialogs through `v6Confirm`/`v6Alert` (one component, one z-index). Queue instead of resolving a pending confirm as "Cancel" (ui_v6.js:600).
- Acceptance: Contrast checker shows at least 4.5:1 for button label vs fill on both. Trigger GPS error while a confirm is open: only one dialog is visible and the confirm is not silently cancelled.
- Effort: M

### ☐ UX-A-09 · Move overlay chrome out from under the status bar and home indicator (verify on device)
- Severity: Medium
- Lens: Conventions
- Principle: Familiarity
- Flow: Part A › 4 Bottom navigation, 5 V6 header, 1.3 Manifest · Register: new
- Evidence: `apple-mobile-web-app-status-bar-style="black-translucent"` (index.html:18) lets content run under the status bar, but the viewport has no `viewport-fit=cover` (index.html:5). The header deck padding is a fixed `12px 12px 0` (style.css:1653) with no `env(safe-area-inset-top)`. The bottom nav is a fixed `h-[76px]` with `py-4` (index.html:1110) and no `env(safe-area-inset-bottom)`; `env()` is used for sheets (style.css:1858, 1966) and only in one trip-focus header rule (style.css:3050). Whether iOS reports non-zero insets without `viewport-fit=cover` was not run here: runtime Unverified.
- Why: `tab-bars.md › Best practices`: "Make sure the tab bar is visible" (not covered by the home indicator). Judgment for the safe-area handling in a PWA.
- Proposal: Add `viewport-fit=cover`. Pad the header with `calc(12px + env(safe-area-inset-top))`. Set the nav to `height: calc(60px + env(safe-area-inset-bottom))` with matching bottom padding. Raise the snackbar and FAB offsets by the same inset.
- Acceptance: On an iPhone with a notch/Dynamic Island and home indicator, installed to the home screen: the avatar and search bar sit below the status bar, and tab icons sit above the home indicator (at least 8 pt clearance).
- Effort: S

### ☐ UX-A-10 · Enlarge the bottom-tab hit areas and expose the selected tab
- Fix with: UX-0-05 (cross-cutting)
- Severity: Medium
- Lens: Accessibility
- Principle: Craft
- Flow: Part A › 4 Bottom navigation · Register: A-31 (a11y part)
- Evidence: Tabs measure 67×42 and 45×42 px; the Map tab hit area is 23×42 px (lead scan). Each button is content-sized inside a `justify-around` flex bar (index.html:1110-1119). Labels are 11 px (style.css:1904). Inactive tabs lose colour only (slate-500 at 3.87:1) and the bar has no `aria-current`/`role=tablist` (index.html:1111-1119).
- Why: `accessibility.md › Controls`: iOS default 44×44 pt, minimum 28×28 pt. `tab-bars.md › Best practices`: "Include tab labels to help with navigation."
- Proposal: Make each tab `flex:1; min-height:49px` so the three tabs split the width equally (each about 130×49 px). Set `aria-current="page"` on the active tab. Raise inactive label colour to --v6-text-2 (#a3abbb, 7.7:1 on the bar). Keep the filled icon plus accent colour for the active state.
- Acceptance: Each tab's hit rectangle is at least 44 px tall and at least 100 px wide at 390 px viewport. Inactive labels pass 4.5:1. VoiceOver reads "Map, current page".
- Effort: S

### ☐ UX-A-11 · Make the avatar menu announce state and badge, and size its targets
- Fix with: UX-0-05 (cross-cutting)
- Severity: Medium
- Lens: Accessibility
- Principle: Responsibility
- Flow: Part A › 5.2 Avatar button, 5.3 Account hub · Register: A-26, A-31
- Evidence: The avatar is 44×44 (style.css:1697) with a white 11 px badge on #d4537e = 3.93:1 (style.css:1710-1716, lead). It shows "9+" while the hub shows up to "99+" (A-26). Two different caps for one number. `aria-haspopup="true"` is set but `aria-expanded` is never updated and the label is static (index.html:117; ui_v6.js:129-130). The hub is `role="menu"` but focus is not moved into it and not returned on close (flows doc 5.3). Hub sub-text is 12 px --v6-text-3 at 3.85:1 (style.css:1836).
- Why: `accessibility.md › Color and effects`: contrast minimums. Judgment: focus management for a popover menu.
- Proposal: Badge: bold 12 px on a darker #b83b66 (white about 5.4:1), cap at "9+" in both places, and add the count to the avatar `aria-label` ("Account, 9 or more open tasks"). Set `aria-expanded` on open/close. Move focus to the first hub row on open and return it to the avatar on close. Raise hub sub-text to --v6-text-2.
- Acceptance: VoiceOver announces "Account, 5 open tasks, collapsed". Badge contrast at least 4.5:1. Closing the hub returns focus to the avatar.
- Effort: S

### ☐ UX-A-12 · Add an install hint for iPhone and expose the update moment
- Severity: Low
- Lens: Interaction
- Principle: Flexibility
- Flow: Part A › 1.2 Service worker, 1.3 Manifest/install · Register: A-33, A-02
- Evidence: No `beforeinstallprompt` or `appinstalled` handling anywhere (flows doc 1.3). On iOS Safari there is no native install prompt at all, so the only route is Share, then Add to Home Screen, which the app never mentions. Updates are applied by a silent `location.reload()` on `controllerchange` (index.html:42-47), which also fires on first install (A-02) and discards anything typed.
- Why: `onboarding.md`: "Consider providing a collection of context-specific tips instead of a single onboarding flow." Judgment for the PWA update pattern.
- Proposal: After the second successful session, show a dismissible one-line tip on iOS Safari: "Add Save2Go to your Home Screen: tap Share, then Add to Home Screen." On Android, use `beforeinstallprompt` behind an Install row in Settings. Replace the silent reload with a snackbar, "Update ready", with a "Reload" action, and only reload automatically when there is no focused input.
- Acceptance: iOS Safari (not standalone): tip appears once and is not shown again after dismissal. A deploy shows "Update ready" and does not reload while a field is focused.
- Effort: M

### ☐ UX-A-13 · Keep Settings small, and remove the admin purge from the consumer sheet
- Severity: Medium
- Lens: Conventions
- Principle: Simplicity
- Flow: Part A › 6 Settings sheet, Flow 6.B · Register: A-20, A-21, A-19 (UX angle new)
- Evidence: Every user sees "Danger zone" with "Clear itinerary" and "Delete online history — Admin password required" (index.html:1721-1728). The backend (repo copy) also deletes all registered profiles, which the UI never says (A-20); a wrong password closes the modal and Settings (A-21). "Clear itinerary" says "Removes all saved itineraries on this device" but the cloud copies return on the next sync (A-19). The About row shows "Version: Loading..." / "Specs: Detecting..." placeholders (index.html:1711-1713) with hardware guessed from the UA.
- Why: `settings.md › Best practices`: "Minimize the number of settings you offer." `alerts.md`: uncommon destructive actions need accurate confirmation.
- Proposal: Remove "Delete online history" from the consumer UI (move behind a long-press on the version line, or to a separate admin URL). Relabel the remaining row "Remove trips from this device" with sub-text "They'll come back next time you sync." and use the result "Trips removed from this device". Show "Version 6.0.0" only; keep device id behind a "Copy support info" action.
- Acceptance: A normal user's Settings has no admin-password row. After "Remove trips from this device" the confirm and result copy match the observed behaviour after the next sync.
- Effort: S

### ☐ UX-A-14 · Align copy to the sentence-case house style and drop internal jargon
- Severity: Low
- Lens: Content & writing
- Principle: Craft
- Flow: Part A › 5.3 Account hub, 6 Settings, 4 Bottom nav · Register: new
- Evidence: Mixed capitalization in user-visible status text: "Synced Live Data", "Offline Mode", "Loading Cache...", "Checking cloud..." (aap.js:6961-6974; shown in the hub row via ui_v6.js:110-112). The tab label is "Saved Spots" (index.html:1114) while the Tasks tab says "Saved spots" (index.html:1586). Settings sub-text: "Get the latest spots from the sheet" (index.html:1705) exposes the Google Sheet backend; "Delete online history" is vague. The GPS primary button default is "Got It" while runtime text is "OK" (index.html:103 vs map.js:667). Three-dot ASCII "..." versus "…" is mixed.
- Why: `writing.md`: "Choose simple, plain language"; also `alerts.md`: "use sentence-style capitalization". Brief: only mixed capitalization is flagged.
- Proposal: Strings: "Up to date", "Offline", "Checking…", "Loading saved data…"; tab "Saved spots"; sync sub-text "Get the latest spots"; GPS buttons "OK" (blocked) and "Try again"/"Not now". Use a real ellipsis throughout.
- Acceptance: A string scan over aap.js/ui_v6.js/index.html finds no Title Case status text and no "..." in visible strings.
- Effort: S

### ☐ UX-A-15 · Fix the toast tone, persistence and position
- Severity: Medium
- Lens: Interaction
- Principle: Responsibility
- Flow: Part A › 11 Global feedback components (v6Toast) · Register: A-05, A-29 (related); new
- Evidence: One shared `#v6Toast` at fixed `top:116px`, 13 px, auto-hides after 2400 ms (ui_v6.js:178-192; style.css:1939-1948). Tone is a 1 px border colour only: green `ok` or amber `warn` (style.css:1949-1950), with no icon or label. A sync failure uses the same 2.4 s, with a message of about 55 characters, so it can disappear before it is read. A new toast replaces the old one's text and timer; identical consecutive text is not re-announced (flows doc 11).
- Why: `feedback.md › Best practices`: "match the significance of the information to the way it's delivered". `accessibility.md`: "Convey information with more than color alone."
- Proposal: Add a 16 px leading icon (check / triangle) per tone. Give errors `max(4000, 60 ms × characters)` and a dismiss/Retry action. Keep successes at 2.4 s. Re-trigger the live region by clearing text for one frame before setting it. Verify the position does not sit on top of the chip row on the Map tab, otherwise anchor below the header.
- Acceptance: A warn toast with 55 characters stays at least 4 s and shows an icon distinguishable in greyscale. Two identical toasts in a row are both announced by VoiceOver.
- Effort: S

### ☐ UX-A-16 · Keep more than one Undo, and size the snackbar action
- Severity: Low
- Lens: Interaction
- Principle: Agency
- Flow: Part A › 11 (v6Snack) · Register: A-38
- Evidence: A new snackbar overwrites the previous message and its Undo callback (filter_v6.js:111-128). The action button is padded 6 px/10 px with 13.5 px text (style.css:2600), which is about 30 px tall, and it disappears after 5000 ms. Colours are fine: #534ab7 on #e6e9ef is about 5.7:1.
- Why: Judgment: an Undo that can be silently dropped is not reliable. `accessibility.md › Controls`: 44×44 pt default.
- Proposal: Queue snackbars (the new one waits or the previous action commits) so no Undo is silently lost. Enlarge the action to min-height 44 px. Pause the timer while pressed or focused and extend to 8 s when a screen reader is on.
- Acceptance: Two quick deletes: both can be undone, or the first commits visibly before the second appears. Action target at least 44 px tall.
- Effort: S

### ☐ UX-A-17 · Make sheet targets and focus behave like real modals
- Severity: Medium
- Lens: Accessibility
- Principle: Craft
- Flow: Part A › 3 Profile sheet, 6 Settings, 7 Tasks, 6.1 modals · Register: A-31, A-41
- Evidence: Close buttons `.v6-x` and `.v6-sheet-close` are 32×32 (style.css:1981, 1864). The modals (Profile, Settings, Tasks, GPS, confirm) have no Escape, no focus trap or return and no `aria-modal` (index.html:95-104, 1527-1828). `aria-modal` count 7 of 13 dialogs per lead. The Back button exits the app from any sheet (A-41). Sheets close instantly while opening takes 0.28 s (style.css:1959-1976).
- Why: `modality.md`: "Always give people an obvious way to dismiss a modal view." `accessibility.md › Controls`: 44×44 pt default, 28×28 pt minimum.
- Proposal: Create one `openSheet(el)` helper: `aria-modal="true"`, focus first control, trap Tab, Escape closes, return focus to the opener, push a history entry so Back closes the sheet. Make the close hit area 44×44 while keeping the 32 px visual circle (padding or `::after`). Add a 0.2 s close transition.
- Acceptance: Open Settings on Android, press Back: the sheet closes and the app stays. Keyboard: Tab never leaves the sheet; Escape closes it and focus returns to the avatar.
- Effort: M

### ☐ UX-A-18 · Enlarge task row controls and fix nested interactive elements
- Fix with: UX-0-05 (cross-cutting)
- Severity: Medium
- Lens: Accessibility
- Principle: Craft
- Flow: Part A › 7 Tasks sheet · Register: A-31, A-26
- Evidence: Booked check is 26×26 (style.css:2086) and the mute bell 36×36 (style.css:2095), placed 12 px from each other inside a `role="button"` row (aap.js:8484-8500). The hit area for the check is below the 44 pt default. The meta text is 12.5 px --v6-text-3 at 3.85-4.31:1 (style.css:2092). The urgency dot is 7 px (style.css:2093) but it is paired with a text label, which is good. The badge on the avatar counts only Saved-tab tasks while the sheet also has an Itinerary tab (A-26).
- Why: `accessibility.md › Controls`: "44x44 pt" default; also `accessibility.md` contrast minimums.
- Proposal: Make the check a 44×44 hit target around the 26 px circle and the bell 44×44. Make the row a plain container (`<li>`) with the name as the one button that opens the panel, so the check and bell are siblings, not children. Raise the meta text to --v6-text-2. Label the badge in the hub sub-text ("3 saved-spot tasks").
- Acceptance: Tap targets of check and bell at least 44×44 at 390 px; the DOM has no button inside an element with `role=button`.
- Effort: M

### ☐ UX-A-19 · Use 16 px inputs so iPhone does not zoom on focus
- Severity: Medium
- Lens: Accessibility
- Principle: Craft
- Flow: Part A › 2 Landing, 3 Profile rename, 6.B purge modal, 5.1 Search bar · Register: A-30 (related)
- Evidence: `.v6-input` is 15 px (style.css:2041), the purge password input is 15 px (style.css:2115). iOS Safari zooms into fields below 16 px on focus; the app disables zoom through `user-scalable=no` (index.html:5), which iOS ignores, so the page can jump and stay zoomed after typing the profile name. Runtime Unverified (iOS behaviour from platform knowledge).
- Why: `accessibility.md › Text size`: "Support larger text sizes." Judgment for the iOS focus-zoom behaviour.
- Proposal: Set text inputs to `font-size:16px` and remove `maximum-scale=1.0, user-scalable=no` (A-30). If the 15 px look is wanted, keep visual size with `transform` scale on a wrapper.
- Acceptance: iPhone Safari/PWA: tap the "Your name" field; the viewport does not zoom or shift.
- Effort: S

### ☐ UX-A-20 · Reduce motion: loop animations and the holiday shake
- Severity: Low
- Lens: Accessibility
- Principle: Craft
- Flow: Part A › 12 Public holiday notifier, 5.2 syncing ring, 6/3 sheet motion · Register: A-32, A-36
- Evidence: `#holidayNotifierBtn` shakes infinitely, 2.8 s cycle, with no `prefers-reduced-motion` override (style.css:1263-1274). The sync ring and dot pulse run `v6Pulse 1s` (style.css:1932-1937). Sheet slide-in is 0.28 s and ignores reduced motion (A-36). The tap result is a speech bubble that never names the holiday ("Public holiday reminder! Check the calendar…", aap.js:8181-8227).
- Why: `accessibility.md › Motion`: "Be cautious with fast-moving and blinking animations." Judgment: honour `prefers-reduced-motion` for looping effects.
- Proposal: Shake only three times on first appearance, then stay still; under `prefers-reduced-motion: reduce` replace shake, pulse and slide with fades or static states. Show the name on tap: "Bastille Day today in Paris."
- Acceptance: With reduced motion on, no element animates continuously in Area A; the holiday button is static and its tap bubble includes the holiday name.
- Effort: S

### ☐ UX-A-21 · Explain "Profile" in the landing and remove the double-submit trap
- Severity: Medium
- Lens: Interaction
- Principle: Responsibility
- Flow: Part A › 2 Landing, Flow 2.B Create profile · Register: A-09, A-10, A-11 (functional)
- Evidence: "Create profile" has no busy state or in-flight guard (aap.js:359-418; index.html:1852), so a double tap registers twice. The landing shows no progress while `get_users` loads (aap.js:340-347), and on server error it shows only the create form with no message (A-10). Offline registration silently stays local (A-11). The tagline says "Your saved spots, trips and plans on one map." but not that a profile is just a name that scopes trips.
- Why: `writing.md › Write clear error messages`: "display it as close to the problem as possible, avoid blame". `feedback.md`: status near the item it describes.
- Proposal: On tap: disable the button, show "Creating…" with a spinner, re-enable on error. While loading profiles show a 2-row skeleton. On load failure show an inline message: "Couldn't load existing profiles. Check your connection, or create a new one." Add a one-line helper under "Create a profile": "Your name keeps your trips separate. No password needed."
- Acceptance: Double tap on the button issues one POST. Offline first launch shows the inline message, not a bare form.
- Effort: S

### ☐ UX-A-22 · Make the notification feature either real or absent
- Severity: Medium
- Lens: Conventions
- Principle: Agency
- Flow: Part A › 10 Notifications · Register: A-01
- Evidence: `notification.js` is never loaded (index.html:2197, 2830-2839) so reminders, proximity and lateness never fire, yet it is precached (sw.js:29-30) and there is no Settings control. Its init would call `Notification.requestPermission` at first run (notification.js:947-966) and send emoji titles ("📍 N Spots Nearby", "🚨 Running Late") with no opt-out.
- Why: `privacy.md › Requesting permission`: "wait to request permission until people actually use an app feature that requires access". `settings.md`: give people control with minimal settings.
- Proposal: Either delete/stop precaching the file, or ship it behind an opt-in: a Settings switch "Trip reminders" that, when turned on, shows a one-line explainer ("Get a reminder before each stop. We'll ask your browser for permission.") then calls `requestPermission`. Offer separate switches for "Nearby spots" and "Running late" only if all three are kept. Remove emoji from titles.
- Acceptance: A fresh install triggers no notification permission prompt. Turning the switch on prompts once, with explanatory copy.
- Effort: M (opt-in) / S (removal)

### ☐ UX-A-23 · Remove the two-tier mixed result flow after Switch profile
- Severity: Low
- Lens: Interaction
- Principle: Simplicity
- Flow: Part A › 3.A Switch profile · Register: A-15
- Evidence: Switch uses a confirm ("Switch to X?", aap.js:7484-7491), then closes the sheet and shows a result modal "Session switched" (ui_v6.js:706). That is two modal steps to change a name that only affects itineraries, and previous-user smart-search chips and day filter remain (A-15). The confirm button is violet-to-pink gradient that is overridden to accent (style.css:2110).
- Why: `alerts.md`: "Avoid displaying alerts for common, undoable actions". Switching is undoable by switching back.
- Proposal: Switch immediately on tap of the row and confirm with a toast "Switched to Maya", with an Undo action (v6Snack). Reset per-user filters in the same step.
- Acceptance: Switching takes 1 tap, no modal. Undo returns to the previous profile.
- Effort: S

### ☐ UX-A-24 · Treat the hub as the single entry and keep it reachable in trip focus
- Severity: Low
- Lens: Interaction
- Principle: Flexibility
- Flow: Part A › 5 V6 header, 5.3 Account hub · Register: A-22
- Evidence: Sync, Tasks, Location, Settings and Profile are all behind one 44 px avatar (index.html:1237-1263); this is a good consolidation, but inside trip focus the whole header is hidden (style.css:3048; A-22), so those five actions are unreachable there. The search field's mode icon is `aria-hidden` and there is no submit button, only keyboard Enter (index.html:115, flows doc 5.1).
- Why: `tab-bars.md › Best practices`: "Make sure the tab bar is visible when people navigate to different sections of your app." Judgment for the header.
- Proposal: In trip focus keep a compact 44 px avatar in the trip header, or add "Account" as a row in the trip's "..." menu. Add a visible 44 px submit/search button inside the search field.
- Acceptance: Inside an open trip the user reaches Settings in two taps. On mobile the search can be submitted without the keyboard's Return key.
- Effort: S

### ☐ UX-A-25 · Cache map tiles around saved spots, or say the map needs a connection
- Severity: Low
- Lens: Interaction
- Principle: Responsibility
- Flow: Part A › 1.4 Offline behaviour, F2 · Register: A-34
- Evidence: Tiles are network-only (sw.js:159-160), so the map is grey offline even though the shell and spots load from cache. Nothing on the grey map explains it, and the loader leaves after 3 s (map.js:453).
- Why: `feedback.md`: show status near what it describes; `loading.md`: "Show something as soon as possible." Judgment for the offline map.
- Proposal: Until tiles are cached, show a passive caption in the map info pill: "Offline. Map tiles unavailable." Longer term, cache tiles for the visible area of each saved city (bounded, for example 50 MB).
- Acceptance: Offline with warm cache, the map view shows the caption; saved pins and the list still work.
- Effort: S (caption) / L (tile cache)

### What works in Part A (keep)
- Account hub (`#v6Hub`): five rows with icon, 14 px title and state sub-text; closes on backdrop, avatar, Escape and tab switch (ui_v6.js:668-670). A clean consolidation of the old header clutter.
- Landing: sentence case, 44 px input and button (style.css:2038-2043, 2341), inline validation messages with icon plus text (index.html:1850-1851), "Continue as" rows with initials and chevron, Enter submits only when valid.
- Destructive pattern in dialogs: plain titles, Cancel plus one action, red only when destructive (style.css:2363-2380); Cancel returns to the originating sheet.
- Launch loader: icon plus indeterminate bar, no text clutter, `role="status"`, reduced-motion fallback (style.css:2321).
- Bottom nav keeps icon plus text label on all three tabs and uses the accent colour for the active tab (style.css:1903).
- Sync from the hub: sticky "Syncing…" toast, avatar ring, and an explicit result toast with count (ui_v6.js:159-176); guard against repeats.
- Settings structure: grouped lists (Map / Data / Danger zone), switches with `aria-pressed` and labels, a 44×26 switch (style.css:2191), and danger rows at the bottom in red with a sub-text.
- GPS copy is blame-free and gives a next step ("Move near a window or outside, then try again.", map.js:669-675); "Not now" gives a safe exit.
- Snackbar Undo with legible colours (about 5.7:1) and a 5 s window; toasts use `aria-live="polite"`.
- Tasks urgency is conveyed by a dot plus a text label, not colour alone (aap.js:8493-8495).

---

## Part B — Map tab
Flows reference: `USER_FLOWS.md` › Part B. HIG pages used: maps.md, sheets.md, accessibility.md, color.md, typography.md, motion.md, playing-haptics.md, gestures.md (local cache only; no web fetches). Other points are labelled Judgment..

### ☐ UX-B-01 · Keep the tapped pin visible when the spot card opens
- Severity: High
- Lens: Interaction
- Principle: Purpose
- Flow: Part B › 5 Spot card tray (5.1 Open)  · Register: new (B-6 is the stepping variant)
- Evidence: `revealMapItemDetailTrayHUD` only snapshots the view and freezes auto-moves (`map.js:1679-1687`); it never pans. The card is a bottom sheet fixed to `bottom:0`, up to `max-height:82vh` (`style.css:2427-2430`, `2446`), with a 46 px primary row, 40 px tool row, 28 px fact chips, up to 30 vh of notes (`style.css:2487-2490`, `2499`, `2455`), so even a short card is roughly 300 px (about 38 % of a 780 px viewport; estimate). A pin tapped in the lower 40 % of the map is hidden behind the card, and a 45 % black scrim (`style.css:2434`) dims everything else, so nothing shows which pin is selected.
- Why: `maps.md › Place cards`: "Keep the location on your map visible when displaying a place card."
- Proposal: On open, if the pin's container point is below `size.y - cardHeight - 24`, `panTo` so the pin sits in the middle of the visible strip above the card (restore on close already exists: `map.js:1988-1995`). Give the selected pin a persistent ring/scale 1.25 and exclude it from the scrim (or drop the scrim to 0 on the map and keep only tap-outside-to-close).
- Acceptance: Tap a pin at 80 % screen height on a 390×780 viewport: after the card settles the pin is fully visible above the card and visibly different from other pins; closing returns the original view.
- Effort: M

### ☐ UX-B-02 · Make the "grabber" on the spot card and sheets real, or remove it
- Severity: Medium
- Lens: Conventions
- Principle: Familiarity
- Flow: Part B › 5.4 Close / 4.2 Spots sheet / 6.2 Directions sheet / 8.7 Day sheet  · Register: B-26 (Escape/focus only)
- Evidence: Every V6 sheet and the spot card draw a 36×4 px grabber (`style.css:1862` `.v6-sheet-handle`; `style.css:2451` `.v6-spot-face::before`; markup `index.html:1125,1141,1156,1166,1268`). No drag/touch handler exists in `ui_v6.js`, `itin_map_v6.js`, `filter_v6.js` or `spots_v6.js` (grep: none); the only ways to close are X (32×32), scrim tap and Escape (not on the card). A visible grabber promises swipe-down-to-dismiss that does not work.
- Why: `sheets.md › iOS, iPadOS`: "A grabber shows people that they can drag the sheet to resize it"
- Proposal: Add swipe-down dismissal (≥ 80 px or velocity > 0.5 px/ms, with rubber-band) on the grabber + header area of `#mapDetailTrayHUD` and the shared `.v6-sheet`; make the grabber a ≥ 44 px tall hit strip. Keep the X as the visible fallback (gestures must not be the only route).
- Acceptance: On a touch device, dragging the grabber of the spot card down 100 px closes it with the 0.2 s `v6SheetDown`; dragging < 40 px springs back.
- Effort: M

### ☐ UX-B-03 · Give the main "+" button a name, state and a visible purpose
- Severity: High
- Lens: Accessibility
- Principle: Responsibility
- Flow: Part B › 6.1 FAB  · Register: B-27 (raise from Low: it is the only entry to Add, AI and Directions)
- Evidence: `#globalFloatingActionPlusButton` is an icon-only `<button>` with no `aria-label`, `aria-expanded` or `title` (`index.html:1304-1308`); measured 48×48 with no accessible name (`ux_measurements.md`). Closed satellites are `scale(0)` / `opacity:0` / `pointer-events:none` but remain focusable (`style.css:858-861`). The × state is only a 45° icon rotation (`style.css:1894`). VoiceOver announces an unnamed button.
- Why: `accessibility.md › Vision`: "Describe your app’s interface and content for VoiceOver."
- Proposal: `aria-label="Add or plan"` + `aria-expanded` toggled in `toggleFabMenu` (`aap.js:1201-1216`) + `aria-controls`; set `inert`/`hidden` on closed satellites; return focus to the FAB on close; Escape closes the menu.
- Acceptance: VoiceOver reads "Add or plan, button, collapsed"; swiping past it while closed does not land on hidden satellites; with it open, Escape collapses it.
- Effort: S

### ☐ UX-B-04 · Replace the unlabeled radial menu with labeled actions that match the "+" promise
- Severity: Medium
- Lens: Conventions
- Principle: Simplicity
- Flow: Part B › 6.1 FAB  · Register: new
- Evidence: Satellites are 40×40 circles with 11–12 px icons and no visible text (`style.css:838-860`, `index.html:1286-1301`); only satellite 1 has a `title`. They sit on a 75 px arc, 17 px edge gap. "Directions" (route) is the first, straight-up item of a "+" menu whose other two items create content (pencil = add spot, wand = AI Assist). Three different verbs are hidden behind an icon legend.
- Why: Judgment: icon-only items with unfamiliar glyphs need text; target size per `accessibility.md › Mobility` (skill distillation: 44×44 pt).
- Proposal: Open as a small vertical menu or action sheet with 44 px rows: "Add a spot", "Ask AI", "Plan a route", each icon + 15 px text. Move "Plan a route" to the rail or the top-right (it is a map tool, not an add action). If the arc stays: 48 px satellites plus a text tooltip chip.
- Acceptance: Every action reachable from "+" shows a text label at ≥ 15 px without long-press; each target ≥ 44×44; a first-time user can name each action without opening it (5-second test).
- Effort: M

### ☐ UX-B-05 · Rename one of the two "Directions"
- Severity: Medium
- Lens: Content & writing
- Principle: Simplicity
- Flow: Part B › 5.2 Front face / 6.2 Directions sheet  · Register: new
- Evidence: Tray button "Directions" (`index.html:962`) leaves the app: opens the spot's `maps_url` or Google Maps `?q=` in a new tab (`aap.js:6410-6427` per doc, `map.js:1768-1779`). FAB "Directions" opens an in-app sheet titled "Directions" (`index.html:1165-1167`) that needs a pasted Google Maps link or two coordinates and draws a pink line. Same word, different results; neither uses the saved spot as start/end.
- Why: Judgment: one label, one behaviour (no HIG page read for this point).
- Proposal: Tray: "Open in Maps" (external icon). FAB sheet: "Route on map". In the sheet add "Use a saved spot" and "My location" pickers so the common case needs 2 taps instead of copying a link.
- Acceptance: No two controls share the label "Directions"; routing from "My location" to a saved spot is possible without typing.
- Effort: M

### ☐ UX-B-06 · Route errors are 9 px, unannounced, and the sheet mixes Title Case with sentence case
- Fix with: UX-0-04 (cross-cutting)
- Severity: High
- Lens: Accessibility
- Principle: Craft
- Flow: Part B › 6.2 Directions sheet (Flow 6.2.1)  · Register: B-11/B-12/B-31 (functional); the presentation is new
- Evidence: `#rteStatus` is a `div` with `text-[9px]`; JS rewrites it as `text-[9px] ... text-red-400` / `text-blue-400` (`index.html:1220`, `aap.js:6873-6878`). The sheet CSS forces 13 px only on `button, p, textarea, input` (`style.css:2061`), so the status line (all the validation errors: "Invalid start…", "OSRM error 400…") stays at 9 px, below the 11 pt floor. No `role="status"`/`aria-live`. Helper `<p>`s are 12 px #6f788b (4.0:1, fails). Labels "Maps Link", "On Foot", "Show Route", "Clear Route" are Title Case (`index.html:1175-1227`) against the sentence-case house style; source classes carry `uppercase`/`tracking-widest` that CSS suppresses only for buttons.
- Why: `typography.md › Dynamic Type sizes` (minimum size 11 pt, skill floor); `accessibility.md › Vision`: "Convey information with more than color alone."
- Proposal: Status: 13 px, `role="status" aria-live="polite"`, leading icon (⚠ / spinner) plus colour; errors say how to fix ("Paste the full link: open it in Maps and copy from the address bar"). Rename to "Maps link", "On foot", "Show route", "Clear route". Helper text to `--v6-text-2`.
- Acceptance: Trigger an invalid link: message renders ≥ 13 px, is read by VoiceOver without moving focus, includes a non-colour icon; no Title Case labels in the sheet.
- Effort: S

### ☐ UX-B-07 · Alternative routes are drawn identically and cannot be chosen
- Severity: Medium
- Lens: Interaction
- Principle: Agency
- Flow: Part B › 6.2.1 step 4–5  · Register: B-11 (profile), new for alternatives
- Evidence: Up to 3 OSRM alternatives are requested but `_rteDraw` gives every route the same style: weight 6, opacity 0.9, colour by mode only (`map.js:3720-3727`), `_RTE_COLORS` car `#ec4899` / foot `#f472b6` (`map.js:3683-3686`); polylines are `interactive:false` (`map.js:3722`). The HUD only says "+N alt". Car vs foot differ by pink-500 vs pink-400, a colour-only distinction.
- Why: Judgment (maps.md has no routing guidance), plus `color.md › Inclusive color`: "Avoid relying solely on color to differentiate between objects".
- Proposal: Draw alternatives at 60 % opacity, 4 px, dashed; make each tappable to promote it to primary, and show its own "18 min · 6.2 km" label on the line. Add a mode icon (car/walk) in the HUD.
- Acceptance: With 3 routes, tapping an alternative makes it the thick pink line and updates the HUD distance/time.
- Effort: M

### ☐ UX-B-08 · Secondary map controls are 24–32 px
- Fix with: UX-0-05 (cross-cutting)
- Severity: Medium
- Lens: Accessibility
- Principle: Craft
- Flow: Part B › 5, 6.2, 7.3, 8.7, 8.8  · Register: new (measurements list Close 32×32 app-wide; these are map-specific)
- Evidence: Route HUD close ×: `w-6 h-6` = 24×24, 10 px glyph, no `aria-label` (`index.html:1017-1019`). Sky bar ×: 26×26 (`style.css:2259`). Card/sheet Close and back: 32×32 (`style.css:1981`, `1864`). Stop ‹ ›: 30×30, 6 px gap (`style.css:2723`); day-sheet day ‹ › reuse `.v6-x` 32×32. Spot-card tool row 40 px high (`style.css:2500`). Compared with 44×44 default / 28×28 minimum (skill, from `accessibility.md`): the route HUD × is below even the minimum.
- Why: `accessibility.md › Mobility`: control-size guidance (skill distillation: 44×44 pt default, 28×28 pt minimum).
- Proposal: Keep the 32 px visual, add a 44×44 hit area (`::after` inset -6 px / padding) on `.v6-x`, `.v6-sheet-close`, `.v6-skybar-x`, `.v6-dctx-nav button`, and the HUD ×. Add `aria-label="Clear route"`. Tool row to 44 px.
- Acceptance: Each listed control reports a ≥ 44×44 hit rectangle; HUD × has an accessible name.
- Effort: S

### ☐ UX-B-09 · Compass button: following vs GPS-off look identical and silent
- Severity: Medium
- Lens: Interaction
- Principle: Purpose
- Flow: Part B › 2.3 Compass / recenter, 1.5 Camera lock  · Register: B-24, B-3
- Evidence: Three states set the same `w-12 h-12 …` classes; only free-explore adds `compass-explore-glow` (pink 2.4 s border pulse, `style.css:326-328`; `map.js:1180-1190`). "Following" and "GPS off" are identical, no `aria-pressed`. The "You're here" live region fires only in the "already here" case (`map.js:1039-1041`); the snap-to-location case is silent for VoiceOver. With no cached fix the press just spins (B-3) with no "Finding you…" feedback. Note the markup says 48 px but CSS forces the rail to 44 px rounded squares (`style.css:1762-1770`).
- Why: Judgment: system state must be visible. `accessibility.md › Vision`: "Convey information with more than color alone".
- Proposal: Three distinct icon states (filled `location-arrow` = following, outline = free, slashed = off) plus `aria-pressed` for following; `aria-live` text "Centered on you" / "Finding your location…" / "Location off"; show a 1.2 s spinner ring when waiting for the first fix.
- Acceptance: A screenshot of each state is distinguishable by shape alone; VoiceOver announces a state on every press.
- Effort: S

### ☐ UX-B-10 · Normal pins are 30 px, only 36 px hit, unlabeled, and the fan-out can't separate them
- Severity: Medium
- Lens: Accessibility
- Principle: Craft
- Flow: Part B › 1.4 Markers  · Register: B-8, B-13
- Evidence: Pin visual `.custom-map-cube` 30×30 + 3 px margin (`style.css:1918-1921`, final rule wins over 36×36 at `style.css:156-165`); Leaflet icon box 36×36 (`map.js:1658`). Cluster cube 40×40 (`map.js:1570`, `style.css:179`) at 12 px bold white on `#ec4899→#8b5cf6` (computed white 3.5:1 / 4.2:1, below 4.5). Fan-out offsets 0.00018°/0.00022° (`map.js:1548-1553`) = ~4–10 px for 30 px pins. Normal markers have no `title`/`alt`/keyboard (`map.js:1569-1571,1655-1669`) whereas day pins do (`itin_map_v6.js:205`). In sky mode and day mode the "spots here" pill (the list alternative) is hidden (`style.css:2267`, `2687`).
- Why: `maps.md › Best practices`: "Cluster overlapping points of interest to improve map legibility."; `accessibility.md › Mobility` target sizes (skill).
- Proposal: Pins 32 px visual with a transparent 44 px hit box; fan-out in screen pixels (≥ 44 px ring, like `itin_map_v6.js:155-158`); `title` = name, `keyboard:true`, `role="button"`; cluster text 14 px on a darker gradient (≥ 4.5:1). Keep a list route (Spots sheet) available when sky overlay is on.
- Acceptance: At zoom 15 with 5 coincident spots, each fanned pin has ≥ 44 px centre spacing; Tab reaches pins and Enter opens the card.
- Effort: M

### ☐ UX-B-11 · Approximate (city-centre) pins look exact
- Severity: Medium
- Lens: Visual & craft
- Principle: Responsibility
- Flow: Part B › 1.4, 5.7  · Register: B-9
- Evidence: Same pin style for real and fallback coordinates (`map.js:177-192,1663-1666`); the card says "Missing Location" only in the distance chip (`map.js:1732`); day view refuses the guess (`itin_map_v6.js:91`). UX angle: users will navigate to a wrong place.
- Why: `maps.md › Best practices`: "Use annotations that match the visual style of your app"; Judgment on honest representation.
- Proposal: Hollow dashed ring pin + "~" badge; card chip "Approximate: city centre"; Directions row disabled with reason (already "No location").
- Acceptance: A spot without coordinates is visibly different at 1 m view distance and the card names it "Approximate".
- Effort: S

### ☐ UX-B-12 · "Closed today" bubble names a button that does not exist
- Severity: Medium
- Lens: Content & writing
- Principle: Simplicity
- Flow: Part B › 5.1 Open ("Closed today")  · Register: B-15 (timer), new (copy)
- Evidence: Bubble text "Closed today — tap Extra Info for the full schedule." (`map.js:2070`) but the V6 card button is "Details ›" (`index.html:965`); the legacy label survives in `map.js:1916`, `2058`. The bubble persists until any tap (doc 5.1).
- Why: `writing.md › Be clear`: judgment-based; Judgment: copy must match the control label.
- Proposal: "Closed today. See hours under Details." and auto-dismiss at 4 s; also show a "Closed today" amber chip beside the hours on the card so the info is not transient.
- Acceptance: Open a spot closed today: text says "Details"; bubble gone after 4 s; chip remains.
- Effort: S

### ☐ UX-B-13 · Card copy: mixed capitalization and developer wording
- Severity: Low
- Lens: Content & writing
- Principle: Craft
- Flow: Part B › 5.2, 5.5  · Register: B-16 (colour rule)
- Evidence: Distance chip text "Missing Location" is Title Case (`map.js:1732`) against sentence case ("No location" in `spots_v6.js:308`) — two strings for one state; defaults "Global" city and "Unnamed spot" (doc 5.2, `map.js:1707-1719`) show as real data; weather fact shows a crossed-out cloud with no text.
- Why: Judgment (house style is sentence case; brief says flag mixed capitalization only).
- Proposal: One string everywhere: "No location saved" in amber; hide the city badge when empty instead of "Global"; replace the crossed cloud with text "No weather".
- Acceptance: Grep finds one "no location" string; a spot with empty city shows no "Global".
- Effort: S

### ☐ UX-B-14 · Done spots: controls are dimmed with no reason
- Severity: Low
- Lens: Interaction
- Principle: Agency
- Flow: Part B › 5.6 Done spots  · Register: B-17
- Evidence: Details, Directions, Open link and Star get `opacity-40 pointer-events-none` (`map.js:1904-1922`); 40 % opacity text on `#121826` is well below 4.5:1 and disabled controls give no explanation. Done pin is 40 % opacity + grayscale (`map.js:1639-1641`), which makes it hard to find.
- Why: Judgment: don't disable useful actions without explaining why.
- Proposal: Keep Details/Directions active (dim only the visual weight); done pin stays at 70 % with a ✓ badge instead of grayscale.
- Acceptance: On a done spot every action except "Mark done" still works and meets 4.5:1.
- Effort: S

### ☐ UX-B-15 · Map-layer style labels are 8 px
- Fix with: UX-0-04 (cross-cutting)
- Severity: Medium
- Lens: Accessibility
- Principle: Craft
- Flow: Part B › 2.1 Layers / style dropdown  · Register: new (doc notes "8–11 px")
- Evidence: Four style cards (Dark/Light/Terrain/Sat) have labels `text-[8px] font-bold` in slate-400 (`index.html:577-592`); no V6 CSS overrides `styleCard-*` (grep none). Active card is `border-pink-500` (`index.html:576`, `map.js:589`) while the rest of V6 is violet. The deck is a 4×4 card grid of ~ 52 px cards (w-10 + p-1) and is anchored at `top:124px; right:64px` (`style.css:1752`), not near the 44 px Layers button that opens it.
- Why: `typography.md` minimum 11 pt (skill); anchoring is Judgment.
- Proposal: Restyle as a V6 popover under the Layers button: 4 chips with 13 px labels, 44 px high, accent border for the selected one, `aria-pressed`. "Sat" → "Satellite".
- Acceptance: Labels ≥ 13 px; popover appears adjacent to the rail button; selected state announced.
- Effort: S

### ☐ UX-B-16 · Info pill: temperature is not in the label, targets are 36 px
- Fix with: UX-0-05 (cross-cutting)
- Severity: Medium
- Lens: Accessibility
- Principle: Purpose
- Flow: Part B › 3 Info pill  · Register: new
- Evidence: Buttons `height:36px` (weather 53×36, currency 100×36 measured), 12.5 px type (`style.css:1777-1790`). `aria-label="Open weather"` omits the value (`index.html:551`), so VoiceOver never reads "18°". Currency text is mirrored by regex from a hidden widget (`ui_v6.js:296-303`) and shows "Currency" / "—°" when data is missing; offline shows no label (B-31).
- Why: `accessibility.md › Mobility`: control-size guidance (skill: 44×44 pt); `accessibility.md › Vision` (VoiceOver description).
- Proposal: `aria-label` built from the visible text ("Weather, 18 degrees, partly cloudy. Open"); 44 px hit area; when data is missing show "Weather unavailable" in the sheet, not "—°".
- Acceptance: VoiceOver reads the temperature and conditions; hit area ≥ 44 px high.
- Effort: S

### ☐ UX-B-17 · Sky overlay: score text and legend are small, red-to-green, and canvas-only
- Severity: Medium
- Lens: Accessibility
- Principle: Craft
- Flow: Part B › 7 Sky overlay  · Register: B-2, B-10 (functional)
- Evidence: Score labels are canvas text `bold 10–14px system-ui` (`map.js:3243-3246`); a screen reader sees nothing. Hourly strip labels are 9 px `#64748b` on `rgba(30,27,46,.9)` (`map.js:3399`; slate-500 3.7:1 on sheet colours per measurements). Legend gradient `#dc2626 → #f97316 → #fbbf24 → #34d399 → #a78bfa` (`style.css:2259`) uses a red-to-green axis, called out as a problem pairing. Moon/darkness readouts are 8 px (`map.js:2842-2843,2916`) but V6 restyles them to 11.5 px (`style.css:2263`). In daylight mode the canvas drops to 28 % opacity (`style.css:2268`) without any contrast guarantee for labels. Turning "Colour layer" off is treated as a full overlay turn-off and the toggle snaps back on (`aap.js:9129-9140`): a toggle that does not stay where it was set.
- Why: `accessibility.md › Vision`: "Convey information with more than color alone"; `toggles.md`: judgment-based on toggle consistency.
- Proposal: Add a sequential colour ramp (violet→teal→yellow) or label the legend stops "Poor / Fair / Good / Best" with numbers; raise hourly labels to 11 px `#a3abbb`; make labels focusable via a visually hidden list "Best sky spots" in the sky controls sheet; replace the "Colour layer" toggle with a clear "Labels only" mode or remove it.
- Acceptance: Legend shows numeric stops; a sky-spot list is reachable by keyboard; toggling Colour layer off leaves labels visible and the toggle off.
- Effort: M

### ☐ UX-B-18 · Day pins: white on accent is 3.3:1, skipped pins 4.2:1
- Fix with: UX-0-02 (cross-cutting)
- Severity: Medium
- Lens: Visual & craft
- Principle: Craft
- Flow: Part B › 8.2 Pins, 8.6 Day bar  · Register: new (extends the app-wide accent contrast item)
- Evidence: `.v6-ip-dot` default `background: var(--v6-accent)` with white 12.5 px number (`style.css:2611-2616`); "next"/"now" use the same accent for the most important pin (white 14 px on `#8b7cf6` = 3.33:1, ux_measurements) and the "Up next" label is white 11.5 px on accent (`style.css:2643`). "Upcoming" `#6d5fd6` is fine (computed 4.9:1). Skipped/missed pins `#8b93a7` on `#2a3142` computed 4.2:1. Day-pin icon box is 28/34 px (`itin_map_v6.js:204`); dot 26/32 px.
- Why: `accessibility.md › Vision` contrast floor (skill: 4.5:1 normal text).
- Proposal: Use `#6d5fd6` (or darker `#5a4ee0`) for the next/now fill and label; skipped text `#b4bccd`; hit box 44 px via padding.
- Acceptance: All pin/label text/background pairs ≥ 4.5:1.
- Effort: S

### ☐ UX-B-19 · Day bar: the essential line is the lowest-contrast one
- Fix with: UX-0-01 (cross-cutting)
- Severity: Medium
- Lens: Accessibility
- Principle: Craft
- Flow: Part B › 8.6 Day bar  · Register: new
- Evidence: Three lines: 12 px top (`#b9b2fa` / green / amber), 14 px name, 12 px sub "12:15–13:15 · ~8 min walk" in `--v6-text-3` (`style.css:2692-2695`; 3.85:1 on `#161c28`, fails). The side count 11–12.5 px (`style.css:2696`). The day bar has `min-height:56px` but is one 56 px button containing time, walk time and count; it is a good summary but the walk time is the actionable value.
- Why: `typography.md` minimum size and `accessibility.md › Vision` contrast (skill: 4.5:1).
- Proposal: Sub line 13 px `--v6-text-2`; walk time next to the arrow icon; keep top line colour-plus-word (already is).
- Acceptance: All three lines ≥ 4.5:1; sub line 13 px.
- Effort: S

### ☐ UX-B-20 · Day legs: "up next" vs "overdue" differ only by hue
- Severity: Low
- Lens: Accessibility
- Principle: Craft
- Flow: Part B › 8.3 Legs and arcs  · Register: new
- Evidence: Leg kinds: next solid violet 4 px; up dotted violet; overdue dotted amber (doc 8.3 table, `itin_map_v6.js:240-276`). Up vs overdue share the dot pattern. Pins carry the extra cue ("!" badge `style.css:2630`, text label), so the loss is limited to the line.
- Why: `color.md › Inclusive color`: "Avoid relying solely on color to differentiate between objects"
- Proposal: Overdue legs: dash-dot (`8 4 2 4`) and 3 px; add an arrowhead of the leg colour at the destination.
- Acceptance: In greyscale the overdue leg is distinguishable from "up" legs.
- Effort: S

### ☐ UX-B-21 · Off-screen chips: small, float over the map, and overlap in two sectors
- Severity: Low
- Lens: Visual & craft
- Principle: Craft
- Flow: Part B › 8.4 Off-screen chips  · Register: B-20
- Evidence: 30 px high, 12 px text (`style.css:2676-2683`); positioned on an inset ellipse `rx = width/2 − 85`, `ry = (bottom−top)/2` (`itin_map_v6.js:303-306`) so chips float 85 px inside the left/right edges over map content, with `pointer-events:auto`. Same-direction collisions only for ±4 sector (`itin_map_v6.js:294-296`). `aria-label` is good ("Stops 5–7, 900 km away", line 307).
- Why: Judgment: edge indicators belong at the edge.
- Proposal: Pin chips to the edge band (inset 8 px), 44 px high, stack on collision; shortest text "→ 5–7 · 900 km".
- Acceptance: Two groups in the west sector produce two non-overlapping chips; chips don't cover pins away from the edge.
- Effort: M

### ☐ UX-B-22 · Motion in the map area ignores Reduce Motion
- Severity: Medium
- Lens: Accessibility
- Principle: Responsibility
- Flow: Part B › 1.5, 2.3, 6.1, 7  · Register: new
- Evidence: Reduced-motion blocks only cover day pins (`style.css:2741`), "You're here" (`3158`) and some legacy pulses (`1387`, `1483`). Not covered: compass spin on every press (`style.css:297-303`), compass explore border pulse, infinite 2.4 s (`326-328`); user-dot offline pulse infinite 1.8 s (`1019`); proximity ripple infinite 10 s (`554`); crosshair pulse (`404`); FAB spring-out 0.42 s with overshoot (`style.css:900-904`); sheet/card slide-ins; Leaflet `flyTo`/`panTo`/`fitBounds` animations (`map.js:919`, `1229-1233`, `1365-1370`, `1576`; no `reduce` handling in map.js/ui_v6.js — grep none).
- Why: `motion.md › Best practices`: "Make motion optional."
- Proposal: One `@media (prefers-reduced-motion: reduce)` block that disables the listed animations, and a `const REDUCE = matchMedia(...)` that sets `animate:false` / `duration:0` on camera moves; FAB satellites fade only.
- Acceptance: With Reduce Motion on, compass press does not rotate, no pulses loop, camera moves jump.
- Effort: M

### ☐ UX-B-23 · Haptics only on one map event, via an API iOS does not provide
- Severity: Low
- Lens: Interaction
- Principle: Delight
- Flow: Part B › 2.3 "You're here" pulse  · Register: new
- Evidence: `navigator.vibrate(12)` is called in `_playYouAreHerePulse` only (`map.js:1042`; `aap.js:242` once elsewhere). Star, Mark done, cluster tap, route success have none. `navigator.vibrate` is not available in iOS WebKit (platform fact, not verified here), so the installed iPhone PWA gets nothing.
- Why: `playing-haptics.md › Best practices`: "Use haptics consistently throughout your app or game."
- Proposal: Small `haptic(type)` helper used for Star/Done/arrive; accept that iOS gets only visual feedback.
- Acceptance: Android: Star/Done/Recenter each vibrate once; no errors on iOS.
- Effort: S

### ☐ UX-B-24 · Pink and violet compete as the brand accent on the map
- Severity: Low
- Lens: Visual & craft
- Principle: Craft
- Flow: Part B (canvas, rail, route)  · Register: new
- Evidence: Violet `#8b7cf6` for FAB, primary buttons, day pins (`style.css:1886-1889`, `2611`). Pink `#ec4899` for route lines (`map.js:3684`), cluster gradient (`style.css:169`), compass explore glow (`326-340`), "Pick a city" glow, proximity ripple, layer card active border (`index.html:576`). The two meaning-carrying signals (route = pink, itinerary leg = violet) are close hues on the same map.
- Why: Judgment: two accents with no page cited.
- Proposal: One accent (violet) for UI; reserve a separate hue (blue/cyan) for routes and a neutral for clusters.
- Acceptance: Route line and itinerary leg are distinguishable in greyscale and by hue.
- Effort: M

### ☐ UX-B-25 · Day mode: stepping stops snaps the camera back (UX angle of B-6)
- Severity: Low
- Lens: Interaction
- Principle: Agency
- Flow: Part B › 8.8 Stop card context  · Register: B-6
- Evidence: ‹ › buttons 30×30 pan then re-open the card (`itin_map_v6.js:430-438`); closing restores the snapshot taken at the previous stop (`map.js:1988-1995`). Result: after browsing stops 3→4→5 the close lands on stop 3's view.
- Why: Judgment: the map must end where the user last looked.
- Proposal: Update `_savedMapViewForTray` after each step (see register fix 6).
- Acceptance: Step to stop 5, close: map centred on stop 5.
- Effort: S

### What works in Part B (keep)
- Single-primary action layout on the card: 46 px "Directions", 46 px secondary, tool row below; sentence-case labels (`style.css:2487-2500`).
- Star/Done with Undo snackbar rather than confirmation dialogs (`filter_v6.js:107-128`; B doc 5.4): Agency done right.
- "You're here" pulse: 3 rings + text label + live region + reduced-motion branch (`style.css:3143-3164`, `map.js:1029-1046`). Best-in-area motion handling.
- Day pins encode state by shape + number + text (✓, ⏩, "!" badge, "Now · until…" label), not colour alone (`style.css:2626-2635`); `aria-label` "Stop N: name".
- Day sheet: `role=dialog aria-modal=true aria-labelledby`, progress bar, Open in trip / Turn off day (`index.html:1139-1151`); day bar has a full-sentence `aria-label` (`itin_map_v6.js` updateBar).
- Off-screen chips with distance and aria-labels; smart fit with capped 50 km group; day mode refuses guessed positions.
- Rail with 44 px targets and 8 px gaps; Fit button gives reasons when it can't move ("Pick a city first").
- Sky legend as a bottom bar with Poor→Best, "Daylight now" note.

---

## Part C — Search & filters
Flows reference: `USER_FLOWS.md` › Part C. HIG pages used: Read (local): search-fields.md, searching.md, sheets.md, toggles.md, segmented-controls.md, generative-ai.md, feedback.md, accessibility.md, writing.md, entering-data.md, buttons.md, Not read, so not cited: undo-and-redo.md, color.md, typography.md, layout.md (contrast and size numbers come from ux_measurements.md / the skill's Lens 1)..

### ☐ UX-C-01 · Keep the typed query when a header search fails or is refused
- Severity: High
- Lens: Interaction
- Principle: Agency
- Flow: Part C › 1. Header search bar (flows 2, 3, 5)  · Register: C-02, C-05 (UX angle added)
- Evidence: `submitSearch()` always runs `input.value=''; updateSearchMode(); input.blur()` straight after calling `v6FilterSearch` (ui_v6.js:81-84), whatever the outcome. Zero matches gives only a 5 s snack "No spots match “Label”" (filter_v6.js:274-276). A 1-letter query sets an error on a closed sheet and shows nothing (filter_v6.js:270, 414). AI while busy returns early (filter_v6.js:297). In all three cases the user must retype.
- Why: `search-fields.md › Best practices`: "Consider showing suggested search terms." The principle here is not losing input. Judgment: a failed search should leave the query editable; `entering-data.md › Best practices`: "Dynamically validate field values" (feedback belongs next to the field).
- Proposal: `v6FilterSearch` returns a status (`ok` / `none` / `short` / `busy`). Clear the input only on `ok`. On `none` keep the text, select it, and show an inline message under the field: "No spots match “rooftop bar”. Try AI search" with a one-tap action. On `short` show "Type at least 2 letters" inline (not a snack).
- Acceptance: type "zzzz", Enter: text stays in the field with the message visible. Type "a", Enter: a visible message and the text remains. Successful search still clears the field.
- Effort: S

### ☐ UX-C-02 · Make the Filters entry point reachable when the chip row overflows
- Severity: High
- Lens: Interaction
- Principle: Simplicity
- Flow: Part C › 2. Filter chips row  · Register: new
- Evidence: Chip order is Starred, City, [day], [saved searches], category chips (3 or more), then "Filters" last (ui_v6.js:224-256). The row is a horizontal scroller with hidden scrollbar and no edge fade (style.css:1720-1725). At 390 px, Starred (89) + City (≈70-110) + 3 category chips (≈85 each) + gaps already exceed the 366 px visible width; with an active day or search the Filters button (the only way to clear several filters or see the count badge) is off-screen. Nothing hints that the row scrolls.
- Why: `search-fields.md › Scope bars and tokens`: "A scope bar is a control for filtering and adjusting the scope of a search." Familiarity — the control that opens the full filter UI must always be visible. Judgment on the missing scroll affordance.
- Proposal: Pin the Filters button (44×44, count badge) at the left or right edge outside the scrolling region (`position: sticky` or a separate flex child), and add a 16 px gradient mask on the scrolling edge.
- Acceptance: with a day, 2 searches and 2 categories on, a 390 px screen still shows Filters + badge without scrolling; the row has a visible fade on the overflow side.
- Effort: S

### ☐ UX-C-03 · Chip accessible names drop the visible label and conflict with their state
- Severity: Medium
- Lens: Accessibility
- Principle: Responsibility
- Flow: Part C › 2. Filter chips row  · Register: C-12 (partly), new detail
- Evidence: The `chip()` helper sets `aria-pressed` on every chip and an `aria-label` when `title` is passed (ui_v6.js:210-216). City chip: label is the city, but the name is always "Choose city" (ui_v6.js:230) with `aria-pressed=true` once a city is set — VoiceOver says "Choose city, toggle button, on" and never the city name. Filters chip: name "All filters", the count badge is a separate span not in the name (ui_v6.js:256). Removable chips (day, saved search) are `aria-pressed="true"` with name "Remove X filter" (ui_v6.js:241-244): a name that describes an action combined with a toggle state reads as "Remove X filter, on".
- Why: `accessibility.md`: "Describe your app’s interface and content for VoiceOver." Voice Control users must say the visible text (accessibility.md: "label interface elements appropriately").
- Proposal: City: name "City: Paris" (or "All cities"), `aria-haspopup="dialog"`, no `aria-pressed`. Filters: "Filters, 3 active". Removable chips: no `aria-pressed`; name "Paris museums, remove filter". Keep visible text inside the accessible name so Voice Control "tap Paris" works.
- Acceptance: VoiceOver reads "City: Paris, button"; reads "Filters, 3 active"; reads each removable chip once with its action; "Tap Paris" works under Voice Control.
- Effort: S

### ☐ UX-C-04 · Chip row targets are 32 px tall and the remove "×" is not its own target
- Fix with: UX-0-05 (cross-cutting)
- Severity: Medium
- Lens: Accessibility
- Principle: Craft
- Flow: Part C › 2. Filter chips row  · Register: C-12; measurements (chips 32 px tall)
- Evidence: `.v6-chip` `height:32px` (style.css:1726-1727); × is 10 px at 0.7 opacity, `aria-hidden` (style.css:1740; ui_v6.js:214), and the whole chip removes the filter (ui_v6.js:264-265). Quick category chips and toggles share the same shape, so an accidental tap on a "Museum" chip next to a removable one looks identical in size. Chips in the sheet are 34 px (style.css:2564-2565); `.v6-flink` "Edit"/"Clear" is 12.5 px text with 2×4 px padding (style.css:2538), about 20 px tall.
- Why: skill lens 1 (from `accessibility.md`): 44×44 pt default, 28×28 pt minimum. Judgment: 32 px passes the minimum only.
- Proposal: Keep the 32 px pill visually but extend the hit area to 44 px (`::before` inset -6 px, or min-height 44 px with transparent padding). Give "Edit"/"Clear" a 44 px hit area. Make the active-chip tap toggle off (as today) but add 8 px gap between chips so the hit areas do not overlap.
- Acceptance: DevTools shows 44 px hit areas for all chips and sheet links with no overlap; no visual change in chip height.
- Effort: S

### ☐ UX-C-05 · Header mode hint is invisible to screen readers and is a 11 px accent label
- Severity: Medium
- Lens: Accessibility
- Principle: Responsibility
- Flow: Part C › 1. Header search bar  · Register: C-12 (header hint `aria-hidden`)
- Evidence: `#v6SearchMode` is `aria-hidden="true"` (index.html:114), 11 px `--v6-accent` (#8b7cf6) on the surface (style.css:1690-1693; 5.13:1 on #161c28, passes). The mode ("Ask AI" vs "Search") decides whether a full sheet opens and a third-party/LLM call is made (ui_v6.js:49-68), yet a screen-reader user never hears it. The rule is also invisible before typing (4 words or "?").
- Why: `generative-ai.md › Transparency`: "Communicate where your app uses AI." Plus `accessibility.md` VoiceOver description.
- Proposal: Give the input `aria-describedby="v6SearchMode"` and remove `aria-hidden` from the mode span (polite live region: `role="status"`). Change the placeholder to "Search spots or ask a question". Raise the hint to 12 px.
- Acceptance: VoiceOver announces "Ask AI" after the 4th word; a 3-word query announces "Search".
- Effort: S

### ☐ UX-C-06 · The 4-word rule silently routes natural phrases to strict keyword search
- Severity: Medium
- Lens: Interaction
- Principle: Agency
- Flow: Part C › 1. Header search bar (edge case 9)  · Register: C-10
- Evidence: `isAiQuery` = ≥4 words or trailing "?" (ui_v6.js:49-52). "quiet rooftop bar" (3 words) runs AND keyword search (smart_search.js:1459) and often gives 0 results with the snack "No spots match “Quiet Rooftop Bar”" (filter_v6.js:276) and no way to continue with AI. The user cannot choose the mode from the header at all; the only override is trailing "?".
- Why: `search-fields.md › Scope bars and tokens`: "Default to a broader scope and let people refine it." Also `generative-ai.md › Outputs`: "Help people improve requests when blocked or undesirable results occur."
- Proposal: On a 0-result keyword search from the header, snack with action: "No spots match “quiet rooftop bar”" + "Try AI search" (opens sheet in AI mode and runs it). Optionally show the mode hint as a tappable chip so the user can flip it.
- Acceptance: a 3-word 0-result query shows the "Try AI search" action; tapping it opens the AI panel with that query running.
- Effort: S

### ☐ UX-C-07 · Keyword search succeeds with no confirmation except a new chip
- Severity: Low
- Lens: Interaction
- Principle: Craft
- Flow: Part C › 1. Header search bar (flow 1)  · Register: new
- Evidence: A matching header keyword search saves a search, switches it on, refreshes list/map and shows no message (flows doc flow 1; filter_v6.js:284-290). The result count appears only inside the sheet (`kwResult`, filter_v6.js:289), which is closed. On the Map tab the only signal is a chip appearing in a scrolling row (possibly off-screen, see UX-C-02) and pins changing.
- Why: `feedback.md › Best practices`: "When it makes sense, confirm that a significant action or task has completed."
- Proposal: Snack "Bakery · 6 spots" with Undo (turn the search off). Use sentence case for the label (see UX-C-14).
- Acceptance: a successful header search shows a 3-4 s confirmation with the count, and Undo restores the previous filters.
- Effort: S

### ☐ UX-C-08 · Filter sheet cannot be swiped down and its grabber does nothing
- Severity: Medium
- Lens: Conventions
- Principle: Familiarity
- Flow: Part C › 3. Filter sheet — container  · Register: new
- Evidence: The sheet renders a `.v6-sheet-handle` (index.html:1124) but no touch/pointer handlers exist for it (grep of filter_v6.js, ui_v6.js: none; the only sheet drag logic is in itin_tab_v6.js:746). Close paths: × (32×32, style.css:1864), overlay tap, Esc (filter_v6.js:733-737). The sheet is a fixed 90 vh (style.css:2535) even on the Itinerary tab with two rows.
- Why: `sheets.md › iOS, iPadOS`: "Support swiping to dismiss a sheet." and "Include a grabber in a resizable sheet." (iOS convention, Familiarity.)
- Proposal: Add pointer-drag on the handle/header: drag down >80 px or velocity >0.5 px/ms closes; otherwise snap back. Offer a medium detent (~55 vh) for the Itinerary-tab mode and for the AI result view so the map stays visible. Grow the close target to 44×44.
- Acceptance: swiping the grabber down 120 px closes the sheet; short drag springs back; × hit area measures ≥44 px.
- Effort: M

### ☐ UX-C-09 · Sheet footer mixes "Done" semantics with "Close" and a disabled-looking Clear all
- Severity: Low
- Lens: Conventions
- Principle: Simplicity
- Flow: Part C › 3. Filter sheet; 3.9 Footer  · Register: C-20
- Evidence: Header has × (Close) and footer has "Show N spots" which only closes (filter_v6.js:735) — two controls for the same thing; changes apply live so there is no Cancel/Done distinction. "Show 0 spots" stays enabled with a warning above it (filter_v6.js:614-619; style.css:2535-2589); the warning is `#fde68a` 12.5 px and sits outside the scroll area above the footer. "Clear all" is a ghost button at `--v6-text-2` with opacity 0.4 when disabled (style.css:2587), which falls below 3:1 on the sheet.
- Why: `sheets.md › Anatomy`: "The Done button dismisses a sheet after completing a task or explicitly saving changes." — here Done is really a results link. `sheets.md › Best practices`: "Avoid showing all three buttons — Cancel, Done, and Back — together."
- Proposal: Keep live-apply (good), but rename footer to "See 24 spots" only when N>0; when N=0 change it to "No spots match" disabled with the hint inline. Keep × for dismiss. Raise disabled Clear all by using opacity .55 or removing it entirely when count is 0.
- Acceptance: with 0 results the primary button communicates "0" and is not a plausible next action; Clear all disabled state keeps ≥3:1 contrast.
- Effort: S

### ☐ UX-C-10 · Whole sheet is re-rendered on every tap, losing focus
- Severity: High
- Lens: Accessibility
- Principle: Responsibility
- Flow: Part C › 3. Filter sheet — container  · Register: C-12
- Evidence: `render()` replaces `#v6FBody.innerHTML` on every toggle (filter_v6.js:602-611). The focused chip/switch is destroyed, so keyboard, Switch Control and VoiceOver focus returns to the document start/body. Only the text input value is preserved (filter_v6.js:609-611). No code moves focus into the dialog on open or back to the trigger on close (filter_v6.js:630-646). Status banner `.v6-fmsg` is a plain div (filter_v6.js:456-468) — not a live region, so "AI refined", "No spots match" and "unavailable" are silent; the snackbar is the only `aria-live` (filter_v6.js:116) and is used for different messages.
- Why: `accessibility.md`: "Let people use the keyboard alone to navigate and interact with your app." Also "Support mobility-related assistive technologies".
- Proposal: After render, restore focus to the element with the same `data-act`+`data-val` (store before, `focus({preventScroll:true})` after). On open, focus `#v6FTitle` (tabindex -1); on close, return focus to the opener. Trap Tab inside the dialog. Put `role="status"` on `.v6-fmsg` and add a visually hidden live region announcing "24 spots" after each change.
- Acceptance: tabbing to the "Museum" chip and pressing Space keeps focus on it; screen reader announces the new count; opening/closing the sheet moves/returns focus.
- Effort: M

### ☐ UX-C-11 · Switches are `aria-pressed` buttons, 44×26 px, and only colour/knob-position differ
- Severity: Low
- Lens: Accessibility
- Principle: Craft
- Flow: Part C › 3.6 Show  · Register: new (flows doc accepts the missing role)
- Evidence: "Starred only" and "Hide done spots" are `<button class="v6-switch" aria-pressed>` without `role="switch"` (filter_v6.js:521-527). Size 44×26 (style.css:2191-2194): 26 px tall, only the row is likely hit-testable. Off track #2a3243/knob #8d96a8; on = accent fill with white knob (style.css:2199-2200): state change is colour + knob offset, no on/off marks.
- Why: `toggles.md › Best practices`: "Make sure the visual differences in a toggle’s state are obvious." and avoid "relying solely on different colors".
- Proposal: Add `role="switch"` + `aria-checked`; make the whole `.v6-row` the hit target (≥44 px tall); the label text is already in the row. Optionally add a tiny check mark inside the on knob.
- Acceptance: VoiceOver says "Starred only, switch, on"; tapping anywhere on the row toggles it.
- Effort: S

### ☐ UX-C-12 · AI / Keyword segmented control uses `role=tab` and mixes icon with text
- Severity: Low
- Lens: Conventions
- Principle: Familiarity
- Flow: Part C › 3.1 Search section  · Register: C-12
- Evidence: Two `<button role="tab" aria-selected>` in a `role="tablist"` (filter_v6.js:433-437), no `tabpanel`, no arrow-key handling; 32 px tall (style.css:2012-2014). Segments pair an icon with a label (style.css:2540-2541). Mode persists in `v6_search_mode` (filter_v6.js:423) and re-render steals nothing, but after the switch focus jumps to the input after 30 ms (filter_v6.js:702) so a switch-control user cannot stay on the control.
- Why: `segmented-controls.md › Content`: "Prefer using either text or images — not a mix of both". Also `segmented-controls.md › Best practices`: "Keep control types consistent" (selection state only).
- Proposal: Use `role="radiogroup"` / `role="radio"` with arrow-key navigation, 44 px height (outer `.v6-seg` padding stays 3 px), keep icons only if both segments have them (they do — acceptable, so Low). Do not move focus to the input after switching; just keep it on the control.
- Acceptance: arrow keys switch modes; VoiceOver reads "AI search, radio button, 1 of 2, selected".
- Effort: S

### ☐ UX-C-13 · AI panel gives no hint of what is sent where, and no examples beyond one placeholder
- Severity: Medium
- Lens: Content & writing
- Principle: Responsibility
- Flow: Part C › 3.1, 6. AI search engine states  · Register: C-21
- Evidence: Every AI query goes to api.languagetool.org (spell check) and then to GAS/Gemini (smart_search.js:671-675, 720-726); the panel says only "Describe the vibe. AI turns it into tags you can switch on or off." (filter_v6.js:444) and the status "Checking spelling and finding matches…" (filter_v6.js:458). No mention of third parties or that the text leaves the device. The only example input is a single placeholder "Quiet garden near the river" (filter_v6.js:439).
- Why: `generative-ai.md › Transparency`: "Communicate where your app uses AI." and `generative-ai.md › Privacy`: "Clearly disclose how your app and its model use and store personal information." `generative-ai.md › Inputs`: "offer diverse, predefined example inputs".
- Proposal: Add one-line first-use note under the input: "AI search sends your text to an online service. Keyword search stays on this device." Add 3 tappable example prompts (e.g. "Cheap lunch near the river", "Rainy-day museums", "Sunset viewpoints") shown while the field is empty. Optional: tiny "AI" badge on AI-generated saved searches (already has wand icon — keep).
- Acceptance: first AI search shows the disclosure (dismissible, remembered); tapping an example fills and submits it.
- Effort: M

### ☐ UX-C-14 · Saved-search names are forced to Title Case, against the sentence-case house style
- Severity: Low
- Lens: Content & writing
- Principle: Craft
- Flow: Part C › 3.1 Keyword engine, 2. chip row  · Register: new
- Evidence: Keyword label = each word capitalised + lowercased, cut at 22 chars: `q.split(/\s+/).map(w => w.charAt(0).toUpperCase()+w.slice(1).toLowerCase()).join(' ').slice(0,22)` (filter_v6.js:273). "rooftop bar" becomes the chip "Rooftop Bar" and the snack "No spots match “Rooftop Bar”", while everything else is sentence case ("Starred", "All cities", "Hide done spots"). The 22-char cut can end mid-word with no ellipsis.
- Why: `writing.md › Best practices`: "Adopt capitalization rules that align with your app’s style, then apply them consistently."
- Proposal: Use the user's own text, only capitalising the first letter ("Rooftop bar"); truncate at a word boundary with "…" and keep the full query in `title`/aria-label.
- Acceptance: query "rooftop bar" gives chip "Rooftop bar"; a 40-char query ends with "…".
- Effort: S

### ☐ UX-C-15 · AI status messages: one banner doing four jobs, low-contrast helper text, no retry
- Severity: Medium
- Lens: Content & writing
- Principle: Purpose
- Flow: Part C › 6. AI search engine states  · Register: C-01 (behavioural), new (UX)
- Evidence: States spell/p1/p2/local/zero/error are text-only in `.v6-fmsg` (filter_v6.js:456-468). Busy dot pulses (`v6Pulse`, style.css:2202, no reduced-motion override found for it). Warn tone is amber `#fde68a` on #161c28 (passes), but `.v6-fhint` and `.v6-fsubtle` are `--v6-text-3` 12–12.5 px = 3.85:1 on surface (fail; style.css:2549, 2602). "Search failed. Check your connection and try again." (error) has no Retry button; "AI is unavailable right now · showing quick matches" gives no way to retry the AI step; "No spots match that. Try fewer or different words." gives no action. In state `p1` the copy "Quick matches shown · AI is refining…" is a spinner-less dot only.
- Why: `generative-ai.md › Outputs`: "Make it easy for people to refine or revert generated results" and "Help people improve requests when blocked". `writing.md › Best practices`: "Write clear error messages." with "what someone can do to fix it".
- Proposal: Add a text button in the banner for each warn state: error → "Try again" (re-run same query), local → "Retry AI", zero → "Switch to keyword" and "Clear search". Set hint and sub-line text to `--v6-text-2` (7.4:1). Add `role="status"` (see UX-C-10). Under `prefers-reduced-motion` stop the dot pulse.
- Acceptance: kill the network, run an AI search: banner offers "Retry AI"; tapping re-runs it. Hint text measures ≥4.5:1.
- Effort: M

### ☐ UX-C-16 · AI result tags: state expressed by dashed border and a "+ " prefix; counts at 12 px grey
- Severity: Low
- Lens: Visual & craft
- Principle: Craft
- Flow: Part C › 3.2 AI tag groups  · Register: C-13 (behavioural)
- Evidence: Off tags use `.is-dim` = dashed border + `--v6-text-3` text (style.css:2575) and label "+ name"; on tags have a filled #262c44 background and no checkmark. The same `is-dim` style is also used for zero-count categories and cities (filter_v6.js:541, 515), so "off" and "unavailable (0)" look identical. Count `<b>` is 12 px `--v6-text-3` (3.85:1, style.css:2571). Chip height 34 px (style.css:2564-2565). The last-tag guard shows a snack, not an inline cue (filter_v6.js:359).
- Why: `toggles.md › Best practices`: "Avoid relying solely on different colors". Skill lens 1 contrast 4.5:1.
- Proposal: Show a leading check icon (fa-check) on selected chips; use dashed border only for "off", and for 0-count use a disabled style (opacity .45, no dashed). Counts at `--v6-text-2`. Raise tag chip height to 40 px with 8 px gaps.
- Acceptance: on/off/zero are distinguishable in greyscale; count text ≥4.5:1.
- Effort: S

### ☐ UX-C-17 · New search widens results instead of replacing them, with no visible cue in the header
- Severity: Medium
- Lens: Interaction
- Principle: Agency
- Flow: Part C › 6 Edge cases; 3.3 Saved searches  · Register: C-09
- Evidence: Each new AI/keyword search adds to the active set (OR union; smart_search.js:867, 935; filter_v6.js:287). The only text explaining it is a 12.5 px hint "Showing spots that match any of the N searches." inside the sheet (filter_v6.js:499) after at least two are on. The chip row shows each as a separate chip but the user searching "cafe" after "museum" will see more pins, not fewer — the opposite of what search implies.
- Why: `search-fields.md › Scope bars and tokens`: "Default to a broader scope and let people refine it as they need" — here scope is widened silently. `feedback.md › Best practices`: "Consider integrating status feedback into your interface."
- Proposal: Default new search = replace (previous searches stay saved, but switched off). In the header snack from UX-C-07 add "Added to 2 other searches" only when the user explicitly picks "Add". Show "any of N" next to the Filters count.
- Acceptance: searching "cafe" after "museum" shows only cafes; Saved searches still lists both, with "museum" off.
- Effort: M

### ☐ UX-C-18 · Destructive actions in the sheet are inconsistent: three paths without Undo
- Severity: Medium
- Lens: Interaction
- Principle: Agency
- Flow: Part C › 3.4, 3.5, 3.7  · Register: C-23
- Evidence: Delete one saved search → snack + Undo for 5 s (filter_v6.js:392). "Delete all saved searches" → confirm dialog, no Undo (filter_v6.js:404-410). Categories "Clear" → immediate, no Undo (filter_v6.js:175). City change silently drops categories → snack but no Undo (filter_v6.js:159-164). Snack disappears after 5000 ms (filter_v6.js:112) and a second snack replaces the first Undo (C-11).
- Why: `feedback.md › Best practices`: "Warn people when they initiate a task that can cause data loss that’s unexpected and irreversible." Judgment: choose one rule — confirm (irreversible) or Undo (reversible) — consistently.
- Proposal: Snackbar with Undo for Categories "Clear" and for categories dropped on city change; keep confirm only where Undo is not possible (Delete all), or give Delete all a 10 s Undo and drop the confirm. Make Undo snacks 8 s and stackable (queue).
- Acceptance: every filter-clearing action offers Undo within 8 s; a second action does not remove the first Undo.
- Effort: M

### ☐ UX-C-19 · "Clear all (N)" count disagrees with the header badge
- Severity: Low
- Lens: Content & writing
- Principle: Craft
- Flow: Part C › 2. chip row; 3.9 Footer Clear all  · Register: C-14
- Evidence: Header badge = categories + day + searches + city (ui_v6.js:255); sheet "Clear all (N)" also counts Starred and Hide-done-off (filter_v6.js:233-241). With only Starred on, the header shows "Filters" (no badge) while the sheet says "Clear all (1)". The Filters chip label is empty with a white 11 px count on accent: 3.33:1 (measured), fails.
- Why: `writing.md › Best practices`: "Consistency builds familiarity". Skill contrast rule 4.5:1 for 11 px text.
- Proposal: One shared `activeFilterCount()` used by the badge and footer; badge text colour #0b0f17 on accent (≈5.8:1) or accent darkened to #6d5dd6 behind white.
- Acceptance: both counts always equal; badge text ≥4.5:1.
- Effort: S

### ☐ UX-C-20 · Saved Spots / sheet empty states give no way forward in the sheet itself
- Severity: Medium
- Lens: Content & writing
- Principle: Purpose
- Flow: Part C › 3 (Empty hint), 3.7 Categories, 5 Effects  · Register: C-17, C-20
- Evidence: Sheet empty hint: "Nothing matches all of these. Try turning one filter off." (index.html:1131) is plain 12.5 px amber text with no action, while Clear all lives in the footer beneath it. "No categories in <City> yet." (filter_v6.js:533) and "No saved searches yet." (filter_v6.js:588) offer no next step. A city with all categories ≤2 spots shows a lone "+N more" (C-17; filter_v6.js:534-536). The map with 0 results is empty with no message at all (flows doc §5).
- Why: `writing.md › Best practices`: "Provide clear next steps on any blank screens."
- Proposal: Empty hint becomes a row: "No spots match these filters" + "Clear all" text button (and name the likely culprit, e.g. "Hide done is on"). Saved searches empty: "Search above and your results are saved here." On the map with 0 results, show a bottom pill "No spots match · Clear filters".
- Acceptance: with 0 results the map shows a pill with Clear filters (one tap resets, with Undo); the sheet hint contains a Clear action.
- Effort: M

### ☐ UX-C-21 · Paused sections only dim at 45 % opacity but stay tappable
- Severity: Medium
- Lens: Visual & craft
- Principle: Responsibility
- Flow: Part C › 3.3, 3.7, 3.8 (paused state)  · Register: C-19
- Evidence: `.v6-fchips.is-paused { opacity: .45 }` (style.css:2563) applied to categories and saved searches while a day is on; chips remain enabled (filter_v6.js:381-385, 168-171). Dimming to 45 % pushes already-3.85:1 text well under 3:1 and communicates "disabled" only by opacity — a screen reader gets no "disabled" state. Saved-search taps toggle state with no visible effect (C-19).
- Why: `accessibility.md`: Judgment cites skill lens 1 (contrast 4.5:1). `feedback.md › Best practices`: "Show people when a command can’t be carried out and help them understand why."
- Proposal: Set `aria-disabled="true"` on paused chips and on tap show the existing "Turn day off" snack for saved searches too (as categories already do). Keep the "Paused while Day N · … is on" line but give it an action link "Turn day off".
- Acceptance: tapping a paused saved search shows the same snack with "Turn day off"; screen reader announces "dimmed/unavailable".
- Effort: S

### ☐ UX-C-22 · Search input fields: placeholder-only context, no visible scope, no clear button
- Severity: Low
- Lens: Conventions
- Principle: Familiarity
- Flow: Part C › 1. Header search bar; 3.1  · Register: new
- Evidence: Native cancel button is hidden in both inputs (`::-webkit-search-cancel-button { appearance:none }`, style.css:1689, 2546) and no replacement exists, so the "Clear button" part of a search field is missing; text is 14 px (header, style.css:1685) — iOS Safari zooms the page on focus for inputs under 16 px (header 14 px, sheet 15 px: style.css:2544); viewport is also `user-scalable=no` (measurements). Placeholder "Search spots or ask AI" is `--v6-text-3` (4.32:1 on app bg, 3.85:1 on surface: fail). Scope (current city) is not mentioned in the placeholder although results combine with the city filter (filter_v6.js:483).
- Why: `search-fields.md`: "displays a Search icon, a Clear button, and placeholder text". `searching.md › Best practices`: "Clearly display the current scope of a search."
- Proposal: Add a 44×44 clear (×) button shown when the field has text; set both inputs to 16 px; placeholder "Search in Paris or ask AI" (current city) at `--v6-text-2`.
- Acceptance: × appears when text exists and clears + refocuses; no page zoom on focus on iOS; placeholder names the scope.
- Effort: S

### ☐ UX-C-23 · Snackbar: 5 s Undo, overlaps the sheet footer and uses a dark-violet action on light grey
- Severity: Low
- Lens: Visual & craft
- Principle: Craft
- Flow: Part C › 3.10 Snackbar  · Register: C-11
- Evidence: `.v6-snack` bottom 96 px, z-index 2100, light #e6e9ef (style.css:2592-2598) — the only light-themed surface in a dark UI. Inside the 90 vh sheet the footer is about 46 px + 22 px padding + safe-area, so the snack sits directly over "Show N spots" (bottom 96 px vs. footer top ≈ 80 px). Action text #534ab7 on #e6e9ef ≈ 6:1 (ok) but the button is 26 px tall (6 px padding + text; style.css:2600). Auto-dismiss 5000 ms for a message with an action, with no pause on touch/focus.
- Why: `feedback.md › Best practices`: "Make sure all feedback is accessible." Skill lens 1 target size 28/44 pt.
- Proposal: Anchor the snack above the sheet footer when the sheet is open (bottom = footer height + 12 px); make Undo ≥44 px tall; pause the timer while pressed/focused; 8 s for action snacks.
- Acceptance: with the sheet open the snack never covers the footer buttons; Undo target ≥44 px.
- Effort: S

### ☐ UX-C-24 · Sheet text sizes: section titles and hints at 12.5 px in `--v6-text-3`
- Fix with: UX-0-01 (cross-cutting)
- Severity: Medium
- Lens: Accessibility
- Principle: Craft
- Flow: Part C › 3. Filter sheet (all sections)  · Register: app-wide (lead) — area instance
- Evidence: `.v6-gl` section labels ("Search your spots", "Saved searches", "Show", "Categories"): 12.5 px, `--v6-text-3` (style.css:1989) = 4.00:1 on #121826 sheet; `.v6-fhint` 12.5 px same colour (style.css:2549); `.v6-fchip b` counts 12 px (style.css:2571); `.v6-fsubtle` 12 px (style.css:2602). These carry meaningful help ("Tap a tag to include or leave it out", "Showing spots that match any…").
- Why: skill lens 1 (from `accessibility.md`): 4.5:1 for normal text; lead's measurement table shows 4.00:1.
- Proposal: In the filter sheet only, map `.v6-gl`, `.v6-fhint`, counts to `--v6-text-2` (#a3abbb, 7.68:1) and 13 px; keep section titles uppercase-free.
- Acceptance: every informational text node in the sheet ≥4.5:1 in the contrast scan.
- Effort: S

### ☐ UX-C-25 · Legacy "AI Smart Search" panel strings still in index.html at 10 px
- Fix with: UX-0-04 (cross-cutting)
- Severity: Low
- Lens: Content & writing
- Principle: Craft
- Flow: Part C › (legacy engine UI; Part C §0 note)  · Register: new
- Evidence: index.html:318-332 holds the old panel: title "AI Smart Search" at `text-[12px]`, hint "Ask AI to filter based on your keyword. Paste/Type full sentence or keyword." at `text-[10px] text-slate-500` (3.6-4.0:1), icons `text-[10px]`; it lives under `.v6-legacy`, hidden by `display:none !important` (style.css:1651) but `#aiAssistFilterInput` and `#kwSearchInput` are still used as hidden transport inputs (index.html:333, 419; filter_v6.js:299). Text is hidden from users today, so impact is on maintenance and on any future un-hide.
- Why: Judgment — dead markup with sub-11 px text can leak into screen-reader/Find-in-page results only if `display:none` is dropped; no HIG page applies.
- Proposal: Remove the legacy visible copy; keep only `<input type="hidden">` transports or call `submitSmartSearch(q)` with a parameter instead of a hidden DOM field.
- Acceptance: grep of index.html shows no `text-[10px]` strings inside the legacy search panel; search still works.
- Effort: S

### ☐ UX-C-26 · Filter Day / days view: day count text and numbering are inconsistent with the map
- Severity: Low
- Lens: Content & writing
- Principle: Craft
- Flow: Part C › 3.8 Itinerary day  · Register: C-07, C-18
- Evidence: Row sub-line "5 spots · tap to change" uses the plan's timeline length (filter_v6.js:551-552) but the map shows fewer when Starred only or Hide done are on (aap.js:6334-6339); day number is `dayIndex+1` in the sheet row/snack but the visible index elsewhere (filter_v6.js:139, 577). UX effect: "Day 2" in the sheet can be "Day 1" on the map chip and list.
- Why: `writing.md › Best practices`: "Consistency builds familiarity" — same label for the same object.
- Proposal: Use `v6ItinDayContext().dayNo` for every Day label; show "5 stops · 3 shown" when a filter hides some.
- Acceptance: a trip with a hidden suggested day shows the same Day number in chip, sheet, snack and list.
- Effort: S

### What works in Part C (keep)
- One search box for both modes with a live mode hint ("Ask AI" / "Search") — low-friction entry (ui_v6.js:49-60).
- Filters apply live and closing never discards; Clear all (N) with an Undo snackbar (filter_v6.js:242-263) — matches the "agency" principle.
- Chip row is state-first: active filters appear as chips with remove icons, order puts Starred and City first (ui_v6.js:229-256).
- AI results are tags the user can toggle, with confidence groups, counts and a "keep at least one tag" guard (filter_v6.js:356-365, 471-482) — meets `generative-ai.md › Outputs` "refine or revert generated results".
- Specific progress copy ("Checking spelling and finding matches…") rather than a bare spinner (filter_v6.js:458) — matches `generative-ai.md`: "Messages that describe what’s actually happening".
- Phase 1 quick local results shown immediately before the AI answer; graceful fallback copy when AI fails (filter_v6.js:459-462).
- Sheet footer is pinned with safe-area padding (style.css:2584); primary button 46 px tall; sheet and chip text is sentence case consistently (apart from UX-C-14).
- Keyword search works offline and says so (filter_v6.js:444); empty Saved Spots state has "Clear filters" with Undo (spots_v6.js:215-223).

---

## Part D — Weather, sky, stargazing, currency, holidays
Flows reference: `USER_FLOWS.md` › Part D. HIG pages used: Read and cited from local cache: accessibility.md, charting-data.md, charts.md, color.md, entering-data.md, feedback.md, loading.md, maps.md, pickers.md, privacy.md, segmented-controls.md, sheets.md, toggles.md, writing.md. Not quoted exactly (marked Judgment): undo-and-redo.md, sheets.md grabber behaviour..

### ☐ UX-D-01 · Rebuild the planner result and saved cards to the V6 type scale
- Fix with: UX-0-04 (cross-cutting)
- Severity: High
- Lens: Accessibility
- Principle: Craft
- Flow: Part D › Stargazing planner (results, saved locations)  · Register: new (related D-P9)
- Evidence: The planner result template and saved-card template (aap.js:4400-4900) still use Tailwind sizes that V6 CSS does not override (only `.text-[8px]` inside `#sgPlannerPanel` is lifted to 12 px, style.css:2295). Counts in that range: `text-[9px]` ×13, `text-[8px]` ×6, `text-[8.5px]` ×2, `text-[7.5px]` ×2, `text-[7px]` ×1, `text-[6.5px]` ×1. Examples: the "Moon % = illumination · Conf % = forecast confidence" legend is 7.5 px slate-700 (aap.js:4502-4503); the saved-card line "B4 · 2h ago" is `text-[8px] text-slate-600` (aap.js:4880); "Best: 92 · Excellent" is 9 px (aap.js:4881). Slate-600 on the sheet is 2.34:1 (measurements), slate-700 is lower still. The key result (best night, scores, moon, Bortle) is therefore the least legible content in the whole feature.
- Why: `typography.md` as distilled in the skill: 11 pt minimum, 17 pt default; `accessibility.md › Color and effects`: "Convey information with more than color alone" (and contrast 4.5:1).
- Proposal: Move the result and saved-card markup to the same V6 classes the Today/Tonight sheet already uses (`v6-grp`, `v6-row`, `v6-row-sub` 12.5 px, `--v6-text-2/3`). Floor at 12 px for captions, 14 px for values, and `--v6-text-2` (#a3abbb, 7.68:1) for anything the user must read. Replace the 7.5 px legend with a one-line caption at 12 px, or an info button that opens the explanation.
- Acceptance: In a 390 px render, no text node in `#sgpResults` or `#sgpSavedList` is under 12 px or under 4.5:1 against its background.
- Effort: M

### ☐ UX-D-02 · Replace "Bortle undefined" and the bare "B4" with plain language
- Severity: Medium
- Lens: Content & writing
- Principle: Simplicity
- Flow: Part D › Stargazing planner header and saved cards  · Register: D-S1 (functional root cause); UX angle new
- Evidence: Header line "Bortle ${bortle.class}" (aap.js:4504) and saved line "B${bortle.class}" (aap.js:4880) print "undefined" because the field is `.bortle` (D-S1). Even when fixed, the number is unexplained jargon. In the Tonight sheet it is only a footnote "Light pollution (Bortle) is a regional estimate" (index.html:2590). The code already has a plain-English mapper for the spot HUD (`map.js:3331`).
- Why: `writing.md › Write for everyone`: "avoiding jargon and gendered terminology". 
- Proposal: After fixing the field, show "Dark sky · Bortle 3" (label first, number second). Reuse the HUD's label mapper. Saved cards: "Dark sky · 2 h ago" rather than "B3". Never render a template value that can be `undefined`: fall back to "Light pollution unknown".
- Acceptance: No result or saved card contains the strings "undefined" or "NaN"; every Bortle number is accompanied by a words label.
- Effort: S

### ☐ UX-D-03 · Stop labelling the Lisbon default as "Near you"
- Severity: High
- Lens: Content & writing
- Principle: Responsibility
- Flow: Part D › Weather sheet header / location resolution  · Register: D-W1 (functional); UX angle new
- Evidence: With no GPS and no stored fix, `wdPlaceSource` still reads "Near you" (index.html:2392) while data is for the hard-coded Lisbon fallback (aap.js:74-79). Same label logic feeds sky, overlay centre and currency ("Your trip" at index.html:2719).
- Why: `privacy.md`: "Asking for more data than a feature needs … can make it hard for people to trust your app" — the inverse also holds: claiming a location the app does not have. Also Judgment: a wrong place presented as the user's is misinformation.
- Proposal: When the source is the fallback, show "Lisbon · default" with a text button "Use my location" that triggers the permission request in context. Keep "Near you" only for a real fix.
- Acceptance: With geolocation denied and no trip selected, the header never says "Near you"; tapping "Use my location" fires the browser prompt.
- Effort: S

### ☐ UX-D-04 · Never show a green "Good" when air-quality data failed
- Severity: High
- Lens: Interaction
- Principle: Responsibility
- Flow: Part D › Weather sheet › Conditions  · Register: D-W4 (functional); UX angle new
- Evidence: A failed AQI fetch yields value "—" with label "Good" in green (aap.js:2903-2908, 3017-3021, 6035-6037). The `v6-val-tag` carries the colour (style.css:2157). Also D-W5: missing temperature prints "0°" (aap.js:2954-2955), a plausible but false reading.
- Why: `feedback.md`: "display status information in a passive way" only works if the status is true. Judgment: a wrong safety-adjacent reading (air quality, UV) is worse than none.
- Proposal: On failure show "Unavailable" in `--v6-text-3` with no colour tag, and "—" for missing temperature. Keep colour tags only when a number exists.
- Acceptance: With the AQI endpoint blocked, the row reads "—  Unavailable" in grey; with temperature null the hero reads "—°".
- Effort: S

### ☐ UX-D-05 · Give a cold-open weather failure an error state with Retry
- Severity: Medium
- Lens: Interaction
- Principle: Agency
- Flow: Part D › Weather sheet › loading  · Register: D-W2, D-S4, D-S9
- Evidence: Cold open + failed fetch keeps "Loading live data..." / "Syncing…" forever (aap.js:2790-2803, comment admits it). The sky tab replaces `#sgLoading` with an error glyph permanently (D-S4). Background-refresh failures are silent (D-S9). The loader is an icon plus an all-caps 11 px label with `tracking-widest` (index.html:2420-2423), the only uppercase left in a sentence-case sheet.
- Why: `loading.md`: "Show something as soon as possible" and `loading.md › Showing progress`: "Clearly communicate that content is loading and how long it might take". Judgment: a loader with no timeout has no way out.
- Proposal: After 8 s show "Couldn't load weather. Check your connection." with a Retry button; replace the uppercase loader with the V6 skeleton (`.v6-skel`, already used in the currency sheet, index.html:2727). When a refresh fails but old data exists, keep it and show "Offline · updated 3 h ago" in the meta line.
- Acceptance: Blocking the weather host shows the error + Retry within 10 s; Retry works; the loader label is sentence case.
- Effort: M

### ☐ UX-D-06 · Give the gauge a text alternative and legible sub-label
- Fix with: UX-0-01 (cross-cutting)
- Severity: Medium
- Lens: Accessibility
- Principle: Craft
- Flow: Part D › Tonight's sky › score gauge  · Register: new
- Evidence: The 108 px SVG gauge (index.html:2490-2520) has no `role="img"` or `aria-label`; its sub-label "SEEING" is `font-size="7"` in a 120-unit viewBox rendered at 108 px, i.e. about 6.3 px, `fill rgba(167,139,250,.65)`, all caps with letter-spacing 1.8. The arc starts at stroke dashoffset 301.6 and animates for 1.1 s (index.html ~2500) with no reduced-motion override (reduced-motion blocks are at style.css:1387, 1483, 2321, 2741, 3140, 3158, none for `sgGaugeArc`).
- Why: `charting-data.md`: "Make every chart in your app accessible" — provide labels and descriptions; `accessibility.md › Motion`: reduce non-essential animation.
- Proposal: Add `role="img" aria-label="Seeing score 82 of 100, Good"` updated with the score (the text already exists in `#sgQualLabel`). Delete the 6 px sub-label or raise it to 11 px at full contrast. Skip the arc transition under `prefers-reduced-motion`.
- Acceptance: VoiceOver reads the score and quality once; no SVG text renders under 11 px; with reduced motion on the arc appears without animation.
- Effort: S

### ☐ UX-D-07 · Make the sky-overlay controls a real V6 sheet, with switch semantics
- Severity: Medium
- Lens: Conventions
- Principle: Familiarity
- Flow: Part D › Map sky overlay controls  · Register: D-O6 (related), new
- Evidence: `#sgHeatControlsDrawer` is a fixed 256 px left side drawer starting at `top:108px` (index.html:688-695) with legacy classes: caption `text-[9px] uppercase tracking-widest` "Seeing conditions" (index.html:704), legend rows 11 px, toggles `w-10 h-5` = 40×20 (index.html:742, 756) with `aria-label` only. Their state is changed in aap.js:9122-9160 via classes; no `aria-pressed` is ever set on `sgLayerVisBtn`/`sgLabelsBtn` (the only aria-pressed writers are aap.js:5809, 5855, 5898, 5929). The V6 `.v6-switch` (44×26, `aria-pressed`) used in the weather sheet (style.css:2191) is not used here; the drawer only recolours the track (style.css:2287). It has no `role=dialog`. Meanwhile every other secondary surface is a bottom sheet.
- Why: `sheets.md`: "Display only one sheet at a time from the main interface." and `toggles.md`: "choose between a pair of opposing values". Familiarity: iOS places such controls in a bottom sheet / popover, not a side drawer.
- Proposal: Convert to a V6 bottom sheet (`v6-sheet-head`, close 32→44 hit area) containing: legend (kept), `v6-switch` rows with `aria-pressed`, radius slider (see 08), and "Turn off sky overlay" as a ghost/destructive row. Sentence-case captions at 12.5 px.
- Acceptance: Switch hit area at least 44×44 (can be the full row); screen reader announces "Score labels, switch, on"; no text under 12 px; the drawer is dismissed by backdrop, close button and Esc.
- Effort: M

### ☐ UX-D-08 · Put the radius control and a real "overlay on/off" in one place
- Severity: Medium
- Lens: Interaction
- Principle: Simplicity
- Flow: Part D › Map sky overlay  · Register: D-O6, D-O2
- Evidence: The radius slider lives only in the Tonight's-sky sheet (index.html:2578-2581), which auto-closes when the overlay turns on (aap.js:9024-9029), so the radius row is effectively unreachable once the overlay is visible. The drawer's "Colour layer" switch (index.html:737-747) hides the whole overlay, not just colour (D-O6). `oninput` refetches a 13–49 call grid on every 25 km step (D-O2).
- Why: Judgment: a control must be available where its effect is seen; `feedback.md › Consider integrating status feedback`: keep controls "near the items they describe".
- Proposal: Add the radius row to the overlay controls sheet (UX-D-07). Fire the refetch on `change` (release), update the label on `input`. Rename "Colour layer" to "Show overlay" or make it hide colours only and keep labels.
- Acceptance: From the map, overlay on, user can change radius in 2 taps; dragging the slider triggers at most one grid fetch.
- Effort: M

### ☐ UX-D-09 · Make the overlay legend match what is drawn
- Severity: Medium
- Lens: Visual & craft
- Principle: Craft
- Flow: Part D › Map sky overlay legend  · Register: D-O5
- Evidence: Legend swatches are #a78bfa / #34d399 / #fbbf24 / #f97316 / #dc2626 (index.html:709-729). The canvas blends from stops violet (124,58,237) at 90, emerald (16,185,129) at 70, amber (217,119,6) at 50, orange (234,88,12) at 30, red (220,38,38) at 0 (map.js:3305-3312), so the swatch hues differ from the map (e.g. fair #fbbf24 vs #d97706). Bands in the legend are 90/70/50/30; the sheet's labels use 80/60/40/20 (D-O5). Ordering red→orange→amber→emerald→violet runs through the red/green confusable pair.
- Why: `charts.md`: "Avoid relying solely on color to differentiate between different pieces of data"; `color.md`: "provide the same information in alternative ways".
- Proposal: Generate legend swatches from `_sgScoreToRgb` at the band midpoints; share one threshold table between sheet, legend, spot HUD. Keep the score labels on by default (they are the non-colour channel) and make them a persistent setting rather than forced on each activation (aap.js:9043-9047 forces `true`).
- Acceptance: For each band, the swatch colour equals the canvas colour at the band midpoint; the same score gets the same word in the sheet and on the map.
- Effort: S

### ☐ UX-D-10 · Do not let the overlay canvas block map gestures
- Severity: High
- Lens: Interaction
- Principle: Agency
- Flow: Part D › Map sky overlay  · Register: D-O1, B-2
- Evidence: With labels on (forced on every activation) the full-size canvas gets `pointer-events:auto` and sits as a sibling of Leaflet's panes (map.js:3274-3279; flows doc). Drags and marker taps may hit the canvas.
- Why: `maps.md`: "Noninteractive elements that obscure the map can interfere with people's expectations".
- Proposal: Keep `pointer-events:none` always; hit-test label taps by listening on the map container (`map.on('click')`) against `_sgLabelHitboxes` (already computed, hit radius ≥22 px, map.js:3242).
- Acceptance: With the overlay and labels on, one-finger pan, pinch-zoom and marker tap all work; tapping a score label still opens the spot HUD.
- Effort: S

### ☐ UX-D-11 · Show overlay load failures and partial data honestly
- Severity: Medium
- Lens: Interaction
- Principle: Responsibility
- Flow: Part D › Map sky overlay › grid fetch  · Register: D-O4
- Evidence: Status "Fetching grid data…" is hidden by a fixed 4 s timer (aap.js:9049-9050) regardless of completion; failed points are scored with default weather (cloud 50, humidity 70) and drawn like real ones; errors are console-only (D-O4).
- Why: `loading.md`: "Clearly communicate that content is loading and how long it might take"; `feedback.md`: "Use alerts to deliver critical … information".
- Proposal: Keep the status row until the fetch resolves; show "Loaded 41 of 49 points" when partial; skip failed points instead of faking them; on total failure show a snackbar "Couldn't load sky data · Retry" using the existing V6 toast.
- Acceptance: Throttle the network: the status stays until done; blocking the weather host shows a Retry toast and no blobs.
- Effort: M

### ☐ UX-D-12 · Show overlay and spot times in the place's local time
- Severity: Medium
- Lens: Content & writing
- Principle: Familiarity
- Flow: Part D › Map sky overlay legend / spot HUD  · Register: D-O3, D-W3
- Evidence: Grid requests use `timezone=UTC` and the legend/HUD print UTC "HH:MM" (map.js:2784-2796, 3060, 3375-3376), while the sheet shows local times; trip cities in other zones parse the wrong hour (D-W3).
- Why: Judgment: bare UTC clock values with no zone label read as local time.
- Proposal: Request `timezone=auto`; show "Best around 22:00 local". If UTC must remain, label it "UTC".
- Acceptance: In Tokyo and Lisbon, the overlay hour equals the sheet's hour for the same moment.
- Effort: S

### ☐ UX-D-13 · Weather and currency sheets need dialog semantics and a state-bearing tablist
- Severity: Medium
- Lens: Accessibility
- Principle: Familiarity
- Flow: Part D › Weather sheet, currency sheet  · Register: D-W9, D-C9
- Evidence: `#weatherDrawerSheet` and `#currencyDrawerSheet` have no `role="dialog"`/`aria-modal`, focus handling or Esc (index.html:2377, 2691); the Today / Tonight's sky buttons have `role="tab"` but no `aria-selected` or panel link (index.html:2406-2407); the result `#cdConverterResult` is not an `aria-live` region; the picker close X (index.html:2760) has no `aria-label`. By contrast the V6 date calendar is correct: `role="dialog" aria-modal="true" aria-labelledby`, Esc, focus in and return (aap.js:4604, 4660-4673).
- Why: `accessibility.md › VoiceOver`: "Describe your app's interface and content for VoiceOver"; `sheets.md`: a modal sheet "prevents people from interacting with the parent view".
- Proposal: Copy the calendar's pattern to both sheets (role, aria-labelledby, focus first control, restore focus, Esc). Set `aria-selected` and `aria-controls` on tabs, `aria-live="polite"` on the converted amount, `aria-label="Close"` on the picker X.
- Acceptance: VoiceOver announces "Weather, dialog" on open, "Tonight's sky, tab, selected"; Esc closes; focus returns to the opener.
- Effort: S

### ☐ UX-D-14 · Raise hit areas of small controls in this area to 44 pt (or at least 28 pt with spacing)
- Fix with: UX-0-05 (cross-cutting)
- Severity: Medium
- Lens: Accessibility
- Principle: Craft
- Flow: Part D › all sheets  · Register: new
- Evidence: Measured: sheet Close 32×32; Today / Tonight's sky 174×32 (`.v6-seg-btn` height 32, style.css:2012); swap 34×34 (style.css:2231); currency buttons 79×36/74×36; quick amounts 49–57×32 (style.css:2234); amount field 239×36. Not in scan: calendar days 38 px tall (style.css:3118) and prev/next month 32×32; planner back button 34×34 (style.css:2297), Go 32 high (style.css:2300), saved-card trash `w-7 h-7` = 28×28 with 9 px icon (aap.js:4882-4884) next to a whole-row tap target, overlay switches 40×20.
- Why: `accessibility.md` (iOS/iPadOS): "44x44 pt" default, "28x28 pt" minimum; the skill gives these numbers.
- Proposal: Keep the visuals, enlarge hit areas with padding or `::after` inset -6 px: close 44×44, segment control 40–44 tall, quick amounts 40, calendar day cells 44 tall (6 rows still fit: 6×44=264 within the 88 vh sheet), trash 44×44 with 12 px icon.
- Acceptance: Each listed control has a computed hit rect of at least 44×44 (28×28 hard floor for the trash/overlay switch if the row is also tappable).
- Effort: M

### ☐ UX-D-15 · Fix the currency header so it matches the pair being converted
- Severity: High
- Lens: Content & writing
- Principle: Purpose
- Flow: Part D › Currency sheet  · Register: D-C1, D-C8
- Evidence: The header reads the location's currency ("Japan — Japanese Yen", `cdLocalCurrencyLabel`, index.html:2721) while the saved TO pair can be INR (aap.js:5279-5282, 5743-5752). The default FROM is always EUR (D-C8) with no "home currency" setting anywhere. The attribution line is static "ECB · Updated daily" (index.html:2805) while the source is a different API with no rate date (D-C6).
- Why: `entering-data.md`: "offer choices instead of requiring text entry"; Judgment: header and controls must not contradict each other.
- Proposal: Add a one-tap chip "Switch to Japanese Yen (JPY)" whenever the destination currency differs from TO; show the rate date: "1 EUR = 163.4 JPY · rate of 12 Dec". Provide "Home currency" in Settings as a real field.
- Acceptance: In a Japan trip with TO=INR the sheet shows the chip; tapping it sets TO=JPY and the header and result agree; the attribution shows a date from the API response.
- Effort: M

### ☐ UX-D-16 · Currency result: say why it is blank, keep the stale rate, announce changes
- Severity: Medium
- Lens: Interaction
- Principle: Responsibility
- Flow: Part D › Currency converter  · Register: D-C2, D-C3, D-C7
- Evidence: Picking a currency clears the FX cache; if refetch fails, the result is "—" with no message and the rate line shows the previous pair (D-C3). After 24 h offline no rate is used though an older one is cached (D-C2, aap.js:5052-5053). Overflow prints "0"; negative/invalid input shows "—" without a message (D-C7). The input is `type=number` with placeholder "0" and `min=0` (index.html:2733).
- Why: `entering-data.md › Dynamically validate field values`: "provide feedback as soon as you detect" an error; `writing.md › Write clear error messages`: "display it as close to the problem as possible".
- Proposal: Fall back to the last cached rate and flag it "Offline rate from 10 Dec"; on no rate show the existing `cdError` row ("Rate unavailable — try again") under the result with Retry; show "Enter a positive amount" beneath the field for invalid input. Add `aria-live="polite"` on the result.
- Acceptance: Offline after one successful load still converts and says the rate date; invalid input shows an inline message.
- Effort: M

### ☐ UX-D-17 · Currency picker panel: finish the V6 pass and prevent iOS focus zoom
- Severity: Low
- Lens: Visual & craft
- Principle: Craft
- Flow: Part D › Currency sheet › picker  · Register: D-C9
- Evidence: The picker is an inline panel inside the converter card with a 200 px list (index.html:2751-2785). V6 overrides lift title/inputs to 13–14 px (style.css:2242-2244), but the search field is 14 px (<16) so iOS Safari will zoom the page on focus (the viewport has `user-scalable=no`, which iOS ignores). The planner field is 15 px (style.css:2299), same problem. Placeholder uses three dots "country..." rather than the ellipsis character used elsewhere ("Fetching grid data…"). The close X has no label and a 13 px icon in a bare button (index.html:2760).
- Why: Judgment (iOS Safari focus-zoom for inputs under 16 px); `writing.md`: apply capitalization/punctuation rules consistently.
- Proposal: Set both inputs to 16 px; use "Search currency or country…"; make the picker a standard sheet row list with a 44 px close; show the most-used and local currency at the top.
- Acceptance: Focusing either field on iPhone Safari does not zoom the page; picker rows at least 44 px tall.
- Effort: S

### ☐ UX-D-18 · Make the stargazing date picker consistent with its trigger
- Severity: Low
- Lens: Content & writing
- Principle: Familiarity
- Flow: Part D › Planner › date calendar sheet (`_sgpOpenCalendar`)  · Register: D-P7
- Evidence: The trigger says "Pick a Date" / "Change Date" (aap.js:4517) with the caption "Forecast available up to 16 days ahead" (title case, 11 px slate-300, 8.5 px caption); the sheet it opens is titled "Pick a night" (aap.js:4607) with a subtitle "Forecast covers today to Wed, 28 Dec · less reliable after 7 days". Disabled days are `#3d4559` on #121826 (style.css:3119), about 1.9:1, with only a `, no forecast` aria-label; past days and beyond-16-day days look identical. After selecting, the opener is re-rendered so focus drops to the body (D-P7).
- Why: `pickers.md`: date pickers let people choose "by selecting a day in a calendar view"; `writing.md`: "Adopt capitalization rules … then apply them consistently."
- Proposal: Use one noun and one case: trigger "Pick a night" / "Change night", caption "Up to 16 days ahead". Mark days 8–16 with a dot or lighter tint (matches the subtitle's "less reliable") and show a one-line legend. Keep the sheet's behaviours (aria-modal, Esc, month nav, "Back to this week").
- Acceptance: Same term in trigger and sheet; days after the seventh are visually distinct from days 1–7; focus lands on the new trigger after choosing.
- Effort: S

### ☐ UX-D-19 · Sentence-case and consistent naming across the planner
- Severity: Low
- Lens: Content & writing
- Principle: Familiarity
- Flow: Part D › Stargazing planner  · Register: new
- Evidence: House style is sentence case, but planner strings are mixed: "Best Night This Week" (aap.js:4471), "Pick a Date", "Change Date" (aap.js:4517), "Location Planner" (index.html:2620), "Saved Locations" (index.html:2682), "Plan a Stargazing Trip" (index.html:2600 comment) vs the row title "Plan a stargazing trip" (index.html:2584). CSS forces `text-transform:none` on the panel (style.css:2294) which hides only the uppercase, not the Title Case. "Plan a stargazing trip · Any place · 7-day forecast" (index.html:2585) says 7 days while the date picker supports 16 (D-P6).
- Why: `writing.md`: "Adopt capitalization rules … then apply them consistently."
- Proposal: "Best night this week", "Pick a night", "Location planner" (or "Stargazing planner"), "Saved places"; unify "7-day" vs "16-day" copy.
- Acceptance: No string in the planner has a capital letter after the first word except proper nouns.
- Effort: S

### ☐ UX-D-20 · Planner search: accept common coordinate formats and explain the field
- Severity: Medium
- Lens: Interaction
- Principle: Agency
- Flow: Part D › Planner › search  · Register: D-P1, D-P9, D-P10
- Evidence: The placeholder "City, coordinates, or Maps URL…" (index.html:2632) promises coordinates, but `48.8566,2.3522` and the comment's own example `-33.8688 151.2093` fail the regex (D-P1) and fall to "Couldn't find "48.8566,2.3522". Try a more specific name … or enter GPS coordinates." (aap.js:3904), which tells them to do what they just did. Hint pills are `span onclick` (not focusable, D-P9) with a 12.5 px/6 px-padding hit of about 31 px. Back and trash buttons have no `aria-label`. No in-flight guard, so a second tap races (D-P10).
- Why: `writing.md › Write clear error messages`: "avoid blame, and be clear about what someone can do to fix it"; `entering-data.md`: offer choices where possible.
- Proposal: Widen the regex (comma or space separator, optional N/S/E/W); on a coordinate-looking miss say "That doesn't look like a valid latitude, longitude. Try 48.8566, 2.3522." Convert hint pills and saved cards to `<button>`s; disable Go while searching.
- Acceptance: All five formats in the register resolve; pills are tabbable; double-tapping Go sends one request.
- Effort: S

### ☐ UX-D-21 · Add Undo to deleting a saved stargazing place
- Severity: Medium
- Lens: Interaction
- Principle: Agency
- Flow: Part D › Planner › saved locations  · Register: D-P8
- Evidence: The 28×28 trash button deletes immediately with no confirm or Undo (aap.js:4764-4783, 4882); it sits at the far right of a row whose body is also a tap target (loads the place), within about 12 px of the edge. The rest of V6 uses toasts with Undo for removals.
- Why: `undo-and-redo.md`: people expect to reverse deletions — Judgment for the exact quote; conventions: V6 itself provides the snackbar+Undo component.
- Proposal: Delete then show the V6 snackbar "Removed Matera · Undo" (5 s). Enlarge the hit area to 44×44 (UX-D-14).
- Acceptance: Delete a saved place; Undo within 5 s restores it in the same position.
- Effort: S

### ☐ UX-D-22 · Stop the holiday button from pulsing forever and say which holiday it is
- Severity: Medium
- Lens: Accessibility
- Principle: Responsibility
- Flow: Part D › Holidays  · Register: D-H1–H4
- Evidence: `#holidayNotifierBtn` is a 48×48 red circle (`bg-red-600`) with `holiday-notifier-shake` `animation: holidayShakeAnim 2.8s ease-in-out infinite` (style.css:1271-1274), defined outside any `prefers-reduced-motion` block. Its `aria-label` is generic "Public holiday reminder"; the bubble text is the fixed "Public holiday reminder! Check the calendar of the selected city." (aap.js:8193) even though the data includes the holiday name (D-H4). Red is the app's "bad"/destructive hue (`--v6-bad`).
- Why: `accessibility.md › Motion`: "Be cautious with fast-moving and blinking animations."; `accessibility.md`: respect reduced motion.
- Proposal: Shake 3 cycles then stop, none under reduced motion; use an accent/amber hue; `aria-label` and bubble: "Today is Bastille Day in Paris · tap for details". 
- Acceptance: With reduced motion the button is static; the label and bubble include the holiday name; animation ends after about 8 s.
- Effort: S

### ☐ UX-D-23 · Do not show wrong-day or contradictory labels as facts
- Severity: Medium
- Lens: Content & writing
- Principle: Responsibility
- Flow: Part D › Tonight's sky / planner / trip weather chip  · Register: D-S3, D-S5, D-S7, D-P6, D-I1, D-S2
- Evidence: Cloud card shows low cloud only (D-S7); hourly strip prints "100%☁" for clear sky (D-S5, aap.js:3790); "Best window: 12 AM – 12 AM" (D-S2); the footnote lists weights (50/25/15/10) that the code does not use (D-S3, index.html:2590); "7-Day…" fetch is 16 days (D-P6); a trip day outside the forecast shows another day's weather (D-I1, itinerary.js:2145-2151).
- Why: `charts.md`: "Summarize the main message of your chart"; Judgment: a label contradicting its value costs trust faster than a missing one.
- Proposal: Show "Clear 100%" (a score) or "0% cloud"; show "No forecast yet" for out-of-range trip days; render a window only if its end is later than its start; replace the footnote with the real formula or "Score combines cloud, humidity, wind and moon".
- Acceptance: No best window with start = end; the footnote text matches the code; out-of-range days show "No forecast yet".
- Effort: M

### ☐ UX-D-24 · Weather sheet loading and layout polish (keep the structure)
- Severity: Low
- Lens: Visual & craft
- Principle: Craft
- Flow: Part D › Weather sheet › Today  · Register: D-W8
- Evidence: Hourly cards use `font-size: 11px / 11.5px / 14px` (style.css:2170-2172) with first-line `--v6-text-3` (4.00:1 on the sheet, fails 4.5:1); "Feels like" meta is text-3 12.5 px (measurement: 23 low-contrast nodes); "Updated 2880 mins ago" never changes unit (D-W8, aap.js:2708-2711). The sheet is `rounded-t-2xl bg-slate-900` (legacy) with `max-height:95dvh` and a drag handle bar of 40×4 px that is visual only (no drag).
- Why: `accessibility.md`: 4.5:1 contrast (skill); `sheets.md`: the grabber should do something if shown — Judgment, exact quote unverified.
- Proposal: Lift text-3 labels to `--v6-text-2` where they carry information; format "Updated 2 days ago"; either support swipe-down-to-close on the handle or remove it.
- Acceptance: Hourly time labels at least 4.5:1; update stamp reads minutes, hours, then days.
- Effort: S

### What works in Part D (keep)
- The V6 calendar sheet (`_sgpOpenCalendar`): modal semantics, Esc, focus in/return, per-day aria-labels including ", no forecast", disabled out-of-range days, `Back to this week`, month nav limited to months that contain selectable days (aap.js:4592-4673).
- The Today / Tonight's sky segmented control: two equal segments, clear selected state (inset accent ring, style.css:2150-2151), short labels. This is the right component for the choice.
- Grouped V6 rows in the Tonight sheet (icon, title, sub, value) and the "Show sky overlay on map" CTA whose text flips to "View sky overlay on map" when already on (ui_v6.js:502).
- The converter: large 30 px amount, swap button, quick amounts, `inputmode=decimal`, and the skeleton while loading (index.html:2727).
- Score labels with a dark halo on the canvas (map.js:3252-3260) give a non-colour channel for the overlay.
- Error copy in the planner names the query and suggests an example (aap.js:3904), which is the right shape; only the coordinate case contradicts itself.
- The daylight note on the overlay ("Daylight now – scores apply after dark", ui_v6.js:507) explains why scores look odd.

---

## Part E — Saved Spots, add spot, AI Assist
Flows reference: `USER_FLOWS.md` › Part E. HIG pages used: (read from local cache with grep) undo-and-redo.md, entering-data.md, generative-ai.md, alerts.md, loading.md, progress-indicators.md, writing.md, feedback.md, sheets.md, menus.md, toggles.md, modality.md, buttons.md, color.md, accessibility.md (grep only; size/contrast numbers via the skill distillation), typography.md and lists-and-tables.md (skill distillation / skimmed)..

### ☐ UX-E-01 · Make status writes honest: show saving/failed state and stop offering Undo as proof of success
- Severity: High
- Lens: Interaction
- Principle: Responsibility
- Flow: Part E › Status changes (star / visited)   · Register: E-2, E-10, E-12 (UX angle: feedback)
- Evidence: Row star → `updateCloudAction` fires a `no-cors` POST with an empty catch (aap.js:599-604) and the snackbar says "Starred X · Undo" (spots_v6.js:322-327, filter_v6.js:112-128) whether or not the write landed. Offline the UI is identical to online. The snackbar is the only feedback; it disappears after 5000 ms and has no failed state.
- Why: `feedback.md › Feedback`: "people typically expect their action or task to succeed, they only need to know when it doesn't." Also `undo-and-redo.md`: "Show the results of an undo or redo."
- Proposal: Keep the instant optimistic UI, but (a) read the JSON result (cors) and on failure change the snackbar to "Couldn't save · Retry" (no auto-dismiss until acknowledged); (b) when `navigator.onLine` is false show "Saved on this device · will sync when online" and queue; (c) show a small pending dot on the row until confirmed.
- Acceptance: In airplane mode, tap a row star: the snackbar text differs from the online one and a Retry/queued state is visible; after reconnect the state clears and survives a reload.
- Effort: M

### ☐ UX-E-02 · AI Assist progress state has no exit and no cancel
- Severity: High
- Lens: Interaction
- Principle: Agency
- Flow: Part E › AI Assist (panels, errors)   · Register: E-3 (UX angle: no cancel, no timeout feedback)
- Evidence: While `_aiAssistIsProcessing` the × is hidden and the backdrop click is ignored (aap.js:885, 1027-1028); the request has no timeout (aap.js:912-916). The progress panel shows only "Sending to AI..." + sub text. 0 buttons are visible on that panel, so a hung request leaves a full-screen modal with 0 taps that dismiss it.
- Why: `modality.md`: "Always give people an obvious way to dismiss a modal view."
- Proposal: Keep a visible "Cancel" text button (44 pt tall) on the progress panel during Steps 1–2; abort via AbortController. After 20 s swap sub-line to "Still working — this can take up to a minute." and after 60 s show the error panel "Taking too long" with Retry / Close. Step 3 (write) may disable Cancel but must still time out.
- Acceptance: Throttle network to offline-hang; Cancel is visible within 1 s of Submit, tapping it returns to the form with the draft intact; at 60 s the error panel appears automatically.
- Effort: M

### ☐ UX-E-03 · Add a review step before AI-extracted spots are written to the shared sheet
- Severity: High
- Lens: Interaction
- Principle: Agency
- Flow: Part E › AI Assist (processing steps)   · Register: E-6 (UX angle: generative-AI guidance)
- Evidence: Step 2 is a cosmetic 900 ms delay ("N spots extracted — verifying data structure…", aap.js:932-938) and Step 3 writes immediately (aap.js:957-966). The user never sees the extracted name/city/category/coordinates before they are saved. The copy "verifying data structure…" implies a check that does not exist.
- Why: `generative-ai.md`: "clearly communicate that AI-generated content may contain errors." Also "ask for confirmation before performing a significant action on someone's behalf."
- Proposal: Replace Step 2 with a result card list (name, city, category, "Location found / not found") with "Save N spots" (primary) and "Edit text" (secondary) and a one-line note "AI can get details wrong — check before saving." Remove the fake "verifying" copy.
- Acceptance: After Submit the user sees the extracted items and must tap Save; Cancel at this point writes nothing to the sheet.
- Effort: L

### ☐ UX-E-04 · Error copy exposes developer text and raw responses
- Severity: High
- Lens: Content & writing
- Principle: Responsibility
- Flow: Part E › AI Assist › Errors   · Register: E-23, E-16
- Evidence: Server text is passed straight through (aap.js:924-925, 942-950): e.g. "…try switching to gemini-1.5-flash in AI_ASSIST_CONFIG", "Raw: {…", "A server error occurred: <raw message>". The error body is 11 px slate-500 (index.html:~1501, `text-[11px] text-slate-500`) ≈ 3.7–4.0:1 on slate-900. Add-spot failure always says "The connection timed out" (aap.js:644) even for non-network failures.
- Why: `writing.md › Write clear error messages`: "avoid blame, and be clear about what someone can do to fix it."
- Proposal: Map errors to 4 plain messages: offline ("You're offline. Your text is saved — try again when you're connected."), busy/429 ("The AI is busy. Try again in a minute."), unreadable result ("The AI couldn't read that. Try adding the place name."), other ("Something went wrong on our side."). Log raw text to console. Raise body text to 14 px `--v6-text-2` (7.7:1).
- Acceptance: Force each server error; no visible string contains "Gemini", "gemini-1.5", "Raw:", "SyntaxError" or "AI_ASSIST_CONFIG".
- Effort: S

### ☐ UX-E-05 · Spot-adds give no success confirmation and no way to see the new spot
- Severity: Medium
- Lens: Interaction
- Principle: Agency
- Flow: Part E › Add spot manually (4.2) and AI Assist (5.3)   · Register: E-5, E-4 (UX angle: feedback)
- Evidence: Manual add closes the modal with no toast (aap.js:637-643) and the row only appears after `syncData` ~1 s later. AI success shows "Spot added! Saved to Database (Row #812)" but the list is not refreshed (aap.js:981-985) and the user must close manually. "Row #812" and "IDs #813–#817" are sheet internals.
- Why: `feedback.md`: "confirm that a significant action or task has completed."
- Proposal: After either flow: close, call `syncData(true)`, show snackbar "Saved Café Kitsuné · Show" (Show scrolls to and highlights the row). AI success panel: "2 spots added" + primary "View in Saved spots"; drop row/ID text.
- Acceptance: After Save, within 3 s a snackbar names the spot and its row is visible/highlighted without manual refresh.
- Effort: M

### ☐ UX-E-06 · Add-spot form: sub-16 px inputs, unassociated labels, no field hints
- Severity: Medium
- Lens: Accessibility
- Principle: Craft
- Flow: Part E › Add spot manually (4.1, 4.3)   · Register: E-27, E-16
- Evidence: Form wrapper is `text-xs` (index.html:~1321 → 12 px) so every `<input>`/`<textarea>` inherits 12 px (Tailwind preflight sets `font-size:100%`). Labels are `text-xs` uppercase slate-400 and have no `for` (index.html:1322-1344). No `autocapitalize`, `autocomplete`, `enterkeyhint` or `<form>` on any of the 6 fields (grep over 1310-1353: 0 hits). Inputs have `focus:outline-none` with no replacement focus style.
- Why: `entering-data.md`: "label all fields clearly, and use hint or placeholder text so people know how to format" ; `accessibility.md` (skill distillation: visible focus, labelled controls).
- Proposal: Wrap in `<form>`; `<label for>` on each; inputs 16 px (stops iOS focus-zoom, Judgment: WebKit behaviour); `autocapitalize="words"` on name/city, `enterkeyhint="next"`, final `done`; visible 2 px accent focus ring; labels sentence case 13 px `--v6-text-2`.
- Acceptance: Tapping a field on iPhone Safari does not zoom the page; tapping a label focuses its input; Tab shows a visible ring.
- Effort: S

### ☐ UX-E-07 · Validate inline next to the field instead of interrupting with dialogs
- Severity: Medium
- Lens: Interaction
- Principle: Simplicity
- Flow: Part E › Add spot manually (4.2, 4.3)   · Register: E-16 (UX angle)
- Evidence: Missing name → modal dialog "Add a name" (aap.js:616); missing link → modal dialog "Add a link" (aap.js:617). Name is not trimmed so "   " passes. Both are blocking dialogs for a recoverable, in-context error. No URL check.
- Why: `writing.md`: "Show errors right next to the field"; `alerts.md › Avoid using an alert merely to provide information`.
- Proposal: Disable nothing; on Save mark the offending field with a 1 px `--v6-bad` border and a 13 px message under it ("Add a name so you can find this spot"), focus it, trim values, and show "That doesn't look like a link" for unparseable URLs. Drop `v6Alert` for validation.
- Acceptance: Tapping Save with empty name shows an inline message under Spot name, no dialog, focus moves to the field; "   " is rejected.
- Effort: S

### ☐ UX-E-08 · Link intent and "no location" consequence are hidden at entry time
- Severity: Medium
- Lens: Content & writing
- Principle: Purpose
- Flow: Part E › Add spot manually (4.3), Saved spots rows   · Register: E-17, E-1
- Evidence: Two link fields ("Reference Link", "Maps Link") both accept any text (index.html:1323, 1327). Only long Maps links yield coordinates (gs.txt:898-913); `maps.app.goo.gl` gives none, and the spot appears in "No location yet" with amber "No location" (spots_v6.js:139, 266). Nothing at entry says so. The AI path's placeholder example (index.html:1411) itself suggests a short maps.app.goo.gl link.
- Why: `entering-data.md`: "Be clear about the data you need."
- Proposal: Helper text under Maps link: "Paste a full Google Maps link to place it on the map." On blur, if the host is maps.app.goo.gl show "Short links can't be placed on the map. Open it in Maps and copy the full link." in amber.
- Acceptance: Pasting a short link shows the warning before Save; pasting a full link shows none.
- Effort: S

### ☐ UX-E-09 · City and category are free text — offer existing values
- Severity: Medium
- Lens: Interaction
- Principle: Simplicity
- Flow: Part E › Add spot manually (4.1)   · Register: E-11
- Evidence: `#new-city` and `#new-category` are plain `type="text"` (index.html:1332, 1336). Placeholder "e.g., Paris". The list's city filter is exact-match (aap.js:6340), so "paris" splits a city. Typing requires the software keyboard on every add.
- Why: `entering-data.md`: "prefill fields with reasonable default values, which can minimize decision making and speed data entry."
- Proposal: Add `<datalist>` (or suggestion chips) from existing cities/categories, case-insensitive match and trim on save; default city to the currently filtered single city or nearest city to GPS.
- Acceptance: Focusing City shows ≥1 existing city; typing "paris" saves as "Paris" when "Paris" exists.
- Effort: S

### ☐ UX-E-10 · Close buttons are 28 px and red, for a neutral dismiss
- Fix with: UX-0-05 (cross-cutting)
- Severity: Medium
- Lens: Accessibility
- Principle: Craft
- Flow: Part E › Add spot manually / AI Assist (controls)   · Register: E-27 (adds size and colour)
- Evidence: Both modals' × are `w-7 h-7` = 28×28 px (index.html:1317, 1383) with `bg-red-950/40 border-red-500/30 text-red-400`, no `aria-label`. 28 px equals the skill's absolute minimum; the V6 sheets elsewhere use 32×32 (ux_measurements). Red implies a destructive action; closing keeps the draft.
- Why: `accessibility.md` target-size (skill distillation: 44×44 pt default / 28×28 pt minimum); `modality.md`: "Always give people an obvious way to dismiss a modal view."
- Proposal: Use the shared V6 sheet close (neutral `--v6-text-2` icon on `--v6-surface`), 44×44 hit area, `aria-label="Close"`.
- Acceptance: Measured hit area ≥ 44×44; button colour is neutral; VoiceOver reads "Close".
- Effort: S

### ☐ UX-E-11 · Add-spot and AI modals still use legacy styling and are not real dialogs
- Severity: Medium
- Lens: Visual & craft
- Principle: Craft
- Flow: Part E › Add spot manually, AI Assist   · Register: E-27 (adds visual consistency)
- Evidence: Both sheets use Tailwind slate-900 / pink→violet gradients (`from-pink-600 to-purple-600`, index.html:~1350; AI `#7c3aed→#db2777` inline), `rounded-t-3xl`, `text-base font-black`, while V6 sheets use `--v6-sheet #121826`, violet accent and weight 500 (style.css:1633-1648, 2993). Heading text is gradient-clipped transparent text. No `role=dialog`/`aria-modal`, no Escape, no focus trap; backdrop tap does nothing on Add spot (index.html:1310) but closes AI Assist (index.html:1366).
- Why: `modality.md`: "When necessary, help people avoid data loss by getting confirmation before closing"; Judgment: consistency between the two sheets.
- Proposal: Rebuild both on the V6 sheet shell: solid `--v6-accent` primary button, weight-500 sentence-case titles, `role="dialog" aria-modal="true" aria-labelledby`, focus trap, Escape and backdrop close consistent across both (confirm before discarding typed text).
- Acceptance: Both sheets visually match the Weather/Currency sheets; Escape closes; backdrop behaviour identical.
- Effort: M

### ☐ UX-E-12 · Quick filter chips are 30 px tall and sort control hit area is smaller than its pill
- Fix with: UX-0-05 (cross-cutting)
- Severity: Medium
- Lens: Accessibility
- Principle: Craft
- Flow: Part E › Saved Spots › Header, Quick chips   · Register: E-27 (new size evidence)
- Evidence: `.v6-sl-chips .v6-fchip { height:30px; font-size:12.5px }` (style.css:3000) — "Open today 206" measures 124×30. The sort pill is 34 px tall (style.css:3037) but the focusable `<select>` inside measures 73×20 (ux_measurements); the pill padding is on the label, so edge taps focus instead of opening the picker (Judgment: iOS label→select behaviour unverified). Chips are 6 px apart (style.css:2562).
- Why: `accessibility.md` target-size: skill states 44×44 default, 28×28 minimum; 30 px passes only the minimum.
- Proposal: Chip height 36 px with 8 px gap (visual) and a 44 px tall hit slop (pseudo-element/padding); make the `<select>` fill the pill (`position:absolute; inset:0; opacity:0` over a visual label) so the full 34×~110 px pill opens the picker, and raise pill to 40 px.
- Acceptance: Tapping any point of the sort pill opens the picker; chip hit area ≥ 44 px tall.
- Effort: S

### ☐ UX-E-13 · Secondary row text and visited rows fall below 4.5:1
- Fix with: UX-0-01 (cross-cutting)
- Severity: Medium
- Lens: Accessibility
- Principle: Craft
- Flow: Part E › Saved Spots › Rows   · Register: new (area instance of the cross-cutting text-3 issue)
- Evidence: `.v6-sl-sub` 12.5 px `--v6-text-3` (style.css:3016) = 3.85–4.32:1 (ux_measurements). Visited rows add `opacity:.55` to the whole main button (style.css:3023): sub-line blends to ≈ #3e4557 vs list bg #020617 ≈ 2.1:1 (computed here); the "Visited" word and the only "done" cue are in that dimmed text, plus a green check icon on a 14% green tint. Section headers `.v6-sl-sech` and end line `.v6-sl-end` are also text-3 at 12.5/12 px (style.css:2996, 3027). Unstarred star `#5f6a80` ≈ 3.5:1 (passes 3:1 non-text).
- Why: `accessibility.md`: skill distillation 4.5:1 for text; `color.md`: "Avoid relying solely on color to differentiate between objects".
- Proposal: Sub-line `--v6-text-2` (≥7:1) at 13 px; keep the name and sub-line at full opacity for visited rows and signal "done" with the green check + "Visited" in `--v6-ok` instead of 0.55 opacity (or ≥0.8). Section headers 13 px text-2.
- Acceptance: Computed contrast of sub-line ≥ 4.5:1 on normal and visited rows.
- Effort: S

### ☐ UX-E-14 · Row VoiceOver label drops everything but the name
- Severity: Medium
- Lens: Accessibility
- Principle: Purpose
- Flow: Part E › Saved Spots › Rows   · Register: E-27 (detail)
- Evidence: `aria-label="${name}[, saved N times]"` on the main button (spots_v6.js:270) overrides its content, so the visible sub-line (category, distance, "Book ahead", opening status, "Visited", stop number/time in day mode) is never announced. Star button is separate and correctly labelled `aria-pressed` + "Star/Unstar name" (spots_v6.js:274) — keep. Header meta is `aria-live=polite` and re-announces on every render, including each star tap (index.html:817).
- Why: `accessibility.md` (VoiceOver: labels convey the same info as visuals); Judgment: row content should be fully available to VoiceOver.
- Proposal: Remove `aria-label`; set `aria-label` = name plus sub-line text (e.g. "Sainte-Chapelle, Landmark, 450 m, opens 10:00, not visited"), or use `aria-describedby` on `.v6-sl-sub`. Make the meta live region announce only when the count changes.
- Acceptance: VoiceOver on a row reads category, distance and visited state; a star tap does not re-read "140 spots in Paris".
- Effort: S

### ☐ UX-E-15 · Undo is a 5 s toast that is replaced by the next action
- Severity: Medium
- Lens: Interaction
- Principle: Agency
- Flow: Part E › Status changes (star / visited, Undo)   · Register: E-25, E-14
- Evidence: One shared `#v6Snack`; `snack()` clears the previous timer and overwrites text/handler (filter_v6.js:112-128, fixed `ms=5000`). Undo button is `padding:6px 10px` ≈ 32 px tall with 13.5 px text (style.css:2592-2600). Starring 3 spots in 5 s leaves only the last undoable. Undo re-POSTs; no visible highlight of the restored row (list re-renders in place).
- Why: `undo-and-redo.md › Let people undo multiple times`: "Avoid placing unnecessary limits on the number of times people can undo"; "highlight the results".
- Proposal: Extend to 8 s and pause the timer while focused/touched; coalesce rapid actions into "Starred 3 spots · Undo" (undo reverts the batch); enlarge Undo to 44 px tall; briefly highlight (300 ms tint) the row that was restored. Snackbar is `role=status` — keep.
- Acceptance: Star 3 rows quickly; one snackbar says 3 spots and Undo reverts all 3; row flashes on undo.
- Effort: M

### ☐ UX-E-16 · Folded duplicate rows act on a hidden twin; the "· 2 saves" label has no way to see or manage them
- Severity: Medium
- Lens: Interaction
- Principle: Agency
- Flow: Part E › Duplicate folding   · Register: E-8, E-9
- Evidence: Row shows `<em>· N saves</em>` at 12.5 px text-3 (style.css:3018, spots_v6.js:272) with no affordance; the star/visited write goes only to the representative (spots_v6.js:302, map.js:1801), and the representative can then swap, so the row looks unchanged. End line reports "· M duplicate saves folded in" (spots_v6.js:252-253) with no action. Folding is automatic with no user control.
- Why: Judgment (feedback + agency); `feedback.md`: "understand the results of actions."
- Proposal: Make "2 saves" tappable → small sheet listing the saves (with source link/notes) and actions "Keep one / Merge / Unfold". Apply star/visited to all twins so the row's state matches the tap.
- Acceptance: Tapping "· 2 saves" shows both entries; marking the row visited keeps it visited after re-render.
- Effort: M

### ☐ UX-E-17 · Empty-library spinner is a dead end; empty states need first-run guidance
- Severity: Medium
- Lens: Interaction
- Principle: Purpose
- Flow: Part E › Empty states   · Register: E-4
- Evidence: `travelSpots` empty → spinner "Loading your spots…" forever (spots_v6.js:202); the real empty state "No saved spots yet — Use + to save a place from a link" (spots_v6.js:220-221) is unreachable. Sync failure only changes hub text to "Offline Mode" (aap.js:566-567).
- Why: `loading.md › Showing progress`: "Clearly communicate that content is loading and how long it might take"; Judgment for first-run guidance.
- Proposal: Three states: loading (spinner ≤ 10 s, then timeout), empty ("No saved spots yet" + primary "Add a spot" button that opens the add sheet), failed ("Couldn't load your spots" + Retry; show cached list if present with a "Last updated" label).
- Acceptance: With `[]` from the server the empty state with a button appears within 1 s; with network off and no cache, the failed state with Retry appears after the timeout.
- Effort: S

### ☐ UX-E-18 · Pull-to-refresh is touch-only and gives no progress or result
- Severity: Low
- Lens: Interaction
- Principle: Flexibility
- Flow: Part E › Pull-to-refresh   · Register: E-26
- Evidence: Indicator `#pullToRefreshIndicatorHUD` text "Refresh..." 11 px slate-600 `#475569` (index.html:830) = 2.2–2.5:1; grows to ≤ 50 px then collapses at once on release (aap.js:296-303); completion and failure produce no message in the list. No keyboard/mouse alternative.
- Why: `progress-indicators.md`: "let people know that your app isn’t stalled while it loads".
- Proposal: Keep the gesture; hold the indicator open as a spinner until the sync resolves, then show "Updated just now" or "Couldn't refresh" for 2 s; text 13 px text-2; add a header "Refresh" menu/shortcut for non-touch.
- Acceptance: After a pull the spinner stays until the response; failure shows a message in the list area.
- Effort: S

### ☐ UX-E-19 · Day mode silently renumbers and hides stops
- Severity: Low
- Lens: Content & writing
- Principle: Simplicity
- Flow: Part E › Itinerary-day mode   · Register: E-20
- Evidence: Header says "<trip> · K stops in plan order" (spots_v6.js:231) but hide-visited/starred-only still apply, so K counts only visible stops and numbers run 1..K, not the trip's numbering (aap.js:6334-6339). Sort is disabled with `opacity:.45` and no explanation (style.css:3041); chips vanish.
- Why: Judgment (labels must match what is shown); `feedback.md`.
- Proposal: In day mode ignore the two filters or show hidden stops dimmed, keep original stop numbers, and when a filter hides stops show "2 of 5 stops · 3 hidden by filters · Show". Replace the dimmed sort with a one-line "Plan order" label.
- Acceptance: Day 2 with 5 stops shows 5 rows numbered 1–5 matching the trip tab.
- Effort: S

### ☐ UX-E-20 · Sort and group naming: "Smart order" is opaque and group labels are mixed
- Severity: Low
- Lens: Content & writing
- Principle: Familiarity
- Flow: Part E › Sort options, Groups   · Register: new
- Evidence: Sort options "Smart order / By area / Nearest / By category / A–Z" (index.html:819); the rule behind Smart order is only in a desktop `title` tooltip (spots_v6.js:282) invisible on touch. Group labels mix patterns: "Near Eiffel Tower", "Elsewhere in the city", "Spots", "Giverny area · 75 km out", "Further out". Section header count at 12.5 px text-3 (style.css:2996). Sort UI has no current-sort statement besides the select value.
- Why: Judgment: group labels should follow one pattern.
- Proposal: Show the resolved mode under the title ("Smart order · by area") in the meta line; rename "Smart order" → "Automatic". Keep group labels but make the count a quiet numeric badge. Sort control could be a Menu per `menus.md`: "people expect menus to behave in familiar ways".
- Acceptance: With Smart order selected, the header states which mode is in effect without hovering.
- Effort: S

### ☐ UX-E-21 · AI progress step labels contradict the step titles
- Severity: Low
- Lens: Content & writing
- Principle: Craft
- Flow: Part E › AI Assist › Processing steps   · Register: new
- Evidence: Dot labels are "AI Analysis" / "Saving" / "Verified" (index.html:1457, 1471, 1485) but the steps run "Sending to AI…" → "Response received" → "Saving to database…" (aap.js:857-859). Dot 2 "Saving" is active during "Response received"; dot 3 "Verified" is active during "Saving". Labels are 9 px bold (`text-[9px]`) and inactive ones `#475569` ≈ 2.3:1 on slate-900.
- Why: `accessibility.md` (11 pt minimum text, skill);  `feedback.md` (status must match).
- Proposal: Reduce to two honest stages — "Reading your text" and "Saving" — at 12 px text-2, or drop the dots for a single determinate-less spinner with a single status line. Announce changes via `aria-live="polite"`.
- Acceptance: Label under the active dot equals the title text; all text ≥ 11 px and ≥ 4.5:1.
- Effort: S

### ☐ UX-E-22 · AI modal copy is tiny and low-contrast
- Fix with: UX-0-01, UX-0-04 (cross-cutting)
- Severity: Medium
- Lens: Accessibility
- Principle: Craft
- Flow: Part E › AI Assist (panels)   · Register: new (area instance)
- Evidence: Subtitle "Paste links, notes, or text…" `text-[10px] text-slate-500` (index.html:~1385); helper paragraph 10 px slate-500; footer "Data entry powered by…" 10 px slate-600 (≈2.3:1); progress sub 11 px; textarea 12 px (index.html:~1405); step labels 9 px. Slate-500 ≈ 3.7:1 on slate-900 (ux_measurements). Info icon `text-violet-500/50` 10 px.
- Why: `typography.md`: skill distillation "17 pt default / 11 pt minimum"; `accessibility.md` contrast 4.5:1.
- Proposal: Textarea 16 px; helper and subtitle 13 px `--v6-text-2`; delete the "powered by" footer or move to 12 px text-2; remove the info icon.
- Acceptance: No text node in the modal below 12 px; all ≥ 4.5:1.
- Effort: S

### ☐ UX-E-23 · Submit is only visually disabled; the empty-state error is a warning glyph banner
- Severity: Low
- Lens: Accessibility
- Principle: Craft
- Flow: Part E › AI Assist (controls)   · Register: E-27
- Evidence: Submit uses `opacity:.45; pointer-events:none` (index.html:~1416, aap.js:1170-1171), so keyboard users can still activate it and AT announces it as enabled; if empty it shows "⚠ Please paste or type some travel data before submitting" (aap.js:894-899) — emoji glyph, "Please…" tone.
- Why: `accessibility.md`; `writing.md` (avoid "please"/scolding; direct).
- Proposal: Set `disabled` / `aria-disabled="true"` in sync with the textarea; message (if still needed) "Paste a link or describe a place first." with an icon from the icon set.
- Acceptance: Screen reader announces "dimmed/unavailable"; Enter cannot submit while empty.
- Effort: S

### ☐ UX-E-24 · Mixed capitalisation and punctuation in add/AI copy
- Severity: Low
- Lens: Content & writing
- Principle: Craft
- Flow: Part E › Add spot, AI Assist   · Register: new
- Evidence: House style is sentence case, but this area has "Add New Spot" (index.html:~1315), "Reference Link", "Maps Link", "Spot Name", "Prioritize?", "AI Assist Smart Entry", "Saved to Database", and labels forced to ALL CAPS via `uppercase tracking-wider`. Three-dot "..." is used ("Saving to database...", "Sending to AI...", "Refresh...") while other strings use "…" (aap.js:937). "Prioritize?" toggles "Normal"/"★ Starred" (aap.js:1263-1272) — an unlabelled state word on a pill button; "Save" vs "Saving to database...".
- Why: `writing.md`: consistent voice; brief: flag only mixed capitalisation.
- Proposal: "Add a spot", "Link (Instagram or website)", "Google Maps link", "Name", "Starred" as a switch (`role=switch` / `aria-pressed`, see `toggles.md`), "Add with AI", "Saving…", "Saved". Use "…" throughout.
- Acceptance: grep shows 0 Title Case labels and 0 "..." in these modals.
- Effort: S

### ☐ UX-E-25 · "Prioritize?" pill is a toggle with no switch semantics and stale state
- Severity: Low
- Lens: Conventions
- Principle: Familiarity
- Flow: Part E › Add spot manually (4.1)   · Register: E-15, E-27
- Evidence: `button#form-priority-btn` text swaps "Normal" ↔ "★ Starred" (aap.js:1263-1272, index.html:1349); no `aria-pressed`; the value is not reset after save (aap.js:637-643), so the next spot is starred silently. The question mark label asks a question the button doesn't answer.
- Why: `toggles.md`: "choose between a pair of opposing states, like on and off."
- Proposal: Replace with a labelled switch "Star this spot" (default off, reset on save/close).
- Acceptance: Saving a starred spot then reopening shows the switch off; VoiceOver reads "Star this spot, switch, off".
- Effort: S

### ☐ UX-E-26 · AI "Your result is saved" and "Retry" copy contradict behaviour; draft handling is invisible
- Severity: Low
- Lens: Content & writing
- Principle: Responsibility
- Flow: Part E › AI Assist › Errors   · Register: E-24, E-7
- Evidence: Step 3 failures say "Your result is saved" / "Your AI result is preserved" (aap.js:975, 994) but close clears `_aiAssistParsedData` (aap.js:889-890). The draft text is restored silently on next open (aap.js:871) with no indication ("Draft restored") and no clear button. Retry after a lost response can double-write (E-7).
- Why: `generative-ai.md`: be honest about what the system did; `feedback.md`.
- Proposal: Reword to "Your text is saved. Try again to add the spots."; add "Clear" link beside a restored draft with "Draft restored" note; do not claim results are preserved unless persisted.
- Acceptance: After closing an error, copy never claims preserved results; reopening shows a "Draft restored" cue and a Clear action.
- Effort: S

### ☐ UX-E-27 · Row density and star hit area are good; nested "far from these spots" banner and "Group by area" link are weak
- Severity: Low
- Lens: Visual & craft
- Principle: Craft
- Flow: Part E › Info banners   · Register: new
- Evidence: Banner copy "You're far from these spots. Grouping by area is more useful while planning." with inline `.v6-linkbtn` "Group by area" (spots_v6.js:240-241, style.css:3034) — an inline 13 px underlined link inside text; hit area ≈ 20 px tall. "Turn on location…" banner offers no action to turn on location.
- Why: `buttons.md`: Mini 28 pt / Regular 44 pt sizes; skill distillation 28×28 pt minimum.
- Proposal: Make both banners a compact card with a real 44 px button ("Group by area", "Turn on location").
- Acceptance: Action buttons ≥ 44 px tall; the location banner has a working action.
- Effort: S

### What works in Part E (keep)
- Row layout: real `<button>` per row, 60+ px tall (rows 352×63-64 measured), separate 48 px-wide star with `aria-pressed` and per-spot label (spots_v6.js:274, style.css:3022).
- Clear empty-state ladder with a matching recovery button for each cause ("Clear quick filters", "Show all spots", "Clear filters") and "Filters cleared · Undo" (spots_v6.js:215-223, filter_v6.js:254-262).
- Undo exists on star/visited and on clear-filters; snackbar is `role=status`, 13.5 px, dark-on-light for strong contrast (style.css:2592; #534ab7 on #e6e9ef ≈ 5.7:1, computed).
- Chips use `aria-pressed`, counts, and hide zero-count chips; sort choice persists (`v6_spots_sort`) and meta states "N of T spots".
- Scroll position preserved across re-renders (spots_v6.js:198, 256); stable, grouped list with section `aria-label`s.
- Draft autosave for AI notepad, smart retry (Step 3 only reuses AI result), and the "Add a name / Add a link" validation exists (should move inline, UX-E-07).
- `type="url"` on link fields brings up the URL keyboard.

---

## Part F — Itinerary
Flows reference: `USER_FLOWS.md` › Part F. HIG pages used: (read from the local cache; no web fetching), undo-and-redo.md, drag-and-drop.md, sheets.md, modality.md, alerts.md, pickers.md, lists-and-tables.md, collaboration-and-sharing.md, activity-views.md, progress-indicators.md, entering-data.md, feedback.md, motion.md, accessibility.md.

### ☐ UX-F-01 · Make the suggested-days "✕" a labelled "Hide" and put the revert behind its own confirmed action
- Fix with: UX-0-04 (cross-cutting)
- Severity: High
- Lens: Interaction
- Principle: Agency
- Flow: Part F › 7.2 Suggested extra days banner / Move-guidance banner · Register: I-04, I-05, I-27 (UX angle is new)
- Evidence: The dismiss control is an icon-only red-styled circle, `w-7 h-7` = 28×28 px, with no `aria-label` or `title` (itinerary.js:2535-2539). Tapping it calls `_dismissSuggestedBanner`, which restores `_preRecalcSnapshot`, so the whole recalculation is reverted with no confirm (flows 7.2). The move-guidance ✕ (itinerary.js:2672, 2699) can instead make the recalculation permanent (I-05). Banner body copy is an inline 10 px `rgb(100,116,139)` (slate-500) = 3.59:1 on the dark surface (itinerary.js:2542-2544); V6 only overrides `p:first-child` (style.css:2981). The skin depends on `!important` overrides of Tailwind inline styles (style.css:2977-2984).
- Why: `undo-and-redo.md › Best practices`: "Help people predict the results of undo and redo as much as possible."
- Proposal: Replace the ✕ with a text button "Hide", 44×44 minimum, `aria-label="Hide banner"`, which only hides the banner. Offer "Undo recalculation" as a separate labelled button that uses the same confirm as the menu. Rebuild both banners as V6 components (sentence case, 13–14 px text-2) instead of overriding Tailwind inline styles.
- Acceptance: With a suggested-days banner open, the control has an accessible name and a 44×44 target. Hide leaves `days` unchanged; "Add these days" and the menu Undo still work. Body text is at least 12 px and 4.5:1.
- Effort: M

### ☐ UX-F-02 · Show what Recalculate will change before it runs and put Undo where people look
- Severity: Medium
- Lens: Interaction
- Principle: Agency
- Flow: Part F › 7.1 Recalculate, 7.3 Undo recalculate · Register: I-02, I-03, I-16 (UX angle is new)
- Evidence: Recalculate asks one yes/no `openThematicConfirm`, then a loader (planner_v6.js:1014-1016, 745). Afterwards it opens a bottom sheet whose only action is "Done" (itin_tab_v6.js:1282-1289). Undo is hidden in ⋯ → Trip actions → "Undo recalculate" (index.html:2087); there is no snackbar Undo. Re-plan trip, by contrast, shows a diff ("N stops get a new time or day", "N stops dropped") before commit and a 9 s Undo snackbar (trip_form_v6.js:327-340, 378). The two similar features behave inconsistently.
- Why: `undo-and-redo.md › Best practices`: "Show the results of an undo or redo."
- Proposal: Show a short diff in the confirm ("6 stops move to later days · 2 extra days suggested") reusing the Re-plan diff rows. After running, replace the result sheet with the app's Undo snackbar (9 s, see UX-F-03) and keep the menu row as the long-lived path.
- Acceptance: The confirm shows counts before running. After Recalculate completes, "Undo" is on screen without opening a menu, and tapping it restores the plan and shows the restored day.
- Effort: M

### ☐ UX-F-03 · Give Undo more time, a larger target and a history that survives the next action
- Severity: Medium
- Lens: Interaction
- Principle: Agency
- Flow: Part F › 2.4 Reorder, 3 Stop sheet, 4 Add a stop, 5 Day tools · Register: I-12, I-21 (UX angle is new)
- Evidence: `snack()` defaults to 5000 ms (filter_v6.js:112, 127). Only re-plan and plan-day-again pass 9000 (trip_form_v6.js:378, 407); done, move, add stop, swap, add day and remove day use 5 s. There is one global element: a second snackbar replaces the message and rebinds `onclick`, so the earlier Undo is lost (filter_v6.js:114-126). The Undo button is `padding: 6px 10px` at 13.5 px, about 30 px tall (style.css:2600). The timer is not paused on touch or focus. Ticking two stops done within 5 s leaves only the second undoable.
- Why: `undo-and-redo.md › Best practices`: "Let people undo multiple times. Avoid placing unnecessary limits"
- Proposal: Use 8–10 s for all re-timing or destructive actions and pause the timer while the snackbar is touched or focused. Make Undo at least 44 px tall. Keep a per-trip undo stack so consecutive ticks and moves are each reversible.
- Acceptance: Tick two stops 2 s apart: Undo reverts the second, a second Undo reverts the first. Undo target is at least 44×44. The snackbar stays while a finger is held on it.
- Effort: M

### ☐ UX-F-04 · Enlarge and strengthen the primary agenda controls (done check, grip, day actions)
- Fix with: UX-0-05 (cross-cutting)
- Severity: High
- Lens: Accessibility
- Principle: Craft
- Flow: Part F › 2.2 Day view (agenda row, action row) · Register: new
- Evidence: The done check is 28×28 px (style.css:2868), the main daily action (flow 3). Its unchecked ring `#4b5468` on surface `#161c28` = 2.25:1. The grip is 32 px wide and the same `#4b5468` = 2.25:1 (style.css:2885). The row actions Map / Route / Add are 38 px tall (style.css:2850); "⋯" is 44 wide (style.css:3063). Trip-card star is 32×32 and "Plan again" 72×27 (measured). Calendar days are 46×38 (measured).
- Why: `accessibility.md › Vision`: "Convey information with more than color alone." Also the skill's Lens 1 numbers: 44×44 pt default target, 3:1 non-text contrast.
- Proposal: Keep the 28 px visual circle but extend the hit area to 44×44 (padding or pseudo-element). Raise ring and grip colour to about `#7a8397` (about 4:1 on `#161c28`). Raise `.v6-ag-actions .v6-btn` to 44 px tall. Make the grip hit area 44 px wide.
- Acceptance: Check, grip and action buttons each measure at least 44×44 CSS px in the live scan. Ring and grip contrast is at least 3:1.
- Effort: S

### ☐ UX-F-05 · Stop de-emphasising text below readable contrast (done stops, past trips, legs, meta)
- Fix with: UX-0-01 (cross-cutting)
- Severity: Medium
- Lens: Accessibility
- Principle: Craft
- Flow: Part F › 1.3 Trip card, 2.2 Agenda · Register: new (area-specific instance of the app-wide `--v6-text-3` issue)
- Evidence: A done stop is `opacity: 0.6` (style.css:2862) with the name in `--v6-text-3` plus line-through (style.css:2863). Computed over the card = 2.15:1. Past trip cards are `opacity: 0.78` (style.css:2798) on top of text-3 sub lines (3.85:1 before fading). Travel legs are 12 px text-3 (style.css:2855), tags 11 px (style.css:2879), stop-time `small` 11 px text-3 (style.css:2867). Warning text `#fbbf24` is fine at 10.22:1; the weak spot is neutral text.
- Why: Judgment, using the skill's Lens 1 distillation of `accessibility.md`/`typography.md`: 11 pt minimum text, 4.5:1 contrast.
- Proposal: Show "done" with the check, line-through and a calmer background only; keep the name at `--v6-text-2` (7.4:1) without opacity. For past trips apply 0.78 to the border and bar, not to text. Raise leg, sub and tag text to at least 12 px at `--v6-text-2`.
- Acceptance: Done-stop name, past-card sub text, leg and tag text all measure at least 4.5:1 in the live contrast scan.
- Effort: S

### ☐ UX-F-06 · Give reorder a non-drag alternative and fix the drag engine's scroll bug
- Severity: Medium
- Lens: Interaction
- Principle: Flexibility
- Flow: Part F › 2.4 Reorder: drag and keyboard · Register: I-27 (focus loss, live region)
- Evidence: Reorder exists only through the grip (itin_tab_v6.js:710-761). Drag starts immediately on `pointerdown`. Row rectangles are measured once at drag start (`rects`, line 722) but `box.scrollTop` changes near the edges (line 743), so hit-testing uses stale positions after the list scrolls. Edge scroll moves 8 px only on `pointermove`, so holding a finger still at the edge does not scroll. Keyboard Arrow works only with the grip focused, then re-renders and loses focus (I-27). Touch screen-reader and switch users have no "Move up / Move down" action. `.v6-stop` has a 0.18 s transform transition (style.css:2858).
- Why: `drag-and-drop.md › Best practices`: "Offer alternative ways to accomplish drag-and-drop actions." Also `accessibility.md`: "Offer alternatives to gestures."
- Proposal: Add "Move up", "Move down" and "Move to top of day" rows in the stop sheet. Keep the grip. Re-measure rects on scroll or drive edge scrolling from a `requestAnimationFrame` loop. After a keyboard move, restore focus to the same grip and announce "Moved to position 3 of 6" via the snackbar's `aria-live`.
- Acceptance: On a 12-stop day, dragging the first stop to the bottom edge lands it on the last row. VoiceOver can reorder using the stop sheet alone. After a keyboard move, focus stays on the moved grip.
- Effort: M

### ☐ UX-F-07 · Shorten the stop sheet and stop rebuilding it on every time edit
- Severity: Medium
- Lens: Interaction
- Principle: Simplicity
- Flow: Part F › 3 Stop sheet · Register: I-27 (focus), new
- Evidence: The sheet has up to about 18 rows: 4 quick actions, 3 time rows, 6 booking/note/price rows and up to 5 "Change" rows, in `max-height: 88vh` (style.css:2896; itin_tab_v6.js:800-829). Each Start / Time-there / Booked edit runs `setTime` → `refreshSheet` → `openStop`, re-rendering the whole body (itin_tab_v6.js:880, 894), so the field loses focus and scroll position can reset. Changing "Starts" also silently sets `_pinned` and `isAnchored` (itin_tab_v6.js:876).
- Why: `modality.md › Best practices`: "Aim to keep modal tasks simple, short, and streamlined."
- Proposal: Keep Directions, Done, Skip, Details on top. Collapse "Booking and notes" and "Change" into disclosure rows. After a time edit update only the affected rows, or restore focus to the same field. Say "Time is now kept" beside Starts when it pins.
- Acceptance: Changing "Starts" keeps scroll position and focus on the field. The first-open sheet shows no more than about 8 rows.
- Effort: M

### ☐ UX-F-08 · Wire up the sheet grabber, or remove it
- Severity: Medium
- Lens: Conventions
- Principle: Familiarity
- Flow: Part F › 3 Stop sheet, 4 Add a stop, 6 Trip actions, 7.4 Trip form · Register: new (cross-cutting, flagged for the lead)
- Evidence: Each sheet draws a 36×4 px grabber (`.v6-sheet-handle`, style.css:1861; trip_form_v6.js:84; index.html:2075). grep for `touchstart` / `pointermove` in `ui_v6.js`, `itin_tab_v6.js`, `trip_form_v6.js`, `filter_v6.js`, `spots_v6.js` finds no sheet-drag code (the only pointer drag is the agenda reorder). Dismissal is overlay tap, ✕ (32×32, style.css:1864) or Esc. There is no swipe-down and no detents. The Trip actions drawer has no Esc handler and no `aria-modal` (I-27).
- Why: `sheets.md › iOS, iPadOS`: "Support swiping to dismiss a sheet. People expect to swipe vertically to dismiss"
- Proposal: Implement swipe-down dismiss on the grabber and header (keep the unsaved-changes confirm in `tryClose`) or remove the grabber. Make ✕ 44×44. Add `aria-modal` and Esc to the Trip actions drawer.
- Acceptance: Dragging the grabber down 80 px closes the stop sheet. In the trip form with dates entered the same gesture shows "Discard this trip?".
- Effort: M

### ☐ UX-F-09 · Make the range calendar predictable: one tap should not have five outcomes
- Severity: Medium
- Lens: Interaction
- Principle: Simplicity
- Flow: Part F › 7.4 Create a trip, Step 1 · Register: I-29 (related), new
- Evidence: `tapDay` (trip_form_v6.js:159-171) gives different results for the same tap: first tap sets an anchor, a later tap fills the range, a tap on a selected day removes it, a tap beside a range extends it, and a tap anywhere else replaces the whole selection (`st.dates = new Set([ds])`, line 170) with no undo or confirm. The only guide is a 12 px text-3 hint "Tap a selected day to remove it (for trips with a gap)" (style.css:3097). Selected days share one flat accent fill; start and end are not marked, and the anchor is a white inset ring (style.css:3122). Weeks always start on Sunday (`lead = first.getDay()`, line 138). Add-day uses a native `<input type=date>` (flows 5.1), so the app has two date UIs.
- Why: Judgment: a range picker should make the next result predictable. `pickers.md › iOS, iPadOS` treats the calendar-style date editor as the familiar pattern.
- Proposal: Keep the calendar, but (1) when a selection exists, a tap on a non-adjacent day asks "Start a new range?" instead of silently replacing, (2) mark range start and end with distinct rounded ends, (3) show the range summary in 14 px text-2 above the grid, and (4) take the first weekday from the device locale.
- Acceptance: Select 6–8 Dec then tap 20 Dec: the 6–8 selection is not silently lost. Range ends are distinguishable without colour. The grid starts on Monday in a Monday-first locale.
- Effort: M

### ☐ UX-F-10 · Make step progress and errors audible in the trip form
- Severity: Medium
- Lens: Accessibility
- Principle: Responsibility
- Flow: Part F › 7.4 Create a trip (all steps) · Register: I-27 (related), new
- Evidence: `#v6TfSteps` has `aria-hidden="true"` (trip_form_v6.js:85) yet holds the only text "Step N of 3 · Where and when" (line 109), so screen readers never hear the step. The three bars are 22×3 px. Step changes call `paint()` and only reset `scrollTop`; focus is not moved. Inline errors are plain `<em class="v6-tf-err">` with no `role="alert"` or `aria-describedby` (trip_form_v6.js:124, 127, 182). Errors appear only after tapping Next (validate, lines 245-258), since Next is enabled on steps 1-2. The error does scroll into view (line 263), which is good.
- Why: `entering-data.md › Best practices`: "Dynamically validate field values."
- Proposal: Remove `aria-hidden` from the step label, expose "Step 2 of 3, What to include" in the dialog name or a heading, move focus to that heading after Next/Back, and give each error `role="alert"` plus `aria-describedby` on its field. Validate the title on blur.
- Acceptance: VoiceOver announces "Step 2 of 3, What to include" on Next. A blank title shows its error on blur and the field reports it.
- Effort: S

### ☐ UX-F-11 · Protect re-plan edits on steps 1–2 and fix the "Keep the current plan?" prompt
- Severity: Low
- Lens: Interaction
- Principle: Agency
- Flow: Part F › 7.6 Re-plan trip · Register: new
- Evidence: `tryClose` treats re-plan as dirty only on step 3 (`st.mode === 'replan' && st.step === 3`, trip_form_v6.js:102). An overlay tap at step 1 or 2 after changing dates, pace or meals discards the edits silently. At step 3 the confirm is titled "Keep the current plan?" with action "Keep current plan" (line 103), which reads as the opposite of the ✕ just tapped. The left button correctly reads "Cancel" on step 1 and "Back" afterwards (line 110).
- Why: `modality.md › Best practices`: "help people avoid data loss by getting confirmation before closing a modal view."
- Proposal: Track an edited flag in re-plan mode and confirm "Discard changes?" with "Discard" / "Keep editing" on all steps. At step 3 use "Leave without re-planning?" with "Leave" / "Stay".
- Acceptance: In re-plan, change the pace and tap the overlay: a confirm appears. Step 3 confirm buttons name their outcome.
- Effort: S

### ☐ UX-F-12 · Open the system share sheet directly and drop the duplicate Print row
- Severity: Medium
- Lens: Conventions
- Principle: Familiarity
- Flow: Part F › 8.3 Share sheet · Register: new
- Evidence: Sharing is ⋯ → "Share trip" → custom sheet "Share trip" → pick a row → system share sheet (`navigator.share`) or clipboard (itin_tab_v6.js:1158-1183): three taps before the native sheet. The custom sheet contains "Print or save as PDF", which system share sheets already provide. "Add trip to calendar" appears in both the Trip actions menu (index.html:2083) and the share sheet. The trip header has no Share icon, only Star and ⋯ (index.html:906-907).
- Why: `activity-views.md › Best practices`: "Avoid creating duplicate versions of common actions that are already available"
- Proposal: Add a Share button (arrow-up-from-square) to the trip header that calls `navigator.share({title, text, url})` with the read-only link. Keep the custom sheet as a fallback for browsers without Web Share and as an "Export" sheet holding the `.ics` and print/PDF. Show the "notes are not included" note once, as an inline caption.
- Acceptance: From the trip header, one tap opens the system share sheet with the trip link. "Add trip to calendar" appears once in the trip's menus.
- Effort: M

### ☐ UX-F-13 · Fix the shared-link dead end for people who are not signed in
- Severity: Medium
- Lens: Interaction
- Principle: Purpose
- Flow: Part F › 8.4 Shared-trip viewer · Register: I-34 (related), new
- Evidence: Without a current user, "Save a copy to my trips" shows the toast "Pick your profile first, then open the link again" and the viewer stays open (itin_tab_v6.js:1218). The person has to leave, pick a profile and re-open the link. The viewer lists time, name, category and a 📍 link, with no day grouping control, no map and no explicit "Read-only" label (flows 8.4). The "This link looks incomplete" message also shows when the browser lacks `DecompressionStream` (I-34).
- Why: `collaboration-and-sharing.md › Best practices`: "Provide a set of simple sharing options that streamline collaboration setup."
- Proposal: Keep the decoded trip in memory, show the profile picker from the button, then finish the save automatically. Add a "Read-only" label beside the title. Split "link incomplete" from "your browser can't open this link".
- Acceptance: Open a shared link with no profile, tap Save a copy, pick a profile: the trip is saved and opened without re-opening the link.
- Effort: M

### ☐ UX-F-14 · Let people start a trip when the load failed or the device is offline
- Severity: Medium
- Lens: Interaction
- Principle: Agency
- Flow: Part F › 1.1 Trips list states, 9 Sync/offline · Register: I-07 (UX angle)
- Evidence: In the `error` state the create button is disabled (itinerary.js:1825-1827) while the same card advertises a "Works offline" pill (index.html:883 area). While loading it is also disabled with only "Fetching saved data…". Planning runs from local spots, and local saves already queue (`v6_itin_pending_<user>`, flows §0).
- Why: `alerts.md › Best practices`: "show cached or placeholder data and a nonintrusive label"
- Proposal: Keep "New trip" enabled in every state. In the error state show an inline "Couldn't load your saved trips · Try again" row above it and mark new trips "Not synced yet" until the queue flushes. Remove the "Works offline" pill or make it true.
- Acceptance: With the network blocked on a fresh load, New trip opens the form, a trip can be built, and the list shows "1 change waiting to sync".
- Effort: M

### ☐ UX-F-15 · Stop labelling an unconfirmed save as "Saved"
- Severity: Medium
- Lens: Content & writing
- Principle: Responsibility
- Flow: Part F › 9 Sync, offline, multi-device · Register: I-13 (UX angle)
- Evidence: The trip subline turns green "Saved" as soon as the `no-cors` fetch resolves (itin_tab_v6.js:147-149); an opaque response cannot confirm the server stored anything (flows §9). The status sits in the 12 px text-3 subline (style.css:2821-2827). Offline appears only in that subline and in the list header "N changes waiting to sync".
- Why: `feedback.md › Best practices`: "confirm that a significant action or task has completed."
- Proposal: Until the backend returns readable JSON, say "Saved on this device" for the local write and "Sent" (no green check) after the request, not "Saved". When the backend change lands, show the server time.
- Acceptance: With the backend returning an error, the subline never shows a green "Saved". Offline edits show "Saved on this device · will sync".
- Effort: S

### ☐ UX-F-16 · Rename the overlapping "re-do" actions so each name says what it changes
- Severity: Medium
- Lens: Content & writing
- Principle: Simplicity
- Flow: Part F › 6 Trip actions, 7.1, 7.6 · Register: new
- Evidence: Trip actions lists "Recalculate" (sub: "Re-plan the rest of today and move unfinished stops"), "Re-plan trip" (sub: "Dates, places, meals or pace — keeps done, booked and noted stops"), "Edit trip details", and Day options adds "Plan this day again" (index.html:2086-2089; itin_tab_v6.js:636-661). The Recalculate subtitle uses the verb that names the other action. The confirm is "Recalculate plan…", the result sheet "Plan updated", the undo row "Undo recalculate". Creation is "New Itinerary" on the first-run button (index.html:888), "New trip" in the header (index.html:846) and "Plan a trip" as the form title (trip_form_v6.js:106).
- Why: Judgment: one consistent, specific label per action (no HIG page quote taken).
- Proposal: "Recalculate" → "Move unfinished stops" (sub: "Fits what's left into today and later days"). "Re-plan trip" → "Change dates and places" (sub: "Rebuilds the plan, keeps done and booked stops"). Use "New trip" on the first-run button and "New trip" as the form title.
- Acceptance: No two menu rows share a verb; every control that starts the form reads "New trip".
- Effort: S

### ☐ UX-F-17 · Use one undo model: pin, booking clear, day name/note and "Add as day" have no Undo
- Severity: Low
- Lens: Interaction
- Principle: Agency
- Flow: Part F › 3 Stop sheet, 5.2 Day options, 7.8 Day trips · Register: I-21
- Evidence: Done, move, swap, add, remove and reorder show an Undo snackbar. Pin ("Time kept at 10:30"), clearing a booked time ("Booking time cleared"), day name and note ("Saved") and "Add as day" ("Day trip added") show a plain toast (itin_tab_v6.js:649-651, 882-893; planner_v6.js:919-928). "Add as day" is the largest: it adds a day, stops and a note.
- Why: `undo-and-redo.md › Best practices`: "Let people undo multiple times."
- Proposal: Route all of them through `mutate()` for the same snackbar and 9 s window. At minimum add Undo to "Add as day" and "Booking time cleared".
- Acceptance: Each listed action produces a snackbar with Undo that restores the previous state.
- Effort: M

### ☐ UX-F-18 · Add a reduced-motion path to the star burst and list FLIP
- Severity: Low
- Lens: Accessibility
- Principle: Responsibility
- Flow: Part F › 1.3 Trip card (Star) · Register: new
- Evidence: Starring a trip plays an amber burst then a FLIP slide-to-top (itinerary.js:1683-1761). grep in `itinerary.js` finds no `matchMedia` or `prefers-reduced-motion`. The CSS reduced-motion blocks cover other features (style.css:1387, 1483, 2321, 2741, 3140, 3158). Card `:active` scale (style.css:2795) and `.v6-spin` (style.css:1845) are unguarded.
- Why: `motion.md › Best practices`: "Make motion optional."
- Proposal: Under `prefers-reduced-motion: reduce`, skip the burst and FLIP and re-render in place; replace the rotating spinner with a static icon plus the existing text.
- Acceptance: With reduced motion on, starring a trip re-sorts the list with no transform animation.
- Effort: S

### ☐ UX-F-19 · Fix the trip card's nested interactive controls and its overriding label
- Severity: Low
- Lens: Accessibility
- Principle: Craft
- Flow: Part F › 1.3 Trip card · Register: new
- Evidence: The card is `role="button" tabindex="0"` with `aria-label="Title, Day 2 of 5"` and contains two real `<button>`s, Star and "Plan again" (itin_tab_v6.js:324-345). Interactive controls nested in a button role are not reliably exposed, and the `aria-label` replaces the card text so city, dates, "Up next" and progress are not announced. "Plan again" is 72×27 and Star 32×32 (measured).
- Why: Judgment (ARIA nesting rule): a row that opens a detail view should not contain separate controls inside a button role. `lists-and-tables.md` covers list rows generally.
- Proposal: Make the card a `div role="group"` with the title as the primary `<button>` (stretched over the card via pseudo-element). Keep Star and Plan again as siblings with 44 px targets. Build the label from the visible text ("Paris in December, Day 2 of 5, up next Louvre 14:30, 3 of 12 done").
- Acceptance: The accessibility tree shows no button inside a button role, and the card announces up-next and progress.
- Effort: S

### ☐ UX-F-20 · Label "Show all" honestly and do not change global filters from the trips list
- Severity: Low
- Lens: Interaction
- Principle: Responsibility
- Flow: Part F › 1.1 States, 1.3 · Register: I-37
- Evidence: "N trips hidden by the city filter · Show all" calls the global clear (itin_tab_v6.js:315), which also changes the Map and Spots tabs. The link is 51×20 px (measured) at 12.5 px.
- Why: `feedback.md › Best practices`: "Show people when a command can't be carried out and help them understand why."
- Proposal: Label it "Show trips in all cities" and clear a local list override, or add "(also clears the map's city filter)". Make the target 44 px tall.
- Acceptance: Tapping it does not change the Map tab's chips, and the target is at least 44×44.
- Effort: S

### ☐ UX-F-21 · Make interactive summary chips look different from static ones
- Severity: Low
- Lens: Visual & craft
- Principle: Craft
- Flow: Part F › 2.2 Summary chips · Register: new
- Evidence: Stops, time span, walking, cost and weather chips share one `.v6-chip` look (28 px tall, 12 px, no shadow, style.css:2843-2844). Only the cost chip (toast explaining the estimate) and the day-note chip (opens Day options) act (itin_tab_v6.js:423, 426, 684). Nothing distinguishes them.
- Why: Judgment: controls and static labels should look different (no HIG page quote taken).
- Proposal: Render static facts as plain text separated by dots. Give actionable chips a chevron or info icon and a 44 px hit area.
- Acceptance: In the day header only chips that act carry an icon and pointer affordance.
- Effort: S

### ☐ UX-F-22 · Make the preview show which stops change, and let people cancel planning
- Severity: Low
- Lens: Content & writing
- Principle: Purpose
- Flow: Part F › 7.4 Step 3, 7.6 Diff · Register: new
- Evidence: Step 3 shows counts ("N stops get a new time or day", "N new stops") and only up to 4 dropped names (trip_form_v6.js:327-340). "Good to know" is silently cut at 8 notes (`warn.slice(0, 8)`, line 218). The wait is an indeterminate spinner "Planning N days…" with no Cancel (line 199), although planning can include network calls (Open-Meteo, geocoding).
- Why: `progress-indicators.md › Best practices`: "When it's feasible, let people halt processing."
- Proposal: Make each count row expandable to stop names with old and new times. Show "+3 more" when notes are capped. Add a "Cancel" text button under the spinner that returns to step 2.
- Acceptance: Tapping "5 stops get a new time or day" lists those 5 stops. The spinner state has a Cancel.
- Effort: M

### ☐ UX-F-23 · Keep focus and give the day tabs and sheets proper keyboard behaviour
- Severity: Low
- Lens: Accessibility
- Principle: Flexibility
- Flow: Part F › 2.1 Day strip, 3, 6 · Register: I-27
- Evidence: `renderStrip` rebuilds the whole strip on each tap (itin_tab_v6.js:530-548), replacing the focused tab. Tabs have `role="tab"` but no arrow-key handling and no `tabpanel` (flows 2.1). Sheets have no focus trap and no return of focus (`closeSheet`, itin_tab_v6.js:777-783).
- Why: `accessibility.md`: "Support mobility-related assistive technologies."
- Proposal: Roving tabindex with Left/Right on the strip, `role="tabpanel"` with `aria-labelledby` on the agenda, a focus trap in sheets, and return of focus to the opener on close.
- Acceptance: Tab reaches the strip once; arrows move between days; closing a sheet returns focus to the element that opened it.
- Effort: M

### ☐ UX-F-24 · Say what is uncertain: unknown travel legs and very long share links
- Severity: Low
- Lens: Content & writing
- Principle: Responsibility
- Flow: Part F › 2.2 Agenda legs, 8.3 · Register: I-22, I-34
- Evidence: A leg with missing coordinates renders "15 min by train or car" (planner_v6.js:58; itin_tab_v6.js:453-454), which reads as a real estimate. A link over 6000 characters toasts "Link copied — it's long, so some apps may shorten it" (itin_tab_v6.js:1177), a warning with no alternative.
- Why: Judgment: do not present a guess as a fact; name the problem and offer the next step.
- Proposal: Show "~15 min · no location" in the warning colour for unknown legs. For long links add an action "Send as text" to the toast.
- Acceptance: A stop without coordinates shows the "no location" wording; the long-link toast has an action.
- Effort: S

### What works in Part F (keep)
- Trip status in the list (Happening now / Upcoming / Past, badge "Day 2 of 5", "Up next" line, progress bar plus "x of y done") puts the next action on the card without opening the trip (itin_tab_v6.js:324-345).
- State is conveyed with text as well as colour: tags Now / Up next / Overdue / Skipped plus border colour (style.css:2859-2862, 2879-2884).
- Travel legs and warnings ("tight", "Closed on Mondays", "Not enough time to get here") are computed and shown but never silently move stops (itin_tab_v6.js:503-522).
- Re-plan: prefilled form, "What changes" diff with kept / carried over / dropped counts, a warning when removed days had progress, and a 9 s Undo snackbar (trip_form_v6.js:282-340, 378).
- Disabled Recalculate states explain themselves ("Works once your trip has started", "Nothing to move right now") (trip_form_v6.js:474-484).
- Trip actions menu is grouped (everyday / planning / destructive) with Delete isolated; the delete confirm states what is lost (index.html:2078-2094; itin_tab_v6.js:1291-1302).
- Add-stop sheet: sorted by distance, autofocused search, per-weekday opening hours, spots already in the trip disabled with the reason "already on Day N".
- Trip form uses "Cancel" on step 1 and "Back" afterwards, never all three buttons (trip_form_v6.js:110). Inline errors are plain sentences, `#f09595` at about 7.97:1.
- Times use `toLocaleTimeString` (itin_tab_v6.js:39-42), so 12/24 h follows the device.
- `.ics` export with GEO, notes and 30-min alarms; print layout via the system print dialog.
- Auto refresh is skipped while a sheet is open or a drag is active, so the screen does not change under a finger.

---

## Cross-reference: USER_FLOWS register → backlog items

For each register ID that a UX item builds on. Fix them together. Register IDs not listed here are purely functional bugs, with no separate UI/UX item.

| Register ID | Backlog items |
|---|---|
| A-01 | UX-A-22 |
| A-02 | UX-A-03, UX-A-12 |
| A-03 | UX-A-03 |
| A-04 | UX-A-01, UX-A-02 |
| A-05 | UX-A-04, UX-A-05, UX-A-15 |
| A-06 | UX-A-04 |
| A-07 | UX-A-04 |
| A-08 | UX-A-05 |
| A-09 | UX-A-21 |
| A-10 | UX-A-07, UX-A-21 |
| A-11 | UX-A-07, UX-A-21 |
| A-15 | UX-A-23 |
| A-18 | UX-A-06 |
| A-19 | UX-A-13 |
| A-20 | UX-A-13 |
| A-21 | UX-A-13 |
| A-22 | UX-A-24 |
| A-25 | UX-A-01, UX-A-02 |
| A-26 | UX-A-11, UX-A-18 |
| A-27 | UX-A-08 |
| A-29 | UX-A-15 |
| A-30 | UX-A-19 |
| A-31 | UX-A-10, UX-A-11, UX-A-17, UX-A-18 |
| A-32 | UX-A-20 |
| A-33 | UX-A-12 |
| A-34 | UX-A-25 |
| A-36 | UX-A-20 |
| A-38 | UX-A-16 |
| A-40 | UX-A-03 |
| A-41 | UX-A-17 |
| B-2 | UX-B-17, UX-D-10 |
| B-3 | UX-B-09 |
| B-6 | UX-B-01, UX-B-25 |
| B-8 | UX-B-10 |
| B-9 | UX-B-11 |
| B-10 | UX-B-17 |
| B-11 | UX-B-06, UX-B-07 |
| B-12 | UX-B-06 |
| B-13 | UX-B-10 |
| B-15 | UX-B-12 |
| B-16 | UX-B-13 |
| B-17 | UX-B-14 |
| B-20 | UX-B-21 |
| B-24 | UX-B-09 |
| B-26 | UX-B-02 |
| B-27 | UX-B-03 |
| B-31 | UX-B-06 |
| C-01 | UX-C-15 |
| C-02 | UX-C-01 |
| C-05 | UX-C-01 |
| C-07 | UX-C-26 |
| C-09 | UX-C-17 |
| C-10 | UX-C-06 |
| C-11 | UX-C-23 |
| C-12 | UX-C-03, UX-C-04, UX-C-05, UX-C-10, UX-C-12 |
| C-13 | UX-C-16 |
| C-14 | UX-C-19 |
| C-17 | UX-C-20 |
| C-18 | UX-C-26 |
| C-19 | UX-C-21 |
| C-20 | UX-C-09, UX-C-20 |
| C-21 | UX-C-13 |
| C-23 | UX-C-18 |
| D-C1 | UX-D-15 |
| D-C2 | UX-D-16 |
| D-C3 | UX-D-16 |
| D-C7 | UX-D-16 |
| D-C8 | UX-D-15 |
| D-C9 | UX-D-13, UX-D-17 |
| D-H1 | UX-D-22 |
| D-I1 | UX-D-23 |
| D-O1 | UX-D-10 |
| D-O2 | UX-D-08 |
| D-O3 | UX-D-12 |
| D-O4 | UX-D-11 |
| D-O5 | UX-D-09 |
| D-O6 | UX-D-07, UX-D-08 |
| D-P1 | UX-D-20 |
| D-P6 | UX-D-23 |
| D-P7 | UX-D-18 |
| D-P8 | UX-D-21 |
| D-P9 | UX-D-01, UX-D-20 |
| D-P10 | UX-D-20 |
| D-S1 | UX-D-02 |
| D-S2 | UX-D-23 |
| D-S3 | UX-D-23 |
| D-S4 | UX-D-05 |
| D-S5 | UX-D-23 |
| D-S7 | UX-D-23 |
| D-S9 | UX-D-05 |
| D-W1 | UX-D-03 |
| D-W2 | UX-D-05 |
| D-W3 | UX-D-12 |
| D-W4 | UX-D-04 |
| D-W8 | UX-D-24 |
| D-W9 | UX-D-13 |
| E-1 | UX-E-08 |
| E-2 | UX-E-01 |
| E-3 | UX-E-02 |
| E-4 | UX-E-05, UX-E-17 |
| E-5 | UX-E-05 |
| E-6 | UX-E-03 |
| E-7 | UX-E-26 |
| E-8 | UX-E-16 |
| E-9 | UX-E-16 |
| E-10 | UX-E-01 |
| E-11 | UX-E-09 |
| E-12 | UX-E-01 |
| E-14 | UX-E-15 |
| E-15 | UX-E-25 |
| E-16 | UX-E-04, UX-E-06, UX-E-07 |
| E-17 | UX-E-08 |
| E-20 | UX-E-19 |
| E-23 | UX-E-04 |
| E-24 | UX-E-26 |
| E-25 | UX-E-15 |
| E-26 | UX-E-18 |
| E-27 | UX-E-06, UX-E-10, UX-E-11, UX-E-12, UX-E-14, UX-E-23, UX-E-25 |
| I-02 | UX-F-02 |
| I-03 | UX-F-02 |
| I-04 | UX-F-01 |
| I-05 | UX-F-01 |
| I-07 | UX-F-14 |
| I-12 | UX-F-03 |
| I-13 | UX-F-15 |
| I-16 | UX-F-02 |
| I-21 | UX-F-03, UX-F-17 |
| I-22 | UX-F-24 |
| I-27 | UX-F-01, UX-F-06, UX-F-07, UX-F-10, UX-F-23 |
| I-29 | UX-F-09 |
| I-34 | UX-F-13, UX-F-24 |
| I-37 | UX-F-20 |

---

## Flows-doc discrepancies found during this review

These are places where `USER_FLOWS.md` and the current code disagree. Correct the flows doc, and fix the code too where the doc describes the intended behaviour.

### Part A
- Flows doc 4 says the active tab is "pink, scale 110 %" (aap.js:656-662). In V6 the CSS forces transform none and the accent colour (style.css:1902-1903), so the active tab is violet, not pink.
- Flows doc 4 / index.html:1111-1119: the tab label spans are `text-[10px]` in markup, but the runtime size is 11 px through `style.css:1904` (`!important`). The doc does not mention the override.
- Flows doc 11 lists snackbar "bottom 96 px" correctly, but does not note that the bottom nav has no safe-area inset (style.css:1901-1904), so 96 px is measured from the physical bottom edge.
- Flows doc 9.2 lists the GPS blocked dialog primary button as "OK", and the markup default is "Got It" (index.html:103) until `_showGpsErrorModal` overwrites it (map.js:667). Not a functional bug, only a stale default.
- Everything else sampled (hub rows, toast position/duration, landing validation strings, settings rows, snack timings) matched the code.

### Part B
- Part B §2 says the rail is "bottom-right, three 48 px round buttons" (`USER_FLOWS.md`, §2). Code: `#mapNavigationShortcutsStack` is forced to `top:124px; right:12px` and each button to 44×44 with 14 px radius (`style.css:1760-1770`); the markup classes (`bottom-24 right-4`, `w-12 h-12 rounded-full`, `index.html:619-628`) are overridden. The FAB is 48×48 rounded square (16 px).
- §5.1 says the tray backdrop sits below the nav "so tabs stay tappable". The V6 card is `position:fixed; bottom:0; z-index:999` (`style.css:2427-2430`) over the 76 px nav (z 490), so the card physically covers the tab bar; only tab taps outside the card width (max 28rem) would reach it on wider screens. On 390 px the tabs are covered.
- §6.1 describes satellites as "3 satellites"; the HTML comments still say Camera/Pencil/Notepad (`index.html:1282-1301`, `style.css:880-884`): stale comments only.
- §6.2 / register B-32: stale comments confirmed (`style.css:296`).

### Part C
- None found. Spot-checked against code: header mode rule, chip badge count, footer labels, paused dimming (style.css:2563), keyword label capitalisation (filter_v6.js:273). C-15 (`commitFilterChanges`) not re-verified (outside UX scope).

### Part D
- None found in the Part D behaviour claims I checked (Lisbon fallback, labels forced on, status hidden after 4 s at aap.js:9049-9050, V6 calendar, aria-pressed absent on overlay drawer toggles).
- Minor: the flows doc/registry treat the map weather/currency pills as live controls; `#mapWeatherWidget` and `#mapCurrencyWidget` are `display:none !important` in V6 (style.css:1750-1751), so the pills the measurement scan found must be separate V6 elements; the legacy IDs and the code that styles them (map.js:2189-2289 comments in D-W10) are dead UI.
- The index.html comment for the planner says "Plan a Stargazing Trip" and "z-index 65", but V6 CSS overrides to z-index 995 (style.css:2309); the planner sheet row also says "7-day forecast" while the planner/calendar use 16 days (see D-P6).

### Part E
- Flows doc 1.4 says the star hit area is "48 px wide" — confirmed (style.css:3022), but the doc's accessibility section implies focus ring exists on the star: `:focus-visible` is defined only for `.v6-sl-main` (style.css:3012); I found no `.v6-sl-star:focus-visible` rule in the V6 list block, so the star has no tailored focus style (not an error in the doc's claim for rows; star not covered).
- Flows doc 5.3 labels the progress dots only in terms of steps 1–3; the dot labels in index.html ("AI Analysis / Saving / Verified") do not match the step titles — not documented (see UX-E-21).
- Doc 4.2 "× … Backdrop Tap: Nothing" is correct; the AI modal backdrop closes (index.html:1366) — inconsistency between the two sheets not called out as an issue.

### Part F
- Part F §10 and issue I-08 (and the reminder part of I-09) describe `notification.js` reminders (5 h / 3 h / 1 h / 30 min) as live behaviour. `index.html` does not load `notification.js` (script tags at index.html:2197, 2830-2839); it appears only in the service-worker cache list (`sw.js:29`). The `.ics` VALARM is the only reminder path that runs, so I-08 is not reachable today.
- Part F §7.2 / I-27 do not record that the suggested-days dismiss button has no accessible name (itinerary.js:2535-2539, no `aria-label` or `title`).
- Part F §13 does not record that the agenda's primary controls are below 44 px (done check 28×28, style.css:2868; action row 38 px tall, style.css:2850). `ux_measurements.md` has no scan of the trip detail view.

---

## Review and verification log

| Check | Result |
|---|---|
| Guideline quotes checked word for word against the cached HIG text | 89 checked. 3 mismatches corrected: one fabricated `alerts.md` quote was replaced with real ones, and one `writing.md` paraphrase was fixed. Five quotes in the cross-cutting section were added and checked against the same text. |
| `file:line` references checked for existence and range | All references point to real files within their line count. 8 were off and were corrected: `#rteStatus` → index.html:1220, the planner legend → aap.js:4502-4503, and 6 currency-sheet references in Part D (about 24 lines out). An anchor check then compared 157 references with the identifier named next to them: 79 matched within ±8 lines, and every one of the other 78 was checked by hand and is correct. Those references cite an attribute that is missing or point to the line where something happens. Other line numbers can drift by a few lines as the code changes, so search by the quoted code. |
| High items re-checked in the code by the lead reviewer | All 20 confirmed, among them: query cleared after search (ui_v6.js:81-83), filter sheet re-rendered on every tap (filter_v6.js:602-611), unnamed FAB (index.html:1304-1308), fire-and-forget `no-cors` write with an empty catch (aap.js:599-604), unlabelled 28 px ✕ that reverts a recalculation (itinerary.js:2535-2539, 2567-2575), log-out copy vs `localStorage.clear()` (aap.js:7680-7693), 9 px route status (aap.js:6873-6876), AI progress lock (aap.js:885, 1027-1028), cosmetic "verifying" step (aap.js:932-938), AQI 0 → "Good" (aap.js:2906, 6036-6037), 6.5–7.5 px planner text (aap.js:4386-4402, 4502). |
| Measurements | Contrast and target sizes come from a live scan at 390 px. Proposed token colours were computed, not estimated: `#8c95a8` gives 5.67:1 on the surface and 5.89:1 on the sheet, and white on `#6d5ae6` gives 4.93:1. |
| Known gaps | Not tested on a physical iPhone or Android phone: safe areas, keyboard and focus-zoom, VoiceOver order, haptics. The trip detail view, spot card and stargazing planner were reviewed from code, not scanned. Some findings in Part B cite `typography.md` / `accessibility.md` numbers through the skill's distillation (Lens 1). |

## Keeping this file current

- Work an item: change ☐ to ◐, and to ☑ when its **Acceptance** check passes. Add the commit hash after the title.
- When an item changes behaviour, update the matching section of `USER_FLOWS.md` and close the linked register ID in the same commit.
- Re-run the contrast and target scan after UX-0-01, UX-0-02 and UX-0-05. The method is described in "Method, sources and limits".
