# ux-heuristics — digest
Source: Shelf 3 UI UX skills/ux-heuristics/ · Files read: SKILL.md (241), references/nielsen-heuristics.md (372), references/audit-template.md (257), references/wcag-checklist.md (318), references/cultural-ux.md (358), references/dark-patterns.md (373), references/krug-principles.md (289), references/heuristic-conflicts.md (296)
Scoring method: Goal 10/10. Audit the interface, rate every issue on the severity scale (0 not a problem, 1 cosmetic, 2 minor, 3 major, 4 catastrophic; weigh frequency, impact, persistence). Score from the Quick Diagnostic: start at 10 and subtract per failed diagnostic row, weighted by the worst severity it triggers (catastrophic/major rows cost ~2, minor/cosmetic ~1). Bands: 9-10 = no severity-3+ issues and <=1 failed diagnostic row; 6-8 = some major issues or several failed rows; 3-5 = a catastrophic issue or many failed rows; <=2 = core tasks blocked. Always state current score, highest-severity issues, and the specific fixes needed to reach 10/10.

## Rules
| ID | Rule (imperative, specific, with numbers) | Source (file › heading) | Where it likely applies in Save2Go |
|---|---|---|---|
| UXH-01 | Make every screen self-evident; anything that makes a user stop and think "huh?" must be simplified, not explained. | SKILL.md › Core Principle | all tabs, bottom sheets |
| UXH-02 | Use clear names over clever ones; if a label needs explanation, simplify the label. | SKILL.md › 1. Don't Make Me Think | tab labels, chip names, sheet titles |
| UXH-03 | Write buttons as verb + noun ("Create account"); avoid jargon ("Save" not "Persist", "Remove" not "Disassociate"). | SKILL.md › 1. Don't Make Me Think | trip planner buttons, share, re-plan |
| UXH-04 | Error text must say what to do next ("Check your email format"), not "Validation error". | SKILL.md › 1. Don't Make Me Think | AI search failure, sync errors |
| UXH-05 | Never use plain language to hide unfavorable terms (clarity must serve users). | SKILL.md › 1. Don't Make Me Think | AI search/data-use disclosures |
| UXH-06 | Judge flows by effort per click, not click count; each step should be painless, obvious, confidence-building (three mindless clicks beat one deliberate click). | SKILL.md › 2. It Doesn't Matter How Many Clicks | nested sheets, planner flow |
| UXH-07 | Use progress indicators for multi-step flows ("Step 2 of 4: Shipping details"); one clear action per onboarding step. | SKILL.md › 2. It Doesn't Matter How Many Clicks | trip planner wizard, re-plan |
| UXH-08 | Never add extra steps to bury cancel/exit flows. | SKILL.md › 2. It Doesn't Matter How Many Clicks | delete trip, cancel re-plan |
| UXH-09 | Cut half the words on a page, then half of what is left; delete happy-talk and unread instructions; drop "Please"/"Kindly". | SKILL.md › 3. Get Rid of Half the Words | empty states, sheet copy, onboarding |
| UXH-10 | Error messages state problem and fix only ("Password too short (min 8 chars)"). | SKILL.md › 3. Get Rid of Half the Words | form validation, planner inputs |
| UXH-11 | Empty states are action-oriented and minimal ("No results. Try a different search."). | SKILL.md › 3. Get Rid of Half the Words | Saved Spots empty, itinerary empty, no search hits |
| UXH-12 | Confirmation copy is short and states the outcome ("Message sent. We'll reply within 24 hours."). | SKILL.md › 3. Get Rid of Half the Words | share confirmation, save snackbar |
| UXH-13 | Brevity must not omit critical info; keep concise disclosures for pricing, terms, data usage. | SKILL.md › 3. Get Rid of Half the Words | currency sheet disclaimers, forecast accuracy |
| UXH-14 | Trunk Test: on any screen the user must answer six questions: what app, what page, major sections, options here, where in hierarchy, how to search. | SKILL.md › 4. The Trunk Test | every tab and sheet state |
| UXH-15 | Page title must match the link/tab the user tapped; show a "you are here" indicator (highlighted active nav item) and orienting headings ("Your Account > Billing"). | SKILL.md › 4. The Trunk Test | bottom tab bar, sheet headers |
| UXH-16 | Navigation labels must honestly represent structure; never use misleading labels to funnel to marketing pages. | SKILL.md › 4. The Trunk Test | tab names |
| UXH-17 | Give every action acknowledgment: progress for uploads, confirmations for submissions, skeletons for loading; silent failures destroy trust. Copy pattern "Saving..." then "Saved". | SKILL.md › 1. Visibility of System Status | save spot, offline sync, AI search |
| UXH-18 | Use plain real-world words ("Sign in" not "Authenticate", "Search" not "Query"), natural ordering (street > city > state > zip), recognized metaphors. | SKILL.md › 2. Match Between System and Real World | search, itinerary ordering, filter chips |
| UXH-19 | Prefer undo over "Are you sure?" dialogs, since users click through confirmations; every flow needs cancel/exit and a working back button. | SKILL.md › 3. User Control and Freedom | undo snackbars, delete spot/day |
| UXH-20 | Keep internal and external (platform) consistency; one term per concept ("Projects" everywhere, never also "Workspaces"). | SKILL.md › 4. Consistency and Standards | Saved Spots vs favourites naming, Trip vs Itinerary |
| UXH-21 | Prevent errors with constrained inputs (date pickers over text), autocomplete, sensible defaults, "unsaved changes" warnings; treat slips and mistakes differently. | SKILL.md › 5. Error Prevention | trip dates, stargazing planner inputs |
| UXH-22 | Show options instead of requiring recall: breadcrumbs, recent searches, pre-filled fields, decoded values; working memory is about 7 items. | SKILL.md › 6. Recognition Rather Than Recall | AI search recents, currency pairs |
| UXH-23 | Serve novices and experts: shortcuts, bulk actions, saved searches; use progressive disclosure to keep the basics simple. | SKILL.md › 7. Flexibility and Efficiency of Use | filter chips, multi-select spots |
| UXH-24 | Every element must earn its place; one primary CTA per page; show what matters now, hide the rest. | SKILL.md › 8. Aesthetic and Minimalist Design | map overlay chrome, bottom sheets |
| UXH-25 | Error messages contain three parts: what happened, why, how to fix; plain language, specific, never blame the user, preserve their input. | SKILL.md › 9. Help Users Recognize, Diagnose, and Recover from Errors | weather/currency fetch failures |
| UXH-26 | Make help searchable, task-focused ("How to..."), and contextual (tooltips, inline hints, guided tours). | SKILL.md › 10. Help and Documentation | first-run hints, AI search tips |
| UXH-27 | Rate each issue 0-4 and weigh frequency, impact, persistence; fix 4 immediately, 3 soon, 2 scheduled, 1 if time, 0 ignore. | SKILL.md › Severity Rating Scale | backlog triage |
| UXH-28 | Never use icons without text labels (mystery meat navigation); add text beside icons. | SKILL.md › Common Mistakes | bottom tabs, map FABs, sheet toolbars |
| UXH-29 | Limit choice sets to 7 plus/minus 2 items to avoid decision paralysis. | SKILL.md › Common Mistakes | filter chip row, sheet options |
| UXH-30 | Highlight the current section in nav and breadcrumbs ("you are here"). | SKILL.md › Common Mistakes | active tab, active day in agenda |
| UXH-31 | Validate inline on blur with specific messages (avoid submit-error-scroll cycle). | SKILL.md › Common Mistakes | trip name/date inputs |
| UXH-32 | Mark optional fields rather than required ones. | SKILL.md › Common Mistakes | planner forms, notes |
| UXH-33 | Break walls of text with headings, bullets, whitespace. | SKILL.md › Common Mistakes | weather detail, sky summary |
| UXH-34 | User-test all labels; use plain language, not internal jargon. | SKILL.md › Common Mistakes | stargazing terms, planner labels |
| UXH-35 | Show a spinner, progress bar, or skeleton for every load, or users think the system is broken. | SKILL.md › Common Mistakes | weather/sky sheets, AI search, map tiles |
| UXH-36 | Minimum 44x44 px touch targets. | SKILL.md › Common Mistakes | chips, map controls, snackbar Undo, close buttons |
| UXH-37 | Do not hide critical info behind hover; provide visible alternatives for touch/keyboard. | SKILL.md › Common Mistakes | map pin tooltips, Leaflet popups |
| UXH-38 | Provide undo for all non-destructive actions so users are not afraid to act. | SKILL.md › Common Mistakes | reorder, move to day, save/unsave |
| UXH-39 | Meet WCAG AA text contrast 4.5:1. | SKILL.md › Common Mistakes | dark V6 theme, violet accent text |
| UXH-40 | Keep navigation in a fixed position, same place on every page. | SKILL.md › Common Mistakes | bottom tab bar across sheets |
| UXH-41 | Never hijack or break browser/back history; back must always work. | SKILL.md › Common Mistakes | sheet close via back, PWA back gesture |
| UXH-42 | Resolve conflicts by context: simplicity vs flexibility via progressive disclosure; consistency vs context via consistent patterns with contextual prominence; efficiency vs prevention via undo over confirmation; discoverability vs minimalism via visible primary, hidden secondary. | SKILL.md › Heuristic Conflicts | sheet design, secondary actions |
| UXH-43 | Use dark patterns checks: forced continuity, roach motel, confirmshaming, hidden costs are violations. | SKILL.md › Dark Patterns Recognition | share/sync, any paywall |
| UXH-44 | Users scan, do not read: build visual hierarchy, headings, short paragraphs, bulleted lists, highlighted key terms. | references/krug-principles.md › Fact 1: We Don't Read, We Scan | spot cards, itinerary rows |
| UXH-45 | Users satisfice (click the first reasonable option): make the right choice obvious and consequences clear before tapping. | references/krug-principles.md › Fact 2: We Don't Make Optimal Choices, We Satisfice | filter chips, AI suggestions |
| UXH-46 | Users muddle through: expect "wrong" use and design for recovery from mistakes. | references/krug-principles.md › Fact 3: We Don't Figure Out How Things Work, We Muddle Through | undo, gestures, sheets |
| UXH-47 | Avoid puzzling labels, "Click here" links, unexplained checkboxes, jargon, gratuitous wordplay in navigation. | references/krug-principles.md › Don't Make Users Think | tab/chip labels |
| UXH-48 | Protect the goodwill reservoir: do not hide needed info, ask only necessary info, do not make users repeat themselves, apologize when things go wrong. | references/krug-principles.md › Don't Waste Users' Goodwill | forms, error states, repeated prompts |
| UXH-49 | Remove words users will skip (happy talk). | references/krug-principles.md › Don't Make Words Seem Important If They're Not | onboarding, empty states |
| UXH-50 | Permanent navigation: site ID top-left, page name matching the tapped link, sections, local nav, utilities (search, help), "you are here". | references/krug-principles.md › The Permanent Navigation | header, tabs, search access |
| UXH-51 | Breadcrumb rules: at the top, ">" separators, current page visible but not a link, small text. | references/krug-principles.md › Breadcrumbs | nested sheet headers |
| UXH-52 | Within 3-4 seconds a screen must answer: what is this, what can I do, why be here. | references/krug-principles.md › The Big Bang Theory of Web Design | first launch, empty map |
| UXH-53 | Mobile: tap targets at least 44x44 px, body text at least 16px, alternatives to hover, break long forms into steps, bottom nav for primary. | references/krug-principles.md › Mobile Specifics | whole PWA on iPhone |
| UXH-54 | Mobile priorities: primary tasks front and center, fast loads, easy to tap and hard to mis-tap; hide secondary nav and decorative elements. | references/krug-principles.md › Mobile Trade-offs | map screen layout |
| UXH-55 | Loading states must be shown for every wait; show "Syncing 3 files..." style background-task text; green check for success. | references/nielsen-heuristics.md › 1. Visibility of System Status | offline sync, itinerary save |
| UXH-56 | Delayed feedback makes users click again; give an immediate visual response to every tap. | references/nielsen-heuristics.md › 1. Visibility of System Status | every button, chip, sheet action |
| UXH-57 | Severity anchors: save with no "saved" confirmation = 1; payment with no indicator = 3; submit showing nothing so user resubmits = 4. | references/nielsen-heuristics.md › 1. Visibility of System Status | triage of save/sync feedback |
| UXH-58 | Use soft delete + undo instead of immediate deletion; modals need clear close/cancel; wizards must allow skip/back. | references/nielsen-heuristics.md › 3. User Control and Freedom | delete spot/trip, sheets |
| UXH-59 | Cancel sits left of primary action (or text link); primary action right/bottom. | references/nielsen-heuristics.md › 4. Consistency and Standards | confirm sheets, planner footers |
| UXH-60 | Same button styles = same importance; same action = same result; avoid unexpected new-tab link behavior. | references/nielsen-heuristics.md › 4. Consistency and Standards | external links (share, maps) |
| UXH-61 | Confirm only destructive actions; add "unsaved changes" warning; slips need large targets and undo; mistakes need better defaults. | references/nielsen-heuristics.md › 5. Error Prevention | trip delete, re-plan overwrite |
| UXH-62 | Show recent/history items, pre-filled fields, decoded values, placeholder examples; keep actions visible. | references/nielsen-heuristics.md › 6. Recognition Rather Than Recall | search recents, currency sheet |
| UXH-63 | Offer gestures (swipe to archive), favorites/recents, customization; progressive disclosure by user level. | references/nielsen-heuristics.md › 7. Flexibility and Efficiency of Use | swipe on spot rows, recents |
| UXH-64 | Create hierarchy ("everything important = nothing stands out"); limit palette; add whitespace; remove decorative elements and rarely-used options. | references/nielsen-heuristics.md › 8. Aesthetic and Minimalist Design | sheets, cards |
| UXH-65 | Error examples: "Error 500" becomes "Something went wrong. Please try again."; keep filled data, highlight error field, show visible "Try again". Never clear a form on error. | references/nielsen-heuristics.md › 9. Help Users Recognize, Diagnose, and Recover from Errors | sync/API failure, form errors |
| UXH-66 | Help types: inline hints next to complex fields; "?" for non-obvious features; guided tours for first-time users; make help visible. | references/nielsen-heuristics.md › 10. Help and Documentation | stargazing planner, first run |
| UXH-67 | Text contrast: 4.5:1 normal, 3:1 large (18pt+) and UI components (WCAG 1.4.3, 1.4.11). | references/wcag-checklist.md › 1.4 Distinguishable | violet accent on dark, chips, borders |
| UXH-68 | Text must resize to 200% without loss; no horizontal scroll at 320px width. | references/wcag-checklist.md › 1.4 Distinguishable | sheets, chip rows at small widths |
| UXH-69 | Do not convey meaning by color alone; add icon or text. | references/wcag-checklist.md › 1.4 Distinguishable | weather/sky status colors, map pins |
| UXH-70 | Support portrait and landscape (1.3.4); set `autocomplete` on inputs (1.3.5). | references/wcag-checklist.md › 1.3 Adaptable | PWA orientation, forms |
| UXH-71 | Every interactive element keyboard-focusable with visible `:focus-visible` indicator, no keyboard traps, logical tab order. | references/wcag-checklist.md › 2.1 Keyboard Accessible | bottom sheets focus trap, chips |
| UXH-72 | Pinch/swipe gestures need tap alternatives; actions fire on up-event and are cancelable by dragging off; accessible name contains visible label; shake/tilt needs a button alternative. | references/wcag-checklist.md › 2.5 Input Modalities | map pinch, swipe-to-delete, sheet drag |
| UXH-73 | Focus/input must not cause unexpected context changes; consistent navigation and identification across pages. | references/wcag-checklist.md › 3.2 Predictable | filter chips, tab switching |
| UXH-74 | Errors identified in text and suggest a fix; all inputs have visible labels; legal/financial submissions reversible or confirmed. | references/wcag-checklist.md › 3.3 Input Assistance | forms, currency inputs |
| UXH-75 | Status messages use aria-live regions; custom controls have roles; states (expanded, selected) set programmatically. | references/wcag-checklist.md › 4.1 Compatible | snackbars, chips, sheets, tabs |
| UXH-76 | Pre-launch: axe 0 issues, Lighthouse a11y >90, VoiceOver pass, 200% zoom, 320px width. | references/wcag-checklist.md › Testing Checklist Summary | release QA |
| UXH-77 | Allow text expansion of ~30% (German 1.3x, French/Spanish/Russian 1.2x); no text in images. | references/cultural-ux.md › Text Considerations | chips, buttons, labels |
| UXH-78 | Format dates, numbers, currency via locale (`Intl.*`); always show currency symbol/code; show month names not numbers; store ISO dates. | references/cultural-ux.md › Form Conventions | currency sheet, itinerary dates |
| UXH-79 | Respect unit conventions: metric vs imperial, Celsius vs Fahrenheit, 24h vs 12h. | references/cultural-ux.md › Numbers and Units | weather, sky times, distances |
| UXH-80 | Do not rely on red/green meaning alone; colors carry different meanings by culture; combine with icons/text. | references/cultural-ux.md › Color Meanings Across Cultures | weather/alert colors |
| UXH-81 | Symmetry: if sign-up/enable is easy, reversing it must be as easy; deletion and data export self-service; unsubscribe one click. | references/dark-patterns.md › 2. Roach Motel | account/data deletion, offline cache clear |
| UXH-82 | Defaults must be privacy-respecting (share nothing); clear plain-language privacy explanations. | references/dark-patterns.md › 3. Privacy Zuckering | location permission, share trip |
| UXH-83 | Buttons must do exactly what they say; "X" must close. | references/dark-patterns.md › 4. Bait and Switch | close buttons, share actions |
| UXH-84 | Decline options neutral ("No thanks", "Maybe later") with equal visual weight; no guilt copy. | references/dark-patterns.md › 5. Confirmshaming | notification/install prompts |
| UXH-85 | Show total cost upfront; nothing pre-selected that costs money; nothing added without explicit action. | references/dark-patterns.md › 6. Hidden Costs | any paid add-on, affiliate |
| UXH-86 | Urgency/scarcity must be real; no fake timers or counts. | references/dark-patterns.md › 10. Urgency & Scarcity (False) | tonight's sky, deal badges |
| UXH-87 | Choosing the winner of a heuristic conflict: critical/irreversible = error prevention > efficiency; frequent low stakes = efficiency; new users = guidance; limited screen = minimalism > discoverability. | references/heuristic-conflicts.md › Step 3: Prioritize for This Context | confirmation vs undo decisions |
| UXH-88 | Form validation: validate on blur (not keystroke), errors inline not modal, allow submission then show all errors. | references/heuristic-conflicts.md › Scenario: Form Validation | planner forms |
| UXH-89 | Confirm only irreversible/high-cost actions; otherwise undo instead of confirm. | references/heuristic-conflicts.md › Scenario: Confirmation Dialogs | delete confirms vs snackbars |
| UXH-90 | Mobile nav: bottom navigation for 3-5 key items, hamburger for secondary; tab bar beats hamburger for primary. | references/heuristic-conflicts.md › Scenario: Mobile Navigation | bottom tab bar |

