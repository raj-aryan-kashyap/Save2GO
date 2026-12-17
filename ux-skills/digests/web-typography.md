# web-typography — digest
Source: Shelf 3 UI UX skills/web-typography/ · Files read: SKILL.md (297), references/css-implementation.md (507), references/evaluating-typefaces.md (283), references/responsive-typography.md (377), references/typeface-anatomy.md (185), references/pairing-strategies.md (272)
Scoring method: Goal 10/10. Score = number of the 10 Quick Diagnostic rows the implementation satisfies. Bands: 9-10 = body 16px+, measure under 75ch, line-height 1.4+, clear level contrast, font payload under 200KB, fallbacks set, survives 200% zoom; 5-6 = readable but missing measure control, fallbacks, or zoom resilience; <=3 = sub-16px body, no measure cap, FOIT, or unreadable hierarchy. Always state the current score and the specific diagnostic rows failing.

## Rules
| ID | Rule (imperative, specific, with numbers) | Source (file › heading) | Where it likely applies in Save2Go |
|---|---|---|---|
| WT-01 | Type for a moment (headlines, buttons, nav) prioritizes personality and impact; type to live with (body, docs) prioritizes readability and endurance. | SKILL.md › Two Contexts for Type | sheet titles vs spot descriptions |
| WT-02 | Typography should be a "clear goblet": keep focus on content, not the type. | SKILL.md › Core Principle | all screens |
| WT-03 | Distinguish legibility (typeface) from readability (size, spacing, line length); a legible face can be set unreadably. | SKILL.md › 1. How We Read | spot cards, weather data |
| WT-04 | Long-form body: 16-18px, line-height 1.5-1.7, 45-75 characters per line. | SKILL.md › 1. How We Read | spot descriptions, plan notes |
| WT-05 | Dashboard/scanning UI: distinct weight hierarchy plus whitespace between data groups. | SKILL.md › 1. How We Read | weather, currency, sky sheets |
| WT-06 | Mobile reading: larger body (17-18px) and higher contrast. | SKILL.md › 1. How We Read | whole PWA on phone |
| WT-07 | Evaluate faces for consistent stroke weight, even color, good kerning (AV, To, Ty), complete charset, at least regular, bold, italic. | SKILL.md › 2. Evaluating Typefaces | font choice |
| WT-08 | Prefer generous x-height, open counters/apertures (a, e, c), distinct Il1 / O0 / rn vs m. | SKILL.md › 2. Evaluating Typefaces | small labels, currency codes |
| WT-09 | Test at actual use sizes on target screens, check file size and license; never judge with Lorem ipsum. | SKILL.md › 2. Evaluating Typefaces | device testing |
| WT-10 | UI text prioritizes small-size legibility and weight range (Inter, SF Pro); multilingual needs glyph coverage (Noto Sans). | SKILL.md › 2. Evaluating Typefaces | place names in many scripts |
| WT-11 | Verify web license before shipping a font (desktop/print licenses rarely cover web embedding). | SKILL.md › 2. Evaluating Typefaces | any bundled font |
| WT-12 | Choose by purpose: define the job (body, headline, UI), match tone to content, confirm needed weights/italics exist. | SKILL.md › 3. Choosing Typefaces | font decision |
| WT-13 | Safe body defaults: serif Georgia/Source Serif Pro/Charter; sans system fonts, Source Sans Pro, Inter, IBM Plex Sans. | SKILL.md › 3. Choosing Typefaces | font stack |
| WT-14 | Data-rich UIs: clean sans with strong tabular figures (Inter, IBM Plex Sans). | SKILL.md › 3. Choosing Typefaces | currency amounts, temperatures |
| WT-15 | Always provide a system fallback stack after a web font. | SKILL.md › 3. Choosing Typefaces | font-family declarations |
| WT-16 | Use 1-2 typefaces maximum; with doubt use one family with weight variation. | SKILL.md › 4. Pairing Typefaces | whole app |
| WT-17 | Pair with clear contrast (structure, weight, era, width), never near-identical faces. | SKILL.md › 4. Pairing Typefaces | if a second face is added |
| WT-18 | Body size minimum 16px; err toward 18px for reading-heavy screens; phones are held farther than designers assume. | SKILL.md › 5. Typographic Measurements | all body text |
| WT-19 | Measure: 45-75 characters, 66 optimal; enforce with `ch` or `max-width` (65ch). | SKILL.md › 5. Typographic Measurements | long-text sheets, tablet width |
| WT-20 | Line-height: body 1.4-1.8 (1.5-1.7 typical); UI/table cells 1.3-1.4; headlines 1.1-1.25; longer lines need more. | SKILL.md › 5. Typographic Measurements | headings, labels, chips, rows |
| WT-21 | Heading scale uses a consistent ratio 1.2-1.5 between levels. | SKILL.md › 5. Typographic Measurements | sheet title/section/body scale |
| WT-22 | Vary only one or two of size, weight, color between adjacent hierarchy levels, never all three. | SKILL.md › 6. Building Type Hierarchies | spot card title/meta |
| WT-23 | Squint test: hierarchy must remain visible when squinting. | SKILL.md › 6. Building Type Hierarchies | every screen review |
| WT-24 | Do not skip heading levels (H1 to H3). | SKILL.md › 6. Building Type Hierarchies | sheet semantic headings |
| WT-25 | Content hierarchy example: H1 2.5rem/700, H2 1.75rem/600, body 1rem/400; dashboard: bold dark values, regular grey labels; form label 600, input 400. | SKILL.md › 6. Building Type Hierarchies | value vs label styling |
| WT-26 | Headings get more space above than below (margin 1.5em 0 0.5em). | SKILL.md › 6. Building Type Hierarchies | section headers in sheets |
| WT-27 | Never bury fees, disclaimers or opt-outs in small/low-contrast type. | SKILL.md › 6. Building Type Hierarchies | currency disclaimer, forecast caveats |
| WT-28 | Use `clamp(min, preferred, max)` for fluid sizes instead of breakpoint jumps. | SKILL.md › 7. Responsive Typography and Web Font Performance | scale across 320-430px phones |
| WT-29 | Mobile: slightly larger body (17-18px) and tighter heading scale. | SKILL.md › 7. Responsive Typography and Web Font Performance | headings on narrow screens |
| WT-30 | Loading: `font-display: swap`, preload critical fonts, subset to needed characters. | SKILL.md › 7. Responsive Typography and Web Font Performance | font loading, service worker cache |
| WT-31 | Total font payload under 200KB; prefer WOFF2; one variable font can replace 4-6 static files. | SKILL.md › 7. Responsive Typography and Web Font Performance | offline PWA payload |
| WT-32 | Do not subset away characters non-English readers need; do not drop bold/italic needed for emphasis. | SKILL.md › 7. Responsive Typography and Web Font Performance | international place names |
| WT-33 | Cramped text: line-height 1.6+ and paragraph spacing. | SKILL.md › Common Mistakes | dense lists |
| WT-34 | Cap line length at 75 characters (`max-width: 65ch`). | SKILL.md › Common Mistakes | prose containers |
| WT-35 | Reduce space above a heading and keep space below so it associates with its content. | SKILL.md › Common Mistakes | sheet section headings |
| WT-36 | Blurry text: check font-smoothing, try a different weight, increase size. | SKILL.md › Common Mistakes | dark theme thin text |
| WT-37 | Body text too small: raise to 18px, test at real distance. | SKILL.md › Common Mistakes | secondary text, meta lines |
| WT-38 | Increase size/weight differences when hierarchy is unclear; ensure structural contrast when pairing. | SKILL.md › Common Mistakes | spot list rows |
| WT-39 | Use `text-wrap: balance` or manual breaks to avoid orphaned words in headings. | SKILL.md › Quick Diagnostic | sheet titles, empty-state headings |
| WT-40 | Links must be visually distinct by color and/or underline. | SKILL.md › Quick Diagnostic | links in sheets, external source links |
| WT-41 | Page must work at 200% zoom: fix overflow and truncation. | SKILL.md › Quick Diagnostic | iOS Dynamic Type, text zoom |
| WT-42 | x-height: higher improves small-size screen legibility; at same point size faces appear different. | references/typeface-anatomy.md › Vertical Measurements | label sizes 11-13px |
| WT-43 | High-stroke-contrast faces (Bodoni, Didot) break down at small sizes; headlines only. | references/typeface-anatomy.md › Stroke Contrast | any decorative face |
| WT-44 | Scripts: headlines only, never body; display faces headline-only; monospace for code/tabular data. | references/typeface-anatomy.md › Other Categories | any display face |
| WT-45 | Family completeness essentials: Regular 400, Bold 700, Regular Italic, Bold Italic; ideal adds 300, 500, 600, small caps, figure styles. | references/typeface-anatomy.md › Checking Family Completeness | weights loaded |
| WT-46 | Use tabular (equal-width) figures for tables and aligned numbers; lining for headlines/tables/caps; oldstyle for running prose. | references/typeface-anatomy.md › Figure Styles | currency, temperature, itinerary times |
| WT-47 | Describe type problems precisely (x-height too small, stroke contrast too high, apertures too closed) in feedback. | references/typeface-anatomy.md › Terminology for Communication | backlog wording |
| WT-48 | Check Il1, O0, a, g distinctiveness when vetting an unfamiliar face. | references/typeface-anatomy.md › Quick Recognition Guide | IDs, currency codes |
| WT-49 | Squint at a paragraph: good faces show even gray, poor ones dark spots. | references/evaluating-typefaces.md › Visual Consistency | font vetting |
| WT-50 | Hinting: crisp at 14-16px; kerning even; consistent rendering across browsers/OS. | references/evaluating-typefaces.md › Technical Quality | Android vs iOS rendering |
| WT-51 | Character set minimum: ASCII, common accents, typographic quotes, em/en dash and minus, Euro/pound and needed currency symbols; better: Latin Extended, ligatures, multiple figure styles. | references/evaluating-typefaces.md › Character Set Completeness | currency sheet symbols, place names |
| WT-52 | Prefer larger x-height for body on screens, 14-16px, UI text, mobile; smaller x-height only for large display. | references/evaluating-typefaces.md › X-Height Assessment | small UI text |
| WT-53 | Check openness of a, e, c, s; closed counters fill in at small sizes. | references/evaluating-typefaces.md › Counter and Aperture Openness | small labels |
| WT-54 | Test sets: Il1|, O0, rn vs m, cl vs d, 5S, 6b, 9q. | references/evaluating-typefaces.md › Distinguishable Characters | codes, numerals |
| WT-55 | Test at actual sizes: body 14/16/18px, secondary 12/13px, headlines 24/32/48px, UI 13/14/15px. | references/evaluating-typefaces.md › 1. Test at Actual Sizes | size audit |
| WT-56 | Test with real content including numbers, punctuation, special characters; on real devices/browsers/OS with real backgrounds; with several paragraphs. | references/evaluating-typefaces.md › Testing Protocol | real data QA |
| WT-57 | Body candidate checklist: readable at 16px, even color, distinct Il1/O0, open counters, full charset, reg+bold+italic, <50KB per weight, clear at 200% zoom. | references/evaluating-typefaces.md › Body Text Candidates | font vetting |
| WT-58 | UI text candidates: crystal clear at 13-14px, compact, multiple weights, tabular figures, good uppercase, works with icons at the same size. | references/evaluating-typefaces.md › UI Text Candidates | chips, tabs, buttons |
| WT-59 | Font budget: fast <100KB; acceptable 100-200KB; heavy >200KB needs justification; use WOFF2, subset, 2 weights not 5, variable fonts. | references/evaluating-typefaces.md › Web Font Performance | offline shell size |
| WT-60 | Red flags: no hinting, very thin weights, incomplete kerning, missing characters, only one weight, unusual licensing, knock-offs. | references/evaluating-typefaces.md › Red Flags | font review |
| WT-61 | Compare finalists: identical paragraph at 100/150/50% zoom, on phone and desktop, actually read it, check file size and characters. | references/evaluating-typefaces.md › Quick Comparison Method | font choice |
| WT-62 | One to two typefaces maximum; contrast must be clear and intentional (serif + sans; Helvetica + Arial is a mistake). | references/pairing-strategies.md › The Fundamental Rule | typeface count |
| WT-63 | Contrast types: structure, weight, width, era, mood. | references/pairing-strategies.md › Types of Contrast | pairing decisions |
| WT-64 | When one typeface suffices, create variety via weight, size, case (caps for labels), color, italic. | references/pairing-strategies.md › When One Typeface Is Enough | single-family UI |
| WT-65 | Avoid pairing mistakes: too similar, competing personality, era clash, weight imbalance, script overuse. | references/pairing-strategies.md › Pairing Mistakes to Avoid | any pairing |
| WT-66 | Pairing tests: squint, zoom 50%/200%, read a paragraph, swap headline/body, test in context. | references/pairing-strategies.md › Testing Your Pairing | type QA |
| WT-67 | Find pairs starting with body text (workhorse first), then define contrast type. | references/pairing-strategies.md › Process for Finding Pairs | pairing decision |
| WT-68 | Fixed px sizes do not adapt (48px h1 overwhelms 320px; 16px may be too small); relate text to space with clamp. | references/responsive-typography.md › The Problem with Fixed Sizes | fixed px in CSS |
| WT-69 | Body formula `clamp(1rem, 0.9rem + 0.5vw, 1.25rem)` gives ~16px at 320, ~18 at 768, 20 capped at 1200+. | references/responsive-typography.md › Body Text Formula | fluid body |
| WT-70 | Fluid scale tokens (xs .75-.875rem ... 4xl 2.5-4rem) via clamp; body = base, h1 = 4xl, small = sm, caption = xs. | references/responsive-typography.md › Complete Fluid Type System | type tokens |
| WT-71 | Line length with `max-width: 65ch` or `min(65ch, 100% - 2rem)`; `padding-inline: clamp(1rem, 5vw, 3rem)`; ch depends on typeface. | references/responsive-typography.md › Responsive Line Length | text containers |
| WT-72 | Wider lines need more line-height (1.5 mobile, 1.6 at 768px, 1.7 at 1200px). | references/responsive-typography.md › Responsive Line Height | tablet/desktop view |
| WT-73 | Mobile-first breakpoints 640/768/1024/1440; body 16px mobile, 17px at 640, 18px at 1024. | references/responsive-typography.md › Breakpoint Strategy | media queries |
| WT-74 | Use container queries for component-level type (e.g. card title 1.25rem, 1.5rem at 400px container). | references/responsive-typography.md › Container Queries (Modern Approach) | spot cards in sheets |
| WT-75 | On phones do not shrink text automatically; users hold phones far away. | references/responsive-typography.md › Reading Distance Considerations | small text decisions |
| WT-76 | Never use pure viewport units for type (`5vw` ranges 16-96px); bound with clamp; use dvh for mobile browser chrome. | references/responsive-typography.md › Viewport Units Reference | iOS standalone viewport |
| WT-77 | Responsive checklist: readable at 320px, no horizontal scroll, line <75 chars, headings fit mobile, body >=16px equivalent, 200% zoom, portrait and landscape, no layout shift from fonts. | references/responsive-typography.md › Practical Responsive Checklist | QA |
| WT-78 | Use WOFF2 first (97%+ support), WOFF fallback; skip TTF/OTF, EOT, SVG fonts. | references/css-implementation.md › Format Priority | font files |
| WT-79 | `font-display`: swap for body; block for display (brief hide, ~3s); fallback for balance; optional for performance; avoid auto. | references/css-implementation.md › font-display Strategies | font-face rules |
| WT-80 | Preload only above-the-fold fonts, 2-3 maximum, with `crossorigin`. | references/css-implementation.md › Preload Critical Fonts | index.html head |
| WT-81 | Subset with pyftsubset (U+0000-00FF Basic Latin, U+0100-017F Latin Extended-A, U+2000-206F punctuation); load only used weights. | references/css-implementation.md › Reduce Font Files | font build |
| WT-82 | Variable font: declare weight range (`100 900`), prefer standard properties (font-weight, font-stretch) over `font-variation-settings`; one 80KB file vs four 40KB. | references/css-implementation.md › Variable Fonts | Inter variable |
| WT-83 | System stack: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; or `system-ui`; mono: ui-monospace, Menlo, Consolas. | references/css-implementation.md › System Font Stacks | font-family stack |
| WT-84 | Choose fallbacks with similar metrics; adjust with `size-adjust`, `ascent-override`, `descent-override`, `line-gap-override` to avoid layout shift. | references/css-implementation.md › Adjusting Fallback Metrics | CLS from font swap |
| WT-85 | OpenType: tabular lining figures `"lnum" 1, "tnum" 1` or `font-variant-numeric: tabular-nums lining-nums` for tables; ligatures off in code; small caps, fractions via features. | references/css-implementation.md › OpenType Features | numeric columns |
| WT-86 | Base setup: tokens for sizes (0.75 to 2.5rem), leading (1.2, 1.4, 1.6, 1.8), `--measure: 65ch`; body color #333; smoothing antialiased. | references/css-implementation.md › Base Setup | CSS custom properties |
| WT-87 | Headings: leading 1.2, margin-top 1.5em, margin-bottom 0.5em, first-child top margin 0. | references/css-implementation.md › Heading Styles | sheet headings |
| WT-88 | Prose: paragraph spacing 1em/1.5em, lists padding-left 1.5em, li margin 0.5em. | references/css-implementation.md › Paragraph and Prose | notes text |
| WT-89 | Links: underline with `text-underline-offset: 2px`; strong at 600. | references/css-implementation.md › Links and Emphasis | link styling |
| WT-90 | Performance checklist: WOFF2, <200KB, critical preloaded, font-display set, unused weights removed, subset, matched fallbacks, no layout shift. | references/css-implementation.md › Performance Checklist | release check |

