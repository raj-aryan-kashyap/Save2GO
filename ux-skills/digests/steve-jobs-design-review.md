# steve-jobs-design-review — digest
Source: Shelf 3 UI UX skills/steve-jobs-design-review/ · Files read: SKILL.md (261), references/review-protocol.md (170), references/simplicity-and-focus.md (162), references/case-studies.md (123), references/demo-culture.md (159), references/end-to-end-experience.md (139) — all read completely (1,014 lines).
Scoring method: "Goal: 10/10." Count how many of the 7 Quick Diagnostic rows the product passes, then map to 0-10: 7/7 = 10, 6/7 = 9, 5/7 = 7, 4/7 = 6, 3/7 = 4, ≤2/7 ≤ 3. Bands: 9-10 = insanely great, ships; 5-8 = real cuts and fixes required; ≤4 = not done, back to demos. "There is no 'pretty good'"; state the score, the exact rows that failed, and the specific cuts or fixes required to reach 10/10. Verdict is binary: INSANELY GREAT or NOT DONE (score X/10). Diagnostic rows (7): One Thing in one sentence; core value in ≤3 steps; reviewer experienced it cold; working demo on real device; anything removed this cycle; error/empty/edge states match hero-screen quality; team would proudly use it daily and sign it.

## Rules
| ID | Rule (imperative, specific, with numbers) | Source (file › heading) | Where it likely applies in Save2Go |
|---|---|---|---|
| SJ-01 | Start from the customer experience and work backwards to technology; review what the user sees, feels and accomplishes, not the feature list. | SKILL.md › Core Principle | whole-app review |
| SJ-02 | State the One Thing the product must do in one sentence; if it needs "and also", it is two things — cut what does not serve it. | SKILL.md › Quick Diagnostic | app promise: save spots and plan trips |
| SJ-03 | Explain each screen in one sentence; if you cannot, it is two screens or none. | SKILL.md › 1. Simplicity Is the Ultimate Sophistication | each bottom sheet, Itinerary tab |
| SJ-04 | A new user must reach core value in 3 steps or fewer; count every click, field, screen, decision and wait as a step. | references/simplicity-and-focus.md › Steps-to-value: the core metric | first save of a spot, first itinerary |
| SJ-05 | Reduce steps in preference order: remove the step, make it a default, defer until after first value, combine with another; reordering is cosmetic. | references/simplicity-and-focus.md › Steps-to-value: the core metric | planner setup, signup |
| SJ-06 | Define "value" as the thing the user came for (spot saved, day planned), not "dashboard viewed". | references/simplicity-and-focus.md › Steps-to-value: the core metric | Map tab entry, trip planner |
| SJ-07 | One primary button per screen; remove elements until the screen states one intent. | SKILL.md › 1. Simplicity Is the Ultimate Sophistication | sheets, spot peek card |
| SJ-08 | Element census: list every visible/interactive element; cut those serving no intent, move those serving a different intent. | references/simplicity-and-focus.md › The simplicity audit | map overlay chips, header, right rail |
| SJ-09 | Treat every tooltip, tutorial, coachmark or docs link as an apology for a design decision; defer or remove. | references/simplicity-and-focus.md › The simplicity audit | onboarding hints, gesture hints |
| SJ-10 | Deletion pass: if removing an element breaks nothing, cut it; if only a 2% edge case, consider cutting and solving elsewhere; only "core promise breaks" earns a place. | references/simplicity-and-focus.md › The simplicity audit | filter chips, sheet actions |
| SJ-11 | Best subtraction removes the need, not the control (iPod no on/off switch). | references/simplicity-and-focus.md › The simplicity audit | auto sync instead of Sync button |
| SJ-12 | Prefer one good default over a setting; every setting is a decision the team failed to make; keep settings only where contexts truly diverge (timezone, language, accessibility). | references/simplicity-and-focus.md › The defaults discipline | Settings sheet, units, planner options |
| SJ-13 | Ask which settings you would remove if forced to defend each one, and what is right for 95% of users. | references/simplicity-and-focus.md › The defaults discipline | Settings sheet |
| SJ-14 | Replace options with opinionated defaults (auto-save always on, no toggle). | SKILL.md › 1. Simplicity Is the Ultimate Sophistication | offline sync, save behaviour |
| SJ-15 | Defer questions that can be answered with a default; aim for value before account where legally possible. | references/simplicity-and-focus.md › Applying subtraction to common surfaces | onboarding, profile prompts |
| SJ-16 | Confirmation dialogs guarding recoverable actions should become undoable actions instead. | references/simplicity-and-focus.md › Steps-to-value: the core metric | undo snackbars replacing confirms |
| SJ-17 | Distinguish deep simplicity (removes need) from surface simplicity (hides controls); audit the 100th use and failure states, not first-run screenshots. | references/simplicity-and-focus.md › Deep simplicity vs. surface simplicity | overflow menus, avatar hub |
| SJ-18 | If navigation needs a "More" overflow, the IA has failed the one-sentence test per section. | references/simplicity-and-focus.md › Applying subtraction to common surfaces | + menu, avatar menu, tab bar |
| SJ-19 | Simple Stick: one message per ad, one idea per slide, one intent per screen, one primary action per view; if a sentence can lose a word, it does. | references/simplicity-and-focus.md › The Simple Stick | all copy, sheets |
| SJ-20 | Simplify by solving complexity for the user, never by burying necessary controls or costs (privacy, cancellation). | SKILL.md › 1. Simplicity Is the Ultimate Sophistication | location/privacy settings, share, data delete |
| SJ-21 | Force-rank priorities and cut everything below #3 ("We can only do three"); items below the line are "not happening", not "later". | references/review-protocol.md › Saying-no rituals | UX backlog prioritisation |
| SJ-22 | Add-requires-kill: any feature added in a cycle must name the feature, option or screen it retires. | references/review-protocol.md › Saying-no rituals | new chips, sheets, menu items |
| SJ-23 | Maintain a no list: things the product deliberately does not do, one-line reasons each; a team that cannot produce one is not focused. | references/simplicity-and-focus.md › The no list | roadmap, backlog scope |
| SJ-24 | Ask "What is this product deliberately bad at?" and "What did we say no to this cycle?"; nothing means yes to mediocrity. | SKILL.md › 2. Focus Means Saying No | backlog review |
| SJ-25 | Every feature must name the customer job it serves or die; roadmap that mirrors a competitor's feature page is not focus. | references/simplicity-and-focus.md › Focus failure modes | competitor parity features |
| SJ-26 | Cap quick wins; reserve majority of capacity for the One Thing. | references/simplicity-and-focus.md › Focus failure modes | backlog mix |
| SJ-27 | Annually review shipped features: % of users touching it in 90 days, cost, and "would we build it today?"; if no, schedule deprecation. | references/simplicity-and-focus.md › Killing shipped features | sky overlay, stargazing planner, currency |
| SJ-28 | Flags and experiments need expiry dates; flags older than two quarters are unmade decisions. | references/simplicity-and-focus.md › Applying subtraction to common surfaces | feature flags in V6 |
| SJ-29 | Two items in one cell of the 2x2 means merge or kill one; item in no cell means kill; empty cell is the roadmap. | references/simplicity-and-focus.md › The 2×2 product matrix | feature mapping (plan/save/explore/share) |
| SJ-30 | Design is how it works: judge flows, speed and failure states, not the mockup's beauty. | SKILL.md › 3. Design Is How It Works | all reviews |
| SJ-31 | Review the slowest moment, not the happy path: cold start, empty state, offline, error recovery. | SKILL.md › 3. Design Is How It Works | cold PWA launch, offline, empty Saved Spots |
| SJ-32 | Set experience budgets in review: first screen under 1 second or it fails; a 2-second wait is a design flaw wherever it lives in the stack. | SKILL.md › 3. Design Is How It Works | PWA launch, map tiles, AI search |
| SJ-33 | Ask "Where does the user wait, and what did we do about it?" and "How does this feel after the 100th use?" | SKILL.md › 3. Design Is How It Works | AI search, re-plan, weather fetch |
| SJ-34 | "It just works" is a design spec: zero configuration, zero manual, zero ceremony. | SKILL.md › 3. Design Is How It Works | sync, location permission |
| SJ-35 | Set numeric experience constraints (three presses, one second, one screen) so they force the design. | references/case-studies.md › The iPod — steps-to-value and the missing switch | tab to action counts |
| SJ-36 | Write the "whiteboard version" (one window, one verb) of each feature and defend every extra element. | references/case-studies.md › iDVD and the Burn button — simplicity as spec | planner sheet, filter sheet |
| SJ-37 | Review the whole journey from discovery to leaving; the worst touchpoint sets perceived quality. | SKILL.md › 4. Own the Whole Experience | install-to-home-screen to share |
| SJ-38 | Score the journey by its minimum, not mean; report weakest touchpoint, score, owner, fix. | references/end-to-end-experience.md › The worst-touchpoint rule | experience scorecard |
| SJ-39 | Build a touchpoint map (touchpoint, owner, designed?, promise consistency, quality vs hero bar); expect a third undesigned. | references/end-to-end-experience.md › The touchpoint map | whole-app audit |
| SJ-40 | First run is your unboxing: design the empty state as the opening scene (show what good looks like, one obvious first action) rather than an empty table. | references/end-to-end-experience.md › Stage 3: First run is your unboxing | empty Saved Spots, empty Itinerary |
| SJ-41 | Pre-populate with a sample or import so the user starts inside value; first run offers exactly one suggested action, not a tour of eight features. | references/end-to-end-experience.md › Stage 3: First run is your unboxing | first launch, sample trip |
| SJ-42 | Measure time-to-first-win in the cold run and track it like a vital sign. | references/end-to-end-experience.md › Stage 3: First run is your unboxing | first save, first plan |
| SJ-43 | Daily use: design the entry point (notification, bookmark), let the core loop speed up with recents and defaults that learn; hunt repeated paper cuts (dialog confirmed daily, list re-sorted each visit, setting that does not stick). | references/end-to-end-experience.md › Stage 4: Daily use | recent spots, filter persistence |
| SJ-44 | Each error must say what happened, what it means for the user's stuff, what to do next, in human language; "An error occurred (code 500)" fails all three. | references/end-to-end-experience.md › Stage 5: Failure and support | error toasts, AI search fail |
| SJ-45 | Failure must never lose user work; autosave, drafts and retry queues are the floor, not features. | references/end-to-end-experience.md › Stage 5: Failure and support | offline queue, itinerary edits |
| SJ-46 | Status honesty: when degraded, say so in-product before users discover it. | references/end-to-end-experience.md › Stage 5: Failure and support | sync/offline pill, weather API down |
| SJ-47 | Money/trust surfaces (receipts, limits, plan changes) must match product quality; users must be able to predict costs. | references/end-to-end-experience.md › Stage 6: Money surfaces | currency sheet, any paid links |
| SJ-48 | Leaving must be findable and dignified: one or two screens, export user data in usable format, honest about what gets deleted and when. | references/end-to-end-experience.md › Stage 7: Leaving | profile delete, export/share trip |
| SJ-49 | Tone continuity: the voice that sells is the voice that onboards and errors. | references/end-to-end-experience.md › Stage 1: Discovery and promise | microcopy across sheets |
| SJ-50 | Back of the fence: audit empty states, error copy, settings pages, loading screens, emails to hero-screen quality. | SKILL.md › 6. Taste and the Back of the Fence | Settings, Tasks list, dialogs |
| SJ-51 | Read every string aloud; error messages should sound human and specific. | SKILL.md › 6. Taste and the Back of the Fence | all microcopy |
| SJ-52 | Ask "Show me the ugliest screen" and "Where did we use plywood?" — that is the real quality bar. | SKILL.md › 6. Taste and the Back of the Fence | review of weakest sheet |
| SJ-53 | Review against the promise: state what the product claims, test exactly that, the gap is the review (MobileMe pattern). | references/review-protocol.md › The MobileMe pattern: reviewing against the promise | store listing vs app behaviour |
| SJ-54 | Experience the product cold before the meeting: no guided tour, start where a customer starts, real data at realistic scale, note every hesitation, time the path to core value. | references/review-protocol.md › Before the review: experience it cold | review method |
| SJ-55 | Every "oh, that's because..." from the team is a redesign requirement; the customer will not have you standing next to them. | references/review-protocol.md › Step 2: The cold walkthrough | review method |
| SJ-56 | Run the five-step agenda in order (promise 2 min, cold findings 10, principle audit 15–25, cut list 10, verdict 5); 30–60 minutes; context only in step 5. | references/review-protocol.md › The agenda | review process |
| SJ-57 | Force subtraction before fixes: a review ending with only additions made the product worse. | references/review-protocol.md › Step 4: The cut list | backlog enrichment |
| SJ-58 | Fix items must pass the specificity test: what, where, why it fails, fix direction, so a teammate can start without a clarifying question. | references/review-protocol.md › The output format | every backlog item |
| SJ-59 | Banned verdicts: "good enough", "ship and iterate" (without named iteration), "just needs polish", any verdict by vote; one decider. | references/review-protocol.md › Step 5: The verdict | verdict section |
| SJ-60 | Candor: say "this fails", never "you failed"; harsh judgments arrive with reason and fix direction; praise as specific as criticism. | references/review-protocol.md › Candor rules | review tone |
| SJ-61 | Review working artifacts on the target device at target data scale; ban slide-only or screenshot-only reviews. | SKILL.md › 5. Demo or It Doesn't Exist | phone-size verification, real iPhone |
| SJ-62 | Prototype and test the riskiest assumption first; a demo of the easy 80% proves nothing. | references/demo-culture.md › Prototyping the riskiest moment first | AI search latency, offline sync |
| SJ-63 | Demo derby: same brief, working demos only, one winner (no blended compromise). | references/demo-culture.md › The demo derby | competing nav or sheet patterns |
| SJ-64 | Honest demo: declare seams, real data scale, target device, let the reviewer drive, disclose known breakage. | references/demo-culture.md › Honest-demo rules | QA on localhost vs phone |
| SJ-65 | An agent must run the app, drive the flow and screenshot states before verdict; never declare UI done from code alone. | references/demo-culture.md › Demo culture for AI agents | QA and enrichment process |
| SJ-66 | Fidelity must match the decision: motion decisions need animation and latency; hierarchy decisions need real content; "lorem ipsum" fails a density decision. | references/demo-culture.md › What counts as a demo | prototype fidelity |
| SJ-67 | Subtraction may lead users when a real replacement exists (iMac dropped floppy): ask "what is the floppy drive in this UI?" | references/case-studies.md › The original iMac — opinionated subtraction | legacy controls, zoom debug |
| SJ-68 | Open one invisible surface (the "circuit board") every review: logs, API responses, admin tools, copy. | references/case-studies.md › The original Mac's circuit board — back of the fence | error text, offline data layer |
| SJ-69 | Own touchpoints rented to others whose incentives differ (app-store page, third-party checkout, outsourced support). | references/case-studies.md › Apple Stores — owning a touchpoint everyone outsourced | PWA install prompt, external map links |
| SJ-70 | Bad news must have structural power over beautiful work: measurements beat aesthetics (antenna-gate). | references/case-studies.md › Antenna-gate — when the standard meets reality | contrast/target measurements vs dark theme |
| SJ-71 | Import customer-first cold runs, promise tests, binary verdicts, specificity, subtraction; leave behind humiliation and people-grading. | references/case-studies.md › The cautionary side of the legend | review tone |
| SJ-72 | Post-launch (2–4 weeks) re-run the cold walkthrough on the shipped build against the launch promise. | references/review-protocol.md › Review cadence | after each release |