## Templates & checklists (verbatim structure, condensed wording)
- Heuristic audit (references/audit-template.md › Audit Information): fields Product/Feature, Auditor, Date, Page/Screen, User Context (who, goal).
- Per-heuristic check tables (audit-template.md › Heuristic Checklist), each row = Check | Pass? | Issue | Severity, then Notes:
  1 Status: loading states shown; immediate feedback; errors communicated clearly; success confirmed; progress visible for long tasks.
  2 Real world: user's language; recognizable icons; real-world order; appropriate metaphors; terms consistent with industry.
  3 Control: undo available; cancel/exit always accessible; back works; optional steps skippable; modals have clear close.
  4 Consistency: same terms; consistent buttons/links; platform conventions; predictable layout; same actions work the same.
  5 Prevention: destructive actions confirmed; inline validation; constrained inputs; sensible defaults; "unsaved changes" warning.
  6 Recognition: options visible; recent/history accessible; icons labeled; instructions in context; previous input remembered.
  7 Flexibility: shortcuts; bulk actions; customization; frequent tasks quick; advanced features don't clutter basics.
  8 Minimalism: only essential info; clear hierarchy; whitespace; no unnecessary decoration; primary action obvious.
  9 Recovery: plain-language errors; says what went wrong; suggests fix; input preserved; error location highlighted.
  10 Help: searchable; contextual; task-focused; tooltips for non-obvious; support accessible.
