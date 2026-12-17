# microinteractions — digest
Source: Shelf 3 UI UX skills/microinteractions/ · Files read: SKILL.md (212), references/rules-and-state.md (251), references/trigger-design.md (223), references/feedback-patterns.md (287), references/loops-modes.md (257), references/signature-moments.md (235), references/case-studies.md (371)
Scoring method: Goal 10/10. Score = round(passed / 8 x 10), where passed = number of the 8 Quick Diagnostic rows the microinteraction passes. Bands: 9-10 = passes all 8 rows (deliberate discoverable trigger with visible states, simple predictable rules, sub-100ms feedback scaled to event significance, evolves over time, mode-free or mode-visible, learnable without help); 5-6 = 4-5 rows pass (works but generic, e.g. uniform feedback or trigger lacks distinct states); <=3 = 2 or fewer rows pass (missing feedback, invisible triggers, hidden modes). Always state current score, failed diagnostic rows, and the specific fix per row.

## Rules
| ID | Rule (imperative, specific, with numbers) | Source (file › heading) | Where it likely applies in Save2Go |
|---|---|---|---|
| MI-01 | Build every microinteraction as Trigger, Rules, Feedback, Loops & Modes; audit each part. | SKILL.md › Core Principle | all interactive elements |
| MI-02 | A trigger must communicate that it exists, what it does, and what state it is in. | SKILL.md › 1. Triggers | chips, tabs, map controls |
| MI-03 | Match trigger prominence to action importance; high-stakes actions get prominent triggers. | SKILL.md › 1. Triggers | delete trip, re-plan, share |
| MI-04 | Pair invisible triggers (gestures, shake, proximity) with a visible alternative. | SKILL.md › 1. Triggers | swipe on spot rows, sheet drag, long-press |
| MI-05 | Make trigger states (default, hover, active, disabled, loading) visually distinct. | SKILL.md › 1. Triggers | filter chips, buttons, tabs |
| MI-06 | Never hide critical triggers behind gestures without a visible fallback. | SKILL.md › 1. Triggers | sheet dismiss, day reorder |
| MI-07 | Define the goal first, then derive rules; match mental models and platform conventions. | SKILL.md › 2. Rules | planner flows, sheets |
| MI-08 | Constrain inputs to prevent errors (character limits, ranges, formats). | SKILL.md › 2. Rules | trip dates, currency amount |
| MI-09 | Handle edge cases explicitly: zero, maximum, repeated triggers, interruption. | SKILL.md › 2. Rules | rapid save taps, offline, empty trip |
| MI-10 | Keep rules transparent; never make unsubscribe/undo harder than the opposite action. | SKILL.md › 2. Rules | undo, sync, unsave |
| MI-11 | Give direct-manipulation feedback in under 100ms. | SKILL.md › 3. Feedback | taps on chips, tabs, markers |
| MI-12 | Use the least noticeable feedback that still communicates; animate the existing element rather than adding a toast. | SKILL.md › 3. Feedback | save heart/bookmark, chip selection |
| MI-13 | Scale feedback to event significance: small action small feedback, big result big feedback. | SKILL.md › 3. Feedback | save vs delete trip vs re-plan |
| MI-14 | Visual feedback is primary; audio/haptic are supplementary, never the only channel. | SKILL.md › 3. Feedback | haptics on iPhone/Android |
| MI-15 | Progress indicators reduce perceived wait; keep them honest, no fake progress bars or countdowns. | SKILL.md › 3. Feedback | AI search, forecast loading |
| MI-16 | Show contextual errors near the source (red border plus specific text). | SKILL.md › 3. Feedback | form fields, inline errors |
| MI-17 | Open loops run until stopped; closed loops end; long loops change behavior over time. | SKILL.md › 4. Loops and Modes | offline sync, hints, auto-refresh |
| MI-18 | Strip scaffolding as users show mastery (first 3 sessions show a hint, then stop). | SKILL.md › 4. Loops and Modes | onboarding hints, swipe hints |
| MI-19 | Minimize modes (they violate same action, same result) and make the current mode highly visible. | SKILL.md › 4. Loops and Modes | itinerary edit/reorder mode, stargazing planner |
| MI-20 | Never adapt loops to ramp up notifications or make opt-outs harder. | SKILL.md › 4. Loops and Modes | notifications, install prompt |
| MI-21 | Have 1-2 signature moments on frequent visible actions; apply the removal test; functional first. | SKILL.md › 5. Signature Moments | save-spot, tonight's sky |
| MI-22 | Never block input or the next step behind a non-skippable celebration animation. | SKILL.md › 5. Signature Moments | trip completion, share success |
| MI-23 | If a microinteraction needs instructions, it is too complex; use smart defaults and collapse steps into one action. | SKILL.md › 6. Reducing and Simplifying | planner, filters, search |
| MI-24 | Smart defaults must serve the user; never pre-check opt-ins, paid add-ons, data sharing. | SKILL.md › 6. Reducing and Simplifying | share, analytics, location |
| MI-25 | Give every interactive element an immediate visual state change. | SKILL.md › Common Mistakes | all tappables |
| MI-26 | Reserve rich animation for infrequent high-impact moments; do not slow frequent actions. | SKILL.md › Common Mistakes | tab switches, chip taps |
| MI-27 | Map every state: empty, loading, partial, full, error, disabled. | SKILL.md › Common Mistakes | each sheet, list, map layer |
| MI-28 | Use deterministic progress or an indeterminate spinner when unknown; never fake. | SKILL.md › Common Mistakes | AI search, planner generation |
| MI-29 | Use the smallest feedback that communicates; not every action needs a toast, sound, or animation. | SKILL.md › Common Mistakes | save/unsave, filter toggles |
| MI-30 | Provide progressive reduction for returning users (day 1 vs day 100). | SKILL.md › Common Mistakes | tips, empty-state coaching |
| MI-31 | Every rule answers: what first, sequence, what user can do/not do during, boundaries, end, failure. | references/rules-and-state.md › What Rules Define | each flow |
| MI-32 | Define six core states: Idle, Active, Success, Error, Partial, Disabled; each with indicator and allowed user actions. | references/rules-and-state.md › Core States of a Microinteraction | sheets, buttons, sync |
| MI-33 | Map every state transition (idle>active>success/error>idle; cancel; retry). | references/rules-and-state.md › State Transition Map | sync, AI search |
| MI-34 | Choose persistence deliberately: ephemeral, session, persistent, synced. | references/rules-and-state.md › State Persistence | filters, selected day, saved spots, offline |
| MI-35 | Prefer constraints that prevent: date picker over error after typing; grey out past dates; show size limit upfront. | references/rules-and-state.md › Implementing Constraints Gracefully | trip date picker |
| MI-36 | On error: preserve work, human language, show next to the field, offer a path forward. | references/rules-and-state.md › Error State Principles | forms, search |
| MI-37 | Validate format on blur; validate cross-field on submit. | references/rules-and-state.md › Error State Principles | trip name, dates |
| MI-38 | Display format errors inline below the field; system errors as banner/modal with retry; permission errors disable trigger or explain. | references/rules-and-state.md › Error State Taxonomy | location permission, API failure |
| MI-39 | Offer recovery patterns: inline correction, undo, retry, suggestion, fallback, graceful degradation ("3 of 5 uploaded. Retry remaining?"). | references/rules-and-state.md › Error Recovery Patterns | sync, import, AI search |
| MI-40 | Zero value reads "No notifications", not "Notifications (0)"; empty state has a CTA. | references/rules-and-state.md › Essential Edge Cases to Design For | Saved Spots empty, badge counts |
| MI-41 | Debounce rapid repeat triggers and disable the trigger during processing. | references/rules-and-state.md › Essential Edge Cases to Design For | save, re-plan, share |
| MI-42 | Offline: queue the action and say "Will send when online"; slow connection: show progress and allow cancel; interruption: save or warn. | references/rules-and-state.md › Essential Edge Cases to Design For | offline sync, PWA backgrounding |
| MI-43 | Announce state changes via aria-live; all triggers keyboard-operable. | references/rules-and-state.md › Essential Edge Cases to Design For | snackbars, sheets |
| MI-44 | Test boundaries 0, 1, max-1, max, max+1; empty/full; instant, 3s, 30s delay; interruption; 10 rapid repeats; slowest device and smallest screen. | references/rules-and-state.md › Edge Case Testing Methodology | QA plan, small iPhone |
| MI-45 | Prevent double submission (disable on first tap), invalid data, conflicting selections (depart after arrive), accidental mode entry (needs deliberate action, not hover). | references/rules-and-state.md › Actions to Prevent | planner times, share |
| MI-46 | Manual triggers: touch targets 44x44 pt (Apple) or 48x48 dp (Material); desktop 24x24 px. | references/trigger-design.md › Manual Trigger Design Principles | all tappables, chips, map FABs |
| MI-47 | Label triggers with outcome verbs ("Save", "Send", "Delete"), not "Submit"/"OK"/"Continue". | references/trigger-design.md › Manual Trigger Design Principles | sheet buttons |
| MI-48 | Place triggers by convention: primary bottom-right (mobile), cancel/back top-left, destructive at bottom of menu separated and red, search at top. | references/trigger-design.md › Manual Trigger Design Principles | header, sheet footers |
| MI-49 | Discoverability tiers: always visible (primary), on hover/focus (secondary), on gesture (tertiary), keyboard shortcut (expert). | references/trigger-design.md › Manual Trigger Design Principles | row actions, swipe |
| MI-50 | System triggers must be relevant, not frequent; every needless notification erodes trust. | references/trigger-design.md › System Trigger Design Principles | alerts, weather/sky notices |
| MI-51 | Provide five trigger states: default, hover (desktop), active (scale down ~2%, color deepens), disabled (40% opacity), loading (spinner replaces label). | references/trigger-design.md › The Five Essential Trigger States | buttons, chips |
| MI-52 | Add Focus (2px outline), Selected/On, Error, Success (checkmark ~1.5s) states for complex triggers. | references/trigger-design.md › Additional States for Complex Triggers | toggles, chips, forms |
| MI-53 | State transition timing: hover instant-50ms ease-out; press instant; loading instant; loading>success/error 200-400ms ease-in-out; to disabled 150ms. | references/trigger-design.md › State Transition Timing | button states |
| MI-54 | Invisible triggers only as shortcuts, power-user acceleration, platform-standard gestures; never sole access, first-time critical path, or destructive. | references/trigger-design.md › When Invisible Triggers Are Appropriate | swipe-delete, long-press |
| MI-55 | Teach invisible triggers: one-time coaching, partial reveal (peek of red delete), contextual hint when stuck, progressive discovery. | references/trigger-design.md › Making Invisible Triggers Learnable | swipe rows, bottom sheet |
| MI-56 | Primary actions in the mobile thumb zone (bottom third); larger triggers for primary; group related triggers. | references/trigger-design.md › Fitts's Law Application | bottom tabs, FABs, sheet actions |
| MI-57 | Trigger audit: first-time user finds it in 5s; reachable one-handed (bottom two-thirds); activation during loading disabled or queued; double-tap safe. | references/trigger-design.md › Trigger Audit Checklist | review checklist |
| MI-58 | Feedback tiers by significance: micro instant; minor 100-300ms; medium visual + label 1-3s; major 3-5s user-dismissable with undo; critical persistent until acknowledged. | references/feedback-patterns.md › The Feedback Hierarchy | save, delete, errors |
| MI-59 | Animation durations: button press 50-100ms ease-out (scale 0.97); toggle 150-250ms ease-in-out; expand/collapse 200-300ms; fade 150-300ms; slide in/out sheets 200-400ms ease-out in/ease-in out; skeleton crossfade 200-400ms; checkmark draw 300-500ms; shake 300-500ms. | references/feedback-patterns.md › Animations | bottom sheets, chips, snackbars |
| MI-60 | Every animation must communicate something; if you cannot say what, remove it. | references/feedback-patterns.md › Animation Principles for Microinteractions | map/sheet animations |
| MI-61 | Animations must be interruptible; never make users wait for one to finish. | references/feedback-patterns.md › Animation Principles for Microinteractions | sheet open/close, tab switch |
| MI-62 | Use a small consistent set of durations (100, 200, 300, 500ms); ease-out entering, ease-in leaving, ease-in-out for state change. | references/feedback-patterns.md › Animation Principles for Microinteractions | CSS transition tokens |
| MI-63 | Pick loading indicator by time: <0.3s none; 0.3-1s subtle inline spinner; 1-5s skeleton/spinner; 5-30s determinate bar; 30s+ bar plus percentage plus estimate. | references/feedback-patterns.md › Progress Indicator Selection Guide | weather, sky, AI search, sync |
| MI-64 | Use determinate bar when duration known (time remaining if >10s); indeterminate spinner when <10s unknown; skeleton when layout known; inline spinner inside the triggering button. | references/feedback-patterns.md › Progress Indicators | AI search button, sheets |
| MI-65 | Haptics: light for toggle/selection, medium for confirm/button, heavy for warnings; always paired with visual; respect system settings; use sparingly. | references/feedback-patterns.md › Haptic Design Rules | navigator.vibrate on Android, none on iOS Safari |
| MI-66 | Perception thresholds: 0-100ms instant; 100-300ms transition/inline spinner; 300ms-1s loading indicator; 1-5s spinner/skeleton; 5-10s progress bar; 10-30s plus percentage; 30s+ allow backgrounding. | references/feedback-patterns.md › Perception Thresholds | all async calls |
| MI-67 | Optimistic UI only if >99% success, reversible, low-stakes; revert with error on failure; not for payments/deletion. | references/feedback-patterns.md › Optimistic UI Pattern | save spot, reorder, offline queue |
| MI-68 | Layer feedback: immediate (0-100ms), status (100ms-3s), result, detail on demand; errors as summary, explanation, resolution, technical detail expandable. | references/feedback-patterns.md › Progressive Error Disclosure | sync errors, API errors |
| MI-69 | Reserve toasts for actions the user may want to undo; consolidate repeats ("4 files uploaded"); batch minor events. | references/feedback-patterns.md › Feedback Reduction Strategies | undo snackbars, bulk add |
| MI-70 | Assign every event to a feedback tier: 1 high (persistent, multi-signal), 2 medium (toast/inline), 3 low (visual state only). | references/feedback-patterns.md › Feedback Reduction Strategies | feedback tier table for app |
| MI-71 | Feedback accessibility: aria-live polite for status, assertive for errors; 3:1 contrast for state changes; respect prefers-reduced-motion; never audio-only; role="status" on loaders; role="progressbar" with aria-valuenow/min/max. | references/feedback-patterns.md › Accessibility Requirements | snackbars, loaders, map animation |
| MI-72 | Success feedback is brief and non-blocking; animations under 500ms; operations >300ms get an indicator; >10s get a progress bar. | references/feedback-patterns.md › Feedback Design Checklist | all |
| MI-73 | Open loops: auto-save every ~30s not every second; poll every 60s not 1s; show loop status ("Last saved: 2 min ago"); allow stop/adjust; skip a failed cycle and warn after 3 failures. | references/loops-modes.md › Designing Open Loops | offline sync, weather refresh |
| MI-74 | Progressive reduction by use count: 1-3 full labels/tooltips; 4-10 tooltips gone; 11-50 hints removed; 50+ icons only/shortcuts. | references/loops-modes.md › Progressive Reduction | coaching marks |
| MI-75 | Long-loop principles: never degrade core function; provide a way back (? icon); track per feature; make adaptation invisible or transparent; test the 100th use. | references/loops-modes.md › Long Loop Design Principles | hints, recents |
| MI-76 | Adaptive loops: smart defaults, frequency adjustment (ignored 5 times, send fewer), search suggestions from past searches. | references/loops-modes.md › Adaptive Long Loops | AI search recents, defaults |
| MI-77 | Modes cause mode error, confusion, amnesia, inconsistency; justify them only for physical constraints, separation of concerns, safety, complexity. | references/loops-modes.md › Why Modes Are Dangerous | edit/reorder modes |
| MI-78 | Make the current mode unmistakable (tint, persistent banner, label, tool indicator); entry deliberate; always-visible escape ("Done"). | references/loops-modes.md › Mode Design Guidelines | itinerary edit mode, day re-plan |
| MI-79 | Mode count: 1 ideal, 2 acceptable, 3 reconsider, 4+ redesign. | references/loops-modes.md › Mode Design Guidelines | modes across app |
| MI-80 | Prevent mode errors: spring-loaded modes, mode-entry confirmation (banner ~2s), preemptive warning, or replace with inline editing. | references/loops-modes.md › Prevention Strategies | edit mode alternatives |
| MI-81 | Toggle: animate immediately; thumb and track 150-200ms ease-in-out; role="switch" with aria-checked; Space toggles; 44x44pt target; debounce rapid toggling 500ms; revert on server failure with inline error ~3s. | references/case-studies.md › Case Study 2: Toggle / Switch | layer toggles, settings switches |
| MI-82 | Pull-to-refresh: only at top; threshold 60-80pt; snap back if released early; min spinner 500ms; ignore if last refresh <5s; web needs `overscroll-behavior: contain`; keep a visible refresh button fallback. | references/case-studies.md › Case Study 3: Pull-to-Refresh | Saved Spots list, weather sheet |
| MI-83 | Loading: skeleton shows within 100ms, matches final layout, pulse opacity 0.3-0.6 over 1.5s, crossfade 200ms, never for cached content. | references/case-studies.md › Skeleton Screen Design | sheets, spot lists |
| MI-84 | Toast rules: consistent position (bottom-center mobile), max 3 visible, auto-dismiss 5-8s info, persist for errors; slide in 300ms ease-out, out 200ms ease-in; must not cover critical UI; Undo available for entire display. | references/case-studies.md › The Four Parts | undo snackbars over tab bar |
| MI-85 | Toast types: success 5s; info 5s; warning 8s; error persists with Retry/Dismiss; Undo 8s with Undo primary. | references/case-studies.md › Case Study 5: Notifications (Toast / Snackbar) | snackbar durations |
| MI-86 | Toast layout: width min 288 max 568 (mobile full-width minus margins); height 48-112px; padding 16px/12px; radius 8px; 16px from edge; z-index above content below modals. | references/case-studies.md › Toast Layout Specification | snackbar CSS |
| MI-87 | Toast accessibility: role="status" aria-live polite (info/success); role="alert" assertive (errors); do not steal focus; pause timer on hover/focus; reduced motion = 200ms fade. | references/case-studies.md › Accessibility | snackbars |
| MI-88 | Toast edge cases: accept Undo within the window even if fade has started; reposition if covering primary action; truncate at 2 lines with "Show more"; queue Undo locally if offline. | references/case-studies.md › Edge Cases | undo while offline, over bottom tabs |
| MI-89 | Signature moment criteria: memorable, frequent, distinctive, functional, brand-aligned, effortless; place them at loading, success, first action, empty states, primary action; avoid in settings, forms, admin, error recovery. | references/signature-moments.md › Signature Moment Criteria | stargazing/sky moment |
| MI-90 | Limit to 2-3 signature moments; test at 1st, 10th, 100th use; early MVP invests near zero. | references/signature-moments.md › Signature Moment Pitfalls | polish budget |

