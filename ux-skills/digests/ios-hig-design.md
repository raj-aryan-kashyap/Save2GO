# ios-hig-design — digest
Source: Shelf 3 UI UX skills/ios-hig-design/ · Files read: SKILL.md (296), references/accessibility.md (63), references/app-icons.md (27), references/colors-depth.md (30), references/components.md (237), references/gestures.md (48), references/keyboard-input.md (466), references/navigation.md (150), references/privacy-permissions.md (455), references/system-integration.md (428), references/typography.md (34), references/widgets-extensions.md (425) — all read completely.
Scoring method: "Goal: 10/10. Score 1 point per satisfied row of the Quick Diagnostic (6 rows), plus up to 4 points for native idiom: +1 semantic colors/text styles throughout (no hardcoded values), +1 system controls over custom reimplementations, +1 standard gestures and meaningful haptics, +1 SF Symbols and correct app-icon shape." Bands: 9-10 = native, accessible, adapts to Dark Mode and Dynamic Type, zero foreign patterns; 5-6 = works but leaks Android idioms or hardcodes color/size; <=3 = fails safe areas, touch targets, or VoiceOver. Always state the score and the specific improvements needed to reach 10/10.
Diagnostic rows (6): safe areas; 44x44pt targets; Dark Mode; Dynamic Type; VoiceOver; native navigation patterns (verbatim rows below).

