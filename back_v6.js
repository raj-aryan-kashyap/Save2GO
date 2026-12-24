/* ═══════════════════════════════════════════════════════════════════════════
   back_v6.js — the system Back gesture closes the top layer (UX-F-33, UX-A-17)
   Added 17 Dec 2026.

   Before: the app never touched browser history (no pushState / popstate anywhere),
   so Android Back — and the browser back button — left Save2Go from any sheet, dialog,
   trip or tab, losing the user's place.

   After: while anything "back-able" is on screen, the app keeps ONE guard entry in
   history. Back pops that entry and we close the top-most layer instead of leaving:
     1. dialogs and sheets, top-most first (z-index, then DOM order)
     2. the open trip  → back to the trips list
     3. Saved Spots / Itinerary tab → Map
   With nothing left (Map tab, nothing open) the guard is released and the next Back
   leaves the app, as people expect. iOS home-screen apps have no Back gesture, so
   nothing changes there.

   Rules (microinteractions: trigger → rules → feedback → loops):
   - Only one guard entry at a time; it is re-armed after each Back if something is
     still open, and released (history.back with a suppressed popstate) when the user
     closes the last layer with the on-screen controls.
   - A layer is closed through its OWN close function or button, so each surface keeps
     its rules (unsaved-changes prompt in the trip form, AI Assist Cancel, etc.).
   - Blocking loaders are consumed (Back does nothing) rather than leaving the app.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';
    if (!window.history || typeof history.pushState !== 'function') return;

    const $ = id => document.getElementById(id);
    const has = n => typeof window[n] === 'function';
    const call = (n, ...a) => { if (has(n)) { try { window[n](...a); return true; } catch (e) { console.warn('[back_v6]', n, e); } } return false; };

    function visible(el) {
        if (!el || !el.isConnected) return false;
        if (el.classList.contains('hidden')) return false;
        const s = getComputedStyle(el);
        if (s.display === 'none' || s.visibility === 'hidden' || parseFloat(s.opacity) === 0) return false;
        if (s.pointerEvents === 'none') return false;   // parked containers (e.g. itinFilterSheet) stay mounted but inert
        const r = el.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) return false;
        // Sheets parked off-screen with translateY(100%) count as closed
        return r.top < window.innerHeight - 24 && r.bottom > 0;
    }
    function zOf(el) {
        for (let p = el; p && p !== document.body; p = p.parentElement) {
            const z = parseInt(getComputedStyle(p).zIndex, 10);
            if (!isNaN(z)) return z;
        }
        return 0;
    }
    function clickClose(sheet) {
        const btns = [...sheet.querySelectorAll('.v6-sheet-close, [id$="Close"], [id$="CloseBtn"]')].filter(b => b.offsetParent !== null);
        const pref = btns.find(b => /^close|^back/i.test(b.getAttribute('aria-label') || '')) || btns[btns.length - 1];
        if (pref) { pref.click(); return true; }
        const ov = sheet.previousElementSibling;
        if (ov && ov.classList.contains('v6-sheet-overlay') && !ov.classList.contains('hidden')) { ov.click(); return true; }
        return false;
    }

    // Explicit layers: [element getter, close action]. Order does not matter; z-index decides.
    const LAYERS = [
        [() => $('v6Dialog'),                   el => { el.click(); }],                  // click on the backdrop = Cancel
        [() => document.querySelector('.v6-sgcal-ov'), () => call('_sgpCloseCalendar')],
        [() => $('sgpLimitOverlay'),            () => call('_sgpCloseLimit')],          // UX-D-32 (batch 20): "keep 10 places" chooser
        [() => $('aiAssistNotepadModal'),       () => { const c = $('aiAssistCancelBtn'); if (c && c.offsetParent !== null) c.click(); else call('closeAIAssistNotepad'); }],
        [() => $('sgPlannerPanel'),             () => call('_sgpClosePlanner')],
        [() => $('weatherDrawerSheet'),         () => call('closeWeatherDrawer')],
        [() => $('currencyDrawerSheet'),        () => call('closeCurrencyDrawer')],
        [() => $('cdPickerPanel'),              () => call('closeConverterCurrencyPicker')],   // inline picker closes before its sheet (D-C9)
        [() => $('mapDetailTrayHUD'),           () => call('dismissMapDetailTrayHUDCard')],
        [() => $('mapLayerStyleDropdownDeck'),  el => { el.classList.add('hidden'); }],   // UX-B-15 (batch 8): Escape / Back close the style menu
        [() => $('v6Hub'),                      () => { const b = $('v6HubBackdrop'); if (b) b.click(); }],
        [() => $('itinDetailMenuDrawer'),       () => call('closeItinDetailMenuDrawer')],
        [() => $('profileDrawer'),              () => call('toggleProfileDrawer', false)],
        [() => $('tasksDrawer'),                () => call('toggleTasksDrawer', false)],
        [() => $('settingsDrawer'),             () => call('toggleSettingsMenu', false)],
        [() => $('settingsConfirmModal'),       () => call('cancelSettingsConfirmModal')],
        [() => $('settingsPurgeModal'),         () => call('cancelSettingsPurgeModal')],
        [() => $('settingsResultModal'),        () => call('closeSettingsResultModal')],
        [() => $('quickAddModal'),              () => call('toggleQuickAddModal', false)],
        [() => $('itinCalendarModal'),          () => call('closeMultiDatePickerModal')],
        [() => $('customTimePickerModal'),      () => call('closeCustomTimePicker')],
        [() => $('noteExpandedOverlayHUD'),     () => call('manuallyCloseNoteOverlayHUD')],
        [() => $('thematicConfirmModal'),       () => call('closeThematicConfirm')],
        [() => $('itineraryWizardModalTray'),   () => call('toggleItineraryWizardModalTray', false)],
        [() => $('itineraryCreationDrawerModal'), () => call('toggleItineraryCreationDrawerForm', false)],
        [() => $('inlineUnscheduledSpotsDrawer'), () => call('closeInlineUnscheduledSpotDrawer')],
        [() => $('itinFilterSheet'),            () => call('closeItineraryFilterSheets')],
        [() => $('itinDayFilterSheet'),         () => call('closeItineraryFilterSheets')],
        [() => $('gpsInstructionsOverlayModal'), el => { const b = $('gpsModalPrimaryBtn'); if (b) b.click(); else el.classList.add('hidden'); }],
        [() => $('buildingItineraryLoaderPopup'), () => { /* blocking loader: consume Back, do nothing */ }],
    ];

    function openLayers() {
        const out = [];
        for (const [get, close] of LAYERS) {
            const el = get();
            if (visible(el)) out.push({ el, close });
        }
        document.querySelectorAll('.v6-sheet.is-open').forEach(el => {
            if (visible(el) && !out.some(o => o.el === el)) out.push({ el, close: clickClose });
        });
        if (document.querySelector('.fab-open')) out.push({ el: $('globalFloatingActionPlusButton') || document.body, close: () => call('closeFabMenuIfOpen'), z: 452 });
        out.forEach((o, i) => { o.z = o.z != null ? o.z : zOf(o.el); o.i = i; });
        out.sort((a, b) => (b.z - a.z) || (a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? 1 : -1));
        return out;
    }
    function activeTab() {
        if (document.body.classList.contains('v6-tab-list')) return 'list';
        if (document.body.classList.contains('v6-tab-itinerary')) return 'itinerary';
        return 'map';
    }
    function tripDetailOpen() {
        const dv = $('itineraryDetailView');
        return activeTab() === 'itinerary' && dv && !dv.classList.contains('hidden');
    }
    function consumable() {
        return openLayers().length > 0 || tripDetailOpen() || activeTab() !== 'map';
    }

    // Close one step. Returns a short label of what was closed (for tests / debugging).
    function stepBack() {
        const layers = openLayers();
        if (layers.length) {
            const top = layers[0];
            top.close(top.el);
            return top.el.id || top.el.className || 'layer';
        }
        if (tripDetailOpen()) { call('closeItineraryDetailView'); return 'trip'; }
        if (activeTab() !== 'map') { call('switchMasterMenuDashboardTab', 'map'); return 'tab'; }
        return '';
    }

    let armed = false;        // our guard entry is on top of history
    let suppressPop = 0;      // popstates caused by our own history.back()
    let checkTimer = null;

    function arm() {
        if (armed) return;
        history.pushState({ s2gBackGuard: true }, '', location.href);
        armed = true;
    }
    function disarm() {
        if (!armed) return;
        armed = false;
        suppressPop++;
        history.back();
    }
    // ── UX-A-17 (17 Dec 2026): every layer behaves like a real modal ─────────────
    // Before: Profile, Settings, Tasks, GPS and confirm dialogs had no aria-modal, no focus
    // move, no focus trap, no focus return, and Escape was handled per sheet (sometimes two
    // layers closed on one press). Now: the top layer gets role/aria-modal, focus moves into
    // it, Tab stays inside it, Escape closes exactly one layer, and focus returns to the
    // control that opened it.
    const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    let topEl = null;
    const openers = new Map();      // layer element → element focused before it opened
    function isRealLayer(el) { return el && el.id !== 'globalFloatingActionPlusButton' && el !== document.body; }
    function focusables(el) { return [...el.querySelectorAll(FOCUSABLE)].filter(x => x.offsetParent !== null && !x.closest('[inert]')); }
    // ── UX-0-08 (batch 35, 23 Dec 2026): real dialog semantics for every modal ──────────────────────
    // Before: 26 of 39 modal roots lacked role="dialog"/"alertdialog", aria-modal or an accessible name
    // (VoiceOver said "group" or read the first button). Now every layer root in LAYERS, every .v6-sheet and
    // every [role=dialog] gets: role (alertdialog for confirm/result/error dialogs, RUI-85), aria-modal="true"
    // and aria-labelledby pointing at its visible title (or an aria-label when it has no title). A wrapper whose
    // child already is the dialog completes the child instead, so dialogs never nest. Runs at start and again
    // on every open (syncFocus), so dialogs built later by JS get the same treatment.
    const DLG_ALERT = new Set(['settingsConfirmModal', 'settingsPurgeModal', 'settingsResultModal', 'thematicConfirmModal', 'gpsInstructionsOverlayModal', 'v6Dialog']);
    const DLG_NAME = { buildingItineraryLoaderPopup: 'Building your trip', customTimePickerModal: 'Choose a time', itinCalendarModal: 'Choose dates',
        noteExpandedOverlayHUD: 'Note', mapDetailTrayHUD: 'Spot details', v6SpotsSheet: 'Spots in view', userModal: 'Choose your profile' };
    let dlgSeq = 0;
    function hasName(el) {
        if ((el.getAttribute('aria-label') || '').trim()) return true;
        const lb = el.getAttribute('aria-labelledby');
        return !!lb && lb.split(/\s+/).every(id => { const t = document.getElementById(id); return t && t.textContent.trim(); });
    }
    function dialogize(el) {
        if (!el || el.nodeType !== 1 || el === document.body || el.id === 'globalFloatingActionPlusButton') return;
        // UX-0-06 (batch 36): one grabber rule: decorative, hidden from screen readers (Close/Escape/Back are the routes)
        el.querySelectorAll('.v6-sheet-handle').forEach(h => h.setAttribute('aria-hidden', 'true'));
        if (el.classList.contains('v6-sheet-overlay')) return;   // a scrim, not the dialog (its .v6-sheet is handled itself)
        const own = el.getAttribute('role') || '';
        let inner = /dialog/.test(own) ? null : el.querySelector('[role="dialog"], [role="alertdialog"]');
        // Profile / Settings / Tasks put role="dialog" on the scrolling body, which left their title and Close button
        // outside the modal (hidden from VoiceOver by aria-modal). Move the semantics up to the whole sheet.
        if (inner && [...el.querySelectorAll('button, [href], input, select, textarea')].some(b => !inner.contains(b))) {
            ['role', 'aria-modal', 'aria-label', 'aria-labelledby'].forEach(a => {
                if (inner.hasAttribute(a) && !el.hasAttribute(a)) el.setAttribute(a, inner.getAttribute(a));
                inner.removeAttribute(a);
            });
            inner = null;
        }
        const t = inner || el;
        if (!/dialog/.test(t.getAttribute('role') || '')) t.setAttribute('role', DLG_ALERT.has(el.id) ? 'alertdialog' : 'dialog');
        t.setAttribute('aria-modal', 'true');
        if (hasName(t)) return;
        const h = [...t.querySelectorAll('h1, h2, h3, h4, .v6-sheet-title, [id$="Title"], [class*="-title"]')]
            .find(x => x.closest('[role="dialog"], [role="alertdialog"]') === t && x.textContent.trim() && x.textContent.trim().length < 80);
        const hEmpty = h ? null : [...t.querySelectorAll('[id$="Title"]')].find(x => x.closest('[role="dialog"], [role="alertdialog"]') === t);   // filled in on open
        if (h || hEmpty) { const x = h || hEmpty; if (!x.id) x.id = 's2gDlgTitle' + (++dlgSeq); t.setAttribute('aria-labelledby', x.id); }
        else if (DLG_NAME[el.id]) t.setAttribute('aria-label', DLG_NAME[el.id]);
    }
    function dialogizeAll() {
        for (const [get] of LAYERS) { try { dialogize(get()); } catch (_) {} }
        document.querySelectorAll('.v6-sheet, [role="dialog"], [role="alertdialog"]').forEach(dialogize);
    }
    window.s2gDialogize = dialogize;   // for dialogs created later by other files
    // UX-E-11 (batch 40, 23 Dec 2026): a dialog that focuses its own field at once (AI Assist) names its opener first,
    // so focus can return there on close. Before: the opener was read 160 ms later, after the textarea had focus.
    window.s2gNoteOpener = (layer, el) => { if (layer && el && el !== document.body && !layer.contains(el)) openers.set(layer, el); };

    function syncFocus() {
        const layers = openLayers();
        const next = layers.length ? layers[0].el : null;
        if (next === topEl) return;
        const prev = topEl; topEl = next;
        // a layer closed (or got covered): give focus back to whatever opened it
        if (prev && !layers.some(l => l.el === prev)) {
            const back = openers.get(prev); openers.delete(prev);
            if (back && back.isConnected && (back.offsetParent !== null || getComputedStyle(back).position === 'fixed') && (!next || next.contains(back)) /* UX-E-11 (batch 40): a fixed + button counts as visible */) { try { back.focus({ preventScroll: true }); } catch (_) {} }
        }
        if (!isRealLayer(next)) return;
        if (!openers.has(next)) {
            const a = document.activeElement;
            openers.set(next, (a && a !== document.body && !next.contains(a)) ? a : null);
        }
        // UX-0-08 (batch 35, 23 Dec 2026): one shared helper gives the layer role + aria-modal + a name.
        // Before: only role/aria-modal were added here (no name), and a wrapper whose child already was the
        // dialog (Profile, Tasks, Settings bodies) became a dialog inside a dialog.
        dialogize(next);
        if (!next.contains(document.activeElement)) {
            // Focus the dialog itself (screen readers read its name; no keyboard pops up)
            const target = next.querySelector('[role="dialog"], [role="alertdialog"]') || next;
            if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
            try { target.focus({ preventScroll: true }); } catch (_) {}
        }
    }
    window.addEventListener('keydown', e => {
        if (e.key !== 'Escape' && e.key !== 'Tab') return;
        const layers = openLayers(); if (!layers.length) return;
        const top = layers[0];
        if (e.key === 'Escape') {
            // one press closes exactly one layer; stop the per-sheet handlers from closing more
            e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
            top.close(top.el);
            scheduleCheck(250);
            return;
        }
        if (!isRealLayer(top.el)) return;
        const f = focusables(top.el); if (!f.length) { e.preventDefault(); return; }
        const first = f[0], last = f[f.length - 1], a = document.activeElement;
        if (e.shiftKey && (a === first || !top.el.contains(a))) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && (a === last || !top.el.contains(a))) { e.preventDefault(); first.focus(); }
    }, true);

    // ── UX-0-06 (batch 36, 23 Dec 2026): closed sheets are out of reach; the + button never sits over a sheet ──
    // Before: 41 controls inside closed, off-screen sheets (filter sheets, route, privacy, day, spots…) were still in
    // the Tab order and the accessibility tree, and the + button could be drawn over the currency sheet when another
    // close path called _setFabsVisible(true). Now: .v6-sheet:not(.is-open) is visibility:hidden after its slide
    // (style.css); the older parked containers below get inert + aria-hidden while parked (un-parked at once by the
    // MutationObserver when they open); and body.s2g-layer-open hides the + button while any sheet or dialog is up.
    const PARKED = ['unifiedFilterSheet', 'itinFilterSheet', 'itinDayFilterSheet'];
    const NO_FAB_HIDE = new Set(['v6Hub', 'mapLayerStyleDropdownDeck']);
    function syncParked() {
        PARKED.forEach(id => {
            const el = $(id); if (!el) return;
            const parked = !visible(el);   // inert changes neither layout nor pointer-events, so this is stable
            if (parked && !el.hasAttribute('data-s2g-parked')) { el.setAttribute('data-s2g-parked', ''); el.inert = true; el.setAttribute('aria-hidden', 'true'); }
            else if (!parked && el.hasAttribute('data-s2g-parked')) { el.removeAttribute('data-s2g-parked'); el.inert = false; el.removeAttribute('aria-hidden'); }
        });
        const real = openLayers().filter(l => isRealLayer(l.el) && !NO_FAB_HIDE.has(l.el.id));
        document.body.classList.toggle('s2g-layer-open', real.length > 0);
    }
    function check() {
        checkTimer = null;
        if (consumable()) arm(); else disarm();
        // UX-E-11 (batch 40, 23 Dec 2026): un-hide the + button first, then return focus. Before: focus went back to the
        // + button while body.s2g-layer-open still hid it, so it was dropped (Add a spot / AI Assist closed to <body>).
        // (on open the opener is recorded first, before the + button is hidden)
        const opening = openLayers().length > 0;
        if (opening) { try { syncFocus(); } catch (err) { console.warn('[back_v6] focus', err); } }
        try { syncParked(); } catch (err) { console.warn('[back_v6] park', err); }
        if (!opening) { try { syncFocus(); } catch (err) { console.warn('[back_v6] focus', err); } }
    }
    function scheduleCheck(ms) {
        if (checkTimer) clearTimeout(checkTimer);
        checkTimer = setTimeout(check, ms == null ? 160 : ms);
    }

    window.addEventListener('popstate', () => {
        if (suppressPop > 0) { suppressPop--; scheduleCheck(); return; }
        if (!armed) return;            // a Back we did not guard: let it through
        armed = false;                 // the guard entry has just been consumed
        stepBack();
        scheduleCheck(350);            // re-arm after the close animation if more is open
    });

    // Watch for layers opening/closing. Map panes animate constantly, so ignore Leaflet.
    const mo = new MutationObserver(muts => {
        for (const m of muts) {
            const t = m.target;
            if (t.nodeType === 1 && t.closest && t.closest('.leaflet-container')) continue;
            // UX-0-06 (batch 36): a parked container that is opening is un-parked now (microtask), not 160 ms later,
            // so a tap or a focus() right after open is never swallowed by inert.
            PARKED.forEach(id => { const el = $(id); if (el && el.hasAttribute('data-s2g-parked') && visible(el)) { el.removeAttribute('data-s2g-parked'); el.inert = false; el.removeAttribute('aria-hidden'); } });
            scheduleCheck();
            return;
        }
    });
    function start() {
        mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
        scheduleCheck(500);
        try { dialogizeAll(); } catch (e) { console.warn('[back_v6] dialogs', e); }
        setTimeout(() => { try { dialogizeAll(); } catch (_) {} }, 4000);   // after the V6 files build their sheets
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

    /* ── UX-0-06 · UX-B-02 · UX-C-08 · UX-F-08 (batch 36, 23 Dec 2026): ONE drag-to-dismiss for every sheet ──────
       Before: every V6 sheet, the spot card and the Profile/Settings/Tasks sheets drew a 36×4 px grabber that did
       nothing (no drag code anywhere outside the agenda reorder); the only ways out were ✕, scrim, Escape and Back.
       Now: on the TOP open layer, a drag that starts on the grabber, the header, the top 32 px of the sheet, or on the
       content while its scroll box is at the top and the move is downward, moves the sheet with the finger (CSS
       `translate`, so it composes with each sheet's own transform and with the spot card's fill animation). Release
       past 25 % of the sheet height (or a flick ≥ 0.5 px/ms after ≥ 30 px) closes the sheet through the SAME close
       action Back and Escape use (LAYERS / ✕ button), so unsaved-changes prompts, focus return and the history guard
       stay right. A shorter drag springs back. If the close is intercepted (e.g. the trip form asks "Discard this
       trip?"), the sheet springs back under the dialog. Reduce Motion: no slide or spring, the sheet just closes or
       returns. Inputs, sliders, the map, the agenda reorder grip and sideways drags never start a dismiss.
       Grabber rule (one rule everywhere): the grabber is decorative (aria-hidden) with a 44 px tall touch strip; every
       sheet keeps its visible Close button, Escape and Back for keyboard, switch and VoiceOver users (DET-11, MI-06). */
    const GRAB_ZONE = '.v6-sheet-handle, .v6-sheet-head, .v6-spot-head, .v6-wx-head, [data-sheet-grab]';
    const SURFACE = '.v6-sheet, .v6-sheet-body, .v6-sgcal, .weather-drawer-sheet, #mapDetailTrayHUD';
    const NO_DRAG = 'input, textarea, select, [contenteditable="true"], [role="slider"], .leaflet-container, [data-act="grip"], [data-no-sheet-drag]';
    /* UX-C-08 (batch 53, 24 Dec 2026): snap points for sheets that opt in with data-s2g-snap="half" (the filter
       sheet on the Trips tab). Before: one height (90 dvh) and a drag could only close. Now: full ↔ half (55 dvh,
       class .is-half) by dragging the grabber/header; a drag down from half closes as before. Announced politely. */
    const snapHalf = el => !!(el && el.getAttribute && el.getAttribute('data-s2g-snap') === 'half');
    function setSnap(el, pos) {
        el.classList.toggle('is-half', pos === 'half');
        let live = document.getElementById('s2gSnapLive');
        if (!live) { live = document.createElement('div'); live.id = 's2gSnapLive'; live.className = 'sr-only'; live.setAttribute('aria-live', 'polite'); document.body.appendChild(live); }
        live.textContent = pos === 'half' ? 'Sheet at half height' : 'Sheet expanded';
    }
    window.s2gSheetSnap = setSnap;
    const reduceMotion = () => (typeof window.s2gReduceMotion === 'function' ? window.s2gReduceMotion() : matchMedia('(prefers-reduced-motion: reduce)').matches);
    let drag = null, suppressClickUntil = 0;
    function scrollBox(t, surf) {
        for (let p = t; p && p.nodeType === 1; p = p.parentElement) {
            const oy = getComputedStyle(p).overflowY;
            if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight + 1) return p;
            if (p === surf) break;
        }
        return null;
    }
    function setT(el, px, ms) {
        el.style.transition = ms ? `translate ${ms}ms cubic-bezier(0.2, 0.8, 0.2, 1)` : 'none';
        el.style.translate = px ? `0 ${px}px` : '';
    }
    function endDrag(el, restoreTransition) {
        el.style.translate = ''; el.style.transition = restoreTransition || '';
        el.removeAttribute('data-s2g-dragging');
    }
    function onDown(e) {
        if (drag || (e.button != null && e.button > 0) || e.isPrimary === false) return;
        const layers = openLayers(); if (!layers.length) return;
        const top = layers[0]; if (!isRealLayer(top.el)) return;
        const t = e.target; if (!t || !t.closest || !top.el.contains(t)) return;
        if (t.closest(NO_DRAG)) return;
        let surf = t.closest(SURFACE);
        if (!surf || !(top.el === surf || top.el.contains(surf) || surf.contains(top.el))) return;
        if (surf.closest('.v6-sheet') && surf.closest('.v6-sheet') !== surf && top.el.contains(surf.closest('.v6-sheet'))) surf = surf.closest('.v6-sheet');
        const r = surf.getBoundingClientRect();
        const inGrab = !!t.closest(GRAB_ZONE) || (e.clientY - r.top) < 32;
        const sc = inGrab ? null : scrollBox(t, surf);
        if (sc && sc.scrollTop > 0) return;                      // the content scrolls first (IOS-44)
        drag = { id: e.pointerId, top, surf, x0: e.clientX, y0: e.clientY, sc, on: false, dy: 0, h: r.height, last: [] };
    }
    function onMove(e) {
        if (!drag || e.pointerId !== drag.id) return;
        const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
        if (!drag.on) {
            if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
            // UX-C-08 (batch 53): a half-height sheet (data-s2g-snap="half" + .is-half) can also be dragged UP to full
            drag.up = dy < 0 && snapHalf(drag.surf) && drag.surf.classList.contains('is-half') && Math.abs(dy) > Math.abs(dx);
            if (!drag.up && (dy <= 0 || Math.abs(dx) > Math.abs(dy) || (drag.sc && drag.sc.scrollTop > 0))) { drag = null; return; }
            drag.on = true;
            drag.trans = drag.surf.style.transition;
            drag.surf.setAttribute('data-s2g-dragging', '');
            const a = document.activeElement;                    // keyboard down first (C-08 / F-08 edge case)
            if (a && drag.surf.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) a.blur();
            try { drag.surf.setPointerCapture && drag.surf.setPointerCapture(e.pointerId); } catch (_) {}
        }
        if (drag.up) {                                           // grow the half sheet with the finger
            drag.dy = Math.min(0, dy);
            drag.surf.style.transition = 'none';
            drag.surf.style.height = drag.surf.style.maxHeight = Math.min(innerHeight * 0.9, drag.h - drag.dy) + 'px';
            if (e.cancelable) e.preventDefault();
            return;
        }
        drag.dy = Math.max(0, dy);
        drag.last.push([e.timeStamp || performance.now(), drag.dy]); if (drag.last.length > 5) drag.last.shift();
        setT(drag.surf, drag.dy, 0);
        if (e.cancelable) e.preventDefault();
    }
    function onUp(e) {
        if (!drag || e.pointerId !== drag.id) return;
        const g = drag; drag = null;
        if (!g.on) return;
        suppressClickUntil = Date.now() + 400;                   // the lift after a drag is not a tap
        const rm = reduceMotion();
        if (g.up) {                                              // UX-C-08 (batch 53): half → full past 40 px
            g.surf.style.height = g.surf.style.maxHeight = ''; g.surf.style.transition = g.trans || '';
            g.surf.removeAttribute('data-s2g-dragging');
            if (-g.dy > 40 && e.type !== 'pointercancel') setSnap(g.surf, 'full');
            return;
        }
        const L = g.last, v = L.length > 1 ? (L[L.length - 1][1] - L[0][1]) / Math.max(1, L[L.length - 1][0] - L[0][0]) : 0;
        const canHalf = snapHalf(g.surf) && !g.surf.classList.contains('is-half');
        // UX-C-08 (batch 53): a full sheet that can be half-height: past 60 % (or a hard flick past 45 %) closes,
        // past 15 % rests at half height, less springs back. Every other sheet keeps the batch 36 rule (25 % / flick).
        const dismiss = e.type !== 'pointercancel' && (canHalf
            ? (g.dy > g.h * 0.6 || (v >= 0.8 && g.dy > g.h * 0.45))
            : (g.dy > g.h * 0.25 || (v >= 0.5 && g.dy >= 30)));
        if (!dismiss && canHalf && e.type !== 'pointercancel' && g.dy > g.h * 0.15) {
            endDrag(g.surf, g.trans); setSnap(g.surf, 'half');
            return;
        }
        if (!dismiss) {
            if (rm) endDrag(g.surf, g.trans);
            else { setT(g.surf, 0, 200); setTimeout(() => { if (!drag || drag.surf !== g.surf) endDrag(g.surf, g.trans); }, 220); }
            return;
        }
        if (!rm) setT(g.surf, Math.max(g.h, 200) + 40, 200); else endDrag(g.surf, g.trans);
        suppressClickUntil = 0;                                  // the close action may itself click the ✕ button
        try { g.top.close(g.top.el); } catch (err) { console.warn('[back_v6] drag close', err); }
        suppressClickUntil = Date.now() + 400;
        scheduleCheck(250);
        // Did something stop the close (unsaved-changes prompt)? Then spring back under it.
        setTimeout(() => {
            const now = openLayers();
            const intercepted = now.some(l => l.el === g.top.el) && now[0] && now[0].el !== g.top.el
                && !(g.top.el.classList.contains('v6-sheet') && !g.top.el.classList.contains('is-open'));
            if (intercepted) { if (rm) endDrag(g.surf, g.trans); else { setT(g.surf, 0, 200); setTimeout(() => endDrag(g.surf, g.trans), 220); } }
            else setTimeout(() => endDrag(g.surf, g.trans), rm ? 0 : 380);   // the sheet's own close has hidden it by now
        }, 140);
    }
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('pointermove', onMove, true);
    document.addEventListener('pointerup', onUp, true);
    document.addEventListener('pointercancel', onUp, true);
    // Touch: once a sheet drag has started, stop the browser from scrolling the content under it.
    document.addEventListener('touchmove', e => { if (drag && drag.on && e.cancelable) e.preventDefault(); }, { capture: true, passive: false });
    document.addEventListener('click', e => { if (Date.now() < suppressClickUntil) { e.preventDefault(); e.stopPropagation(); suppressClickUntil = 0; } }, true);

    // Exposed for QA and for future code that opens layers without DOM changes
    window.v6Back = { stepBack, check, openLayers: () => openLayers().map(o => o.el.id || o.el.className), state: () => ({ armed, suppressPop, consumable: consumable() }) };
})();

