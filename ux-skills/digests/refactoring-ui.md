# refactoring-ui — digest
Source: Shelf 3 UI UX skills/refactoring-ui/ · Files read: SKILL.md (251), references/accessibility-depth.md (518), references/advanced-patterns.md (472), references/animation-microinteractions.md (442), references/data-visualization.md (488), references/theming-dark-mode.md (461) — all read completely.
Scoring method: "Goal: 10/10." Count satisfied rows of the Quick Diagnostic (8 yes/no checks): `score = round(satisfied / 8 × 10)`. Bands: 10 = all 8 pass (hierarchy reads blurred and in grayscale, every value on a scale); 9 = exactly 1 gap (usually weak hierarchy or thin white space); 6-8 = 2-3 gaps; <=5 = 4+ gaps (arbitrary spacing, color doing the work hierarchy should, or failing contrast). Always state the current score and the specific diagnostic rows to fix to reach 10/10.
Diagnostic rows (8): blur test; grayscale; white space; labels vs values; spacing scale; text width; contrast; shadows vs elevation (verbatim rows below).

## Rules
| ID | Rule (imperative, specific, with numbers) | Source (file › heading) | Where it likely applies in Save2Go |
|---|---|---|---|
| RUI-01 | Design in grayscale first; add color last, so hierarchy comes from spacing, contrast and type. | SKILL.md › Core Principle | V6 theme review, violet accent use |
| RUI-02 | Start with too much white space, then remove; "you'll almost never remove enough". | SKILL.md › 2. Spacing & Sizing | dense sheets, chip row, itinerary |
| RUI-03 | Hierarchy has three levers (size, weight, color); primary = large OR bold OR dark, not all three. | SKILL.md › 1. Visual Hierarchy | spot cards, agenda rows |
| RUI-04 | Reserve "all three levers" for the single most important element on screen. | SKILL.md › 1. Visual Hierarchy | sheet title, current-day header |
| RUI-05 | De-emphasize labels, table headers and metadata: smaller, lighter, or uppercase-small. | SKILL.md › 1. Visual Hierarchy | weather labels, currency, spot meta |
| RUI-06 | Dashboard metrics: key number large, context small ("vs last month"). | SKILL.md › 1. Visual Hierarchy | weather temp, currency rate, sky score |
| RUI-07 | Muted secondary button often beats screaming red for routine destructive actions. | SKILL.md › 1. Visual Hierarchy | delete spot, clear itinerary |
| RUI-08 | Button hierarchy: primary filled, secondary outlined/muted, tertiary text only; one primary per view. | references/advanced-patterns.md › Button Hierarchy | sheet footers, planner re-plan/share |
| RUI-09 | Danger: red but not screaming; bg-red-600 for the confirm button, text-red-600 for the trigger. | references/advanced-patterns.md › Button Hierarchy | destructive confirm dialogs |
| RUI-10 | Don't use hierarchy tricks to hide pricing, terms or cancellation options. | SKILL.md › 1. Visual Hierarchy | currency fees, offline sync notice |
| RUI-11 | Spacing scale only: 4, 8, 16, 24, 32, 48, 64px; no arbitrary values (13, 17, 23). | SKILL.md › 2. Spacing & Sizing | all CSS spacing tokens |
| RUI-12 | Spacing between groups must exceed spacing within groups. | SKILL.md › 2. Spacing & Sizing | itinerary day groups, settings sections |
| RUI-13 | Icon+label gap 4px (tight); card sections 24px; major page sections 48-64px; gap-2 related, gap-6 sections. | SKILL.md › 2. Spacing & Sizing | chips, cards, sheet sections |
| RUI-14 | Constrain widths: text 45-75 chars (max-w-prose 65ch), forms 300-500px; full width is almost never right. | SKILL.md › 2. Spacing & Sizing | desktop/tablet view, sheet text |
| RUI-15 | Type scale: 12, 14, 16, 18, 20, 24, 30, 36px (~1.2 modular). | SKILL.md › 3. Typography | type tokens |
| RUI-16 | Heading line-height 1.0-1.25; body 1.5-1.75; wider text needs more line height. | SKILL.md › 3. Typography | titles, notes, descriptions |
| RUI-17 | Body 16px, line-height 1.75; captions/labels 12-14px, line-height 1.5, medium gray; hero 36px/1.1 bold. | SKILL.md › 3. Typography | body, captions, big temp |
| RUI-18 | Avoid weights below 400 for body; use 600-700 for emphasis, not everything. | SKILL.md › 3. Typography | text weights in dark theme |
| RUI-19 | Max two font families (or one family with weight variation). | SKILL.md › 3. Typography | font stack |
| RUI-20 | Each color needs 5-9 shades (50-900) from near-white to near-black; darkest not pure black (#111827 not #000). | SKILL.md › 4. Color | accent violet ramp, grays |
| RUI-21 | Tint grays (cool UI blue like #64748b; warm yellow/brown like #78716c); pure grays look lifeless. | SKILL.md › 4. Color | dark neutral palette |
| RUI-22 | HSL: lighter = raise lightness, lower saturation, hue toward 60; darker = reverse, hue toward 0/240. | SKILL.md › 4. Color | deriving hover/pressed shades |
| RUI-23 | Contrast: 4.5:1 body, 3:1 large (18px+); use #374151 (gray-700) on white, not lighter grays. | SKILL.md › 4. Color | muted text over dark/map |
| RUI-24 | Text colors in three levels: dark gray-900, medium gray-600, light gray-400. | SKILL.md › 4. Color | text-1/2/3 tokens |
| RUI-25 | Semantic colors (success/warning/error) each get a shade range. | SKILL.md › 4. Color | status chips, sync state |
| RUI-26 | Limit to max 3 accent colors per interface; avoid low-saturation colors for important actions. | references/advanced-patterns.md › Avoid | violet + map category colors |
| RUI-27 | Avoid red for non-destructive primary buttons and green for errors (colorblind). | references/advanced-patterns.md › Avoid | marker colors, error states |
| RUI-28 | Shadow scale: sm 0 1px 2px .05; md 0 4px 6px .1; lg 0 10px 15px .1; xl 0 20px 25px .15 (rgba black). | SKILL.md › 5. Depth & Shadows | cards, sheets, FAB |
| RUI-29 | Shadow = elevation: buttons sm, dropdowns lg, modals xl; don't make everything float. | SKILL.md › 5. Depth & Shadows | sheets vs chips vs popovers |
| RUI-30 | Good shadows have two parts: tight dark one plus larger soft one; shadow color transparent dark, never opaque gray. | SKILL.md › 5. Depth & Shadows | FAB, peek sheet |
| RUI-31 | Depth without shadows: lighter top border + darker bottom border, subtle gradients, overlap. | SKILL.md › 5. Depth & Shadows | dark cards |
| RUI-32 | Icons: sized per context (w-4 inline, w-6 nav, w-8 feature); one set with consistent stroke. | SKILL.md › 6. Images & Icons | tab icons, rail icons |
| RUI-33 | Icon pairing: 12-14px text with 16px icon; 16px with 20px; 18-20px with 24px; gap 8px. | references/advanced-patterns.md › Sizing | chips with icons, list rows |
| RUI-34 | Skip icons on buttons with clear text; no decorative-only icons. | references/advanced-patterns.md › When NOT to Use Icons | CTA buttons |
| RUI-35 | Never stretch images: object-fit cover with fixed aspect-ratio. | SKILL.md › 6. Images & Icons | spot photos, thumbnails |
| RUI-36 | Text over images needs overlay: gradient from-black/60 (or /80) to transparent; or text-shadow 0 2px 4px .5. | references/advanced-patterns.md › Background Images | spot hero cards, sky legend over map |
| RUI-37 | Avatars: fallback initials, consistent size (32 list, 48 card, 96 profile), round for people. | references/advanced-patterns.md › User Avatars | avatar button, profile sheet |
| RUI-38 | Empty states: illustration/icon, explanation, primary action; not just "No items". | references/advanced-patterns.md › Empty States | empty Saved Spots, empty itinerary |
| RUI-39 | Left-align by default; center only short headlines, heroes, single-action CTAs, empty states. | SKILL.md › 7. Layout & Composition | sheet content alignment |
| RUI-40 | Vary treatment in lists: feature some items, minimize others. | SKILL.md › 7. Layout & Composition | itinerary day agenda, spot lists |
| RUI-41 | Cards needn't contain everything; let images bleed with overflow-hidden. | SKILL.md › 7. Layout & Composition | spot cards |
| RUI-42 | Inputs: width matches content (ZIP ~100px, phone ~200px, email full or ~400px). | references/advanced-patterns.md › Input Sizing | planner fields, currency amount |
| RUI-43 | Never use a placeholder as the only label; use placeholders for format hints/examples. | references/advanced-patterns.md › Placeholder vs. Label | AI search, trip name fields |
| RUI-44 | Input states: default border-gray-300; focus border-blue-500 + ring-2; error red + ring; disabled bg-gray-100; success sparingly. | references/advanced-patterns.md › Input States | form fields in sheets |
| RUI-45 | Forms: one column; two columns only for related fields; labels above inputs on mobile. | references/advanced-patterns.md › Form Layout | planner form, staying-at field |
| RUI-46 | Every interactive element has hover/pressed/focus/loading states; pressed darker than hover, scale-95 to 0.97, reduced shadow. | references/advanced-patterns.md › Interaction States | buttons, chips, rows |
| RUI-47 | Loading state: disable interaction, show spinner/skeleton, keep layout size to prevent shift. | references/advanced-patterns.md › Interaction States | AI search, weather fetch |
| RUI-48 | Border radius: pick one system (soft: 4/8/12/16/full); inner radius = outer radius minus padding; small elements smaller radius. | references/advanced-patterns.md › Rules | sheets, chips, cards |
| RUI-49 | Truncate nav items, fixed-width table cells, card titles (reveal on hover); never body text, important info, search results, error messages. | references/advanced-patterns.md › When NOT to Truncate | spot names, search results |
| RUI-50 | Mobile-first: stack on mobile, 44px minimum touch targets, full-width inputs on mobile; breakpoints sm 640, md 768, lg 1024. | references/advanced-patterns.md › Mobile-First Principles | responsive layout |
| RUI-51 | Modal sizing: confirm 400-500px, form 500-600px, content 600-800px with 70-80vh max. | references/advanced-patterns.md › Modal Sizing | dialogs, sheets on tablet |
| RUI-52 | Menus: min-width 180px, max-height 300px scroll, radius 8px, item padding 8px 12px, dividers 4px margin; destructive red. | references/advanced-patterns.md › Menu Styling | avatar menu, sort menu |
| RUI-53 | Tabs: underline or pill; horizontal scroll on mobile if many; clear active state. | references/advanced-patterns.md › Tabs | Today/Tonight's sky toggle, filter chips |
| RUI-54 | Animate only for purpose: feedback, orientation, focus, teaching, continuity, delight (sparingly). | references/animation-microinteractions.md › Valid Reasons to Animate | all motion |
| RUI-55 | Durations: micro 100-150ms; simple 150-250ms; complex (modal/nav) 250-350ms; entrances 200-400ms; decorative 300-500ms. | references/animation-microinteractions.md › Duration Guidelines | chips, sheet open, FAB radial |
| RUI-56 | ~200ms is the default; under 100ms imperceptible, over 400ms sluggish (loaders excepted). | references/animation-microinteractions.md › The 200ms Rule | sheet transitions |
| RUI-57 | Distance scale: 8-16px 100-150ms; 50-100px 150-250ms; full screen 250-350ms. | references/animation-microinteractions.md › Duration by Distance | bottom sheet travel |
| RUI-58 | Easing: ease-out for entrances, ease-in for exits (exit faster, e.g. 150ms vs 200ms), ease-in-out for on-screen moves, linear for progress. | references/animation-microinteractions.md › Common Easing Curves | sheet open/close, snackbar in/out |
| RUI-59 | Toast: enters 300ms ease-out, exits 200ms ease-in. | references/animation-microinteractions.md › Toast/Notification | undo snackbar |
| RUI-60 | Button press: transform scale(0.97), 100ms transitions. | references/animation-microinteractions.md › Button States | chips, buttons |
| RUI-61 | Delay spinner 300-500ms (400ms example); under 1s may need none; provide cancel for long operations. | references/animation-microinteractions.md › Spinner Guidelines | AI search, sync, weather |
| RUI-62 | Loader choice: spinner = unknown short; progress bar = known/longer; skeleton = loading layout; shimmer = refresh. | references/animation-microinteractions.md › Loading States | sync status, sheet content load |
| RUI-63 | Progress bars never go backwards; complete to 100% before hiding. | references/animation-microinteractions.md › Progress Bar Guidelines | offline sync progress |
| RUI-64 | Skeletons match real layout, shimmer subtle (1.5s), swap immediately on load. | references/animation-microinteractions.md › Skeleton Screen Guidelines | spots/itinerary load |
| RUI-65 | Respect prefers-reduced-motion (animation/transition ~0.01ms); don't convey info by animation alone; offer in-app disable. | references/animation-microinteractions.md › Respect User Preferences | global CSS, FAB, sky overlay |
| RUI-66 | Avoid flashing, parallax, autoplay and infinite loops. | references/animation-microinteractions.md › Avoid Problematic Animations | sky animation, map effects |
| RUI-67 | Animate only transform and opacity; avoid width/height/top/left/margin/font-size; use will-change sparingly. | references/animation-microinteractions.md › GPU-Accelerated Properties | bottom sheet drag, drawers |
| RUI-68 | Dark mode: no pure black bg (#09090b/#18181b), text off-white (#fafafa, ~95%), reduce contrast slightly. | references/theming-dark-mode.md › Key Principles | V6 dark base |
| RUI-69 | Dark palette: bg #09090b, subtle #18181b, muted #27272a, emphasis #3f3f46; text #fafafa/#a1a1aa/#71717a. | references/theming-dark-mode.md › Key Principles | dark surface tokens |
| RUI-70 | Desaturate/lighten accents in dark mode (use 400-500 range vs 500-600 light). | references/theming-dark-mode.md › Step 2: Adjust Accent Colors | violet accent on dark |
| RUI-71 | Show elevation in dark mode with lighter surfaces, not shadows. | references/theming-dark-mode.md › Key Principles | sheets over map, cards |
| RUI-72 | Dim images slightly in dark mode (brightness 0.9 contrast 1.1). | references/theming-dark-mode.md › Images and Media | spot photos |
| RUI-73 | Semantic tokens that swap per theme (bg, bg-subtle, text, text-muted, border, primary); persist theme (light/dark/system). | references/theming-dark-mode.md › Step 3: Define Semantic Tokens | CSS variables, Settings theme |
| RUI-74 | Dark-mode test: readable text, hierarchy, focus visible, error/success distinct, loading visible, icons visible; same WCAG ratios apply. | references/theming-dark-mode.md › Testing Dark Mode | dark QA pass |
| RUI-75 | Don't rely on color alone: add icon/text to color (error = color + icon + text with aria-invalid/describedby). | references/accessibility-depth.md › 1.4 Distinguishable | marker colors, form errors |
| RUI-76 | Contrast fixes: gray-400 on white 3.1:1 fails; gray-500 4.6:1 passes AA; gray-700 9.1:1. | references/accessibility-depth.md › 1.4 Distinguishable | tertiary text |
| RUI-77 | Content readable at 200% zoom; text in relative units (rem/em). | references/accessibility-depth.md › 1.4 Distinguishable | pinch zoom / text size |
| RUI-78 | Never remove focus outline without replacement; use :focus-visible 2px outline offset 2px. | references/accessibility-depth.md › 2.1 Keyboard Accessible | buttons, chips, inputs |
| RUI-79 | Modal: trap focus, focus first element on open, Escape closes, return focus to trigger. | references/accessibility-depth.md › When to Manage Focus | all sheets/dialogs |
| RUI-80 | Focus actions: error to message/first invalid field; new content to heading; deleted item to prev/next item. | references/accessibility-depth.md › When to Manage Focus | undo delete, form errors |
| RUI-81 | Icon-only buttons need aria-label; decorative SVG aria-hidden; use real button not div role=button. | references/accessibility-depth.md › 1.1 Text Alternatives | rail, FAB, header icons |
| RUI-82 | Status messages via aria-live=polite region. | references/accessibility-depth.md › Announce Dynamic Changes | undo snackbar, sync status |
| RUI-83 | Tab roles: roving tabindex, arrows move, aria-selected; no positive tabindex. | references/accessibility-depth.md › Roving Tabindex (for component groups) | tab bar, filter chips |
| RUI-84 | No unexpected changes: selects don't navigate on change; no auto-submit; focus doesn't jump. | references/accessibility-depth.md › 3.2 Predictable | pickers, filters |
| RUI-85 | Critical actions: confirm destructive, allow review, provide undo. | references/accessibility-depth.md › 3.3 Input Assistance | delete, reset, share |
| RUI-86 | Chart type: single value = big number; part-to-whole pie only at <=5 slices; time = line; compare many = horizontal bar. | references/data-visualization.md › Chart Selection | weather, sky data, trip totals |
| RUI-87 | Bar charts start at zero, 5-7 bars max, gap 50-100% of bar width, label directly. | references/data-visualization.md › Bar Chart Rules | forecast bars |
| RUI-88 | Line charts: 4-5 lines max, label directly, highlight thresholds. | references/data-visualization.md › Line Chart Rules | temperature/visibility curves |
| RUI-89 | Categorical color max 5-7 hues; avoid red/green; test colorblind; sequential = single hue varying lightness. | references/data-visualization.md › Color in Data Visualization | cloud/aurora scales, markers |
| RUI-90 | Tables: right-align numbers, left-align text, consistent precision, minimal borders, 12px 16px padding. | references/data-visualization.md › Table Design Principles | currency table, itinerary times |

## Templates & checklists (verbatim structure, condensed wording)
- Dashboard hierarchy (data-visualization.md › Dashboard Layout): key metrics big numbers → primary chart → supporting charts + detail table. Metric card = label, value (2rem/600), change (green/red with arrow).
- Chart decision tree (data-visualization.md › Quick Reference): comparison→bar; over time→line; part of whole→pie(<=5)/stacked; distribution→histogram; relationship→scatter; single value→big number.
- Animation checklist (animation-microinteractions.md › Animation Checklist): serves purpose; duration fits; easing natural; works with prefers-reduced-motion; GPU-accelerated; performs on low-end; works without it.
- Accessibility testing checklist (accessibility-depth.md › Testing Checklist): keyboard-only; screen reader; contrast tool; 200% zoom; high contrast; focus visible; heading outline; axe; forms with errors.
- Dark-mode checklist (theming-dark-mode.md › Testing Dark Mode): readable text; hierarchy; focus; images; inputs; error/success; loading; elevation; icons; brand colors.
- Button states (advanced-patterns.md › Interaction States): hover darken 10%; active darker + scale-95; focus-visible ring-2 offset-2; disabled opacity-50.
- Common Mistakes → Fix (SKILL.md › Common Mistakes): amateur=more white space+constrain widths; flat=subtle shadows/borders; hard to read=line-height/width/contrast; same-looking=vary size/weight/color; cluttered=group + larger gaps between groups; colors clash=reduce saturation, more grays; buttons don't pop=contrast/shadow; arbitrary values=use scales.
- Empty-state template (advanced-patterns.md › Empty States): "No projects yet. Create your first project to get started." + [+ Create Project].
- Theme tokens (theming-dark-mode.md › Step 3: Define Semantic Tokens): --color-bg, -bg-subtle, -text, -text-muted, -border, -primary swapped under [data-theme="dark"].

## Quick diagnostic (verbatim rows)
- Does hierarchy read when squinting (blur test)? | Elements competing | Increase primary/secondary contrast
- Does it work in grayscale? | Color is a crutch | Strengthen size/weight/spacing hierarchy
- Is there enough white space? | Probably not — most designs are too dense | Increase spacing, especially between groups
- Are labels de-emphasized vs. values? | Labels competing with data | Smaller, lighter, or uppercase-small labels
- Does spacing follow a consistent scale? | Arbitrary spacing = visual noise | Use 4/8/16/24/32/48/64 only
- Is text width constrained? | Long lines fatigue readers | Apply max-w-prose (~65ch)
- Do colors have sufficient contrast? | Accessibility failure | WCAG-check; use gray-700+ on white
- Are shadows appropriate for elevation? | Elements float at wrong level | Match shadow scale to element purpose

## Conflicts / cautions for this app
- Source is light-mode-first (gray-700 on white, shadow scale); Save2Go is dark V6. Shadows are invisible on dark (RUI-71): elevation should use lighter surfaces/borders, so RUI-28..31 apply mainly to the map-overlaid sheets and FAB.
- SKILL.md says darkest color is #111827 (not black, halation) while theming-dark-mode.md uses #09090b/#18181b for dark backgrounds; both avoid pure black, pick one token.
- RUI-70 (desaturate accents on dark) is the opposite direction to ios-hig-design IOS-59 (lower brightness, higher saturation); verify violet on-screen with a contrast check.
- Spacing scale (4/8/16/24/32/48/64) vs iOS 8/16/24 and 16-20pt margins: compatible if 20 is excluded or treated as a documented exception.
- RUI-50 says "hide secondary navigation in hamburger on mobile" (references/advanced-patterns.md › Mobile-First Principles), contradicting iOS HIG no-hamburger rule; prefer HIG for the tab-based app.
- Body 16px line-height 1.75 and 12px captions: a compact map UI may use 14px/1.5; 12px text needs 4.5:1 contrast.
- RUI-55 allows 300-500ms decorative motion and bouncy cubic-beziers; keep to 200ms default for utility surfaces; sky overlay animation must respect reduced motion (RUI-65, RUI-66).
- Several rules are desktop-oriented (hover states, modal widths 400-800px, side nav, breadcrumbs, zebra tables, Tailwind classes); the touch/PWA translations are pressed states, bottom sheets, 44px targets.
- The Tailwind class names and hex values are illustrative; the numbers that matter are the scales and ratios.
