// UX-0-20 (batch 37, 23 Dec 2026): dates and times here use s2gUiLocale() / s2gTimeOpts() (aap.js), so they follow the phone's
// locale and 12/24 h. Before: [] / undefined (browser default) or forced 'en-US'.
// ================================================================
//  filter_v6.js  —  Save2Go V6 filter sheet
//
//  Replaces the old 4-page filter sheet with one page:
//    Search (AI | Keyword) → AI tag refinement → Saved searches
//    City (with counts) → Show (Starred only / Hide done)
//    Categories (with counts) → Trip day → Clear all · Show N spots
//
//  All filtering still runs through the existing app state and functions
//  (checkedCitiesStateArray, checkedFilterStateArray, activeItineraryFilter,
//  showStarredOnly, hideCompletedSpotsStateBool, smart_search.js filters,
//  getFilteredDatasetRows …).  The old sheet stays in the DOM, hidden, so
//  smart_search.js keeps its elements.
//
//  UX rules enforced here:
//    • Nothing the user chose is removed silently (toast + Undo or "paused").
//    • Every option shows how many spots it leads to before you tap it.
//    • Searches with 0 results are never saved / switched on.
// ================================================================
(function () {
    'use strict';

    const $   = id => document.getElementById(id);
    const has = n => typeof window[n] === 'function';
    const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const LS_MODE   = 'v6_search_mode';
    const LS_PAUSED = 'v6_paused_categories';

    // ── App state readers / writers (classic-script `let` globals) ──────────
    const G = {
        tab:      () => { try { return activeTabID; } catch (_) { return 'map'; } },
        spots:    () => { try { return travelSpots || []; } catch (_) { return []; } },
        city:     () => { try { return checkedCitiesStateArray[0] || null; } catch (_) { return null; } },
        cats:     () => { try { return checkedFilterStateArray.slice(); } catch (_) { return []; } },
        itin:     () => { try { return activeItineraryFilter || null; } catch (_) { return null; } },
        itins:    () => { try { return savedItineraries || []; } catch (_) { return []; } },
        starred:  () => { try { return G.tab() === 'itinerary' ? !!itinShowStarredOnly : !!showStarredOnly; } catch (_) { return false; } },
        hideDone: () => { try { return !!hideCompletedSpotsStateBool; } catch (_) { return true; } },
        filters:  () => { try { return _ssFilters; } catch (_) { return []; } },
        active:   () => { try { return _ssActiveIds; } catch (_) { return new Set(); } },
        chip:     () => { try { return _ssChipState; } catch (_) { return null; } },
    };
    const isStar = s => ['high', '🔥', 'must do', 'starred'].includes(String(s.priority || '').toLowerCase());
    const isDone = s => String(s.status || '').toLowerCase().trim() === 'done';
    const catsOf = s => String(s.category || '').split(',').map(c => c.trim()).filter(Boolean);

    function setCities(arr) {
        checkedCitiesStateArray = arr;
        localStorage.setItem('compass_active_cities', JSON.stringify(arr));
        document.querySelectorAll('#cityHUDChecklistContainer input[type="checkbox"]').forEach(cb => { cb.checked = arr.includes(cb.value); });
        if (has('updateCityHUDTriggerButtonLabelText')) updateCityHUDTriggerButtonLabelText();
    }
    function setCats(arr) {
        checkedFilterStateArray = arr;
        localStorage.setItem('compass_active_filters', JSON.stringify(arr));
    }
    function refreshData() {
        if (G.tab() === 'itinerary') {
            if (has('renderItineraryMasterDashboardWorkspace')) renderItineraryMasterDashboardWorkspace();
        } else {
            if (has('renderList')) renderList();
            if (has('plotDynamicMarkersOnCanvasMap')) plotDynamicMarkersOnCanvasMap();
            if (has('checkForNearbyHiddenSpots')) checkForNearbyHiddenSpots();
        }
        if (has('updateHeaderBadgeHUDCounters')) updateHeaderBadgeHUDCounters();
        if (has('v6RefreshSpotsPill')) v6RefreshSpotsPill();
    }

    // ── Counting (mirrors getFilteredDatasetRows in aap.js) ─────────────────
    function passShow(s) {
        if (G.hideDone() && isDone(s)) return false;
        if (G.tab() !== 'itinerary' && G.starred() && !isStar(s)) return false;
        return true;
    }
    function passCustom(s, ids) { return !ids || ids.has(String(s.rowid)); }
    function customIds() { return has('getActiveCustomFilterRowIds') ? getActiveCustomFilterRowIds() : null; }
    function resultCount() { try { return has('getFilteredDatasetRows') ? getFilteredDatasetRows().length : 0; } catch (_) { return 0; } }

    function cityStats() {
        const ids = customIds(), counts = {}; let all = 0;
        G.spots().forEach(s => {
            const c = String(s.city || '').trim(); if (!c) return;
            if (!(c in counts)) counts[c] = 0;
            if (!passShow(s) || !passCustom(s, ids)) return;
            counts[c]++; all++;
        });
        return { all, list: Object.entries(counts).sort((a, b) => b[1] - a[1]) };
    }
    function catStats(city) {
        const ids = customIds(), counts = {};
        G.spots().forEach(s => {
            if (city && String(s.city || '').trim() !== city) return;
            const cs = catsOf(s);
            cs.forEach(c => { if (!(c in counts)) counts[c] = 0; });
            if (!passShow(s) || !passCustom(s, ids)) return;
            cs.forEach(c => { counts[c]++; });
        });
        return Object.entries(counts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    }
    function scopeRowIds() {   // city + show (no categories / searches) — used for tag counts
        const city = G.city(), set = new Set();
        G.spots().forEach(s => { if ((!city || String(s.city || '').trim() === city) && passShow(s)) set.add(String(s.rowid)); });
        return set;
    }
    function itinCities() {
        const m = {};
        G.itins().forEach(i => { const c = String(i.city || '').trim(); if (c) m[c] = (m[c] || 0) + 1; });
        return Object.entries(m).sort((a, b) => b[1] - a[1]);
    }

    // ── Snackbar with optional Undo ─────────────────────────────────────────
    let _snackTimer = null;
    // UX-B-26 (batch 15, 21 Dec 2026): optional opts.top places the snackbar under the header, so it doesn't cover
    // an open map card (used by the Tasks "Show on map" jump).
    // UX-C-18 (batch 18, 21 Dec 2026): snacks with an action last 8 s by default (was 5 s), and a new snack no
    // longer wipes an earlier Undo: the older one moves up as #v6SnackPrev and keeps its own action and time
    // (at most 2 visible). Before: a second snack replaced the first, so its Undo was lost.
    // UX-A-16 (batch 24, 23 Dec 2026): a snackbar with an action pauses while it is pressed, hovered or has
    // keyboard focus (MI-87), for the newest and the stacked older one alike, and resumes with the time it had
    // left. Before: both kept counting down under the user's finger, so Undo could vanish mid-reach.
    function armSnack(el, ms, onEnd) {
        clearTimeout(el._t); el._left = ms; el._end = onEnd; el._until = Date.now() + ms;
        if (!el._paused) el._t = setTimeout(onEnd, ms);
        if (el._pausable) return;
        el._pausable = true;
        const pause = () => { if (el._paused || !el._end) return; el._paused = true; clearTimeout(el._t); el._left = Math.max(0, el._until - Date.now()); el.classList.add('is-held'); };
        const resume = () => {
            if (!el._paused) return;
            if (el.matches(':hover') || el.contains(document.activeElement)) return;
            el._paused = false; el.classList.remove('is-held');
            const left = Math.max(el._left || 0, 2000); el._until = Date.now() + left; el._t = setTimeout(el._end, left);
        };
        el.addEventListener('pointerenter', pause); el.addEventListener('pointerdown', pause); el.addEventListener('focusin', pause);
        el.addEventListener('pointerleave', () => setTimeout(resume, 0)); el.addEventListener('focusout', () => setTimeout(resume, 0));
    }
    // UX-C-23 (batch 29, 23 Dec 2026): the bottom snackbar keeps 12 px clear of an open sheet's footer and of the
    // on-screen keyboard. Before: fixed at nav bar + 20 px (96 px), which only cleared the 69 px filter footer by
    // chance and sat under a taller footer or the keyboard. Duration (8 s with an action, batch 18), pause on hold
    // and the 59×44 px Undo (batch 24) and the dialog queue (batch 25) were already done.
    // UX-0-15 (batch 59, 24 Dec 2026): ONE bottom feedback slot. bottomNeed() is the clearance the slot needs
    // (sheet footer / keyboard / map overlay lane); the snackbar and the toast (ui_v6.js placeToast) both use it, and
    // the toast stacks 8 px above a visible snackbar. Before: toasts sat at the top under the header, snackbars at the bottom.
    function placeSnack(el) {
        if (!el || el.classList.contains('is-top')) { if (el) el.style.bottom = ''; if (typeof window.s2gPlaceToast === 'function') window.s2gPlaceToast(); return; }
        el.style.bottom = '';
        const need = bottomNeed();
        const base = parseFloat(getComputedStyle(el).bottom) || 0;
        if (need > base) el.style.bottom = Math.round(need) + 'px';
        if (typeof window.s2gPlaceToast === 'function') window.s2gPlaceToast();
    }
    function bottomNeed() {
        let need = 0;
        const foots = [...document.querySelectorAll('.v6-sheet.is-open .v6-ffoot')].filter(f => f.offsetParent && f.getBoundingClientRect().height);
        const foot = foots[foots.length - 1];
        if (foot) need = window.innerHeight - foot.getBoundingClientRect().top + 12;
        const vv = window.visualViewport;
        if (vv && vv.height < window.innerHeight - 80) need = Math.max(need, window.innerHeight - (vv.offsetTop + vv.height) + 12);
        // UX-B-39 (batch 50, 24 Dec 2026): on the map with no sheet open, sit 8 px above the bottom overlay lane
        // (day bar, sky legend, sky spot HUD, spots pill). Before: fixed at tab bar + 20 px, covering them (302×58 px).
        if (!foot && typeof window.s2gOverlayLaneTop === 'function' && ![...document.querySelectorAll('.v6-sheet.is-open')].some(s => s.getBoundingClientRect().height > 0)) {
            const t = window.s2gOverlayLaneTop();
            if (t != null) need = Math.max(need, window.innerHeight - t + 8);
        }
        return need;
    }
    window.s2gBottomNeed = bottomNeed;   // UX-0-15 (batch 59): shared by the toast
    window.s2gPlaceSnack = placeSnack;   // UX-B-39 (batch 50): re-placed when the overlay lane changes
    // UX-0-07 / UX-E-15 / UX-F-03 (batch 37, 23 Dec 2026): every v6Snack(msg, 'Undo', fn) now goes through ONE undo
    // service, window.s2gUndo (below), so no caller had to change what its Undo does. Before: an Undo snack was only
    // a snackbar; a third quick action dropped the first Undo for good. Now: each Undo is kept in a session history
    // (last 5, this profile), the snackbar shows the newest with "N changes · Undo last", and the rest stay
    // reachable from the account menu › "Recent changes".
    let _snackSeq = 0;
    function snack(msg, actionLabel, onAction, ms, opts) {
        if (actionLabel && onAction && /^undo$/i.test(String(actionLabel).trim()) && !(opts && opts._undo) && window.s2gUndo) {
            const g = opts || {};   // UX-E-15 (batch 52): group / groupLabel / flash pass through
            return window.s2gUndo.push({ label: msg, undo: onAction, ttl: ms, opts, group: g.group, groupLabel: g.groupLabel, flash: g.flash });
        }
        _snackSeq++;
        if (ms == null) ms = actionLabel ? 8000 : 5000;
        // UX-A-34 (batch 25, 23 Dec 2026): a snackbar raised under an open dialog waits until it closes (one layer at a time)
        if (typeof window.s2gAnyDialogOpen === 'function' && window.s2gAnyDialogOpen() && typeof window.s2gDeferUntilNoDialog === 'function') {
            window.s2gDeferUntilNoDialog(() => snack(msg, actionLabel, onAction, ms, opts), 'snack'); return;
        }
        let el = $('v6Snack');
        if (!el) {
            el = document.createElement('div');
            el.id = 'v6Snack'; el.className = 'v6-snack'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
            el.innerHTML = '<span class="v6-snack-msg"></span><button class="v6-snack-btn"></button>';
            document.body.appendChild(el);
        }
        const old = $('v6SnackPrev'); if (old) { clearTimeout(old._t); old.remove(); }
        const left = el._paused ? Math.max(el._left || 0, 2000) : (el._until || 0) - Date.now();
        el._paused = false; el.classList.remove('is-held');
        // UX-0-07 (batch 37): two Undo snacks don't stack any more; the newer one counts both ("2 changes · Undo last").
        const bothUndo = !!(opts && opts._undo && el._undo);
        if (!bothUndo && el.classList.contains('is-on') && el._act && left > 600 && el.querySelector('.v6-snack-msg').textContent !== msg) {
            const prev = el.cloneNode(true), act = el._act;
            prev.id = 'v6SnackPrev'; prev.classList.add('is-stacked'); prev.classList.remove('is-held'); prev.removeAttribute('role'); prev.removeAttribute('aria-live');
            prev.querySelector('.v6-snack-btn').onclick = () => { clearTimeout(prev._t); prev.remove(); act(); };
            armSnack(prev, left, () => { prev._end = null; prev.classList.remove('is-on'); setTimeout(() => prev.remove(), 250); });
            document.body.appendChild(prev);
            requestAnimationFrame(() => {
                const r = el.getBoundingClientRect();
                if (prev.classList.contains('is-top') !== el.classList.contains('is-top')) return;
                if (el.classList.contains('is-top')) prev.style.top = Math.round(r.bottom + 8) + 'px';
                else prev.style.bottom = Math.round(window.innerHeight - r.top + 8) + 'px';
            });
        }
        el.classList.toggle('is-top', !!(opts && opts.top));
        placeSnack(el);
        const msgEl = el.querySelector('.v6-snack-msg');
        msgEl.textContent = msg;
        // UX-A-23 (batch 52, 24 Dec 2026): optional profile initials at the start ("Switched to Raj" with "Rj")
        if (opts && opts.ava) { const av = document.createElement('span'); av.className = 'v6-ava v6-snack-ava'; av.setAttribute('aria-hidden', 'true'); av.textContent = opts.ava; msgEl.prepend(av); }
        if (opts && opts.sub) { const sub = document.createElement('span'); sub.className = 'v6-snack-sub'; sub.textContent = opts.sub; msgEl.appendChild(sub); }
        el._undo = (opts && opts._undo) || null;
        const b = el.querySelector('.v6-snack-btn');
        b.textContent = actionLabel || '';
        b.style.display = actionLabel ? '' : 'none';
        el._act = actionLabel && onAction ? onAction : null;
        b.onclick = () => { el.classList.remove('is-on'); el._act = null; if (onAction) onAction(); };
        el.classList.add('is-on');
        clearTimeout(_snackTimer);
        armSnack(el, ms, () => { el.classList.remove('is-on'); el._act = null; if (typeof window.s2gPlaceToast === 'function') window.s2gPlaceToast(); });
        if (typeof window.s2gPlaceToast === 'function') requestAnimationFrame(() => window.s2gPlaceToast());   // UX-0-15 (batch 59): toast moves above
    }

    window.v6Snack = snack;

    // ── UX-0-07 / UX-E-15 / UX-F-03 (batch 37, 23 Dec 2026): one Undo model ─────────────────────────────────
    // s2gUndo.push({ label, undo, ttl, actionLabel }) → shows the snackbar and keeps the entry.
    // Rules: 8–10 s on screen (callers' 6–7 s raised to 8 s; 9 s kept), paused while pressed, hovered, focused
    // (batch 24) or while the app is in the background; Undo button 44 px tall; the snackbar is role=status
    // (polite). History: last 5 Undo-able changes of this session for the current profile, 15 min max, in
    // memory only (closures can't be stored; a reload ends the session). Undo is last-in-first-out: only the
    // newest change still waiting can be undone, so an older snapshot never overwrites a newer edit.
    // Before: a third quick action silently dropped the first Undo; nothing listed what could still be undone.
    // Now: the snackbar says "2 changes · Undo last"; after Undo, the change before it comes back for 8 s if it
    // is under a minute old; "Recent changes" in the account menu lists all 5 with ages.
    const UNDO_MAX = 5, UNDO_AGE = 15 * 60 * 1000;
    const _undoHist = [];
    let _undoSeq = 0;
    const undoUser = () => { try { return String(currentUser || ''); } catch (_) { return ''; } };
    const undoMine = () => { const u = undoUser(), now = Date.now(); return _undoHist.filter(e => e.user === u && now - e.at < UNDO_AGE); };
    const undoLive = () => undoMine().filter(e => e.state === 'live');
    function undoStat(k) {   // UX-0-07 Measure: local counters undo_shown vs undo_tapped (never sent anywhere)
        // UX-0-19 (batch 55, 24 Dec 2026): now counted by s2gMetrics (per profile, shown in Privacy and data). Before: own key s2g_undo_stats.
        if (window.s2gMetrics) { window.s2gMetrics.count('undo_' + k); return; }
        try { const o = JSON.parse(localStorage.getItem('s2g_undo_stats') || '{}'); o[k] = (o[k] || 0) + 1; localStorage.setItem('s2g_undo_stats', JSON.stringify(o)); } catch (_) {}
    }
    function undoShow(e, ttl) {
        const n = undoLive().length;
        const grouped = e.undos.length > 1;   // UX-E-15 (batch 52): "3 starred · Undo all"
        snack(e.label, grouped ? 'Undo all' : n > 1 ? 'Undo last' : (e.actionLabel || 'Undo'), () => undoRun(e, true), ttl || e.ttl,
            Object.assign({}, e.opts || {}, { _undo: e, sub: n > 1 ? `${n} changes · all in Account › Recent changes` : '' }));
    }
    // UX-E-15 (batch 52, 24 Dec 2026): the row(s) an Undo restored get a short tint so you can see what came back.
    // 300 ms fade normally; under Reduce Motion a static tint for 1.2 s (no animation). Before: rows re-rendered in place.
    function undoFlash(sel) {
        if (!sel) return;
        const paint = () => {
            const els = typeof sel === 'function' ? sel() : [...document.querySelectorAll(sel)];
            const rm = typeof window.s2gReduceMotion === 'function' && window.s2gReduceMotion();
            (els || []).filter(Boolean).forEach(el => {
                el.classList.remove('s2g-undo-flash', 's2g-undo-flash-static'); void el.offsetWidth;
                const c = rm ? 's2g-undo-flash-static' : 's2g-undo-flash';
                el.classList.add(c); setTimeout(() => el.classList.remove(c), rm ? 1200 : 700);
            });
        };
        setTimeout(paint, 380);   // after the list's own patch / re-render
    }
    window.s2gUndoFlash = undoFlash;
    // UX-0-07 (batch 52, 24 Dec 2026): offline wording. While an undo runs, sync paths call s2gUndoNoteSync()
    // (trip sync, star / visited queue). If that happened with no connection the message says so.
    // Before: "Undone" offline looked the same as online. Now: "Undone · will sync when online".
    let _undoSynced = false, _undoRunning = false;
    window.s2gUndoNoteSync = () => { if (_undoRunning) _undoSynced = true; };
    function undoRun(e, fromSnack) {
        const top = undoLive().pop();
        if (!e || e.state !== 'live') return false;
        if (top && top !== e) { if (typeof window.v6Toast === 'function') v6Notify('warn', 'Undo the newer change first', { ms: 3000 }); return false; }
        e.state = 'undone'; undoStat('tapped');
        const seq = _snackSeq;
        _undoSynced = false; _undoRunning = true;
        try { for (let i = e.undos.length - 1; i >= 0; i--) e.undos[i](); }   // a group is reverted newest first
        catch (err) { e.state = 'failed'; if (typeof window.v6Toast === 'function') v6Notify('error', "Couldn't undo that. Change it back by hand.", { ms: 6000 }); }
        finally { _undoRunning = false; }
        if (e.state === 'undone') {
            e.flashes.forEach(undoFlash);
            if (_undoSynced && navigator.onLine === false && typeof window.v6Toast === 'function') {
                const n = e.undos.length;
                setTimeout(() => v6Notify('info', n > 1 ? `${n} changes undone · will sync when online` : 'Undone · will sync when online', { ms: 4000 }), 0);
            }
        }
        paintHubUndo(); paintUndoSheet();
        // the change before it comes back on the snackbar (F-03: a second Undo reverts the first), unless the undo
        // itself posted a message (e.g. "Louvre is back") or that change is over a minute old
        const nx = undoLive().pop();
        if (fromSnack && nx && Date.now() - nx.at < 60000 && _snackSeq === seq) setTimeout(() => { if (nx.state === 'live' && _snackSeq === seq) undoShow(nx, 8000); }, 250);
        return true;
    }
    function undoPush(o) {
        if (!o || typeof o.undo !== 'function') return null;
        const ttl = Math.min(10000, Math.max(8000, +o.ttl || 8000));
        // UX-E-15 (batch 52, 24 Dec 2026): quick repeats join one entry. push({ group: 'star', groupLabel: n => `${n} starred` })
        // within 3 s of the newest live entry of the same group (and still the newest) adds to it: one snackbar
        // "3 starred · Undo all", one Recent changes row, Undo reverts all of them. Before: 3 stars = 3 entries and
        // "3 changes · Undo last" (each star undone one at a time).
        const top = undoLive().pop();
        if (o.group && top && top.group === o.group && Date.now() - top.last < 3000) {
            top.undos.push(o.undo); if (o.flash) top.flashes.push(o.flash);
            top.last = Date.now();
            top.label = typeof o.groupLabel === 'function' ? o.groupLabel(top.undos.length) : `${top.undos.length} changes`;
            undoShow(top, ttl); paintHubUndo(); paintUndoSheet();
            return top.id;
        }
        const e = { id: ++_undoSeq, label: String(o.label || 'Change made'), actionLabel: o.actionLabel || 'Undo', undo: o.undo, undos: [o.undo], flashes: o.flash ? [o.flash] : [], group: o.group || null, last: Date.now(), at: Date.now(), user: undoUser(), state: 'live', ttl, opts: o.opts || null };
        _undoHist.push(e);
        while (_undoHist.length > UNDO_MAX) _undoHist.shift();
        undoStat('shown');
        if (!o.silent) undoShow(e);   // UX-E-28 (batch 56): silent = listed in Recent changes only (another snack is already up)
        paintHubUndo(); paintUndoSheet();
        return e.id;
    }
    // pause the snackbar timers while the app is in the background (UX-0-07 edge case), resume with ≥ 2 s left
    document.addEventListener('visibilitychange', () => {
        ['v6Snack', 'v6SnackPrev'].forEach(id => {
            const el = $(id); if (!el || !el._end || !el.classList.contains('is-on')) return;
            if (document.hidden) { if (!el._paused) { clearTimeout(el._t); el._left = Math.max(0, (el._until || 0) - Date.now()); el._bg = true; } }
            else if (el._bg) { el._bg = false; if (!el._paused) { const left = Math.max(el._left || 0, 2000); el._until = Date.now() + left; el._t = setTimeout(el._end, left); } }
        });
    });
    const ago = t => { const s = Math.round((Date.now() - t) / 1000); return s < 60 ? 'just now' : s < 3600 ? `${Math.round(s / 60)} min ago` : 'over an hour ago'; };
    function paintHubUndo() {
        const row = document.querySelector('#v6Hub .v6-hub-row[data-act="undo"]'); if (!row) return;
        const mine = undoMine(), live = mine.filter(e => e.state === 'live');
        row.hidden = !mine.length;
        const sub = row.querySelector('.v6-hub-sub');
        if (sub) sub.textContent = live.length ? `${live.length} you can undo · last: ${live[live.length - 1].label}` : 'Nothing left to undo';
    }
    function paintUndoSheet() {
        const list = $('s2gUndoList'); if (!list) return;
        const mine = undoMine().slice().reverse(), top = undoLive().pop();
        list.innerHTML = mine.length ? '' : '<p class="v6-row-sub" style="padding:8px 0">Nothing to undo yet.</p>';
        mine.forEach(e => {
            const row = document.createElement('div'); row.className = 'v6-row v6-undo-row'; row.setAttribute('role', 'listitem');
            const main = document.createElement('div'); main.className = 'v6-row-main';
            const t = document.createElement('div'); t.className = 'v6-row-title'; t.textContent = e.label;
            const st = document.createElement('div'); st.className = 'v6-row-sub v6-undo-age';
            st.textContent = ago(e.at) + (e.state === 'undone' ? ' · Undone' : e.state === 'failed' ? " · Couldn't undo" : e === top ? '' : ' · undo the newer one first');
            main.append(t, st); row.appendChild(main);
            if (e === top) {
                const b = document.createElement('button'); b.type = 'button'; b.className = 'v6-btn v6-btn-ghost v6-undo-go'; b.textContent = 'Undo';
                b.setAttribute('aria-label', 'Undo: ' + e.label);
                b.addEventListener('click', () => { undoRun(e, false); const nb = list.querySelector('.v6-undo-go'); try { (nb || $('s2gUndoClose')).focus(); } catch (_) {} });
                row.appendChild(b);
            }
            list.appendChild(row);
        });
    }
    function openUndoSheet() {
        let sh = $('s2gUndoSheet'), ov = $('s2gUndoOv');
        if (!sh) {
            ov = document.createElement('div'); ov.id = 's2gUndoOv'; ov.className = 'v6-sheet-overlay';
            sh = document.createElement('div'); sh.id = 's2gUndoSheet'; sh.className = 'v6-sheet';
            sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); sh.setAttribute('aria-labelledby', 's2gUndoTitle');
            sh.innerHTML = `<div class="v6-sheet-handle" aria-hidden="true"></div>
                <div class="v6-sheet-head"><h2 id="s2gUndoTitle" class="v6-sheet-title">Recent changes</h2>
                  <button type="button" id="s2gUndoClose" class="v6-sheet-close" aria-label="Close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>
                <div style="padding:0 20px 24px">
                  <p class="v6-row-sub" style="margin:0 0 8px">The last 5 changes you can undo, newest first. Undo works from the newest down. They stay until you close the app.</p>
                  <div id="s2gUndoList" role="list" aria-live="polite"></div>
                </div>`;
            document.body.appendChild(ov); document.body.appendChild(sh);
            const close = () => { sh.classList.remove('is-open'); ov.classList.remove('is-open'); };
            ov.addEventListener('click', close); sh.querySelector('#s2gUndoClose').addEventListener('click', close);
            if (typeof window.s2gDialogize === 'function') try { window.s2gDialogize(sh); } catch (_) {}
        }
        paintUndoSheet();
        ov.classList.add('is-open'); sh.classList.add('is-open');
        setTimeout(() => { const f = sh.querySelector('.v6-undo-go') || $('s2gUndoClose'); try { f.focus({ preventScroll: true }); } catch (_) {} }, 60);
    }
    window.s2gUndo = { push: undoPush, list: () => undoMine().map(e => ({ id: e.id, label: e.label, at: e.at, state: e.state })), undoLast: () => undoRun(undoLive().pop(), false), open: openUndoSheet, paintHub: paintHubUndo };

    // ════════════════════════════════════════════════════════════════════
    //  ACTIONS
    // ════════════════════════════════════════════════════════════════════
    function itinById(id) { return G.itins().find(i => i.id === id) || null; }
    // UX-C-26 (batch 29, 23 Dec 2026): one day number everywhere. Before: the sheet row and snacks used the stored
    // dayIndex + 1, while the map chip, days view and list skip suggested (hidden) days, so "Day 2" here could be
    // "Day 1" on the chip. Now: the visible number (same rule as v6ItinDayContext().dayNo).
    function visDayNo(it, idx) {
        const real = ((it && it.days) || []).map((d, i) => ({ d, i })).filter(x => !x.d || !x.d.isSuggested);
        const k = real.findIndex(x => x.i === idx);
        return k >= 0 ? k + 1 : (idx || 0) + 1;
    }
    function dayLabel(f) {
        if (!f) return '';
        const it = itinById(f.itineraryId);
        return `Day ${visDayNo(it, f.dayIndex || 0)}${it ? ' · ' + (it.title || 'Untitled') : ''}`;
    }
    // Local calendar date for a stored "YYYY-MM-DD" (new Date('2026-07-14') is UTC midnight → the day before west of UTC)
    const dayDateText = (d) => { try { if (!d || !d.date) return ''; const x = new Date(/^\d{4}-\d{2}-\d{2}$/.test(d.date) ? d.date + 'T00:00:00' : d.date);
        return isNaN(x) ? '' : x.toLocaleDateString(s2gUiLocale(), { weekday: 'short', day: 'numeric', month: 'short' }); } catch (_) { return ''; } };
    const stopsWord = n => n ? `${n} ${n === 1 ? 'stop' : 'stops'}` : 'No stops yet';

    // City: keep categories that exist in the new city; tell the user about the rest
    function chooseCity(city) {
        const prev = G.city();
        if (prev === city) return;
        const sn = snapshot();   // UX-C-18 (batch 18): Undo restores city, categories and the day together
        const notes = [];
        const day = G.itin();
        if (day && city) {
            const it = itinById(day.itineraryId);
            if (it && String(it.city || '').trim() !== city) {
                clearDay(true);
                notes.push(`${dayLabel(day)} turned off`);
            }
        }
        const cats = G.cats();
        if (city && cats.length) {
            const avail = new Set(catStats(city).map(e => e[0]));
            const keep = cats.filter(c => avail.has(c)), drop = cats.filter(c => !avail.has(c));
            if (drop.length) { setCats(keep); notes.push(`${drop.join(', ')} not in ${city}`); }
        }
        setCities(city ? [city] : []);
        refreshData();
        render();
        // UX-C-18 (batch 18, 21 Dec 2026): Before: "Museum not in Spain" with no action. Now: + Undo (8 s).
        if (notes.length) snack(notes.join(' · '), 'Undo', () => restoreWhere(sn));
    }
    // UX-C-18 (batch 18): undo only the city / categories / day part of a snapshot, so searches or
    // switches changed since then are left alone.
    function restoreWhere(sn) {
        setCities(sn.cities); setCats(sn.cats);
        try { activeItineraryFilter = sn.itin; } catch (_) {}
        if (sn.itin) localStorage.setItem('compass_itinerary_filter', JSON.stringify(sn.itin)); else localStorage.removeItem('compass_itinerary_filter');
        if (sn.paused) localStorage.setItem(LS_PAUSED, sn.paused); else localStorage.removeItem(LS_PAUSED);
        refreshData(); render();
    }

    // UX-C-21 (batch 17, 21 Dec 2026): one helper for "tapped something paused by the day filter", used by
    // categories and (new) saved searches. Before: a paused saved search silently toggled on/off.
    function pausedTap(what) {
        snack(`${what} are paused while an itinerary day is on`, 'Turn day off', () => clearDay());
    }
    function pausedLine(id, sub) {
        return `<div class="v6-fmsg is-info v6-fpaused"><i class="fa-solid fa-pause" aria-hidden="true"></i>` +
               `<span class="v6-fmsg-text" id="${id}">Paused while ${esc(dayLabel(G.itin()))} is on. <span class="v6-fsubtle">${esc(sub)}</span></span>` +
               `<button type="button" class="v6-fmsg-act" data-act="clearday">Turn day off</button></div>`;
    }
    function toggleCat(cat) {
        if (G.itin()) { pausedTap('Categories'); return; }
        if (has('_filterSheetSelectCategory')) _filterSheetSelectCategory(cat, document.createElement('button'));
        render();
    }
    // UX-C-18 (batch 18, 21 Dec 2026): Before: "Clear" dropped the categories at once, no Undo. Now: snack + Undo.
    function clearCats() {
        const prev = G.cats(); if (!prev.length) return;
        setCats([]); refreshData(); render();
        snack(prev.length === 1 ? `${prev[0]} cleared` : `${prev.length} categories cleared`, 'Undo', () => {
            const avail = new Set(catStats(G.city()).map(e => e[0]));
            setCats([...new Set(G.cats().concat(prev.filter(c => avail.has(c))))]); refreshData(); render();
        });
    }

    function toggleStarred() {
        if (has('setPriorityFilterState')) setPriorityFilterState(!G.starred());
        render();
    }
    function toggleHideDone() {
        hideCompletedSpotsStateBool = !G.hideDone();
        localStorage.setItem('compass_hide_completed', JSON.stringify(hideCompletedSpotsStateBool));
        const cb = $('hideCompletedFilterSystemCheckbox'); if (cb) cb.checked = hideCompletedSpotsStateBool;
        refreshData(); render();
    }

    // Trip day — categories are paused (stashed), never silently deleted
    function chooseDay(itinId, dayIndex) {
        const cats = G.cats();
        if (cats.length) localStorage.setItem(LS_PAUSED, JSON.stringify(cats));
        if (has('applyItineraryDayFilter')) applyItineraryDayFilter(itinId, dayIndex);
        view = 'main';
        render();
        if (cats.length) snack(`Showing ${dayLabel(G.itin())} · categories paused`);
    }
    function clearDay(silent) {
        if (!G.itin()) return;
        try { activeItineraryFilter = null; } catch (_) {}
        localStorage.removeItem('compass_itinerary_filter');
        // Restore paused categories that still exist in the current city
        let paused = [];
        try { paused = JSON.parse(localStorage.getItem(LS_PAUSED) || '[]'); } catch (_) {}
        localStorage.removeItem(LS_PAUSED);
        if (paused.length && !G.cats().length) {
            const avail = new Set(catStats(G.city()).map(e => e[0]));
            setCats(paused.filter(c => avail.has(c)));
        }
        if (has('clearHiddenPinsSystemHUD')) clearHiddenPinsSystemHUD();
        if (!silent) { refreshData(); render(); }
    }
    window.v6ClearItineraryDay = () => clearDay();
    window.v6ClearAllFilters = () => clearAll();
    window.v6ActiveFilterCount = () => activeFilterCount();
    // UX-C-20 (batch 7): names of the filters that are on, for empty states ("Paris · Museum · Starred").
    function activeFilterNames() {
        const out = [];
        if (G.city()) out.push(G.city());
        if (G.tab() !== 'itinerary') {
            G.cats().forEach(c => out.push(c));
            if (G.itin()) out.push('Trip day');
            G.filters().filter(f => G.active().has(f.id)).forEach(f => out.push('“' + dn(f) + '”'));
        }
        if (G.starred()) out.push('Starred');
        return out;
    }
    // Would anything show if done spots were visible? (all matches are done)
    function countIfDoneShown() {
        if (!G.hideDone() || G.tab() === 'itinerary') return 0;
        let n = 0;
        try { hideCompletedSpotsStateBool = false; n = resultCount(); } finally { hideCompletedSpotsStateBool = true; }
        return n;
    }
    // Which single filter, turned off, brings spots back? (Starred, then city.) Globals are
    // flipped for one synchronous count and restored in finally.
    function singleFix() {
        try {
            if (G.starred()) {
                let n = 0; try { showStarredOnly = false; n = resultCount(); } finally { showStarredOnly = true; }
                if (n) return { key: 'starred', label: `Turn off Starred (${n})` };
            }
            if (G.city()) {
                const keep = checkedCitiesStateArray; let n = 0;
                try { checkedCitiesStateArray = []; n = resultCount(); } finally { checkedCitiesStateArray = keep; }
                if (n) return { key: 'city', label: `All cities (${n})` };
            }
        } catch (_) {}
        return null;
    }
    window.v6EmptyInfo = () => ({ names: activeFilterNames(), doneOnly: countIfDoneShown(), fix: singleFix() });
    window.v6ShowDoneSpots = () => { if (G.hideDone()) toggleHideDone(); };
    window.v6HideDoneSpots = () => { if (!G.hideDone()) toggleHideDone(); };   // UX-E-38 (batch 43): Undo of "Show" visited
    // UX-C-28 (batch 9): how many done spots the default "hide done" is keeping out of the current
    // results (0 when done spots are shown or on the Itinerary tab). Used by the Spots list line
    // "3 done spots hidden · Show" and the sheet's "Show visited spots" row.
    function doneHiddenCount() { const n = countIfDoneShown(); return n ? Math.max(0, n - resultCount()) : 0; }
    window.v6DoneHiddenCount = () => { try { return doneHiddenCount(); } catch (_) { return 0; } };

    // Clear all — with Undo
    function snapshot() {
        return { cities: (checkedCitiesStateArray || []).slice(), cats: G.cats(), itin: G.itin(),
                 active: [...G.active()], starred: !!showStarredOnly, itinStar: (() => { try { return !!itinShowStarredOnly; } catch (_) { return false; } })(),
                 hideDone: G.hideDone(), paused: localStorage.getItem(LS_PAUSED), itinQ: itinQ() };
    }
    const itinQ = () => (has('v6ItinQuery') ? v6ItinQuery() : '');
    function restore(sn) {
        setCities(sn.cities); setCats(sn.cats);
        try { activeItineraryFilter = sn.itin; } catch (_) {}
        if (sn.itin) localStorage.setItem('compass_itinerary_filter', JSON.stringify(sn.itin)); else localStorage.removeItem('compass_itinerary_filter');
        if (sn.paused) localStorage.setItem(LS_PAUSED, sn.paused); else localStorage.removeItem(LS_PAUSED);
        try { _ssActiveIds = new Set(sn.active.filter(id => G.filters().some(f => f.id === id))); _ssPersist(); renderCustomFilterButtons(); } catch (_) {}
        try { showStarredOnly = sn.starred; localStorage.setItem('compass_starred_only', JSON.stringify(sn.starred)); } catch (_) {}
        try { itinShowStarredOnly = sn.itinStar; localStorage.setItem('compass_itin_starred_only', JSON.stringify(sn.itinStar)); } catch (_) {}
        hideCompletedSpotsStateBool = sn.hideDone; localStorage.setItem('compass_hide_completed', JSON.stringify(sn.hideDone));
        if (has('syncPriorityFilterViewModeUI')) syncPriorityFilterViewModeUI();
        if (sn.itinQ && has('v6ItinSearch')) v6ItinSearch(sn.itinQ);
        refreshData(); render();
    }
    // Decision A (batch 34, 23 Dec 2026; relates to UX-A-23): each profile keeps its own filters.
    // Before: city, categories, Starred, Show done, day filter, active searches and search mode were global, so
    // "Paris · Starred" set by Aryan stayed on after switching to another profile (and that profile's saved
    // searches were not even reloaded). Now: aap.js _s2gSwitchProfileNow saves the outgoing profile's state under
    // s2g_filters_<user> and applies the incoming one's (or defaults); Undo of the switch restores it exactly.
    window.v6FilterStateGet = () => {
        const sn = snapshot();
        return { v: 1, cities: sn.cities, cats: sn.cats, itin: sn.itin, paused: sn.paused, active: sn.active,
                 starred: sn.starred, itinStar: sn.itinStar, hideDone: sn.hideDone, mode: getMode() };
    };
    window.v6FilterStateApply = (st) => {
        st = st || {};
        const sn = { cities: Array.isArray(st.cities) ? st.cities : [], cats: Array.isArray(st.cats) ? st.cats : [],
                     itin: st.itin || null, paused: st.paused || null, active: Array.isArray(st.active) ? st.active : [],
                     starred: !!st.starred, itinStar: !!st.itinStar, hideDone: st.hideDone !== false, itinQ: '' };
        // The incoming profile's saved/recent searches (compass_custom_filters_<user>) replace the outgoing ones;
        // active ids are then taken from this profile's saved state (only ids that still exist).
        try { if (typeof initSmartSearch === 'function') initSmartSearch(); } catch (_) {}
        // A day filter must point at one of this profile's trips.
        if (sn.itin && !G.itins().some(i => i && i.id === sn.itin.itineraryId)) { sn.itin = null; sn.paused = null; }
        localStorage.setItem(LS_MODE, st.mode === 'keyword' ? 'keyword' : 'ai');
        aiStatus = null; kwResult = null;
        if (has('clearHiddenPinsSystemHUD') && !sn.itin) { try { clearHiddenPinsSystemHUD(); } catch (_) {} }
        restore(sn);
        if (has('updateFilterCapsuleBadge')) { try { updateFilterCapsuleBadge(); } catch (_) {} }
    };
    function activeFilterCount() {
        let n = 0;
        if (G.city()) n++;
        if (G.tab() !== 'itinerary') {
            n += G.cats().length + (G.itin() ? 1 : 0) + G.active().size + (G.hideDone() ? 0 : 1);
        } else if (itinQ()) n++;   // UX-C-27 (batch 18)
        if (G.starred()) n++;
        return n;
    }
    function clearAll() {
        if (!activeFilterCount()) return;
        const sn = snapshot();
        if (G.tab() === 'itinerary') {
            // Only what this tab shows: city + starred itineraries (map filters stay untouched)
            setCities([]);
            if (itinQ()) v6ItinSearch('');   // UX-C-27 (batch 18): the trip search clears too (Undo brings it back)
            try { if (itinShowStarredOnly && has('setItinFilterState')) setItinFilterState(false); } catch (_) {}
            if (has('syncPriorityFilterViewModeUI')) syncPriorityFilterViewModeUI();
            refreshData(); render();
            snack('Filters cleared', 'Undo', () => restore(sn));
            return;
        }
        localStorage.removeItem(LS_PAUSED);
        if (has('_filterSheetClearAll')) _filterSheetClearAll();      // city, cats, day, searches off
        try { if (showStarredOnly) { showStarredOnly = false; localStorage.setItem('compass_starred_only', 'false'); } } catch (_) {}
        try { if (itinShowStarredOnly) { itinShowStarredOnly = false; localStorage.setItem('compass_itin_starred_only', 'false'); } } catch (_) {}
        hideCompletedSpotsStateBool = true; localStorage.setItem('compass_hide_completed', 'true');
        if (has('syncPriorityFilterViewModeUI')) syncPriorityFilterViewModeUI();
        aiStatus = null; kwResult = null;
        refreshData(); render();
        snack('Filters cleared', 'Undo', () => restore(sn));
    }

    // ── Search: keyword ─────────────────────────────────────────────────────
    let busy = false, aiStatus = null, kwResult = null, aiFilterId = null;

    function keywordSearch(raw, opts = {}) {
        const q = String(raw || '').trim();
        if (q.length < 2) { kwResult = { error: 'Type at least 2 letters' }; render(); return 0; }
        if (!has('_kwRunSearch')) return 0;
        const ids = _kwRunSearch(q);
        // UX-C-14 (batch 28, 23 Dec 2026): chip name = the user's words, first letter raised, cut at a word with "…".
        // Before: Title Case + lowercased rest, 22 chars ("rooftop bar" → "Rooftop Bar", "MoMA" → "Moma").
        // Messages quote the words exactly as typed.
        const label = has('_ssQueryLabel') ? _ssQueryLabel(q) : q.slice(0, 24);
        if (!ids.length) {
            kwResult = { error: `No spots match “${q}”. Try a shorter or different word.` };
            if (opts.fromHeader && !opts.quiet) snack(`No spots match “${q}”`);
            render();
            return 0;
        }
        const norm = _kwNorm(q);
        const list = G.filters();
        const idx = list.findIndex(f => f.source === 'keyword' && _kwNorm(f.query || '') === norm);
        const id = idx >= 0 ? list[idx].id : 'kw_' + Date.now();
        const before = idx >= 0 ? Object.assign({}, list[idx]) : null;   // UX-C-07 (batch 28): for Undo
        const obj = { id, name: label, tags: [], matchedRowIds: ids, query: q, source: 'keyword',
                      createdAt: idx >= 0 ? list[idx].createdAt : Date.now(), updatedAt: Date.now(), usedAt: Date.now() };
        // UX-C-32 (batch 30): re-running a search keeps its tier and the name the user gave it
        if (before) { if ('pinned' in before) obj.pinned = before.pinned; if (before.userNamed) { obj.userNamed = true; obj.name = before.name; } }
        if (idx >= 0) list[idx] = obj; else list.push(obj);
        const prevOn = [...G.active()];
        G.active().add(id);
        const off = replaceActive(id, prevOn);   // UX-C-17 (batch 18)
        if (!before) trimRecent(id);             // UX-C-32 (batch 30): Recent keeps the last 8
        _ssPersist(); renderCustomFilterButtons();
        lastKw = { ids, label, id };
        const sc = kwScope(ids, label, whereWord(obj));
        kwResult = sc.inScope === 0 ? { error: sc.text, fix: sc.fix, id } : { ok: sc.text, id };
        lastKwScope = sc;
        refreshData(); render();
        // UX-C-07 (batch 28, 23 Dec 2026): a header keyword search confirms itself where the user is looking.
        // Before: the only sign of success was a chip appearing in the (maybe scrolled) chip row; the count was
        // inside the closed sheet. Now: the new chip scrolls into view and pulses once, and one snack says
        // "“Bakery” · 6 spots in Paris" (or "Updated “bakery” · 7 spots" for a search that already existed) with
        // Undo, which puts the previous searches and on/off state back exactly. When the search replaced others,
        // the batch-18 "Showing … · … turned off · Keep both" snack carries the count instead (one message, not two).
        // Searches run inside the sheet keep their in-sheet banner (no snack). Nothing in scope → header line (batch 17).
        const cnt = sc.inScope === sc.total ? `${sc.total} ${sc.total === 1 ? 'spot' : 'spots'}${G.city() ? ' in ' + G.city() : ''}`
                  : `${sc.inScope} of ${sc.total} spots${G.city() ? ' in ' + G.city() : ' shown'}`;
        if (opts.fromHeader && has('v6PulseChip')) v6PulseChip(id);
        if (opts.fromHeader && off.length) announceReplace(label, off, q, cnt);
        else if (opts.fromHeader && sc.inScope > 0) {
            snack(before ? `Updated “${label}” · ${cnt}` : `“${label}” · ${cnt}`, 'Undo', () => {
                const L = G.filters(), k = L.findIndex(f => f.id === id);
                if (k >= 0) { if (before) L[k] = before; else L.splice(k, 1); }
                G.active().clear(); prevOn.forEach(x => G.active().add(x));
                lastKw = null; lastKwScope = null; kwResult = null;
                _ssPersist(); renderCustomFilterButtons(); refreshData(); if (isOpen()) render();
                if (has('v6RenderChips')) v6RenderChips();
            });
        } else announceReplace(label, off, q);
        return ids.length;
    }
    // UX-C-17 (batch 18, 21 Dec 2026): a new search replaces the one(s) that are on, instead of widening the
    // results (OR). Before: "cafe" after "museum" showed museums + cafes, explained only by a hint inside the
    // sheet. Now: only cafes; "Museum" stays in Saved searches, switched off, and the snack says so with a
    // "Keep both" action that turns the earlier search(es) back on (the explicit "combine" mode). Searches
    // that find nothing never change what is on (keyword returns early; AI zero puts them back).
    function replaceActive(newId, prevOn) {
        const off = prevOn.filter(id => id !== newId && G.filters().some(f => f.id === id));
        off.forEach(id => G.active().delete(id));
        return off;
    }
    function keepPrevious(off) {
        off.forEach(id => { if (G.filters().some(f => f.id === id)) G.active().add(id); });
        _ssPersist(); renderCustomFilterButtons(); refreshData(); render();
    }
    function announceReplace(name, off, newQuery, count) {
        if (!off || !off.length) return;
        const cut = s => { s = String(s || ''); return s.length > 28 ? s.slice(0, 27) + '…' : s; };
        const fs = off.map(id => G.filters().find(f => f.id === id)).filter(Boolean);
        // Two searches can share a short name ("Quiet Garden Near"): then name them by their words
        const clash = fs.some(f => dn(f) === name);
        if (clash && newQuery) name = cut(newQuery);
        const names = fs.map(f => (clash && f.query) ? cut(f.query) : dn(f)).filter(Boolean);
        if (!names.length) return;
        const c = count ? ` · ${count}` : '';   // UX-C-07 (batch 28): header searches say the count here too
        snack(names.length === 1 ? `Showing “${name}”${c} · “${names[0]}” turned off` : `Showing “${name}”${c} · ${names.length} earlier searches turned off`,
              names.length === 1 ? 'Keep both' : 'Keep all', () => { if (window.s2gMetrics) window.s2gMetrics.count('search_keep_both'); keepPrevious(off); });
        if (window.s2gMetrics) window.s2gMetrics.count('search_replace');   // UX-0-19 (batch 55): replace vs Keep both (batch 18 default)
    }
    // UX-C-29 (batch 17, 21 Dec 2026): count matches in the user's current scope (city + Starred + done
    // hidden — the same scope the saved-search chips use). Before: "“Tapas” · 10 spots · saved" while
    // City = Paris and all 10 were in Spain, so the map showed none. Now: "“Tapas” · 10 spots, none in
    // Paris" + "Show all cities", or "2 of 10 spots in Paris". The saved search still keeps every match.
    let lastKw = null, lastKwScope = null;
    // UX-C-32 (batch 30): "· saved" → "· in Recent" unless the user saved (starred) it
    function kwScope(ids, label, where) {
        const scope = scopeRowIds(), total = ids.length, wh = where || 'in Recent';
        const inScope = ids.reduce((a, id) => a + (scope.has(String(id)) ? 1 : 0), 0);
        const city = G.city(), word = n => `${n} ${n === 1 ? 'spot' : 'spots'}`;
        const base = { total, inScope, fix: null };
        if (inScope === total) return Object.assign(base, { text: `“${label}” · ${word(total)} · ${wh}` });
        if (inScope > 0) return Object.assign(base, { text: `“${label}” · ${inScope} of ${word(total)}${city ? ' in ' + city : ' shown'} · ${wh}` });
        // Nothing in scope: find the one change that brings matches back
        const set = new Set(ids.map(String)), m = G.spots().filter(s => set.has(String(s.rowid)));
        const inCity = s => !city || String(s.city || '').trim() === city;
        let fix = null, why = 'none with your current filters';
        if (city && m.some(s => passShow(s))) { fix = { key: 'city', label: 'Show all cities' }; why = `none in ${city}`; }
        else if (G.tab() !== 'itinerary' && G.starred() && m.some(s => inCity(s) && !(G.hideDone() && isDone(s)))) { fix = { key: 'starred', label: 'Turn off Starred' }; why = 'none starred'; }
        else if (G.hideDone() && m.some(s => inCity(s) && isDone(s))) { fix = { key: 'done', label: 'Show visited spots' }; why = `${total === 1 ? 'it is' : 'all are'} visited`; }
        return Object.assign(base, { fix, text: `“${label}” · ${word(total)}, ${why}` });
    }
    function widenScope(key) {
        if (key === 'city') chooseCity(null);
        else if (key === 'starred') { if (G.starred()) toggleStarred(); }
        else if (key === 'done') { if (G.hideDone()) toggleHideDone(); }
        if (lastKw) { const lf = G.filters().find(f => f.id === lastKw.id); const sc = kwScope(lastKw.ids, lastKw.label, lf && whereWord(lf)); lastKwScope = sc; if (kwResult) kwResult = sc.inScope === 0 ? { error: sc.text, fix: sc.fix, id: lastKw.id } : { ok: sc.text, id: lastKw.id }; }
        refreshData(); render();
    }
    window.v6WidenSearchScope = widenScope;

    // ── Search: AI ──────────────────────────────────────────────────────────
    let lastAiQuery = '', aiRetryPending = false;
    async function aiSearch(raw) {
        const q = String(raw || '').trim();
        if (!q || busy || !has('submitSmartSearch')) return;
        lastAiQuery = q;
        const hidden = $('aiAssistFilterInput'); if (!hidden) return;
        busy = true; lastCorrected = null; aiStatus = { state: 'spell', query: q }; render();
        hidden.value = q;
        const prevOn = [...G.active()];   // UX-C-17 (batch 18)
        const chipBefore = G.chip();
        // UX-C-32 (batch 30): smart_search.js rebuilds the entry on a re-run; keep its tier and the user's name
        const tiers = new Map(G.filters().map(x => [x.id, { pinned: x.pinned, userNamed: x.userNamed, name: x.name }]));
        noteAiRun();   // UX-C-13 (batch 30): the privacy note counts AI searches
        if (window.s2gMetrics) window.s2gMetrics.count('ai_search_run');   // UX-0-19 (batch 55)
        try { await submitSmartSearch(); } catch (e) { console.warn('[V6 filter] AI search', e); }
        busy = false;
        const cs = G.chip();
        aiFilterId = cs && cs !== chipBefore ? cs.filterId : null;
        const f = aiFilterId && G.filters().find(x => x.id === aiFilterId);
        if (!f) { aiStatus = { state: 'error', query: q }; render(); return; }
        const t0 = tiers.get(f.id);
        if (t0) { if (t0.pinned !== undefined) f.pinned = t0.pinned; if (t0.userNamed) { f.userNamed = true; f.name = t0.name; } }
        f.usedAt = Date.now();
        if (!t0) trimRecent(f.id);   // UX-C-32 (batch 30): Recent keeps the last 8
        const corrected = (lastCorrected && lastCorrected.toLowerCase() !== q.toLowerCase()) ? lastCorrected : null;
        if (cs.phase === 'p2') { applyDefaultTags(); aiStatus = { state: 'p2', name: dn(f), corrected, query: q }; }
        else aiStatus = { state: 'p1', name: dn(f), corrected, query: q };
        const inp = $('v6FInput'); if (inp) inp.value = '';
        const off = replaceActive(f.id, prevOn);
        lastReplace = { id: f.id, off };
        _ssPersist(); renderCustomFilterButtons();
        checkAiZero();
        refreshData(); render();
        if (aiStatus.state !== 'zero') announceReplace(dn(f), off, f.query || q);
    }
    let lastReplace = null;
    // Weak tags start off: low confidence always; very broad medium tags too
    function applyDefaultTags() {
        const cs = G.chip(); if (!cs || cs.phase === 'user' || cs.v6Defaulted) return;
        const scope = scopeRowIds(), scopeN = scope.size || 1;
        const counts = tagCounts(cs, scope);
        const off = [];
        (cs.allTags || []).forEach(t => {
            const name = t.tag || t, conf = t.confidence || 'medium';
            if (conf === 'low') off.push(name);
            else if (conf === 'medium' && scopeN > 20 && counts[name] / scopeN > 0.35) off.push(name);
        });
        // Never switch everything off
        const remaining = [...cs.activeTags].filter(n => !off.includes(n));
        if (!remaining.length) return;
        off.forEach(n => cs.activeTags.delete(n));
        cs.v6Defaulted = true;
        commitChip(cs);
    }
    function tagCounts(cs, scope) {
        const out = {};
        (cs.allTags || []).forEach(t => { out[t.tag || t] = 0; });
        Object.entries(cs.spotTagMatches || {}).forEach(([rid, tags]) => {
            if (!scope.has(String(rid))) return;
            Object.keys(tags).forEach(n => { if (n in out) out[n]++; });
        });
        return out;
    }
    function commitChip(cs) {
        cs.refinedRowIds = _ssRecomputeMatchedIds(cs);
        const f = G.filters().find(x => x.id === cs.filterId);
        if (f) { f.matchedRowIds = cs.refinedRowIds; f.activeTags = [...cs.activeTags]; }
        _ssPersist(); renderCustomFilterButtons();
    }
    // UX-C-15 (batch 18, register C-01): `afterP2` = AI has finished or failed, so an empty quick-match (p1)
    // result is final too. Before: offline / AI-down searches with no quick matches stayed saved and switched
    // on with 0 spots while the banner said "showing quick matches".
    function checkAiZero(afterP2) {
        const cs = G.chip(); if (!cs) return;
        const f = G.filters().find(x => x.id === cs.filterId);
        if (f && (!cs.refinedRowIds || cs.refinedRowIds.length === 0) && (cs.phase !== 'p1' || afterP2)) {
            // Nothing matched even after AI: don't leave an empty search switched on
            const q = aiStatus && aiStatus.query;
            deleteSearch(f.id, true);
            if (lastDrop && lastDrop.forId === f.id) undoDrop();   // UX-C-32 (batch 30): nothing saved → nothing dropped either
            // UX-C-17 (batch 18): nothing was saved, so put back the searches this one had turned off
            if (lastReplace && lastReplace.id === f.id) { keepPrevious(lastReplace.off); lastReplace = null; }
            aiStatus = { state: 'zero', query: q || lastAiQuery };
        }
    }
    let lastTagNote = false;
    function toggleTag(name) {
        const cs = G.chip(); if (!cs) return;
        if (cs.activeTags.has(name)) {
            if (cs.activeTags.size === 1) { lastTagNote = true; render(); return; }   // UX-C-16 (batch 29): inline note, was a snack
            cs.activeTags.delete(name);
        } else {
            if (!(tagCounts(cs, scopeRowIds())[name] || 0)) return;   // UX-C-16 (batch 29): a 0-match tag is disabled
            cs.activeTags.add(name);
        }
        lastTagNote = false;
        cs.phase = 'user';
        if (!G.active().has(cs.filterId)) G.active().add(cs.filterId);
        commitChip(cs); refreshData(); render();
    }
    // Re-open a saved AI search's tags for refining
    function refineSearch(id) {
        lastTagNote = false;   // UX-C-16 (batch 29)
        const f = G.filters().find(x => x.id === id); if (!f || !Array.isArray(f.tags) || !f.tags.length) return;
        const names = f.tags.map(t => t.tag || t);
        const conf = {}; f.tags.forEach(t => { conf[t.tag || t] = (_SS_CONFIDENCE_WEIGHT[t.confidence] || 1); });
        const cs = { filterId: id, allTags: f.tags, activeTags: new Set(f.activeTags && f.activeTags.length ? f.activeTags : names),
                     spotTagMatches: _ssBuildSpotTagMatches(names, G.spots()), confidenceWeights: conf, refinedRowIds: [],
                     phase: 'user', v6Defaulted: true };
        _ssChipState = cs;
        G.active().add(id);
        commitChip(cs);
        aiFilterId = id; aiStatus = { state: 'refine', name: dn(f), query: f.query || '' };   // UX-C-35: keep the words
        view = 'main'; refreshData(); render();
        const b = $('v6FBody'); if (b) b.scrollTop = 0;
    }
    function toggleSearch(id) {
        if (G.itin()) { pausedTap('Saved searches'); return; }   // UX-C-21 (batch 17): explain, don't toggle
        if (has('activateCustomFilter')) activateCustomFilter(id);
        const cs = G.chip(); if (!cs) { aiStatus = null; }
        render();
    }
    function deleteSearch(id, silent) {
        const list = G.filters(); const i = list.findIndex(f => f.id === id); if (i < 0) return;
        const removed = list[i], wasActive = G.active().has(id);
        list.splice(i, 1); G.active().delete(id);
        if (G.chip() && G.chip().filterId === id) { _ssChipState = null; aiStatus = null; }
        _ssPersist(); renderCustomFilterButtons(); refreshData(); render();
        if (!silent) snack(`Deleted “${dn(removed)}”`, 'Undo', () => {
            G.filters().splice(Math.min(i, G.filters().length), 0, removed);
            if (wasActive) G.active().add(id);
            _ssPersist(); renderCustomFilterButtons(); refreshData(); render();
        });
    }
    // ── UX-C-32 (batch 30, 23 Dec 2026): two tiers, "Saved" and "Recent" ───────────────────────────────
    // Before: every search was saved for good and listed in one "Saved searches" block with no limit, so ten
    // searches in a trip left ten permanent entries named after throwaway queries. Now: a search is Recent by
    // default; the last 8 are kept and older ones drop off when a new search is added (never a search that is
    // on). "Save" (star) makes it Saved: kept until deleted. Renaming also saves it. Migration: nothing is
    // rewritten in storage; old entries the user renamed count as Saved, the rest as Recent. Nothing is lost
    // silently: what drops off goes to a per-profile bin (compass_search_dropped_<user>, max 30), the sheet says
    // "“x” dropped off Recent · Undo", and Edit offers "Bring back N" (they return as Saved).
    const RECENT_MAX = 8;
    const isPinned = f => !!f && (f.pinned === true || (!!f.userNamed && f.pinned !== false));
    const stamp = f => (f && (f.usedAt || f.updatedAt || f.createdAt)) || 0;
    const dropKey = () => 'compass_search_dropped_' + (typeof _ssUserKey === 'function' ? _ssUserKey() : 'default');
    function readDropped() { try { const a = JSON.parse(localStorage.getItem(dropKey()) || '[]'); return Array.isArray(a) ? a : []; } catch (_) { return []; } }
    function writeDropped(a) { try { if (a.length) localStorage.setItem(dropKey(), JSON.stringify(a.slice(0, 30))); else localStorage.removeItem(dropKey()); } catch (_) {} }
    let lastDrop = null;   // { items: [{ f, i }] } — the newest drop, for the inline Undo
    function recentList() { return G.filters().filter(f => !isPinned(f)).sort((a, b) => stamp(b) - stamp(a)); }
    function savedList() { return G.filters().filter(isPinned); }
    function trimRecent(keepId) {
        const list = G.filters(), rec = list.filter(f => !isPinned(f));
        if (rec.length <= RECENT_MAX) return [];
        const drop = rec.filter(f => f.id !== keepId && !G.active().has(f.id)).sort((a, b) => stamp(a) - stamp(b)).slice(0, rec.length - RECENT_MAX);
        if (!drop.length) return [];
        const items = drop.map(f => ({ f, i: list.indexOf(f) }));
        drop.forEach(f => { const k = list.indexOf(f); if (k >= 0) list.splice(k, 1); });
        writeDropped(drop.slice().reverse().concat(readDropped().filter(x => !drop.some(f => f.id === x.id))));
        lastDrop = { items, forId: keepId };
        return drop;
    }
    function undoDrop() {
        if (!lastDrop) return;
        const L = G.filters(), ids = new Set(lastDrop.items.map(x => x.f.id));
        lastDrop.items.slice().sort((a, b) => a.i - b.i).forEach(x => { if (!L.some(f => f.id === x.f.id)) L.splice(Math.min(x.i, L.length), 0, x.f); });
        writeDropped(readDropped().filter(f => !ids.has(f.id)));
        lastDrop = null; _ssPersist(); renderCustomFilterButtons(); render();
    }
    function bringBack() {
        const bin = readDropped(); if (!bin.length) return;
        const L = G.filters(), added = [];
        bin.slice().reverse().forEach(f => { if (!L.some(x => x.id === f.id)) { f.pinned = true; L.push(f); added.push(f.id); } });
        writeDropped([]); lastDrop = null; _ssPersist(); renderCustomFilterButtons(); render();
        snack(`${added.length} ${added.length === 1 ? 'search' : 'searches'} back in Saved`, 'Undo', () => {
            const K = G.filters(); added.forEach(id => { const k = K.findIndex(f => f.id === id); if (k >= 0) K.splice(k, 1); });
            writeDropped(bin); _ssPersist(); renderCustomFilterButtons(); render();
        });
    }
    function togglePin(id) {
        const f = G.filters().find(x => x.id === id); if (!f) return;
        const was = isPinned(f);
        const relabel = () => { if (kwResult && kwResult.id === id) ['ok', 'error'].forEach(k => { if (kwResult[k]) kwResult[k] = kwResult[k].replace(/ · (saved|in Recent)$/, ' · ' + whereWord(f)); }); };
        f.pinned = !was; relabel(); _ssPersist(); render();
        snack(was ? `“${dn(f)}” moved to Recent` : `Saved “${dn(f)}” · kept until you delete it`, 'Undo', () => { f.pinned = was; relabel(); _ssPersist(); render(); });
    }
    function clearRecent() {
        const L = G.filters(), gone = L.map((f, i) => ({ f, i })).filter(x => !isPinned(x.f) && !G.active().has(x.f.id));
        if (!gone.length) return 0;
        gone.slice().reverse().forEach(x => L.splice(x.i, 1));
        _ssPersist(); renderCustomFilterButtons(); render();
        snack(gone.length === 1 ? `Cleared “${dn(gone[0].f)}” from Recent` : `Cleared ${gone.length} recent searches`, 'Undo', () => {
            const K = G.filters(); gone.forEach(x => { if (!K.some(f => f.id === x.f.id)) K.splice(Math.min(x.i, K.length), 0, x.f); });
            _ssPersist(); renderCustomFilterButtons(); render();
        }, 10000);
        return gone.length;
    }
    const whereWord = f => isPinned(f) ? 'saved' : 'in Recent';
    window.v6IsPinnedSearch = f => isPinned(f);
    window.v6ClearRecentSearches = () => clearRecent();

    // UX-C-14 (batch 28): display name (sentence case for old auto-made names; stored data untouched)
    function dn(f) { return has('_ssDisplayName') ? _ssDisplayName(f) : (f && f.name) || ''; }
    function renameSearch(id, name) {
        const f = G.filters().find(x => x.id === id); const n = String(name || '').trim();
        if (!f) return;
        if (!n) { render(); return; }                 // blank → put the old name back
        // UX-C-14 (batch 28): a name the user typed is kept exactly as typed (never re-cased for display)
        if (n === dn(f)) return;
        f.name = n.slice(0, 40); f.userNamed = true; f.pinned = true;   // UX-C-32 (batch 30): a renamed search is kept (Saved)
        _ssPersist(); renderCustomFilterButtons(); render();
    }
    // UX-C-18 (batch 18, 21 Dec 2026): Before: a confirm dialog and no Undo. Saved searches live only on this
    // phone (localStorage) and AI results stay cached, so this is reversible: now it applies at once with a
    // 10 s Undo that puts every search back (and its on/off state), keeping any search made since.
    function deleteAllSearches() {
        const saved = G.filters().slice(); if (!saved.length) return;
        const savedActive = [...G.active()], savedChip = G.chip(), savedStatus = aiStatus;
        if (has('clearAllCustomFilters')) clearAllCustomFilters();
        aiStatus = null; kwResult = null; view = 'main'; refreshData(); render();
        snack(saved.length === 1 ? `Deleted “${dn(saved[0])}”` : `Deleted ${saved.length} saved searches`, 'Undo', () => {
            const ids = new Set(saved.map(f => f.id));
            try { _ssFilters = saved.concat(G.filters().filter(f => !ids.has(f.id))); } catch (_) { return; }
            savedActive.forEach(id => G.active().add(id));
            if (!G.chip() && savedChip) { try { _ssChipState = savedChip; } catch (_) {} aiStatus = savedStatus; }
            _ssPersist(); renderCustomFilterButtons(); refreshData(); render();
        }, 10000);
    }

    // Public entry for the header search bar
    // UX-C-01 (17 Dec 2026): report what happened so the header keeps the typed text unless
    // the search worked. Before: returned a count (keyword) or nothing (AI) and the header
    // always cleared the field, even for 0 matches, a 1-letter query or a busy AI search.
    window.v6FilterSearch = function (q, mode) {
        const text = String(q || '').trim();
        const letters = text.replace(/[^\p{L}\p{N}]+/gu, '');
        // UX-C-27 (batch 18): never open "Filter trips" (no search field) while an AI run goes on behind it
        if (G.tab() === 'itinerary' && has('v6ItinSearch')) {
            if (letters.length < 2) return { status: 'short' };
            const r = v6ItinSearch(text); return r.count ? { status: 'ok', count: r.count } : { status: 'notrips', info: r };
        }
        if (mode === 'keyword') {
            if (letters.length < 2) return { status: 'short' };
            const n = keywordSearch(text, { fromHeader: true, quiet: true });
            // UX-C-29 (batch 17): scope tells the header how many matches the user can actually see
            return n > 0 ? { status: 'ok', count: n, scope: lastKwScope } : { status: 'none' };
        }
        if (busy) return { status: 'busy' };
        setMode('ai'); open(); const i = $('v6FInput'); if (i) i.value = text; aiSearch(text);
        return { status: 'ok' };
    };

    // ════════════════════════════════════════════════════════════════════
    //  RENDER
    // ════════════════════════════════════════════════════════════════════
    let view = 'main';   // main | days | saved
    let showAllCats = false;
    const getMode = () => localStorage.getItem(LS_MODE) === 'keyword' ? 'keyword' : 'ai';
    function setMode(m) { localStorage.setItem(LS_MODE, m); kwResult = null; }

    // UX-C-21 (batch 17): o.paused → aria-disabled (not `disabled`, so a tap can still explain why) and
    // aria-describedby pointing at the "Paused while Day N is on" line.
    // UX-C-16 (batch 29, 23 Dec 2026): three states, three looks. Before: "off" and "nothing here (0)" were the
    // same dashed grey chip (is-dim). Now: o.zero → is-zero (solid border, 45 % opacity; for AI tags also
    // aria-disabled, no tap); o.off stays is-dim (solid #7d869a border, 3:1, see style.css).
    const chip = (o) => `<button class="v6-fchip${o.on ? ' is-on' : ''}${o.zero ? ' is-zero' : o.off ? ' is-dim' : ''}${o.cls ? ' ' + o.cls : ''}" ${o.attrs || ''} aria-pressed="${o.on ? 'true' : 'false'}"` +
        (o.paused ? ` aria-disabled="true" aria-describedby="${o.paused}"` : o.zeroLock ? ` aria-disabled="true"` : '') + `>` +
        (o.icon ? `<i class="${o.icon}" aria-hidden="true"></i>` : '') + `<span>${esc(o.label)}</span>` +
        (o.count != null ? `<b>${o.count}</b>` : '') + `</button>`;

    // UX-C-32 (batch 30): a star "Save" on a result keeps that search in Saved (filled star + "Saved" once kept)
    function aiWhere() { const f = aiFilterId && G.filters().find(x => x.id === aiFilterId); return f ? whereWord(f) : 'saved'; }
    function saveBtn(id) {
        const f = id && G.filters().find(x => x.id === id); if (!f) return '';
        const on = isPinned(f);
        return `<button type="button" class="v6-flink v6-fsave${on ? ' is-on' : ''}" data-act="pin" data-val="${esc(f.id)}" aria-pressed="${on}" aria-label="${on ? 'Saved' : 'Save'}: ${esc(dn(f))}">` +
               `<i class="fa-${on ? 'solid' : 'regular'} fa-star" aria-hidden="true"></i> ${on ? 'Saved' : 'Save'}</button>`;
    }
    // UX-C-13 (batch 30): privacy note for the first 3 AI searches (or until hidden)
    const LS_AINOTE = 'v6_ai_note_seen';
    const aiNoteN = () => { const n = parseInt(localStorage.getItem(LS_AINOTE) || '0', 10); return isNaN(n) ? 0 : n; };
    const aiNoteShown = () => aiNoteN() < 3;
    function noteAiRun() { try { if (aiNoteShown()) localStorage.setItem(LS_AINOTE, String(aiNoteN() + 1)); } catch (_) {} }
    function hideAiNote() { try { localStorage.setItem(LS_AINOTE, '99'); } catch (_) {} }
    function topOf(key) {
        const c = {}; G.spots().forEach(s => String(s[key] || '').split(key === 'category' ? ',' : '\u0000').forEach(v => { v = v.trim(); if (v) c[v] = (c[v] || 0) + 1; }));
        const e = Object.entries(c).sort((a, b) => b[1] - a[1]); return e.length ? e[0][0] : '';
    }
    // Examples drawn from the user's own spots, so the first try returns something
    function aiExamples() {
        const city = G.city() || topOf('city'), cat = (() => { const st = catStats(G.city()); return st.length ? st[0][0] : topOf('category'); })();
        return [city ? `Quiet cafe in ${city}` : 'Quiet garden near the river',
                cat ? `Must-see ${cat.toLowerCase()} spots` : 'Rainy-day museums',
                'Sunset viewpoints'];
    }
    // Examples only while the field is empty and nothing is running
    function syncExamples() {
        const ex = $('v6FExamples'), inp = $('v6FInput'); if (!ex) return;
        ex.classList.toggle('hidden', !!(inp && inp.value.trim()) || busy);
    }
    window.v6SearchExamples = () => { try { return { ai: aiExamples(), cat: (catStats(G.city())[0] || [])[0] || topOf('category') }; } catch (_) { return { ai: [], cat: '' }; } };

    function renderSearch() {
        const mode = getMode();
        const ai = mode === 'ai';
        let h = `<div class="v6-gl" style="margin-top:4px">Search your spots</div>
            <div class="v6-seg v6-fmode" role="radiogroup" aria-label="Search type">
              <button type="button" class="v6-seg-btn${ai ? ' is-on' : ''}" data-act="mode" data-val="ai" role="radio" aria-checked="${ai}" tabindex="${ai ? 0 : -1}"><i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i> AI search</button>
              <button type="button" class="v6-seg-btn${!ai ? ' is-on' : ''}" data-act="mode" data-val="keyword" role="radio" aria-checked="${!ai}" tabindex="${!ai ? 0 : -1}"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i> Keyword</button>
            </div>
            <form class="v6-fsearch" data-act="submit" autocomplete="off">
              <input id="v6FInput" type="search" enterkeyhint="search" aria-label="${ai ? 'Describe what you want' : 'Keyword'}"
                     placeholder="${ai ? 'Quiet garden near the river' : 'Rooftop, bakery, Louvre…'}">
              <button type="button" class="v6-fclear" data-act="clearq" aria-label="Clear search"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
              <button type="submit" class="v6-fgo" aria-label="Search" ${busy ? 'disabled' : ''}>
                <i class="fa-solid ${busy ? 'fa-circle-notch fa-spin' : 'fa-arrow-up'}"></i></button>
            </form>
            <div class="v6-fhint">${ai ? 'Describe the vibe. AI turns it into tags you can switch on or off.' + (aiNoteShown() ? '' : ` <button type="button" class="v6-flink v6-fwhat" data-act="privacy"><i class="fa-solid fa-circle-info" aria-hidden="true"></i> What's sent?</button>`) : 'Words in names, notes, descriptions, cities and categories. Works offline.'}</div>`;
        // UX-C-13 (batch 30, 23 Dec 2026): say what AI search sends, and where, before the first run, plus examples.
        // Before: "Describe the vibe…" only, one placeholder example, no word that the text leaves the phone.
        // Checked in smart_search.js: the spell check POSTs only the typed text (api.languagetool.org) and the AI
        // step POSTs only { action, input: text } to the Save2Go Apps Script, which asks Google Gemini. No spot data.
        // Same words as Settings › Privacy and data (batch 14). Shown for the first 3 AI searches or until hidden,
        // then a "What's sent?" link stays in the hint line (opens Privacy and data).
        if (ai && aiNoteShown()) h += `<div class="v6-fprivacy" id="v6FPrivacy"><i class="fa-solid fa-shield-halved" aria-hidden="true"></i>` +
            `<span>AI search sends only the words you type to LanguageTool and Google Gemini, not your spots. Keyword search stays on this phone. ` +
            `<button type="button" class="v6-flink" data-act="privacy">Learn more</button></span>` +
            `<button type="button" class="v6-fprivacy-x" data-act="privnote-x" aria-label="Hide this note"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>`;
        if (ai) h += `<div class="v6-fexamples" id="v6FExamples" role="group" aria-label="Examples"><span class="v6-fexamples-lbl">Try</span>` +
            aiExamples().map(t => `<button type="button" class="v6-fchip v6-fexample" data-act="example" data-val="${esc(t)}">${esc(t)}</button>`).join('') + `</div>`;
        if (!ai && kwResult) {
            // UX-C-29 (batch 17): a scope miss carries its one-tap fix ("Show all cities")
            h += kwResult.error ? `<div class="v6-fmsg is-warn"><i class="fa-solid fa-circle-info" aria-hidden="true"></i><span class="v6-fmsg-text">${esc(kwResult.error)}</span>` +
                                  (kwResult.fix ? `<button type="button" class="v6-fmsg-act" data-act="widen" data-val="${esc(kwResult.fix.key)}">${esc(kwResult.fix.label)}</button>` : '') + `</div>`
                                : `<div class="v6-fmsg is-ok"><i class="fa-solid fa-check" aria-hidden="true"></i><span class="v6-fmsg-text">${esc(kwResult.ok)}</span>${saveBtn(kwResult.id)}</div>`;
        }
        if (ai) h += renderAiResult();
        return h;
    }

    function renderAiResult() {
        const cs = G.chip();
        let h = '';
        if (aiStatus) {
            const s = aiStatus.state;
            const qv = aiStatus.query ? `“${esc(aiStatus.query)}”` : 'that';
            // UX-C-15 (batch 18, 21 Dec 2026): four jobs, four looks. Before: one dot (colour only) for busy, done,
            // fallback and failure; "zero" and "error" had no action. Now: spinner = working, check = done,
            // info = fallback (quick matches still usable) + "Retry AI", triangle = failed + "Try again",
            // zero = "Keyword search" (same words, works offline) and says nothing was saved.
            const text = s === 'spell' ? 'Checking spelling and finding matches…'
                       : s === 'p1' ? 'Quick matches shown · AI is refining…'
                       : s === 'p2' ? `AI refined · ${aiWhere() === 'saved' ? 'saved' : 'added to Recent'} as “${esc(aiStatus.name)}”`   // UX-C-32 (batch 30)
                       : s === 'refine' ? `Refining “${esc(aiStatus.name)}”`
                       : s === 'local' ? 'AI is unavailable right now · showing quick matches'
                       : s === 'offline' ? 'You\'re offline · showing quick matches from your saved spots'
                       : s === 'cancelled' ? 'Stopped · showing quick matches'
                       : s === 'timeout' ? 'AI took too long · showing quick matches'
                       : s === 'zero' ? `No spots match ${qv}, so nothing was saved. Try fewer words, or a keyword search.`
                       : s === 'error' ? 'Couldn\'t reach AI search. Check your connection.' : '';
            const job = (s === 'spell' || s === 'p1') ? 'busy' : s === 'error' ? 'error' : (s === 'p2' || s === 'refine') ? 'ok' : 'fallback';
            // UX-C-15 / UX-0-19 Measure (batch 55, 24 Dec 2026): fallback/error banners shown vs Retry tapped vs Retry that worked (once per status)
            if (window.s2gMetrics && !aiStatus._m && (job === 'error' || job === 'fallback' || job === 'ok')) {
                aiStatus._m = 1;
                if (job === 'ok') { if (aiRetryPending) window.s2gMetrics.count('ai_retry_ok'); aiRetryPending = false; }
                else if (s !== 'zero') { window.s2gMetrics.count('ai_search_fail_shown'); aiRetryPending = false; }
            }
            const tone = { busy: 'is-busy', error: 'is-error', ok: 'is-ok', fallback: 'is-warn' }[job];
            const icon = { busy: 'fa-circle-notch fa-spin', error: 'fa-triangle-exclamation', ok: 'fa-check', fallback: 'fa-circle-info' }[job];
            // UX-C-30: a way out while AI works, and a way back in when it didn't
            const canRetry = lastAiQuery && (s === 'local' || s === 'cancelled' || s === 'timeout' || s === 'error' || (s === 'offline' && navigator.onLine !== false));
            const act = job === 'busy'
                ? `<button type="button" class="v6-fmsg-act" data-act="cancelai">Cancel</button>`
                : s === 'zero' && aiStatus.query ? `<button type="button" class="v6-fmsg-act" data-act="kwfallback">Keyword search</button>`
                : canRetry ? `<button type="button" class="v6-fmsg-act" data-act="retryai">${s === 'error' ? 'Try again' : 'Retry AI'}</button>` : '';
            if (text) h += `<div class="v6-fmsg ${tone}" role="status" aria-live="polite"><i class="fa-solid ${icon} v6-fmsg-ico" aria-hidden="true"></i><span class="v6-fmsg-text">${text}` +
                (aiStatus.corrected ? `<br><span class="v6-fsubtle">Spelling corrected · searched for “${esc(aiStatus.corrected)}”</span>` : '') + `</span>${act}</div>`;
            // UX-C-35 (batch 18, 21 Dec 2026): the user's own words stay on the result screen, one tap from editing.
            // Before: both fields were emptied and only the model's name for the search was shown.
            if (aiStatus.query && s !== 'zero' && s !== 'error' && s !== 'spell') {
                h += `<div class="v6-fquery"><span class="v6-fquery-text">Results for “${esc(aiStatus.query)}”</span>` +
                     `<button type="button" class="v6-flink v6-fquery-edit" data-act="editq" aria-label="Edit search: ${esc(aiStatus.query)}">Edit</button>` +
                     saveBtn(aiFilterId) + `</div>`;
            }
        }
        if (!cs || !Array.isArray(cs.allTags) || !cs.allTags.length) return h;
        const counts = tagCounts(cs, scopeRowIds());
        const groups = cs.phase === 'p1' && !cs.allTags.some(t => t.confidence && t.confidence !== 'medium')
            ? [['Quick matches', cs.allTags]]
            : [['Best matches', cs.allTags.filter(t => t.confidence === 'high')],
               ['Related', cs.allTags.filter(t => (t.confidence || 'medium') === 'medium')],
               ['Suggestions', cs.allTags.filter(t => t.confidence === 'low')]];
        groups.forEach(([title, tags]) => {
            if (!tags.length) return;
            // UX-C-16 (batch 29, 23 Dec 2026): Before: off tags read "+ museum" in a dashed grey chip, on tags had only
            // a fill, and a 0-match tag looked like an off one. Now: on = check icon + fill; off = plus icon + solid
            // outline; 0 matches (and off) = faded, no icon, aria-disabled, not tappable. 40 px chips, 8 px gaps.
            h += `<div class="v6-gl">${title}</div><div class="v6-fchips v6-ftags">` +
                 tags.map(t => { const n = t.tag || t; const on = cs.activeTags.has(n); const c = counts[n] || 0;
                     const zero = !on && !c;
                     return chip({ label: n, count: c, on, off: !on, zero, zeroLock: zero,
                                   icon: on ? 'fa-solid fa-check' : zero ? '' : 'fa-solid fa-plus',
                                   attrs: `data-act="tag" data-val="${esc(n)}"` + (zero ? ` aria-label="${esc(n)}, no spots match"` : '') }); }).join('') +
                 `</div>`;
        });
        const city = G.city();
        // UX-C-16 (batch 29): the last-tag guard is an inline note (was a snackbar).
        h += `<div class="v6-fhint" role="status">${lastTagNote ? 'Keep at least one tag on. To stop this search, switch it off under Saved searches.'
              : `Tap a tag to include or leave it out${city ? ` · combined with ${esc(city)}` : ''}.`}</div>`;
        return h;
    }

    // UX-C-32 (batch 30, 23 Dec 2026): "Saved" (kept) and "Recent" (last 8, newest first) instead of one growing
    // "Saved searches" block. Tapping a chip still turns it on or off; Edit manages both.
    function renderSaved() {
        const list = G.filters(); if (!list.length && !lastDrop) return '';
        const act = G.active();
        const scope = scopeRowIds();
        const paused = G.itin() ? pausedLine('v6FPausedSaved', 'They come back when you turn the day off.') : '';
        const chips = arr => `<div class="v6-fchips${G.itin() ? ' is-paused' : ''}">` + arr.map(f => {
                // Count within the current city / show scope so it matches every other number in the sheet
                const ids = (G.chip() && G.chip().filterId === f.id && G.chip().refinedRowIds) ? G.chip().refinedRowIds : (f.matchedRowIds || []);
                const n = ids.reduce((a, id) => a + (scope.has(String(id)) ? 1 : 0), 0);
                return chip({ label: dn(f), count: n, on: act.has(f.id), paused: G.itin() ? 'v6FPausedSaved' : '', icon: f.source === 'keyword' ? 'fa-solid fa-magnifying-glass' : 'fa-solid fa-wand-magic-sparkles', attrs: `data-act="search" data-val="${esc(f.id)}"` });
            }).join('') + `</div>`;
        const sv = savedList(), rc = recentList();
        const edit = `<button class="v6-flink" data-act="view" data-val="saved">Edit</button>`;
        let h = '';
        if (sv.length) h += `<div class="v6-gl"><span>Saved searches</span>${edit}</div>` + paused + chips(sv);
        if (rc.length || lastDrop) {
            h += `<div class="v6-gl"><span>Recent searches</span>${sv.length ? '' : edit}</div>` + (sv.length ? '' : paused) + (rc.length ? chips(rc) : '');
            const dropNames = lastDrop ? lastDrop.items.map(x => dn(x.f)) : [];
            h += `<div class="v6-fhint" role="status">` + (dropNames.length
                ? `${dropNames.length === 1 ? `“${esc(dropNames[0])}” dropped off` : `${dropNames.length} older searches dropped off`} · Recent keeps the last ${RECENT_MAX}. <button type="button" class="v6-flink" data-act="undodrop">Undo</button>`
                : `Recent keeps your last ${RECENT_MAX}. To keep one, tap Edit, then the star.`) + `</div>`;
        }
        if (!G.itin()) h += act.size > 1 ? `<div class="v6-fhint">Showing spots that match any of ${act.size} searches.</div>`
                // UX-C-17 (batch 18): say the new rule where the saved searches are
                : list.length > 1 ? `<div class="v6-fhint">A new search replaces the one that's on. Tap more searches here to combine them.</div>` : '';
        return h;
    }

    function renderCity() {
        const city = G.city();
        if (G.tab() === 'itinerary') {
            const list = itinCities();
            if (!list.length) return '';
            const total = G.itins().length;
            return `<div class="v6-gl">City</div><div class="v6-fchips">` +
                chip({ label: 'All', count: total, on: !city, attrs: 'data-act="city" data-val=""' }) +
                list.map(([c, n]) => chip({ label: c, count: n, on: c === city, attrs: `data-act="city" data-val="${esc(c)}"` })).join('') + `</div>`;
        }
        const st = cityStats();
        return `<div class="v6-gl">City</div><div class="v6-fchips">` +
            chip({ label: 'All', count: st.all, on: !city, attrs: 'data-act="city" data-val=""' }) +
            st.list.map(([c, n]) => chip({ label: c, count: n, on: c === city, zero: !n && c !== city, attrs: `data-act="city" data-val="${esc(c)}"` })).join('') + `</div>`;
    }

    function renderShow() {
        const itinTab = G.tab() === 'itinerary';
        // UX-C-11 (batch 28, 23 Dec 2026): real switches. Before: aria-pressed buttons, 44×26 visual, state shown by
        // colour and knob position only, and only the knob was tappable. Now: role="switch" + aria-checked, the whole
        // row (≥ 52 px) toggles it, a ✓ in the knob marks "on" (shape, not only colour), the off track has a 3:1 edge.
        return `<div class="v6-gl">Show</div><div class="v6-grp">
            <div class="v6-row v6-row-switch"><i class="fa-solid fa-star v6-row-ico" aria-hidden="true"></i>
              <div class="v6-row-main"><div class="v6-row-title">Starred only</div>${itinTab ? '<div class="v6-row-sub">Starred trips</div>' : ''}</div>
              <button type="button" class="v6-switch" data-act="starred" role="switch" aria-checked="${G.starred()}" aria-label="${itinTab ? 'Starred trips only' : 'Starred only'}"><span></span></button></div>` +
            // UX-C-28 (batch 9): positive label. Before: "Hide done spots", on by default (a double
            // negative that hid spots silently). Now: "Show visited spots", off by default, and the sub-line
            // says how many are hidden right now. Same state (hideCompletedSpotsStateBool), inverted switch.
            (itinTab ? '' : (() => { const hid = doneHiddenCount(); return `
            <div class="v6-row v6-row-switch"><i class="fa-solid fa-circle-check v6-row-ico" aria-hidden="true"></i>
              <div class="v6-row-main"><div class="v6-row-title">Show visited spots</div><div class="v6-row-sub">${hid ? `${hid} visited ${hid === 1 ? 'spot' : 'spots'} hidden now` : "Spots you've already visited"}</div></div>
              <button type="button" class="v6-switch" data-act="hidedone" role="switch" aria-checked="${!G.hideDone()}" aria-label="Show visited spots"><span></span></button></div>`; })()) +
            `</div>`;
    }

    function renderCats() {
        const city = G.city(), stats = catStats(city), sel = G.cats(), day = G.itin();
        if (!stats.length) return `<div class="v6-gl">Categories</div><div class="v6-fhint">No categories${city ? ' in ' + esc(city) : ''} yet.</div>`;
        const main = stats.filter(([c, n]) => n > 2 || sel.includes(c));
        const rest = stats.filter(e => !main.includes(e));
        const shown = showAllCats ? stats : main;
        let h = `<div class="v6-gl"><span>Categories${sel.length && !day ? ` · ${sel.length}` : ''}</span>` +
                (sel.length && !day ? `<button class="v6-flink" data-act="clearcats">Clear</button>` : '') + `</div>`;
        if (day) h += pausedLine('v6FPausedCats', 'Your categories come back when you turn the day off.');
        h += `<div class="v6-fchips${day ? ' is-paused' : ''}">` +
             shown.map(([c, n]) => chip({ label: c, count: n, on: sel.includes(c) && !day, zero: !n && !sel.includes(c), paused: day ? 'v6FPausedCats' : '', attrs: `data-act="cat" data-val="${esc(c)}"` })).join('') +
             (rest.length ? `<button class="v6-fchip v6-fmore" data-act="morecats">${showAllCats ? 'Fewer' : '+' + rest.length + ' more'}</button>` : '') +
             `</div>` + (sel.length > 1 && !day ? `<div class="v6-fhint">Showing spots in any of these categories.</div>` : '');
        return h;
    }

    function renderDayRow() {
        const day = G.itin(), city = G.city();
        const avail = G.itins().filter(i => !city || String(i.city || '').trim() === city);
        if (!day && !avail.length) return '';
        const it = day && itinById(day.itineraryId);
        const tl = day && it && it.days && it.days[day.dayIndex] ? (it.days[day.dayIndex].timeline || []) : [];
        const n = tl.length;
        // UX-C-26 (batch 29): say how many of the day's stops the map shows when Starred / Hide done hide some.
        // Before: "5 spots · tap to change" while the map showed 3. Now: "5 stops · 3 shown · tap to change".
        let shown = n;
        if (n) { try { const ids = new Set(getFilteredDatasetRows().map(r => String(r.rowid))); shown = new Set(tl.map(x => String(x.rowid)).filter(id => ids.has(id))).size; } catch (_) {} }
        const subTxt = `${stopsWord(n)}${n && shown < n ? ` · ${shown} shown` : ''} · tap to change`;
        return `<div class="v6-gl">Trip day</div><div class="v6-grp">` + (day
            ? `<div class="v6-row"><i class="fa-solid fa-route v6-row-ico" style="color:var(--v6-accent)" aria-hidden="true"></i>
                 <button class="v6-row-main" data-act="view" data-val="days" style="text-align:left"><span class="v6-row-title">${esc(dayLabel(day))}</span><span class="v6-row-sub">${subTxt}</span></button>
                 <button class="v6-icon-btn" data-act="clearday" aria-label="Turn trip day off"><i class="fa-solid fa-xmark"></i></button></div>`
            : `<button class="v6-row" data-act="view" data-val="days"><i class="fa-solid fa-route v6-row-ico" aria-hidden="true"></i>
                 <div class="v6-row-main"><div class="v6-row-title">None</div><div class="v6-row-sub">Show one day's spots and route</div></div>
                 <i class="fa-solid fa-chevron-right v6-chev" aria-hidden="true"></i></button>`) + `</div>`;
    }

    function renderDaysView() {
        const city = G.city(), day = G.itin();
        const its = G.itins().filter(i => !city || String(i.city || '').trim() === city);
        let h = `<div class="v6-fsub"><button class="v6-x" data-act="view" data-val="main" aria-label="Back to filters"><i class="fa-solid fa-arrow-left"></i></button><span>Trip day</span></div>`;
        if (!its.length) return h + `<div class="v6-empty">No itineraries${city ? ' in ' + esc(city) : ''} yet.</div>`;
        h += `<div class="v6-fhint" style="margin-top:0">Shows only that day's spots and route. Categories pause and come back when you turn the day off.</div>`;
        its.forEach(it => {
            const days = (it.days || []).map((d, i) => ({ d, i })).filter(x => !x.d || !x.d.isSuggested);
            h += `<div class="v6-gl">${esc(it.title || 'Untitled')}${it.city ? ' · ' + esc(it.city) : ''}</div><div class="v6-grp">`;
            if (!days.length) h += `<div class="v6-row"><div class="v6-row-sub">No days yet</div></div>`;
            days.forEach(({ d, i }, vis) => {
                const n = (d && d.timeline || []).length;
                const date = dayDateText(d);   // UX-C-26 (batch 29): local date, same as the map chip
                const on = day && day.itineraryId === it.id && day.dayIndex === i;
                h += n
                    ? `<button class="v6-row" data-act="day" data-itin="${esc(it.id)}" data-day="${i}"><div class="v6-row-main"><div class="v6-row-title">Day ${vis + 1}${date ? ' · ' + esc(date) : ''}</div><div class="v6-row-sub">${stopsWord(n)}</div></div>${on ? '<i class="fa-solid fa-check v6-accent-ico" aria-hidden="true"></i>' : ''}</button>`
                    : `<div class="v6-row is-disabled" aria-disabled="true"><div class="v6-row-main"><div class="v6-row-title">Day ${vis + 1}${date ? ' · ' + esc(date) : ''}</div><div class="v6-row-sub">No stops yet</div></div></div>`;
            });
            h += `</div>`;
        });
        return h;
    }

    // UX-C-32 (batch 30): Edit lists Saved, then Recent; a star on each row moves it between them (aria-pressed),
    // "Clear recent" (Undo, 10 s) and "Bring back N" for searches that dropped off Recent.
    function renderSavedView() {
        const list = G.filters(), bin = readDropped();
        let h = `<div class="v6-fsub"><button class="v6-x" data-act="view" data-val="main" aria-label="Back to filters"><i class="fa-solid fa-arrow-left"></i></button><span>Your searches</span></div>`;
        const back = bin.length ? `<button class="v6-btn v6-btn-ghost v6-btn-block" data-act="bringback" style="margin-top:10px">Bring back ${bin.length} older ${bin.length === 1 ? 'search' : 'searches'}</button>` : '';
        if (!list.length) return h + `<div class="v6-empty">No searches yet. Searches you run show here under Recent (the last ${RECENT_MAX}). Tap the star to keep one.</div>` + back;
        const row = f => {
            const n = (f.matchedRowIds || []).length, ai = f.source !== 'keyword', pin = isPinned(f);
            return `<div class="v6-row v6-saved-row">
                <i class="fa-solid ${ai ? 'fa-wand-magic-sparkles' : 'fa-magnifying-glass'} v6-row-ico" aria-hidden="true"></i>
                <div class="v6-row-main"><input class="v6-saved-name" data-act="rename" data-val="${esc(f.id)}" value="${esc(dn(f))}" aria-label="Search name" maxlength="40">
                  <div class="v6-row-sub">${f.query ? '“' + esc(f.query) + '” · ' : ''}${n} ${n === 1 ? 'spot' : 'spots'}</div></div>
                <button class="v6-icon-btn v6-fpin${pin ? ' is-on' : ''}" data-act="pin" data-val="${esc(f.id)}" aria-pressed="${pin}" aria-label="Keep in saved searches: ${esc(dn(f))}"><i class="fa-${pin ? 'solid' : 'regular'} fa-star" aria-hidden="true"></i></button>
                ${ai && f.tags && f.tags.length ? `<button class="v6-icon-btn" data-act="refine" data-val="${esc(f.id)}" aria-label="Refine tags"><i class="fa-solid fa-sliders"></i></button>` : ''}
                <button class="v6-icon-btn v6-danger" data-act="delsearch" data-val="${esc(f.id)}" aria-label="Delete search"><i class="fa-solid fa-trash-can"></i></button>
              </div>`; };
        const sv = savedList(), rc = recentList();
        if (sv.length) h += `<div class="v6-gl">Saved · kept until you delete them</div><div class="v6-grp">` + sv.map(row).join('') + `</div>`;
        if (rc.length) h += `<div class="v6-gl">Recent · last ${RECENT_MAX}</div><div class="v6-grp">` + rc.map(row).join('') + `</div>` +
            (rc.some(f => !G.active().has(f.id)) ? `<button class="v6-btn v6-btn-ghost v6-btn-block" data-act="clearrecent" style="margin-top:10px">Clear recent searches</button>` : '');
        h += back + `<button class="v6-btn v6-btn-ghost v6-btn-block v6-danger" data-act="delall" style="margin-top:10px">Delete all searches</button>`;
        return h;
    }

    function render() {
        const body = $('v6FBody'); if (!body) return;
        const itinTab = G.tab() === 'itinerary';
        let h = '';
        if (view === 'days') h = renderDaysView();
        else if (view === 'saved') h = renderSavedView();
        else h = (itinTab ? (itinQ() ? `<div class="v6-gl" style="margin-top:4px">Trip search</div><div class="v6-fmsg is-ok"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><span class="v6-fmsg-text">Trips matching “${esc(itinQ())}”</span><button type="button" class="v6-fmsg-act" data-act="clearitinq">Clear search</button></div>` : '')
                                 : renderSearch() + renderSaved()) + renderCity() + renderShow() + (itinTab ? '' : renderCats() + renderDayRow());
        const keepVal = ($('v6FInput') || {}).value || '';
        // UX-C-10 (batch 7): remember which control had focus (and the scroll) so a re-render
        // doesn't throw keyboard / Switch Control / VoiceOver focus back to the top of the page.
        const fa = document.activeElement && body.contains(document.activeElement) ? document.activeElement : null;
        const fKey = fa ? ['act', 'val', 'itin', 'day'].map(k => fa.getAttribute('data-' + k) || '').join('|') : null;
        const fIdx = fa ? [...body.querySelectorAll('button, input, [tabindex]')].indexOf(fa) : -1;
        const scroll = body.scrollTop;
        body.innerHTML = h;
        if (keepVal && $('v6FInput')) $('v6FInput').value = keepVal;
        syncExamples();   // UX-C-13 (batch 30)
        body.scrollTop = scroll;
        if (fa) {
            const all = [...body.querySelectorAll('button, input, [tabindex]')];
            const same = fKey !== '|||' ? all.find(el => ['act', 'val', 'itin', 'day'].map(k => el.getAttribute('data-' + k) || '').join('|') === fKey) : null;
            const next = same || all[Math.min(Math.max(fIdx, 0), all.length - 1)] || $('v6FTitle');
            if (next) { if (next === $('v6FTitle')) next.setAttribute('tabindex', '-1'); next.focus({ preventScroll: true }); }
        }

        // Footer
        const n = itinTab ? itinCount() : resultCount();
        // UX-C-09 (batch 28, 23 Dec 2026): Before: "Show 0 spots" stayed a live primary button (it only closed the
        // sheet), and Clear all sat at 40 % opacity when nothing was on (below 3:1). Now: at 0 the button reads
        // "No spots match", is disabled and points (aria-describedby) at the hint above with its fix; while an AI
        // search runs it says "Updating…"; Clear all is a text button that is hidden when nothing is on.
        // The × still closes; filters apply live, so there is no Cancel/Done.
        const go = $('v6FShow');
        const noun = itinTab ? (n === 1 ? 'itinerary' : 'itineraries') : (n === 1 ? 'spot' : 'spots');
        go.textContent = busy && !itinTab ? 'Updating…' : n === 0 ? `No ${itinTab ? 'itineraries' : 'spots'} match` : `Show ${n.toLocaleString()} ${noun}`;
        if (n === 0 && document.activeElement === go) { const t = $('v6FTitle'); if (t) { t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); } }
        go.disabled = n === 0;
        if (n === 0) go.setAttribute('aria-describedby', 'v6FEmptyHint'); else go.removeAttribute('aria-describedby');
        const clr = $('v6FClear'), cnt = activeFilterCount();
        clr.disabled = !cnt; clr.hidden = !cnt; clr.textContent = cnt ? `Clear all (${cnt})` : 'Clear all';
        // UX-C-20 (batch 7): the empty hint names what is on and offers the way out.
        const hint = $('v6FEmptyHint');
        hint.classList.toggle('hidden', n !== 0);
        if (n === 0) {
            const doneOnly = itinTab ? 0 : countIfDoneShown();
            const names = activeFilterNames();
            if (doneOnly) {
                hint.innerHTML = `<span>All ${doneOnly} matching ${doneOnly === 1 ? 'spot is' : 'spots are'} visited.</span><button type="button" class="v6-fempty-act" data-empty="done">Show visited spots</button>`;
            } else {
                // Offer the one change that brings results back (the footer already has Clear all).
                const fix = itinTab ? null : singleFix();
                hint.innerHTML = `<span>No ${itinTab ? 'itineraries' : 'spots'} match${names.length ? ': ' + esc(names.join(' · ')) : ''}.</span>` +
                                 (fix ? `<button type="button" class="v6-fempty-act" data-empty="${fix.key}">${esc(fix.label)}</button>` : '');
            }
        }
        // One polite live region for the result count (debounced), so changes aren't silent.
        clearTimeout(render._liveT);
        render._liveT = setTimeout(() => {
            const live = $('v6FLive'); if (!live) return;
            live.textContent = itinTab ? `${n} ${n === 1 ? 'itinerary' : 'itineraries'}` : `${n} ${n === 1 ? 'spot' : 'spots'}`;
        }, 300);
        $('v6FTitle').textContent = itinTab ? 'Filter trips' : 'Filters';
    }
    function itinCount() {
        const city = G.city(); let star = false; try { star = !!itinShowStarredOnly; } catch (_) {}
        // UX-C-27 (batch 18): the trip search from the header counts too
        return G.itins().filter(i => (!city || i.city === city) && (!star || i.starred) && (!has('v6ItinQueryMatch') || v6ItinQueryMatch(i))).length;
    }

    // ════════════════════════════════════════════════════════════════════
    //  OPEN / CLOSE
    // ════════════════════════════════════════════════════════════════════
    function open(e) {
        if (e && e.stopPropagation) e.stopPropagation();
        if (has('killLiveSpeechBubbleHUDState')) killLiveSpeechBubbleHUDState();
        if (has('closeFabMenuIfOpen')) closeFabMenuIfOpen();
        if (has('_setFabsVisible')) _setFabsVisible(false);
        view = 'main'; showAllCats = false; kwResult = null;
        if (!G.chip()) aiStatus = null;
        render();
        $('v6FOverlay').classList.remove('hidden');
        // UX-C-08 (batch 53, 24 Dec 2026): on the Trips tab (city + Starred only) the sheet opens at half height
        // (55 dvh) so the trips stay visible; drag the grabber up for full height (back_v6.js snap points).
        // Before: always 90 dvh. The Map tab keeps the full sheet (long category list).
        const fs = $('v6FSheet'), half = G.tab() === 'itinerary';
        if (half) fs.setAttribute('data-s2g-snap', 'half'); else fs.removeAttribute('data-s2g-snap');
        fs.classList.toggle('is-half', half);
        requestAnimationFrame(() => $('v6FSheet').classList.add('is-open'));
    }
    function close() {
        const s = $('v6FSheet'); if (!s) return;
        s.classList.remove('is-open');
        $('v6FOverlay').classList.add('hidden');
        if (has('_setFabsVisible')) setTimeout(() => _setFabsVisible(true), 200);
    }
    const isOpen = () => $('v6FSheet') && $('v6FSheet').classList.contains('is-open');

    // Route every existing caller (chips, header, aap.js) to the new sheet
    window.openUnifiedFilterSheet  = open;
    window.closeUnifiedFilterSheet = close;

    // Any path that turns a day on (incl. the Itinerary tab) pauses categories instead of deleting them
    function hookApplyDay() {
        const orig = window.applyItineraryDayFilter;
        if (typeof orig !== 'function' || orig.__v6f) return;
        window.applyItineraryDayFilter = function (id, idx) {
            const cats = G.cats();
            if (cats.length && !localStorage.getItem(LS_PAUSED)) localStorage.setItem(LS_PAUSED, JSON.stringify(cats));
            return orig.apply(this, arguments);
        };
        window.applyItineraryDayFilter.__v6f = true;
    }
    // Spell-check may rewrite the query — show the user what was really searched
    let lastCorrected = null;
    function hookBadge() {
        const orig = window._ssSetAiBadge;
        if (typeof orig !== 'function' || orig.__v6f) return;
        window._ssSetAiBadge = function (state, extra) {
            if (state === 'corrected' && extra) lastCorrected = String(extra);
            return orig.apply(this, arguments);
        };
        window._ssSetAiBadge.__v6f = true;
    }
    // AI phase 2 finishes in the background — update the sheet when it does
    function hookPhase2() {
        const orig = window._ssPhase2AI;
        if (typeof orig !== 'function' || orig.__v6f) return;
        window._ssPhase2AI = async function (q, filterId) {
            const r = await orig.apply(this, arguments);
            const f = G.filters().find(x => x.id === filterId);
            const cs = G.chip();
            if (f && cs && cs.filterId === filterId) {
                const corrected = aiStatus && aiStatus.corrected;
                const query = (aiStatus && aiStatus.query) || lastAiQuery;   // UX-C-35 (batch 18)
                const outcome = window._ssP2Outcome;   // UX-C-30: say why AI didn't refine
                if (f.source === 'ai') { applyDefaultTags(); aiStatus = { state: 'p2', name: dn(f), corrected, query }; }
                else aiStatus = { state: (outcome === 'offline' || outcome === 'cancelled' || outcome === 'timeout') ? outcome : 'local', name: dn(f), corrected, query };
                checkAiZero(true);
                // UX-C-35 (batch 18): AI found nothing → the words go back in the field for editing (not focused)
                if (aiStatus && aiStatus.state === 'zero' && query) { const i = $('v6FInput'); if (i && !i.value) i.value = query; }
                refreshData();
            }
            if (isOpen()) render();
            return r;
        };
        window._ssPhase2AI.__v6f = true;
    }

    // ════════════════════════════════════════════════════════════════════
    //  EVENTS
    // ════════════════════════════════════════════════════════════════════
    function onClick(e) {
        // UX-C-11 (batch 28): a tap anywhere on a switch row toggles its switch
        const sr = !e.target.closest('[data-act]') && e.target.closest('.v6-row-switch');
        if (sr) { const sw = sr.querySelector('.v6-switch'); if (sw) { sw.click(); return; } }
        const b = e.target.closest('[data-act]'); if (!b || b.tagName === 'FORM' || b.tagName === 'INPUT') return;
        const a = b.dataset.act, v = b.dataset.val;
        // UX-C-12 (batch 28, 23 Dec 2026): Before: role=tab with no tab panel, and 30 ms after a switch focus jumped to
        // the text field (so a keyboard / Switch Control user could not stay on the control). Now: a radio group with
        // roving tabindex and arrow keys (see keydown below); focus stays on the chosen option.
        if (a === 'mode') { if (v !== getMode()) { setMode(v); render(); } const nb = document.querySelector(`#v6FBody [data-act="mode"][data-val="${v}"]`); if (nb && e.detail === 0) nb.focus({ preventScroll: true }); }
        else if (a === 'tag') toggleTag(v);
        else if (a === 'search') toggleSearch(v);
        else if (a === 'city') chooseCity(v || null);
        else if (a === 'starred') toggleStarred();
        else if (a === 'hidedone') toggleHideDone();
        else if (a === 'cat') toggleCat(v);
        else if (a === 'clearcats') clearCats();
        else if (a === 'morecats') { showAllCats = !showAllCats; render(); }
        else if (a === 'clearq') { const i = $('v6FInput'); if (i) { i.value = ''; i.focus(); } }   // UX-C-22
        else if (a === 'cancelai') { if (typeof window._ssCancelAI === 'function') window._ssCancelAI(); if (aiStatus && aiStatus.state === 'spell') { aiStatus = { state: 'cancelled', name: '', query: aiStatus.query }; } render(); }
        else if (a === 'retryai') { if (lastAiQuery) { aiRetryPending = true; if (window.s2gMetrics) window.s2gMetrics.count('ai_retry_tap');   // UX-C-15 Measure (batch 55)
                 const i = $('v6FInput'); if (i) i.value = lastAiQuery; aiSearch(lastAiQuery); } }
        else if (a === 'widen') widenScope(v);                                   // UX-C-29 (batch 17)
        // UX-C-35 (batch 18): Edit puts the words back in the field, focused, cursor at the end. A new run replaces.
        else if (a === 'editq') { const q = aiStatus && aiStatus.query; const i = $('v6FInput'); if (q && i) { i.value = q; i.focus(); try { i.setSelectionRange(q.length, q.length); } catch (_) {} i.scrollIntoView && i.scrollIntoView({ block: 'nearest' }); } }
        // UX-C-15 (batch 18): 0 AI matches → same words as a keyword search (works offline)
        else if (a === 'kwfallback') { const q = (aiStatus && aiStatus.query) || lastAiQuery; if (q) { setMode('keyword'); aiStatus = null; render(); const i = $('v6FInput'); if (keywordSearch(q)) { if (i) i.value = ''; showResultBanner(); } else refocusInput(q); } }
        else if (a === 'clearday') clearDay();
        else if (a === 'clearitinq') { if (has('v6ItinSearch')) v6ItinSearch(''); render(); }   // UX-C-27 (batch 18)
        else if (a === 'view') { view = v; render(); const bd = $('v6FBody'); if (bd) bd.scrollTop = 0; }
        else if (a === 'day') chooseDay(b.dataset.itin, parseInt(b.dataset.day, 10));
        else if (a === 'refine') refineSearch(v);
        else if (a === 'delsearch') deleteSearch(v);
        else if (a === 'delall') deleteAllSearches();
        // UX-C-32 (batch 30): Save / unsave, Undo a drop, clear Recent, bring back dropped searches
        else if (a === 'pin') togglePin(v);
        else if (a === 'undodrop') undoDrop();
        else if (a === 'clearrecent') clearRecent();
        else if (a === 'bringback') bringBack();
        // UX-C-13 (batch 30): privacy note → Settings › Privacy and data; hide the note; examples fill and run
        else if (a === 'privacy') { if (typeof window.v6OpenPrivacy === 'function') window.v6OpenPrivacy(); }
        else if (a === 'privnote-x') { hideAiNote(); render(); const l = document.querySelector('#v6FBody .v6-fwhat'); if (l) l.focus({ preventScroll: true }); }
        else if (a === 'example') { const i = $('v6FInput'); if (i && v && !busy) { i.value = v; i.blur(); aiSearch(v).then(showResultBanner); } }
    }
    // UX-C-33 (batch 9, 18 Dec 2026): close the keyboard when a sheet search runs and bring the
    // result into view. Before: #v6FInput kept focus, so on a phone the keyboard covered the banner,
    // tags and counts. Now: success → blur + scroll the banner into view; 0 results / error → the
    // text stays, focused and selected, for retyping.
    function showResultBanner() {
        requestAnimationFrame(() => { const m = document.querySelector('#v6FBody .v6-fmsg'); if (m && m.scrollIntoView) m.scrollIntoView({ block: 'nearest' }); });
    }
    function refocusInput(text) {
        const i = $('v6FInput'); if (!i || !isOpen()) return;
        if (text != null && !i.value) i.value = text;
        i.focus(); try { i.select(); } catch (_) {}
    }
    async function onSubmit(e) {
        e.preventDefault();
        const inp = $('v6FInput');
        const q = (inp || {}).value || '';
        if (getMode() === 'keyword') {
            if (keywordSearch(q)) { $('v6FInput').value = ''; $('v6FInput').blur(); showResultBanner(); }
            else refocusInput(q);
            return;
        }
        if (!q.trim() || busy) return;
        if (inp) inp.blur();
        const p = aiSearch(q);
        showResultBanner();
        try { await p; } catch (_) {}
        const st = aiStatus && aiStatus.state;
        if (st === 'zero' || st === 'error') refocusInput(q);
        else showResultBanner();
    }

    // UX-C-31 (batch 30, 23 Dec 2026): the header suggestions turn a saved or recent search on without retyping.
    // Same rule as a new search (batch 18): it replaces the search that is on, with "Keep both"; otherwise Undo.
    function useSearch(id) {
        const f = G.filters().find(x => x.id === id); if (!f) return false;
        if (G.itin()) { pausedTap('Saved searches'); return false; }
        const prevOn = [...G.active()];
        f.usedAt = Date.now();
        G.active().add(id);
        const off = replaceActive(id, prevOn);
        _ssPersist(); renderCustomFilterButtons(); refreshData();
        if (has('v6PulseChip')) v6PulseChip(id);
        const scope = scopeRowIds(), n = (f.matchedRowIds || []).reduce((a, x) => a + (scope.has(String(x)) ? 1 : 0), 0);
        const cnt = `${n} ${n === 1 ? 'spot' : 'spots'}${G.city() ? ' in ' + G.city() : ''}`;
        if (off.length) announceReplace(dn(f), off, f.query, cnt);
        else if (!prevOn.includes(id)) snack(`Showing “${dn(f)}” · ${cnt}`, 'Undo', () => {
            G.active().clear(); prevOn.forEach(x => G.active().add(x));
            _ssPersist(); renderCustomFilterButtons(); refreshData(); if (has('v6RenderChips')) v6RenderChips();
        });
        return true;
    }
    window.v6UseSearch = useSearch;
    window.v6SearchLists = () => ({ saved: savedList(), recent: recentList(), name: dn, total: G.filters().length + readDropped().length });

    // UX-C-36 (batch 30, 23 Dec 2026): filters restored from last time say so once at launch.
    // Before: city, categories, searches, Starred and "Show done" came back silently; the map simply showed fewer
    // spots. Now: when any are on, one snack under the header: "Filters from last time: Paris · Starred · 212 of
    // 683 spots" with Clear (which gives the usual "Filters cleared · Undo"). Once per launch, after the spots
    // have loaded (never on a fresh install or with no filters on); the same set is mentioned at most 3 launches
    // in a row (MI-74), stored in v6_launch_filters_note.
    function launchNote() {
        let tries = 0;
        const t = setInterval(() => {
            if (++tries > 60) { clearInterval(t); return; }
            const loaded = window.s2gSpotsSync && window.s2gSpotsSync.state === 'ok';
            const lm = $('userModal');
            if (!loaded || !G.spots().length || (lm && !lm.classList.contains('hidden'))) return;
            clearInterval(t);
            setTimeout(showLaunchNote, 800);
        }, 500);
    }
    function showLaunchNote() {
        const itinTab = G.tab() === 'itinerary';
        const names = activeFilterNames();
        if (!itinTab && !G.hideDone()) names.push('Visited spots shown');
        if (!names.length) return;
        const key = names.join('|');
        let st = {}; try { st = JSON.parse(localStorage.getItem('v6_launch_filters_note') || '{}') || {}; } catch (_) {}
        const n = st.key === key ? (st.n || 0) : 0;
        if (n >= 3) return;
        try { localStorage.setItem('v6_launch_filters_note', JSON.stringify({ key, n: n + 1 })); } catch (_) {}
        const total = G.spots().length, shown = resultCount();
        const list = names.slice(0, 3).join(' · ') + (names.length > 3 ? ` +${names.length - 3}` : '');
        snack(`Filters from last time: ${list}` + (!itinTab && shown < total ? ` · ${shown.toLocaleString()} of ${total.toLocaleString()} spots` : ''),
              'Clear', () => { clearAll(); if (has('v6RenderChips')) v6RenderChips(); }, 8000, { top: true });
    }

    function init() {
        if (!$('v6FSheet')) return;
        hookApplyDay(); hookPhase2(); hookBadge();
        const body = $('v6FBody');
        body.addEventListener('click', onClick);
        body.addEventListener('submit', onSubmit);
        body.addEventListener('change', e => { const t = e.target; if (t.dataset.act === 'rename') renameSearch(t.dataset.val, t.value); });
        body.addEventListener('input', e => { if (e.target && e.target.id === 'v6FInput') syncExamples(); });   // UX-C-13 (batch 30)
        launchNote();   // UX-C-36 (batch 30)
        body.addEventListener('keydown', e => { const t = e.target; if (t.dataset && t.dataset.act === 'rename' && e.key === 'Enter') t.blur(); });
        // UX-C-12 (batch 28): arrow keys / Home / End move the search-type choice (radio group), focus follows
        body.addEventListener('keydown', e => {
            const t = e.target; if (!t.dataset || t.dataset.act !== 'mode') return;
            const k = e.key, order = ['ai', 'keyword'];
            if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(k)) return;
            e.preventDefault();
            const i = order.indexOf(t.dataset.val);
            const nv = k === 'Home' ? order[0] : k === 'End' ? order[1] : order[(i + (k === 'ArrowLeft' || k === 'ArrowUp' ? -1 : 1) + 2) % 2];
            if (nv !== getMode()) { setMode(nv); render(); }
            const nb = document.querySelector(`#v6FBody [data-act="mode"][data-val="${nv}"]`); if (nb) nb.focus({ preventScroll: true });
        });
        // UX-C-33 (batch 9): keep the rename field above the on-screen keyboard
        body.addEventListener('focusin', e => { const t = e.target; if (t.dataset && t.dataset.act === 'rename') setTimeout(() => { if (document.activeElement === t && t.scrollIntoView) t.scrollIntoView({ block: 'center' }); }, 300); });
        $('v6FOverlay').addEventListener('click', close);
        $('v6FClose').addEventListener('click', close);
        $('v6FShow').addEventListener('click', close);
        $('v6FClear').addEventListener('click', clearAll);
        $('v6FEmptyHint').addEventListener('click', (e) => {
            const b = e.target.closest('[data-empty]'); if (!b) return;
            const k = b.dataset.empty;
            if (k === 'done') toggleHideDone();
            else if (k === 'starred') { toggleStarred(); refreshData(); }
            else if (k === 'city') { setCities([]); refreshData(); render(); }
            else clearAll();
        });
        document.addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen()) close(); });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
