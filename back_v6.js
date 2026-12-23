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
    function syncFocus() {
        const layers = openLayers();
        const next = layers.length ? layers[0].el : null;
        if (next === topEl) return;
        const prev = topEl; topEl = next;
        // a layer closed (or got covered): give focus back to whatever opened it
        if (prev && !layers.some(l => l.el === prev)) {
            const back = openers.get(prev); openers.delete(prev);
            if (back && back.isConnected && back.offsetParent !== null && (!next || next.contains(back))) { try { back.focus({ preventScroll: true }); } catch (_) {} }
        }
        if (!isRealLayer(next)) return;
        if (!openers.has(next)) {
            const a = document.activeElement;
            openers.set(next, (a && a !== document.body && !next.contains(a)) ? a : null);
        }
        const role = next.getAttribute('role');
        if (!role) next.setAttribute('role', 'dialog');
        if ((next.getAttribute('role') || '').indexOf('dialog') >= 0) next.setAttribute('aria-modal', 'true');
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

    function check() {
        checkTimer = null;
        if (consumable()) arm(); else disarm();
        try { syncFocus(); } catch (err) { console.warn('[back_v6] focus', err); }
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
            scheduleCheck();
            return;
        }
    });
    function start() {
        mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
        scheduleCheck(500);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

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
