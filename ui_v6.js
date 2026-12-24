// UX-0-20 (batch 37, 23 Dec 2026): dates and times here use s2gUiLocale() / s2gTimeOpts() (aap.js), so they follow the phone's
// locale and 12/24 h. Before: [] / undefined (browser default) or forced 'en-US'.
// ================================================================
//  ui_v6.js  —  Save2Go V6 map-screen UI layer
//
//  Adds the calmer V6 controls (search bar + avatar hub, filter chips,
//  info pill, spots-in-view pill/sheet) WITHOUT changing app logic.
//
//  How it stays safe:
//   • Legacy header / HUD elements remain in the DOM (hidden by CSS), so
//     every existing getElementById() call keeps working.
//   • New controls call the existing functions (togglePriorityFilterCapsule,
//     openUnifiedFilterSheet, submitKeywordSearch, syncData, …).
//   • State is mirrored back into the new UI by wrapping a few global
//     functions and observing the legacy status elements.
// ================================================================
(function () {
    'use strict';

    const $ = id => document.getElementById(id);
    const esc = s => String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const has = name => typeof window[name] === 'function';

    // Safe readers for `let` globals declared in other classic scripts
    const read = {
        tab:        () => { try { return activeTabID; } catch (_) { return 'map'; } },
        starred:    () => { try { return read.tab() === 'itinerary' ? !!itinShowStarredOnly : !!showStarredOnly; } catch (_) { return false; } },
        cities:     () => { try { return checkedCitiesStateArray || []; } catch (_) { return []; } },
        cats:       () => { try { return checkedFilterStateArray || []; } catch (_) { return []; } },
        itin:       () => { try { return activeItineraryFilter || null; } catch (_) { return null; } },
        itins:      () => { try { return savedItineraries || []; } catch (_) { return []; } },
        spots:      () => { try { return travelSpots || []; } catch (_) { return []; } },
        ssFilters:  () => { try { return _ssFilters || []; } catch (_) { return []; } },
        ssActive:   () => { try { return _ssActiveIds || new Set(); } catch (_) { return new Set(); } },
        user:       () => { try { return currentUser || ''; } catch (_) { return ''; } },
        map:        () => { try { return leafletMapInstance || null; } catch (_) { return null; } },
        // Only trust the user's position when GPS is live (userLat defaults to Lisbon otherwise)
        userPos:    () => { try { return (gpsStatusCachedBool && userLat && userLon) ? [userLat, userLon] : null; } catch (_) { return null; } },
    };

    // ── Category icon (same palette the markers use) ────────────────────────
    function catIcon(cat) {
        if (has('getCategoryIconClass')) { try { return getCategoryIconClass(cat); } catch (_) {} }
        return 'fa-location-dot text-slate-400';
    }

    // ════════════════════════════════════════════════════════════════════
    //  1. SEARCH BAR — short queries → keyword search, sentences → AI search
    // ════════════════════════════════════════════════════════════════════
    const itinTab = () => read.tab() === 'itinerary';
    function isAiQuery(q) {
        const words = q.trim().split(/\s+/).filter(Boolean);
        return words.length >= 4 || /\?$/.test(q.trim());
    }
    // UX-C-05 (batch 17, 21 Dec 2026): the mode is spoken. Before: #v6SearchMode was aria-hidden, so a
    // screen-reader user never knew Enter would send the text to AI. Now: the label is the field's
    // description, and #v6SearchModeLive announces the mode once it settles (400 ms idle) and only when
    // it flips ("Ask AI. Press search to start" / "Search"), not on every keystroke.
    let _modeLiveT = null, _modeSpoken = '';
    function updateSearchMode() {
        const q = $('v6SearchInput').value;
        const mode = $('v6SearchMode');
        const live = $('v6SearchModeLive');
        // UX-C-27 (batch 18): on the Itinerary tab the header only searches trips (never AI)
        const m = !q.trim() ? '' : (itinTab() ? 'kw' : isAiQuery(q) ? 'ai' : 'kw');
        if (!m) mode.innerHTML = '';
        else mode.innerHTML = m === 'ai'
            ? '<i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i>Ask AI'
            : '<i class="fa-solid fa-arrow-turn-down fa-rotate-90" aria-hidden="true"></i>Search';
        if (!live) return;
        clearTimeout(_modeLiveT);
        if (!m) { _modeSpoken = ''; live.textContent = ''; return; }
        _modeLiveT = setTimeout(() => {
            if (m === _modeSpoken) return;
            _modeSpoken = m;
            live.textContent = m === 'ai' ? 'Ask AI. Press search to start.' : itinTab() ? 'Search trips.' : 'Search.';
        }, 400);
    }
    // UX-C-01 (17 Dec 2026): the typed query is only cleared when the search worked.
    // 0 matches / too short / AI still busy keep the text, select it and say why inline.
    function searchMsgEl() {
        let el = $('v6SearchMsg');
        if (el) return el;
        el = document.createElement('div');
        el.id = 'v6SearchMsg'; el.className = 'v6-search-msg hidden';
        el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
        document.body.appendChild(el);
        el.addEventListener('click', e => {
            const b = e.target.closest('[data-sm]'); if (!b) return;
            const input = $('v6SearchInput');
            if (b.dataset.sm === 'widen' && has('v6WidenSearchScope')) {   // UX-C-29 (batch 17)
                hideSearchMsg(); v6WidenSearchScope(b.dataset.fix); setTimeout(renderChips, 120); return;
            }
            if (b.dataset.sm === 'spots') { const q = input.value.trim() || b.dataset.q || ''; hideSearchMsg(); searchSpotsFrom(q); return; }   // UX-C-27 (batch 18)
            if (b.dataset.sm === 'ai' && has('v6FilterSearch')) {
                const q = input.value.trim(); hideSearchMsg();
                const r = v6FilterSearch(q, 'ai');
                if (r && r.status === 'ok') { input.value = ''; updateSearchMode(); input.blur(); setTimeout(renderChips, 120); }
            } else { hideSearchMsg(); input.focus(); }
        });
        return el;
    }
    function hideSearchMsg() { const el = $('v6SearchMsg'); if (el) el.classList.add('hidden'); const s = document.querySelector('.v6-search'); if (s) s.classList.remove('is-warn'); }
    function showSearchMsg(status, q, info) {
        const el = searchMsgEl();
        hideSuggest();   // UX-C-31 (batch 30): one panel under the field at a time
        const qq = esc(q.length > 28 ? q.slice(0, 27) + '…' : q);
        let html = '';
        // UX-C-06 (batch 17, 21 Dec 2026): the 0-result escape to AI (added with UX-C-01) is only offered when
        // AI can run. Offline it would fail, so the line says "Try fewer words" instead. AI is never run
        // automatically: escalating sends the text to a third party, so it stays one deliberate tap.
        if (status === 'none' && navigator.onLine === false) html = `<i class="fa-solid fa-circle-info" aria-hidden="true"></i><span>No spots match “${qq}”. Try fewer words (AI search needs a connection).</span>`;
        else if (status === 'none') html = `<i class="fa-solid fa-circle-info" aria-hidden="true"></i><span>No spots match “${qq}”.</span><button type="button" data-sm="ai">Try AI search</button>`;
        // UX-C-29 (batch 17): the search worked and was saved, but every match is outside the current scope.
        else if (status === 'scope' && info) html = `<i class="fa-solid fa-circle-info" aria-hidden="true"></i><span>${esc(info.text)}</span>` +
            (info.fix ? `<button type="button" data-sm="widen" data-fix="${esc(info.fix.key)}">${esc(info.fix.label)}</button>` : '');
        // UX-C-27 (batch 18): Itinerary-tab search found no trip (or there are none yet)
        else if (status === 'notrips') html = `<i class="fa-solid fa-circle-info" aria-hidden="true"></i><span>${info && info.total ? `No trips match “${qq}”.` : 'No trips yet to search.'}</span><button type="button" data-sm="spots">Search spots instead</button>`;
        else if (status === 'short') html = `<i class="fa-solid fa-circle-info" aria-hidden="true"></i><span>Type at least 2 letters.</span>`;
        else if (status === 'busy') html = `<i class="fa-solid fa-circle-notch fa-spin" aria-hidden="true"></i><span>Still working on your last AI search. Try again in a moment.</span>`;
        html += `<button type="button" class="v6-search-msg-x" data-sm="x" aria-label="Dismiss"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>`;
        el.innerHTML = html;
        const head = $('v6Header'); const r = head ? head.getBoundingClientRect() : { bottom: 100 };
        const row = document.querySelector('.v6-row1'); const rr = row ? row.getBoundingClientRect() : r;
        el.style.top = Math.round(rr.bottom + 6) + 'px';
        el.classList.remove('hidden');
        const s = document.querySelector('.v6-search'); if (s) s.classList.add('is-warn');
    }
    function submitSearch() {
        const input = $('v6SearchInput');
        const q = input.value.trim();
        if (!q) return;
        hideSearchMsg(); hideSuggest();   // UX-C-31 (batch 30)
        // UX-C-27 (batch 18, 21 Dec 2026): on the Itinerary tab, search trips here (no AI, nothing saved).
        // Before: the query became a hidden spot search, or an AI run behind a sheet with no search field.
        if (itinTab() && has('v6ItinSearch')) {
            if (q.replace(/[^\p{L}\p{N}]+/gu, '').length < 2) { showSearchMsg('short', q); input.focus(); return; }
            const r = v6ItinSearch(q);
            if (!r.count) {
                if (!r.total) v6ItinSearch('');   // nothing to filter: don't leave an empty-list query behind
                showSearchMsg('notrips', q, r); input.focus(); try { input.select(); } catch (_) {}
                return;
            }
            input.value = ''; updateSearchMode(); input.blur(); renderChips();
            return;
        }
        if (has('v6FilterSearch')) {
            // filter_v6.js: AI opens the filter sheet with tags; keyword applies directly
            // (and never saves a search with 0 results)
            const r = v6FilterSearch(q, isAiQuery(q) ? 'ai' : 'keyword');
            const st = (r && typeof r === 'object' && r.status) ? r.status : 'ok';
            if (st !== 'ok') {
                showSearchMsg(st, q);
                input.focus(); try { input.select(); } catch (_) {}
                return;
            }
            // UX-C-29 (batch 17, 21 Dec 2026): matches exist but none in the current scope (e.g. City = Paris,
            // all matches in Spain). Before: the field cleared, nothing was said and the map showed 0.
            // Now: "10 spots, none in Paris" with a one-tap "Show all cities".
            if (r && r.scope && r.scope.inScope === 0) {
                input.value = ''; updateSearchMode(); input.blur(); setTimeout(renderChips, 120);
                showSearchMsg('scope', q, r.scope);
                return;
            }
        } else if (isAiQuery(q)) {
            const ai = $('aiAssistFilterInput');
            if (!ai || !has('submitSmartSearch')) return;
            ai.value = q;
            if (has('openUnifiedFilterSheet')) openUnifiedFilterSheet();
            setTimeout(() => submitSmartSearch(), 60);
        } else {
            const kw = $('kwSearchInput');
            if (!kw || !has('submitKeywordSearch')) return;
            kw.value = q;
            submitKeywordSearch();
        }
        input.value = '';
        updateSearchMode();
        input.blur();
        setTimeout(renderChips, 120);
    }
    // UX-C-27 (batch 18): "Search spots instead" moves to Saved Spots first, then runs the same words there,
    // so the result (chip, count, or AI sheet) is on the tab it applies to.
    function searchSpotsFrom(q) {
        if (has('v6ItinQuery') && v6ItinQuery() && has('v6ItinSearch')) v6ItinSearch('');   // the trip search was a miss; don't leave it on
        if (has('switchMasterMenuDashboardTab')) switchMasterMenuDashboardTab('list');
        const input = $('v6SearchInput'); if (!input) return;
        input.value = q || ''; updateSearchMode();
        if (q) setTimeout(submitSearch, 60); else input.focus();
    }
    window.v6SearchSpotsFrom = searchSpotsFrom;
    window.v6RenderChips = () => renderChips();

    // ── UX-C-31 (batch 30, 23 Dec 2026): suggestions under the empty header field ──────────────────────────
    // Before: focusing the field showed only the placeholder; past searches were reachable only inside the filter
    // sheet. Now: on focus (Saved Spots / Map tab) a panel under the header lists Saved searches, then Recent ones
    // (max 5 rows, 3 when the keyboard leaves < 560 px), then up to 2 examples from the user's own spots (a top
    // category as a keyword search, one AI sentence, tagged "AI") while they have run fewer than 5 searches, and
    // "Clear recent searches" (Undo). Tapping a search turns it on (replaces the one that's on, "Keep both"),
    // closes the keyboard and the panel. Typing filters the rows live; Enter still runs the typed text.
    // ↓ from the field enters the list, ↑/↓ move, Escape closes and returns to the field.
    let _sugT = null, _sugQuiet = false;   // _sugQuiet: focus came back from Escape, don't reopen
    function suggestEl() {
        let el = $('v6Suggest');
        if (el) return el;
        el = document.createElement('div');
        el.id = 'v6Suggest'; el.className = 'v6-suggest hidden';
        el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Search suggestions');
        document.body.appendChild(el);
        el.addEventListener('pointerdown', e => { if (e.target.closest('button')) e.preventDefault(); });   // keep the field focused until the tap lands
        el.addEventListener('click', e => {
            const b = e.target.closest('[data-sg]'); if (!b) return;
            const input = $('v6SearchInput');
            const k = b.dataset.sg, v = b.dataset.v || '';
            if (k === 'use' && has('v6UseSearch')) { hideSuggest(); input.blur(); if (v6UseSearch(v)) { renderChips(); setTimeout(renderChips, 120); } }
            else if (k === 'ex') { input.value = v; updateSearchMode(); hideSuggest(); submitSearch(); }
            else if (k === 'clear' && has('v6ClearRecentSearches')) { v6ClearRecentSearches(); showSuggest(); input.focus(); }
        });
        el.addEventListener('keydown', e => {
            const rows = [...el.querySelectorAll('button')], i = rows.indexOf(document.activeElement);
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = i + (e.key === 'ArrowDown' ? 1 : -1); if (n < 0) $('v6SearchInput').focus(); else if (rows[n]) rows[n].focus(); }
            else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); hideSuggest(); _sugQuiet = true; $('v6SearchInput').focus(); }
        });
        el.addEventListener('focusout', e => { if (!el.contains(e.relatedTarget) && e.relatedTarget !== $('v6SearchInput')) hideSuggest(); });
        return el;
    }
    function hideSuggest() {
        clearTimeout(_sugT);
        const el = $('v6Suggest'); if (el) el.classList.add('hidden');
        const i = $('v6SearchInput'); if (i) i.setAttribute('aria-expanded', 'false');
    }
    function showSuggest() {
        const input = $('v6SearchInput');
        const el0 = $('v6Suggest');
        const focusIn = input && (document.activeElement === input || (el0 && el0.contains(document.activeElement)));
        if (!input || itinTab() || !has('v6SearchLists') || !focusIn) { hideSuggest(); return; }
        if (!read.spots().length) { hideSuggest(); return; }   // UX-C-37: nothing to search yet
        const q = input.value.trim().toLowerCase();
        const L = v6SearchLists(), name = L.name;
        const vv = window.visualViewport, max = vv && vv.height < 560 ? 3 : 5;
        const match = f => !q || (name(f) + ' ' + (f.query || '')).toLowerCase().includes(q);
        const sv = L.saved.filter(match), rc = L.recent.filter(match);
        const act = read.ssActive();
        let rows = [];
        sv.forEach(f => rows.push({ kind: 'Saved', f }));
        rc.forEach(f => rows.push({ kind: 'Recent', f }));
        rows = rows.slice(0, max);
        const ex = [];
        if (!q && L.total < 5 && has('v6SearchExamples')) {
            const E = v6SearchExamples();
            if (E.cat) ex.push({ t: E.cat, ai: false });
            if (E.ai && E.ai[0]) ex.push({ t: E.ai[0], ai: true });
        }
        const exRows = ex.slice(0, Math.max(0, max - rows.length));
        if (!rows.length && !exRows.length) { hideSuggest(); return; }
        const icon = f => f.source === 'keyword' ? 'fa-magnifying-glass' : 'fa-wand-magic-sparkles';
        let h = '', last = '';
        rows.forEach(r => {
            if (r.kind !== last) { h += `<div class="v6-suggest-gl" aria-hidden="true">${r.kind === 'Saved' ? 'Saved searches' : 'Recent searches'}</div>`; last = r.kind; }
            const on = act.has(r.f.id), n = (r.f.matchedRowIds || []).length;
            h += `<button type="button" class="v6-suggest-row" data-sg="use" data-v="${esc(r.f.id)}" aria-label="${esc(name(r.f))}, ${r.kind === 'Saved' ? 'saved' : 'recent'} search, ${n} ${n === 1 ? 'spot' : 'spots'}${on ? ', on now' : ''}">` +
                 `<i class="fa-solid ${r.kind === 'Saved' ? 'fa-star' : 'fa-clock-rotate-left'}" aria-hidden="true"></i><span class="v6-suggest-t">${esc(name(r.f))}</span>` +
                 `<span class="v6-suggest-n">${on ? 'On · ' : ''}${n}</span><i class="fa-solid ${icon(r.f)} v6-suggest-src" aria-hidden="true"></i></button>`;
        });
        if (exRows.length) {
            h += `<div class="v6-suggest-gl" aria-hidden="true">Try</div>`;
            exRows.forEach(x => { h += `<button type="button" class="v6-suggest-row" data-sg="ex" data-v="${esc(x.t)}" aria-label="Try: ${esc(x.t)}${x.ai ? ', AI search' : ''}"><i class="fa-solid ${x.ai ? 'fa-wand-magic-sparkles' : 'fa-magnifying-glass'}" aria-hidden="true"></i><span class="v6-suggest-t">${esc(x.t)}</span>${x.ai ? '<span class="v6-suggest-n">AI</span>' : ''}</button>`; });
        }
        if (!q && L.recent.some(f => !act.has(f.id))) h += `<button type="button" class="v6-suggest-row v6-suggest-clear" data-sg="clear"><i class="fa-solid fa-trash-can" aria-hidden="true"></i><span class="v6-suggest-t">Clear recent searches</span></button>`;
        const el = suggestEl();
        el.innerHTML = h;
        const head = $('masterGlobalControlHeaderDeck'); const r = head ? head.getBoundingClientRect() : { bottom: 108 };
        el.style.top = Math.round(r.bottom + 6) + 'px';
        el.classList.remove('hidden');
        input.setAttribute('aria-expanded', 'true');
    }

    // ════════════════════════════════════════════════════════════════════
    //  2. AVATAR + ACCOUNT HUB
    // ════════════════════════════════════════════════════════════════════
    function baseInitials(name) {
        const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
        if (!parts.length) return '?';
        // UX-A-11 (batch 13, 21 Dec 2026): Array.from keeps emoji / surrogate pairs whole (was parts[0][0])
        const ch = w => Array.from(w)[0] || '';
        return (ch(parts[0]) + (parts[1] ? ch(parts[1]) : '')).toUpperCase();
    }
    // UX-A-23 (batch 52, 24 Dec 2026): two-letter initials when profiles on this phone share a first letter.
    // Before: Aryan / Alankrita both "A", Raj / Rahhh both "R" (avatar, profile list, landing list). Now: a one-word
    // name that collides gets its first letter + the first letter where it differs from the others ("Ar" / "Al",
    // "Rj" / "Rh"); two-word names keep "RA"-style initials unless those collide too. Same rule in the switch snackbar.
    function initials(name, list) {
        const base = baseInitials(name);
        if (base === '?') return base;
        const me = String(name || '').trim();
        const others = (list || users()).map(u => String(u || '').trim()).filter(u => u && u.toLowerCase() !== me.toLowerCase() && baseInitials(u) === base);
        if (!others.length) return base;
        const a = Array.from(me.replace(/\s+/g, ''));
        for (let k = 1; k < a.length; k++) {
            if (/\s/.test(a[k])) continue;
            if (others.every(o => (Array.from(o.replace(/\s+/g, ''))[k] || '').toLowerCase() !== a[k].toLowerCase())) return a[0].toUpperCase() + a[k].toLowerCase();
        }
        return base;
    }
    window.s2gInitials = initials;
    // UX-A-04 (17 Dec 2026): connection state comes from the browser, is spelled out in words,
    // and has a shape cue. Before: a green/amber dot copied from a hidden legacy indicator that
    // never updated (setupNetworkListeners was never called), so it stayed green offline.
    const isOffline = () => navigator.onLine === false;
    function statusColor() { return isOffline() ? 'transparent' : 'var(--v6-ok)'; }
    function lastSyncText() {
        const t = parseInt(localStorage.getItem('s2g_last_sync_at') || '', 10);
        if (!t) return '';
        const d = new Date(t), now = new Date();
        const hm = d.toLocaleTimeString(s2gUiLocale(), s2gTimeOpts());
        return d.toDateString() === now.toDateString() ? hm : d.toLocaleDateString(s2gUiLocale(), { day: 'numeric', month: 'short' }) + ' ' + hm;
    }
    // UX-A-28 (batch 14, 21 Dec 2026): queued trip changes are visible outside the Itinerary tab and say whose
    // they are. Before: the count was only painted into #v6TripsSync on the trips list. Now: hub sync row,
    // Settings sync row, avatar name, offline strip, switch-profile and remove-data dialogs (aap.js).
    function pendingInfo() {
        let list = []; try { list = has('_s2gPendingByProfile') ? _s2gPendingByProfile() : []; } catch (_) {}
        const mine = list.filter(x => x.mine).reduce((a, x) => a + x.n, 0);
        return { mine, others: list.filter(x => !x.mine) };
    }
    const changesWord = n => `${n} trip ${n === 1 ? 'change' : 'changes'}`;
    function settingsSyncText() {
        const pm = pendingInfo().mine;
        if (_syncing) return 'Syncing…';
        return pm ? `Get the latest spots · ${changesWord(pm)} ${isOffline() ? 'will sync when online' : 'waiting'}` : 'Get the latest spots';   // UX-A-14 (batch 24, 23 Dec 2026): was "…from the sheet"
    }
    function syncStateText(syncing) {
        // UX-A-21 (batch 23, 22 Dec 2026): a profile created offline says so here until it is synced
        const ps = typeof window.s2gProfileStatusText === 'function' ? window.s2gProfileStatusText() : '';
        if (ps) return ps;
        const last = lastSyncText();
        const p = pendingInfo();
        const oth = p.others.length ? ' · ' + p.others.map(o => `${o.n} waiting for ${o.name}`).join(', ') : '';
        if (isOffline()) return (p.mine ? `Offline · ${changesWord(p.mine)} will sync when online` : (last ? `Offline · last synced ${last}` : 'Offline · not synced yet')) + oth;
        if (syncing) return (p.mine ? `Sending ${changesWord(p.mine)}…` : 'Checking for changes…');
        return (last ? `Up to date · ${last}` : 'Not synced yet') + (p.mine ? ` · ${changesWord(p.mine)} waiting` : '') + oth;
    }
    // UX-B-31 (batch 16, 21 Dec 2026): the strip also covers the map itself. Before: offline it only spoke about
    // spots and trips, and on captive / failing Wi-Fi (online, but tiles not loading) the map went grey in silence.
    // Now: offline adds "Map tiles may be missing."; a burst of tile failures while online (map.js, 6 in 5 s)
    // shows "Map tiles aren't loading…"; a × hides it until the state changes; the route HUD moves below it.
    let _offDismissed = null;
    function offlineMode() { return isOffline() ? 'offline' : (window.s2gTilesFailing ? 'tiles' : null); }
    function offlineStrip(show) {
        let el = $('v6OfflineStrip');
        if (!el) {
            el = document.createElement('div'); el.id = 'v6OfflineStrip'; el.className = 'v6-offline-strip hidden';
            el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
            el.innerHTML = '<i class="fa-solid fa-cloud" aria-hidden="true"></i><span>Offline. Showing the spots and trips saved on this phone.</span>' +
                '<button type="button" class="v6-offline-x" aria-label="Hide this message"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>';
            document.body.appendChild(el);
            el.querySelector('.v6-offline-x').addEventListener('click', () => { _offDismissed = offlineMode(); offlineStrip(false); });
        }
        const mode = offlineMode();
        if (show && !mode) show = false;
        if (mode !== _offDismissed) _offDismissed = null;   // state changed (incl. back to normal) → show again next time
        if (show && mode === _offDismissed) show = false;
        // UX-A-28 (batch 14): the strip also says how many of your trip changes are waiting
        const pm = pendingInfo().mine;
        const txt = mode === 'tiles'
            ? 'Map tiles aren\u2019t loading. Your saved spots still work.'
            : 'Offline. Showing the spots and trips saved on this phone. Map tiles may be missing.' + (pm ? ` ${changesWord(pm)} will sync when online.` : '');
        const sp = el.querySelector('span'); if (sp && sp.textContent !== txt) sp.textContent = txt;
        if (show) {
            const row = document.querySelector('.v6-row1'); const r = row ? row.getBoundingClientRect() : { bottom: 56 };
            const chips = $('v6ChipRow'); const rc = chips ? chips.getBoundingClientRect() : r;
            el.style.top = Math.round(Math.max(r.bottom, rc.bottom) + 6) + 'px';
        }
        el.classList.toggle('hidden', !show);
        document.body.classList.toggle('v6-offstrip-on', !!show);
        if (show) requestAnimationFrame(() => document.body.style.setProperty('--v6-offstrip-bottom', Math.round(el.getBoundingClientRect().bottom + 8) + 'px'));
        if (typeof refreshInfoPill === 'function') try { refreshInfoPill(); } catch (_) {}
    }
    window.addEventListener('s2g-tiles', () => offlineStrip(!!offlineMode()));
    function refreshAvatar() {
        const name = read.user();
        $('v6AvatarInitials').textContent = initials(name);
        $('v6HubInitials').textContent = initials(name);
        $('v6HubName').textContent = name || 'Profile';

        const col = statusColor();
        $('v6AvatarDot').style.background = col;
        $('v6HubSyncDot').style.background = col;
        $('v6AvatarDot').classList.toggle('is-offline', isOffline());
        // UX-A-24 (batch 25): the trip-header avatar mirrors the main one (initials + sync dot)
        if ($('v6ItdAvaInitials')) { $('v6ItdAvaInitials').textContent = initials(name); $('v6ItdAvaDot').style.background = col; $('v6ItdAvaDot').classList.toggle('is-offline', isOffline()); }
        $('v6HubSyncDot').classList.toggle('is-offline', isOffline());

        const syncTxt = ($('syncText') || {}).textContent || '';
        const busy = _syncing || (/checking|syncing|loading/i.test(syncTxt));
        $('v6HubSyncText').textContent = syncStateText(busy);
        $('v6HubSyncIco').classList.toggle('v6-spin', busy);

        // UX-A-27 (batch 14, 21 Dec 2026): the hub and Settings rows name the real location state.
        // Before: the HUD label + "· Tap to turn on" for every non-live case ("GPS off · Tap to turn on"
        // whether blocked, never asked or no signal), and a bare "—" while unknown.
        const lt = locText();
        $('v6HubGpsText').textContent = lt;
        const sg = $('v6SetGpsText'); if (sg) sg.textContent = lt;
        const gr = document.querySelector('#v6Hub .v6-hub-row[data-act="gps"]');
        if (gr) gr.setAttribute('aria-label', `Location, ${spoken(lt)}`);
        const ofs = $('v6OfflineStrip'); if (isOffline() && ofs && !ofs.classList.contains('hidden')) offlineStrip(true);   // keeps its waiting-changes count fresh
        const sst = $('v6SetSyncText'); if (sst) sst.textContent = settingsSyncText();

        const tb = $('tasksHudBadge');
        const n = tb && !tb.classList.contains('hidden') ? parseInt(tb.textContent, 10) || 0 : 0;
        // UX-A-11 (batch 13, 21 Dec 2026): one cap ("9+") in both places, and the count is in words in the
        // avatar's name ("Account, Maya. Online. 5 open tasks." + collapsed/expanded from aria-expanded).
        // Before: avatar capped at 9+, hub at 99+, and the hub count was a bare number.
        const cap = n > 9 ? '9+' : String(n);
        const tasksWords = n ? `${n} open ${n === 1 ? 'task' : 'tasks'}` : 'no open tasks';
        const pm = pendingInfo().mine;   // UX-A-28 (batch 14): "2 trip changes waiting to sync."
        $('v6AvatarBtn').setAttribute('aria-label', `Account, ${name || 'no profile'}. ${isOffline() ? 'Offline' : 'Online'}. ${n ? tasksWords + '.' : ''}${pm ? ' ' + changesWord(pm) + ' waiting to sync.' : ''}`.replace(/\s+/g, ' ').trim());
        const badge = $('v6AvatarBadge');
        badge.textContent = cap;
        badge.classList.toggle('hidden', n === 0);
        const hc = $('v6HubTasksCount');
        hc.textContent = cap;
        hc.classList.toggle('hidden', n === 0);
        const tr = document.querySelector('#v6Hub .v6-hub-row[data-act="tasks"]');
        if (tr) tr.setAttribute('aria-label', `Tasks, ${tasksWords}`);
        const pr = document.querySelector('#v6Hub .v6-hub-profile');
        if (pr) pr.setAttribute('aria-label', `${name || 'Profile'}, view profile`);
    }
    // UX-A-27 (batch 14): words for each location state (map.js s2gLocationState)
    function locState() { try { return has('s2gLocationState') ? s2gLocationState() : null; } catch (_) { return null; } }
    function locText() {
        const LT = {
            on: 'On · Show me on the map', searching: 'Searching…', blocked: 'Blocked · Tap for steps',
            unavailable: 'Can’t get a position · Check location services are on', nosignal: 'No GPS signal · Tap to try again',
            not_asked: 'Not turned on · Tap to allow', off: 'Off · Tap to turn on', unsupported: 'Not available in this browser',
        };
        return LT[locState()] || 'Off · Tap to turn on';
    }
    function locationAction(from) {
        const st = locState();
        if (st === 'searching') return;                                  // a request is already running: no toast, nothing new
        if (st === 'blocked') {                                          // steps straight away, no "Turning on…" toast
            if (from === 'settings' && has('toggleSettingsMenu')) toggleSettingsMenu(false);
            if (has('_showGpsErrorModal')) _showGpsErrorModal('permission_denied');
            return;
        }
        if (st === 'unsupported') { toast('This browser can’t share your location.', 4000, 'warn'); return; }
        if (st === 'on') {
            if (from === 'settings' && has('toggleSettingsMenu')) toggleSettingsMenu(false);
            if (read.tab() !== 'map' && has('switchMasterMenuDashboardTab')) switchMasterMenuDashboardTab('map');
            setTimeout(() => { if (has('triggerRecenterToGpsHardwareAction')) triggerRecenterToGpsHardwareAction(); }, 120);
            return;
        }
        if (has('handleGpsBadgeClickAction')) {
            handleGpsBadgeClickAction({ stopPropagation() {}, preventDefault() {} });
            // only say "Turning on…" when a request really started (the browser may answer "denied" at once)
            if (locState() === 'searching') toast('Turning on location…');
            refreshAvatar();
        }
    }
    window.v6LocationAction = locationAction;

    // UX-A-11 (batch 13): focus goes to the first row on open and back to the avatar on close
    // (back_v6.js also returns focus; doing it here covers the backdrop tap and row taps too).
    // UX-A-24 (batch 25, 23 Dec 2026): the hub can open from the trip-header avatar too; focus returns to whichever opened it.
    let hubOpener = null;
    const hubBtn = () => (hubOpener && hubOpener.isConnected && hubOpener.offsetParent) ? hubOpener : $('v6AvatarBtn');
    function openHub(from)  {
        hubOpener = (from && from.nodeType === 1) ? from : $('v6AvatarBtn');
        if (window.s2gUndo) try { window.s2gUndo.paintHub(); } catch (_) {}   // UX-0-07 (batch 37): Recent changes row + ages
        refreshAvatar(); $('v6Hub').classList.remove('hidden'); $('v6HubBackdrop').classList.remove('hidden'); hubOpener.setAttribute('aria-expanded', 'true'); if (has('closeFabMenuIfOpen')) closeFabMenuIfOpen();
        const first = document.querySelector('#v6Hub .v6-hub-row'); if (first) try { first.focus({ preventScroll: true }); } catch (_) {}
    }
    function closeHub(keepFocus) {
        const wasOpen = !$('v6Hub').classList.contains('hidden');
        const inHub = $('v6Hub').contains(document.activeElement);
        $('v6Hub').classList.add('hidden'); $('v6HubBackdrop').classList.add('hidden'); $('v6AvatarBtn').setAttribute('aria-expanded', 'false');   // A-31: avatar exposes its state
        if ($('v6ItdAvatar')) $('v6ItdAvatar').setAttribute('aria-expanded', 'false');
        if (wasOpen && keepFocus !== false && (inHub || document.activeElement === document.body)) try { hubBtn().focus({ preventScroll: true }); } catch (_) {}
    }
    function hubAction(act) {
        closeHub(false);   // the sheet that opens next takes focus (back_v6.js returns it to the avatar later)
        // UX-A-24 (batch 25): park focus on the avatar that opened the hub (header or trip header), so back_v6.js records
        // it as the opener and returns focus there when the sheet closes. Before: focus fell to <body> after closing.
        try { hubBtn().focus({ preventScroll: true }); } catch (_) {}
        // aap.js has a document-level "click outside closes drawer" listener.
        // Opening a drawer synchronously inside this click would let that
        // listener close it again in the same event — so open on the next tick.
        setTimeout(() => runHubAction(act), 0);
    }
    function runHubAction(act) {
        if (act === 'profile'  && has('toggleProfileDrawer'))   toggleProfileDrawer(true);
        if (act === 'sync') runSync({ source: 'manual' });
        if (act === 'tasks'    && has('toggleTasksDrawer'))     toggleTasksDrawer(true);
        if (act === 'settings' && has('toggleSettingsMenu'))    toggleSettingsMenu(true);
        if (act === 'gps') locationAction('hub');   // UX-A-27 (batch 14): the state decides: recentre, ask, or steps
        if (act === 'undo' && window.s2gUndo) window.s2gUndo.open();   // UX-0-07 (batch 37): Recent changes
    }

    // ── Sync with visible progress + result ─────────────────────────────────
    // UX-A-05 (batch 14, 21 Dec 2026): one runSync({ source }) for every entry point.
    //   manual (hub / Settings "Sync now"): sticky "Syncing…" toast, ring, result toast
    //   pull (pull-to-refresh on Saved Spots): ring, result toast; a second pull within 5 s is ignored
    //   boot / add (after sign-in, after adding a spot): ring only; a toast only if something failed
    // Queued trip changes are sent first, so a refresh can't overwrite them. Offline answers at once.
    // Results: "Up to date · 214 spots" / "3 new spots · 217 in total"; a reply that is not a spot list is
    // a failure ("Couldn't load your spots…"), never "Synced"; spots OK but trips failed is its own message.
    // Before: only "Sync now" showed anything, and it said "Synced · N spots" even for an error reply.
    let _syncing = false, _lastPull = 0;
    const spotsWord = n => `${n} ${n === 1 ? 'spot' : 'spots'}`;
    function itinSyncStatus() { try { return has('_itinSyncKey') ? (JSON.parse(localStorage.getItem(_itinSyncKey()) || '{}').status || '') : ''; } catch (_) { return ''; } }
    async function runSync(opts) {
        const source = (opts && opts.source) || 'manual';
        const ambient = source === 'boot' || source === 'add';
        const retry = { label: 'Retry', fn: () => runSync({ source: 'manual' }) };
        if (source === 'pull') { if (Date.now() - _lastPull < 5000) return; _lastPull = Date.now(); }
        if (_syncing || !has('syncData')) return;
        if (isOffline()) {
            if (!ambient) {
                const pm = pendingInfo().mine;
                toast(`You’re offline. Showing the spots saved on this phone.${pm ? ` ${changesWord(pm)} will sync when online.` : ''}`, 6000, 'warn');
            }
            return;
        }
        _syncing = true;
        document.body.classList.add('v6-syncing');
        try { window.s2gLastSync = { source, at: Date.now(), state: 'busy' }; } catch (_) {}
        refreshAvatar();
        if (source === 'manual') toast('Syncing your spots…', 0);
        const t0 = Date.now();
        const sentBefore = pendingInfo().mine;
        if (sentBefore && has('v6FlushItinSync')) { try { await v6FlushItinSync(); } catch (_) {} }
        // UX-E-01 (batch 33, 23 Dec 2026): send waiting star / visited changes before reading the list back
        if (has('s2gFlushSpotWrites') && has('s2gSpotWritesWaiting') && s2gSpotWritesWaiting()) { try { await s2gFlushSpotWrites(); } catch (_) {} }
        // UX-E-29 (batch 42, 23 Dec 2026): send spots added offline before reading the list back
        if (has('s2gFlushSpotAdds') && has('s2gSpotAddsWaiting') && s2gSpotAddsWaiting()) { try { await s2gFlushSpotAdds(); } catch (_) {} }
        let res = null;
        try { res = await syncData(true); } catch (_) { res = null; }
        const minMs = source === 'manual' || source === 'pull' ? 600 : 0;   // a fast success must not look like nothing happened
        const wait = Math.max(0, minMs - (Date.now() - t0));
        setTimeout(() => {
            // UX-A-15 (batch 13, 21 Dec 2026): the sticky "Syncing…" toast is always replaced, even if
            // something below throws. Failure says what happened, stays 6 s+, and offers Retry.
            try {
                _syncing = false;
                document.body.classList.remove('v6-syncing');
                const left = pendingInfo().mine;
                let state = 'ok';
                if (!res || !res.ok) {
                    state = 'failed';
                    const offline = (res && res.offline) || !navigator.onLine;
                    toast(offline ? "Couldn't reach the server. Showing saved spots." : "Couldn't load your spots from the server. Showing saved spots.", 0, 'warn', retry);
                } else if (left || itinSyncStatus() === 'error') {
                    state = 'partial';
                    toast(left ? `Spots updated. Couldn't send ${changesWord(left)}. Try again.` : "Spots updated. Trips couldn't sync. Try again.", 0, 'warn', retry);
                } else if (!ambient) {
                    const diff = res.count - res.prevCount;
                    const sent = sentBefore ? ` · ${changesWord(sentBefore)} sent` : '';
                    toast(diff > 0 ? `${diff} new ${diff === 1 ? 'spot' : 'spots'} · ${res.count} in total${sent}` : `Up to date · ${spotsWord(res.count)}${sent}`, 2600, 'ok');
                } else if (document.getElementById('v6Toast') && /Couldn't (reach|load)/.test((document.querySelector('#v6Toast .v6-toast-msg') || {}).textContent || '')) {
                    hideToast();   // an earlier failure toast is no longer true
                }
                try { window.s2gLastSync = { source, at: Date.now(), state, count: res ? res.count : 0 }; } catch (_) {}
                refreshAll();
            } catch (e) {
                _syncing = false; document.body.classList.remove('v6-syncing');
                toast("Couldn't finish syncing. Try again.", 0, 'warn', retry);
                if (typeof window.s2gReportError === 'function') window.s2gReportError(e, 'sync');
            }
        }, wait);
        return res;   // UX-E-05 (batch 21): callers (add spot, AI Assist) wait for the refresh before showing the new row
    }
    window.s2gRunSync = runSync;

    // ── Toast ───────────────────────────────────────────────────────────────
    // UX-A-15 (batch 13, 21 Dec 2026): tone, persistence, position and announcements.
    // Before: one lazily created #v6Toast at a fixed top:116px (over the chip row's neighbours),
    // 2.4 s for everything including 55-character failures, tone shown only by a 1 px border colour,
    // text swapped in the same task the region was created (often not announced) and identical
    // repeats never re-announced; pointer-events:none so no action was possible.
    // Now: tone icon (check / triangle / cross) plus colour; duration by type —
    //   ok / info  max(ms ?? 2400, 60 ms × characters)
    //   warn       max(ms, 6000, 60 ms × characters), or sticky when ms = 0 (with ✕ and an optional action)
    //   error      sticky until dismissed unless ms is given (floored at 60 ms × characters)
    // the timer pauses while the toast is touched, hovered or focused; two live regions exist from
    // boot (polite status, assertive alert) and are cleared for a frame so the same text is read
    // again; the toast sits 8 px under the header / chip row / offline strip instead of a literal.
    // toast(msg, ms, tone, { label, fn }) — 4th argument is optional (a 44 px action button).
    let _toastTimer = null, _toastLeft = 0, _toastStart = 0, _toastPaused = false;
    const TOAST_ICON = { ok: 'fa-circle-check', warn: 'fa-triangle-exclamation', error: 'fa-circle-xmark' };
    function liveRegions() {
        if (!$('v6ToastLive')) {
            const a = document.createElement('div'); a.id = 'v6ToastLive'; a.className = 'sr-only';
            a.setAttribute('role', 'status'); a.setAttribute('aria-live', 'polite'); a.setAttribute('aria-atomic', 'true');
            const b = document.createElement('div'); b.id = 'v6ToastAlert'; b.className = 'sr-only';
            b.setAttribute('role', 'alert'); b.setAttribute('aria-atomic', 'true');
            document.body.appendChild(a); document.body.appendChild(b);
        }
        return [$('v6ToastLive'), $('v6ToastAlert')];
    }
    function toastEl() {
        let el = $('v6Toast');
        if (!el) {
            el = document.createElement('div');
            el.id = 'v6Toast'; el.className = 'v6-toast';
            el.innerHTML = '<i class="v6-toast-ico fa-solid" aria-hidden="true"></i><span class="v6-toast-msg"></span>' +
                           '<button type="button" class="v6-toast-act" hidden></button>' +
                           '<button type="button" class="v6-toast-act v6-toast-act2" hidden></button>' +   // Decision B (batch 34): optional 2nd action
                           '<button type="button" class="v6-toast-x" aria-label="Dismiss" hidden><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>';
            document.body.appendChild(el);
            const pause = () => { if (!_toastTimer || _toastPaused) return; _toastPaused = true; clearTimeout(_toastTimer); _toastLeft -= Date.now() - _toastStart; };
            const resume = () => { if (!_toastPaused) return; _toastPaused = false; armToast(Math.max(1500, _toastLeft)); };
            el.addEventListener('pointerenter', pause); el.addEventListener('pointerleave', resume);
            el.addEventListener('focusin', pause); el.addEventListener('focusout', resume);
            el.querySelector('.v6-toast-x').addEventListener('click', hideToast);
            el.querySelector('.v6-toast-act').addEventListener('click', () => { const f = el._act; hideToast(); if (typeof f === 'function') f(); });
            el.querySelector('.v6-toast-act2').addEventListener('click', () => { const f = el._act2; hideToast(); if (typeof f === 'function') f(); });
        }
        return el;
    }
    // UX-A-34 (batch 25, 23 Dec 2026): one layer at a time. A plain toast raised while a dialog is open waits
    // (latest one only) and shows when the dialog closes. Before: it sat at z 2000 under the dialog (z 100000) and was lost.
    // Warn / error toasts still show at once, above the dialog (they may explain it).
    const _deferred = {};   // one waiting item per kind ('toast', 'snack'); the latest wins
    let _deferTimer = null;
    function deferToast(fn, kind) {
        _deferred[kind || 'toast'] = fn;
        if (_deferTimer) return;
        _deferTimer = setInterval(() => {
            if (anyDialogOpen()) return;
            clearInterval(_deferTimer); _deferTimer = null;
            ['toast', 'snack'].forEach(k => { const f = _deferred[k]; delete _deferred[k]; if (f) f(); });
        }, 250);
    }
    window.s2gAnyDialogOpen = () => anyDialogOpen();
    window.s2gDeferUntilNoDialog = deferToast;
    // UX-0-15 (batch 59, 24 Dec 2026): a toast that times out no longer drops the one waiting behind a dialog
    // (found while testing: "Copied link" expiring under a dialog erased the queued toast). ✕ / v6HideToastIf still do.
    function hideToast(keepWaiting) { if (keepWaiting !== true) delete _deferred.toast; clearTimeout(_toastTimer); _toastTimer = null; _toastPaused = false; const el = $('v6Toast'); if (el) el.classList.remove('is-on'); }
    function armToast(ms) { clearTimeout(_toastTimer); _toastLeft = ms; _toastStart = Date.now(); _toastTimer = setTimeout(() => hideToast(true), ms); }
    // UX-0-15 (batch 59, 24 Dec 2026): one bottom feedback slot. Before: the toast sat at the top, under the header and
    // chips (top 116 px), and the snackbar at the bottom, so feedback appeared in two places. Now: the toast uses the
    // snackbar's slot and geometry (12 px above the tab bar, a sheet footer, the keyboard or the map overlay lane —
    // filter_v6.js s2gBottomNeed) and, when a bottom snackbar is showing, stacks 8 px above it (the action stays
    // nearest the thumb). Still: dark surface (nothing to act on), waits for dialogs (batch 25), pauses on hold (24).
    function placeToast(el) {
        el = el || $('v6Toast'); if (!el) return;
        el.style.top = '';
        el.style.bottom = '';
        let need = typeof window.s2gBottomNeed === 'function' ? window.s2gBottomNeed() : 0;
        // the resting slot: 20 px above the tab bar (read from the bar, not getComputedStyle — `bottom` is transitioned)
        const nav = $('masterGlobalNavigationBarDeck');
        const nr = nav && getComputedStyle(nav).display !== 'none' ? nav.getBoundingClientRect() : null;   // fixed: offsetParent is always null
        const base = (nr && nr.height ? window.innerHeight - nr.top : 0) + 20;
        need = Math.max(need, base);
        // stack above the visible bottom snackbar(s)
        ['v6Snack', 'v6SnackPrev'].forEach(id => {
            const sn = $(id);
            if (!sn || !sn.classList.contains('is-on') || sn.classList.contains('is-top')) return;
            // offsetTop ignores the 12 px slide-in transform, so the toast stacks on the snackbar's resting position
            if (sn.offsetHeight) need = Math.max(need, window.innerHeight - sn.offsetTop + 8);
        });
        el.style.bottom = Math.round(need) + 'px';
    }
    window.s2gPlaceToast = () => { const el = $('v6Toast'); if (el && el.classList.contains('is-on')) placeToast(el); };
    function toast(msg, ms, tone = '', action) {
        msg = String(msg == null ? '' : msg);
        if (tone !== 'warn' && tone !== 'error' && anyDialogOpen()) { deferToast(() => toast(msg, ms, tone, action)); return; }   // UX-A-34 (batch 25)
        const el = toastEl();
        const [live, alert] = liveRegions();
        const len = msg.length, read60 = 60 * len;
        const sticky = (tone === 'error' && ms == null) || ms === 0;
        let dur = 0;
        if (!sticky) dur = tone === 'warn' ? Math.max(ms || 0, 6000, read60)
                         : tone === 'error' ? Math.max(ms, read60)
                         : Math.max(ms == null ? 2400 : ms, read60);
        // a sticky progress note ("Syncing…", ms = 0 with no tone) has no ✕; warn/error always can be dismissed
        const closable = tone === 'warn' || tone === 'error';
        el.dataset.tone = tone || '';
        const ico = el.querySelector('.v6-toast-ico');
        ico.className = 'v6-toast-ico fa-solid ' + (TOAST_ICON[tone] || '');
        ico.hidden = !TOAST_ICON[tone];
        el.querySelector('.v6-toast-msg').textContent = msg;
        const act = el.querySelector('.v6-toast-act:not(.v6-toast-act2)');
        act.hidden = !(action && action.label); act.textContent = action && action.label || ''; el._act = action && action.fn;
        // Decision B (batch 34, 23 Dec 2026): a second action (e.g. "Retry" + "Undo change"); hidden unless given.
        const act2 = el.querySelector('.v6-toast-act2');
        const a2 = action && action.second;
        act2.hidden = !(a2 && a2.label); act2.textContent = a2 && a2.label || ''; el._act2 = a2 && a2.fn;
        el.querySelector('.v6-toast-x').hidden = !closable;
        el.classList.toggle('is-interactive', closable || !act.hidden);
        placeToast(el);
        el.classList.add('is-on');
        clearTimeout(_toastTimer); _toastTimer = null; _toastPaused = false;
        if (dur) armToast(dur);
        // announce: clear both regions, then set the right one on the next frame (repeats are read again)
        const region = (tone === 'error' || (tone === 'warn' && sticky)) ? alert : live;
        live.textContent = ''; alert.textContent = '';
        const spokenTone = tone === 'error' ? 'Error: ' : tone === 'warn' ? 'Warning: ' : '';
        setTimeout(() => { region.textContent = spokenTone + msg; }, 60);
    }
    // UX-A-35 (batch 13, 21 Dec 2026): the global error handler (index.html <head>) calls this.
    // At most one toast a minute, so ten identical errors in a row give one toast.
    let _lastErrToast = 0;
    window.s2gOnAppError = function () {
        const now = Date.now();
        if (now - _lastErrToast < 60000) return;
        _lastErrToast = now;
        toast('Something went wrong. Reload if the app stops responding.', 10000, 'error', { label: 'Reload', fn: () => location.reload() });
    };

    // UX-A-35 (batch 13, 21 Dec 2026): Settings › "Copy support info".
    // Builds a plain-text block (app version + build, device id tail, connection, sync state,
    // pending trip changes, spot count, launch times, the last errors) and copies it. No spot names,
    // trip names or coordinates. Nothing is sent from the app: the person pastes it wherever they
    // report the problem.
    async function supportInfo() {
        const g = n => { try { return window.eval(n); } catch (_) { return undefined; } };
        let build = 'not installed';
        try { const k = window.caches ? await caches.keys() : []; const m = k.map(x => (x.match(/^(save2go-[\w-]+?)-(shell|cdn)$/) || [])[1]).filter(Boolean)[0]; if (m) build = m; } catch (_) {}
        const dev = String(g('deviceId') || '');
        let pend = null; try { pend = typeof _s2gUnsyncedTripChanges === 'function' ? _s2gUnsyncedTripChanges() : null; } catch (_) {}
        const jl = k => { try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch (_) { return []; } };
        const launches = jl('s2g_launch_log'), errs = jl('s2g_error_log');
        const t = ms => new Date(ms).toISOString().replace('T', ' ').slice(0, 19) + 'Z';
        const last = parseInt(localStorage.getItem('s2g_last_sync_at') || '', 10);
        const lines = [
            'Save2Go support info',
            `App: ${g('APP_VERSION') || '?'} · build ${build}`,
            `Device: …${dev.slice(-4) || '?'} · ${g('cachedHardwareString') || '?'} · screen ${screen.width}×${screen.height} · ${navigator.language || ''}`,
            `Connection: ${navigator.onLine === false ? 'offline' : 'online'} · last sync ${last ? t(last) : 'never'}`,
            `Profile set: ${read.user() ? 'yes' : 'no'} · spots ${read.spots().length} · unsynced trip changes ${pend ? pend.total : '?'}`,
            `Launch times (last ${launches.length}): ${launches.map(l => (l.ms / 1000).toFixed(1) + 's' + (l.how && l.how !== 'ready' ? ' ' + l.how : '')).join(', ') || 'none'}`,
            // UX-A-12 / UX-A-32 (batch 48): installed or browser, and time to the first saved spot / trip (this phone only)
            (() => { const e = typeof window.s2gInstallEnv === 'function' ? window.s2gInstallEnv() : {}; const j = typeof window.s2gJourney === 'function' ? window.s2gJourney() : {};
                const d = (a, b) => (j[a] && j[b] ? Math.round((j[b] - j[a]) / 1000) + 's' : '—');
                return `Mode: ${e.standalone ? 'home-screen app' : 'browser'} · first spot ${d('firstOpen', 'firstSpotAt')} after first open · first trip ${d('firstOpen', 'firstTripAt')}`; })(),
            `Errors (last ${errs.length}):`,
        ].concat(errs.length ? errs.map(e => `- ${t(e.t)} ${e.kind || ''} ${e.msg}${e.at ? ' @ ' + e.at : ''}${e.n > 1 ? ' ×' + e.n : ''}`) : ['- none']);
        return lines.join('\n');
    }
    async function copyText(txt) {
        try {
            if (navigator.clipboard && window.isSecureContext) {
                // some browsers leave the promise pending (no focus / permission prompt): give up after 1.5 s
                const r = await Promise.race([navigator.clipboard.writeText(txt).then(() => true, () => false), new Promise(res => setTimeout(() => res(false), 1500))]);
                if (r) return true;
            }
        } catch (_) {}
        try {
            const ta = document.createElement('textarea'); ta.value = txt; ta.setAttribute('readonly', '');
            ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;'; document.body.appendChild(ta); ta.select();
            const ok = document.execCommand('copy'); ta.remove(); return ok;
        } catch (_) { return false; }
    }
    window.s2gSupportInfo = supportInfo;
    window.s2gCopySupportInfo = async function () {
        const txt = await supportInfo();
        if (await copyText(txt)) { toast('Copied. Paste it into your message.', 3000, 'ok'); return; }
        // clipboard blocked: show the text so it can be selected by hand
        if (typeof window.v6Alert === 'function') window.v6Alert('Support info', txt, 'info');
        else toast('Couldn’t copy. Your browser blocked the clipboard.', 0, 'warn');
    };
    // UX-A-35 (batch 23, 22 Dec 2026): Settings › "Report a problem" opens an email draft in the person's
    // own mail app (mailto:), with the same support info as "Copy support info" in the body. Nothing is
    // sent from the app; the person reviews and sends it. Before: copy only, no address. Now: one tap
    // to a ready draft. The mailto URL stays under ~1800 characters: the oldest error lines are dropped
    // first and a note says how many were left out.
    const S2G_SUPPORT_EMAIL = 'outsidekashyap@gmail.com';
    function buildReportMailto(txt) {
        const MAX = 1800;
        const subj = 'Save2Go problem report';
        const intro = 'What happened (please describe):\n\n\n---\n';
        const url = body => `mailto:${S2G_SUPPORT_EMAIL}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}`;
        let lines = String(txt).split('\n');
        let u = url(intro + lines.join('\n'));
        if (u.length <= MAX) return u;
        const errStart = lines.findIndex(l => /^Errors \(/.test(l));
        const head = errStart >= 0 ? lines.slice(0, errStart + 1) : lines.slice(0, 6);
        let tail = errStart >= 0 ? lines.slice(errStart + 1) : lines.slice(6);
        let cut = 0;
        while (tail.length) {
            tail = tail.slice(1); cut++;   // drop the oldest line first
            const note = `- (${cut} older line${cut === 1 ? '' : 's'} left out to fit an email link. Use “Copy support info” for all of it.)`;
            u = url(intro + head.concat(note, tail).join('\n'));
            if (u.length <= MAX) return u;
        }
        // still too long (very long header lines): hard cut the body
        let body = intro + head.join('\n');
        while (url(body + '\n(cut to fit)').length > MAX && body.length > 50) body = body.slice(0, -20);
        return url(body + '\n(cut to fit)');
    }
    window.s2gBuildReportMailto = buildReportMailto;
    window.s2gReportProblem = async function () {
        const u = buildReportMailto(await supportInfo());
        try { window.location.href = u; } catch (_) {}
        toast('Opening your mail app. Check the draft, then send it.', 4000, 'ok');
    };

    // ════════════════════════════════════════════════════════════════════
    //  3. FILTER CHIPS
    // ════════════════════════════════════════════════════════════════════
    function topCategories(city, limit) {
        const counts = {};
        read.spots().forEach(s => {
            if (city && String(s.city || '').trim() !== city) return;
            String(s.category || '').split(',').forEach(c => {
                c = c.trim(); if (c) counts[c] = (counts[c] || 0) + 1;
            });
        });
        return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, limit).map(e => e[0]);
    }
    // UX-C-03 (batch 9, 18 Dec 2026): role and name follow what the chip does.
    // Before: every chip had aria-pressed and a fixed aria-label ("Choose city", "All filters",
    // "Remove X filter, on") that dropped the visible text. Now: toggles (Starred, categories) keep
    // aria-pressed; openers (City, Filters) are plain buttons with aria-haspopup="dialog" and a name
    // that contains the visible label ("City: Paris", "Filters, 2 active"); removable chips have no
    // pressed state and read "<label>, remove filter".
    function chip({ label, icon, on, cls, x, count, act, val, title, opener }) {
        const state = (x || opener) ? '' : ` aria-pressed="${on ? 'true' : 'false'}"`;
        return `<button type="button" class="v6-chip${on ? ' is-on' : ''}${cls ? ' ' + cls : ''}" data-act="${act}"` +
               (val != null ? ` data-val="${esc(val)}"` : '') +
               state + (opener ? ' aria-haspopup="dialog"' : '') + `${title ? ` aria-label="${esc(title)}"` : ''}>` +
               (icon ? `<i class="${icon}" aria-hidden="true"></i>` : '') +
               (label ? `<span>${esc(label)}</span>` : '') +
               (count ? `<span class="v6-chip-count">${count}</span>` : '') +
               (x ? `<i class="fa-solid fa-xmark v6-chip-x" aria-hidden="true"></i>` : '') +
               `</button>`;
    }
    const spoken = t => String(t || '').replace(/\s*·\s*/g, ', ');   // VoiceOver reads "·" as "dot"
    function renderChips() {
        const row = $('v6ChipRow');
        if (!row) return;
        const tab   = read.tab();
        const city  = read.cities()[0] || null;
        const si0 = $('v6SearchInput');
        // UX-C-22: say the scope. UX-C-05 (batch 17): "ask a question" says what the second mode is (was "ask AI").
        // UX-C-27 (batch 18, 21 Dec 2026): the placeholder and the spoken rule follow the tab's search scope.
        const onItin = tab === 'itinerary';
        if (si0) si0.placeholder = onItin ? (city ? `Search trips and stops in ${city}` : 'Search all trips and stops')
                                          : city ? `Search in ${city} or ask a question` : 'Search all cities or ask a question';
        const rule = $('v6SearchRule');
        if (rule) rule.textContent = onItin ? 'Searches trip names, cities and stops. Works offline.' : '4 or more words, or a question mark, asks AI.';
        const iq = onItin && has('v6ItinQuery') ? v6ItinQuery() : '';
        const cats  = read.cats();
        const itin  = read.itin();
        const ssAct = read.ssActive();
        const custom = read.ssFilters().filter(f => ssAct.has(f.id));
        const spotsTab = tab !== 'itinerary';

        // UX-C-37 (batch 30, 23 Dec 2026): an empty library has nothing to filter. Before: Starred, "All cities" and
        // Filters were always drawn, and the sheet showed empty City / Categories. Now: once the load has finished
        // with 0 spots and no filter on, the row is one line, "Add your first spot with the + button"; the chips come
        // back the moment a spot exists. Kept while loading (no flash), and kept whenever a filter is on (the way out).
        let loaded = false; try { loaded = !!(window.s2gSpotsSync && window.s2gSpotsSync.state === 'ok'); } catch (_) {}
        const anyOn = has('v6ActiveFilterCount') ? v6ActiveFilterCount() : (city ? 1 : 0);
        if (spotsTab && loaded && !read.spots().length && !anyOn && !itin) {
            if (!row.classList.contains('is-empty')) row.innerHTML = `<p class="v6-chips-empty"><i class="fa-solid fa-circle-plus" aria-hidden="true"></i>Add your first spot with the + button</p>`;
            row.classList.add('is-empty');
            return;
        }
        const wasEmpty = row.classList.contains('is-empty');
        row.classList.remove('is-empty');
        row.classList.toggle('is-in', wasEmpty);

        let html = '';
        html += chip({ act: 'star', icon: 'fa-solid fa-star', label: 'Starred', on: read.starred(), cls: 'is-star' });
        html += chip({ act: 'city', icon: 'fa-solid fa-location-dot', label: city || 'All cities', on: !!city, opener: true, title: city ? `City: ${city}` : 'City: all cities' });
        if (iq) html += chip({ act: 'itinq-off', icon: 'fa-solid fa-magnifying-glass', label: `“${iq}”`, on: true, x: true, title: `Trip search ${iq}, remove` });   // UX-C-27 (batch 18)

        if (spotsTab) {
            if (itin) {
                const it = read.itins().find(i => i.id === itin.itineraryId);
                const nm = it && (it.title || it.name);
                // V6: "Day 1 · Tue 14 Jul" (itinerary name lives in the day bar / day sheet)
                const dc = typeof window.v6ItinDayContext === 'function' ? window.v6ItinDayContext() : null;
                const dd = dc && dc.day && dc.day.date ? new Date(dc.day.date + 'T00:00:00') : null;
                const lbl = dc ? `Day ${dc.dayNo}${dd && !isNaN(dd) ? ' · ' + dd.toLocaleDateString(s2gUiLocale(), { weekday: 'short', day: 'numeric', month: 'short' }) : (nm ? ' · ' + nm : '')}`   // UX-C-26 (batch 29): same locale argument as the sheet
                               : `Day ${(itin.dayIndex || 0) + 1}${nm ? ' · ' + nm : ''}`;
                html += chip({ act: 'itin-off', icon: 'fa-solid fa-route', label: lbl, on: true, x: true, title: `${spoken(lbl)}, remove filter` });
            }
            custom.forEach(f => {
                // UX-C-14 (batch 28): sentence-case display name; the full words stay in the spoken label
                const nm = has('_ssDisplayName') ? _ssDisplayName(f) : f.name;
                const full = f.source === 'keyword' && f.query && /…$/.test(nm) ? f.query : nm;
                html += chip({ act: 'custom-off', val: f.id, icon: f.source === 'keyword' ? 'fa-solid fa-magnifying-glass' : 'fa-solid fa-wand-magic-sparkles', label: nm, on: true, x: true, title: `${spoken(full)}, remove filter` });
            });
            // Active categories first, then the most common ones for this city.
            // While an itinerary day is on, categories are paused → no category chips.
            const quick = itin ? [] : cats.slice();
            if (!itin) topCategories(city, 3).forEach(c => { if (!quick.includes(c)) quick.push(c); });
            quick.slice(0, itin ? 0 : Math.max(3, cats.length)).forEach(c => {
                html += chip({ act: 'cat', val: c, label: c, on: cats.includes(c) });
            });
        }

        // UX-C-28 (batch 9): "Show done spots" on is a filter change too, so it counts in the badge.
        // UX-C-19 (batch 29, 23 Dec 2026): one number, one source. The badge and the sheet's "Clear all (N)" both come
        // from v6ActiveFilterCount() (filter_v6.js). Decision: Starred counts, because it changes the results and
        // Clear all turns it off. Before: Starred only → no badge but "Clear all (1)"; Paris + Starred → "1" vs "(2)".
        let showDone = false; try { showDone = !hideCompletedSpotsStateBool; } catch (_) {}
        const total = has('v6ActiveFilterCount') ? v6ActiveFilterCount()
            : (spotsTab ? cats.length + (itin ? 1 : 0) + custom.length + (showDone ? 1 : 0) : (iq ? 1 : 0)) + (city ? 1 : 0) + (read.starred() ? 1 : 0);
        html += chip({ act: 'filters', icon: 'fa-solid fa-sliders', label: total ? '' : 'Filters', count: total || 0, opener: true,
                       title: total ? `Filters, ${total} active` : 'Filters' });
        row.innerHTML = html;
        // UX-C-07 (batch 28, 23 Dec 2026): the chip a header search just added scrolls into view and pulses once
        if (pulseId) {
            const c = row.querySelector(`[data-act="custom-off"][data-val="${CSS.escape(pulseId)}"]`);
            if (c) {
                pulseId = null;
                const rr = row.getBoundingClientRect(), cr = c.getBoundingClientRect();
                if (cr.left < rr.left || cr.right > rr.right) row.scrollLeft += cr.left - rr.left - 16;
                c.classList.add('is-pulse'); setTimeout(() => c.classList.remove('is-pulse'), 900);
            }
        }
    }
    let pulseId = null;
    window.v6PulseChip = id => { pulseId = id; };
    function chipAction(btn) {
        const act = btn.dataset.act, val = btn.dataset.val;
        if (act === 'star' && has('togglePriorityFilterCapsule')) togglePriorityFilterCapsule();
        if ((act === 'city' || act === 'filters') && has('openUnifiedFilterSheet')) openUnifiedFilterSheet();
        if (act === 'cat' && has('_filterSheetSelectCategory')) _filterSheetSelectCategory(val, document.createElement('button'));
        if (act === 'custom-off' && has('activateCustomFilter')) activateCustomFilter(val);
        if (act === 'itin-off') clearItineraryFilter();
        if (act === 'itinq-off' && has('v6ItinSearch')) v6ItinSearch('');   // UX-C-27 (batch 18)
        setTimeout(renderChips, 0);
        setTimeout(renderChips, 340); // after the star-toggle lock releases
    }
    function clearItineraryFilter() {
        if (has('v6ClearItineraryDay')) { v6ClearItineraryDay(); return; }   // restores paused categories
        try { activeItineraryFilter = null; } catch (_) { return; }
        try { localStorage.removeItem('compass_itinerary_filter'); } catch (_) {}
        if (has('updateHeaderBadgeHUDCounters'))  updateHeaderBadgeHUDCounters();
        if (has('renderList'))                    renderList();
        if (has('plotDynamicMarkersOnCanvasMap')) plotDynamicMarkersOnCanvasMap();
    }

    // ════════════════════════════════════════════════════════════════════
    //  4. INFO PILL (weather · currency) — mirrors the legacy widgets
    // ════════════════════════════════════════════════════════════════════
    function refreshInfoPill() {
        const ww = $('mapWeatherWidget'), cw = $('mapCurrencyWidget');
        // Source of truth = the Settings preferences (legacy toggles flip style.display)
        let showW = true, showC = true;
        try { showW = localStorage.getItem('compass_show_weather_capsule')  !== 'false'; } catch (_) {}
        try { showC = localStorage.getItem('compass_show_currency_capsule') !== 'false'; } catch (_) {}
        showW = showW && !!ww && ww.style.display !== 'none';
        showC = showC && !!cw && cw.style.display !== 'none';
        $('v6InfoWeather').classList.toggle('hidden', !showW);
        $('v6InfoCurrency').classList.toggle('hidden', !showC);
        $('v6InfoSep').classList.toggle('hidden', !(showW && showC));
        $('v6InfoPill').classList.toggle('hidden', !(showW || showC));

        // UX-B-16 (batch 8, 18 Dec 2026): Before: the pill showed "—°" with no data and both buttons were named
        // "Open weather" / "Open currency exchange", so VoiceOver never heard the temperature or the rate.
        // Now: the number comes from data (map.js sets data-temp / data-desc; the text regex is only a fallback),
        // "Weather" shows while there is no reading, and both labels are rebuilt from the visible values.
        let temp = ww && ww.dataset.temp !== undefined && ww.dataset.temp !== '' ? ww.dataset.temp : null;
        if (temp === null && !(ww && ww.dataset.temp === '')) {
            const tm = ((ww && ww.textContent) || '').match(/(-?\d+)\s*°\s*C/i);
            if (tm) temp = tm[1];
        }
        const desc = (ww && ww.dataset.desc) || '';
        const wb = $('v6InfoWeather');
        // UX-B-31 (batch 16, 21 Dec 2026): offline the pill says so. Before: "Weather" (or a last reading) with no
        // hint that it can't refresh. Now: no reading → "Offline"; a last reading keeps its number and says
        // "offline" in its name (same wording as the weather sheet's "Offline · updated …", batch 7).
        const wxOff = navigator.onLine === false;
        $('v6InfoWeatherText').textContent = temp !== null ? (typeof s2gTempVal === 'function' ? s2gTempVal(temp) : temp) + '°' : (wxOff ? 'Offline' : 'Weather');   // UX-0-20 (batch 37): data-temp is °C; shown in the chosen unit
        wb.classList.toggle('is-offline', wxOff);
        if (temp !== null) {
            const n = Number(temp);
            // UX-D-34 (batch 32, 23 Dec 2026): the pill names the reading's age with the shared as-of wording
            // ("Updated 5 min ago" / "Offline · updated 3 h ago"), as tooltip and in its accessible name.
            const at = Number(ww && ww.dataset.at) || 0;
            const asOf = at && typeof window.s2gAsOf === 'function' ? window.s2gAsOf(at, { offline: wxOff }) : (wxOff ? 'Offline, last reading' : '');
            wb.setAttribute('aria-label', `Weather, ${n < 0 ? 'minus ' + Math.abs(n) : n} ${Math.abs(n) === 1 ? 'degree' : 'degrees'} Celsius${desc ? ', ' + desc.toLowerCase() : ''}${asOf ? '. ' + asOf : ''}. Opens forecast`);
            if (asOf) wb.title = asOf; else wb.removeAttribute('title');
            wb.removeAttribute('aria-busy');
            // UX-B-16 parked piece (batch 50, 24 Dec 2026): the age is visible, not only in the tooltip / label.
            // Before: "18°" looked live even when the reading was 3 h old or the phone was offline.
            // Now: "18° · 3 h ago" once the reading is ≥ 1 h old or offline (shared s2gAgo wording, batch 32);
            // fresh readings stay short. Re-checked every 60 s.
            const ageMin = at ? (Date.now() - at) / 60000 : 0;
            setPillAge(at && (wxOff || ageMin >= 60) && typeof window.s2gAgo === 'function' ? window.s2gAgo(at) : '');
        } else if (wxOff) {
            setPillAge('');
            wb.setAttribute('aria-label', 'Weather, offline, no reading. Opens forecast');
            wb.removeAttribute('aria-busy');
            $('v6InfoWeatherIcon').className = 'fa-solid fa-cloud';
        } else {
            setPillAge('');
            wb.setAttribute('aria-label', 'Weather, no reading yet. Opens forecast');
            wb.setAttribute('aria-busy', 'true');
        }
        const wi = ww && ww.querySelector('i');
        if (wi && temp !== null) {
            const faCls = Array.from(wi.classList).filter(c => /^fa-/.test(c) && c !== 'fa-solid').join(' ');
            $('v6InfoWeatherIcon').className = 'fa-solid ' + (faCls || 'fa-cloud');
        }
        const fx = (($('mapCurrencyRateA') || {}).textContent || '').trim();
        const hasRate = !!fx && !/^exchange$/i.test(fx);
        $('v6InfoCurrencyText').textContent = hasRate ? fx : 'Currency';
        $('v6InfoCurrency').setAttribute('aria-label', hasRate ? `Currency, ${fx.replace(/\s*=\s*/, ' is ')}. Opens converter` : 'Currency, no rate yet. Opens converter');
        syncLayerNet();
    }
    // UX-B-16 parked piece (batch 50): the visible age part of the weather pill ("· 3 h ago"), aria-hidden because the
    // button's name already says "Updated 3 h ago" / "Offline · updated 3 h ago".
    function setPillAge(txt) {
        const wb = $('v6InfoWeather'); if (!wb) return;
        let s = $('v6InfoWeatherAge');
        if (!txt) { if (s) s.remove(); wb.classList.remove('is-stale'); return; }
        if (!s) { s = document.createElement('span'); s.id = 'v6InfoWeatherAge'; s.className = 'v6-info-age'; s.setAttribute('aria-hidden', 'true'); wb.appendChild(s); }
        s.textContent = '· ' + txt;
        wb.classList.add('is-stale');
    }

    // UX-B-16 parked piece (batch 50, 24 Dec 2026): offline, the map styles you are not on say "Needs internet".
    // Before: Terrain / Satellite (never cached, no tile caching by decision, batch 23) could be picked offline and
    // left a blank map. Now: offline, every style except the current one shows "Needs internet" under its name and is
    // disabled-with-reason (aria-disabled, stays focusable); a tap keeps the current style and says why (warn toast).
    function syncLayerNet() {
        const off = navigator.onLine === false;
        document.querySelectorAll('#mapLayerStyleDropdownDeck .v6-layer-opt').forEach(b => {
            const need = off && !b.classList.contains('is-on');
            let sub = b.querySelector('.v6-layer-net');
            if (need && !sub) {
                sub = document.createElement('span'); sub.className = 'v6-layer-net'; sub.textContent = 'Needs internet';
                const nm = b.querySelector('.v6-layer-name'); if (nm) nm.appendChild(sub); else b.appendChild(sub);
            } else if (!need && sub) sub.remove();
            if (need) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
        });
    }
    // ════════════════════════════════════════════════════════════════════
    //  UX-D-29 (batch 50, 24 Dec 2026): Red light (night-vision display) for the sky screens
    //  Before: no way to protect dark adaptation; every sky surface used white-ish text, a violet accent and a bright map.
    //  Now: a "Red light" switch (Tonight's sky and the sky overlay sheet; one setting, s2g_red_light) turns the screen
    //  red-on-black while a sky surface is showing — Tonight's sky, the Stargazing planner, or the map with the sky
    //  overlay on — and only then. One SVG colour matrix on <html> (root: no containing-block side effects) maps every
    //  pixel to red = luminance × 2.2 − 0.1 with green = blue = 0, so text (#a3abbb and up) is full red (5.3:1 on
    //  black) and nothing has a green/blue channel. Increase Contrast uses a steeper curve (×3 − 0.15). A "Red light ·
    //  Turn off" pill stays on screen the whole time, so the mode is visible and one tap away from off.
    //  Note: the iOS status bar can't be tinted by a web app.
    // ════════════════════════════════════════════════════════════════════
    const RED_KEY = 's2g_red_light';
    function redPref() { try { return localStorage.getItem(RED_KEY) === '1'; } catch (_) { return false; } }
    function shown(el) { return !!el && !el.classList.contains('hidden') && getComputedStyle(el).display !== 'none'; }
    function skySurfaceOpen() {
        const b = document.body;
        if (b.classList.contains('v6-sky-on') && b.classList.contains('v6-tab-map')) return true;
        if (shown($('sgPlannerPanel'))) return true;
        return shown($('weatherDrawerOverlay')) && shown($('sgPanel'));
    }
    function syncRed() {
        const pref = redPref(), on = pref && skySurfaceOpen();
        document.documentElement.classList.toggle('s2g-red', on);
        document.querySelectorAll('.s2g-red-switch').forEach(s => s.setAttribute('aria-checked', String(pref)));
        const pill = $('s2gRedPill'); if (pill) pill.hidden = !on;
    }
    window.s2gToggleRedLight = function (force) {
        const v = typeof force === 'boolean' ? force : !redPref();
        try { localStorage.setItem(RED_KEY, v ? '1' : '0'); } catch (_) {}
        syncRed();
        const live = $('s2gRedLive'); if (live) live.textContent = v ? 'Red light on' : 'Red light off';
    };
    function initRedLight() {
        if ($('s2gRedFilters')) return;
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.id = 's2gRedFilters'; svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
        svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
        const lum = '0.2126 0.7152 0.0722 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0';
        svg.innerHTML =
            `<filter id="s2gRedFilter" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${lum}"/><feComponentTransfer><feFuncR type="linear" slope="2.2" intercept="-0.1"/></feComponentTransfer></filter>` +
            `<filter id="s2gRedFilterHC" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${lum}"/><feComponentTransfer><feFuncR type="linear" slope="3" intercept="-0.15"/></feComponentTransfer></filter>`;
        document.body.appendChild(svg);
        const pill = document.createElement('button');
        pill.id = 's2gRedPill'; pill.type = 'button'; pill.className = 's2g-red-pill'; pill.hidden = true;
        pill.innerHTML = '<i class="fa-solid fa-eye" aria-hidden="true"></i> Red light <span class="s2g-red-off">Turn off</span>';
        pill.setAttribute('aria-label', 'Red light is on. Turn off');
        pill.addEventListener('click', () => window.s2gToggleRedLight(false));
        document.body.appendChild(pill);
        const live = document.createElement('div'); live.id = 's2gRedLive'; live.className = 'sr-only'; live.setAttribute('role', 'status'); live.setAttribute('aria-live', 'polite');
        document.body.appendChild(live);
        const mo = new MutationObserver(syncRed);
        mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
        ['sgPlannerPanel', 'weatherDrawerOverlay', 'sgPanel'].forEach(id => { const el = $(id); if (el) mo.observe(el, { attributes: true, attributeFilter: ['class', 'style'] }); });
        syncRed();
    }
    window.s2gSyncRedLight = syncRed;

    function initLayerNet() {
        const deck = $('mapLayerStyleDropdownDeck');
        if (!deck || deck.dataset.b16) return;
        deck.dataset.b16 = '1';
        deck.addEventListener('click', e => {
            const b = e.target.closest('.v6-layer-opt[aria-disabled="true"]');
            if (!b) return;
            e.preventDefault(); e.stopPropagation();
            const name = ((b.querySelector('.v6-layer-name') || {}).firstChild || {}).textContent || 'This style';
            const cur = deck.querySelector('.v6-layer-opt.is-on .v6-layer-name');
            const curName = cur && cur.firstChild ? cur.firstChild.textContent.trim() : 'the current style';
            const msg = `${name.trim()} needs internet. The map stays on ${curName} until you're back online.`;
            if (typeof window.v6Notify === 'function') window.v6Notify('warn', msg);
        }, true);
        window.addEventListener('online', () => { syncLayerNet(); refreshInfoPill(); });
        window.addEventListener('offline', () => { syncLayerNet(); refreshInfoPill(); });
        const lb = $('v6LayersBtn'); if (lb) lb.addEventListener('click', syncLayerNet, true);
        setInterval(() => { try { refreshInfoPill(); } catch (_) {} }, 60000);   // the pill's "3 h ago" stays true
        syncLayerNet();
    }

    // ════════════════════════════════════════════════════════════════════
    //  5. SPOTS IN VIEW — pill + sheet
    // ════════════════════════════════════════════════════════════════════
    function spotsInView() {
        const m = read.map();
        if (!m || !has('getFilteredDatasetRows') || !has('_resolveSpotCoords')) return [];
        const b = m.getBounds();
        const out = [];
        let rows = [];
        try { rows = getFilteredDatasetRows() || []; } catch (_) {}
        rows.forEach(s => {
            const c = _resolveSpotCoords(s);
            if (c && b.contains([c.lat, c.lon])) out.push({ spot: s, lat: c.lat, lon: c.lon });
        });
        return out;
    }
    function distKm(a, b) {
        const R = 6371, toR = d => d * Math.PI / 180;
        const dLa = toR(b[0] - a[0]), dLo = toR(b[1] - a[1]);
        const h = Math.sin(dLa / 2) ** 2 + Math.cos(toR(a[0])) * Math.cos(toR(b[0])) * Math.sin(dLo / 2) ** 2;
        return 2 * R * Math.asin(Math.sqrt(h));
    }
    function fmtDist(km) { return s2gFmtDistance(km * 1000); }   // UX-B-37 (batch 16): one formatter (aap.js)

    let _pillTimer = null;
    function refreshSpotsPill() {
        clearTimeout(_pillTimer);
        _pillTimer = setTimeout(() => {
            const n = spotsInView().length;
            const pill = $('v6SpotsPill');
            // UX-C-20 (batch 7): filters hide every spot → say so on the map and offer the way out.
            let total = 0, filtered = 0;
            try { total = (travelSpots || []).length; filtered = has('getFilteredDatasetRows') ? getFilteredDatasetRows().length : 1; } catch (_) {}
            const filtersOn = has('v6ActiveFilterCount') ? v6ActiveFilterCount() : 0;
            const emptyMode = total > 0 && filtered === 0 && filtersOn > 0;
            // UX-0-16 (batch 38, 23 Dec 2026): first run / first-save win runs before the filtered-empty early return,
            // so a first spot outside the current filters still shows the win
            if ($('v6FirstRun') && typeof window.s2gFirstRunUpdate === 'function')
                window.s2gFirstRunUpdate(total, !!(window.s2gSpotsSync && window.s2gSpotsSync.state === 'ok'));
            pill.classList.toggle('is-empty', emptyMode);
            if (emptyMode) {
                const info = has('v6EmptyInfo') ? v6EmptyInfo() : { names: [], doneOnly: 0 };
                pill.dataset.mode = info.doneOnly ? 'done' : 'clear';
                $('v6SpotsPillText').textContent = info.doneOnly ? `All matching spots are visited · Show them` : 'No spots match · Clear filters';
                pill.setAttribute('aria-label', info.doneOnly ? 'All matching spots are visited. Show visited spots'
                    : `No spots match${info.names.length ? ' ' + info.names.join(', ') : ''}. Clear filters`);
                pill.classList.remove('hidden');
                return;
            }
            // UX-B-32 (batch 15, 21 Dec 2026): empty map states with one action each.
            // Before: 0 saved spots → nothing at all on the map; spots saved but none in view → the pill hid.
            // Now: 0 saved spots (load finished, never while loading) → first-run card "No saved spots yet · Add a spot";
            // spots saved but none in view → pill "0 spots here · Show all" fits the map to them.
            const loaded = !!(window.s2gSpotsSync && window.s2gSpotsSync.state === 'ok');
            const firstRun = total === 0 && loaded;
            const fr = $('v6FirstRun');
            // UX-0-16 (batch 38, 23 Dec 2026): first-run orientation, dismissal and the first-save win live in s2gFirstRunUpdate
            if (fr && typeof window.s2gFirstRunUpdate !== 'function') {
                const wasHidden = fr.classList.contains('hidden');
                fr.classList.toggle('hidden', !firstRun);
                if (firstRun && wasHidden) { fr.classList.remove('is-in'); void fr.offsetWidth; fr.classList.add('is-in'); }
            }
            if (total === 0) { pill.classList.add('hidden'); pill.dataset.mode = 'list'; return; }
            if (n === 0 && filtered > 0) {
                pill.dataset.mode = 'fit';
                pill.setAttribute('aria-label', 'No spots in view. Show all spots on the map');
                $('v6SpotsPillText').textContent = '0 spots here · Show all';
                pill.classList.remove('hidden');
                return;
            }
            pill.dataset.mode = 'list';
            // UX-C-36 (batch 53, 24 Dec 2026): when filters (e.g. from last time) hide spots, the pill also says how many
            // the filters show. Before: "12 spots here" only. Now: "12 spots here · 40 of 683" (spoken in full).
            const base = n === 1 ? '1 spot here' : `${n} spots here`;
            const cut = filtersOn > 0 && total > 0 && filtered < total;
            $('v6SpotsPillText').textContent = cut ? `${base} · ${filtered} of ${total}` : base;
            pill.classList.toggle('is-filtered', cut);
            pill.setAttribute('aria-label', cut ? `List ${base.replace(' here', ' in view')}. Filters show ${filtered} of ${total} spots`
                : 'List spots in view');
            pill.classList.toggle('hidden', n === 0);
        }, 120);
    }
    // UX-B-32 (batch 15): fit the map to every spot the current filters show (the pill's "Show all").
    function fitAllSpots() {
        const m = read.map(); if (!m || !has('getFilteredDatasetRows') || !has('_resolveSpotCoords')) return;
        const pts = [];
        try { getFilteredDatasetRows().forEach(s => { const c = _resolveSpotCoords(s); if (c) pts.push([c.lat, c.lon]); }); } catch (_) {}
        if (!pts.length) return;
        try { isCameraLocked = false; if (has('syncCameraLockVisualUIState')) syncCameraLockVisualUIState(); } catch (_) {}
        const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (pts.length === 1) m.setView(pts[0], 16, { animate: !reduce });
        else m.fitBounds(L.latLngBounds(pts), { paddingTopLeft: [48, 150], paddingBottomRight: [48, 170], maxZoom: 16, animate: !reduce });
    }
    window.v6RefreshSpotsPill = () => refreshSpotsPill();   // batch 7: filters changed → empty pill may apply
    function isStarred(s) { return ['high', '🔥', 'must do', 'starred'].includes(String(s.priority || '').toLowerCase()); }

    // UX-B-27 (batch 15, 21 Dec 2026): opts.spots lists only those spots (a cluster that can't separate),
    // titled e.g. "3 spots here". Same sheet and rows as "N spots in view", no second list component.
    function openSpotsSheet(opts) {
        const subset = opts && Array.isArray(opts.spots) ? opts.spots : null;
        const items = subset
            ? subset.map(s => { const c = has('_resolveSpotCoords') ? _resolveSpotCoords(s) : null; return c ? { spot: s, lat: c.lat, lon: c.lon } : null; }).filter(Boolean)
            : spotsInView();
        const m = read.map();
        // Distance from you when you're inside the visible area, otherwise from the map centre
        const up = read.userPos();
        const origin = (up && m && m.getBounds().contains(up)) ? up
                     : (m ? [m.getCenter().lat, m.getCenter().lng] : null);
        items.forEach(it => { it.d = origin ? distKm(origin, [it.lat, it.lon]) : 0; });
        items.sort((a, b) => (isStarred(b.spot) - isStarred(a.spot)) || (a.d - b.d));

        // UX-B-28 (batch 26, 23 Dec 2026): the title and the list agree. Before: "390 spots in view" over a list
        // silently cut at 150 rows (items.slice(0, 150)); rows 151+ could not be reached. Now: rows render 50 at a
        // time (nearest first) and a "Show 50 more · 240 not shown" button at the end loads the next page; the
        // title stays the true count. pickSpot(i) still indexes the same sorted array.
        const title = (subset && opts.title) ? opts.title : `${items.length} ${items.length === 1 ? 'spot' : 'spots'} in view`;
        $('v6SpotsSheetTitle').textContent = title;
        const list = $('v6SpotsList');
        list._items = items; list._origin = origin; list._shown = 0;
        if (!items.length) {
            list.innerHTML = '<div class="v6-empty">No spots in this area. Zoom out or change filters.</div>';
        } else {
            list.innerHTML = '';
            renderSpotRows(list, SPOTS_PAGE);
        }
        list.scrollTop = 0;
        $('v6SpotsOverlay').classList.remove('hidden');
        requestAnimationFrame(() => $('v6SpotsSheet').classList.add('is-open'));
        if (has('closeFabMenuIfOpen')) closeFabMenuIfOpen();
        if (has('_setFabsVisible')) _setFabsVisible(false);
    }
    const SPOTS_PAGE = 50;
    function spotRowHtml(it, i, origin) {
        const s = it.spot;
        const cat = String(s.category || '').split(',')[0].trim();
        const done = String(s.status || '').toLowerCase().trim() === 'done';
        // UX-B-14 (batch 26): a visited row says "✓ Visited" instead of being washed out to 50 % opacity.
        return `<button class="v6-spot-row${done ? ' is-visited' : ''}" data-i="${i}">` +
            `<span class="v6-spot-ico"><i class="fa-solid ${catIcon(cat)}" aria-hidden="true"></i></span>` +
            `<span class="v6-spot-main"><span class="v6-spot-name">${esc(s.spot_name || 'Unnamed spot')}</span>` +
            `<span class="v6-spot-meta">${isStarred(s) ? '<i class="fa-solid fa-star v6-spot-star" aria-hidden="true"></i> ' : ''}${esc(cat || 'Spot')}${done ? ' · <i class="fa-solid fa-check" aria-hidden="true"></i> Visited' : ''}</span></span>` +
            (origin ? `<span class="v6-spot-dist">${fmtDist(it.d)}</span>` : '') +
            `</button>`;
    }
    // UX-B-28 (batch 26): append the next page of rows, then a "Show 50 more" button while rows remain.
    function renderSpotRows(list, n) {
        const items = list._items || [];
        const old = list.querySelector('.v6-spots-more'); if (old) old.remove();
        const from = list._shown || 0, to = Math.min(items.length, from + n);
        list.insertAdjacentHTML('beforeend', items.slice(from, to).map((it, k) => spotRowHtml(it, from + k, list._origin)).join(''));
        list._shown = to;
        const left = items.length - to;
        if (left > 0) {
            list.insertAdjacentHTML('beforeend', left > SPOTS_PAGE ? `<button type="button" class="v6-spots-more">Show ${SPOTS_PAGE} more <span>· ${left} not shown yet</span></button>` : `<button type="button" class="v6-spots-more">Show the last ${left}</button>`);
        }
        const st = $('v6SpotsStatus');
        if (st) st.textContent = left > 0 ? `Showing ${to} of ${items.length} spots` : (from > 0 ? `Showing all ${items.length} spots` : '');
        return from;
    }
    window.v6OpenSpotsList = (spots, title) => openSpotsSheet({ spots, title });   // UX-B-27 (batch 15)
    function closeSpotsSheet() {
        $('v6SpotsSheet').classList.remove('is-open');
        $('v6SpotsOverlay').classList.add('hidden');
        if (has('_setFabsVisible')) _setFabsVisible(true);
    }
    function pickSpot(i) {
        const list = $('v6SpotsList');
        const it = list._items && list._items[i];
        if (!it) return;
        closeSpotsSheet();
        const m = read.map();
        if (m) m.setView([it.lat, it.lon], Math.max(m.getZoom(), 16), { animate: true });
        setTimeout(() => {
            if (has('revealMapItemDetailTrayHUD')) revealMapItemDetailTrayHUD(it.spot, isStarred(it.spot));
        }, 380);
    }

    // ════════════════════════════════════════════════════════════════════
    //  6. TAB + FAB STATE on <body>
    // ════════════════════════════════════════════════════════════════════
    function syncBodyTab() {
        const t = read.tab();
        ['map', 'list', 'itinerary'].forEach(k => {
            document.body.classList.toggle('v6-tab-' + k, t === k);
            // UX-A-10: expose the selected tab to assistive tech, not by colour alone
            const b = document.getElementById('nav-tab-' + k);
            if (b) { if (t === k) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
        });
    }

    // Wrap a global function so the V6 UI refreshes after it runs
    function after(name, fn) {
        const orig = window[name];
        if (typeof orig !== 'function') return;   // wrappers chain, so several hooks can follow one function
        const wrapped = function () {
            const r = orig.apply(this, arguments);
            try { fn(); } catch (e) { console.warn('[V6]', name, e); }
            return r;
        };
        wrapped.__v6 = true;
        window[name] = wrapped;
    }

    function refreshAll() { syncBodyTab(); renderChips(); refreshAvatar(); refreshInfoPill(); refreshSpotsPill(); }

    // ════════════════════════════════════════════════════════════════════
    //  7. PROFILE SHEET — identity, inline rename, profile switcher, log out
    // ════════════════════════════════════════════════════════════════════
    function users() { try { return registeredUsersList || []; } catch (_) { return []; } }
    function renderProfile() {
        const name = read.user();
        $('v6ProfInitials').textContent = initials(name);
        $('v6ProfName').textContent = name || 'Guest';
        const list = $('v6ProfileList');
        // UX-A-07 (batch 55, 24 Dec 2026): profiles used on this phone only (was every server profile)
        const all = deviceUsers();
        if (name && !all.some(u => u.toLowerCase() === String(name).toLowerCase())) all.unshift(name);
        mountLookup($('v6ProfLookup'), 'v6ProfLookup', n => { toggleLookup($('v6ProfLookup'), false); switchTo(n); });
        list.innerHTML = all.length ? all.map(u => {
            const on = u === name;
            return `<button class="v6-row v6-prof-row${on ? ' is-on' : ''}" role="radio" aria-checked="${on}" data-user="${esc(u)}">` +
                   `<span class="v6-ava">${esc(initials(u))}</span>` +
                   `<span class="v6-row-main"><span class="v6-row-title">${esc(u)}</span>${on ? '<span class="v6-row-sub">Current profile</span>' : ''}</span>` +
                   (on ? '<i class="fa-solid fa-check v6-accent-ico" aria-hidden="true"></i>' : '') + `</button>`;
        }).join('') : '<div class="v6-empty" style="padding:16px">No other profiles yet.</div>';
    }
    function switchTo(user) {
        if (!user || user === read.user()) return;
        const sel = $('settingsSwitchUserDropdown');
        if (!sel || !has('switchUserSessionViaSettings')) return;
        if (![...sel.options].some(o => o.value === user)) sel.add(new Option(user, user));
        sel.value = user;
        switchUserSessionViaSettings();       // UX-A-23 (batch 25): switches at once with an Undo snackbar (was confirm + result modal)
    }
    window.v6ToggleRename = function (force) {
        const panel = $('v6RenamePanel');
        const open = typeof force === 'boolean' ? force : panel.classList.contains('hidden');
        panel.classList.toggle('hidden', !open);
        $('v6RenameToggle').setAttribute('aria-expanded', String(open));
        if (open) { setTimeout(() => $('settingsRenameField').focus(), 50); }
        else if (has('resetProfileRenameValidationUI')) resetProfileRenameValidationUI();
    };
    window.v6Logout = function () {
        if (!has('clearDeviceSessionAndLogout')) return;
        clearDeviceSessionAndLogout();
        // Cancelling the confirm should return to Profile (it used to live in Settings)
        try { _sConfirmCancelCb = () => toggleProfileDrawer(true); } catch (_) {}
    };

    // ════════════════════════════════════════════════════════════════════
    //  8. ROUTE ON MAP SHEET — the Route Planner, opened from the + menu (UX-B-05, batch 15: was "Directions")
    // ════════════════════════════════════════════════════════════════════
    window.v6OpenRouteSheet = function () {
        if (window.s2gMetrics) window.s2gMetrics.count('route_sheet_open');   // UX-B-05 Measure (batch 55)
        if (has('rteFillSpotPicker')) rteFillSpotPicker();   // UX-B-05 (batch 15): saved-spot picker ready before the first tap
        if (has('rteOnInputChange')) rteOnInputChange();     // UX-B-31 (batch 16): offline → button disabled with "Routes need a connection"
        if (read.tab() !== 'map' && has('switchMasterMenuDashboardTab')) switchMasterMenuDashboardTab('map');
        $('v6RouteOverlay').classList.remove('hidden');
        requestAnimationFrame(() => $('v6RouteSheet').classList.add('is-open'));
        if (has('_setFabsVisible')) _setFabsVisible(false);
        if (has('rteOnInputChange')) rteOnInputChange();
    };
    function closeRouteSheet() {
        $('v6RouteSheet').classList.remove('is-open');
        $('v6RouteOverlay').classList.add('hidden');
        if (has('_setFabsVisible')) _setFabsVisible(true);
    }
    window.v6Sync = function () { runSync({ source: 'manual' }); };
    // UX-A-37 (batch 14, 21 Dec 2026): Settings › Privacy and data (static sheet over Settings; Back / Escape /
    // backdrop close it via back_v6.js, focus returns to the Settings row)
    let _privOpener = null;
    // UX-0-19 (batch 55, 24 Dec 2026): "Usage counts on this phone" — read-only list of s2gMetrics + journey times,
    // with Clear (Undo). Plain words; unknown ids are shown as-is. Nothing here is sent anywhere.
    const METRIC_LABELS = {
        undo_shown: 'Undo offered', undo_tapped: 'Undo tapped',
        msg_confirm: 'Confirmations shown', msg_info: 'Info messages shown', msg_warn: 'Warnings shown', msg_error: 'Errors shown',
        cd_chip_taps: 'Currency: “Convert to local” taps', cd_picker_opens: 'Currency: list opened',
        wx_cold_fail: 'Weather: couldn’t load on open', wx_retry_ok: 'Weather: loaded after Try again',
        ai_search_run: 'AI searches', ai_search_fail_shown: 'AI search: fallback or error shown', ai_retry_tap: 'AI search: Retry tapped', ai_retry_ok: 'AI search: worked after Retry',
        search_replace: 'Search replaced an earlier one', search_keep_both: 'Search: Keep both tapped',
        route_sheet_open: 'Route on map opened', sky_share: 'Tonight’s sky shared',
        profile_lookup: '“Use another profile” searches', profile_rename_ok: 'Profile renamed', profile_rename_fail: 'Profile rename failed'
    };
    function renderMetrics() {
        const host = $('v6Metrics'); if (!host || !window.s2gMetrics) return;
        const s = window.s2gMetrics.snapshot();
        const d = ts => ts ? new Date(ts).toLocaleString(typeof s2gUiLocale === 'function' ? s2gUiLocale() : undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
        const span = (a, b) => (a && b && b >= a) ? (b - a < 3600000 ? Math.round((b - a) / 60000) + ' min' : b - a < 172800000 ? Math.round((b - a) / 3600000) + ' h' : Math.round((b - a) / 86400000) + ' days') : '—';
        const j = s.journey, rows = Object.keys(s.counts).sort();
        host.innerHTML =
            '<p style="margin:0">Counts of a few actions, kept on this phone for this profile so the app can be improved in testing. No places, words you type or locations. Nothing is sent.</p>' +
            '<dl>' +
            `<dt>First opened</dt><dd>${esc(d(j.first_open))}</dd>` +
            `<dt>Time to first spot</dt><dd>${esc(span(j.first_open, j.first_spot))}</dd>` +
            `<dt>Time to first trip</dt><dd>${esc(span(j.first_open, j.first_trip))}</dd>` +
            rows.map(k => `<dt>${esc(METRIC_LABELS[k] || k.replace(/_/g, ' '))}</dt><dd>${s.counts[k]}</dd>`).join('') +
            '</dl>' +
            (rows.length ? '' : '<p style="margin:0 0 8px">No actions counted yet.</p>') +
            `<button type="button" class="v6-btn v6-btn-ghost v6-btn-block" id="v6MetricsClear"${rows.length ? '' : ' disabled'}>Clear usage counts</button>`;
        const c = $('v6MetricsClear');
        if (c) c.onclick = () => {
            const raw = window.s2gMetrics.raw();
            window.s2gMetrics.clear(); renderMetrics();
            const back = () => { window.s2gMetrics.restore(undefined, raw); renderMetrics(); };
            if (window.s2gUndo) window.s2gUndo.push({ label: 'Usage counts cleared', undo: back }); else toast('Usage counts cleared', 3000, 'ok');
        };
    }
    window.v6RenderMetrics = renderMetrics;
    window.v6OpenPrivacy = function () {
        try { renderMetrics(); } catch (e) { console.warn('[metrics]', e); }
        _privOpener = document.activeElement;
        $('v6PrivacyOverlay').classList.remove('hidden');
        requestAnimationFrame(() => { $('v6PrivacySheet').classList.add('is-open'); setTimeout(() => { const c = $('v6PrivacyClose'); if (c) try { c.focus({ preventScroll: true }); } catch (_) {} }, 60); });
    };
    window.v6ClosePrivacy = function () {
        $('v6PrivacySheet').classList.remove('is-open');
        $('v6PrivacyOverlay').classList.add('hidden');
        if (_privOpener && _privOpener.isConnected) try { _privOpener.focus({ preventScroll: true }); } catch (_) {}
        _privOpener = null;
    };
    window.v6RefreshAvatar = () => refreshAvatar();   // UX-A-27/28 (batch 14): map.js and itin_tab_v6.js call this when state changes

    // Sentence-case dialog titles / buttons set by aap.js ("Switch User" → "Switch user")
    function sentence(el) {
        if (!el) return;
        const t = el.textContent.trim();
        if (!t || /[a-z]/.test(t) === false) return;
        el.textContent = t.charAt(0).toUpperCase() + t.slice(1).replace(/\b([A-Z])([a-z]+)/g, (m, a, b) => a.toLowerCase() + b);
    }

    // ════════════════════════════════════════════════════════════════════
    //  9. WEATHER · SKY OVERLAY · CURRENCY
    // ════════════════════════════════════════════════════════════════════
    function skyOn() { try { return !!_sgHeatmapOn; } catch (_) { return false; } }

    // "Show sky overlay on map" — turns it on if needed, closes the sheet, shows the map
    window.v6ShowSkyOnMap = function () {
        if (!skyOn() && has('sgToggleHeatmap')) sgToggleHeatmap();     // also closes the sheet now
        if (has('closeWeatherDrawer')) closeWeatherDrawer();
        if (read.tab() !== 'map' && has('switchMasterMenuDashboardTab')) switchMasterMenuDashboardTab('map');
        // Move the map to the place the overlay describes (trip city or you)
        const m = read.map();
        const pt = has('getPlaceTarget') ? getPlaceTarget() : null;
        if (m && pt) setTimeout(() => m.flyTo([pt.lat, pt.lon], Math.min(m.getZoom(), 9), { duration: 0.8 }), 120);
        syncSky();
    };

    function syncSky() {
        const on = skyOn();
        document.body.classList.toggle('v6-sky-on', on);
        const t = $('sgHeatmapToggle'); if (t) t.setAttribute('aria-pressed', String(on));
        const cta = $('v6SkyCtaText'); if (cta) cta.textContent = on ? 'View sky overlay on map' : 'Show sky overlay on map';
        const dark = (($('sgDarknessStatus') || {}).textContent || '').trim();
        const day = on && /day/i.test(dark);
        document.body.classList.toggle('v6-sky-day', day);
        const note = $('v6SkyNote');
        if (note) note.textContent = day ? 'Daylight now – scores apply after dark' : '';
    }

    // Turn the tall left legend into a compact bar with title + close
    function buildSkyBar() {
        const pill = $('sgHeatLegendPill');
        if (!pill || pill.dataset.v6) return;
        pill.dataset.v6 = '1';
        const head = document.createElement('div');
        head.className = 'v6-skybar-head';
        // UX-B-17 parked piece (batch 50, 24 Dec 2026): no button inside a button.
        // Before: the whole pill was role="button" tabindex=0 ("Sky overlay settings") with the ✕ button nested inside it,
        // so a screen reader met a button in a button and Enter on the ✕ could open the sheet.
        // Now: the pill is a labelled group; it holds two sibling 44 px buttons — "Sky overlay settings" (title + sliders
        // icon) and "Turn off sky overlay" (✕). A tap on the bar itself still opens the settings (pointer convenience only).
        head.innerHTML = '<button type="button" class="v6-skybar-open" aria-label="Sky overlay settings" aria-haspopup="dialog">' +
                         '<i class="fa-solid fa-star" aria-hidden="true"></i> <span>Sky overlay</span> <i class="fa-solid fa-sliders v6-skybar-sl" aria-hidden="true"></i></button>' +
                         '<span id="v6SkyNote" class="v6-skybar-note"></span>' +
                         '<button type="button" class="v6-skybar-x" aria-label="Turn off sky overlay"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>';
        pill.firstElementChild.prepend(head);
        head.querySelector('.v6-skybar-open').addEventListener('click', e => {
            e.stopPropagation();
            if (has('sgOpenHeatmapControls')) sgOpenHeatmapControls();
        });
        head.querySelector('.v6-skybar-x').addEventListener('click', e => {
            e.stopPropagation();
            if (has('sgTurnOffHeatmap')) sgTurnOffHeatmap(); else if (skyOn() && has('sgToggleHeatmap')) sgToggleHeatmap();
            setTimeout(syncSky, 50);
        });
        pill.removeAttribute('tabindex');
        pill.removeAttribute('onkeydown');
        pill.setAttribute('role', 'group');
        pill.setAttribute('aria-label', 'Sky overlay');
    }

    // ════════════════════════════════════════════════════════════════════
    //  UX-B-39 (batch 50, 24 Dec 2026): one overlay layout for the map
    //  Before: the day bar, sky legend, sky spot HUD and snackbar each had their own fixed `bottom` (92 / 160 / 76 /
    //  96 px…), so turning on two of them made them sit on top of each other (measured at 390×780: day bar × HUD
    //  302×47 px, snackbar × day bar 302×58, HUD × + button 48×43). Now three slots:
    //   • top-left info  — info pill, then the route HUD 8 px under it (top-lane, CSS + this function);
    //   • top-right rail — layers / fit / recenter (unchanged);
    //   • bottom lane    — stacked from the tab bar up, in priority order, 8 px apart, never overlapping:
    //       sky spot HUD (full width, sits on the tab bar) → day bar → sky legend → spots pill / first-run card,
    //     and the snackbar goes above the whole lane (filter_v6.js placeSnack reads s2gOverlayLaneTop()).
    //  When another bottom overlay is showing, the sky legend collapses to its title row + bar (`is-compact`).
    //  The left column (+ button, its satellites, holiday button) starts above the HUD via --s2g-lane-base.
    // ════════════════════════════════════════════════════════════════════
    const LANE = ['sgSpotHUD', 'v6DayBar', 'sgHeatLegendPill', 'v6SpotsPill', 'v6FirstRun'];
    let _laneTop = null, _laneRaf = 0;
    function laneVisible(el) {
        if (!el || el.classList.contains('hidden') || _yielded.has(el.id)) return false;   // UX-B-39 (batch 60): stepped aside for the snackbar
        const cs = getComputedStyle(el);
        return cs.display !== 'none' && cs.visibility !== 'hidden' && el.getBoundingClientRect().height > 1;
    }
    // UX-B-39 (batch 60, 24 Dec 2026): on a short screen (360×640) with every layer on (day bar + route + sky legend + sky
    // spot HUD) a snackbar above the lane landed on the route HUD and the recenter button (2,227 px², the one overlap
    // left in 14 combinations). Now: while a snackbar shows and doesn't fit between the top band and the lane, the
    // passive lane items step aside one by one (spots pill → first-run card → sky legend; `s2g-yield`, faded, not
    // removed) and come back when the snackbar goes.
    const YIELD = ['v6SpotsPill', 'v6FirstRun', 'sgHeatLegendPill'];
    const TOPBAND = ['v6InfoPill', 'rteInfoHUD', 'v6LayersBtn', 'shortcutMagnifyingButton', 'hardwareCompassRecenterButtonNode'];
    const _yielded = new Set();
    function layoutOverlays() {
        _yielded.clear();
        layoutOnce();
        const sn = $('v6Snack');
        if (sn && !sn.__s2gLaneObs) { sn.__s2gLaneObs = true; new MutationObserver(queueLayout).observe(sn, { attributes: true, attributeFilter: ['class'] }); }   // yielded items return when the snackbar goes (the snackbar is created lazily)
        if (document.body.classList.contains('v6-tab-map') && sn && sn.classList.contains('is-on') && _laneTop != null) {
            const snH = sn.getBoundingClientRect().height || 64;
            const band = Math.max(0, ...TOPBAND.map(id => $(id)).filter(laneVisible).map(el => el.getBoundingClientRect().bottom));
            for (const id of YIELD) {
                if (_laneTop == null || _laneTop - 8 - snH >= band + 8) break;
                const el = $(id); if (!el || !laneVisible(el)) continue;
                _yielded.add(id);
                layoutOnce();
            }
        }
        // apply only changes (the lane MutationObserver would otherwise re-run this every frame)
        YIELD.forEach(id => { const el = $(id); if (el && el.classList.contains('s2g-yield') !== _yielded.has(id)) el.classList.toggle('s2g-yield', _yielded.has(id)); });
        if (_yielded.size && sn && sn.classList.contains('is-on') && typeof window.s2gPlaceSnack === 'function') window.s2gPlaceSnack(sn);
    }
    function layoutOnce() {
        _laneRaf = 0;
        const body = document.body;
        const nav = $('masterGlobalNavigationBarDeck');
        const vh = window.innerHeight;
        const navR = nav && getComputedStyle(nav).display !== 'none' ? nav.getBoundingClientRect() : null;
        const navH = navR && navR.height ? Math.max(0, vh - navR.top) : 0;
        const onMap = body.classList.contains('v6-tab-map');
        const els = LANE.map(id => $(id));
        els.forEach(el => { if (el) el.style.removeProperty('bottom'); });
        const leg = $('sgHeatLegendPill');
        const vis = els.filter(laneVisible);
        if (leg) leg.classList.toggle('is-compact', vis.length > 1 && vis.includes(leg) && vis.some(e => e.id === 'sgSpotHUD' || e.id === 'v6DayBar'));
        if (!onMap) { body.style.removeProperty('--s2g-lane-base'); _laneTop = null; return; }
        let bottom = navH + 16;           // first floating item keeps the old 16 px gap above the tab bar
        let base = navH;                  // left column (+ button) base
        let top = vh - navH;
        // short landscape: the day bar and the sky legend share one row (left / right half, CSS) instead of stacking
        const pair = vh <= 500 && window.innerWidth > vh && vis.some(e => e.id === 'v6DayBar') && vis.includes(leg);
        body.classList.toggle('s2g-lane-pair', pair);
        let rowBottom = null;
        vis.forEach(el => {
            if (pair && el === leg && rowBottom != null) {   // same row as the day bar
                el.style.setProperty('bottom', rowBottom + 'px', 'important');
                const h = el.getBoundingClientRect().height, dh = $('v6DayBar').getBoundingClientRect().height;
                if (h > dh) { top = vh - rowBottom - h; bottom = rowBottom + h + 8; }
                return;
            }
            if (pair && el.id === 'v6DayBar') rowBottom = bottom;
            if (el.id === 'sgSpotHUD') {  // full-width bar: sits on the tab bar, everything else moves above it
                el.style.setProperty('bottom', navH + 'px', 'important');
                const h = el.getBoundingClientRect().height;
                top = vh - navH - h; base = navH + h; bottom = base + 8;
                return;
            }
            el.style.setProperty('bottom', bottom + 'px', 'important');
            const h = el.getBoundingClientRect().height;
            top = vh - bottom - h;
            bottom = bottom + h + 8;
        });
        body.style.setProperty('--s2g-lane-base', base + 'px');
        // the left column (+ button, holiday button) counts too, so the snackbar never covers the + button
        ['globalFloatingActionPlusButton', 'holidayNotifierWrapper'].forEach(id => {
            const el = $(id);
            if (el && laneVisible(el) && +getComputedStyle(el).opacity > 0.05) top = Math.min(top, el.getBoundingClientRect().top);
        });
        _laneTop = top < vh - navH ? top : null;
        // the snackbar sits above the lane (filter_v6.js placeSnack)
        const sn = $('v6Snack'); if (sn && sn.classList.contains('is-on') && typeof window.s2gPlaceSnack === 'function') window.s2gPlaceSnack(sn);
        if (typeof window.s2gPlaceToast === 'function') window.s2gPlaceToast();   // UX-0-15 (batch 59): the toast shares the bottom slot
    }
    function queueLayout() { if (!_laneRaf) _laneRaf = requestAnimationFrame(layoutOverlays); }
    // px from the top of the viewport where the bottom lane starts (null when nothing floats over the map)
    window.s2gOverlayLaneTop = () => { if (_laneRaf) { cancelAnimationFrame(_laneRaf); layoutOverlays(); } return _laneTop; };
    window.s2gLayoutOverlays = layoutOverlays;
    function initOverlayLayout() {
        const mo = new MutationObserver(queueLayout);
        LANE.forEach(id => { const el = $(id); if (el) mo.observe(el, { attributes: true, attributeFilter: ['class', 'hidden'], childList: true, subtree: true }); });
        new MutationObserver(queueLayout).observe(document.body, { attributes: true, attributeFilter: ['class'] });
        window.addEventListener('resize', queueLayout);
        queueLayout();
    }

    // Quick-amount chips show the "you pay" currency symbol (€10, €50 …)
    function syncQuickAmounts() {
        const sym = (($('cdConvFromSymbol') || {}).textContent || '').trim();
        const code = (($('cdConvFromCode') || {}).textContent || '').trim();
        document.querySelectorAll('#v6QuickAmounts button').forEach(b => {
            const n = b.getAttribute('onclick').match(/\((\d+)\)/);
            if (!n) return;
            // UX-D-36 (batch 10): same Intl formatter as the result (symbol position per locale)
            b.textContent = (code && typeof window._cdFmtMoney === 'function')
                ? window._cdFmtMoney(Number(n[1]), code, { whole: true })
                : sym + Number(n[1]).toLocaleString();
        });
    }

    // ════════════════════════════════════════════════════════════════════
    //  10. LANDING — one-tap profile list + create profile
    // ════════════════════════════════════════════════════════════════════
    // UX-A-07 (batch 55, 24 Dec 2026): the landing lists only profiles used on this phone (s2gDeviceProfiles, most
    // recent first) plus "Use another profile" (type the exact name; one get_users check; only the match is shown).
    // Before: "Continue as" listed every profile on the server (4 names here) to anyone with the link, one tap to open.
    // The server list no longer drives this section, so there is no loading skeleton or "couldn't load" state here.
    function deviceUsers() { try { return typeof window.s2gDeviceProfiles === 'function' ? window.s2gDeviceProfiles() : []; } catch (_) { return []; } }
    // One lookup panel used by the landing and by Profile › Switch profile. onPick(name) signs in / switches.
    function mountLookup(host, idp, onPick) {
        if (!host || host.dataset.built) return;
        host.dataset.built = '1';
        host.innerHTML =
            `<label for="${idp}In" class="v6-row-sub">Exact profile name</label>` +
            `<input type="text" id="${idp}In" class="v6-input" maxlength="30" autocomplete="off" autocapitalize="words" enterkeyhint="search" aria-describedby="${idp}Msg">` +
            `<div id="${idp}Msg" class="v6-field-msg v6-lookup-msg" role="status" aria-live="polite"></div>` +
            `<div class="v6-btn-row"><button type="button" class="v6-btn v6-btn-ghost" data-l="cancel">Cancel</button>` +
            `<button type="button" class="v6-btn v6-btn-primary" data-l="find">Find profile</button></div>`;
        const inp = host.querySelector('input'), msg = host.querySelector('.v6-lookup-msg'), find = host.querySelector('[data-l="find"]');
        const row = host.querySelector(':scope > .v6-btn-row');
        const say = (html, tone, found) => { msg.innerHTML = html; msg.className = 'v6-field-msg v6-lookup-msg' + (tone ? ' v6-' + tone : ''); row.hidden = !!found; };
        const run = async () => {
            const v = inp.value.trim();
            if (!v) { say('Type the profile name exactly as it was created.', 'warn'); inp.focus(); return; }
            if (typeof s2gBusy === 'function') s2gBusy(find, true); else find.disabled = true;
            say('<span class="sr-only">Checking…</span>');
            if (window.s2gMetrics) window.s2gMetrics.count('profile_lookup');
            const r = await window.s2gLookupProfile(v);
            if (typeof s2gBusy === 'function') s2gBusy(find, false); else find.disabled = false;
            if (r.state === 'found') {
                say(`<span>“${esc(r.name)}” found. Sign in as ${esc(r.name)}?</span>` +
                    `<span class="v6-btn-row" style="margin-top:8px"><button type="button" class="v6-btn v6-btn-ghost" data-l="other">Different name</button>` +
                    `<button type="button" class="v6-btn v6-btn-primary" data-l="go">Sign in</button></span>`, '', true);
                msg.querySelector('[data-l="go"]').onclick = () => onPick(r.name);
                msg.querySelector('[data-l="other"]').onclick = () => { inp.value = ''; say(''); inp.focus(); };
                setTimeout(() => { const g = msg.querySelector('[data-l="go"]'); if (g) g.focus(); }, 30);
            } else if (r.state === 'none') say(`No profile is called “${esc(v)}”. Check the spelling, or create a new profile.`, 'warn');
            else if (r.state === 'offline') say('You’re offline. Connect to find another profile. Profiles on this phone still work.', 'warn');
            else say('Couldn’t check that name right now. Check your connection and try again.', 'bad');
        };
        find.onclick = run;
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); run(); } });
        host.querySelector('[data-l="cancel"]').onclick = () => toggleLookup(host, false);
    }
    function toggleLookup(host, open) {
        if (!host) return;
        host.classList.toggle('hidden', !open);
        const btn = document.querySelector(`[aria-controls="${host.id}"]`);
        if (btn) btn.setAttribute('aria-expanded', String(open));
        if (open) setTimeout(() => { const i = host.querySelector('input'); if (i) i.focus(); }, 40);
        else { const i = host.querySelector('input'); if (i) i.value = ''; const m = host.querySelector('.v6-lookup-msg'); if (m) { m.innerHTML = ''; m.className = 'v6-field-msg v6-lookup-msg'; } if (btn) btn.focus(); }
    }
    window.v6ToggleLookup = (id, open) => { const h = $(id); toggleLookup(h, typeof open === 'boolean' ? open : h.classList.contains('hidden')); };
    function landingSignIn(name) {
        const sel = $('user-dropdown-select');
        if (!sel || !name || !has('handleInitialLoginSubmit')) return;
        if (![...sel.options].some(o => o.value === name)) sel.add(new Option(name, name));
        sel.value = name;
        const inp = $('customUsernameInput'); if (inp) inp.value = '';
        handleInitialLoginSubmit();
    }
    window.v6LandingSignIn = landingSignIn;
    function renderLanding() {
        const list = $('v6LandingProfiles');
        if (!list) return;
        const all = deviceUsers();
        const has1 = all.length > 0;
        const msg = $('v6LandingLoadMsg'); if (msg) { msg.classList.add('hidden'); msg.innerHTML = ''; }
        list.setAttribute('aria-busy', 'false');
        list.classList.toggle('hidden', !has1);
        $('loginDropdownContainer').classList.remove('hidden'); $('loginDividerLine').classList.remove('hidden');
        const gl = $('v6LandingProfilesTitle'); if (gl) gl.classList.toggle('hidden', !has1);
        mountLookup($('v6LandingLookup'), 'v6LandingLookup', landingSignIn);
        const off = $('landingOfflineNote'); if (off) off.classList.toggle('hidden', navigator.onLine !== false);
        list.innerHTML = all.map(u =>
            `<button class="v6-row v6-prof-row" role="listitem" data-user="${esc(u)}">` +
            `<span class="v6-ava">${esc(initials(u, all))}</span>` +
            `<span class="v6-row-main"><span class="v6-row-title">${esc(u)}</span></span>` +
            `<i class="fa-solid fa-chevron-right v6-chev" aria-hidden="true"></i></button>`).join('');
    }
    function landingPick(row) {
        const sel = $('user-dropdown-select');
        const name = row.dataset.user;
        if (!sel || !name || !has('handleInitialLoginSubmit')) return;
        if (![...sel.options].some(o => o.value === name)) sel.add(new Option(name, name));
        sel.value = name;
        const inp = $('customUsernameInput'); if (inp) inp.value = '';
        row.classList.add('is-busy');
        row.querySelector('.v6-chev').className = 'fa-solid fa-circle-notch fa-spin v6-chev';
        handleInitialLoginSubmit();
    }

    // ════════════════════════════════════════════════════════════════════
    //  11. DIALOGS — one style for every alert / confirm / error
    //  v6Alert(title, body, tone)  → Promise<void>      (replaces window.alert)
    //  v6Confirm({title, body, action, cancel, danger}) → Promise<boolean>
    // ════════════════════════════════════════════════════════════════════
    const TONE_ICON = { info: 'fa-circle-info', error: 'fa-circle-exclamation', warn: 'fa-triangle-exclamation', ok: 'fa-circle-check', danger: 'fa-trash-can' };
    let _dlgResolve = null;
    function dialogEl() {
        let el = $('v6Dialog');
        if (el) return el;
        el = document.createElement('div');
        el.id = 'v6Dialog';
        el.className = 'v6-dialog-wrap hidden';
        el.innerHTML =
            '<div class="v6-dialog" role="alertdialog" aria-modal="true" aria-labelledby="v6DlgTitle" aria-describedby="v6DlgBody">' +
              '<div id="v6DlgIcon" class="v6-dlg-icon"><i class="fa-solid fa-circle-info"></i></div>' +
              '<h3 id="v6DlgTitle"></h3><p id="v6DlgBody"></p>' +
              '<button id="v6DlgAction" class="v6-btn v6-btn-primary v6-btn-block"></button>' +
              '<button id="v6DlgCancel" class="v6-btn v6-btn-ghost v6-btn-block">Cancel</button>' +
            '</div>';
        document.body.appendChild(el);
        el.addEventListener('click', e => { if (e.target === el) closeDialog(false); });
        $('v6DlgAction').addEventListener('click', () => closeDialog(true));
        $('v6DlgCancel').addEventListener('click', () => closeDialog(false));
        document.addEventListener('keydown', e => { if (!el.classList.contains('hidden') && e.key === 'Escape') closeDialog(false); });
        return el;
    }
    // UX-A-08 (batch 14, 21 Dec 2026): one dialog at a time. A second request waits in a queue instead of
    // resolving the open confirm as "Cancel" (before: openDialog called closeDialog(false) on the first).
    // The same queue holds the settings confirm and the "Location is blocked" dialog when another dialog is up.
    const DIALOG_IDS = ['v6Dialog', 'settingsConfirmModal', 'settingsPurgeModal', 'settingsResultModal', 'gpsInstructionsOverlayModal', 'thematicConfirmModal'];
    function dialogOpen(id) {
        const el = $(id); if (!el || el.classList.contains('hidden')) return false;
        return !el.classList.contains('pointer-events-none') && getComputedStyle(el).display !== 'none';
    }
    function anyDialogOpen(except) { return DIALOG_IDS.some(id => id !== except && dialogOpen(id)); }
    const _dlgQueue = [];   // functions that open a dialog; run one by one when nothing else is open
    let _dlgDrainTimer = null;
    function queueDialog(fn, key) {
        if (key && _dlgQueue.some(q => q.key === key)) return;   // e.g. only one "Location is blocked" waiting
        _dlgQueue.push({ fn, key });
        if (!_dlgDrainTimer) _dlgDrainTimer = setInterval(drainDialogs, 250);
    }
    function drainDialogs() {
        if (!_dlgQueue.length) { clearInterval(_dlgDrainTimer); _dlgDrainTimer = null; return; }
        if (anyDialogOpen() || _dlgResolve) return;
        const next = _dlgQueue.shift();
        try { next.fn(); } catch (e) { console.warn('[V6] queued dialog', e); }
    }
    window.s2gDialogQueueLength = () => _dlgQueue.length;
    function closeDialog(val) {
        const el = $('v6Dialog'); if (el) el.classList.add('hidden');
        const r = _dlgResolve; _dlgResolve = null; if (r) r(val);
    }
    function openDialog(cfg) {
        if (_dlgResolve || anyDialogOpen('v6Dialog')) return new Promise(res => queueDialog(() => openDialog(cfg).then(res)));
        return showDialog(cfg);
    }
    function showDialog({ title, body, action = 'OK', cancel = null, tone = 'info', danger = false }) {
        const el = dialogEl();
        const t = danger ? 'danger' : tone;
        $('v6DlgIcon').className = 'v6-dlg-icon is-' + t;
        $('v6DlgIcon').innerHTML = `<i class="fa-solid ${TONE_ICON[t] || TONE_ICON.info}"></i>`;
        $('v6DlgTitle').textContent = title || '';
        $('v6DlgBody').textContent = body || '';
        $('v6DlgBody').classList.toggle('hidden', !body);
        const a = $('v6DlgAction'); a.textContent = action; a.classList.toggle('is-danger', !!danger);
        const c = $('v6DlgCancel'); c.textContent = cancel || 'Cancel'; c.classList.toggle('hidden', !cancel);
        el.classList.remove('hidden');
        // UX-A-08 (batch 14): a destructive dialog opens with focus on Cancel, so Enter / a stray tap can't destroy
        setTimeout(() => ((danger && cancel) ? c : a).focus(), 30);
        return new Promise(res => { _dlgResolve = res; });
    }
    window.v6Alert = (title, body, tone = 'info') => openDialog({ title, body, tone, action: 'OK' }).then(() => {});
    window.v6Confirm = ({ title, body, action = 'Confirm', cancel = 'Cancel', danger = false }) =>
        openDialog({ title, body, action, cancel, danger, tone: danger ? 'danger' : 'warn' });
    window.v6Toast = (msg, ms, tone) => toast(msg, ms, tone);
    // UX-A-29 (batch 39, 23 Dec 2026): ONE feedback tier table. The event decides the channel, not the author.
    //   Tier 1 · inline / status at the source: form errors under the field (s2gInlineError), disabled-with-reason,
    //            pill text, row status ("Not saved · Retry"), counts in a role=status region.
    //   Tier 2 · snackbar  v6Snack(msg, 'Undo'|'Show'|'Retry', fn): the result can be undone or has one next step.
    //   Tier 3 · toast     v6Toast(msg, ms, tone): brief info / success / non-blocking error, nothing to decide.
    //   Tier 4 · dialog    v6Alert / v6Confirm / settings confirm: only when the person must decide, or an
    //            irreversible action failed in a way that blocks them.
    // Higher tier wins if two fire for one event; toasts wait behind dialogs (UX-A-34). Before: the same kind of
    // message used a speech bubble, a toast, a result modal or an alert depending on who wrote it.
    // Retired: the speech bubble (triggerCuteSpeechBubbleHUD now routes to a tier-3 toast) and result modals for
    // reversible results (switched profile, renamed, trips removed from this phone, "No change").
    //
    // UX-0-15 (batch 49, 24 Dec 2026): one entry point per feedback pattern (spec: ux-skills/FEEDBACK.md).
    //   v6Notify(kind, msg, opts) picks the surface from the kind, so callers stop choosing durations and tones:
    //     'confirm' → toast ok 3 s · 'info' → toast 3 s · 'warn' → toast warn ≥ 6 s (opts.action) ·
    //     'error' → sticky error toast, role=alert, opts.retry adds "Try again" · 'undo' → s2gUndo (8 s, paused on hold) ·
    //     'action' → snackbar with one next step (opts.label + opts.fn).
    //   s2gBanner(host, {tone, icon, title, text, action, onDismiss}) → the one inline banner (.v6-inline).
    //   s2gLoadState(el, 'loading'|'error', opts) → the one skeleton + error block (batch 7 _s2gLoadState, aap.js).
    //   s2gBusy(btn, on) → the loading state of any button (aria-busy + spinner + taps ignored; UX-0-25).
    // Before: callers picked v6Toast / v6Snack / a bubble / a modal with their own ms and tone.
    // UX-0-15 (batch 59, 24 Dec 2026): every former v6Toast / v6Snack caller now comes through here, so opts.ms is
    // honoured exactly as the old call had it (0 = stays until dismissed / replaced; error with a time = timed error),
    // and 'action' without a label is a plain message (a toast in the one bottom slot, no button).
    window.s2gToneKind = t => ({ ok: 'confirm', warn: 'warn', error: 'error' })[t] || 'info';
    window.v6Notify = function (kind, msg, opts) {
        opts = opts || {};
        const has = opts.ms != null;
        if (window.s2gMetrics && /^(confirm|info|warn|error)$/.test(kind)) window.s2gMetrics.count('msg_' + kind);   // UX-0-15 Measure (batch 55): messages by kind
        switch (kind) {
            case 'confirm': return toast(msg, has ? opts.ms : 3000, 'ok', opts.action);
            case 'warn':    return toast(msg, opts.ms === 0 ? 0 : Math.max(opts.ms || 0, 6000), 'warn', opts.action);
            case 'error':   return toast(msg, has ? opts.ms : 0, 'error', opts.retry ? { label: opts.retryLabel || 'Try again', fn: opts.retry } : opts.action);
            case 'undo':    if (window.s2gUndo) return window.s2gUndo.push({ label: msg, undo: opts.undo, ttl: opts.ms });
                            if (typeof window.v6Snack === 'function') return window.v6Snack(msg, 'Undo', opts.undo, opts.ms || 8000);
                            return toast(msg, 3000, 'ok');
            case 'action':  if (!opts.label || typeof opts.fn !== 'function') return toast(msg, has ? opts.ms : 3000, '', null);
                            if (typeof window.v6Snack === 'function') return window.v6Snack(msg, opts.label, opts.fn, opts.ms || 8000, opts);
                            return toast(msg, opts.ms || 6000, '', opts.label ? { label: opts.label, fn: opts.fn } : null);
            default:        return toast(msg, has ? opts.ms : 3000, 'info', opts.action);
        }
    };
    const BANNER_ICON = { info: 'fa-circle-info', ok: 'fa-circle-check', warn: 'fa-triangle-exclamation', error: 'fa-circle-exclamation' };
    // UX-0-15 (batch 59, 24 Dec 2026): the same banner as an HTML string, for lists that are rendered as one string and
    // use delegated clicks (Trips list notes). o.html is trusted markup (callers escape user text); o.act = { label, attrs }.
    window.s2gBannerHTML = function (o) {
        o = o || {};
        const tone = BANNER_ICON[o.tone] ? o.tone : 'info';
        return `<div class="v6-inline${o.cls ? ' ' + o.cls : ''}" data-tone="${tone}" role="${tone === 'error' ? 'alert' : 'status'}">` +
            `<i class="fa-solid ${o.icon || BANNER_ICON[tone]}" aria-hidden="true"></i><div class="v6-inline-body">` +
            (o.title ? `<p class="v6-inline-title">${o.title}</p>` : '') + (o.html ? `<p class="v6-inline-text">${o.html}</p>` : '') + '</div>' +
            (o.act && o.act.label ? `<button type="button" class="v6-btn v6-btn-ghost v6-inline-act" ${o.act.attrs || ''}>${o.act.label}</button>` : '') + '</div>';
    };
    window.s2gBanner = function (host, o) {
        if (!host) return null;
        o = o || {};
        const tone = BANNER_ICON[o.tone] ? o.tone : 'info';
        const el = document.createElement('div');
        el.className = 'v6-inline'; el.dataset.tone = tone;
        el.setAttribute('role', tone === 'error' ? 'alert' : 'status');
        const ico = document.createElement('i'); ico.className = 'fa-solid ' + (o.icon || BANNER_ICON[tone]); ico.setAttribute('aria-hidden', 'true');
        const body = document.createElement('div'); body.className = 'v6-inline-body';
        if (o.title) { const t = document.createElement('p'); t.className = 'v6-inline-title'; t.textContent = o.title; body.appendChild(t); }
        if (o.text) { const t = document.createElement('p'); t.className = 'v6-inline-text'; t.textContent = o.text; body.appendChild(t); }
        el.append(ico, body);
        if (o.action && o.action.label) {
            const b = document.createElement('button'); b.type = 'button'; b.className = 'v6-btn v6-btn-ghost v6-inline-act'; b.textContent = o.action.label;
            b.addEventListener('click', () => o.action.fn && o.action.fn(b)); el.appendChild(b);
        }
        if (o.onDismiss) {
            const x = document.createElement('button'); x.type = 'button'; x.className = 'v6-icon-btn v6-inline-x'; x.setAttribute('aria-label', 'Dismiss');
            x.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
            x.addEventListener('click', () => { el.remove(); o.onDismiss(); }); el.appendChild(x);
        }
        if (o.replace !== false) host.querySelectorAll(':scope > .v6-inline').forEach(n => n.remove());
        host.prepend(el);
        return el;
    };
    window.s2gLoadState = (el, state, opts) => (typeof window._s2gLoadState === 'function' ? window._s2gLoadState(el, state, opts) : undefined);
    window.s2gBusy = function (btn, on) {
        if (!btn) return;
        if (on) {
            if (btn.getAttribute('aria-busy') === 'true') return;
            btn.style.minWidth = Math.ceil(btn.getBoundingClientRect().width) + 'px';   // width locked, label swaps for a spinner
            btn.setAttribute('aria-busy', 'true'); btn.dataset.s2gBusyWasDisabled = btn.disabled ? '1' : '';
            btn.disabled = true;
        } else {
            btn.removeAttribute('aria-busy'); btn.style.minWidth = '';
            if (!btn.dataset.s2gBusyWasDisabled) btn.disabled = false;
            delete btn.dataset.s2gBusyWasDisabled;
        }
    };
    window.s2gInlineError = (field, msg) => {
        if (!field) return false;
        const id = (field.id || 'fld') + '-s2gerr';
        let p = document.getElementById(id);
        if (!msg) { if (p) p.remove(); field.removeAttribute('aria-invalid'); return true; }
        if (!p) { p = document.createElement('p'); p.id = id; p.className = 's2g-inline-err'; p.setAttribute('role', 'alert'); field.insertAdjacentElement('afterend', p); }
        p.innerHTML = '<i class="fa-solid fa-circle-exclamation" aria-hidden="true"></i> ';
        p.appendChild(document.createTextNode(msg));
        field.setAttribute('aria-invalid', 'true');
        const db = (field.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
        if (!db.includes(id)) field.setAttribute('aria-describedby', db.concat(id).join(' '));
        const clear = () => { window.s2gInlineError(field, ''); field.removeEventListener('input', clear); field.removeEventListener('change', clear); };
        field.addEventListener('input', clear); field.addEventListener('change', clear);
        try { field.focus({ preventScroll: false }); } catch (_) {}
        return true;
    };
    // UX-E-01 (batch 33, 23 Dec 2026): a toast with one action (e.g. a failed star write → Retry)
    window.v6ToastAction = (msg, ms, tone, label, fn, label2, fn2) => toast(msg, ms, tone, label && fn ? { label, fn, second: label2 && fn2 ? { label: label2, fn: fn2 } : null } : undefined);
    window.v6HideToastIf = re => { const m = document.querySelector('#v6Toast .v6-toast-msg'); if (m && re.test(m.textContent || '')) hideToast(); };   // UX-E-01 (batch 33)
    // UX-A-08 (batch 14): the settings confirm and the GPS "blocked" dialog join the same queue, and a red
    // (destructive) settings confirm opens with focus on Cancel.
    function hookDialogQueue() {
        const oc = window.openSettingsConfirmModal;
        if (typeof oc === 'function' && !oc.__v6q) {
            const w = function (cfg) {
                if (anyDialogOpen('settingsConfirmModal') || _dlgResolve) { queueDialog(() => w(cfg)); return; }
                const r = oc.apply(this, arguments);
                const red = /from-red|bg-red/.test((cfg && cfg.btnClass) || 'from-red');
                setTimeout(() => { const b = $(red ? 'sConfirmCancelBtn' : 'sConfirmActionBtn'); if (b) try { b.focus({ preventScroll: true }); } catch (_) {} }, 60);
                return r;
            };
            w.__v6q = true; window.openSettingsConfirmModal = w;
        }
        const og = window._showGpsErrorModal;
        if (typeof og === 'function' && !og.__v6q) {
            const w = function (type) {
                if (type === 'permission_denied' && anyDialogOpen('gpsInstructionsOverlayModal')) { queueDialog(() => w(type), 'gps-blocked'); return; }
                return og.apply(this, arguments);
            };
            w.__v6q = true; window._showGpsErrorModal = w;
        }
    }
    // Safety net: any remaining window.alert() uses the same dialog instead of the browser's
    const _nativeAlert = window.alert.bind(window);
    window.alert = msg => { try { window.v6Alert(String(msg || '')); } catch (_) { _nativeAlert(msg); } };

    // ════════════════════════════════════════════════════════════════════
    //  12. SPOT CARD — tidy up after aap/map.js fill it in
    // ════════════════════════════════════════════════════════════════════
    const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    function polishSpotCard(P) {
        // Opening hours: "Monday: 9–6" → day | time columns, today highlighted
        const grid = $(P + 'BackHoursGrid');
        if (grid) {
            const today = DAYS[new Date().getDay()];
            grid.querySelectorAll(':scope > div').forEach(row => {
                if (row.classList.contains('v6-hours-empty') || row.dataset.v6) return;
                row.dataset.v6 = '1';
                const t = row.textContent.trim();
                const m = t.match(/^((?:mon|tue|wed|thu|fri|sat|sun)[a-z]*(?:\s*[-–]\s*(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*)?|daily|every ?day|weekdays|weekends|holidays?)[:,]?\s+(.+)$/i);
                if (m) row.innerHTML = `<span class="v6-hrs-day">${esc(m[1])}</span><span class="v6-hrs-time">${esc(m[2])}</span>`;
                if (t.toLowerCase().startsWith(today) || t.toLowerCase().startsWith(today.slice(0, 3) + ' ')) row.classList.add('is-today');
            });
        }
        // Star button shows its state
        const star = $(P + 'StarToggleBtn');
        if (star) {
            const on = /unstar/i.test(star.textContent);
            star.classList.toggle('is-on', on);
            star.setAttribute('aria-pressed', String(on));
            if (on) star.innerHTML = '<i class="fa-solid fa-star"></i> Starred';
        }
        // "Open link" only when there is a link
        const ref = $(P + 'OpenReferenceBtn');
        if (ref) {
            const href = ref.getAttribute('href') || '';
            ref.style.display = (!href || href === '#' || href === 'about:blank') ? 'none' : '';
        }
    }

    // UX-A-26: one quiet refresh path for "app resumed" and "network back".
    let _lastAutoSync = 0, _autoSyncFails = 0, _autoSyncBusy = false;
    const STALE_MS = 5 * 60 * 1000, MIN_GAP_MS = 60 * 1000;
    function userIsEditing() {
        const a = document.activeElement;
        if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable)) return true;
        const qa = $('quickAddModal'), ai = $('aiAssistNotepadModal');
        return !!((qa && !qa.classList.contains('hidden')) || (ai && !ai.classList.contains('hidden')));
    }
    async function refreshIfStale(force) {
        if (_autoSyncBusy || isOffline() || !has('syncData')) return;
        const last = parseInt(localStorage.getItem('s2g_last_sync_at') || '0', 10) || 0;
        const now = Date.now();
        if (!force && now - last < STALE_MS) return;                 // fresh enough
        if (now - _lastAutoSync < MIN_GAP_MS) return;                // throttle
        if (!force && _autoSyncFails >= 3) return;                   // stop retrying until the next resume…
        if (userIsEditing()) { setTimeout(() => refreshIfStale(force), 4000); return; }   // apply after the user is done
        _autoSyncBusy = true; _lastAutoSync = now;
        try {
            if (typeof window.v6FlushItinSync === 'function') { try { await window.v6FlushItinSync(); } catch (_) {} }
            await syncData(false);
            const ok = window.s2gSpotsSync && window.s2gSpotsSync.state === 'ok';
            _autoSyncFails = ok ? 0 : _autoSyncFails + 1;
        } catch (_) { _autoSyncFails++; }
        finally { _autoSyncBusy = false; refreshAvatar(); }
    }
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') _autoSyncFails = Math.min(_autoSyncFails, 2); });   // …a new resume gets one more try

    // UX-A-17 (17 Dec 2026): Profile / Settings / Tasks sheets animate out (0.2 s) instead of
    // disappearing. Wraps the legacy toggles; a re-open during the animation cancels the close.
    function animateDrawerClose(fnName, drawerId) {
        const orig = window[fnName];
        if (typeof orig !== 'function' || orig.__v6close) return;
        let timer = null;
        const wrapped = function (show) {
            const d = $(drawerId);
            if (show) {
                if (timer) { clearTimeout(timer); timer = null; }
                if (d) d.classList.remove('is-closing');
                return orig.apply(this, arguments);
            }
            const rm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            if (!d || d.classList.contains('hidden') || rm) return orig.apply(this, arguments);
            if (timer) return;
            const args = arguments, self = this;
            d.classList.add('is-closing');
            timer = setTimeout(() => { timer = null; d.classList.remove('is-closing'); orig.apply(self, args); }, 200);
        };
        wrapped.__v6close = true;
        window[fnName] = wrapped;
    }

    // ════════════════════════════════════════════════════════════════════
    //  ADD A SPOT form: inline validation (UX-E-07) + existing city/category (UX-E-09)
    // ════════════════════════════════════════════════════════════════════
    const fold = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
    const tidy = t => String(t || '').replace(/\s+/g, ' ').trim();
    // Existing values, most used first. Category cells can hold "Food, Cafe" → count each part.
    function existingValues(field) {
        let rows = []; try { rows = travelSpots || []; } catch (_) {}
        const m = new Map();
        rows.forEach(s => {
            const parts = field === 'category' ? String(s.category || '').split(',') : [s.city];
            parts.forEach(p => {
                const v = tidy(p); if (!v || /^(global|general|n\/a)$/i.test(v)) return;
                const k = fold(v), e = m.get(k);
                if (e) e.n++; else m.set(k, { v, n: 1 });
            });
        });
        return [...m.values()].sort((a, b) => b.n - a.n || a.v.localeCompare(b.v)).map(e => e.v);
    }
    // UX-E-09: typed text is matched to the existing spelling (case, accents, spaces) on save.
    function matchExisting(field, typed) {
        const t = tidy(typed); if (!t) return '';
        const hit = existingValues(field).find(v => fold(v) === fold(t));
        return hit || t;
    }
    window.s2gMatchExisting = matchExisting;   // UX-E-03 (batch 51): the AI review list matches typed cities to your spelling too
    // UX-E-07: links — add https:// when missing, strip tracking, reject non-web schemes.
    function normaliseLink(raw) {
        let v = String(raw || '').trim();
        if (!v) return { ok: true, value: '' };
        if (/^(javascript|data|vbscript|file|ftp):/i.test(v)) return { ok: false };
        if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(v)) { if (/\s/.test(v) || !/^[^/]+\.[a-z]{2,}/i.test(v)) return { ok: false }; v = 'https://' + v; }
        let u; try { u = new URL(v); } catch (_) { return { ok: false }; }
        if (!/^https?:$/.test(u.protocol) || !/\./.test(u.hostname)) return { ok: false };
        ['igsh', 'igshid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid'].forEach(k => u.searchParams.delete(k));
        return { ok: true, value: u.toString() };
    }
    function setFieldError(inputId, errId, msg) {
        const inp = $(inputId), er = $(errId); if (!inp || !er) return;
        const base = (inp.getAttribute('aria-describedby') || '').split(/\s+/).filter(x => x && x !== errId);
        if (msg) {
            er.innerHTML = '<i class="fa-solid fa-circle-exclamation" aria-hidden="true"></i> ' + esc(msg);
            er.hidden = false; inp.setAttribute('aria-invalid', 'true'); inp.classList.add('is-invalid');
            inp.setAttribute('aria-describedby', base.concat(errId).join(' '));
        } else {
            er.hidden = true; er.textContent = ''; inp.removeAttribute('aria-invalid'); inp.classList.remove('is-invalid');
            if (base.length) inp.setAttribute('aria-describedby', base.join(' ')); else inp.removeAttribute('aria-describedby');
        }
    }
    const BAD_LINK = 'That doesn’t look like a link. Check it and try again.';
    // Returns cleaned values, or null after marking the fields (no dialog). Required checks on Save,
    // format checks on blur too; the first invalid field gets focus.
    window.v6ValidateAddSpot = function () {
        const g = id => ($(id) ? $(id).value : '');
        const name = tidy(g('new-keyword')), ref = normaliseLink(g('new-url')), maps = normaliseLink(g('new-maps-url'));
        const errs = [];
        setFieldError('new-keyword', 'new-keyword-err', ''); setFieldError('new-url', 'new-url-err', ''); setFieldError('new-maps-url', 'new-maps-err', '');
        if (!name) { setFieldError('new-keyword', 'new-keyword-err', 'Add a name so you can find this spot'); errs.push('new-keyword'); }
        else if (name.length > 100) { setFieldError('new-keyword', 'new-keyword-err', `Shorten the name to 100 characters or fewer (now ${name.length})`); errs.push('new-keyword'); }
        if (!ref.ok) { setFieldError('new-url', 'new-url-err', BAD_LINK); errs.push('new-url'); }
        if (!maps.ok) { setFieldError('new-maps-url', 'new-maps-err', BAD_LINK); errs.push('new-maps-url'); }
        if (ref.ok && maps.ok && !ref.value && !maps.value && !window.__s2gEditAllowNoLinks) {   // UX-E-28 (batch 56): editing an old row that never had a link
            // UX-E-35 (batch 42): the rule is stated once in the Links legend; the error repeats it under the group.
            setFieldError('new-url', 'new-url-err', 'Add at least one link: a Google Maps link or a link to the place'); errs.push('new-url');
            const mi = $('new-maps-url'); if (mi) { mi.setAttribute('aria-invalid', 'true'); mi.classList.add('is-invalid'); }
        }
        const sum = $('new-form-err');
        const fields = [...new Set(errs)];
        if (sum) { if (fields.length > 1) { sum.textContent = `Fix the ${fields.length} fields marked above to save.`; sum.hidden = false; } else { sum.hidden = true; sum.textContent = ''; } }
        if (fields.length) {
            const ORDER = ['new-keyword', 'new-maps-url', 'new-url'];   // UX-E-35 (batch 42): visual order (was url, maps, name)
            const first = $(fields.sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b))[0]);
            if (first) { try { first.focus({ preventScroll: true }); } catch (_) { first.focus(); } first.scrollIntoView({ block: 'center', behavior: 'auto' }); }
            try { const k = 'v6_addspot_fail'; sessionStorage.setItem(k, String((+sessionStorage.getItem(k) || 0) + 1)); } catch (_) {}   // Measure: local count
            return null;
        }
        return { name, url: ref.value, mapsUrl: maps.value, city: matchExisting('city', g('new-city')), category: matchExisting('category', g('new-category')), notes: String(g('new-notes')).trim() };
    };
    function renderSugg(field) {
        const inp = $('new-' + field), box = $('new-' + field + '-sugg'); if (!inp || !box) return;
        const all = existingValues(field);
        const q = fold(inp.value);
        const exact = q && all.some(v => fold(v) === q);
        // already one of yours (e.g. the default city) → offer the others, so switching is one tap
        let list = exact ? all.filter(v => fold(v) !== q) : q ? all.filter(v => fold(v).includes(q)).sort((a, b) => (fold(b).startsWith(q) - fold(a).startsWith(q))) : all;
        list = list.slice(0, 5);
        if (!list.length) { box.hidden = true; box.innerHTML = ''; return; }
        box.innerHTML = list.map(v => `<button type="button" class="v6-qa-chip" data-v="${esc(v)}">${esc(v)}</button>`).join('');
        box.hidden = false;
    }
    function initAddSpotForm() {
        if (!$('quickAddModal')) return;
        // inline errors clear as soon as the field is edited (MI-36), format is checked on blur
        [['new-keyword', 'new-keyword-err'], ['new-url', 'new-url-err'], ['new-maps-url', 'new-maps-err']].forEach(([i, e]) => {
            const el = $(i); if (!el) return;
            el.addEventListener('input', () => {
                if (el.getAttribute('aria-invalid')) {
                    setFieldError(i, e, '');
                    // "Add a link or a Google Maps link" covers both link fields: typing in either clears it
                    if (i !== 'new-keyword') {
                        if (/at least one link/.test($('new-url-err').textContent)) setFieldError('new-url', 'new-url-err', '');
                        const mi = $('new-maps-url'); if (mi && $('new-maps-err').hidden) { mi.removeAttribute('aria-invalid'); mi.classList.remove('is-invalid'); }
                    }
                    const sum = $('new-form-err');
                    const left = document.querySelectorAll('#quickAddForm .v6-qa-err:not(.v6-qa-sum):not([hidden])').length;
                    if (sum && left < 2) { sum.hidden = true; sum.textContent = ''; } else if (sum && !sum.hidden) sum.textContent = `Fix the ${left} fields marked above to save.`;
                }
            });
            if (i !== 'new-keyword') el.addEventListener('blur', () => { const r = normaliseLink(el.value); if (!r.ok) setFieldError(i, e, BAD_LINK); });
        });
        // UX-E-09: suggestion chips
        ['city', 'category'].forEach(f => {
            const inp = $('new-' + f), box = $('new-' + f + '-sugg'); if (!inp || !box) return;
            inp.addEventListener('focus', () => renderSugg(f));
            inp.addEventListener('input', () => { renderSugg(f); if (f === 'city') cityHint(false); });
            inp.addEventListener('blur', () => { const m = matchExisting(f, inp.value); if (m && m !== inp.value) inp.value = m; renderSugg(f); });
            // pointerdown keeps focus in the field so the keyboard stays up while picking
            ['pointerdown', 'mousedown'].forEach(ev => box.addEventListener(ev, e => { if (e.target.closest('.v6-qa-chip')) e.preventDefault(); }));
            box.addEventListener('click', e => {
                const c = e.target.closest('.v6-qa-chip'); if (!c) return;
                inp.value = c.dataset.v; if (f === 'city') cityHint(false);
                renderSugg(f);
            });
        });
        // UX-E-30 (batch 21, 21 Dec 2026): warn before saving a spot that is already saved.
        // Before: nothing checked; the same place saved twice showed as two rows (only folded when both had
        // coordinates within 400 m). Now: on leaving the name, city or a link field the form looks in your
        // saved spots (spots_v6.js v6FindSavedTwin: name + city, same link, or same Maps position) and shows
        // "You already saved X in Paris" with Open existing / Add anyway. Not a blocking dialog: the first Save
        // right after the note appears stops once so the note can be read; Add anyway / Save anyway then save.
        const dupeNote = $('new-dupe-note'), saveBtn = $('form-submit-btn');
        let dupeAck = '', dupeKey = '', dupeShownAt = 0;
        const gv = id => ($(id) ? $(id).value : '');
        function dupeCheck() {
            if (!dupeNote || typeof window.v6FindSavedTwin !== 'function') return null;
            const name = tidy(gv('new-keyword'));
            const r = normaliseLink(gv('new-url')), m = normaliseLink(gv('new-maps-url'));
            const hit = window.v6FindSavedTwin({ name, city: matchExisting('city', gv('new-city')) || 'Global', ref: r.ok ? r.value : '', maps: m.ok ? m.value : '', exclude: window.__s2gEditingId });   // UX-E-28 (batch 56): not the spot being edited
            let key = hit ? String(hit.s.rowid) : '';
            // UX-E-28 (batch 56): when editing, a link that was already shared with another spot before the edit isn't news
            const eo = window.__s2gEditingId != null ? (window.__s2gEditOrig || {}) : null;
            if (hit && eo && hit.why !== 'name' && gv('new-url').trim() === (eo.url || '') && gv('new-maps-url').trim() === (eo.maps || '')) key = dupeAck = '__same';
            if (!hit || key === dupeAck) {
                dupeNote.hidden = true; dupeNote.innerHTML = ''; dupeKey = '';
                if (saveBtn && !saveBtn.disabled && /Save anyway/.test(saveBtn.textContent)) saveBtn.innerHTML = '<i class="fa-solid fa-floppy-disk mr-2"></i> ' + (window.__s2gEditingId != null ? 'Save changes' : 'Save spot');   /* UX-E-24 (batch 41): was "Save" */
                return null;
            }
            if (key !== dupeKey) {
                const nm = esc(hit.s.spot_name || 'this spot'), ct = hit.s.city && !/^global$/i.test(hit.s.city) ? ' in ' + esc(hit.s.city) : '';
                const msg = hit.why === 'name' ? `You already saved <b>${nm}</b>${ct}.` : hit.why === 'link' ? `This link is already saved as <b>${nm}</b>${ct}.` : `<b>${nm}</b> at this map position is already saved${ct}.`;
                dupeNote.innerHTML = `<p><i class="fa-solid fa-clone" aria-hidden="true"></i> ${msg}</p><div class="v6-qa-dupe-acts"><button type="button" class="v6-qa-dupe-btn" data-dupe="open">Open existing</button><button type="button" class="v6-qa-dupe-btn" data-dupe="add">Add anyway</button></div>`;
                dupeNote.hidden = false; dupeKey = key; dupeShownAt = Date.now();
                if (saveBtn && !saveBtn.disabled) saveBtn.innerHTML = '<i class="fa-solid fa-floppy-disk mr-2"></i> Save anyway';
            }
            return hit;
        }
        if (dupeNote) {
            ['new-keyword', 'new-city', 'new-url', 'new-maps-url'].forEach(id => { const el = $(id); if (el) el.addEventListener('blur', () => setTimeout(dupeCheck, 0)); });
            const cs = $('new-city-sugg'); if (cs) cs.addEventListener('click', () => setTimeout(dupeCheck, 0));
            dupeNote.addEventListener('click', e => {
                const b = e.target.closest('[data-dupe]'); if (!b) return;
                if (b.dataset.dupe === 'open') { const id = dupeKey; if (typeof window.toggleQuickAddModal === 'function') toggleQuickAddModal(false); if (typeof window.v6OpenSavedSpot === 'function') setTimeout(() => window.v6OpenSavedSpot(id), 150); return; }
                dupeAck = dupeKey; dupeCheck();
                if (typeof window.submitNewSpotToCloud === 'function') submitNewSpotToCloud();
            });
            const validate = window.v6ValidateAddSpot;
            window.v6ValidateAddSpot = function () {
                const v = validate.apply(this, arguments); if (!v) return v;
                const hit = dupeCheck();
                // the note only just appeared (e.g. the tap on Save blurred the name field): stop once so it is seen
                if (hit && Date.now() - dupeShownAt < 700) { try { dupeNote.querySelector('button').focus(); } catch (_) {} dupeShownAt = 0; return null; }
                return v;
            };
            window.__v6DupeReset = () => { dupeAck = ''; dupeKey = ''; dupeShownAt = 0; dupeNote.hidden = true; dupeNote.innerHTML = ''; if (saveBtn && !saveBtn.disabled) saveBtn.innerHTML = '<i class="fa-solid fa-floppy-disk mr-2"></i> ' + (window.__s2gEditingId != null ? 'Save changes' : 'Save spot'); };   // UX-E-24 (batch 41)
        }
        // UX-E-33 (batch 42, 23 Dec 2026): start from the link. Before: paste into one of two link fields, then type
        // name, city and category by hand. Now: one paste box (or the Paste button, which reads the clipboard only on
        // that tap) sends each link to the right field by host; a Maps /place/<Name>/ link fills an empty Name, and
        // City when the place text names one of your saved cities. Also used by the Android share target (?share=1).
        const pasteIn = $('new-paste'), pasteBtn = $('new-paste-btn'), pasteHint = $('new-paste-hint');
        const PASTE_DEF = pasteHint ? pasteHint.textContent : '';
        const isMaps = u => /(^|\/\/|\.)(maps\.app\.goo\.gl|goo\.gl\/maps|maps\.google\.)|google\.[a-z.]+\/maps/i.test(u);
        function placeFromMaps(u) {
            let v = String(u || ''); try { v = decodeURIComponent(v.replace(/\+/g, ' ')); } catch (_) { v = v.replace(/\+/g, ' '); }
            const m = v.match(/\/maps\/place\/([^/@?]+)/i); if (!m) return null;
            const parts = m[1].split(',').map(x => tidy(x)).filter(Boolean);
            if (!parts.length || /^-?\d+(\.\d+)?$/.test(parts[0])) return null;
            const cities = existingValues('city');
            const city = parts.slice(1).map(p => p.replace(/^\d{4,6}\s+/, '')).map(p => cities.find(c => fold(c) === fold(p))).find(Boolean) || '';
            return { name: parts[0].slice(0, 100), city };
        }
        function routeLinks(text, fromShare) {
            const urls = String(text || '').match(/(https?:\/\/[^\s<>"']+|(?:www\.|maps\.app\.goo\.gl|instagram\.com)[^\s<>"']*)/gi) || [];
            const said = [];
            urls.forEach(raw => {
                const u = raw.replace(/[),.;]+$/, ''); const r = normaliseLink(u); if (!r.ok || !r.value) return;
                const id = isMaps(r.value) ? 'new-maps-url' : 'new-url'; const el = $(id); if (!el) return;
                el.value = r.value; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
                el.classList.remove('is-filled'); void el.offsetWidth; el.classList.add('is-filled'); setTimeout(() => el.classList.remove('is-filled'), 1200);
                said.push(id === 'new-maps-url' ? 'Google Maps link' : 'Instagram or website link');
                if (id === 'new-maps-url') {
                    const p = placeFromMaps(r.value);
                    if (p && $('new-keyword') && !tidy($('new-keyword').value)) { $('new-keyword').value = p.name; said.push('name'); }
                    if (p && p.city && $('new-city') && (!tidy($('new-city').value) || ($('new-city-hint') && !$('new-city-hint').hidden))) { $('new-city').value = p.city; cityHint(false); said.push('city'); }
                }
            });
            if (pasteHint) {
                pasteHint.classList.toggle('is-ok', !!said.length); pasteHint.classList.toggle('is-warn', !said.length);
                pasteHint.textContent = said.length ? '\u2713 Added: ' + said.join(', ') + '. Check the fields below.' : (text && String(text).trim() ? '\u26A0 That isn\u2019t a link. Copy the link from Google Maps or Instagram and try again.' : '\u26A0 Nothing to paste. Copy a link first.');
                // UX-E-39 + UX-E-33 (batch 51, 24 Dec 2026): text that is a description, or holds several place links, is
                // offered to AI (which can add several spots at once) instead of a dead end or a silently overwritten field.
                // Before: "That isn't a link…" only, and a second Instagram link replaced the first.
                const refCount = urls.filter(u => !isMaps(u)).length;
                const offerAi = (!said.length && text && String(text).trim().length > 3) || refCount > 1 || urls.length > 2;
                if (offerAi) {
                    window.s2gSetLastPaste && window.s2gSetLastPaste(String(text));
                    pasteHint.textContent = said.length ? '\u2713 Added: ' + said.join(', ') + '. Several places? ' : (urls.length ? '' : 'That isn\u2019t a link. ');
                    const b = document.createElement('button'); b.type = 'button'; b.className = 'v6-linkbtn'; b.textContent = urls.length > 1 ? 'Let AI add each place' : 'Let AI fill this in from your text';
                    b.addEventListener('click', () => { if (typeof window.s2gAddMode === 'function') window.s2gAddMode('ai', { text: String(text) }); });
                    pasteHint.appendChild(b);
                    if (!said.length && pasteIn) pasteIn.value = '';
                }
            }
            if (said.length && pasteIn) pasteIn.value = '';
            if (said.length) setTimeout(dupeCheck, 0);
            if (said.length && !fromShare) { const nm = $('new-keyword'); if (nm && !tidy(nm.value)) try { nm.focus({ preventScroll: true }); } catch (_) {} }
            return said.length;
        }
        window.s2gAddSpotRouteLinks = routeLinks;
        if (pasteIn) {
            pasteIn.addEventListener('paste', e => { const t = (e.clipboardData || window.clipboardData) ? (e.clipboardData || window.clipboardData).getData('text') : ''; if (t) { e.preventDefault(); routeLinks(t); } });
            pasteIn.addEventListener('change', () => { if (pasteIn.value.trim()) routeLinks(pasteIn.value); });
            pasteIn.addEventListener('keydown', e => { if (e.key === 'Enter' && pasteIn.value.trim()) { e.preventDefault(); routeLinks(pasteIn.value); } });
        }
        if (pasteBtn) pasteBtn.addEventListener('click', async () => {
            let t = '';
            try { if (!navigator.clipboard || !navigator.clipboard.readText) throw new Error('none'); t = await navigator.clipboard.readText(); }
            catch (_) {
                if (pasteHint) { pasteHint.classList.remove('is-ok'); pasteHint.classList.add('is-warn'); pasteHint.textContent = '\u26A0 Can\u2019t read the clipboard here. Long-press the box above and choose Paste.'; }
                if (pasteIn) try { pasteIn.focus(); } catch (_) {}
                return;
            }
            routeLinks(t);
        });
        window.__v6PasteReset = () => { if (pasteHint) { pasteHint.textContent = PASTE_DEF; pasteHint.classList.remove('is-ok', 'is-warn'); } if (pasteIn) pasteIn.value = ''; };
        // Android / desktop Chrome share target (manifest.json share_target → ./?share=1&title=&text=&url=)
        try {
            const sp = new URLSearchParams(location.search);
            if (sp.get('share') === '1') {
                const shared = [sp.get('url'), sp.get('text'), sp.get('title')].filter(Boolean).join(' ');
                setTimeout(() => {
                    if (typeof window.toggleQuickAddModal === 'function') window.toggleQuickAddModal(true);
                    routeLinks(shared, true);
                    try { history.replaceState(null, '', location.pathname); } catch (_) {}
                }, 1200);
            }
        } catch (_) {}
        const hint = $('new-city-hint');
        function cityHint(show) {
            if (!hint) return;
            if (!show) { hint.hidden = true; hint.innerHTML = ''; return; }
            hint.innerHTML = 'Filled from your city filter. <button type="button" class="v6-linkbtn" id="new-city-clear">Clear</button>';
            hint.hidden = false;
            $('new-city-clear').onclick = () => { $('new-city').value = ''; cityHint(false); renderSugg('city'); $('new-city').focus(); };
        }
        // UX-E-11 (batch 40, 23 Dec 2026): one backdrop rule for Add a spot and AI Assist. Before: a scrim tap did
        // nothing on Add a spot and closed AI Assist. Now: both close; if the keyboard is up (a field inside has
        // focus) the first tap only puts the keyboard away. Nothing typed is lost: Add a spot keeps its fields until
        // saved, AI Assist keeps a draft, so no "Discard?" question is needed (DET-45).
        [['quickAddModal', () => window.toggleQuickAddModal(false)], ['aiAssistNotepadModal', () => window.closeAIAssistNotepad()]].forEach(([id, close]) => {
            const m = $(id); if (!m || m.__v6scrim) return; m.__v6scrim = true;
            m.addEventListener('click', e => {
                if (e.target !== m) return;
                const a = document.activeElement;
                if (a && m.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) { a.blur(); return; }
                close();
            });
        });
        // default City to the single active city filter when the form opens empty
        const orig = window.toggleQuickAddModal;
        if (typeof orig === 'function' && !orig.__v6qa) {
            const wrapped = function (show) {
                const r = orig.apply(this, arguments);
                if (show) {
                    const ci = $('new-city');
                    let cities = []; try { cities = checkedCitiesStateArray || []; } catch (_) {}
                    if (ci && !ci.value.trim() && cities.length === 1 && window.__s2gEditingId == null) { ci.value = cities[0]; cityHint(true); }   /* UX-E-28 (batch 56): not when editing */ else if (ci && !ci.value.trim()) cityHint(false);
                    ['city', 'category'].forEach(f => { const b = $('new-' + f + '-sugg'); if (b) { b.hidden = true; } });
                    if (window.__v6DupeReset) window.__v6DupeReset();   // UX-E-30 (batch 21)
                    if (window.__v6PasteReset) window.__v6PasteReset();   // UX-E-33 (batch 42)
                }
                return r;
            };
            wrapped.__v6qa = true;
            window.toggleQuickAddModal = wrapped;
        }
    }

    // ════════════════════════════════════════════════════════════════════
    //  INIT
    // ════════════════════════════════════════════════════════════════════
    function init() {
        animateDrawerClose('toggleProfileDrawer', 'profileDrawer');
        // UX-E-08 (18 Dec 2026): say at entry time whether the Maps link will place the spot on the map.
        // Same two patterns the Apps Script uses (@lat,lng or ?q=lat,lng). Before: no feedback; short
        // maps.app.goo.gl links silently produced a spot with "No location".
        const mu = $('new-maps-url'), mh = $('new-maps-hint');
        if (mu && mh) {
            const DEF = mh.textContent;
            const check = () => {
                const v = mu.value.trim();
                let dec = v; try { dec = decodeURIComponent(v); } catch (_) {}
                let msg = DEF, tone = '';
                if (!v) { msg = DEF; }
                else if (/(^|\/\/)(maps\.app\.goo\.gl|goo\.gl\/maps)/i.test(v)) { tone = 'warn'; msg = 'Short links can\u2019t be placed on the map. Open it in Google Maps and copy the full link from the address bar.'; }
                else if (/@(-?\d+\.\d+),(-?\d+\.\d+)/.test(dec) || /[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/.test(dec)) { tone = 'ok'; msg = 'Location found. The spot will be placed on the map.'; }
                else if (/google\.[a-z.]+\/maps|maps\.google\./i.test(v)) { tone = 'warn'; msg = 'This link has no map position. Open the place in Google Maps and copy the link from the address bar (it contains @ and two numbers).'; }
                else { tone = 'warn'; msg = 'This doesn\u2019t look like a Google Maps link. Without one, the spot only shows in the list.'; }
                mh.textContent = (tone === 'ok' ? '\u2713 ' : tone === 'warn' ? '\u26A0 ' : '') + msg;
                mh.classList.toggle('is-ok', tone === 'ok'); mh.classList.toggle('is-warn', tone === 'warn');
            };
            let t = null;
            mu.addEventListener('input', () => { clearTimeout(t); t = setTimeout(check, 350); });
            mu.addEventListener('blur', check);
            mu.addEventListener('change', check);
        }
        initAddSpotForm();
        // UX-A-04: react to the connection right away; sync again when it comes back
        window.addEventListener('offline', () => { offlineStrip(true); refreshAvatar(); });
        window.addEventListener('online', () => {
            offlineStrip(false); refreshAvatar();
            toast('Back online · syncing');
            refreshIfStale(true);
        });
        // UX-A-26 (18 Dec 2026): an installed PWA is resumed, not reloaded, so it could stay days
        // behind the sheet. Re-sync quietly when the app comes back after 5+ minutes.
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refreshIfStale(false); });
        if (isOffline()) setTimeout(() => { offlineStrip(true); refreshAvatar(); }, 300);
        animateDrawerClose('toggleSettingsMenu', 'settingsDrawer');
        animateDrawerClose('toggleTasksDrawer', 'tasksDrawer');
        if (!$('v6Header')) return;

        // Search
        const si = $('v6SearchInput');
        si.addEventListener('input', () => { updateSearchMode(); hideSearchMsg(); showSuggest(); });
        // UX-C-31 (batch 30): suggestions on focus; ↓ enters the list; Escape / leaving the field closes it
        si.setAttribute('aria-controls', 'v6Suggest'); si.setAttribute('aria-expanded', 'false');
        si.addEventListener('focus', () => { clearTimeout(_sugT); if (_sugQuiet) { _sugQuiet = false; return; } _sugT = setTimeout(showSuggest, 60); });
        si.addEventListener('blur', e => { const el = $('v6Suggest'); if (!(el && el.contains(e.relatedTarget))) _sugT = setTimeout(hideSuggest, 120); });
        si.addEventListener('keydown', e => {
            const el = $('v6Suggest');
            if (e.key === 'ArrowDown' && el && !el.classList.contains('hidden')) { const b = el.querySelector('button'); if (b) { e.preventDefault(); b.focus(); } }
            else if (e.key === 'Escape' && el && !el.classList.contains('hidden')) { e.preventDefault(); e.stopPropagation(); hideSuggest(); }
        });
        // UX-C-22: clear button + the placeholder names the current scope
        const sc = $('v6SearchClear');
        if (sc) sc.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); si.value = ''; updateSearchMode(); hideSearchMsg(); si.focus(); });
        // isComposing: Enter that confirms a Japanese/Chinese keyboard candidate must not submit (UX-C-01)
        si.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); submitSearch(); } });
        // UX-A-24 (batch 25): visible Search button runs the same submit as Return
        const sg = $('v6SearchGo');
        if (sg) sg.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); submitSearch(); });
        const ita = $('v6ItdAvatar');
        if (ita) ita.addEventListener('click', e => { e.stopPropagation(); $('v6Hub').classList.contains('hidden') ? openHub(ita) : closeHub(); });

        // Avatar hub
        $('v6AvatarBtn').addEventListener('click', e => { e.stopPropagation(); $('v6Hub').classList.contains('hidden') ? openHub() : closeHub(); });
        $('v6HubBackdrop').addEventListener('click', closeHub);
        $('v6Hub').addEventListener('click', e => { const r = e.target.closest('.v6-hub-row'); if (r) hubAction(r.dataset.act); });
        document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeHub(); closeSpotsSheet(); closeRouteSheet(); } });

        // Chips
        $('v6ChipRow').addEventListener('click', e => { const b = e.target.closest('.v6-chip'); if (b) chipAction(b); });

        // Spots pill + sheet
        $('v6SpotsPill').addEventListener('click', () => {
            const mode = $('v6SpotsPill').dataset.mode;
            if (mode === 'clear' && has('v6ClearAllFilters')) { v6ClearAllFilters(); refreshSpotsPill(); }
            else if (mode === 'done' && has('v6ShowDoneSpots')) { v6ShowDoneSpots(); refreshSpotsPill(); }
            else if (mode === 'fit') fitAllSpots();                         // UX-B-32 (batch 15)
            else openSpotsSheet();
        });
        $('v6SpotsOverlay').addEventListener('click', closeSpotsSheet);
        $('v6SpotsSheetClose').addEventListener('click', closeSpotsSheet);
        $('v6SpotsList').addEventListener('click', e => {
            const more = e.target.closest('.v6-spots-more');
            if (more) {   // UX-B-28 (batch 26): next page; focus moves to the first new row
                const list = $('v6SpotsList'), first = renderSpotRows(list, SPOTS_PAGE);
                const row = list.querySelector(`.v6-spot-row[data-i="${first}"]`); if (row) row.focus({ preventScroll: false });
                return;
            }
            const r = e.target.closest('.v6-spot-row'); if (r) pickSpot(+r.dataset.i);
        });

        // Profile sheet
        $('v6ProfileList').addEventListener('click', e => { const r = e.target.closest('.v6-prof-row'); if (r) switchTo(r.dataset.user); });
        after('toggleProfileDrawer', () => {
            const open = !$('profileDrawer').classList.contains('hidden');
            if (open) { renderProfile(); window.v6ToggleRename(false); }
        });
        after('_fillUserDropdowns', () => { if (!$('profileDrawer').classList.contains('hidden')) renderProfile(); });

        // Route on map sheet (UX-B-05, batch 15: was "Directions")
        $('v6RouteOverlay').addEventListener('click', closeRouteSheet);
        $('v6RouteSheetClose').addEventListener('click', closeRouteSheet);
        // Route drawn successfully → close the sheet so the map is visible.
        // (On failure the sheet stays open so the error status is readable.)
        if (has('sgActivateRoute') && !window.sgActivateRoute.__v6) {
            const origRoute = window.sgActivateRoute;
            window.sgActivateRoute = async function () {
                const r = await origRoute.apply(this, arguments);
                if (r && r.ok) closeRouteSheet();
                return r;
            };
            window.sgActivateRoute.__v6 = true;
        }

        // Dialog copy: sentence case
        // (confirm dialog copy is authored in sentence case in aap.js — it can contain names)
        after('openSettingsResultModal',  () => sentence($('sResultTitle')));

        // Settings "Sync now" row mirrors sync state
        const setSync = () => {
            const t = $('v6SetSyncText'); if (!t) return;
            t.textContent = settingsSyncText();   // UX-A-28 (batch 14): includes waiting trip changes
            $('v6SetSyncIco').classList.toggle('v6-spin', _syncing);
        };
        new MutationObserver(setSync).observe(document.body, { attributes: true, attributeFilter: ['class'] });

        // GPS dialog: add a "Not now" when the main action is "Try again"
        (function () {
            const btn = $('gpsModalPrimaryBtn');
            if (!btn || $('gpsModalSecondaryBtn')) return;
            const sec = document.createElement('button');
            sec.id = 'gpsModalSecondaryBtn';
            sec.className = 'v6-btn v6-btn-ghost v6-btn-block';
            sec.textContent = 'Not now';
            sec.onclick = () => $('gpsInstructionsOverlayModal').classList.add('hidden');
            btn.after(sec);
            after('_showGpsErrorModal', () => sec.classList.toggle('hidden', !/try again/i.test(btn.textContent)));
        })();

        hookDialogQueue();   // UX-A-08 (batch 14): after the "Not now" hook so both wrappers chain

        // Itinerary confirm (thematic): add a Cancel button under the action
        (function () {
            const act = $('thematicConfirmActionBtn');
            if (!act || $('thematicConfirmCancelBtn')) return;
            const c = document.createElement('button');
            c.id = 'thematicConfirmCancelBtn';
            c.className = 'v6-btn v6-btn-ghost v6-btn-block';
            c.textContent = 'Cancel';
            c.onclick = () => { if (has('closeThematicConfirm')) closeThematicConfirm(); };
            act.parentElement.appendChild(c);
        })();

        // Spot card
        after('revealMapItemDetailTrayHUD', () => polishSpotCard('tray'));
        after('tasksOpenTray', () => polishSpotCard('tsp'));
        ['trayStarToggleBtn', 'tspStarToggleBtn'].forEach(id => {
            const b = $(id);
            if (b) b.addEventListener('click', () => setTimeout(() => polishSpotCard(id.startsWith('tray') ? 'tray' : 'tsp'), 0));
        });

        // Landing
        const lp = $('v6LandingProfiles');
        if (lp) lp.addEventListener('click', e => { const r = e.target.closest('.v6-prof-row'); if (r) landingPick(r); });
        after('_fillUserDropdowns', renderLanding);
        after('resetUserModalForm', renderLanding);
        window.v6RenderLanding = renderLanding;   // UX-A-21 (batch 13): aap.js calls this when the profile list state changes
        window.addEventListener('online', renderLanding); window.addEventListener('offline', renderLanding);
        renderLanding();
        liveRegions();   // UX-A-15 (batch 13): live regions exist before the first message

        // Weather · sky · currency
        buildSkyBar();
        initOverlayLayout();   // UX-B-39 (batch 50)
        initLayerNet();        // UX-B-16 (batch 50)
        initRedLight();        // UX-D-29 (batch 50)
        // The sky settings sheet lives inside the map view's stacking context, so
        // the tab bar and + button drew on top of it. Lift it to <body>.
        ['sgHeatControlsBackdrop', 'sgHeatControlsDrawer'].forEach(id => { const el = $(id); if (el) document.body.appendChild(el); });
        after('sgOpenHeatmapControls',  () => { if (has('_setFabsVisible')) _setFabsVisible(false); });
        after('sgCloseHeatmapControls', () => { if (has('_setFabsVisible')) _setFabsVisible(true); });
        ['sgToggleHeatmap', 'sgTurnOffHeatmap', 'closeWeatherDrawer', 'switchWeatherTab'].forEach(n => after(n, () => setTimeout(syncSky, 30)));
        const dk = $('sgDarknessStatus');
        if (dk) new MutationObserver(syncSky).observe(dk, { childList: true, characterData: true, subtree: true });
        after('_updateConverterRowUI', syncQuickAmounts);
        // Trip city changed → the map weather pill follows (same place rule as the sheets)
        after('updateCityHUDTriggerButtonLabelText', () => {
            try { _mapWeatherLastFetchTime = 0; } catch (_) {}
            if (has('refreshMapWeatherWidget')) setTimeout(refreshMapWeatherWidget, 50);
        });
        syncSky();

        // Re-render after the app's own state changes
        ['setPriorityFilterState', 'updateHeaderBadgeHUDCounters', 'updateCityHUDTriggerButtonLabelText',
         '_filterSheetClearAll', 'closeUnifiedFilterSheet', 'activateCustomFilter', 'deactivateCustomFilter',
         '_filterSheetSelectItinerary', 'renderCustomFilterButtons'].forEach(n => after(n, renderChips));
        after('switchMasterMenuDashboardTab', () => { syncBodyTab(); renderChips(); closeHub(); hideSearchMsg(); });
        // Task count is scoped to the selected city and skips visited spots
        ['updateCityHUDTriggerButtonLabelText', 'updateCloudAction', '_filterSheetClearAll']
            .forEach(n => after(n, () => { if (has('initTasksBadge')) initTasksBadge(); }));
        after('plotDynamicMarkersOnCanvasMap', refreshSpotsPill);
        after('toggleFabMenu', () => {
            let open = false; try { open = _fabMenuOpen; } catch (_) {}
            document.body.classList.toggle('v6-fab-open', open);
        });
        after('syncData', () => setTimeout(refreshAll, 300));

        // Mirror legacy status elements
        const mo = new MutationObserver(() => { refreshAvatar(); refreshInfoPill(); });
        ['networkIndicator', 'syncText', 'gpsBadgeText', 'tasksHudBadge', 'userGreetingTicker',
         'mapWeatherWidget', 'mapWeatherTemp', 'mapWeatherIcon', 'mapCurrencyWidget', 'mapCurrencyRateA']
            .forEach(id => { const el = $(id); if (el) mo.observe(el, { attributes: true, childList: true, characterData: true, subtree: true }); });

        // Map movement → spots pill
        const hookMap = () => {
            const m = read.map();
            if (!m) return setTimeout(hookMap, 500);
            m.on('moveend zoomend', refreshSpotsPill);
            refreshSpotsPill();
        };
        hookMap();

        const retryWeather = () => {
            const ww = $('mapWeatherWidget');
            if (!ww || /\d\s*°\s*[CF]/i.test(ww.textContent)) return;   // UX-0-20 (batch 37): °F counts as a reading too
            try { _mapWeatherLastFetchTime = 0; } catch (_) {}
            if (has('refreshMapWeatherWidget')) refreshMapWeatherWidget();
        };
        [5000, 15000, 45000].forEach(t => setTimeout(retryWeather, t));
        setInterval(retryWeather, 2 * 60 * 1000); // keeps trying (1 call) while the pill shows —°

        refreshAll();
        // Data arrives asynchronously from the sheet — refresh a few times early on
        [600, 1500, 3500].forEach(t => setTimeout(refreshAll, t));
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();