/* ═══════════════════════════════════════════════════════════════════════════
   UX-A-36 (batch 25, 23 Dec 2026): return people to where they left off after a reload, an update reload or
   an iOS eviction. Before: every cold start opened on Map (activeTabID = 'map'), so a trip day had to be found again.
   Now: one key, s2g_resume_v1 = {tab, tripId, day, scroll, user, ts}, saved on tab / trip / day change, every 4 s
   while something changed, and when the app is hidden. On launch, within 12 h and for the same profile, the tab,
   the open trip and day and the list scroll come back. Only lightweight UI state: never a sheet or dialog.
   A shared-trip link (#trip=…) wins over the restore. A trip deleted meanwhile falls back to the trips list.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';
    const KEY = 's2g_resume_v1', MAX_AGE = 12 * 60 * 60 * 1000;
    const g = n => { try { return window.eval(n); } catch (_) { return undefined; } };
    const $ = id => document.getElementById(id);
    let restoring = true, last = '';
    function scroller(st) {
        if (st.tab === 'list') return $('gesture-touch-container');
        if (st.tab === 'itinerary') return st.tripId ? $('itineraryTimelineScrollContainer') : $('itineraryMasterListScroll');
        return null;
    }
    function current() {
        const tab = g('activeTabID') || 'map';
        const dv = $('itineraryDetailView');
        const inTrip = tab === 'itinerary' && dv && !dv.classList.contains('hidden');
        const st = { tab, tripId: inTrip ? (g('activeItineraryId') || null) : null, day: inTrip ? (g('activeItineraryDayTracker') || 0) : 0, user: g('currentUser') || '' };
        const sc = scroller(st); st.scroll = sc ? Math.round(sc.scrollTop) : 0;
        return st;
    }
    function save() {
        if (restoring) return;
        try {
            const st = current();
            const sig = JSON.stringify(st);
            if (sig === last) return;
            last = sig; st.ts = Date.now();
            localStorage.setItem(KEY, JSON.stringify(st));
        } catch (_) { /* storage full: resume is a nicety, never an error */ }
    }
    window.s2gResumeSave = save;
    function read() {
        try {
            const st = JSON.parse(localStorage.getItem(KEY) || 'null');
            if (!st || !st.ts || Date.now() - st.ts > MAX_AGE) return null;
            return st;
        } catch (_) { return null; }
    }
    window.s2gResumeRead = read;
    const ready = () => {
        const ld = $('mapCanvasWarmupLoader'), lm = $('userModal');
        const loaderGone = !ld || ld.style.display === 'none' || ld.classList.contains('hidden') || getComputedStyle(ld).opacity === '0' || getComputedStyle(ld).display === 'none';
        return loaderGone && (!lm || lm.classList.contains('hidden')) && typeof window.switchMasterMenuDashboardTab === 'function';
    };
    function restore() {
        const st = read();
        if (!st || st.tab === 'map' || /^#trip=/.test(location.hash) || st.user !== (g('currentUser') || '')) { restoring = false; return; }
        let tries = 0;
        const t = setInterval(() => {
            if (++tries > 60) { clearInterval(t); restoring = false; return; }   // 18 s: give up quietly, stay where we are
            if (!ready()) return;
            if (g('activeTabID') !== st.tab) window.switchMasterMenuDashboardTab(st.tab);
            if (st.tab === 'itinerary' && st.tripId) {
                const list = g('savedItineraries') || [];
                const it = list.find(i => i && i.id === st.tripId);
                if (!it) { if (tries < 40) return; }   // trips may still be loading; after ~12 s fall back to the trips list
                else if (typeof window.v6OpenTripDay === 'function') window.v6OpenTripDay(st.tripId, Math.min(Math.max(0, st.day | 0), Math.max(0, (it.days || []).length - 1)));
            }
            clearInterval(t);
            setTimeout(() => {
                const sc = scroller(current());
                if (sc && st.scroll && (!st.tripId || g('activeItineraryId') === st.tripId)) sc.scrollTop = st.scroll;
                restoring = false; save();
            }, 450);
        }, 300);
    }
    function hook() {
        ['switchMasterMenuDashboardTab', 'openItineraryDetailView', 'closeItineraryDetailView', 'v6OpenTripDay'].forEach(n => {
            const o = window[n]; if (typeof o !== 'function' || o.__resume) return;
            window[n] = function () { const r = o.apply(this, arguments); setTimeout(save, 50); return r; };
            window[n].__resume = true;
        });
        setInterval(save, 4000);
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(); });
        window.addEventListener('pagehide', save);
        restore();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(hook, 0)); else setTimeout(hook, 0);
})();