## Rules
| ID | Rule (imperative, specific, with numbers) | Source (file › heading) | Where it likely applies in Save2Go |
|---|---|---|---|
| IOS-01 | Design for the smallest screen first: 375pt width (iPhone SE); also test Pro Max. | SKILL.md › 1. Layout & Safe Areas | all tabs, bottom sheets at 375px |
| IOS-02 | Never place interactive elements under the notch, Dynamic Island or home indicator; honor safe-area insets. | SKILL.md › 1. Layout & Safe Areas | bottom tab bar, FAB, peek sheet |
| IOS-03 | Ignore safe areas only for backgrounds/decoration, never interactive content. | SKILL.md › 1. Layout & Safe Areas | map canvas vs controls overlay |
| IOS-04 | Keep a 34pt bottom inset for the home indicator area. | SKILL.md › 1. Layout & Safe Areas | tab bar, bottom sheets (env safe-area-inset-bottom) |
| IOS-05 | Use content margins of 16-20pt from screen edges; spacing steps 8 / 16 / 24pt. | SKILL.md › 1. Layout & Safe Areas | sheets, lists, chip row padding |
| IOS-06 | Minimum touch target and list row height is 44 x 44pt ("non-negotiable"). | references/components.md › Minimum Touch Target | filter chips, icon buttons, snackbar Undo |
| IOS-07 | Fix small hit areas with min-width/min-height 44 rather than enlarging the glyph. | SKILL.md › Quick Diagnostic | map controls, rail buttons, close X |
| IOS-08 | Tab bar height 49pt, translucent with blur; 2-5 primary destinations. | SKILL.md › 1. Layout & Safe Areas | Map / Saved Spots / Itinerary tab bar |
| IOS-09 | Tab bar: always visible, max 5 tabs, labels 10pt, selected state indicated by fill color. | references/navigation.md › Tab Bar (Primary Navigation) | bottom tab bar |
| IOS-10 | Each tab remembers its own navigation state; tapping the active tab returns to that tab's root. | references/navigation.md › Tab Bar (Primary Navigation) | tab switching, itinerary day state |
| IOS-11 | Tab bar is hidden only during modals and keyboard display. | references/navigation.md › Tab Bar (Primary Navigation) | sheets, search keyboard |
| IOS-12 | Use SF Symbols-style filled variant for the selected tab icon, outline otherwise. | SKILL.md › 7. Icons & Images | tab icons selected state |
| IOS-13 | Never use hamburger menus, top tabs or FABs; use tab bars and bottom sheets. | SKILL.md › Common Mistakes | FAB radial menu, avatar menu |
| IOS-14 | Nav bar: back button top-left, title center or large left, actions top-right; standard row 44pt, large title ~52pt (~96pt total). | SKILL.md › 1. Layout & Safe Areas | header search bar, sheet headers |
| IOS-15 | Large title collapses to compact centered title on scroll. | references/navigation.md › Navigation Bar (Contextual Navigation) | Saved Spots / Itinerary headers |
| IOS-16 | Back button text is the previous screen title, not "Back". | SKILL.md › 4. Navigation Patterns | sub-sheets, trip planner steps |
| IOS-17 | Tab labels are single words; modal titles describe the task ("New Message", "Edit Profile"). | SKILL.md › 4. Navigation Patterns | tab labels, sheet titles |
| IOS-18 | Modal sheets slide up from bottom, show the previous screen recessed behind, dismiss via close button, swipe down or completing the task. | references/navigation.md › Modal Sheets | all bottom sheets |
| IOS-19 | Use modals for focused tasks; give both swipe-down and an explicit close button. | SKILL.md › 4. Navigation Patterns | weather, currency, filter sheets |
| IOS-20 | Modal views dismiss with "Cancel"/"Done"; standard push uses Back button or edge swipe. | references/navigation.md › Navigating Back | trip planner, settings sheets |
| IOS-21 | Search placement: primary search in nav bar persistent; secondary below nav hidden on scroll; list filtering inline above list. | references/navigation.md › Search Bar Placement | AI search bar, Saved Spots filter |
| IOS-22 | Search states: inactive (placeholder + magnifier), focused (keyboard + Cancel), typing (instant or debounced results), results list. | references/navigation.md › Search Behavior | AI search progress and results |
| IOS-23 | Offer search suggestions: recent, trending, autocomplete, scoped by category. | references/navigation.md › Search Suggestions | AI search empty/focused state |
| IOS-24 | Match keyboard to input (email, URL, phone pad, decimal pad, webSearch) and set autocomplete content type. | references/keyboard-input.md › Choosing the Right Keyboard | currency amount, search, trip dates |
| IOS-25 | Numeric-only entry uses the decimal pad; numbers with punctuation use numbersAndPunctuation. | references/keyboard-input.md › Choosing the Right Keyboard | currency converter input |
| IOS-26 | Search fields use the search keyboard with submit label "Search"; map submit labels to purpose (done, go, next, search, send, route). | references/keyboard-input.md › Submit Label Options | search input enterkeyhint |
| IOS-27 | Autocapitalization: sentences for prose, words for names/titles, none for email/usernames/URLs; disable autocorrect for codes. | references/keyboard-input.md › Autocapitalization | trip name, notes fields |
| IOS-28 | Keyboard avoidance: keep focused field visible, do not cover submit buttons, animate adjustments 0.25s ease-out. | references/keyboard-input.md › Best Practices | search + sheet inputs with keyboard open |
| IOS-29 | Provide a Done button (and Previous/Next for multi-field) in an accessory bar above the keyboard. | references/keyboard-input.md › Input Accessory Views | planner forms, stay-at field |
| IOS-30 | Support hardware-keyboard shortcuts on iPad (Cmd+F find, Escape dismiss, Cmd+Z undo, Tab/Shift+Tab fields, Return submit). | references/keyboard-input.md › Standard Shortcuts to Support | desktop/iPad Escape closes sheets |
| IOS-31 | Primary buttons filled with the theme color; secondary outlined or text-only; destructive in red. | SKILL.md › 5. Controls & Inputs | sheet CTAs, delete actions |
| IOS-32 | Place primary action buttons at the bottom of the screen within thumb reach. | SKILL.md › 5. Controls & Inputs | sheet footers, planner Save |
| IOS-33 | Page-level actions go in nav bar (top) or action bar (bottom). | references/components.md › Buttons | itinerary share/re-plan actions |
| IOS-34 | List rows: left icon, center primary (17pt) + secondary (15 or 12pt), right accessory one of chevron / value+chevron / checkmark / switch / text button. | references/components.md › Lists (Table Views) | Saved Spots rows, settings rows |
| IOS-35 | Picker pattern: row shows current value + chevron, tap opens selection screen, selected option has checkmark. | references/components.md › Input Controls | currency picker, sort options |
| IOS-36 | Use pull-down menus (3-6 options, no extra input) for sort/filter/view options. | references/components.md › Menu Patterns | sort menu, avatar menu |
| IOS-37 | Context menu (long press): group related actions, dividers between groups, destructive last and red, icons where helpful. | references/components.md › Context Menus | long-press spot or itinerary item |
| IOS-38 | Action sheets: limit to 5-6 actions, Cancel always last, destructive in red, title optional. | references/components.md › Action Sheets | spot overflow, share options |
| IOS-39 | Confirmation needed for: multi-item delete, discarding unsaved changes, purchases; not for send or usually logout; single delete sometimes if permanent. | references/components.md › When to Confirm | delete spots, discard trip edits |
| IOS-40 | Alert: clear question title, brief consequence message, specific verb buttons (not "OK"). | references/components.md › Alert Structure | delete/replace confirm dialogs |
| IOS-41 | Alert layout: destructive button on left, Cancel on right (easy to tap). | references/components.md › Alert Structure | confirm dialogs |
| IOS-42 | Prefer undo over confirm when recoverable, speed matters, or confirms annoy; require confirm when irreversible, money/data loss, or affects others. | references/components.md › Undo vs. Confirm | undo snackbars vs reset itinerary |
| IOS-43 | Swipe-to-delete should delete with undo toast. | references/components.md › Undo vs. Confirm | Saved Spots swipe delete + snackbar |
| IOS-44 | Never override swipe-from-left-edge (back), swipe-down on modal (dismiss), pull-down on list (refresh). | references/gestures.md › Standard Gestures (Never Override) | sheet drag, map pan, back gesture in PWA |
| IOS-45 | Standard gesture map: swipe-left row = actions, long press = context menu, pinch = zoom. | references/gestures.md › Standard Gestures (Never Override) | map pinch, row swipe actions |
| IOS-46 | Custom gestures only for supplementary actions, never replacements for system ones. | SKILL.md › Common Mistakes | sheet drag handles, FAB |
| IOS-47 | Three haptic types: impact (physical actions), notification (success/warning/error outcomes), selection (UI changes); keep subtle, never constant. | references/gestures.md › Haptic Feedback | undo, chip toggles, save confirm (navigator.vibrate on Android) |
| IOS-48 | Call prepare() before triggering haptics to minimize latency. | SKILL.md › 8. Gestures & Haptics | n/a in PWA; note only |
| IOS-49 | Use spring animations for natural motion, keep brief and purposeful, and respect Reduce Motion. | references/gestures.md › Animation Guidelines | sheet transitions, FAB radial |
| IOS-50 | Keyboard animation 0.25s ease-out is the reference duration for input-related motion. | references/keyboard-input.md › Keyboard Avoidance | sheet resize on keyboard |
| IOS-51 | Type: Large Title 34pt Bold; Title 17pt Medium; Body 17pt Regular; Caption 12-13pt; secondary text 15pt at 60% opacity. | SKILL.md › 2. Typography & Dynamic Type | sheet titles, list text |
| IOS-52 | Minimum text size 11pt, only for captions/secondary; tab labels 10pt exception. | SKILL.md › 2. Typography & Dynamic Type | chip labels, map labels, legend |
| IOS-53 | Line height at least 1.3x font size; line length 35-50 chars on mobile; left-aligned, never justified. | SKILL.md › 2. Typography & Dynamic Type | descriptions, itinerary notes |
| IOS-54 | Build hierarchy with weight and color variation rather than extreme size differences. | SKILL.md › 2. Typography & Dynamic Type | spot cards, agenda rows |
| IOS-55 | Use semantic text styles (title, body, caption), never hardcoded sizes; test all layouts at largest Dynamic Type. | SKILL.md › 2. Typography & Dynamic Type | all text (rem units, font-size: -apple-system-body) |
| IOS-56 | Buttons use body weight semibold. | SKILL.md › 2. Typography & Dynamic Type | CTA labels |
| IOS-57 | Use semantic colors (label, secondaryLabel, systemBackground), never hardcoded; define custom colors with light/dark variants. | SKILL.md › 3. Color & Dark Mode | V6 CSS variables |
| IOS-58 | systemRed for destructive, systemGreen for success, accent/systemBlue for interactive tint. | SKILL.md › 3. Color & Dark Mode | delete, success toasts, violet accent |
| IOS-59 | Dark Mode: backgrounds shift darker keeping relative hierarchy; accent colors need lower brightness, higher saturation to pop. | SKILL.md › 3. Color & Dark Mode | violet accent on dark map UI |
| IOS-60 | Layer backgrounds with secondary/tertiary system background; grouped background family for inset grouped lists. | references/colors-depth.md › Extra Semantic Tokens (beyond the core set) | sheet over map, grouped settings |
| IOS-61 | Placeholders/disabled use tertiaryLabel, separators/faint glyphs quaternaryLabel, dividers the separator hairline. | references/colors-depth.md › Extra Semantic Tokens (beyond the core set) | placeholder text, disabled chips |
| IOS-62 | Contrast minimums: normal text 4.5:1 (<18pt or <14pt bold); large text 3:1; UI components/icons/borders/focus rings 3:1. | references/colors-depth.md › Color Contrast (full WCAG table) | muted text, chip borders on dark |
| IOS-63 | Check contrast in light, dark and Increase Contrast; never assume background is pure white or black. | SKILL.md › 3. Color & Dark Mode | dark V6 theme, prefers-contrast |
| IOS-64 | Secondary text resolves to #3C3C43 at 60% (light); unselected tab label #8A8A8E; primary flips #000 to #FFF in dark. | references/typography.md › Light-Mode Color Values | secondary text tokens |
| IOS-65 | Increased contrast: switch secondary text to primary when contrast is increased. | references/accessibility.md › High Contrast Mode | prefers-contrast media query |
| IOS-66 | Every interactive element needs a label (noun), state as value, and hint (action phrase). | SKILL.md › 6. Accessibility | icon buttons, rail, FAB |
| IOS-67 | Group related elements (avatar + name) into one accessibility element. | SKILL.md › 6. Accessibility | spot card, itinerary row |
| IOS-68 | Decorative images hidden from accessibility tree. | SKILL.md › 6. Accessibility | map decoration, icons beside text |
| IOS-69 | Never convey meaning through color alone. | references/accessibility.md › Accessibility Checklist | marker colors, filter active state, weather |
| IOS-70 | Test the whole flow using only VoiceOver; audit with Accessibility Inspector. | SKILL.md › 6. Accessibility | full-app VoiceOver pass |
| IOS-71 | Pre-ship checklist: image labels, 44pt targets, Dynamic Type, WCAG contrast, reduced motion, logical VoiceOver order, no color-only meaning. | references/accessibility.md › Accessibility Checklist | release checklist |
| IOS-72 | Use SF Symbols for all standard icons; regular weight in nav bar; secondary color for list accessories (chevron, checkmark). | SKILL.md › 7. Icons & Images | icon set consistency |
| IOS-73 | Icons must not suggest nonexistent functionality or contradict conventions (trash = delete, not archive). | SKILL.md › 7. Icons & Images | action icons |
| IOS-74 | App icon: 1024px square, iOS applies superellipse mask (radius = side x 0.222, 61% smoothing); no text, simple silhouette; light/dark/tinted variants on iOS 18+. | references/app-icons.md › Icon Shape | home-screen PWA apple-touch-icon |
| IOS-75 | Icon sizes: 1024 App Store, 180 iPhone @3x, 120 @2x/Spotlight, 167 iPad Pro, 152 iPad, 87 Settings. | references/app-icons.md › Required Sizes | apple-touch-icon 180x180 |
| IOS-76 | Request permissions just-in-time on the action that needs them, never at launch. | references/privacy-permissions.md › Just-In-Time Requests | location permission on locate-me |
| IOS-77 | Pre-permission screen: explain value, primary "Allow X", secondary "Maybe Later" that does not trigger system denial. | references/privacy-permissions.md › The Pre-Permission Pattern | location, notifications priming |
| IOS-78 | Location: start with When In Use; provide value without location; offer manual entry as fallback. | references/privacy-permissions.md › Location | locate-me, stargazing planner |
| IOS-79 | Notifications: do not ask on first launch; wait until value is seen; explain what will be sent; give in-app preferences. | references/privacy-permissions.md › Notifications | trip reminders/sky alerts |
| IOS-80 | Denied-permission recovery: alternative path per permission (Location to manual address entry) and a screen with "Open Settings" and "Not Now". | references/privacy-permissions.md › Handling Denied Permissions | location denied state |
| IOS-81 | After "Maybe Later" wait at least 3 days before re-asking; system prompt will not reappear once denied. | references/privacy-permissions.md › Don't Ask Again (Within Session) | permission re-prompt logic |
| IOS-82 | Show per-permission status (Allowed / While Using / Off / Not Asked) in settings. | references/privacy-permissions.md › Permission Status Indicators | Settings sheet, Location item |
| IOS-83 | Usage string format "[App] [action] to [user benefit]"; avoid generic "improve your experience". | references/privacy-permissions.md › Usage String Best Practices | permission copy |
| IOS-84 | Provide data transparency and deletion options (download my data, delete account). | references/privacy-permissions.md › Data Deletion Options | Profile/Settings, offline sync data |
| IOS-85 | Test all permission states: never requested, authorized, denied, restricted, limited, provisional. | references/privacy-permissions.md › Test All States | location state QA |
| IOS-86 | Widgets: glanceable, not mini-apps; small = one tap target, essential info; medium 2-4 items; no stale data. | references/widgets-extensions.md › Widget Content Guidelines | Tonight's sky / weather peek card |
| IOS-87 | Share flow: show preview of shared content, minimal options, complete in under 10 seconds, clear success/error feedback. | references/widgets-extensions.md › Share Extensions | itinerary Share sheet |
| IOS-88 | Universal link/deep link: show content immediately without login, parse robustly, fall back gracefully. | references/system-integration.md › Universal Links | shared trip links |
| IOS-89 | Handoff/state restore: continue where user left off, restore scroll/form state, never lose work. | references/system-integration.md › Handoff Guidelines | PWA state restore, offline sync |
| IOS-90 | Focus: respect notification settings; time-sensitive only for urgent, opted-in content. | references/system-integration.md › Focus & Notifications | notification design |

