# Save2Go — device, deploy and research QA checklist

Made 24 Dec 2026 (batch 61) when the parked list in `UX_BACKLOG.md` was closed. Every check that can't be done in the desktop test harness is here: it needs a real phone, the live (redeployed) Apps Script, or real people. Each case says which backlog item and parked note it closes. Mark **Pass / Fail** and add notes; a Fail goes back into `UX_BACKLOG.md` as a new note under that item (and the item goes back to ◐).

**Build under test:** service worker `save2go-v5-r100` or later (Settings › About shows the build). Write the build in each section's header row when you run it.

**Test data rules (must follow)**
- Use a test profile (e.g. `QA Test`) and a test spot named `QA test spot · delete me`. Never edit, remove or rename real profiles or real spots.
- **Never run the admin purge on the real Sheet** (case 1.17 runs only on a copy).
- "Delete my profile" (case 1.16) only on the test profile, after exporting it.
- Before §1, make a copy of the Google Sheet (File › Make a copy) as a backup.

**How to record:** for screen checks take a screenshot; for launch and drag checks take a screen recording. Save them with the case ID in the name (e.g. `2.6_cold_launch_iphone15.mov`) in `ux-changes/qa-device/`.

## Index: parked note → case

| Backlog item | Parked note | Case(s) |
|---|---|---|
| UX-E-28 | Deploy check (batch 57): redeploy + post-deploy list + console self-check | 1.1–1.17 |
| UX-E-28 | Deploy check (batch 56): edit, remove, restore a test spot | 1.8, 1.9, 1.10 |
| UX-E-01 | Deploy check (batch 33): star / visited reach the Sheet | 1.4, 1.5 |
| UX-E-29 | Deploy check (batch 42): an added spot reaches the Sheet | 1.6, 1.7 |
| UX-A-09, UX-B-35 | Real iPhone notch / Dynamic Island / home indicator | 2.1, 2.2, 3.10 |
| UX-A-12 | Install tip (Safari, Instagram/WhatsApp) + "Update ready · Reload" | 2.3, 2.4, 2.5 |
| UX-A-31 | Cold launch recording; launch frame and icons | 2.6, 2.7, 3.8 |
| UX-0-04 | Text Size / Dynamic Type (iPhone) and Font size (Android) | 2.8, 2.9, 3.2 |
| UX-C-33 | Keyboard closes after a sheet search | 2.10 |
| UX-F-12 | System share sheet (iPhone, Android) + VoiceOver on Trips | 2.11, 3.3, 2.18 |
| UX-0-22 | "Export my data" on a real iPhone | 2.12 |
| UX-F-38 | .ics import into iOS Calendar and Google Calendar | 2.13, 3.9 |
| UX-F-13 | Shared link from Messages opens Safari; the note shows there only | 2.14 |
| UX-F-06 | Long-press (450 ms) drag on a touch phone | 2.15, 3.6 |
| UX-A-27 | "Turn on location" steps; location request in the installed app | 2.16, 2.17, 3.4, 3.5 |
| UX-F-23 | VoiceOver on day tabs and sheets | 2.19, 2.20 |
| UX-B-39 | VoiceOver order of map overlays | 2.21 |
| UX-0-23 | Rotate a real phone: Saved spots and Trips in landscape | 2.22, 3.7 |
| UX-E-33 | Android share target | 3.1 |
| UX-0-11 | Forced colours (Windows high contrast) | 4.1–4.4 |
| UX-0-21 | Lighthouse and real-phone timing | 5.1, 5.2, 5.4 |
| UX-B-34 | Panning stays smooth with pin labels | 5.3 |
| UX-C-17 | 5-user test: replace-by-default search | 6.1 |
| UX-0-17 | 5-user cold journey walk | 6.2 |
| UX-0-26 | 90-day usage review | §7 |

---

## 1 · After redeploying the Apps Script