## Templates & checklists (verbatim structure, condensed wording)
- Four-part case study template (case-studies.md › The Four Parts): Trigger (manual/keyboard/system) > Rules (numbered sequence) > Feedback (state table: visual, copy, duration) > Loops & Modes > Edge cases > Implementation notes per platform.
- State Design Checklist (rules-and-state.md › State Design Checklist): all states defined; user can tell state; transitions mapped; what is NOT allowed defined; constraints prevent not punish; human-readable errors; input preserved; edge cases tested (empty, max, rapid, offline, interrupted); persistence appropriate; screen reader perceives state change.
- Trigger Audit Checklist (trigger-design.md › Trigger Audit Checklist): Discoverability (found in 5s, verb label, looks interactive, size 44pt/24px); State communication (five states distinct, disabled explains why, loading shows activity, success/error visible long enough); Placement (convention, primary most prominent, grouped, one-hand reachable); Edge cases (double tap, activate during loading, slow connection, navigate away).
- Invisible Trigger Checklist (trigger-design.md › Invisible Trigger Checklist): visible alternative; platform-convention gesture; first-time coaching; reliable (no accidental fires); undoable.
- Feedback Design Checklist (feedback-patterns.md › Feedback Design Checklist): immediate visual feedback; proportional; >300ms indicator; >10s progress bar; errors explain and fix; success brief non-blocking; animations <500ms and interruptible; audio optional/off by default; haptics match system settings; accessible channels.
- Feedback Accessibility Checklist (feedback-patterns.md › Accessibility Requirements): no color alone; assertive for errors; polite for success; prefers-reduced-motion; audio has visual equivalent; visible focus; loading label role="status"; progressbar attributes.
- Loop and Mode Checklist (loops-modes.md › Loop and Mode Checklist): loops (open/closed right choice; stop/adjust; closed shows progress; long loop at 1st/10th/100th; progressive reduction; resurface scaffolding; frequency appropriate); modes (necessary?; visible; deliberate entry; always-visible escape; test mode errors; spring-loaded option; 3 or fewer).
- Feedback tier table (feedback-patterns.md › Feedback Reduction Strategies): Tier 1 persistent multi-signal (errors, destructive confirm, payment); Tier 2 toast/inline (save, status, minor warning); Tier 3 visual state only (hover, focus, toggle).
- Signature Moment Audit (signature-moments.md › Signature Moment Audit): 1-3 defining moments; on frequent visible interactions; functional first; brand match; tested at 1/10/100; accessible; removal test; maintained.
- Signature candidate matrix (signature-moments.md › Step 1: Identify candidate moments): high frequency + high emotion = prime candidate; high freq + low emotion = polish only; low freq + high emotion = secondary; low/low = standard.
- Would-they-miss-it test (signature-moments.md › The "Would They Miss It" Test): complaint = signature; vague difference = polished detail; no reaction = decoration.
- Edge-case testing methodology (rules-and-state.md › Edge Case Testing Methodology): six steps listed in MI-44.