// ═══ Batch 38 (23 Dec 2026): first run (UX-0-16), Help and About (UX-0-18), Export my data (UX-0-22),
//     location pre-prompt (UX-A-02). Vocabulary (UX-0-24) used in all visible strings below:
//     spot = a place you saved · stop = a spot placed on a trip day · trip = a dated plan (tab "Trips") ·
//     day = one day of a trip · visited = a spot or stop you've been to (data value stays "done") ·
//     saved search = a search kept in Filters · place = any real-world location (city, address, weather place).
(function () {
    const $ = id => document.getElementById(id);
    const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const g = n => { try { return window.eval(n); } catch (_) { return undefined; } };
    const fn = n => typeof window[n] === 'function';
    const user = () => String(g('currentUser') || '');
    const toast = (m, ms, tone) => { if (fn('v6Toast')) window.v6Notify(s2gToneKind(tone), m, { ms: ms }); };

    // ── One small sheet builder (raised above Settings, closed by X, scrim, Back and Escape via back_v6.js) ──
    const openers = {};
    function sheet(id, title, html, wire) {
        let sh = $(id), ov = $(id + 'Ov');
        if (!sh) {
            ov = document.createElement('div'); ov.id = id + 'Ov'; ov.className = 'v6-sheet-overlay v6-b38-ov hidden';
            sh = document.createElement('div'); sh.id = id; sh.className = 'v6-sheet v6-privacy';
            sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); sh.setAttribute('aria-labelledby', id + 'Title');
            sh.innerHTML = '<div class="v6-sheet-handle"></div><div class="v6-sheet-head"><h2 class="v6-sheet-title" id="' + id + 'Title"></h2>' +
                '<button type="button" class="v6-sheet-close" id="' + id + 'Close" aria-label="Close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>' +
                '<div class="v6-b38-body"></div>';
            document.body.appendChild(ov); document.body.appendChild(sh);
            const close = () => closeSheet(id);
            ov.addEventListener('click', close); sh.querySelector('.v6-sheet-close').addEventListener('click', close);
        }
        sh.querySelector('.v6-sheet-title').textContent = title;
        sh.querySelector('.v6-b38-body').innerHTML = html;
        if (wire) wire(sh);
        openers[id] = document.activeElement;
        ov.classList.remove('hidden');
        requestAnimationFrame(() => { sh.classList.add('is-open'); setTimeout(() => { try { sh.querySelector('.v6-sheet-close').focus({ preventScroll: true }); } catch (_) {} }, 60); });
        return sh;
    }
    window.s2gSheet = sheet;   // UX-A-30 (batch 55): the rename confirm uses the same sheet helper
    window.s2gCloseSheet = id => closeSheet(id);
    function closeSheet(id) {
        const sh = $(id), ov = $(id + 'Ov'); if (!sh) return;
        sh.classList.remove('is-open'); if (ov) ov.classList.add('hidden');
        const o = openers[id]; openers[id] = null;
        if (o && o.isConnected) try { o.focus({ preventScroll: true }); } catch (_) {}
    }

    // ── UX-A-02: in-app "Show where you are?" before the browser prompt ──
    window.s2gLocationAsk = function (onYes) {
        sheet('v6LocAsk', 'Show where you are?',
            '<p class="v6-b38-lead">Save2Go uses your location to show you on the map, start routes from where you are and get local weather. Your browser will ask next.</p>' +
            '<div class="v6-b38-actions"><button type="button" class="v6-btn v6-btn-primary" data-a="yes"><i class="fa-solid fa-location-crosshairs" aria-hidden="true"></i> Show my location</button>' +
            '<button type="button" class="v6-btn v6-btn-ghost" data-a="no">Not now</button></div>',
            sh => {
                sh.querySelector('[data-a="yes"]').onclick = () => { closeSheet('v6LocAsk'); setTimeout(onYes, 50); };
                sh.querySelector('[data-a="no"]').onclick = () => {
                    try { localStorage.setItem('s2g_loc_notnow', String(Date.now())); } catch (_) {}
                    closeSheet('v6LocAsk');
                    toast('Location stays off. Tap the location button any time to turn it on.', 4000);
                };
            });
    };

    // ── UX-0-16: first run on the empty-map card ──
    const FR_KEY = 's2g_firstrun_v1';
    const frAll = () => { try { return JSON.parse(localStorage.getItem(FR_KEY) || '{}') || {}; } catch (_) { return {}; } };
    const frGet = () => frAll()[user() || '_'] || {};
    const frSet = patch => { const a = frAll(), k = user() || '_'; a[k] = Object.assign({}, a[k] || {}, patch); try { localStorage.setItem(FR_KEY, JSON.stringify(a)); } catch (_) {} };
    let frMode = null, frWelcomeNow = false, frShownNow = false, frWinTimer = null;
    const FR_COPY = {
        welcome: { ico: 'fa-map-location-dot', title: 'Save spots, then plan trips', sub: 'Save places you find, from a link or by hand. They go on the map, ready to plan into days.', btn: 'Add your first spot', icoBtn: 'fa-plus' },
        empty:   { ico: 'fa-map-location-dot', title: 'No saved spots yet', sub: 'Add your first spot, or paste a Google Maps link.', btn: 'Add a spot', icoBtn: 'fa-plus' },
        win:     { ico: 'fa-circle-check', title: 'First spot saved', sub: 'It’s on the map and in Saved spots. Save a few more, then plan a day in Trips.', btn: 'Plan a trip', icoBtn: 'fa-route' },
        // UX-A-12 (batch 48, 24 Dec 2026): iPhone install tip, same card (one tip component, never at launch)
        install: { ico: 'fa-mobile-screen-button', title: 'Add Save2Go to your Home Screen', sub: 'Tap Share, then Add to Home Screen. It opens full screen and works offline.', btn: 'Not now', icoBtn: '' },
        inapp:   { ico: 'fa-compass', title: 'Open in Safari to install', sub: 'This app’s browser can’t add Save2Go to your Home Screen. Open this page in Safari, then tap Share, then Add to Home Screen.', btn: 'Not now', icoBtn: '' },
    };
    function frRender(mode) {
        const fr = $('v6FirstRun'); if (!fr) return;
        const was = frMode; frMode = mode;
        if (!mode) { fr.classList.add('hidden'); fr.classList.remove('is-win'); fr.removeAttribute('aria-live'); return; }
        const c = FR_COPY[mode];
        $('v6FirstRunIco').className = 'fa-solid ' + c.ico;
        $('v6FirstRunTitle').textContent = c.title;
        $('v6FirstRunSub').textContent = c.sub;
        $('v6FirstRunBtnTxt').textContent = c.btn;
        const bi = $('v6FirstRunBtn').querySelector('i'); if (bi) { bi.className = c.icoBtn ? 'fa-solid ' + c.icoBtn : ''; bi.hidden = !c.icoBtn; }
        const tip = mode === 'install' || mode === 'inapp';   // UX-A-12 (batch 48): "Not now" is neutral (ghost), equal weight to X
        $('v6FirstRunBtn').classList.toggle('v6-btn-primary', !tip); $('v6FirstRunBtn').classList.toggle('v6-btn-ghost', tip);
        $('v6FirstRunX').setAttribute('aria-label', mode === 'win' || mode === 'plan3' || tip ? 'Close' : 'Hide this tip');   // UX-0-17 (batch 60): plan3
        fr.classList.toggle('is-win', mode === 'win');
        if (mode === 'win' || mode === 'plan3' || tip) fr.setAttribute('aria-live', 'polite'); else fr.removeAttribute('aria-live');
        if (fr.classList.contains('hidden') || was !== mode) { fr.classList.remove('hidden', 'is-in'); void fr.offsetWidth; fr.classList.add('is-in'); }
    }
    window.s2gFirstRunUpdate = function (total, loaded) {
        if (frMode === 'win' || frMode === 'plan3' || frMode === 'install' || frMode === 'inapp') return;   // the win / tip stays until closed, used or timed out
        const st = frGet();
        // UX-A-32 (batch 48, 24 Dec 2026): a profile created on this phone sees the welcome until its first save, even
        // when the shared library already has spots (before: only at 0 spots, so new profiles on a busy map never did).
        if (st.fresh && !st.dismissed && !st.won && loaded) {
            if (!st.seen) frSet({ seen: Date.now() });
            frWelcomeNow = true; frShownNow = true; frRender('welcome'); return;
        }
        if (total === 0 && loaded && !st.dismissed) {
            if (!st.seen) { frSet({ seen: Date.now() }); frWelcomeNow = true; }
            frShownNow = true;
            frRender(frWelcomeNow ? 'welcome' : 'empty');
        } else if (total > 0 && loaded && frShownNow && !st.won && !st.fresh) {
            frSet({ won: Date.now() });                     // once per profile
            frRender('win');
            clearTimeout(frWinTimer); frWinTimer = setTimeout(() => { if (frMode === 'win') frRender(null); }, 20000);
        } else frRender(null);
    };
    window.s2gFirstRunDismiss = function () {
        if (frMode === 'install' || frMode === 'inapp') { installDismiss(); return; }
        if (frMode === 'win') { clearTimeout(frWinTimer); frRender(null); installAfterWin(); return; }
        if (frMode === 'plan3') { clearTimeout(frWinTimer); frRender(null); return; }   // UX-0-17 (batch 60): once per city, already recorded
        frSet({ dismissed: Date.now() }); frRender(null);
        toast('Tip hidden. Settings › Help can show it again.', 3500);
    };
    window.s2gFirstRunAction = function () {
        if (frMode === 'install' || frMode === 'inapp') { installDismiss(); return; }
        if (frMode === 'plan3') {   // UX-0-17 (batch 60): New trip with that city filled
            clearTimeout(frWinTimer); frRender(null);
            if (fn('switchMasterMenuDashboardTab')) switchMasterMenuDashboardTab('itinerary');
            if (fn('openItineraryCreationDrawerForm')) setTimeout(() => window.openItineraryCreationDrawerForm({ city: plan3City }), 250);
            return;
        }
        if (frMode === 'win') {
            // UX-A-32 / UX-0-17 (batch 48): "Plan a trip" opens New trip with the first spot's city.
            // Before: it only switched to Trips, where the user still had to find and tap New trip (2 taps → 1).
            clearTimeout(frWinTimer); frRender(null);
            const city = frGet().firstCity || '';
            if (fn('switchMasterMenuDashboardTab')) switchMasterMenuDashboardTab('itinerary');
            if (fn('openItineraryCreationDrawerForm')) setTimeout(() => window.openItineraryCreationDrawerForm(city && city !== 'Global' ? { city } : undefined), 250);
            return;
        }
        if (fn('toggleQuickAddModal')) {
            toggleQuickAddModal(true);
            // UX-A-32 (batch 48): start at the paste box (the one field that fills the rest)
            setTimeout(() => { const p = $('new-paste'); if (p && p.offsetParent) try { p.focus({ preventScroll: true }); } catch (_) {} }, 120);
        }
    };

    // ── UX-A-32 / UX-0-17 (batch 48, 24 Dec 2026): journey timestamps (this phone only, nothing is sent) ──
    // s2g_journey_v1 = { firstOpen, profileAt, firstSpotAt, firstTripAt } — time-to-first-win, readable in support info.
    const J_KEY = 's2g_journey_v1';
    const jGet = () => { try { return JSON.parse(localStorage.getItem(J_KEY) || '{}') || {}; } catch (_) { return {}; } };
    const jMark = k => { const j = jGet(); if (j[k]) return; j[k] = Date.now(); try { localStorage.setItem(J_KEY, JSON.stringify(j)); } catch (_) {} };
    jMark('firstOpen');
    window.s2gJourney = jGet;
    window.s2gJourneyMark = jMark;
    window.s2gFirstRunMarkNew = function (name) {
        const a = frAll(), k = String(name || user() || '_');
        a[k] = Object.assign({}, a[k] || {}, { fresh: Date.now() });
        try { localStorage.setItem(FR_KEY, JSON.stringify(a)); } catch (_) {}
        jMark('profileAt');
    };
    // Every save calls this (Add a spot, offline queue, AI Assist). First save of a fresh profile → the win card.
    window.s2gOnSpotSaved = function (info) {
        info = info || {};
        jMark('firstSpotAt');
        const st = frGet();
        // UX-0-17 (batch 60): count this profile's saves per city on this phone (the library is shared, so only saves made
        // here count; nothing is sent)
        const city = String(info.city || '').trim(), ck = city.toLowerCase();
        let n3 = 0;
        if (city && city !== 'Global') { const sv = Object.assign({}, st.cityN || {}); sv[ck] = (sv[ck] || 0) + 1; n3 = sv[ck]; frSet({ cityN: sv }); }
        if (!st.won && (st.fresh || frShownNow)) {
            frSet({ won: Date.now(), firstCity: info.city || '' });
            frRender('win');
            clearTimeout(frWinTimer); frWinTimer = setTimeout(() => { if (frMode === 'win') { frRender(null); installAfterWin(); } }, 20000);
            return;
        }
        if (n3 >= 3 && !(st.plan3 || {})[ck] && plan3Show(city)) return;
        installWhenClear();
    };
    // ── UX-0-17 (batch 60, 24 Dec 2026): "Plan a day with these 3 spots" after the 3rd save in one city ──
    // Before: after the first-spot win nothing bridged saving to planning (journey touchpoint 3 → 4). Now: on the 3rd
    // spot this profile saves in a city on this phone, the tip card (same component as the win, with ✕) says "Plan a
    // day with these 3 spots" · New trip opens the trip form with that city filled. Once per city per profile
    // (s2g_firstrun_v1[user].plan3[city]); closes itself after 20 s; never over the welcome / win / install tip.
    let plan3City = '';
    function plan3Show(city) {
        if (frMode && frMode !== 'empty') return false;
        const a = Object.assign({}, frGet().plan3 || {}); a[city.toLowerCase()] = Date.now(); frSet({ plan3: a });
        plan3City = city;
        FR_COPY.plan3 = { ico: 'fa-route', title: 'Plan a day with these 3 spots', sub: `You’ve saved 3 spots in ${city}. Save2Go can turn them into a day plan.`, btn: 'New trip', icoBtn: 'fa-plus' };
        frRender('plan3');
        clearTimeout(frWinTimer); frWinTimer = setTimeout(() => { if (frMode === 'plan3') frRender(null); }, 20000);
        return true;
    }

    // ── UX-A-12 (batch 48, 24 Dec 2026): iPhone "Add to Home Screen" tip ──
    // Rules: iOS, not already installed (navigator.standalone / display-mode standalone), shown after a saved spot,
    // never at launch, at most once per session, never again once closed (s2g_install_tip_v1 on this phone).
    // In Instagram / Facebook / WhatsApp / TikTok / Google app browsers Add to Home Screen doesn't exist: say "Open in Safari".
    const IT_KEY = 's2g_install_tip_v1';
    let itShownThisSession = false;
    window.s2gInstallEnv = function () {
        const ua = navigator.userAgent || '';
        const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && (navigator.maxTouchPoints || 0) > 1);
        let standalone = navigator.standalone === true;
        try { standalone = standalone || window.matchMedia('(display-mode: standalone)').matches; } catch (_) {}
        const inapp = /FBAN|FBAV|Instagram|WhatsApp|Line\/|Snapchat|TikTok|musical_ly|BytedanceWebview|GSA\//.test(ua);
        return { ios, standalone, inapp };
    };
    function installMode() {
        const e = window.s2gInstallEnv();
        if (!e.ios || e.standalone) return null;
        try { if (localStorage.getItem(IT_KEY)) return null; } catch (_) {}
        return e.inapp ? 'inapp' : 'install';
    }
    function installShow() {
        const m = installMode(); if (!m || itShownThisSession) return false;
        if (frMode && frMode !== 'empty') return false;      // never over the welcome or the win
        itShownThisSession = true; frRender(m); return true;
    }
    function installWhenClear(tries) {
        if (!installMode() || itShownThisSession) return;
        tries = tries || 0;
        const busy = [...document.querySelectorAll('.v6-sheet.is-open')].some(x => x.getClientRects().length) ||   // only sheets actually on screen ($('quickAddModal') && !$('quickAddModal').classList.contains('hidden')) ||
            ($('aiAssistNotepadModal') && !$('aiAssistNotepadModal').classList.contains('hidden') && $('aiAssistNotepadModal').offsetParent);
        // wait for the "Saved …" snackbar / any toast to finish, so the tip never stacks on them
        const talking = document.querySelector('.v6-snack.is-on, .v6-toast.is-on');
        if (busy || talking || frMode === 'win') { if (tries < 120) setTimeout(() => installWhenClear(tries + 1), 1000); return; }
        setTimeout(installShow, 600);
    }
    function installAfterWin() { installWhenClear(); }
    function installDismiss() {
        try { localStorage.setItem(IT_KEY, String(Date.now())); } catch (_) {}
        frRender(null);
        toast('Settings › Help › Add to Home Screen has the steps any time.', 3500);
    }
    window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); window.__s2gInstallPrompt = e; });   // Android: kept for Help › Install
    window.addEventListener('appinstalled', () => { window.__s2gInstallPrompt = null; try { localStorage.setItem(IT_KEY, 'installed'); } catch (_) {} });
    window.s2gInstallTipReset = function () { try { localStorage.removeItem(IT_KEY); } catch (_) {} itShownThisSession = false; };
    window.s2gFirstRunReset = function () {
        const a = frAll(); delete a[user() || '_']; try { localStorage.setItem(FR_KEY, JSON.stringify(a)); } catch (_) {}
        frWelcomeNow = false; frShownNow = false; frMode = null;
        if (fn('v6RefreshSpotsPill')) window.v6RefreshSpotsPill();
        const n = (g('travelSpots') || []).length;
        toast(n ? 'First-run tips are back. They show on the map while a profile has no spots.' : 'First-run tips are back on the map.', 4000);
    };

    // ── UX-0-18: Help sheet (task answers, each 40 words or fewer) ──
    const HELP = [
        ['fa-bookmark', 'Save a spot', 'Tap + on the map, then Add a spot. Paste a Google Maps or Instagram link, or choose “Let AI fill it in” to paste a description or several links. The spot appears on the map and in Saved spots.'   /* UX-E-39 (batch 51): one entry */, 'Add a spot', () => { if (fn('toggleQuickAddModal')) toggleQuickAddModal(true); }],
        ['fa-route', 'Plan a trip', 'Open Trips and tap New trip. Pick a city, your dates and where you’re staying. Save2Go turns your saved spots in that city into days of stops.', 'Open Trips', () => { if (fn('switchMasterMenuDashboardTab')) switchMasterMenuDashboardTab('itinerary'); }],
        ['fa-check', 'Mark a stop visited', 'Open a trip day and tap a stop, then Mark visited or Skip. Visited spots are hidden on the map until you turn on Show visited spots in Filters.'],
        ['fa-wifi', 'Use it offline', 'Your spots, trips and saved searches are kept on this phone, so they open without signal. Changes sync when you’re back online. Map images need a connection.'],
        ['fa-share-nodes', 'Share a trip', 'Open the trip, tap its menu, then Share trip. Send it as text, a read-only link or a PDF. Booking codes are left out unless you turn them on.'],
        ['fa-wand-magic-sparkles', 'Search with AI', 'In search, choose AI and describe what you want, like “quiet cafés with a view”. Only the words you type are sent to Google Gemini, never your spots. Keyword search stays on this phone.'],
        ['fa-location-crosshairs', 'Why location?', 'Save2Go asks only when you tap a location button. It shows you on the map, starts routes from where you are and gets local weather. You can say Not now.'],
        // UX-A-12 (batch 48, 24 Dec 2026): the way back to the install steps after the tip is closed. "Install" appears
        // only where the browser offers it (Chromium's beforeinstallprompt, feature-detected, not UA-sniffed).
        ['fa-mobile-screen-button', 'Add to Home Screen', 'iPhone: open Save2Go in Safari, tap Share, then Add to Home Screen. Android: open the browser menu, then Install app or Add to Home screen. It then opens full screen and works offline.', 'Install', () => { const e = window.__s2gInstallPrompt; if (!e) return; window.__s2gInstallPrompt = null; try { e.prompt(); } catch (_) {} }, () => !!window.__s2gInstallPrompt],
        ['fa-envelope', 'Report a problem', 'Settings › Report a problem opens an email draft in your mail app with support info (no spot names or locations). You read it and send it yourself.', 'Report a problem', () => { if (fn('s2gReportProblem')) window.s2gReportProblem(); }],
    ];
    window.s2gHelpTopics = HELP.map(h => ({ title: h[1], words: h[2].split(/\s+/).length }));
    window.s2gOpenHelp = function () {
        const items = HELP.map((h, i) =>
            `<details class="v6-help-item"><summary><i class="fa-solid ${h[0]}" aria-hidden="true"></i><span>${esc(h[1])}</span><i class="fa-solid fa-chevron-right v6-chev" aria-hidden="true"></i></summary>` +
            `<p>${esc(h[2])}</p>` + (h[3] && (!h[5] || h[5]()) ? `<button type="button" class="v6-btn v6-btn-ghost v6-help-go" data-i="${i}">${esc(h[3])}</button>` : '') + `</details>`).join('');
        sheet('v6Help', 'Help', `<p class="v6-b38-lead">Short answers to the things people ask most. Tap one to open it.</p><div class="v6-help-list">${items}</div>` +
            '<div class="v6-b38-actions"><button type="button" class="v6-btn v6-btn-ghost" data-a="tips"><i class="fa-solid fa-lightbulb" aria-hidden="true"></i> Show first-run tips again</button></div>',
            sh => {
                sh.querySelectorAll('.v6-help-go').forEach(b => b.onclick = () => {
                    const h = HELP[+b.dataset.i]; closeSheet('v6Help');
                    if (fn('toggleSettingsMenu')) try { toggleSettingsMenu(false); } catch (_) {}
                    setTimeout(h[4], 250);
                });
                sh.querySelector('[data-a="tips"]').onclick = () => { closeSheet('v6Help'); window.s2gFirstRunReset(); };
            });
    };

    // ── UX-0-18: About sheet (a long press on the row still reveals Admin, aap.js) ──
    let aboutDown = 0;
    document.addEventListener('pointerdown', e => { if (e.target.closest && e.target.closest('#v6SetAbout')) aboutDown = Date.now(); }, true);
    window.s2gOpenAbout = async function (e) {
        if (e && aboutDown && Date.now() - aboutDown > 1200) { aboutDown = 0; return; }   // that was the admin long press
        aboutDown = 0;
        const ver = String(g('APP_VERSION') || '').replace(/^v/i, '');
        let build = '';
        try { const k = window.caches ? await caches.keys() : []; build = k.map(x => (x.match(/^(save2go-[\w-]+?)-(shell|cdn)$/) || [])[1]).filter(Boolean)[0] || ''; } catch (_) {}
        const dev = String(g('deviceId') || '');
        const hw = String(g('cachedHardwareString') || '');
        sheet('v6About', 'About', `<div class="v6-about-name">Save2Go ${esc(ver)}</div>` +
            // UX-0-26 (batch 48, 24 Dec 2026): the one-sentence promise (UX_BACKLOG.md "Product promise and not-doing list")
            `<p class="v6-b38-lead">Save the places you find and turn them into day plans you can follow offline.${build ? ' Build ' + esc(build) + '.' : ''}</p>` +
            '<h3 class="v6-about-h">What’s new</h3><ul class="v6-about-list">' +
            '<li>Updates no longer reload by surprise: tap Reload when you see “Update ready”.</li>' +   // UX-A-12 (batch 48)
            '<li>Help in Settings, with short answers to common questions.</li>' +
            '<li>Export my data: your spots, trips and saved searches as a file.</li>' +
            '<li>Location is asked for only when you tap a location button.</li>' +
            '</ul>' +
            '<h3 class="v6-about-h">Credits</h3><p class="v6-src v6-src-block" data-s2g-credit="all"></p>' +
            '<p class="v6-b38-lead">Map: Leaflet and © OpenStreetMap contributors. Icons: Font Awesome.</p>' +
            '<details class="v6-about-details"><summary>Details for support</summary>' +
            `<p>Device ID ending ${esc(dev.slice(-4) || '—')}${hw ? ' · ' + esc(hw) : ''}</p>` +
            '<button type="button" class="v6-btn v6-btn-ghost" data-a="copy"><i class="fa-solid fa-copy" aria-hidden="true"></i> Copy support info</button></details>',
            sh => {
                if (fn('s2gFillCredits')) try { s2gFillCredits(sh); } catch (_) {}
                sh.querySelector('[data-a="copy"]').onclick = () => { if (fn('s2gCopySupportInfo')) window.s2gCopySupportInfo(); };
            });
    };

    // ── UX-0-22: Export my data (built on this phone from what is cached; nothing is sent) ──
    const isDone = s => String(s && s.status || '').toLowerCase().trim() === 'done';
    const isStar = s => ['high', '🔥', 'must do', 'starred'].includes(String(s && s.priority || '').toLowerCase());
    const csvCell = v => {
        let t = v == null ? '' : String(v);
        if (/^[=+\-@\t\r]/.test(t)) t = "'" + t;          // a spreadsheet must not run it as a formula
        return /[",\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
    };
    function exportData() {
        const spots = (g('travelSpots') || []).slice();
        const trips = (g('savedItineraries') || []).slice();
        const searches = (g('_ssFilters') || []).slice();
        return { spots, trips, searches };
    }
    window.s2gBuildExport = function (kind) {
        const d = exportData(), u = user() || 'profile';
        const day = new Date().toISOString().slice(0, 10);
        const safe = u.replace(/[^\w-]+/g, '_').slice(0, 30) || 'profile';
        if (kind === 'csv') {
            const cols = ['name', 'city', 'category', 'visited', 'starred', 'latitude', 'longitude', 'link', 'ticket link', 'opening hours', 'booking', 'notes', 'description'];
            const rows = d.spots.map(s => [s.spot_name, s.city, s.category, isDone(s) ? 'yes' : 'no', isStar(s) ? 'yes' : 'no',
                s.latitude, s.longitude, s.instagram_url || s.link || s.url || '', s.ticket_url || '', s.opening_hours || '', s.booking_requirement || '',
                s.notes || '', s.long_description || '']);
            const text = '\ufeff' + [cols].concat(rows).map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
            return { name: `save2go-${safe}-spots-${day}.csv`, type: 'text/csv;charset=utf-8', text, counts: { spots: d.spots.length } };
        }
        const doc = { app: 'Save2Go', version: String(g('APP_VERSION') || ''), exported_at: new Date().toISOString(), profile: u,
            counts: { spots: d.spots.length, trips: d.trips.length, saved_searches: d.searches.length },
            spots: d.spots, trips: d.trips, saved_searches: d.searches,
            usage_counts: window.s2gMetrics ? window.s2gMetrics.snapshot() : null };   // UX-0-19 (batch 55): local usage counts are part of "your data"
        return { name: `save2go-${safe}-${day}.json`, type: 'application/json', text: JSON.stringify(doc, null, 2), counts: doc.counts };
    };
    window.s2gExportBlob = kind => { const f = window.s2gBuildExport(kind); return { name: f.name, blob: new Blob([f.text], { type: f.type }), counts: f.counts }; };
    async function deliver(kind, statusEl) {
        const f = window.s2gExportBlob(kind);
        const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
        try {
            const file = (typeof File === 'function') ? new File([f.blob], f.name, { type: f.blob.type }) : null;
            if (ios && file && navigator.canShare && navigator.canShare({ files: [file] })) {
                await navigator.share({ files: [file], title: f.name });   // iOS: "Save to Files" lives in the share sheet
            } else {
                const url = URL.createObjectURL(f.blob), a = document.createElement('a');
                a.href = url; a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
                setTimeout(() => URL.revokeObjectURL(url), 4000);
            }
            const c = f.counts;
            const msg = kind === 'csv' ? `Exported ${c.spots} ${c.spots === 1 ? 'spot' : 'spots'} as ${f.name}`
                : `Exported ${c.spots} spots, ${c.trips} trips and ${c.saved_searches} saved searches as ${f.name}`;
            statusEl.textContent = msg; toast(msg, 4000, 'ok');
        } catch (err) {
            if (err && err.name === 'AbortError') { statusEl.textContent = 'Export cancelled. Nothing was saved.'; return; }
            statusEl.textContent = 'Couldn’t save the file on this phone. Try the other format, or try again.';
        }
    }
    window.s2gOpenExport = function () {
        const d = exportData();
        const n = d.spots.length, t = d.trips.length, q = d.searches.length;
        let pend = 0; try { pend = fn('_s2gUnsyncedTripChanges') ? (_s2gUnsyncedTripChanges().total || 0) : 0; } catch (_) {}
        const empty = !n && !t && !q;
        sheet('v6Export', 'Export my data',
            '<p class="v6-b38-lead">Makes a file from what’s saved on this phone for this profile. Nothing is sent anywhere. You can open it in a text editor or a spreadsheet.</p>' +
            `<p class="v6-b38-counts" id="v6ExportCounts">${n} ${n === 1 ? 'spot' : 'spots'} · ${t} ${t === 1 ? 'trip' : 'trips'} · ${q} saved ${q === 1 ? 'search' : 'searches'}</p>` +
            (pend ? `<p class="v6-b38-note">${pend} trip ${pend === 1 ? 'change isn’t' : 'changes aren’t'} synced yet. They are included in the file.</p>` : '') +
            '<div class="v6-b38-actions">' +
            `<button type="button" class="v6-btn v6-btn-primary" data-k="json"${empty ? ' disabled aria-describedby="v6ExportWhy"' : ''}><i class="fa-solid fa-file-code" aria-hidden="true"></i> Everything (JSON file)</button>` +
            `<button type="button" class="v6-btn v6-btn-ghost" data-k="csv"${n ? '' : ' disabled aria-describedby="v6ExportWhy"'}><i class="fa-solid fa-table" aria-hidden="true"></i> Spots as a spreadsheet (CSV)</button></div>` +
            `<p class="v6-b38-status" id="v6ExportWhy">${empty ? 'Nothing to export yet. Save a spot first.' : (!n ? 'No spots to put in a spreadsheet yet.' : '')}</p>` +
            '<p class="v6-b38-status" id="v6ExportStatus" role="status" aria-live="polite"></p>',
            sh => { sh.querySelectorAll('[data-k]').forEach(b => b.onclick = () => deliver(b.dataset.k, sh.querySelector('#v6ExportStatus'))); });
    };
})();