// ── UX-0-23 (batch 52, 24 Dec 2026): keep Save / the primary button above the on-screen keyboard ─────────────────
// Before: sheets sit at bottom:0 of the layout viewport; on iPhone the keyboard shrinks only the visual viewport,
// so a sheet's footer (Save, Apply, Add) stayed under the keyboard while typing. Now: when an input inside an open
// .v6-sheet has focus and visualViewport is more than 80 px shorter than the window, that sheet is lifted by the
// keyboard height and capped to the visible height (header and footer stay, the body scrolls), and the field is
// scrolled into view. Android (which resizes the window) gets 0 lift. Cleared on blur / keyboard close.
(function () {
    const isField = a => a && ((/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !/^(checkbox|radio|button|submit|range|color|file)$/i.test(a.type || '')) || a.isContentEditable);
    // the sheet that holds the field: a V6 sheet (lifted by `bottom`), or a modal sheet inside a bottom-aligned
    // scrim (Add a spot, AI Assist, trip form: the scrim gets bottom padding instead)
    function hostOf(a) {
        if (!a || !a.closest) return null;
        const sh = a.closest('.v6-sheet.is-open');
        if (sh) return { sheet: sh, scrim: null };
        const m = a.closest('.v6-modal-sheet, #itineraryCreationDrawerModal > div');
        return m && m.parentElement ? { sheet: m, scrim: m.parentElement } : null;
    }
    function clear(el) { el.classList.remove('s2g-kb', 's2g-kb-host'); el.style.removeProperty('--s2g-kb'); el.style.removeProperty('--s2g-vvh'); }
    function lift() {
        const vv = window.visualViewport, ih = window.innerHeight;
        const kb = vv ? Math.max(0, Math.round(ih - (vv.offsetTop + vv.height))) : 0;
        const a = document.activeElement;
        const h = kb > 80 && isField(a) ? hostOf(a) : null;
        document.querySelectorAll('.s2g-kb, .s2g-kb-host').forEach(el => { if (!h || (el !== h.sheet && el !== h.scrim)) clear(el); });
        document.body.classList.toggle('s2g-kb-open', !!h);
        if (!h) return 0;
        [h.sheet, h.scrim].forEach(el => { if (el) { el.style.setProperty('--s2g-kb', kb + 'px'); el.style.setProperty('--s2g-vvh', Math.round(vv.height) + 'px'); } });
        h.sheet.classList.add('s2g-kb');
        if (h.scrim) h.scrim.classList.add('s2g-kb-host');
        requestAnimationFrame(() => { try { a.scrollIntoView({ block: 'nearest' }); } catch (_) {} });
        return kb;
    }
    window.s2gKbLift = lift;
    const vv = window.visualViewport;
    if (vv && vv.addEventListener) { vv.addEventListener('resize', lift); vv.addEventListener('scroll', lift); }
    document.addEventListener('focusin', () => setTimeout(lift, 60));
    document.addEventListener('focusout', () => setTimeout(lift, 60));
})();