- Summary section (audit-template.md › Summary): issue count by severity 4/3/2/1; Top Issues table (#, Issue, Heuristic, Severity, Recommendation) for severity 3-4; Quick Wins table (Issue, Fix, Effort).
- Task-based audit (audit-template.md › Task-Based Audit (Optional)): per task a table Step | Expected | Actual | Issue | Severity.
- Trunk test table (audit-template.md › Navigation/Trunk Test): six questions with Can Answer? Yes/No + notes.
- Recommendations Summary (audit-template.md › Recommendations Summary): Immediate (sev 4), Short-term (3), Medium-term (2), Low priority (1).
- Decision documentation (references/heuristic-conflicts.md › Decision Documentation): Design Decision [Feature] > Conflict (Heuristic A vs B) > Context (user type, task, frequency, reversibility) > Decision > Mitigation > Validation ("we'll know this is right when...").
- Conflict resolution steps (heuristic-conflicts.md › Resolution Framework): 1 identify conflict, 2 assess context (user type, criticality, frequency, reversibility, consequence), 3 prioritize, 4 design for both, 5 test the trade-off.
- Both-and solutions (heuristic-conflicts.md › Step 4: Design for Both When Possible): simple/powerful = progressive disclosure; efficient/safe = undo; clean/discoverable = contextual reveal; consistent/optimal = variable emphasis; guided/controlled = warnings not blockers.
- Dark-pattern audit checklist (dark-patterns.md › Checklist): signup/subscription (cancel as easy as join, renewal terms clear, free trial truly free); checkout (total price before final step, items explicitly chosen, opt-outs as prominent); data/privacy (understandable settings, privacy-respecting defaults, export/delete easy); general (buttons do what they say, important info prominent, neutral declines, real urgency).
- WCAG pre-launch summary (wcag-checklist.md › Testing Checklist Summary): automated (axe 0 issues, Lighthouse >90); keyboard; screen reader; visual (contrast, 200% zoom, 320px, color not sole indicator).
- Cultural pre-launch (cultural-ux.md › Quick Reference Checklist): layout (RTL, +30% text, no text in images, neutral icons); forms; content; technical (locale formatting, externalized strings, encoding, font coverage).
- Krug $0 test protocol (krug-principles.md › Test Protocol): before ("testing the site, not you", think aloud, no wrong answers); during (don't help, note hesitations, write what they say); after (what was confusing, what expected, how they'd describe the site).
- Method choice (SKILL.md › When to Use Each Method): heuristic evaluation 1-2 h before user testing; user testing 2-4 h; A/B testing days-weeks; analytics review 30 min ongoing.

## Quick diagnostic (verbatim rows)
- Can I tell what site/page this is immediately? | No: users are lost | Add clear logo, page title, breadcrumbs
- Is the main action obvious? | No: users don't know what to do | Visual hierarchy, single primary CTA
- Is the navigation clear? | No: users can't find their way | Apply the Trunk Test, add "you are here" indicators
- Can I find the search? | No: goal-driven users are blocked | Visible search box in header
- Does the system show what's happening? | No: users lose trust and re-click | Loading states, confirmations, progress
- Are error messages helpful? | No: users get stuck | Plain language with a specific fix
- Can users undo or go back? | No: users are afraid to act | Undo, cancel, and back options everywhere
- Does it work without hover? | No: mobile/keyboard users excluded | Visible alternatives to hover interactions
- Are all interactive elements labeled? | No: users guess at icons | Text labels or descriptive tooltips
- Does anything make me stop and think "huh?" | Yes: cognitive load too high | Simplify; if it needs explanation, redesign it

## Conflicts / cautions for this app
- Web-site framing: breadcrumbs, logo top-left, search top-right, hamburger, skip links, "new tab" rules, and 3-4 second homepage rules are written for websites; in a tabbed home-screen PWA map them to bottom tabs, sheet headers and the search field instead (UXH-14, UXH-50, UXH-51, UXH-52).
- Icons: the skill says never icon-only (UXH-28) while Save2Go bottom tabs/map FABs are space constrained; at minimum require accessible names plus labels on the primary tabs, and tooltips are not available on touch.
- "Undo > confirm" (UXH-19, UXH-89) fits snackbars; but UXH-61/UXH-87 keep a confirm for irreversible or high-cost actions (e.g. deleting a whole trip with no snackbar window, or overwriting via re-plan).
- Validation on blur (UXH-31, UXH-88) applies only to the few text inputs (trip name, dates, search), not to chips or sheets.
- Text sizing: UXH-53 gives 16px minimum body, whereas dense dark mobile UIs often use 12-14px secondary text; flag only primary body text against it.
- Contrast: 4.5:1 on a dark theme with a violet accent needs checking for accent text and 3:1 for chip borders; do not assume the accent passes.
- RTL, name/address/phone form rules (cultural-ux.md) mostly do not apply (no account forms); locale-aware dates, units, currency do apply.
- Dark-pattern sections on subscriptions and checkout are largely not applicable; privacy defaults, symmetry (easy to reverse) and honest urgency (tonight's sky) are the relevant parts.
- The 7 plus/minus 2 chip limit conflicts with scrollable chip rows; solve with grouping or progressive disclosure rather than removing filters.