## Templates & checklists (verbatim structure, condensed wording)
- Prose block (SKILL.md › 1. How We Read): `font-size: 1.125rem; line-height: 1.6; max-width: 65ch`.
- Line-height by context (SKILL.md › 5. Typographic Measurements): headlines 1.1; UI 1.35; body 1.6.
- Hierarchy CSS pattern (SKILL.md › 6. Building Type Hierarchies): h1 clamp(2rem,1.5rem+2vw,3rem)/700/#111; h2 clamp(1.5rem,1.25rem+1vw,2rem)/600; body 1rem/400/#333; secondary 0.875rem/#666.
- Web font loading pattern (SKILL.md › 7. Responsive Typography and Web Font Performance): `@font-face` with woff2 src, `font-display: swap`, `unicode-range: U+0000-00FF`; preload link with `as="font" type="font/woff2" crossorigin`.
- Responsive checklist (responsive-typography.md › Practical Responsive Checklist) and Performance checklist (css-implementation.md › Performance Checklist), see WT-77/WT-90.
- Body/Headline/UI candidate checklists (evaluating-typefaces.md › Practical Evaluation Checklist); Headline candidates: strong personality, holds to ~24px, works with body face, 2-3 weights, acceptable file size, distinct from body.
- Pairing process (pairing-strategies.md › Process for Finding Pairs): body first, define contrast, test with actual copy, check details, sleep on it.
- Quick comparison (evaluating-typefaces.md › Quick Comparison Method): 7 steps (identical paragraph, 100/150/50% zoom, phone+desktop, read it, look away and back, file sizes, characters).
- Terminology swaps (typeface-anatomy.md › Terminology for Communication): "looks weird" becomes "x-height feels small for this size"; "make it modern" becomes "try a geometric sans / lower stroke contrast".