Do the redeploy first: `APPS_SCRIPT_CHANGES.md` › "How to redeploy" (same deployment, **New version**, so the URL in `aap.js` doesn't change). Use one phone (or desktop Chrome) with the test profile, plus the Google Sheet open in another window. Cases 1.12–1.16 change profile data: test profile only.

Build: ______ · Script version: v3.6.0 · Date: ______ · Tester: ______

| ID | Steps | Expected result | Closes | Pass/Fail | Notes |
|---|---|---|---|---|---|
| 1.1 | 1) Redeploy as above. 2) Open the app, open the browser console, paste the read-only console self-check from `APPS_SCRIPT_CHANGES.md`. | `check_user: OK (… api: 57)`, `with_maps_link` > 0, `added_by_field: present`, `itineraries: new shape (…)`. No write requests in the Network tab. | UX-E-28 Deploy check (batch 57) | | |
| 1.2 | 1) In a private window open the app (no profile). 2) "Use another profile" › type the test profile's exact name. 3) Type a name that doesn't exist. 4) Watch Network. | Existing name opens that profile; unknown name says it wasn't found. Requests are `?action=check_user&name=…`; each reply holds only `{exists, name}` — never the list of profiles. No `get_users` request. | UX-A-07 (server half), UX-A-21 | | |
| 1.3 | Open a spot that has a Google Maps link › Details › **Open in Maps**. | Google Maps opens at that place (before the fix every spot sent an empty link). A spot with no link but coordinates opens the coordinates; neither → "No map location saved". | UX-E-28 (Maps link bug) | | |
| 1.4 | 1) Star the test spot. 2) Check its Sheet row. 3) Unstar it. 4) Mark it visited, then not visited. | Each tap shows its new state at once; within a few seconds the Sheet row's star / status column matches. No "Not saved" on the row. | UX-E-01 Deploy check (batch 33) | | |
| 1.5 | 1) Turn on airplane mode. 2) Star the test spot. 3) Turn airplane mode off and wait 10 s (or tap Retry). | Offline: row says it will save when online. Back online: the queued change is sent once, the row's warning clears and the Sheet shows the star. Only one change per tap in the Sheet's History. | UX-E-01 (client_id echo, register I-13) | | |
| 1.6 | Add a spot from the app: + › Add a spot › paste a Google Maps link › Save spot. | The form waits for the Sheet's reply, then "Saved X · Show". The new Sheet row has the Maps link, `client_id` and `added_by` = test profile filled. Its card says "Added by you". | UX-E-29 Deploy check (batch 42), UX-E-28 ("Added by") | | |
| 1.7 | 1) Start adding a second test spot. 2) Tap Save and turn on airplane mode immediately (so the reply is lost). 3) Turn it off; let the queue retry (or tap Retry). | Exactly **one** new row for that spot in mastervault (same `client_id`); the reply for the retry is `duplicate:true`. The app shows one spot, not two. | UX-E-26 / UX-E-29 (idempotent adds) | | |
| 1.8 | Test spot › Details › Edit details › change the name › Save. | Sheet row's name changes; nothing else in the row changes. No "Will sync after the Sheet is updated". | UX-E-28 Deploy check (batch 56) | | |
| 1.9 | Test spot › Remove from list. Don't tap Undo. Wait 11 s. Refresh on a second device. | Spot disappears at once with "Removed X · Undo". After 11 s the Sheet row has `removed_at` and `removed_by` (test profile) filled; the row is not deleted. The second device no longer lists it. | UX-E-28 Deploy check (batch 56) | | |
| 1.10 | Saved spots › Recently removed › Restore the test spot. | Spot is back in the list; Sheet `removed_at` and `removed_by` are empty again. | UX-E-28 Deploy check (batch 56) | | |
| 1.11 | (Optional) Add the same test link twice ("Save anyway"), then on the row "Saved 2 times · Show both" › Merge into one › wait out Undo. | The extra copy gets `removed_at` (soft, restorable); one row stays. Undo inside the window sends nothing. | UX-E-16 (Merge into one, batch 58) | | |
| 1.12 | Create a test trip under `QA Test`. Then avatar › Profile › pencil (Rename profile) › `QA Test 2`, type the confirm. | "Renamed to QA Test 2 · 1 trip moved". RegisteredUsers row renamed in place; ItineraryVault column A shows `QA Test 2` for that trip. | UX-A-30 (safe rename, `trips_moved`) | | |
| 1.13 | Rename the test profile to a name that already exists (another test name, not a real person's if avoidable). | Refused: says the name is taken; nothing changes in either sheet. | UX-A-30 | | |
| 1.14 | Delete the test trip; wait until the Undo snackbar is gone. Check ItineraryVault. Then Recently deleted › Restore. | After delete: the row stays, data cell empty, `deleted_at` filled. After restore: data written again, `deleted_at` empty. | UX-F-27 (tombstones) | | |
| 1.15 | With the test trip on two devices (A and B): delete it on A, wait out Undo. On B pull to refresh (or reopen). | B does not bring it back. B shows it in Recently deleted as "deleted on another device" with Keep it / Remove. The Sheet row keeps `deleted_at` unless B taps Keep it. | UX-F-27 / UX-F-35 (register I-06) | | |
| 1.16 | **Test profile only.** Settings › Privacy and data › Delete my profile… › Export first (keep the file) › type the profile name › Delete. | Readable result with the number of trips deleted. RegisteredUsers row gone, its ItineraryVault rows gone, **no spots touched** (mastervault row count unchanged). This phone's local data for that profile is cleared; you land on the profile screen. | UX-0-22 (Delete my profile) | | |
| 1.17 | **Never on real data.** Only on a *copy* of the Sheet with its own test deployment: reveal admin (1.5 s press on About, or `?admin=1`) › Purge with the password. Try once with the copy's script returning `confirm_required` (old app) if possible. | "N history rows deleted. Profiles kept: M." RegisteredUsers, ItineraryVault and mastervault unchanged; only History rows go. Without `confirm:"PURGE"` → refused, nothing deleted. If you have no copy, **skip** and mark "Not run". | UX-A-13 (purge keeps profiles) | | |

---

## 2 · iPhone (installed PWA and Safari)

Use an iPhone with a Dynamic Island or notch (e.g. 14 Pro / 15 / 16) and, if possible, a small one (SE). Install: Safari › Share › Add to Home Screen. Remove any old Save2Go icon first so iOS picks up the new startup images.

Device / iOS: ______ · Build: ______ · Date: ______ · Tester: ______

| ID | Steps | Expected result | Closes | Pass/Fail | Notes |
|---|---|---|---|---|---|
| 2.1 | Installed app, portrait: Map tab, Saved spots, Trips, one open sheet. Screenshot each. | Search field starts below the status bar / Dynamic Island; no control within 34 px of the bottom edge unless inside the home-indicator inset; the + button and tab bar are not covered by the home indicator; sheets keep their own inset (no double padding). | UX-A-09, UX-B-35 | | |
| 2.2 | Same screens in Safari (not installed), then rotate to landscape in both. | Same as 2.1; in landscape nothing sits under the notch on the left/right side. | UX-A-09, UX-B-35 | | |
| 2.3 | Safari, a profile with no saved spots: save one spot. Dismiss the tip. Save another spot; reload. | "Add Save2Go to your Home Screen" tip appears once after the save; after dismissal it doesn't come back. Help › Add to Home Screen still shows the steps. | UX-A-12 | | |
| 2.4 | Open the app link from Instagram's and WhatsApp's in-app browsers. | Instead of the install steps, it says to open in Safari (in-app browsers can't install). | UX-A-12 | | |
| 2.5 | With the installed app open, deploy a new SW version (bump `CACHE_VERSION`). Bring the app to the front; have a text field focused once. Then tap Reload. | "Update ready · Reload" appears; it never reloads by itself while a field is focused. Reload opens the new build (About). Note: the first update from r87 or older lands only after the app is fully closed. | UX-A-12 | | |
| 2.6 | Force-quit the installed app; screen-record a cold launch from the Home Screen. Repeat on a second iPhone size. | Dark startup image with the mark in the centre → first frame → loader with **no white frame** and no jump of the mark's size or position. | UX-A-31 | | |
| 2.7 | Look at the Home Screen icon and the app switcher. | 180 px icon, sharp, not cropped; title "Save2Go". | UX-A-31 | | |
| 2.8 | Settings › Display & Brightness › Text Size: largest (non-accessibility). Open Map, Saved spots, Trips, a trip day, Add a spot, Filters, Settings. | Body text visibly larger than default; rows wrap, no clipped buttons or overlapping text; nothing under 11 px; map chrome capped (still usable). At the default size older screens look about 6 % larger than in Android/desktop — acceptable. | UX-0-04 | | |
| 2.9 | Settings › Accessibility › Display & Text Size › Larger Text: largest accessibility size. Same screens. | Still usable: every primary action reachable by scrolling; no text cut off mid-word; sheets scroll. | UX-0-04 | | |
| 2.10 | Installed app: Filters sheet › search field › type "cafe" › press Search on the keyboard. | Keyboard closes and the result count / list stays visible (not hidden behind the keyboard or scrolled away). | UX-C-33 | | |
| 2.11 | Open a trip › Share (header). Then Share and export › Share as text. | The iOS share sheet opens directly from the first tap (Messages, Mail, Copy…). Shared text matches what the row promised (booking codes off by default). | UX-F-12 | | |
| 2.12 | Settings › Export my data › JSON, then CSV. | Share sheet (or Save to Files) opens with the file; the JSON opens in Files; the CSV opens in Numbers with the right columns and no broken characters. | UX-0-22 | | |
| 2.13 | Trip › Share and export › Export to calendar (default 2 alarms), add to iOS Calendar. Repeat with "Every stop" and "None". | Events at the right local times; default: 2 alerts per day; Every stop: one per stop; None: no alerts. | UX-F-38 | | |
| 2.14 | With the app installed, send yourself a shared trip link in Messages and tap it. Then paste the same link inside the installed app. | Messages opens **Safari**, which shows "Opened in Safari — your copy will be saved in Safari. To save it in the Save2Go app, open the app and paste this link." with Copy link. Inside the installed app the note does **not** show and Save a copy works. | UX-F-13 | | |
| 2.15 | Trip day with 4+ stops: long-press a stop (~0.5 s) and drag it to another place; also scroll the list quickly with a finger. | Long-press lifts the stop (haptic if supported) and it moves; plain scrolling never starts a drag. Undo appears after the move. | UX-F-06 | | |
| 2.16 | Installed app, location never asked: tap recenter. Deny. Tap recenter again; open the hub location row; follow the steps shown; Try again. Also Saved spots › Nearest and Routes › From my location while denied. | First use asks once. Denied: hub row says "Blocked · Tap for steps"; one tap opens iPhone steps (no toast); following them and Try again reaches "On". Features say "Location off · Turn on" instead of failing silently. | UX-A-27 (both notes) | | |
| 2.17 | Same as 2.16 in Safari (not installed), including Settings › Safari › Location. | Steps shown match Safari (not the installed-app wording); Try again reports "Still blocked" until allowed. | UX-A-27 | | |
| 2.18 | VoiceOver on. Trips tab: swipe through the trip list, open a trip card, open Share. | Each card reads as one item with name, dates and stop count; no "button inside button"; Share announced as a button; focus lands in the share sheet and returns to Share on close. | UX-F-12 | | |
| 2.19 | VoiceOver: trip day tabs. Swipe to the tab list, swipe up/down (rotor adjustable) or swipe right through tabs; select Day 2. | Announced as tabs with "selected" and position ("Day 2, tab, 2 of 4"); after selecting, focus stays on the tab; after a re-plan focus isn't lost to the top of the page. | UX-F-23 | | |
| 2.20 | VoiceOver: open and close 4 sheets (stop sheet, Add a spot, Filters, Settings). Use the two-finger scrub (Z) to close. | Focus moves into the sheet title on open; scrub closes the top sheet only; focus returns to the control that opened it. | UX-F-23 | | |
| 2.21 | VoiceOver on the Map tab with a day on and the sky overlay on: swipe through from the top. | Order is header → chips → map controls → day bar → sky legend → tab bar; no hidden overlay is read from another tab. | UX-B-39 | | |
| 2.22 | Rotate the phone to landscape on Saved spots and Trips (and a trip day). | Every control reachable; list scrolls; header and tab bar compact; no text cut off; rotating back restores the layout and scroll position. | UX-0-23 | | |

---

## 3 · Android (installed and Chrome)

Use a mid-range Android phone with gesture navigation. Install: Chrome › ⋮ › Install app (or Help › Install).

Device / Android / Chrome: ______ · Build: ______ · Date: ______ · Tester: ______

| ID | Steps | Expected result | Closes | Pass/Fail | Notes |
|---|---|---|---|---|---|
| 3.1 | Installed app. In Google Maps (and Instagram) tap Share on a place/post › choose Save2Go. | Save2Go opens on Add a spot with the link in the right field (Maps → Maps link; Instagram → Instagram link) and the name filled from a Maps place link. Saving works as in 1.6. | UX-E-33 | | |
| 3.2 | Settings › Display › Font size largest (and Display size largest). Same screens as 2.8. | Text grows; no clipping or overlap; primary actions reachable. | UX-0-04 | | |
| 3.3 | Trip › Share; Share and export › Share as text; Export my data. | Android share sheet opens directly; text and files arrive intact in Messages / Gmail / Drive. | UX-F-12 | | |
| 3.4 | Installed app: location never asked → recenter; deny; follow the steps; Try again. Also Nearest and From my location while denied. | Same behaviour as 2.16 with Android steps (app info › Permissions › Location). | UX-A-27 (both notes) | | |
| 3.5 | Same in a Chrome tab (site settings › Location). | Chrome steps shown; Try again reaches "On" once allowed. | UX-A-27 | | |
| 3.6 | Long-press drag a stop (as 2.15). | Drag starts after ~0.5 s; scroll never starts a drag; Undo after the move. | UX-F-06 | | |
| 3.7 | Rotate to landscape on Map, Saved spots, Trips. | As 2.22; the map uses the landscape layout (compact header, side-by-side tab labels). | UX-0-23 | | |
| 3.8 | Screen-record a cold launch from the home screen; look at the icon in the launcher (circle / squircle masks). | Dark splash with the mark, no white frame, no jump into the loader; icon not cropped by the mask (maskable icon). | UX-A-31 | | |
| 3.9 | Export to calendar › open the .ics with Google Calendar (or import at calendar.google.com › Import). | Events at the right local times; default 2 reminders a day. | UX-F-38 | | |
| 3.10 | Installed app with gesture navigation: Map tab and an open sheet. | Tab bar and + button sit above the gesture bar; nothing interactive under it. | UX-B-35 (Android) | | |

---

## 4 · Windows high contrast (forced colours)

Windows 11 › Settings › Accessibility › Contrast themes › pick **Night sky**, then **Desert** (one dark, one light). Open the app in Edge or Chrome at a phone-sized window (DevTools device mode 390×844 is fine).

Build: ______ · Windows / browser: ______ · Date: ______ · Tester: ______

| ID | Steps | Expected result | Closes | Pass/Fail | Notes |
|---|---|---|---|---|---|
| 4.1 | Map, Saved spots, Trips, a trip day. | All text readable in the theme colours; buttons, chips, tabs and cards keep a visible border; the selected tab and selected chip are clear without colour (border / underline / ✓). | UX-0-11 | | |
| 4.2 | Settings switches, Filters radios, AI/Keyword radio group, star and visited buttons. | On/off and selected states are visible (✓ knob, filled radio, border), never by colour alone. | UX-0-11 | | |
| 4.3 | Open a sheet, a dialog, a snackbar with Undo, an error banner. | Sheet and dialog edges visible against the page; snackbar text and its button readable; error banner has its icon and text. | UX-0-11 | | |
| 4.4 | Tab through Map and a sheet with the keyboard. | Focus ring visible on every control in both themes. Red light mode (sky screens) turns its filter off in forced colours. | UX-0-11 | | |

---

## 5 · Performance

Run on the deployed URL (not localhost). Mid-range phone = e.g. Pixel 6a / Galaxy A54 class.

Build: ______ · Device: ______ · Date: ______ · Tester: ______

| ID | Steps | Expected result | Closes | Pass/Fail | Notes |
|---|---|---|---|---|---|
| 5.1 | Desktop Chrome › Lighthouse › Mobile, Performance + PWA, 3 runs on a cleared cache. Record the median. | Performance 80+; record LCP, TBT, CLS. PWA: installable, maskable icon OK. | UX-0-21 | | |
| 5.2 | On the mid-range phone: 3 cold launches (cleared site data) and 3 warm launches of the installed app; stopwatch from tap to a pannable map. | Warm under 2 s; cold under 5 s on mobile data (or Chrome "Fast 3G" via remote debugging). | UX-0-21 | | |
| 5.3 | Same phone, profile with 200+ spots, city with dense pins. Zoom to 16–17 (names on pins) and pan/fling for 20 s. Optional: chrome://flags FPS meter or DevTools Rendering › Frame rendering stats via remote debugging. | Panning feels smooth (no visible stutter; ~60 fps, never under ~45 for long); labels never overlap pins; zoom 14 shows no labels. | UX-B-34 | | |
| 5.4 | DevTools Network, cache disabled, "Fast 3G": load the app once. | No request to `cdn.tailwindcss.com`; first-load transfer under 600 KB (excluding map tiles); with unpkg.com blocked the app shows "Couldn’t load the map. Check your connection and try again." (with Continue anyway / Retry), not an endless loader. | UX-0-21 | | |

---

## 6 · User research (5-user tests)

Recruit 5 people who have **never used Save2Go** (for 6.2) and 5 who use a maps app weekly (6.1; can be the same people, run 6.2 first). In person or video call with screen share; the phone is theirs or a test phone with the installed app. Don't help or explain unless they are stuck for 90 s; note the time. Think-aloud: "Please say what you're looking for and what you expect to happen."

### 6.1 · Replace-by-default search (UX-C-17)

Hypothesis (from the backlog): users find what they want faster if a new search replaces the previous one. Setup: test profile with ~50 spots in one city incl. at least 5 cafés and 5 museums; no searches on.

**Script**
1. "You're in this city and want a coffee. Find the cafés you saved." (they search "cafe")
2. "Now you want to visit a museum instead. Find the museums." (they search "museum")
3. Before they look at the result, ask: "What do you expect to see on the map now — only museums, or museums and cafés?"
4. After they look: "Is that what you expected?"
5. "Now show cafés and museums together." (tests that **Keep both** / Saved searches is findable)

| ID | Measure | Pass criteria | Closes | Result (P1–P5) | Pass/Fail | Notes |
|---|---|---|---|---|---|---|
| 6.1a | Expectation at step 3 | **5/5** expect replace (only museums) | UX-C-17 Research | | | |
| 6.1b | Finishing step 2 without opening the Filters sheet to turn a search off | **≥ 4/5** | UX-C-17 | | | |
| 6.1c | Taps for steps 1–2; finding Keep both / combining at step 5 (not a pass gate; record for design) | Record taps and time | UX-C-17 | | | |

If 6.1a fails (fewer than 5/5 expect replace), raise UX-C-17 to High and reopen it (backlog Severity review).

### 6.2 · Cold journey walk (UX-0-17)

Hypothesis (from the backlog): more new users reach a first plan if the first-spot step has 3 or fewer fields. Setup: fresh install (or private Safari / cleared site data), no profile on the phone; give them one Google Maps place link in Messages and one city to plan for. Start the stopwatch at "go"; note the time at each touchpoint. Also read the phone's journey times afterwards (Settings › Copy support info: firstOpen → profileAt → firstSpotAt → firstTripAt).

**Script** (read one task at a time)
1. Install: "A friend sent you this travel app link. Put it on your home screen." (touchpoint 1)
2. First open: "Open it and get started." (touchpoint 2)
3. First spot: "Save this place from the link in Messages." (touchpoint 3)
4. First trip: "Plan a one-day trip in <city> with your saved places." (touchpoint 4)
5. On-trip: "It's the day of the trip. What's next, and how do you get there?" (touchpoint 5)
6. Share: "Send this day's plan to a friend." (touchpoint 6)
7. Debrief: "Where were you unsure?" Score each touchpoint 1–5 using the journey table in `UX_BACKLOG.md` (Product promise › Journey score).

| ID | Measure | Pass criteria | Closes | Result (P1–P5) | Pass/Fail | Notes |
|---|---|---|---|---|---|---|
| 6.2a | Time from "go" to first trip created | **Median under 6 minutes** | UX-0-17 Research | | | |
| 6.2b | Anyone stuck at touchpoint 2 or 3 for over 90 s | **0 users** | UX-0-17 | | | |
| 6.2c | Install-to-first-spot time and taps from the map | Under 2 minutes with no help; ≤ 5 taps from the map | UX-0-17 (Acceptance) | | | |
| 6.2d | Touchpoint scores (1–5) | **No touchpoint below 3**; update the journey table with real numbers | UX-0-17 (Acceptance) | | | |

If a pass line fails, write the weakest touchpoint as a new note under UX-0-17 and reopen it (◐).

---

## 7 · 90-day usage review — 24 Mar 2027

From the not-doing list (UX-0-26): no new tool sheets until this review says which existing tools people actually open.

**When:** 24 Mar 2027 (90 days after the parked list closed). Put it in your calendar now.

**How:**
1. On each phone that uses Save2Go (ask each profile owner), open **Settings › Privacy and data › Usage counts on this phone**. Read (or screenshot) the list and the "since" date. Nothing is sent anywhere; the counts live only on that phone, per profile.
2. Note per profile: `route_sheet_open`, `cd_picker_opens` + `cd_chip_taps` (currency), `sky_share`, `wx_cold_fail` / `wx_retry_ok` (weather loads), `ai_search_run`, `search_replace` vs `search_keep_both`, `undo_*`, `msg_*`, and the journey times.
3. Fill the table below. Divide by the days since the "since" date.

| Tool | Counter(s) | Profile A | Profile B | Profile C | Per week (median) | Decision |
|---|---|---|---|---|---|---|
| Routes | `route_sheet_open` | | | | | |
| Currency | `cd_picker_opens`, `cd_chip_taps` | | | | | |
| Sky / stargazing | `sky_share` (shares only) | | | | | |
| Weather | `wx_cold_fail`, `wx_retry_ok` (loads that failed / recovered) | | | | | |
| AI search | `ai_search_run`, `ai_retry_tap` | | | | | |
| Search mode | `search_replace` vs `search_keep_both` | | | | | |
| Undo | `undo_*` | | | | | |

**Counters ready (24 Dec 2026, r101):** tool opens are now counted on the phone: `open_weather`, `open_tonights_sky`, `open_sky_planner`, `toggle_sky_overlay`, `open_currency`, `open_holiday` (local only, see Settings › Privacy and data › Usage counts). At the review, decide per tool: keep, move deeper (secondary layer), or retire; record it under UX-0-26 and in the not-doing list.

Reviewer: ______ · Date run: ______ · Outcome: ______