## Templates & checklists (verbatim structure, condensed wording)
- Review output format, mandatory (SKILL.md › 7. Running the Review): 
  `# Design Review: [Product/Feature]` / `**Verdict:** INSANELY GREAT / NOT DONE (score X/10)` / `**The One Thing:**` / `**Keeps its promise?** [yes/no — evidence]` / `**Cut list:**` / `**Fix list:** [ranked, specific, with fix direction]` / `**Back of the fence:**`.
- Extended output (review-protocol.md › The output format) adds: `**Steps to value:** [count, with the step list]`, `**The One Thing:** [verbatim from step 1]`, fix item = what, where, why it fails, fix direction, and `**Next review:** [date + what must be demoable]`.
- Five-step agenda (review-protocol.md › The agenda): 1 State the promise (2 min); 2 Cold walkthrough findings (10); 3 Principle audit (15–25) over simplicity, focus, how it works, whole experience, back of fence; 4 Cut list (10); 5 Verdict (5).
- Principle audit questions (review-protocol.md › Step 3: The principle audit): Simplicity: steps to value, what is not serving the screen's intent, which settings should be defaults, what needs explanation. Focus: does every feature serve the promise, what exists because a stakeholder asked, what if only three things stay. How it works: failure states (offline, error, empty, slow), waits, 100th use, manual needed. Whole experience: email, loading screen, invoice, support, cancellation — who designed each ("nobody" is a finding). Back of the fence: 404s, error toasts, settings, account pages; read copy aloud; sign your name inside?
- Simplicity audit (simplicity-and-focus.md › The simplicity audit): 1 one-sentence test, 2 element census, 3 explanation test, 4 decision count, 5 deletion pass.
- Steps-to-value measurement (simplicity-and-focus.md): define value; count each click/field/screen/decision/wait; record count in review artifact and track across reviews like a performance budget.
- Touchpoint map columns (end-to-end-experience.md › The touchpoint map): Touchpoint / Owner / Designed? / Promise consistency / Quality vs hero bar. End-to-end audit steps (Running the end-to-end audit): map, cold-walk whole journey, grade each vs hero bar, assign owner + fix per below-bar touchpoint, re-run quarterly.
- Demo review mechanics (demo-culture.md › Demo review mechanics): 30 min, standing decider, working artifacts only; author gives one-sentence intent then hands over controls; verdict per demo: pursue / redirect (change X) / kill (one line why); keep demo log (date, demo, verdict, reason).
- Demo derby rules (demo-culture.md › The demo derby): same brief/constraints/deadline; working demos only; one winner (may graft one idea); losing is normal and cheap.
- Installing demo culture (demo-culture.md): one recurring 30-minute slot, name the decider, convert next debate into a derby, start the demo log, add honest-demo rules to "ready for review".
- Review cadence (review-protocol.md › Review cadence): weekly demo review (30 min); milestone review (60 min, full protocol, cold run mandatory); launch readiness (MobileMe pattern + back-of-fence audit); post-launch 2–4 weeks.
- Solo/agent adaptation (review-protocol.md › Adapting the protocol): run all five steps on own work after a break, write the artifact anyway; code review with UI needs running build or recording, verdict gates merge; AI agent follows protocol literally and never softens the verdict.
- Focus failure modes table (simplicity-and-focus.md): stakeholder accretion, competitive checklist, segment greed, quick-win addiction, roadmap as archive, each with a subtraction fix.
- Pattern summary (case-studies.md › Pattern summary for reviewers): line cut = review the catalog before products; iMac = removal can lead users; Mac board = open an invisible surface; iDVD = whiteboard sentence is baseline; iPod = numeric budgets; iPhone keyboard = derbies; Apple Stores = own the touchpoint; MobileMe = run the marketing claims; antenna-gate = bad news needs power.
- Anti-patterns (review-protocol.md › Anti-patterns): guided tour, context first, spec review, consensus verdict, polish verdict, effort empathy, fear theater.