## Quick diagnostic (verbatim rows)
- Is there a clear, discoverable trigger? | No: users cannot initiate the interaction | Add a visible control or affordance
- Does the trigger show its current state? | No: users cannot tell if it is on, off, or loading | Add distinct visual states for every trigger state
- Are the rules simple and predictable? | No: users are confused by what happened | Simplify rules; match platform conventions
- Is there immediate feedback? | No: users question whether their action worked | Add visual response within 100ms
- Does feedback match the event's significance? | No: small actions feel dramatic, or big results feel trivial | Scale feedback to event importance
- Does the interaction evolve over time? | No: power users still see beginner hints | Add progressive reduction through long loops
- Is the interaction free of unnecessary modes? | No: users perform the wrong action in the wrong mode | Remove modes or make the current mode highly visible
- Could a first-time user figure it out without help? | No: interaction needs explanation | Simplify or add a one-time hint via long loop

## Conflicts / cautions for this app
- Haptics: the skill cites iOS/Android native APIs; in a PWA only `navigator.vibrate` exists and it is unsupported on iOS Safari, so MI-65 is mostly Android-only and must stay optional.
- Hover states (MI-51/MI-53) and "visible on hover" tier (MI-49) do not exist on touch; use the pressed/active state and persistent visibility instead.
- Toast rules (MI-84-MI-88) are written for desktop and mobile generally; Save2Go snackbars at bottom-center must not cover the bottom tab bar or sheet primary actions; the 8s Undo window is a guideline, check against existing durations before changing them.
- Pull-to-refresh (MI-82) conflicts with a Leaflet map (drag pans) and with bottom-sheet drag; apply only to list scroll containers (Saved Spots, Itinerary), at scroll top.
- The skeleton spec uses light gray (#E5E7EB); on the dark V6 theme use a dark-surface equivalent and keep the opacity 0.3-0.6 pulse.
- Progressive reduction (MI-74) needs per-feature counters in localStorage; keep a way to resurface hints (MI-75).
- Signature moments (MI-89/MI-90) are discouraged for forms, settings, admin and error recovery, and for an early-stage product spend near zero; restrict to one or two surfaces such as tonight's sky or save-spot.
- Toggle debounce of 500ms (MI-81) conflicts with the under-100ms feedback rule only if the visual state waits for the debounce; animate immediately and debounce only the network send.
- Optimistic UI (MI-67) fits save/unsave and undoable deletes; avoid for cross-device sync conflicts and re-plan that overwrites data.
