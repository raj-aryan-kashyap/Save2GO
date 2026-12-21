// ================================================================
//  filter_v6.js  —  Save2Go V6 filter sheet
//
//  Replaces the old 4-page filter sheet with one page:
//    Search (AI | Keyword) → AI tag refinement → Saved searches
//    City (with counts) → Show (Starred only / Hide done)
//    Categories (with counts) → Itinerary day → Clear all · Show N spots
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
    function snack(msg, actionLabel, onAction, ms = 5000) {
        let el = $('v6Snack');
        if (!el) {
            el = document.createElement('div');
            el.id = 'v6Snack'; el.className = 'v6-snack'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
            el.innerHTML = '<span class="v6-snack-msg"></span><button class="v6-snack-btn"></button>';
            document.body.appendChild(el);
        }
        el.querySelector('.v6-snack-msg').textContent = msg;
        const b = el.querySelector('.v6-snack-btn');
        b.textContent = actionLabel || '';
        b.style.display = actionLabel ? '' : 'none';
        b.onclick = () => { el.classList.remove('is-on'); if (onAction) onAction(); };
        el.classList.add('is-on');
        clearTimeout(_snackTimer);
        _snackTimer = setTimeout(() => el.classList.remove('is-on'), ms);
    }

    window.v6Snack = snack;

    // ════════════════════════════════════════════════════════════════════
    //  ACTIONS
    // ════════════════════════════════════════════════════════════════════
    function itinById(id) { return G.itins().find(i => i.id === id) || null; }
    function dayLabel(f) {
        if (!f) return '';
        const it = itinById(f.itineraryId);
        return `Day ${(f.dayIndex || 0) + 1}${it ? ' · ' + (it.title || 'Untitled') : ''}`;
    }

    // City: keep categories that exist in the new city; tell the user about the rest
    function chooseCity(city) {
        const prev = G.city();
        if (prev === city) return;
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
        if (notes.length) snack(notes.join(' · '));
    }

    function toggleCat(cat) {
        if (G.itin()) {
            snack('Categories are paused while an itinerary day is on', 'Turn day off', () => clearDay());
            return;
        }
        if (has('_filterSheetSelectCategory')) _filterSheetSelectCategory(cat, document.createElement('button'));
        render();
    }
    function clearCats() { setCats([]); refreshData(); render(); }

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

    // Itinerary day — categories are paused (stashed), never silently deleted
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
            if (G.itin()) out.push('Itinerary day');
            G.filters().filter(f => G.active().has(f.id)).forEach(f => out.push('“' + f.name + '”'));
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
    // UX-C-28 (batch 9): how many done spots the default "hide done" is keeping out of the current
    // results (0 when done spots are shown or on the Itinerary tab). Used by the Spots list line
    // "3 done spots hidden · Show" and the sheet's "Show done spots" row.
    function doneHiddenCount() { const n = countIfDoneShown(); return n ? Math.max(0, n - resultCount()) : 0; }
    window.v6DoneHiddenCount = () => { try { return doneHiddenCount(); } catch (_) { return 0; } };

    // Clear all — with Undo
    function snapshot() {
        return { cities: (checkedCitiesStateArray || []).slice(), cats: G.cats(), itin: G.itin(),
                 active: [...G.active()], starred: !!showStarredOnly, itinStar: (() => { try { return !!itinShowStarredOnly; } catch (_) { return false; } })(),
                 hideDone: G.hideDone(), paused: localStorage.getItem(LS_PAUSED) };
    }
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
        refreshData(); render();
    }
    function activeFilterCount() {
        let n = 0;
        if (G.city()) n++;
        if (G.tab() !== 'itinerary') {
            n += G.cats().length + (G.itin() ? 1 : 0) + G.active().size + (G.hideDone() ? 0 : 1);
        }
        if (G.starred()) n++;
        return n;
    }
    function clearAll() {
        if (!activeFilterCount()) return;
        const sn = snapshot();
        if (G.tab() === 'itinerary') {
            // Only what this tab shows: city + starred itineraries (map filters stay untouched)
            setCities([]);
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
        const label = q.split(/\s+/).map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ').slice(0, 22);
        if (!ids.length) {
            kwResult = { error: `No spots match “${label}”. Try a shorter or different word.` };
            if (opts.fromHeader && !opts.quiet) snack(`No spots match “${label}”`);
            render();
            return 0;
        }
        const norm = _kwNorm(q);
        const list = G.filters();
        const idx = list.findIndex(f => f.source === 'keyword' && _kwNorm(f.query || '') === norm);
        const id = idx >= 0 ? list[idx].id : 'kw_' + Date.now();
        const obj = { id, name: label, tags: [], matchedRowIds: ids, query: q, source: 'keyword',
                      createdAt: idx >= 0 ? list[idx].createdAt : Date.now(), updatedAt: Date.now() };
        if (idx >= 0) list[idx] = obj; else list.push(obj);
        G.active().add(id);
        _ssPersist(); renderCustomFilterButtons();
        kwResult = { ok: `“${label}” · ${ids.length} ${ids.length === 1 ? 'spot' : 'spots'} · saved` };
        refreshData(); render();
        return ids.length;
    }

    // ── Search: AI ──────────────────────────────────────────────────────────
    let lastAiQuery = '';
    async function aiSearch(raw) {
        const q = String(raw || '').trim();
        if (!q || busy || !has('submitSmartSearch')) return;
        lastAiQuery = q;
        const hidden = $('aiAssistFilterInput'); if (!hidden) return;
        busy = true; lastCorrected = null; aiStatus = { state: 'spell' }; render();
        hidden.value = q;
        try { await submitSmartSearch(); } catch (e) { console.warn('[V6 filter] AI search', e); }
        busy = false;
        const cs = G.chip();
        aiFilterId = cs ? cs.filterId : null;
        const f = aiFilterId && G.filters().find(x => x.id === aiFilterId);
        if (!f) { aiStatus = { state: 'error' }; render(); return; }
        const corrected = (lastCorrected && lastCorrected.toLowerCase() !== q.toLowerCase()) ? lastCorrected : null;
        if (cs.phase === 'p2') { applyDefaultTags(); aiStatus = { state: 'p2', name: f.name, corrected }; }
        else aiStatus = { state: 'p1', name: f.name, corrected };
        const inp = $('v6FInput'); if (inp) inp.value = '';
        checkAiZero();
        refreshData(); render();
    }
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
    function checkAiZero() {
        const cs = G.chip(); if (!cs) return;
        const f = G.filters().find(x => x.id === cs.filterId);
        if (f && (!cs.refinedRowIds || cs.refinedRowIds.length === 0) && cs.phase !== 'p1') {
            // Nothing matched even after AI: don't leave an empty search switched on
            deleteSearch(f.id, true);
            aiStatus = { state: 'zero' };
        }
    }
    function toggleTag(name) {
        const cs = G.chip(); if (!cs) return;
        if (cs.activeTags.has(name)) {
            if (cs.activeTags.size === 1) { snack('Keep at least one tag on, or turn the search off'); return; }
            cs.activeTags.delete(name);
        } else cs.activeTags.add(name);
        cs.phase = 'user';
        if (!G.active().has(cs.filterId)) G.active().add(cs.filterId);
        commitChip(cs); refreshData(); render();
    }
    // Re-open a saved AI search's tags for refining
    function refineSearch(id) {
        const f = G.filters().find(x => x.id === id); if (!f || !Array.isArray(f.tags) || !f.tags.length) return;
        const names = f.tags.map(t => t.tag || t);
        const conf = {}; f.tags.forEach(t => { conf[t.tag || t] = (_SS_CONFIDENCE_WEIGHT[t.confidence] || 1); });
        const cs = { filterId: id, allTags: f.tags, activeTags: new Set(f.activeTags && f.activeTags.length ? f.activeTags : names),
                     spotTagMatches: _ssBuildSpotTagMatches(names, G.spots()), confidenceWeights: conf, refinedRowIds: [],
                     phase: 'user', v6Defaulted: true };
        _ssChipState = cs;
        G.active().add(id);
        commitChip(cs);
        aiFilterId = id; aiStatus = { state: 'refine', name: f.name };
        view = 'main'; refreshData(); render();
        const b = $('v6FBody'); if (b) b.scrollTop = 0;
    }
    function toggleSearch(id) {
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
        if (!silent) snack(`Deleted “${removed.name}”`, 'Undo', () => {
            G.filters().splice(Math.min(i, G.filters().length), 0, removed);
            if (wasActive) G.active().add(id);
            _ssPersist(); renderCustomFilterButtons(); refreshData(); render();
        });
    }
    function renameSearch(id, name) {
        const f = G.filters().find(x => x.id === id); const n = String(name || '').trim();
        if (!f) return;
        if (!n) { render(); return; }                 // blank → put the old name back
        f.name = n.slice(0, 40); _ssPersist(); renderCustomFilterButtons(); render();
    }
    async function deleteAllSearches() {
        if (!G.filters().length) return;
        const ok = has('v6Confirm') ? await v6Confirm({ title: 'Delete all saved searches?', body: 'AI results stay cached, so searching the same words again is instant.', action: 'Delete all', danger: true }) : true;
        if (!ok) return;
        if (has('clearAllCustomFilters')) clearAllCustomFilters();
        aiStatus = null; kwResult = null; view = 'main'; refreshData(); render();
    }

    // Public entry for the header search bar
    // UX-C-01 (17 Dec 2026): report what happened so the header keeps the typed text unless
    // the search worked. Before: returned a count (keyword) or nothing (AI) and the header
    // always cleared the field, even for 0 matches, a 1-letter query or a busy AI search.
    window.v6FilterSearch = function (q, mode) {
        const text = String(q || '').trim();
        const letters = text.replace(/[^\p{L}\p{N}]+/gu, '');
        if (mode === 'keyword') {
            if (letters.length < 2) return { status: 'short' };
            const n = keywordSearch(text, { fromHeader: true, quiet: true });
            return n > 0 ? { status: 'ok', count: n } : { status: 'none' };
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

    const chip = (o) => `<button class="v6-fchip${o.on ? ' is-on' : ''}${o.off ? ' is-dim' : ''}${o.cls ? ' ' + o.cls : ''}" ${o.attrs || ''} aria-pressed="${o.on ? 'true' : 'false'}">` +
        (o.icon ? `<i class="${o.icon}" aria-hidden="true"></i>` : '') + `<span>${esc(o.label)}</span>` +
        (o.count != null ? `<b>${o.count}</b>` : '') + `</button>`;

    function renderSearch() {
        const mode = getMode();
        const ai = mode === 'ai';
        let h = `<div class="v6-gl" style="margin-top:4px">Search your spots</div>
            <div class="v6-seg v6-fmode" role="tablist" aria-label="Search type">
              <button class="v6-seg-btn${ai ? ' is-on' : ''}" data-act="mode" data-val="ai" role="tab" aria-selected="${ai}"><i class="fa-solid fa-wand-magic-sparkles"></i> AI search</button>
              <button class="v6-seg-btn${!ai ? ' is-on' : ''}" data-act="mode" data-val="keyword" role="tab" aria-selected="${!ai}"><i class="fa-solid fa-magnifying-glass"></i> Keyword</button>
            </div>
            <form class="v6-fsearch" data-act="submit" autocomplete="off">
              <input id="v6FInput" type="search" enterkeyhint="search" aria-label="${ai ? 'Describe what you want' : 'Keyword'}"
                     placeholder="${ai ? 'Quiet garden near the river' : 'Rooftop, bakery, Louvre…'}">
              <button type="button" class="v6-fclear" data-act="clearq" aria-label="Clear search"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
              <button type="submit" class="v6-fgo" aria-label="Search" ${busy ? 'disabled' : ''}>
                <i class="fa-solid ${busy ? 'fa-circle-notch fa-spin' : 'fa-arrow-up'}"></i></button>
            </form>
            <div class="v6-fhint">${ai ? 'Describe the vibe. AI turns it into tags you can switch on or off.' : 'Words in names, notes, descriptions, cities and categories. Works offline.'}</div>`;
        if (!ai && kwResult) {
            h += kwResult.error ? `<div class="v6-fmsg is-warn"><i class="fa-solid fa-circle-info"></i>${esc(kwResult.error)}</div>`
                                : `<div class="v6-fmsg is-ok"><i class="fa-solid fa-check"></i>${esc(kwResult.ok)}</div>`;
        }
        if (ai) h += renderAiResult();
        return h;
    }

    function renderAiResult() {
        const cs = G.chip();
        let h = '';
        if (aiStatus) {
            const s = aiStatus.state;
            const text = s === 'spell' ? 'Checking spelling and finding matches…'
                       : s === 'p1' ? 'Quick matches shown · AI is refining…'
                       : s === 'p2' ? `AI refined · saved as “${esc(aiStatus.name)}”`
                       : s === 'refine' ? `Refining “${esc(aiStatus.name)}”`
                       : s === 'local' ? 'AI is unavailable right now · showing quick matches'
                       : s === 'offline' ? 'You\'re offline · showing quick matches from your saved spots'
                       : s === 'cancelled' ? 'Stopped · showing quick matches'
                       : s === 'timeout' ? 'AI took too long · showing quick matches'
                       : s === 'zero' ? 'No spots match that. Try fewer or different words.'
                       : s === 'error' ? 'Search failed. Check your connection and try again.' : '';
            const tone = (s === 'zero' || s === 'error' || s === 'local' || s === 'offline' || s === 'cancelled' || s === 'timeout') ? 'is-warn' : (s === 'spell' || s === 'p1') ? 'is-busy' : 'is-ok';
            // UX-C-30: a way out while AI works, and a way back in when it didn't
            const canRetry = lastAiQuery && (s === 'local' || s === 'cancelled' || s === 'timeout' || s === 'error' || (s === 'offline' && navigator.onLine !== false));
            const act = (s === 'spell' || s === 'p1')
                ? `<button type="button" class="v6-fmsg-act" data-act="cancelai">Cancel</button>`
                : canRetry ? `<button type="button" class="v6-fmsg-act" data-act="retryai">Try AI again</button>` : '';
            if (text) h += `<div class="v6-fmsg ${tone}" role="status" aria-live="polite"><span class="v6-fdot"></span><span class="v6-fmsg-text">${text}` +
                (aiStatus.corrected ? `<br><span class="v6-fsubtle">Spelling corrected · searched for “${esc(aiStatus.corrected)}”</span>` : '') + `</span>${act}</div>`;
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
            h += `<div class="v6-gl">${title}</div><div class="v6-fchips">` +
                 tags.map(t => { const n = t.tag || t; const on = cs.activeTags.has(n);
                     return chip({ label: (on ? '' : '+ ') + n, count: counts[n] || 0, on, off: !on, attrs: `data-act="tag" data-val="${esc(n)}"` }); }).join('') +
                 `</div>`;
        });
        const city = G.city();
        h += `<div class="v6-fhint">Tap a tag to include or leave it out${city ? ` · combined with ${esc(city)}` : ''}.</div>`;
        return h;
    }

    function renderSaved() {
        const list = G.filters(); if (!list.length) return '';
        const act = G.active();
        const scope = scopeRowIds();
        const paused = G.itin() ? `<div class="v6-fmsg is-info"><i class="fa-solid fa-pause"></i>Paused while ${esc(dayLabel(G.itin()))} is on</div>` : '';
        return `<div class="v6-gl"><span>Saved searches</span><button class="v6-flink" data-act="view" data-val="saved">Edit</button></div>` + paused + `
            <div class="v6-fchips${G.itin() ? ' is-paused' : ''}">` + list.map(f => {
                // Count within the current city / show scope so it matches every other number in the sheet
                const ids = (G.chip() && G.chip().filterId === f.id && G.chip().refinedRowIds) ? G.chip().refinedRowIds : (f.matchedRowIds || []);
                const n = ids.reduce((a, id) => a + (scope.has(String(id)) ? 1 : 0), 0);
                return chip({ label: f.name, count: n, on: act.has(f.id), icon: f.source === 'keyword' ? 'fa-solid fa-magnifying-glass' : 'fa-solid fa-wand-magic-sparkles', attrs: `data-act="search" data-val="${esc(f.id)}"` });
            }).join('') + `</div>` + (act.size > 1 ? `<div class="v6-fhint">Showing spots that match any of the ${act.size} searches.</div>` : '');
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
            st.list.map(([c, n]) => chip({ label: c, count: n, on: c === city, off: !n && c !== city, attrs: `data-act="city" data-val="${esc(c)}"` })).join('') + `</div>`;
    }

    function renderShow() {
        const itinTab = G.tab() === 'itinerary';
        return `<div class="v6-gl">Show</div><div class="v6-grp">
            <div class="v6-row"><i class="fa-solid fa-star v6-row-ico" aria-hidden="true"></i>
              <div class="v6-row-main"><div class="v6-row-title">Starred only</div>${itinTab ? '<div class="v6-row-sub">Starred itineraries</div>' : ''}</div>
              <button class="v6-switch" data-act="starred" aria-pressed="${G.starred()}" aria-label="Starred only"><span></span></button></div>` +
            // UX-C-28 (batch 9): positive label. Before: "Hide done spots", on by default (a double
            // negative that hid spots silently). Now: "Show done spots", off by default, and the sub-line
            // says how many are hidden right now. Same state (hideCompletedSpotsStateBool), inverted switch.
            (itinTab ? '' : (() => { const hid = doneHiddenCount(); return `
            <div class="v6-row"><i class="fa-solid fa-circle-check v6-row-ico" aria-hidden="true"></i>
              <div class="v6-row-main"><div class="v6-row-title">Show done spots</div><div class="v6-row-sub">${hid ? `${hid} done ${hid === 1 ? 'spot' : 'spots'} hidden now` : "Places you've already visited"}</div></div>
              <button class="v6-switch" data-act="hidedone" aria-pressed="${!G.hideDone()}" aria-label="Show done spots"><span></span></button></div>`; })()) +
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
        if (day) h += `<div class="v6-fmsg is-info"><i class="fa-solid fa-pause"></i>Paused while ${esc(dayLabel(day))} is on</div>`;
        h += `<div class="v6-fchips${day ? ' is-paused' : ''}">` +
             shown.map(([c, n]) => chip({ label: c, count: n, on: sel.includes(c) && !day, off: !n && !sel.includes(c), attrs: `data-act="cat" data-val="${esc(c)}"` })).join('') +
             (rest.length ? `<button class="v6-fchip v6-fmore" data-act="morecats">${showAllCats ? 'Fewer' : '+' + rest.length + ' more'}</button>` : '') +
             `</div>` + (sel.length > 1 && !day ? `<div class="v6-fhint">Showing spots in any of these categories.</div>` : '');
        return h;
    }

    function renderDayRow() {
        const day = G.itin(), city = G.city();
        const avail = G.itins().filter(i => !city || String(i.city || '').trim() === city);
        if (!day && !avail.length) return '';
        const it = day && itinById(day.itineraryId);
        const n = day && it && it.days && it.days[day.dayIndex] ? (it.days[day.dayIndex].timeline || []).length : 0;
        return `<div class="v6-gl">Itinerary day</div><div class="v6-grp">` + (day
            ? `<div class="v6-row"><i class="fa-solid fa-route v6-row-ico" style="color:var(--v6-accent)" aria-hidden="true"></i>
                 <button class="v6-row-main" data-act="view" data-val="days" style="text-align:left"><span class="v6-row-title">${esc(dayLabel(day))}</span><span class="v6-row-sub">${n} ${n === 1 ? 'spot' : 'spots'} · tap to change</span></button>
                 <button class="v6-icon-btn" data-act="clearday" aria-label="Turn itinerary day off"><i class="fa-solid fa-xmark"></i></button></div>`
            : `<button class="v6-row" data-act="view" data-val="days"><i class="fa-solid fa-route v6-row-ico" aria-hidden="true"></i>
                 <div class="v6-row-main"><div class="v6-row-title">None</div><div class="v6-row-sub">Show one day's spots and route</div></div>
                 <i class="fa-solid fa-chevron-right v6-chev" aria-hidden="true"></i></button>`) + `</div>`;
    }

    function renderDaysView() {
        const city = G.city(), day = G.itin();
        const its = G.itins().filter(i => !city || String(i.city || '').trim() === city);
        let h = `<div class="v6-fsub"><button class="v6-x" data-act="view" data-val="main" aria-label="Back to filters"><i class="fa-solid fa-arrow-left"></i></button><span>Itinerary day</span></div>`;
        if (!its.length) return h + `<div class="v6-empty">No itineraries${city ? ' in ' + esc(city) : ''} yet.</div>`;
        h += `<div class="v6-fhint" style="margin-top:0">Shows only that day's spots and route. Categories pause and come back when you turn the day off.</div>`;
        its.forEach(it => {
            const days = (it.days || []).map((d, i) => ({ d, i })).filter(x => !x.d || !x.d.isSuggested);
            h += `<div class="v6-gl">${esc(it.title || 'Untitled')}${it.city ? ' · ' + esc(it.city) : ''}</div><div class="v6-grp">`;
            if (!days.length) h += `<div class="v6-row"><div class="v6-row-sub">No days yet</div></div>`;
            days.forEach(({ d, i }, vis) => {
                const n = (d && d.timeline || []).length;
                let date = ''; try { if (d && d.date) date = new Date(d.date).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }); } catch (_) {}
                const on = day && day.itineraryId === it.id && day.dayIndex === i;
                h += n
                    ? `<button class="v6-row" data-act="day" data-itin="${esc(it.id)}" data-day="${i}"><div class="v6-row-main"><div class="v6-row-title">Day ${vis + 1}${date ? ' · ' + esc(date) : ''}</div><div class="v6-row-sub">${n} ${n === 1 ? 'spot' : 'spots'}</div></div>${on ? '<i class="fa-solid fa-check v6-accent-ico" aria-hidden="true"></i>' : ''}</button>`
                    : `<div class="v6-row is-disabled" aria-disabled="true"><div class="v6-row-main"><div class="v6-row-title">Day ${vis + 1}${date ? ' · ' + esc(date) : ''}</div><div class="v6-row-sub">No spots yet</div></div></div>`;
            });
            h += `</div>`;
        });
        return h;
    }

    function renderSavedView() {
        const list = G.filters();
        let h = `<div class="v6-fsub"><button class="v6-x" data-act="view" data-val="main" aria-label="Back to filters"><i class="fa-solid fa-arrow-left"></i></button><span>Saved searches</span></div>`;
        if (!list.length) return h + `<div class="v6-empty">No saved searches yet. Searches you run from the search bar are saved here, so you can switch them on again.</div>`;
        h += `<div class="v6-grp">` + list.map(f => {
            const n = (f.matchedRowIds || []).length, ai = f.source !== 'keyword';
            return `<div class="v6-row v6-saved-row">
                <i class="fa-solid ${ai ? 'fa-wand-magic-sparkles' : 'fa-magnifying-glass'} v6-row-ico" aria-hidden="true"></i>
                <div class="v6-row-main"><input class="v6-saved-name" data-act="rename" data-val="${esc(f.id)}" value="${esc(f.name)}" aria-label="Search name" maxlength="40">
                  <div class="v6-row-sub">${f.query ? '“' + esc(f.query) + '” · ' : ''}${n} ${n === 1 ? 'spot' : 'spots'}</div></div>
                ${ai && f.tags && f.tags.length ? `<button class="v6-icon-btn" data-act="refine" data-val="${esc(f.id)}" aria-label="Refine tags"><i class="fa-solid fa-sliders"></i></button>` : ''}
                <button class="v6-icon-btn v6-danger" data-act="delsearch" data-val="${esc(f.id)}" aria-label="Delete search"><i class="fa-solid fa-trash-can"></i></button>
              </div>`; }).join('') + `</div>
            <button class="v6-btn v6-btn-ghost v6-btn-block v6-danger" data-act="delall" style="margin-top:10px">Delete all saved searches</button>`;
        return h;
    }

    function render() {
        const body = $('v6FBody'); if (!body) return;
        const itinTab = G.tab() === 'itinerary';
        let h = '';
        if (view === 'days') h = renderDaysView();
        else if (view === 'saved') h = renderSavedView();
        else h = (itinTab ? '' : renderSearch() + renderSaved()) + renderCity() + renderShow() + (itinTab ? '' : renderCats() + renderDayRow());
        const keepVal = ($('v6FInput') || {}).value || '';
        // UX-C-10 (batch 7): remember which control had focus (and the scroll) so a re-render
        // doesn't throw keyboard / Switch Control / VoiceOver focus back to the top of the page.
        const fa = document.activeElement && body.contains(document.activeElement) ? document.activeElement : null;
        const fKey = fa ? ['act', 'val', 'itin', 'day'].map(k => fa.getAttribute('data-' + k) || '').join('|') : null;
        const fIdx = fa ? [...body.querySelectorAll('button, input, [tabindex]')].indexOf(fa) : -1;
        const scroll = body.scrollTop;
        body.innerHTML = h;
        if (keepVal && $('v6FInput')) $('v6FInput').value = keepVal;
        body.scrollTop = scroll;
        if (fa) {
            const all = [...body.querySelectorAll('button, input, [tabindex]')];
            const same = fKey !== '|||' ? all.find(el => ['act', 'val', 'itin', 'day'].map(k => el.getAttribute('data-' + k) || '').join('|') === fKey) : null;
            const next = same || all[Math.min(Math.max(fIdx, 0), all.length - 1)] || $('v6FTitle');
            if (next) { if (next === $('v6FTitle')) next.setAttribute('tabindex', '-1'); next.focus({ preventScroll: true }); }
        }

        // Footer
        const n = itinTab ? itinCount() : resultCount();
        const go = $('v6FShow');
        go.textContent = itinTab ? `Show ${n} ${n === 1 ? 'itinerary' : 'itineraries'}` : `Show ${n} ${n === 1 ? 'spot' : 'spots'}`;
        const clr = $('v6FClear'), cnt = activeFilterCount();
        clr.disabled = !cnt; clr.textContent = cnt ? `Clear all (${cnt})` : 'Clear all';
        // UX-C-20 (batch 7): the empty hint names what is on and offers the way out.
        const hint = $('v6FEmptyHint');
        hint.classList.toggle('hidden', n !== 0);
        if (n === 0) {
            const doneOnly = itinTab ? 0 : countIfDoneShown();
            const names = activeFilterNames();
            if (doneOnly) {
                hint.innerHTML = `<span>All ${doneOnly} matching ${doneOnly === 1 ? 'spot is' : 'spots are'} done.</span><button type="button" class="v6-fempty-act" data-empty="done">Show done spots</button>`;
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
        $('v6FTitle').textContent = itinTab ? 'Filter itineraries' : 'Filters';
    }
    function itinCount() {
        const city = G.city(); let star = false; try { star = !!itinShowStarredOnly; } catch (_) {}
        return G.itins().filter(i => (!city || i.city === city) && (!star || i.starred)).length;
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
                const outcome = window._ssP2Outcome;   // UX-C-30: say why AI didn't refine
                if (f.source === 'ai') { applyDefaultTags(); aiStatus = { state: 'p2', name: f.name, corrected }; }
                else aiStatus = { state: (outcome === 'offline' || outcome === 'cancelled' || outcome === 'timeout') ? outcome : 'local', name: f.name, corrected };
                checkAiZero();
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
        const b = e.target.closest('[data-act]'); if (!b || b.tagName === 'FORM' || b.tagName === 'INPUT') return;
        const a = b.dataset.act, v = b.dataset.val;
        if (a === 'mode') { setMode(v); render(); setTimeout(() => $('v6FInput') && $('v6FInput').focus(), 30); }
        else if (a === 'tag') toggleTag(v);
        else if (a === 'search') toggleSearch(v);
        else if (a === 'city') chooseCity(v || null);
        else if (a === 'starred') toggleStarred();
        else if (a === 'hidedone') toggleHideDone();
        else if (a === 'cat') toggleCat(v);
        else if (a === 'clearcats') clearCats();
        else if (a === 'morecats') { showAllCats = !showAllCats; render(); }
        else if (a === 'clearq') { const i = $('v6FInput'); if (i) { i.value = ''; i.focus(); } }   // UX-C-22
        else if (a === 'cancelai') { if (typeof window._ssCancelAI === 'function') window._ssCancelAI(); if (aiStatus && aiStatus.state === 'spell') { aiStatus = { state: 'cancelled', name: '' }; } render(); }
        else if (a === 'retryai') { if (lastAiQuery) { const i = $('v6FInput'); if (i) i.value = lastAiQuery; aiSearch(lastAiQuery); } }
        else if (a === 'clearday') clearDay();
        else if (a === 'view') { view = v; render(); const bd = $('v6FBody'); if (bd) bd.scrollTop = 0; }
        else if (a === 'day') chooseDay(b.dataset.itin, parseInt(b.dataset.day, 10));
        else if (a === 'refine') refineSearch(v);
        else if (a === 'delsearch') deleteSearch(v);
        else if (a === 'delall') deleteAllSearches();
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

    function init() {
        if (!$('v6FSheet')) return;
        hookApplyDay(); hookPhase2(); hookBadge();
        const body = $('v6FBody');
        body.addEventListener('click', onClick);
        body.addEventListener('submit', onSubmit);
        body.addEventListener('change', e => { const t = e.target; if (t.dataset.act === 'rename') renameSearch(t.dataset.val, t.value); });
        body.addEventListener('keydown', e => { const t = e.target; if (t.dataset && t.dataset.act === 'rename' && e.key === 'Enter') t.blur(); });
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