## Quick diagnostic (verbatim rows)
- Is body text 16px or larger? | No: too small for comfortable reading | At least 16px; prefer 18px for reading-heavy pages
- Is line length under 75 characters? | No: eye loses position on return sweep | `max-width: 65ch` on prose containers
- Is line height 1.4+ for body? | No: lines feel cramped, reading slows | Increase to 1.5-1.7
- Is there clear contrast between type levels? | No: hierarchy invisible, scanning fails | Increase size or weight differences
- Tested at actual sizes on real screens? | No: rendering surprises in production | Test every use size on target devices
- Is total font payload under 200KB? | No: slow loading hurts UX and SEO | Subset, WOFF2, consider variable fonts
- Are fallback fonts specified? | No: FOIT leaves blank text | System fallbacks in every font-family
- Does the page work at 200% zoom? | No: accessibility failure for low vision | Fix overflow and truncation at 200%
- Are headings free of orphaned words? | No: trailing words look unfinished | `text-wrap: balance` or manual breaks
- Are links visually distinct? | No: users can't find interactive elements | Color and/or underline distinction

## Conflicts / cautions for this app
- Body size: WT-18 (16px min, 18px preferred) is written for reading pages; a map-first utility PWA has many 11-13px labels (chips, marker labels, meta lines). Apply the 16px rule to primary body/prose and the evaluating-typefaces UI sizes (13-15px, WT-55/WT-58) to chrome; flag anything under 12px.
- Measure (WT-19/WT-34) matters little on a single-column phone (lines are ~35-45 chars); it applies only to tablet/desktop widths of the PWA and long text such as plan notes.
- system-ui and system stacks are explicitly recommended here (WT-83) for fast, native-feeling loading, which suits an offline PWA (no font payload); this contrasts with top-design which bans system-ui.
- Fluid `clamp()` type (WT-28) can conflict with user-controlled iOS text size and fixed-height controls like chips; use rem so user zoom works and check 44px targets still fit.
- Tabular figures (WT-46, WT-85) are high value for currency, temperatures, times and distances; verify the chosen font ships `tnum`.
- Serif headings, pairing and editorial advice (WT-62 onward) is mostly irrelevant; V6 should likely stay single-family.
- Headline leading 1.1-1.25 and `text-wrap: balance` apply to sheet titles; UI line-height 1.3-1.4 applies to rows.
- `-webkit-font-smoothing: antialiased` (WT-86) only affects macOS/iOS webviews and is a no-op elsewhere; light-on-dark text may look thinner, so consider weight 450-500 (variable font) for dark theme small text (derived from WT-36/WT-82; not stated by the skill).
- Dark theme contrast is not covered here (it uses #333/#666 on light examples); use ux-heuristics (4.5:1) for contrast ratios.
