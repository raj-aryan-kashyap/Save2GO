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
    function isAiQuery(q) {
        const words = q.trim().split(/\s+/).filter(Boolean);
        return words.length >= 4 || /\?$/.test(q.trim());
    }
    function updateSearchMode() {
        const q = $('v6SearchInput').value;
        const mode = $('v6SearchMode');
        if (!q.trim()) { mode.innerHTML = ''; return; }
        mode.innerHTML = isAiQuery(q)
            ? '<i class="fa-solid fa-wand-magic-sparkles"></i>Ask AI'
            : '<i class="fa-solid fa-arrow-turn-down fa-rotate-90"></i>Search';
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
            if (b.dataset.sm === 'ai' && has('v6FilterSearch')) {
                const q = input.value.trim(); hideSearchMsg();
                const r = v6FilterSearch(q, 'ai');
                if (r && r.status === 'ok') { input.value = ''; updateSearchMode(); input.blur(); setTimeout(renderChips, 120); }
            } else { hideSearchMsg(); input.focus(); }
        });
        return el;
    }
    function hideSearchMsg() { const el = $('v6SearchMsg'); if (el) el.classList.add('hidden'); const s = document.querySelector('.v6-search'); if (s) s.classList.remove('is-warn'); }
    function showSearchMsg(status, q) {
        const el = searchMsgEl();
        const qq = esc(q.length > 28 ? q.slice(0, 27) + '…' : q);
        let html = '';
        if (status === 'none') html = `<i class="fa-solid fa-circle-info" aria-hidden="true"></i><span>No spots match “${qq}”.</span><button type="button" data-sm="ai">Try AI search</button>`;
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
        hideSearchMsg();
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

    // ════════════════════════════════════════════════════════════════════
    //  2. AVATAR + ACCOUNT HUB
    // ════════════════════════════════════════════════════════════════════
    function initials(name) {
        const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
        if (!parts.length) return '?';
        return (parts[0][0] + (parts[1] ? parts[1][0] : '')).toUpperCase();
    }
    // UX-A-04 (17 Dec 2026): connection state comes from the browser, is spelled out in words,
    // and has a shape cue. Before: a green/amber dot copied from a hidden legacy indicator that
    // never updated (setupNetworkListeners was never called), so it stayed green offline.
    const isOffline = () => navigator.onLine === false;
    function statusColor() { return isOffline() ? 'transparent' : 'var(--v6-ok)'; }
    function lastSyncText() {
        const t = parseInt(localStorage.getItem('s2g_last_sync_at') || '', 10);
        if (!t) return '';
        const d = new Date(t), now = new Date();
        const hm = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        return d.toDateString() === now.toDateString() ? hm : d.toLocaleDateString([], { day: 'numeric', month: 'short' }) + ' ' + hm;
    }
    function syncStateText(syncing) {
        const last = lastSyncText();
        if (isOffline()) return last ? `Offline · last synced ${last}` : 'Offline · not synced yet';
        if (syncing) return 'Checking for changes…';
        return last ? `Up to date · ${last}` : 'Not synced yet';
    }
    function offlineStrip(show) {
        let el = $('v6OfflineStrip');
        if (!el) {
            el = document.createElement('div'); el.id = 'v6OfflineStrip'; el.className = 'v6-offline-strip hidden';
            el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
            el.innerHTML = '<i class="fa-solid fa-cloud" aria-hidden="true"></i><span>Offline. Showing the spots and trips saved on this phone.</span>';
            document.body.appendChild(el);
        }
        if (show) {
            const row = document.querySelector('.v6-row1'); const r = row ? row.getBoundingClientRect() : { bottom: 56 };
            const chips = $('v6ChipRow'); const rc = chips ? chips.getBoundingClientRect() : r;
            el.style.top = Math.round(Math.max(r.bottom, rc.bottom) + 6) + 'px';
        }
        el.classList.toggle('hidden', !show);
    }
    function refreshAvatar() {
        const name = read.user();
        $('v6AvatarInitials').textContent = initials(name);
        $('v6HubInitials').textContent = initials(name);
        $('v6HubName').textContent = name || 'Profile';

        const col = statusColor();
        $('v6AvatarDot').style.background = col;
        $('v6HubSyncDot').style.background = col;
        $('v6AvatarDot').classList.toggle('is-offline', isOffline());
        $('v6HubSyncDot').classList.toggle('is-offline', isOffline());

        const syncTxt = ($('syncText') || {}).textContent || '';
        const busy = _syncing || (/checking|syncing|loading/i.test(syncTxt));
        $('v6HubSyncText').textContent = syncStateText(busy);
        $('v6HubSyncIco').classList.toggle('v6-spin', busy);

        const gps = ($('gpsBadgeText') || {}).textContent || '';
        const g = gps.trim().toLowerCase().replace(/\bgps\b/g, 'GPS');
        let live = false; try { live = !!gpsStatusCachedBool; } catch (_) {}
        const gTxt = g ? g.charAt(0).toUpperCase() + g.slice(1) : '—';
        $('v6HubGpsText').textContent = live ? gTxt + ' · Show me on the map' : gTxt + ' · Tap to turn on';

        const tb = $('tasksHudBadge');
        const n = tb && !tb.classList.contains('hidden') ? parseInt(tb.textContent, 10) || 0 : 0;
        $('v6AvatarBtn').setAttribute('aria-label', `Account: ${name || 'profile'}. ${isOffline() ? 'Offline' : 'Online'}.${n ? ` ${n} ${n === 1 ? 'task' : 'tasks'}.` : ''} Sync, tasks and settings`);
        const badge = $('v6AvatarBadge');
        badge.textContent = n > 9 ? '9+' : String(n);
        badge.classList.toggle('hidden', n === 0);
        const hc = $('v6HubTasksCount');
        hc.textContent = n > 99 ? '99+' : String(n);
        hc.classList.toggle('hidden', n === 0);
    }
    function openHub()  { refreshAvatar(); $('v6Hub').classList.remove('hidden'); $('v6HubBackdrop').classList.remove('hidden'); $('v6AvatarBtn').setAttribute('aria-expanded', 'true'); if (has('closeFabMenuIfOpen')) closeFabMenuIfOpen(); }
    function closeHub() { $('v6Hub').classList.add('hidden'); $('v6HubBackdrop').classList.add('hidden'); $('v6AvatarBtn').setAttribute('aria-expanded', 'false'); }   // A-31: avatar exposes its state
    function hubAction(act) {
        closeHub();
        // aap.js has a document-level "click outside closes drawer" listener.
        // Opening a drawer synchronously inside this click would let that
        // listener close it again in the same event — so open on the next tick.
        setTimeout(() => runHubAction(act), 0);
    }
    function runHubAction(act) {
        if (act === 'profile'  && has('toggleProfileDrawer'))   toggleProfileDrawer(true);
        if (act === 'sync') runSync();
        if (act === 'tasks'    && has('toggleTasksDrawer'))     toggleTasksDrawer(true);
        if (act === 'settings' && has('toggleSettingsMenu'))    toggleSettingsMenu(true);
        if (act === 'gps') {
            let live = false; try { live = !!gpsStatusCachedBool; } catch (_) {}
            if (live) {
                // GPS already on → take the user to their position on the map
                if (read.tab() !== 'map' && has('switchMasterMenuDashboardTab')) switchMasterMenuDashboardTab('map');
                setTimeout(() => { if (has('triggerRecenterToGpsHardwareAction')) triggerRecenterToGpsHardwareAction(); }, 120);
            } else if (has('handleGpsBadgeClickAction')) {
                // GPS off/denied → ask again (shows the existing help modal if blocked)
                handleGpsBadgeClickAction({ stopPropagation() {}, preventDefault() {} });
                toast('Turning on location…');
            }
        }
    }

    // ── Sync with visible progress + result ─────────────────────────────────
    let _syncing = false;
    async function runSync() {
        if (_syncing || !has('syncData')) return;
        _syncing = true;
        document.body.classList.add('v6-syncing');
        toast('Syncing your spots…', 0);
        const t0 = Date.now();
        try { await syncData(true); } catch (_) {}
        const wait = Math.max(0, 600 - (Date.now() - t0)); // avoid a flash for instant syncs
        setTimeout(() => {
            _syncing = false;
            document.body.classList.remove('v6-syncing');
            const offline = /offline/i.test((($('syncText') || {}).textContent) || '') || !navigator.onLine;
            const n = read.spots().length;
            toast(offline ? "Couldn't sync. You're offline, showing saved data."
                          : `Synced · ${n} ${n === 1 ? 'spot' : 'spots'}`, 2600, offline ? 'warn' : 'ok');
            refreshAll();
        }, wait);
    }

    // ── Toast ───────────────────────────────────────────────────────────────
    let _toastTimer = null;
    function toast(msg, ms = 2400, tone = '') {
        let el = $('v6Toast');
        if (!el) {
            el = document.createElement('div');
            el.id = 'v6Toast'; el.className = 'v6-toast'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
            document.body.appendChild(el);
        }
        el.textContent = msg;
        el.dataset.tone = tone;
        el.classList.add('is-on');
        clearTimeout(_toastTimer);
        if (ms) _toastTimer = setTimeout(() => el.classList.remove('is-on'), ms);
    }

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
    function chip({ label, icon, on, cls, x, count, act, val, title }) {
        return `<button class="v6-chip${on ? ' is-on' : ''}${cls ? ' ' + cls : ''}" data-act="${act}"` +
               (val != null ? ` data-val="${esc(val)}"` : '') +
               ` aria-pressed="${on ? 'true' : 'false'}"${title ? ` aria-label="${esc(title)}"` : ''}>` +
               (icon ? `<i class="${icon}" aria-hidden="true"></i>` : '') +
               (label ? `<span>${esc(label)}</span>` : '') +
               (count ? `<span class="v6-chip-count">${count}</span>` : '') +
               (x ? `<i class="fa-solid fa-xmark v6-chip-x" aria-hidden="true"></i>` : '') +
               `</button>`;
    }
    function renderChips() {
        const row = $('v6ChipRow');
        if (!row) return;
        const tab   = read.tab();
        const city  = read.cities()[0] || null;
        const si0 = $('v6SearchInput');
        if (si0) si0.placeholder = city ? `Search in ${city} or ask AI` : 'Search all cities or ask AI';   // UX-C-22: say the scope
        const cats  = read.cats();
        const itin  = read.itin();
        const ssAct = read.ssActive();
        const custom = read.ssFilters().filter(f => ssAct.has(f.id));
        const spotsTab = tab !== 'itinerary';

        let html = '';
        html += chip({ act: 'star', icon: 'fa-solid fa-star', label: 'Starred', on: read.starred(), cls: 'is-star' });
        html += chip({ act: 'city', icon: 'fa-solid fa-location-dot', label: city || 'All cities', on: !!city, title: 'Choose city' });

        if (spotsTab) {
            if (itin) {
                const it = read.itins().find(i => i.id === itin.itineraryId);
                const nm = it && (it.title || it.name);
                // V6: "Day 1 · Tue 14 Jul" (itinerary name lives in the day bar / day sheet)
                const dc = typeof window.v6ItinDayContext === 'function' ? window.v6ItinDayContext() : null;
                const dd = dc && dc.day && dc.day.date ? new Date(dc.day.date + 'T00:00:00') : null;
                const lbl = dc ? `Day ${dc.dayNo}${dd && !isNaN(dd) ? ' · ' + dd.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' }) : (nm ? ' · ' + nm : '')}`
                               : `Day ${(itin.dayIndex || 0) + 1}${nm ? ' · ' + nm : ''}`;
                html += chip({ act: 'itin-off', icon: 'fa-solid fa-route', label: lbl, on: true, x: true, title: 'Remove itinerary day filter' });
            }
            custom.forEach(f => {
                html += chip({ act: 'custom-off', val: f.id, icon: f.source === 'keyword' ? 'fa-solid fa-magnifying-glass' : 'fa-solid fa-wand-magic-sparkles', label: f.name, on: true, x: true, title: `Remove ${f.name} filter` });
            });
            // Active categories first, then the most common ones for this city.
            // While an itinerary day is on, categories are paused → no category chips.
            const quick = itin ? [] : cats.slice();
            if (!itin) topCategories(city, 3).forEach(c => { if (!quick.includes(c)) quick.push(c); });
            quick.slice(0, itin ? 0 : Math.max(3, cats.length)).forEach(c => {
                html += chip({ act: 'cat', val: c, label: c, on: cats.includes(c) });
            });
        }

        const total = (spotsTab ? cats.length + (itin ? 1 : 0) + custom.length : 0) + (city ? 1 : 0);
        html += chip({ act: 'filters', icon: 'fa-solid fa-sliders', label: total ? '' : 'Filters', count: total || 0, title: 'All filters' });
        row.innerHTML = html;
    }
    function chipAction(btn) {
        const act = btn.dataset.act, val = btn.dataset.val;
        if (act === 'star' && has('togglePriorityFilterCapsule')) togglePriorityFilterCapsule();
        if ((act === 'city' || act === 'filters') && has('openUnifiedFilterSheet')) openUnifiedFilterSheet();
        if (act === 'cat' && has('_filterSheetSelectCategory')) _filterSheetSelectCategory(val, document.createElement('button'));
        if (act === 'custom-off' && has('activateCustomFilter')) activateCustomFilter(val);
        if (act === 'itin-off') clearItineraryFilter();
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

        // map.js rewrites the widget's innerHTML, so read from the widget itself
        const tm = ((ww && ww.textContent) || '').match(/(-?\d+)\s*°\s*C/i);
        $('v6InfoWeatherText').textContent = tm ? tm[1] + '°' : '—°';
        const wi = ww && ww.querySelector('i');
        if (wi && tm) {
            const faCls = Array.from(wi.classList).filter(c => /^fa-/.test(c) && c !== 'fa-solid').join(' ');
            $('v6InfoWeatherIcon').className = 'fa-solid ' + (faCls || 'fa-cloud');
        }
        const fx = (($('mapCurrencyRateA') || {}).textContent || '').trim();
        $('v6InfoCurrencyText').textContent = (!fx || /^exchange$/i.test(fx)) ? 'Currency' : fx;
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
    function fmtDist(km) { return km < 1 ? Math.round(km * 1000 / 10) * 10 + ' m' : (km < 10 ? km.toFixed(1) : Math.round(km)) + ' km'; }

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
            pill.classList.toggle('is-empty', emptyMode);
            if (emptyMode) {
                const info = has('v6EmptyInfo') ? v6EmptyInfo() : { names: [], doneOnly: 0 };
                pill.dataset.mode = info.doneOnly ? 'done' : 'clear';
                $('v6SpotsPillText').textContent = info.doneOnly ? `All matching spots are done · Show them` : 'No spots match · Clear filters';
                pill.setAttribute('aria-label', info.doneOnly ? 'All matching spots are done. Show done spots'
                    : `No spots match${info.names.length ? ' ' + info.names.join(', ') : ''}. Clear filters`);
                pill.classList.remove('hidden');
                return;
            }
            pill.dataset.mode = 'list';
            pill.setAttribute('aria-label', 'List spots in view');
            $('v6SpotsPillText').textContent = n === 1 ? '1 spot here' : `${n} spots here`;
            pill.classList.toggle('hidden', n === 0);
        }, 120);
    }
    window.v6RefreshSpotsPill = () => refreshSpotsPill();   // batch 7: filters changed → empty pill may apply
    function isStarred(s) { return ['high', '🔥', 'must do', 'starred'].includes(String(s.priority || '').toLowerCase()); }

    function openSpotsSheet() {
        const items = spotsInView();
        const m = read.map();
        // Distance from you when you're inside the visible area, otherwise from the map centre
        const up = read.userPos();
        const origin = (up && m && m.getBounds().contains(up)) ? up
                     : (m ? [m.getCenter().lat, m.getCenter().lng] : null);
        items.forEach(it => { it.d = origin ? distKm(origin, [it.lat, it.lon]) : 0; });
        items.sort((a, b) => (isStarred(b.spot) - isStarred(a.spot)) || (a.d - b.d));

        $('v6SpotsSheetTitle').textContent = `${items.length} ${items.length === 1 ? 'spot' : 'spots'} in view`;
        const list = $('v6SpotsList');
        if (!items.length) {
            list.innerHTML = '<div class="v6-empty">No spots in this area. Zoom out or change filters.</div>';
        } else {
            list.innerHTML = items.slice(0, 150).map((it, i) => {
                const s = it.spot;
                const cat = String(s.category || '').split(',')[0].trim();
                const done = String(s.status || '').toLowerCase().trim() === 'done';
                return `<button class="v6-spot-row" data-i="${i}"${done ? ' style="opacity:.5"' : ''}>` +
                    `<span class="v6-spot-ico"><i class="fa-solid ${catIcon(cat)}" aria-hidden="true"></i></span>` +
                    `<span class="v6-spot-main"><span class="v6-spot-name">${esc(s.spot_name || 'Untitled spot')}</span>` +
                    `<span class="v6-spot-meta">${isStarred(s) ? '<i class="fa-solid fa-star v6-spot-star"></i> ' : ''}${esc(cat || 'Spot')}${done ? ' · Done' : ''}</span></span>` +
                    (origin ? `<span class="v6-spot-dist">${fmtDist(it.d)}</span>` : '') +
                    `</button>`;
            }).join('');
            list._items = items;
        }
        list.scrollTop = 0;
        $('v6SpotsOverlay').classList.remove('hidden');
        requestAnimationFrame(() => $('v6SpotsSheet').classList.add('is-open'));
        if (has('closeFabMenuIfOpen')) closeFabMenuIfOpen();
        if (has('_setFabsVisible')) _setFabsVisible(false);
    }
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
        const all = users();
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
        switchUserSessionViaSettings();       // keeps the existing confirm + reload flow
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
    //  8. DIRECTIONS SHEET — the Route Planner, opened from the + menu
    // ════════════════════════════════════════════════════════════════════
    window.v6OpenRouteSheet = function () {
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
    window.v6Sync = function () { runSync(); };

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
        head.innerHTML = '<span><i class="fa-solid fa-star" aria-hidden="true"></i> Sky overlay</span>' +
                         '<span id="v6SkyNote" class="v6-skybar-note"></span>' +
                         '<button class="v6-skybar-x" aria-label="Turn off sky overlay"><i class="fa-solid fa-xmark"></i></button>';
        pill.firstElementChild.prepend(head);
        head.querySelector('.v6-skybar-x').addEventListener('click', e => {
            e.stopPropagation();
            if (has('sgTurnOffHeatmap')) sgTurnOffHeatmap(); else if (skyOn() && has('sgToggleHeatmap')) sgToggleHeatmap();
            setTimeout(syncSky, 50);
        });
        pill.setAttribute('role', 'button');
        pill.setAttribute('aria-label', 'Sky overlay settings');
    }

    // Quick-amount chips show the "you pay" currency symbol (€10, €50 …)
    function syncQuickAmounts() {
        const sym = (($('cdConvFromSymbol') || {}).textContent || '').trim();
        document.querySelectorAll('#v6QuickAmounts button').forEach(b => {
            const n = b.getAttribute('onclick').match(/\((\d+)\)/);
            if (n) b.textContent = sym + Number(n[1]).toLocaleString();
        });
    }

    // ════════════════════════════════════════════════════════════════════
    //  10. LANDING — one-tap profile list + create profile
    // ════════════════════════════════════════════════════════════════════
    function renderLanding() {
        const list = $('v6LandingProfiles');
        if (!list) return;
        const all = users();
        const has1 = all.length > 0;
        $('loginDropdownContainer').classList.toggle('hidden', !has1);
        $('loginDividerLine').classList.toggle('hidden', !has1);
        list.innerHTML = all.map(u =>
            `<button class="v6-row v6-prof-row" role="listitem" data-user="${esc(u)}">` +
            `<span class="v6-ava">${esc(initials(u))}</span>` +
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
    function closeDialog(val) {
        const el = $('v6Dialog'); if (el) el.classList.add('hidden');
        const r = _dlgResolve; _dlgResolve = null; if (r) r(val);
    }
    function openDialog({ title, body, action = 'OK', cancel = null, tone = 'info', danger = false }) {
        const el = dialogEl();
        if (_dlgResolve) closeDialog(false);
        const t = danger ? 'danger' : tone;
        $('v6DlgIcon').className = 'v6-dlg-icon is-' + t;
        $('v6DlgIcon').innerHTML = `<i class="fa-solid ${TONE_ICON[t] || TONE_ICON.info}"></i>`;
        $('v6DlgTitle').textContent = title || '';
        $('v6DlgBody').textContent = body || '';
        $('v6DlgBody').classList.toggle('hidden', !body);
        const a = $('v6DlgAction'); a.textContent = action; a.classList.toggle('is-danger', !!danger);
        const c = $('v6DlgCancel'); c.textContent = cancel || 'Cancel'; c.classList.toggle('hidden', !cancel);
        el.classList.remove('hidden');
        setTimeout(() => a.focus(), 30);
        return new Promise(res => { _dlgResolve = res; });
    }
    window.v6Alert = (title, body, tone = 'info') => openDialog({ title, body, tone, action: 'OK' }).then(() => {});
    window.v6Confirm = ({ title, body, action = 'Confirm', cancel = 'Cancel', danger = false }) =>
        openDialog({ title, body, action, cancel, danger, tone: danger ? 'danger' : 'warn' });
    window.v6Toast = (msg, ms, tone) => toast(msg, ms, tone);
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
        si.addEventListener('input', () => { updateSearchMode(); hideSearchMsg(); });
        // UX-C-22: clear button + the placeholder names the current scope
        const sc = $('v6SearchClear');
        if (sc) sc.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); si.value = ''; updateSearchMode(); hideSearchMsg(); si.focus(); });
        // isComposing: Enter that confirms a Japanese/Chinese keyboard candidate must not submit (UX-C-01)
        si.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); submitSearch(); } });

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
            else openSpotsSheet();
        });
        $('v6SpotsOverlay').addEventListener('click', closeSpotsSheet);
        $('v6SpotsSheetClose').addEventListener('click', closeSpotsSheet);
        $('v6SpotsList').addEventListener('click', e => { const r = e.target.closest('.v6-spot-row'); if (r) pickSpot(+r.dataset.i); });

        // Profile sheet
        $('v6ProfileList').addEventListener('click', e => { const r = e.target.closest('.v6-prof-row'); if (r) switchTo(r.dataset.user); });
        after('toggleProfileDrawer', () => {
            const open = !$('profileDrawer').classList.contains('hidden');
            if (open) { renderProfile(); window.v6ToggleRename(false); }
        });
        after('_fillUserDropdowns', () => { if (!$('profileDrawer').classList.contains('hidden')) renderProfile(); });

        // Directions sheet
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
            t.textContent = _syncing ? 'Syncing…' : 'Get the latest spots from the sheet';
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
        renderLanding();

        // Weather · sky · currency
        buildSkyBar();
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
            if (!ww || /\d\s*°\s*C/i.test(ww.textContent)) return;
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