## Templates & checklists (verbatim structure, condensed wording)
- Pre-permission screen (references/privacy-permissions.md › The Pre-Permission Pattern): icon; headline stating benefit; 2-3 line explanation incl. data handling; primary button "Allow Camera"; secondary text "Maybe Later".
- Permission-denied screen (› Handling Denied Permissions): title "X Access Needed"; one line explaining what to enable in Settings; primary "Open Settings"; secondary "Not Now".
- Alert structure (references/components.md › Alert Structure): Title = action question; message = brief consequence; destructive verb button left; Cancel right.
- When to confirm table (› When to Confirm): delete single = sometimes; delete multiple = yes; discard unsaved = yes; log out = usually not; send = no; purchase = yes.
- Accessibility checklist (references/accessibility.md › Accessibility Checklist): labels on images; 44x44 targets; Dynamic Type; WCAG contrast; reduce motion; logical VoiceOver order; no color-only meaning.
- Search states (references/navigation.md › Search Behavior): inactive, active/focused, typing, results.
- Permission test matrix (references/privacy-permissions.md › Test All States): never requested, authorized, denied, restricted, limited, provisional.
- Settings permission list (› Permission Status Indicators): rows name + current state + chevron.

## Quick diagnostic (verbatim rows)
- Does the layout respect safe areas on all device sizes? | If No: content hidden behind hardware | Action: audit on iPhone SE and Pro Max; fix insets
- Are all touch targets at least 44 x 44pt? | Mis-taps and accessibility failures | Increase tap areas
- Does the app work fully in Dark Mode? | Broken/unreadable UI | Replace hardcoded colors with semantic system colors
- Does text scale properly with Dynamic Type? | Excludes low-vision users | Use semantic text styles; test at largest setting
- Can a VoiceOver user complete every task? | App inaccessible to blind users | Add labels, values, hints to all interactive elements
- Are navigation patterns native iOS? | App feels foreign | Replace hamburger menus with tab bars; standard push/modal navigation