## Quick diagnostic (verbatim rows)
| Question | If No | Action |
|---|---|---|
| Can you state the One Thing this product must do in one sentence? | No focus — everything is the priority | Write it; cut what doesn't serve it |
| Does a new user reach core value in ≤3 steps? | Complexity is unconquered | Map steps-to-value; remove, don't reorder |
| Did the reviewer experience it cold, as a customer? | You reviewed the team's story, not the product | Use it before the meeting, no walkthrough |
| Is there a working demo on the real device? | You're approving an imagined product | Reschedule until there's a demo |
| Was anything removed this cycle? | Roadmap is accreting, not focusing | Add a cut list to every review |
| Do error, empty, and edge states match hero-screen quality? | Back of the fence is plywood | Audit and fix unseen surfaces |
| Would the team proudly use it daily and sign it? | The bar is "acceptable", not "insanely great" | Hold the binary verdict until pride is real |

Score map: 7/7 = 10, 6/7 = 9, 5/7 = 7, 4/7 = 6, 3/7 = 4, ≤2/7 ≤ 3.

## Conflicts / cautions for this app
- Source is business/product-strategy flavoured (SKUs, pricing tiers, invoices, cancellation, Apple Stores); for a free travel PWA map these to: tabs/features as the "catalog", share/export/delete-account as "leaving", currency/weather sheets as trust surfaces. Do not invent billing findings.
- "Kill for every add" and the no-list pressure conflict with any backlog-enrichment task that is by nature additive; apply it by pairing each added item with a cut or deferral and listing a cut list in the verdict.
- "Value before account" / one-sentence screens may collide with the app's multi-feature scope (weather, sky, stargazing planner, currency); the skill would ask whether each of those serves the One Thing (save spots and plan a trip) or should be demoted/cut.
- The skill demands 10/10 or NOT DONE, with banned "good enough" verdicts; in a backlog context this should be a verdict per area with a ranked fix list, not an overall pass.
- Demo-or-nothing: a code-only review cannot give a verdict; findings must be verified on a running build at phone size, otherwise label as "unverified".
- Cultural caution: Jobs-style harshness (humiliation, people grading) is explicitly not to be imported; keep verdicts about the work.
- "Settings as defect backlog" and "no dark mode until core is 10/10" are examples, not rules; do not suggest removing the V6 dark theme on that basis.
- Some quoted anecdotes are flagged by the source as embellished (fish tank); do not cite as fact.
