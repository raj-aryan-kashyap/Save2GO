# Save2Go — UX changelog (before → after)

Each entry records one shipped UX change: why it was picked, how it was before (with measurements and screenshots), what changed in the code, how it is now, and how it was tested. Backlog items keep their IDs from `UX_BACKLOG.md`, where they are marked ☑ (done) or ◐ (part done) with a **Status** line. Screenshots are in `ux-changes/<date>/`.

How to add an entry: copy the structure below. Capture the "before" evidence **before** touching code. Use the same scan for before and after (method at the end of this file), and bump the service worker version.

---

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