## Conflicts / cautions for this app
- Source is native SwiftUI/UIKit. Save2Go is a PWA: Dynamic Type, SF Symbols, haptic generators, Accessibility Inspector, and system confirmationDialog are not directly available. Translate: rem/relative units and `-apple-system-body`, inline SVG icons matching SF Symbols weight, `navigator.vibrate` (Android only; no iOS Safari support), custom sheet with focus management. Treat 44pt as 44 CSS px.
- IOS-13 bans FABs and hamburger menus; Save2Go has a radial FAB and an avatar menu. Treat as a flagged foreign pattern; weigh against existing design rather than mandating removal.
- IOS-41 (destructive left, Cancel right) conflicts with common Android/Material and likely the app's current order; pick one platform convention and be consistent.
- Source typography table conflicts internally: "Title: 17pt Medium" is unusual vs real iOS (Title is larger); use as given but verify against Apple HIG before enforcing.
- Source says tab bar remembers state and tapping active tab returns to root, and swipe-down dismisses modals: on a PWA, edge-swipe back is browser-controlled and may conflict with map panning and sheet drag.
- Widgets, App Clips, Live Activities, Siri, Handoff, Spotlight, SharePlay (widgets-extensions.md, system-integration.md) are out of reach for a home-screen PWA; only their principles (glanceable, restore state, deep links) apply.
- Dark Mode rule (accent needs lower brightness, higher saturation) should be checked against the violet accent on dark V6; the sibling refactoring-ui rule says desaturate accents on dark: the two sources disagree in direction.
- Haptic rules are advisory only for iOS PWA (no Vibration API in Safari).
