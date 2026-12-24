// UX-0-20 (batch 37, 23 Dec 2026): dates and times here use s2gUiLocale() / s2gTimeOpts() (aap.js), so they follow the phone's
// locale and 12/24 h. Before: [] / undefined (browser default) or forced 'en-US'.
// ================================================================
//  spots_v6.js  —  Save2Go V6 · Saved Spots tab
//
//  Replaces renderList() / renderListAnimated() with a compact, grouped
//  library list:
//    • rows (~76 px) instead of 295 px flip cards
//    • sort: Automatic · Area (named after a well-known spot) · Nearby · Category · Name · Newest
//      — default follows context: Nearby when you're in the city, else Area
//    • quick chips: Open now / Open today · Needs booking · Has ticket ·
//      No location (with counts)
//    • duplicate rows (same place saved twice) fold into one row
//    • itinerary-day mode: the day's stops in order, with times
//    • tap → the same V6 spot card as the map; star from the row
//    • Undo for star / visited everywhere (wraps updateCloudAction)
//  Reads the existing filters (city, starred, categories, AI / keyword
//  search, hide-done, itinerary day) through getFilteredDatasetRows().
// ================================================================
(function () {
    'use strict';

    const $ = id => document.getElementById(id);
    const has = n => typeof window[n] === 'function';
    const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const P = () => window.v6Planner;
    const LS_SORT = 'v6_spots_sort';
    const spotsAll = () => { try { return travelSpots || []; } catch (_) { return []; } };
    const isStar = s => ['high', '🔥', 'must do', 'starred'].includes(String((s && s.priority) || '').toLowerCase());
    const isDone = s => String((s && s.status) || '').toLowerCase().trim() === 'done';
    const today = () => (has('_getLocalYMD') ? _getLocalYMD(0) : new Date().toISOString().slice(0, 10));
    const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
    const fmtT = m => new Date(2000, 0, 1, 0, Math.round(m % 1440)).toLocaleTimeString(s2gUiLocale(), s2gTimeOpts());
    const kmTxt = d => s2gFmtDistance(d * 1000);   // UX-B-37 (batch 16): one formatter (aap.js)
    function coords(s) { const la = parseFloat(String(s.latitude ?? '').trim()), lo = parseFloat(String(s.longitude ?? '').trim()); return (!isNaN(la) && !isNaN(lo) && !(la === 0 && lo === 0)) ? { lat: la, lon: lo } : null; }
    function km(a, b) { if (!a || !b) return null; const R = 6371, r = x => x * Math.PI / 180; const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lon - a.lon) / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); }
    function gps() { try { return (gpsStatusCachedBool && userLat && userLon) ? { lat: +userLat, lon: +userLon } : null; } catch (_) { return null; } }
    const norm = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\b(the|le|la|les|l|de|des|du|d)\b|[^a-z0-9]/g, '');
    const firstCat = s => String(s.category || 'Other').split(',')[0].trim() || 'Other';
    const ICONS = [[/photo/, 'fa-camera'], [/food|restaurant|cafe|café|bakery/, 'fa-utensils'], [/viewpoint|view|sunset/, 'fa-binoculars'], [/museum|gallery|culture/, 'fa-building-columns'],
        [/landmark|monument|church|cathedral|palace|castle/, 'fa-landmark'], [/nature|park|garden|beach|lake|mountain/, 'fa-leaf'], [/shop|market/, 'fa-bag-shopping'],
        [/activity|tour|sport/, 'fa-person-hiking'], [/relax|spa/, 'fa-spa'], [/night|bar|club|drink/, 'fa-martini-glass'], [/village|town/, 'fa-house-chimney'], [/camp/, 'fa-campground'], [/hotel|stay/, 'fa-bed']];
    const iconFor = s => { const c = String(s.category || '').toLowerCase(); const m = ICONS.find(([re]) => re.test(c)); return m ? m[1] : 'fa-location-dot'; };

    // booking text → does it actually need booking?
    const NEEDS_BOOK = /\b(book|reserv|ticket|timed entry|time slot)/i, NEEDS_WORD = /\b(recommend|required|essential|advance|must|mandatory|necessary|sell out|sells out|advised)/i, NO_BOOK = /\b(no (booking|reservation|tickets?)|not required|no need to book|free entry|free admission|freely accessible)\b/i;
    function needsBooking(s) { const t = String(s.booking_requirement || ''); if (!t || t === 'N/A') return false; if (NO_BOOK.test(t.slice(0, 80)) && !/\bbut\b|however/i.test(t)) return false; return NEEDS_BOOK.test(t) && NEEDS_WORD.test(t); }
    const hasTicket = s => { const u = String(s.ticket_url || '').trim(); return !!u && u !== 'N/A' && /^https?:/i.test(u); };

    // ── state ────────────────────────────────────────────────────────────────
    const chipsOn = new Set();   // 'open' | 'book' | 'ticket' | 'noloc'
    let sortMode = localStorage.getItem(LS_SORT) || 'auto';
    let lastSig = '', clusterCache = null;

    // Are we in the city right now? (decides default sort + "open now" vs "today")
    function nearSet(rows) {
        const g = gps(); if (!g) return false;
        const pts = rows.map(coords).filter(Boolean); if (!pts.length) return false;
        return pts.some(p => km(g, p) < 30);
    }
    function effectiveSort(rows) { if (sortMode !== 'auto') return sortMode; return nearSet(rows) ? 'near' : 'area'; }

    // Opening status (planner parser). When away: today's hours; when near: now.
    function status(s, near, onDate) {
        if (!P()) return null;
        const hr = P().hoursFor(s, P().catInfo(s.category), onDate || today());
        if (!hr.real) return null;
        if (!hr.ranges.length) return { cls: 'warn', txt: onDate ? 'Closed that day' : 'Closed today', open: false, today: false };
        const n = nowMin();
        const cur = hr.ranges.find(r => n >= r[0] && n < r[1]);
        const all24 = hr.ranges.some(r => r[0] === 0 && r[1] >= 1440);
        if (all24) return { cls: 'ok', txt: 'Open 24 h', open: true, today: true };
        if (near) {
            if (cur) return { cls: 'ok', txt: cur[1] - n <= 60 ? `Closes ${fmtT(cur[1])}` : `Open until ${fmtT(cur[1])}`, open: true, today: true };
            const nx = hr.ranges.find(r => r[0] > n);
            return nx ? { cls: '', txt: `Opens ${fmtT(nx[0])}`, open: false, today: true } : { cls: 'warn', txt: 'Closed for today', open: false, today: false };
        }
        // hide the small after-midnight tail of the previous day ("00:00–02:00") when the day has its own hours
        const rs = hr.ranges.length > 1 ? hr.ranges.filter(r => !(r[0] === 0 && r[1] <= 360)) : hr.ranges;
        return { cls: '', txt: `${onDate ? 'Open' : 'Today'} ${rs.map(r => fmtT(r[0]) + '–' + fmtT(r[1])).join(', ')}`, open: !!cur, today: true };
    }

    // ── duplicates: same place saved more than once → one row ───────────────
    function fold(rows) {
        const out = [], byName = new Map();
        rows.forEach(s => {
            const k = norm(s.spot_name) + '|' + (s.city || '');
            const c = coords(s);
            const list = byName.get(k) || [];
            // only fold when both have a location and sit within 400 m (generic names like "All of Paris" stay separate)
            const twin = c && list.find(o => { const oc = coords(o.s); return oc && km(c, oc) < 0.4; });
            // UX-E-16 (batch 40, 23 Dec 2026): visited no longer swaps the top row (before: marking it visited put the unvisited
            // twin on top, so the tap looked ignored); starred still leads.
            if (twin) { twin.twins.push(s); if (isStar(s) && !isStar(twin.s)) { twin.twins.push(twin.s); twin.twins.splice(twin.twins.indexOf(s), 1); twin.s = s; } return; }
            const o = { s, twins: [] }; list.push(o); byName.set(k, list); out.push(o);
        });
        return out;
    }

    // ── areas: dense neighbourhoods named after a well-known spot ───────────
    function areas(items) {
        const sig = items.map(o => o.s.rowid + (isDone(o.s) ? 'd' : '') + (isStar(o.s) ? 's' : '')).join(',');   // UX-E-31 (batch 21): state in the key, so a cached group never shows a stale copy
        if (clusterCache && clusterCache.sig === sig) return clusterCache.groups;
        const pts = items.filter(o => coords(o.s));
        const noLoc = items.filter(o => !coords(o.s));
        const C = pts.map(o => coords(o.s));
        const dens = C.map((p, i) => C.reduce((a, q) => a + (km(p, q) <= 1 ? 1 : 0), 0) + (isStar(pts[i].s) ? 3 : 0));
        // city centre = densest point → far groups are labelled with distance
        let centre = null, best = -1; dens.forEach((d, i) => { if (d > best) { best = d; centre = C[i]; } });
        const order = pts.map((o, i) => i).sort((a, b) => dens[b] - dens[a]);
        const used = new Set(), groups = [];
        const notable = o => (isStar(o.s) ? 4 : 0) + (/landmark|monument|museum|viewpoint/i.test(o.s.category || '') ? 2 : 0) - String(o.s.spot_name).length / 40;
        order.forEach(i => {
            if (used.has(i)) return;
            const seed = C[i];
            const members = order.filter(j => !used.has(j) && km(seed, C[j]) <= 1.2);
            members.forEach(j => used.add(j));
            const ms = members.map(j => pts[j]);
            const name = ms.slice().sort((a, b) => notable(b) - notable(a))[0].s.spot_name;
            const short = String(name).split(/\s[-–(|,]/)[0].slice(0, 34);
            const d = centre ? km(centre, seed) : 0;
            groups.push({ key: 'a' + i, label: d > 40 ? `${short} · ${kmTxt(d)} away` : `Near ${short}`, far: d > 40, dist: d, items: ms });
        });
        // small city groups (< 4) → "Elsewhere in the city"; far spots re-grouped by town (25 km)
        const city = groups.filter(g => !g.far);
        const big = city.filter(g => g.items.length >= 4).sort((a, b) => b.items.length - a.items.length);
        const tiny = city.filter(g => g.items.length < 4);
        const out = big.slice();
        // UX-E-20 (batch 33, 23 Dec 2026): one label pattern — "Near X" / "Elsewhere" / "X · 75 km away" / "Further away".
        // Before: "Elsewhere in the city", a catch-all "Spots", "Giverny area · 75 km out", "Further out".
        if (tiny.length) out.push({ key: 'tiny', label: big.length ? 'Elsewhere' : 'Around the centre', items: tiny.flatMap(g => g.items) });
        const farItems = groups.filter(g => g.far).flatMap(g => g.items);
        const towns = [], left = new Set(farItems);
        farItems.slice().sort((a, b) => notable(b) - notable(a)).forEach(o => {
            if (!left.has(o)) return;
            const c0 = coords(o.s);
            const ms = farItems.filter(x => left.has(x) && km(c0, coords(x.s)) <= 25);
            ms.forEach(x => left.delete(x));
            towns.push({ items: ms, d: centre ? km(centre, c0) : 0, name: String(o.s.spot_name).split(/\s[-–(|,]/)[0].slice(0, 28) });
        });
        towns.sort((a, b) => a.d - b.d);
        const further = [];
        towns.forEach((t, k) => { if (t.items.length >= 3) out.push({ key: 'f' + k, label: `${t.name} · ${kmTxt(t.d)} away`, items: t.items }); else further.push(...t.items); });
        if (further.length) out.push({ key: 'further', label: 'Further away', items: further.sort((a, b) => km(centre, coords(a.s)) - km(centre, coords(b.s))) });
        if (noLoc.length) out.push({ key: 'noloc', label: 'No location yet', items: noLoc });
        clusterCache = { sig, groups: out };
        return out;
    }

    // ── UX-E-34 (batch 11): what's new. Baseline = highest id seen; it moves up once it is 24 h old,
    //    so a spot added on this device or by AI / another device shows "New" for 24–48 h. ──
    const LS_NEW = 'v6_spots_new_base';
    const idNum = s => { const n = parseInt(s && s.rowid, 10); return isNaN(n) ? -1 : n; };
    let newBase = null;
    function refreshNewBase(all) {
        const max = all.reduce((m, s) => Math.max(m, idNum(s)), -1); if (max < 0) return;
        try { newBase = JSON.parse(localStorage.getItem(LS_NEW) || 'null'); } catch (_) { newBase = null; }
        if (!newBase || typeof newBase.max !== 'number' || Date.now() - newBase.at > 864e5 || newBase.max > max) {
            newBase = { max, at: Date.now() };
            try { localStorage.setItem(LS_NEW, JSON.stringify(newBase)); } catch (_) {}
        }
    }
    const newSince = s => !!newBase && idNum(s) > newBase.max;

    // ── grouping per sort mode ───────────────────────────────────────────────
    let cityCentre = null;
    function rank(o, near) {
        const s = o.s, st = o.st;
        const c = coords(s);
        const far = cityCentre && c && km(cityCentre, c) > 40;
        // UX-E-31 (batch 21): a row just marked visited keeps its place until its Undo window ends
        return (isDone(s) && !keepIds.has(String(s.rowid)) ? 1000 : 0) + (far ? 500 : 0) + (!c ? 300 : 0) - ((keepStar.has(String(s.rowid)) ? keepStar.get(String(s.rowid)) : isStar(s)) ? 100 : 0) - (st && st.open ? 10 : 0);   // UX-E-37 (batch 42): rank by the star it had until the Undo window ends
    }
    function centreOf(items) {
        const C = items.map(o => coords(o.s)).filter(Boolean); if (!C.length) return null;
        let best = null, bd = -1;
        const sample = C.length > 250 ? C.filter((_, i) => i % Math.ceil(C.length / 250) === 0) : C;
        sample.forEach(p => { const d = sample.reduce((a, q) => a + (km(p, q) <= 2 ? 1 : 0), 0); if (d > bd) { bd = d; best = p; } });
        return best;
    }
    function grouped(items, mode, near) {
        const g = gps();
        if (mode === 'near') {
            if (!g) return null;
            // UX-B-37 (batch 23, 22 Dec 2026): mile bands when Distance units is miles (was km labels only)
            const bands = (typeof s2gDistanceUnit === 'function' && s2gDistanceUnit() === 'mi')
                ? [['Within ¼ mi', 0.402], ['Within 1 mi', 1.609], ['Within 5 mi', 8.047], ['Within 30 mi', 48.28], ['Further away', Infinity]]
                : [['Within 500 m', 0.5], ['Within 2 km', 2], ['Within 10 km', 10], ['Within 50 km', 50], ['Further away', Infinity]];
            const out = bands.map(([label]) => ({ key: label, label, items: [] }));
            const noLoc = { key: 'noloc', label: 'No location yet', items: [] };
            items.forEach(o => { const c = coords(o.s); if (!c) return noLoc.items.push(o); o.d = km(g, c); out[bands.findIndex(b => o.d <= b[1])].items.push(o); });
            out.forEach(grp => grp.items.sort((a, b) => (isDone(a.s) - isDone(b.s)) || a.d - b.d));
            return out.concat(noLoc).filter(x => x.items.length);
        }
        if (mode === 'cat') {
            const m = new Map();
            items.forEach(o => { const k = firstCat(o.s); if (!m.has(k)) m.set(k, []); m.get(k).push(o); });
            return [...m.entries()].sort((a, b) => b[1].length - a[1].length).map(([k, arr]) => ({ key: 'c' + k, label: k, items: arr.sort((a, b) => rank(a, near) - rank(b, near) || a.s.spot_name.localeCompare(b.s.spot_name)) }));
        }
        // UX-E-34 (batch 11, 18 Dec 2026): "Newest first" — one flat list by id (the sheet's id column
        // is max+1 on every append, so it is the add order). A folded row counts as new as its newest save.
        if (mode === 'new') {
            const newest = o => o.s._pending ? Infinity : Math.max(idNum(o.s), ...o.twins.map(idNum));   // UX-E-05 (batch 21): a just-saved row is newest
            return [{ key: 'new', label: 'Newest first', items: items.slice().sort((a, b) => newest(b) - newest(a)) }];
        }
        if (mode === 'az') {
            const m = new Map();
            items.slice().sort((a, b) => String(a.s.spot_name).localeCompare(String(b.s.spot_name), undefined, { sensitivity: 'base' })).forEach(o => {
                let k = String(o.s.spot_name).normalize('NFD').replace(/[̀-ͯ]/g, '').charAt(0).toUpperCase(); if (!/[A-Z]/.test(k)) k = '#';
                if (!m.has(k)) m.set(k, []); m.get(k).push(o);
            });
            return [...m.entries()].map(([k, arr]) => ({ key: 'l' + k, label: k, items: arr }));
        }
        return areas(items).map(gr => Object.assign({}, gr, { items: gr.items.slice().sort((a, b) => rank(a, near) - rank(b, near)) }));
    }

    // ════════════════════════════════════════════════════════════════════
    //  RENDER
    // ════════════════════════════════════════════════════════════════════
    function dayContext() {
        try {
            const f = activeItineraryFilter; if (!f) return null;
            const it = (savedItineraries || []).find(i => i.id === f.itineraryId); const day = it && it.days[f.dayIndex]; if (!day) return null;
            return { it, day, idx: f.dayIndex };
        } catch (_) { return null; }
    }
    // UX-E-17 (17 Dec 2026): an empty library has three honest states instead of an endless spinner.
    // Before: no spots → "Loading your spots…" spinner forever, even when the server said "none"
    // or the load had failed. Now: loading (max 10 s) → "No saved spots yet" + actions, or
    // "Couldn't load your spots" + Retry.
    let emptyTimer = null;
    function emptyLibrary() {
        const sync = window.s2gSpotsSync || { state: 'loading', at: Date.now() };
        const waited = Date.now() - (sync.at || Date.now());
        if (emptyTimer) { clearTimeout(emptyTimer); emptyTimer = null; }
        if (sync.state === 'loading' && waited < 10000) {
            emptyTimer = setTimeout(() => { emptyTimer = null; if (!spotsAll().length) render(); }, 10000 - waited + 50);
            return `<div class="v6-empty-card" role="status" aria-live="polite" aria-busy="true">
                <div class="v6-skel-rows" aria-hidden="true"><div></div><div></div><div></div></div>
                <div class="v6-row-sub">Loading your spots…</div></div>`;
        }
        if (sync.state === 'ok') {
            return `<div class="v6-empty-card v6-empty-first" role="status">
                <i class="fa-solid fa-map-location-dot" aria-hidden="true"></i>
                <div class="v6-row-title">No saved spots yet</div>
                <div class="v6-row-sub">Save spots you want to visit. They show up here and on the map, ready to plan into days.</div>
                <button class="v6-btn v6-btn-primary" data-act="addspot"><i class="fa-solid fa-plus" aria-hidden="true"></i> Add a spot</button>
                <button class="v6-btn v6-btn-ghost" data-act="aiadd"><i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i> Paste a link or note</button></div>`;
        }
        const slow = sync.state === 'loading';
        return `<div class="v6-empty-card" role="alert">
            <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>
            <div class="v6-row-title">${slow ? 'This is taking longer than usual' : 'Couldn\u2019t load your spots'}</div>
            <div class="v6-row-sub">${navigator.onLine === false ? 'You\u2019re offline. Connect to the internet and try again.' : 'Check your connection and try again.'}</div>
            <button class="v6-btn v6-btn-primary" data-act="retryload"><i class="fa-solid fa-arrows-rotate" aria-hidden="true"></i> Try again</button></div>`;
    }
    let lastFiltHidden = 0, lastDoneHidden = 0, lastRowIds = [];   // lastRowIds: UX-E-31 (batch 21)
    function doneOnlyCount() { try { return has('v6EmptyInfo') ? (v6EmptyInfo().doneOnly || 0) : 0; } catch (_) { return 0; } }
    function render() {
        const box = $('gesture-touch-container'); if (!box) return;
        const keep = box.scrollTop;
        box.querySelectorAll('.dynamic-card-node, .dynamic-tailpiece-node, .dynamic-empty-node, .dynamic-spacer-node, .v6-sl').forEach(el => el.remove());
        const wrap = document.createElement('div'); wrap.className = 'v6-sl'; box.appendChild(wrap);

        if (!spotsAll().length) { wrap.innerHTML = emptyLibrary(); paintHead([], [], null); bind(wrap); return; }
        let rows = has('getFilteredDatasetRows') ? getFilteredDatasetRows() : spotsAll();
        // UX-E-31 (batch 21, 21 Dec 2026): a row just marked visited from the list stays where it is while
        // its Undo snack is up, even when done spots are hidden (it leaves on the next render after 8 s).
        let kept = 0;
        if (keepIds.size) { const have = new Set(rows.map(x => String(x.rowid))); const extra = spotsAll().filter(x => keepIds.has(String(x.rowid)) && !have.has(String(x.rowid))); kept = extra.length; if (kept) {
            rows = rows.concat(extra);
        } }
        // while a row is kept, feed rows in the previous render's order (getFilteredDatasetRows reorders when a
        // spot becomes done), so ties and area groups don't reshuffle under the finger
        if (keepIds.size && lastRowIds.length) { const prev = new Map(lastRowIds.map((id, i) => [id, i])); const pos = x => (prev.has(String(x.rowid)) ? prev.get(String(x.rowid)) : 1e9); rows = rows.slice().sort((a, b) => pos(a) - pos(b)); }
        lastRowIds = rows.map(x => String(x.rowid));
        refreshNewBase(spotsAll().filter(x => !x._pending));
        const near = nearSet(rows);
        const dc = dayContext();
        // UX-E-19 (batch 33, 23 Dec 2026): a day plan shows every stop with the plan's own numbers.
        // Before: "Hide done" and "Starred only" still applied, so the list said "K stops in plan order"
        // for only the visible ones and renumbered them 1..K (Day 2 of Test_1 with Starred only: 0 of 8,
        // "No starred spots here"). Now: all stops in the plan, numbered as in the Itinerary tab, with a
        // note when filters would have hidden some, and "N stops not found" when a spot was removed.
        let dayInfo = null;
        if (dc) {
            const vis = new Set(rows.map(x => String(x.rowid)));
            const allById = new Map(spotsAll().map(x => [String(x.rowid), x]));
            const T = dc.day.timeline || [];
            const seen = new Set(), dayRows = [];
            T.forEach(x => { const s0 = allById.get(String(x.rowid)); if (s0 && !seen.has(String(x.rowid))) { seen.add(String(x.rowid)); dayRows.push(s0); } });
            let st0 = false; try { st0 = !!showStarredOnly; } catch (_) {}
            const hiddenRows = dayRows.filter(x => !vis.has(String(x.rowid)));
            dayInfo = { total: T.length, missing: T.filter(x => !allById.has(String(x.rowid))).length,
                hidden: hiddenRows.length, hidDone: hiddenRows.filter(isDone).length, hidStar: st0 ? hiddenRows.filter(x => !isStar(x)).length : 0 };
            rows = dayRows;
        }
        // a day's plan shows every stop as planned (no folding)
        let items = dc ? rows.map(s => ({ s, twins: [] })) : fold(rows);
        // quick chips
        const count = { open: 0, book: 0, ticket: 0, noloc: 0 };
        items.forEach(o => { const st = status(o.s, dc ? false : near, dc ? dc.day.date : null); o.st = st; if (st && (near ? st.open : st.today)) count.open++; if (needsBooking(o.s)) count.book++; if (hasTicket(o.s)) count.ticket++; if (!coords(o.s)) count.noloc++; });
        const pass = o => (!chipsOn.has('open') || (o.st && (near ? o.st.open : o.st.today))) && (!chipsOn.has('book') || needsBooking(o.s)) && (!chipsOn.has('ticket') || hasTicket(o.s)) && (!chipsOn.has('noloc') || !coords(o.s));
        const shown = dc ? items : items.filter(pass);
        paintHead(rows, shown, { count, near, dc, total: items.length });

        if (!shown.length && dc) {   // UX-E-19 (batch 33): an empty day names the day
            wrap.innerHTML = `<div class="v6-empty-card"><i class="fa-regular fa-calendar" aria-hidden="true"></i><div class="v6-row-title">Day ${dc.idx + 1} of ${esc(dc.it.title)} has no stops yet</div>${dayInfo && dayInfo.missing ? `<div class="v6-row-sub">${dayInfo.missing} ${dayInfo.missing === 1 ? 'stop is' : 'stops are'} no longer in your saved spots.</div>` : ''}<button class="v6-btn v6-btn-ghost" data-act="dayoff">Show all spots</button></div>`;
            bind(wrap); return;
        }
        if (!shown.length) {
            let starOnly = false; try { starOnly = !!showStarredOnly; } catch (_) {}
            let html0;
            if (chipsOn.size) html0 = `<i class="fa-regular fa-folder-open"></i><div class="v6-row-title">Nothing matches these quick filters</div><button class="v6-btn v6-btn-ghost" data-act="clearchips">Clear quick filters</button>`;
            else if (starOnly) html0 = `<i class="fa-regular fa-star"></i><div class="v6-row-title">No starred spots here</div><div class="v6-row-sub">Tap the star on any spot to keep it in this list.</div><button class="v6-btn v6-btn-ghost" data-act="allstars">Show all spots</button>`;
            else if (doneOnlyCount()) html0 = `<i class="fa-solid fa-circle-check"></i><div class="v6-row-title">All your spots here are visited</div><div class="v6-row-sub">Visited spots are hidden by default.</div><button class="v6-btn v6-btn-ghost" data-act="showdone">Show visited spots</button>`;   // UX-C-28 (batch 9)
            else if (spotsAll().length) html0 = `<i class="fa-solid fa-magnifying-glass"></i><div class="v6-row-title">Nothing matches your filters or search</div><button class="v6-btn v6-btn-ghost" data-act="clearall">Clear filters</button>`;
            else html0 = `<i class="fa-regular fa-folder-open"></i><div class="v6-row-title">No saved spots yet</div><div class="v6-row-sub">Use + to save a spot from a link.</div>`;
            wrap.innerHTML = `<div class="v6-empty-card">${html0}</div>`;
            bind(wrap); return;
        }

        let html = '';
        // UX-C-28 (batch 9, 18 Dec 2026): say when the default "hide done" is keeping spots out.
        // Before: done spots vanished from the list and only a switch deep in the filter sheet said so.
        // Now: "3 done spots hidden · Show" at the top of the list (not in a day plan, 0 → no line).
        const hid = dc ? 0 : Math.max(0, (has('v6DoneHiddenCount') ? v6DoneHiddenCount() : 0) - kept);
        // UX-E-38 (batch 43, 23 Dec 2026): say everything that is being hidden, not only visited spots.
        // Before: "N of T" counted only what was left after the city / type / starred filters, so 340 filtered-out
        // spots were invisible unless you opened the filter sheet; "Show" for visited spots had no Undo.
        // Now: one line "340 filtered out · Filters (2)" and "33 visited hidden · Show"; Show turns off only "hide
        // visited" with "Showing visited spots · Undo"; Filters opens the filter sheet. Not in a day plan.
        const filt = dc ? 0 : Math.max(0, spotsAll().filter(x => !x._pending).length - (rows.length - kept) - hid);
        const nf = has('v6ActiveFilterCount') ? v6ActiveFilterCount() : 0;
        if (filt || hid) {
            html += `<div class="v6-sl-donehint v6-sl-hidhint${lastDoneHidden || lastFiltHidden ? '' : ' is-new'}">`
                + (filt ? `<span class="v6-sl-hidpart"><span><i class="fa-solid fa-filter is-filt" aria-hidden="true"></i>${filt} filtered out</span><button type="button" data-act="openfilters" aria-label="${filt} spots filtered out. Open filters${nf ? ` (${nf} on)` : ''}">Filters${nf ? ` (${nf})` : ''}</button></span>` : '')
                + (hid ? `<span class="v6-sl-hidpart"><span><i class="fa-solid fa-circle-check" aria-hidden="true"></i>${hid} visited hidden</span><button type="button" data-act="showdone" aria-label="Show ${hid} visited ${hid === 1 ? 'spot' : 'spots'}">Show</button></span>` : '')
                + '</div>';
        }
        lastDoneHidden = hid; lastFiltHidden = filt;
        if (dc) {
            // itinerary-day mode: the day's stops in plan order
            const byId = new Map(shown.map(o => [String(o.s.rowid), o]));
            const T = dc.day.timeline || [];
            const di = dayInfo || { total: T.length, missing: 0, hidden: 0 };
            const why = [di.hidDone ? `${di.hidDone} visited` : '', di.hidStar ? `${di.hidStar} not starred` : ''].filter(Boolean).join(', ');
            html += `<div class="v6-sl-day"><div><div class="v6-row-title">Day ${dc.idx + 1} · ${new Date(dc.day.date + 'T12:00:00').toLocaleDateString(s2gUiLocale(), { weekday: 'short', day: 'numeric', month: 'short' })}</div><div class="v6-row-sub">${esc(dc.it.title)} · ${di.total} stop${di.total !== 1 ? 's' : ''} · plan order</div></div>
                <button class="v6-btn v6-btn-ghost" data-act="dayoff">Show all spots</button></div>`;
            if (di.hidden) html += `<div class="v6-sl-daynote" role="note"><i class="fa-solid fa-circle-info" aria-hidden="true"></i>Every stop in this day is shown, including ${di.hidden} your filters would hide${why ? ` (${why})` : ''}.</div>`;
            if (di.missing) html += `<div class="v6-sl-daynote is-warn" role="note"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>${di.missing} ${di.missing === 1 ? 'stop is' : 'stops are'} no longer in your saved spots.</div>`;
            html += '<div class="v6-grp">';
            const done1 = new Set();
            T.forEach((x, i) => { const k = String(x.rowid); const o = byId.get(k); if (!o || done1.has(k)) return; done1.add(k); html += row(o, near, `<span class="v6-sl-time">${fmtT(x.sch_start)}</span>`, i + 1); });   // i + 1 = the plan's number
            html += '</div>';
        } else {
            const mode = effectiveSort(rows);
            cityCentre = centreOf(shown);
            let gs = grouped(shown, mode, near);
            const g0 = gps();
            if (mode === 'near' && g0 && gs && !shown.some(o => { const c = coords(o.s); return c && km(g0, c) <= 50; }))
                // UX-E-27 (batch 41, 23 Dec 2026): one sentence + one 44 px button. Before: an inline 13 px link in the sentence.
                html += `<div class="v6-fmsg is-info v6-fmsg-act"><i class="fa-solid fa-plane" aria-hidden="true"></i><span class="v6-fmsg-txt">You're far from these spots. Grouping by area is more useful while planning.</span><button type="button" class="v6-btn v6-btn-ghost v6-fmsg-btn" data-act="toarea">Group by area</button></div>`;
            if (!gs) {
                // UX-E-27 (batch 41): the location banner gets its action. "Turn on location" goes through the batch 38
                // just-in-time ask (or the blocked-location help) via the GPS badge handler; the list re-sorts on the first fix.
                // Before: "Turn on location…" with nothing to tap.
                const ls = typeof window.s2gLocationState === 'function' ? window.s2gLocationState() : 'off';
                // UX-A-27 (batch 60, 24 Dec 2026): same "Location off · Turn on" words as every other position feature
                // (map.js s2gLocOff). Before: "Turn on location to sort by distance…" + "Turn on location".
                const LO = window.s2gLocOff, lbl = ls === 'searching' ? 'Finding your location' : (LO ? LO.label() : 'Location off');
                const locBtn = ls === 'unsupported' ? '' : `<button type="button" class="v6-btn v6-btn-ghost v6-fmsg-btn" data-act="locon"${ls === 'searching' ? ' disabled' : ''}>${ls === 'searching' ? 'Finding you…' : 'Turn on'}</button>`;
                html += `<div class="v6-fmsg is-info v6-fmsg-act v6-locoff"><i class="fa-solid fa-location-crosshairs" aria-hidden="true"></i><span class="v6-fmsg-txt"><b>${esc(lbl)}</b> · ${ls === 'unsupported' ? 'showing by area.' : 'no distances. Showing by area for now.'}</span>${locBtn}</div>`;
                gs = grouped(shown, 'area', near);
            }
            gs.forEach(g => {
                html += `<section class="v6-sl-sec" aria-label="${esc(g.label)}, ${g.items.length} ${g.items.length === 1 ? 'spot' : 'spots'}"><div class="v6-sl-sech"><span>${esc(g.label)}</span><span class="v6-sl-count" aria-hidden="true">${g.items.length}</span></div><div class="v6-grp">`;
                g.items.forEach(o => { html += rowGroup(o, near, mode === 'near'); });   // UX-E-16 (batch 40): folded saves can open
                html += '</div></section>';
            });
        }
        const dupes = rows.length - items.length;
        html += `<div class="v6-sl-end">${shown.length} spot${shown.length !== 1 ? 's' : ''}${dupes ? ` · ${dupes} duplicate save${dupes !== 1 ? 's' : ''} combined` : ''}</div>`;
        const tn = has('s2gSpotTrashList') ? s2gSpotTrashList().length : 0;   // UX-E-28 (batch 56): removed spots can come back
        if (tn) html += `<button type="button" class="v6-trips-more v6-trips-trash v6-sl-trash" data-act="spottrash"><i class="fa-solid fa-trash-arrow-up" aria-hidden="true"></i> Recently removed · ${tn}</button>`;
        wrap.innerHTML = html;
        bind(wrap);
        if (keep && document.body.contains(box)) box.scrollTop = keep;
        bindStuck(); markStuck();   // UX-E-36 (batch 42)
    }
    // ── UX-E-16 (batch 40, 23 Dec 2026): folded duplicates are explicit ──────────────────────────────────────
    // Before: "· 2 saves" was 12.5 px decoration inside the row button; nothing showed the hidden twin, whose own
    // notes, link or category stayed invisible, and the representative could swap after a star. Now: a real
    // button "Saved 2 times · Show both" (44 px) under the row expands the group in place: every save gets its own
    // row ("Save 1 of 2 · Category: Food · Link: instagram.com/p/…"), with its own Open / Visited / Star, so each
    // action affects only the row it sits on. Saves are numbered by the order they were added (stable even when
    // the starred one becomes the top row). Expanded groups stay open across re-renders in this session.
    const twinsOpen = new Set();
    const twinGroups = new Map();   // UX-E-16 (batch 58): key → every save in an open group (for Merge into one)
    const foldKey = s => norm(s.spot_name) + '|' + (s.city || '');
    const linkShort = u => { try { const x = new URL(String(u)); return (x.hostname.replace(/^www\./, '') + x.pathname.replace(/\/+$/, '')).slice(0, 40); } catch (_) { return String(u || '').slice(0, 40); } };
    const TWIN_F = [['city', 'City', s => s.city || ''], ['category', 'Category', s => s.category || ''], ['link', 'Link', s => s.instagram_url ? linkShort(s.instagram_url) : ''],
        ['maps', 'Maps link', s => s.maps_url ? linkShort(s.maps_url) : ''], ['notes', 'Notes', s => String(s.notes || '').trim().slice(0, 60)]];
    function twinInfo(all) {
        const order = all.slice().sort((a, b) => idNum(a) - idNum(b));
        const diff = TWIN_F.filter(([, , g]) => new Set(all.map(x => g(x).toLowerCase())).size > 1);
        const line = s => {
            const n = order.indexOf(s) + 1;
            const parts = diff.map(([, lab, g]) => `${lab}: ${g(s) ? esc(g(s)) : '<i>none</i>'}`);
            return `<span class="v6-sl-diff">Save ${n} of ${all.length}${parts.length ? ' · ' + parts.join(' · ') : ' · same details'}</span>`;
        };
        return { diff: diff.map(d => d[1].toLowerCase()), line };
    }
    // ── UX-E-16 (batch 58, 24 Dec 2026): "Merge into one" ──────────────────────────────────────────────────
    // Before: duplicates could only be shown side by side (batch 40); removing the extra copy meant opening each card.
    // Now: the open group has "Merge into one": pick the save to keep (default: the starred / visited / most detailed
    // one), the others go through the batch 56/57 remove path (soft: the Sheet row is marked, never deleted; Recently
    // removed for 7 days) and one Undo (s2gUndo) brings them all back. Nothing is copied between saves.
    function openMerge(key) {
        const all = (twinGroups.get(key) || []).filter(x => spotsAll().some(y => String(y.rowid) === String(x.rowid)));
        if (all.length < 2 || !has('s2gSheet') || !has('s2gRemoveSpot')) return;
        if (all.some(x => x._pending || x._queued)) { if (has('v6Notify')) v6Notify('info', 'One of these saves is still syncing. Try again in a moment.', { ms: 3500 }); return; }
        const order = all.slice().sort((a, b) => idNum(a) - idNum(b));
        const ti = twinInfo(all);
        const score = x => (isStar(x) ? 4 : 0) + (isDone(x) ? 2 : 0) + TWIN_F.filter(([, , g]) => g(x)).length * 0.1;
        const best = all.slice().sort((a, b) => score(b) - score(a) || idNum(a) - idNum(b))[0];
        const nm = esc(all[0].spot_name || 'this spot');
        const opt = x => {
            const st = [isStar(x) ? 'starred' : '', isDone(x) ? 'visited' : ''].filter(Boolean).join(', ');
            return `<label class="v6-merge-opt"><input type="radio" name="v6MergeKeep" value="${esc(x.rowid)}"${x === best ? ' checked' : ''}>` +
                `<span><b>Save ${order.indexOf(x) + 1} of ${all.length}${st ? ' · ' + st : ''}</b>${ti.line(x).replace(/^<span class="v6-sl-diff">Save \d+ of \d+ · ?/, '<span>')}</span></label>`;
        };
        s2gSheet('v6MergeSheet', 'Merge into one',
            `<p class="v6-b38-lead">Keep one save of ${nm}. ${all.length === 2 ? 'The other one goes' : 'The others go'} to Recently removed for 7 days, so you can bring ${all.length === 2 ? 'it' : 'them'} back.</p>` +
            `<fieldset style="border:0;padding:0;margin:0"><legend class="v6-row-sub">Which save do you want to keep?</legend>${order.map(opt).join('')}</fieldset>` +
            '<p class="v6-b38-note">Star, visited and notes are not copied between saves. Pick the one that has what you want.</p>' +
            '<div class="v6-btn-row"><button type="button" class="v6-btn v6-btn-ghost" data-mg="cancel">Cancel</button><button type="button" class="v6-btn v6-btn-primary" data-mg="go">Keep this one</button></div>',
            sh => {
                sh.querySelector('[data-mg="cancel"]').onclick = () => s2gCloseSheet('v6MergeSheet');
                sh.querySelector('[data-mg="go"]').onclick = () => {
                    const keep = (sh.querySelector('input[name="v6MergeKeep"]:checked') || {}).value;
                    if (keep == null) return;
                    s2gCloseSheet('v6MergeSheet');
                    mergeKeep(keep, all.map(x => String(x.rowid)).filter(id => id !== String(keep)), all[0].spot_name, key);
                };
            });
    }
    function mergeKeep(keepId, others, name, key) {
        const done = others.filter(id => s2gRemoveSpot(id, { silent: true }));
        if (key) twinsOpen.delete(key);
        render();
        if (!done.length) return;
        const label = `Merged ${name || 'spot'} into one · ${done.length === 1 ? '1 copy' : done.length + ' copies'} removed`;
        const undo = () => done.forEach(id => { if (has('s2gRestoreSpot')) s2gRestoreSpot(id, true); });
        if (window.s2gUndo) window.s2gUndo.push({ label, undo, ttl: 10000 });
        else if (has('v6Notify')) v6Notify('undo', label, { undo: undo, ms: 10000 });
    }
    window.v6MergeTwins = (keepId, others, name) => mergeKeep(String(keepId), others.map(String), name);   // QA hook
    function rowGroup(o, near, showDist) {
        if (!o.twins.length) return row(o, near, '', 0, showDist);
        const key = foldKey(o.s), open = twinsOpen.has(key), all = [o.s].concat(o.twins);
        const gid = 'v6tw-' + String(o.s.rowid).replace(/[^\w-]/g, '');
        const ti = twinInfo(all);
        const btn = `<div class="v6-sl-twinline"><button type="button" class="v6-sl-twinbtn" data-act="twins" data-key="${esc(key)}" aria-expanded="${open}" aria-controls="${gid}">Saved ${all.length} times · ${open ? 'Hide' : `Show ${all.length === 2 ? 'both' : 'all'}`} <i class="fa-solid fa-chevron-${open ? 'up' : 'down'}" aria-hidden="true"></i></button></div>`;
        let h = row(o, near, '', 0, showDist, { line: open ? ti.line(o.s) : '', after: btn });
        if (open) {
            h += `<div class="v6-sl-twins" id="${gid}" role="group" aria-label="Other saves of ${esc(o.s.spot_name)}">` +
                 `<p class="v6-sl-twinhead">Same name, under 400 m apart, so they are shown as one row. Each save keeps its own star, visited and notes${ti.diff.length ? `. Different: ${ti.diff.join(', ')}` : ''}.</p>` +
                 o.twins.slice().sort((a, b) => idNum(a) - idNum(b)).map(t => row({ s: t, twins: [], st: status(t, near, null) }, near, '', 0, showDist, { line: ti.line(t), cls: ' v6-sl-twinrow' })).join('') +
                 // UX-E-16 (batch 58, 24 Dec 2026): fix the cause — keep one save, soft-remove the others (restorable, Undo)
                 `<div class="v6-sl-merge"><button type="button" class="v6-btn v6-btn-ghost" data-act="merge" data-key="${esc(key)}"><i class="fa-solid fa-code-merge" aria-hidden="true"></i> Merge into one</button></div></div>`;
            twinGroups.set(key, all);
        }
        return h;
    }
    function row(o, near, lead, stopNo, showDist, ex) {
        ex = ex || {};
        const s = o.s, done = isDone(s), star = isStar(s);
        const g = gps(), c = coords(s);
        const d = g && c ? km(g, c) : null;
        // UX-E-32 (batch 11, 18 Dec 2026): order by decision value and let the line wrap between bits.
        // Before: category · distance · Book ahead · opening · No location · Ticket · Visited on one
        // ellipsis line, so at 360 px 64 of 310 rows lost their right end (the states). Now: Visited,
        // opening status, Book ahead, No location, Ticket, then category and distance; 2 lines max.
        const bits = [];
        const pend = !!s._pending;   // UX-E-05 (batch 21): saved from this phone, waiting for the sync to give it an id
        // UX-E-29 (batch 42, 23 Dec 2026): a spot added offline (or not confirmed) waits in s2g_spot_adds and says so
        const QS = s._queued ? ({ sending: ['is-pend', 'fa-circle', 'Adding…'], failed: ['is-warn', 'fa-triangle-exclamation', 'Not added yet'] }[s._qstate] || ['is-queued', 'fa-cloud-arrow-up', 'Will add when online']) : null;
        if (QS) bits.push(`<span class="${QS[0]}"><i class="fa-solid ${QS[1]}" aria-hidden="true"></i> ${QS[2]}</span>`);
        else if (pend) bits.push('<span class="is-pend"><i class="fa-solid fa-circle" aria-hidden="true"></i> Saved, syncing</span>');
        // UX-E-01 (batch 33, 23 Dec 2026): a star / visited change that hasn't reached the sheet says so on the row
        const ws = !pend && typeof window.s2gSpotWriteState === 'function' ? window.s2gSpotWriteState(s.rowid) : null;
        const WS = { sending: ['is-pend', 'fa-circle', 'Syncing'], offline: ['is-pend', 'fa-cloud-arrow-up', 'Will sync when online'], failed: ['is-warn', 'fa-triangle-exclamation', 'Not saved'] }[ws];
        if (WS) bits.unshift(`<span class="${WS[0]}"><i class="fa-solid ${WS[1]}" aria-hidden="true"></i> ${WS[2]}</span>`);
        // UX-E-28 (batch 56, 24 Dec 2026): an edit (or a restore) that hasn't reached the Sheet says so on the row
        const es = !pend && typeof window.s2gSpotEditState === 'function' ? window.s2gSpotEditState(s.rowid) : null;
        const ES = es ? ({ sending: ['is-pend', 'fa-circle', 'Saving changes'], failed: ['is-warn', 'fa-triangle-exclamation', 'Changes not sent'], needs_script: ['is-queued', 'fa-cloud-arrow-up', 'Will sync after the Sheet is updated'] }[es]
            || ['is-pend', 'fa-cloud-arrow-up', navigator.onLine === false ? 'Changes will sync when online' : 'Changes waiting to sync']) : null;
        if (ES) bits.unshift(`<span class="${ES[0]}"><i class="fa-solid ${ES[1]}" aria-hidden="true"></i> ${ES[2]}</span>`);
        if (done) bits.push('<span class="is-ok"><i class="fa-solid fa-check" aria-hidden="true"></i> Visited</span>');   // UX-E-13: done = word + icon + colour
        if (o.st && !done) bits.push(`<span class="${o.st.cls ? 'is-' + o.st.cls : ''}">${esc(o.st.txt.replace(/^Today /, ''))}</span>`);
        if (!done && needsBooking(s)) bits.push('<span class="is-warn">Book ahead</span>');
        if (!c) bits.push(`<span class="is-warn">${typeof S2G_NO_LOCATION === 'string' ? S2G_NO_LOCATION : 'No location saved'}</span>`);   // UX-B-13 (batch 26): one string
        if (!done && hasTicket(s)) bits.push('Ticket');
        bits.push(esc(firstCat(s)));
        if (d != null && (d < 50 || showDist)) bits.push(kmTxt(d));
        const isNew = newSince(s);
        // UX-E-14 (18 Dec 2026): the row's spoken label carries what the row shows.
        // Before: aria-label = name only, so VoiceOver/TalkBack never heard category, distance,
        // opening status, "Book ahead", "No location", ticket, visited or the day-plan stop/time.
        const spoken = [];
        if (stopNo) spoken.push(`Stop ${stopNo}`);
        const leadTxt = lead ? String(lead).replace(/<[^>]*>/g, '').trim() : '';
        if (leadTxt) spoken.push(leadTxt);
        spoken.push(s.spot_name || 'Unnamed spot');
        if (QS) spoken.push(QS[2].toLowerCase()); else if (pend) spoken.push('saved, syncing');
        if (WS) spoken.push(WS[2].toLowerCase());
        if (ES) spoken.push(ES[2].toLowerCase());   // UX-E-28 (batch 56)
        if (o.twins.length) spoken.push(`saved ${o.twins.length + 1} times`);
        if (isNew) spoken.push('new');
        spoken.push(firstCat(s));
        if (d != null && (d < 50 || showDist)) spoken.push(`${kmTxt(d)} away`);
        if (!done && needsBooking(s)) spoken.push('book ahead');
        if (o.st && !done) { const t = String(o.st.txt || '').replace(/^Today /, '').replace(/\s*[–-]\s*/g, ' to '); spoken.push(/^\d/.test(t) ? `open ${t}` : t); }
        if (!c) spoken.push('no location on the map');
        if (!done && hasTicket(s)) spoken.push('has a ticket');
        spoken.push(done ? 'visited' : 'not visited yet');
        if (star) spoken.push('starred');
        const ariaRow = spoken.filter(Boolean).join(', ');
        if (ex.line) spoken.push(String(ex.line).replace(/<[^>]*>/g, ''));   // UX-E-16 (batch 40): which save this is
        return `<div class="v6-sl-row${done ? ' is-done' : ''}${ex.cls || ''}${ex.after ? ' has-twins' : ''}" data-id="${esc(s.rowid)}">
            <button class="v6-sl-main" data-act="open" aria-label="${esc(ariaRow)}">
              ${lead || `<span class="v6-sl-ic"><i class="fa-solid ${done ? 'fa-check' : iconFor(s)}"></i></span>`}
              <span class="v6-sl-txt"><span class="v6-sl-name"><span class="v6-sl-nm">${stopNo ? `<b>${stopNo}</b> ` : ''}${esc(s.spot_name)}</span>${isNew ? '<span class="v6-sl-new" aria-hidden="true">New</span>' : ''}</span><span class="v6-sl-sub">${bits.map(b => `<span class="v6-sl-bit">${b}</span>`).join(' · ')}</span>${ex.line || ''}</span>
            </button>
            <button type="button" class="v6-sl-done${done ? ' is-on' : ''}" data-act="visited" aria-pressed="${done}" aria-label="Mark visited: ${esc(s.spot_name)}"><i class="fa-${done ? 'solid' : 'regular'} fa-circle-check" aria-hidden="true"></i></button>
            <button class="v6-sl-star${star ? ' is-on' : ''}" data-act="star" aria-pressed="${star}" aria-label="${star ? 'Unstar' : 'Star'} ${esc(s.spot_name)}"><i class="fa-${star ? 'solid' : 'regular'} fa-star"></i></button>
            ${QS && s._qstate === 'failed' ? `<div class="v6-sl-failline" role="group" aria-label="Not added yet: ${esc(s.spot_name)}"><span><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> Kept on this phone</span><button type="button" class="v6-linkbtn" data-act="addretry">Retry</button></div>` : ''}
            ${es === 'failed' ? `<div class="v6-sl-failline" role="group" aria-label="Changes not sent: ${esc(s.spot_name)}"><span><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> Kept on this phone</span><button type="button" class="v6-linkbtn" data-act="editretry">Retry</button></div>` : ''}
            ${ws === 'failed' ? `<div class="v6-sl-failline" role="group" aria-label="Change not saved: ${esc(s.spot_name)}"><span><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> Not saved</span><button type="button" class="v6-linkbtn" data-act="rowretry">Retry</button><button type="button" class="v6-linkbtn" data-act="rowundo">Undo change</button></div>` : ''}
            ${ex.after || ''}
          </div>`;
    }
    function paintHead(rows, shown, ctx) {
        const meta = $('v6SlMeta'), chips = $('v6SlChips');
        let city = []; try { city = checkedCitiesStateArray || []; } catch (_) {}
        // UX-E-14: the header is a live region — only touch it when the text really changes, so a
        // star tap or re-render doesn't make screen readers re-read "310 spots in Paris".
        const mode = effectiveSort(rows);
        // UX-E-20 (batch 33, 23 Dec 2026): "Automatic" (was "Smart order") says what it resolved to in the
        // meta line. Before: the rule was only in a desktop title tooltip ("By area — you are away…").
        // Now: "310 spots in Paris · by area" / "· nearest first" (and in a day plan, "Plan order" replaces the sort).
        const autoTxt = ctx && !ctx.dc && sortMode === 'auto' ? (mode === 'near' && gps() ? ' · nearest first' : ' · by area') : '';
        const metaTxt = ctx ? `${shown.length}${shown.length !== ctx.total ? ` of ${ctx.total}` : ''} ${shown.length === 1 ? 'spot' : 'spots'}${city.length === 1 && !ctx.dc ? ' in ' + city[0] : ''}${autoTxt}` : '';
        if (meta && meta.textContent !== metaTxt) meta.textContent = metaTxt;
        const sel = $('v6SlSort'); if (sel) { sel.value = sortMode; sel.disabled = !!(ctx && ctx.dc); sel.removeAttribute('title'); }
        $('v6SpotsHead').classList.toggle('is-day', !!(ctx && ctx.dc));
        const plan = $('v6SlPlanOrder'); if (plan) plan.hidden = !(ctx && ctx.dc);   // UX-E-19: a label, not a dimmed control
        paintSync();
        if (!chips) return;
        if (!ctx || ctx.dc) { chips.innerHTML = ''; return; }
        const c = ctx.count;
        const def = [['open', ctx.near ? 'Open now' : 'Open today', c.open], ['book', 'Book ahead', c.book], ['ticket', 'Has ticket', c.ticket], ['noloc', 'No location', c.noloc]];
        chips.innerHTML = def.filter(([k, , n]) => n || chipsOn.has(k)).map(([k, l, n]) => `<button class="v6-fchip${chipsOn.has(k) ? ' is-on' : ''}" data-chip="${k}" aria-pressed="${chipsOn.has(k)}">${l} <b>${n}</b></button>`).join('');
    }
    // UX-E-18 + UX-E-01 (batch 33, 23 Dec 2026): one status line under "Saved spots" + a Refresh button.
    // Before: refresh was a touch-only pull gesture, and waiting / failed star or visited changes were invisible.
    // Now: "Updated 14:05" · "Checking for changes…" · "2 changes will sync when online" · "1 change not saved · Retry".
    function paintSync() {
        const el = $('v6SlSync'); if (!el) return;
        const busy = document.body.classList.contains('v6-syncing');
        const n = has('s2gSpotWritesWaiting') ? s2gSpotWritesWaiting() : 0;
        let failed = 0; try { const q = JSON.parse(localStorage.getItem('s2g_spot_writes') || '{}'); failed = Object.values(q).filter(e => e.state === 'failed').length; } catch (_) {}
        const ch = k => `${k} ${k === 1 ? 'change' : 'changes'}`;
        const adds = has('s2gSpotAddsWaiting') ? s2gSpotAddsWaiting() : 0;   // UX-E-29 (batch 42)
        const ed = has('s2gSpotEditsInfo') ? s2gSpotEditsInfo() : { waiting: 0, needs: 0, failed: 0 };   // UX-E-28 (batch 56)
        let txt, retry = false, tone = '';
        if (busy) txt = 'Checking for changes…';
        else if (ed.needs && navigator.onLine !== false) { txt = `${ch(ed.needs)} waits for the Sheet update`;   /* the row says the full sentence */ tone = 'is-warn'; }
        else if (adds && navigator.onLine === false) txt = `${adds} new ${adds === 1 ? 'spot' : 'spots'} will be added when online`;
        else if (failed && navigator.onLine !== false) { txt = `${ch(failed)} not saved`; retry = true; tone = 'is-warn'; }
        else if (n && navigator.onLine === false) txt = `${ch(n)} will sync when online`;
        else if (n) txt = `Sending ${ch(n)}…`;
        else if (ed.waiting && navigator.onLine === false) txt = `${ch(ed.waiting)} will sync when online`;   // UX-E-28 (batch 56)
        else {
            const at = parseInt(localStorage.getItem('s2g_last_sync_at') || '', 10);
            if (navigator.onLine === false) txt = 'Offline · showing spots saved on this phone';
            else if (!at) txt = 'Not synced yet';
            else { const dt = new Date(at), same = dt.toDateString() === new Date().toDateString(); txt = 'Updated ' + (Date.now() - at < 60000 ? 'just now' : same ? dt.toLocaleTimeString(s2gUiLocale(), s2gTimeOpts()) : dt.toLocaleDateString(s2gUiLocale(), { day: 'numeric', month: 'short' })); }
        }
        const sig = txt + retry + tone;
        if (el.dataset.sig !== sig) {
            el.dataset.sig = sig;
            el.className = 'v6-sl-sync ' + tone;
            // Decision B (batch 34): "Undo change" next to Retry (undoes every unsaved change listed here)
            el.innerHTML = esc(txt) + (retry ? ' · <button type="button" class="v6-linkbtn" data-act="retrywrites">Retry</button> · <button type="button" class="v6-linkbtn" data-act="undowrites">Undo change' + (failed > 1 ? 's' : '') + '</button>' : '');
        }
        const rb = $('v6SlRefresh');
        if (rb) { rb.classList.toggle('is-busy', busy); rb.setAttribute('aria-busy', String(busy)); }
    }
    window.v6SpotsPaintSync = paintSync;
    // ── UX-E-36 (batch 42, 23 Dec 2026): long-list orientation ──
    // Before: group headers scrolled away with their rows (at row 150 nothing said which area you were in), and tapping
    // the active "Saved spots" tab did nothing. Now: each header is sticky inside its group (style.css), gets a hairline
    // once pinned, and a re-tap of the active tab scrolls to the top (250 ms smooth, instant with Reduce Motion) and
    // moves focus to the "Saved spots" heading.
    let _stuckRaf = 0;
    function markStuck() {
        _stuckRaf = 0; const box = $('gesture-touch-container'); if (!box) return;
        const top = box.getBoundingClientRect().top;
        box.querySelectorAll('.v6-sl-sech').forEach(h => { const r = h.getBoundingClientRect(); h.classList.toggle('is-stuck', box.scrollTop > 0 && r.top - top <= 1 && h.parentElement.getBoundingClientRect().top < top - 1); });
    }
    function bindStuck() { const box = $('gesture-touch-container'); if (!box || box.__v6stuck) return; box.__v6stuck = true; box.addEventListener('scroll', () => { if (!_stuckRaf) _stuckRaf = requestAnimationFrame(markStuck); }, { passive: true }); }
    window.v6SpotsToTop = function () {
        const box = $('gesture-touch-container'); if (!box) return false;
        const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (box.scrollTop > 0) { try { box.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); } catch (_) { box.scrollTop = 0; } }
        const h = document.querySelector('#v6SpotsHead .v6-sl-title');
        if (h) { if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1'); try { h.focus({ preventScroll: true }); } catch (_) {} }
        return true;
    };
    function bind(wrap) {
        wrap.onclick = e => {
            const b = e.target.closest('[data-act]'); if (!b) return;
            const a = b.dataset.act;
            if (a === 'clearchips') { chipsOn.clear(); return render(); }
            if (a === 'showdone') {   // UX-C-28 (batch 9); UX-E-38 (batch 43): with Undo
                if (has('v6ShowDoneSpots')) v6ShowDoneSpots(); render();
                if (has('v6Notify') && has('v6HideDoneSpots')) v6Notify('undo', 'Showing visited spots', { undo: () => { v6HideDoneSpots(); render(); }, ms: 8000 });
                return;
            }
            if (a === 'openfilters') { if (has('openUnifiedFilterSheet')) openUnifiedFilterSheet(); return; }   // UX-E-38 (batch 43)
            if (a === 'allstars') { if (has('setPriorityFilterState')) setPriorityFilterState(false); else { try { showStarredOnly = false; } catch (_) {} } return render(); }
            if (a === 'locon') {   // UX-E-27 (batch 41)
                if (window.s2gLocOff) window.s2gLocOff.turnOn(); else if (typeof handleGpsBadgeClickAction === 'function') handleGpsBadgeClickAction();   // UX-A-27 (batch 60): blocked → steps
                let n = 0; const t = setInterval(() => { n++; if (gps()) { clearInterval(t); render(); } else if (n > 30) clearInterval(t); }, 1000);
                return;
            }
            if (a === 'toarea') { sortMode = 'area'; localStorage.setItem(LS_SORT, sortMode); render(); const bx = $('gesture-touch-container'); if (bx) bx.scrollTop = 0; return; }
            if (a === 'clearall') { if (has('v6ClearAllFilters')) v6ClearAllFilters(); else { try { checkedCitiesStateArray = []; checkedFilterStateArray = []; showStarredOnly = false; } catch (_) {} if (has('commitFilterChanges')) commitFilterChanges(); } return render(); }
            if (a === 'addspot') { if (has('toggleQuickAddModal')) toggleQuickAddModal(true); return; }          // UX-E-17
            if (a === 'aiadd') { if (has('openAIAssistNotepad')) openAIAssistNotepad(); return; }
            if (a === 'retryload') { window.s2gSpotsSync = { state: 'loading', at: Date.now() }; render(); if (has('syncData')) syncData(true); return; }
            if (a === 'twins') {   // UX-E-16 (batch 40): expand / collapse a folded group in place, focus stays on the button
                const k = b.dataset.key; if (twinsOpen.has(k)) twinsOpen.delete(k); else twinsOpen.add(k);
                render();
                const nb = [...document.querySelectorAll('.v6-sl-twinbtn')].find(x => x.dataset.key === k); if (nb) try { nb.focus({ preventScroll: true }); } catch (_) {}
                return;
            }
            if (a === 'merge') return openMerge(b.dataset.key);   // UX-E-16 (batch 58)
            if (a === 'spottrash') return openSpotTrash();   // UX-E-28 (batch 56)
            if (a === 'editretry') { if (has('s2gFlushSpotEdits')) s2gFlushSpotEdits(); return; }
            if (a === 'dayoff') { if (has('v6ClearItineraryDay')) v6ClearItineraryDay(); else if (has('clearItineraryFilter')) clearItineraryFilter(); return render(); }
            const id = b.closest('.v6-sl-row') && b.closest('.v6-sl-row').dataset.id;
            const s = spotsAll().find(x => String(x.rowid) === String(id)); if (!s) return;
            if (a === 'open') return openSpot(s);
            // Decision B (batch 34, 23 Dec 2026): the failed row's own line — Retry sends again, Undo change reverts this spot.
            if (a === 'rowretry') { if (has('s2gFlushSpotWrites')) s2gFlushSpotWrites(); return; }
            if (a === 'addretry') { if (navigator.onLine === false) { if (has('v6Notify')) v6Notify('info', "You're offline. It will be added when you're online.", { ms: 3500 }); return; } if (has('s2gFlushSpotAdds')) s2gFlushSpotAdds().then(n => { if (n) { if (has('s2gRunSync')) s2gRunSync({ source: 'add' }); else if (has('syncData')) syncData(true); } }); return; }   // UX-E-29 (batch 42)
            if (a === 'rowundo') { if (has('s2gUndoSpotWrite')) s2gUndoSpotWrite(s.rowid); return; }
            // UX-E-31 (batch 21, 21 Dec 2026): one tap marks visited from the list (Undo snack from hookUndo).
            // Before: only the spot card or the planner could set Visited. Now: a 44 px check next to the star.
            if (a === 'visited') {
                if (s._pending) return pendingNote(s);
                const toDone = b.getAttribute('aria-pressed') !== 'true';   // UX-E-37 (batch 60): read the visible state (a 2nd quick tap sees the 1st)
                if (toDone) keepRow(s.rowid);
                flipNow(b, s, 'visited', toDone);   // UX-E-37 (batch 60): visual first, in the tap
                ack(s.rowid, 'visited', null);
                return later(() => rowPatchRun(s.rowid, () => { if (has('updateCloudAction')) updateCloudAction(s.rowid, 'update_status', toDone ? 'Done' : 'Pending'); }));   // UX-E-37 (batch 51/60)
            }
            if (a === 'star' && s._pending) return pendingNote(s);
            if (a === 'star') {
                const toStar = b.getAttribute('aria-pressed') !== 'true';   // UX-E-37 (batch 60)
                if (!keepStar.has(String(s.rowid))) keepStar.set(String(s.rowid), isStar(s)); keepRow(s.rowid);
                flipNow(b, s, 'star', toStar); ack(s.rowid, 'star', null);
                return later(() => rowPatchRun(s.rowid, () => { if (has('updateCloudAction')) updateCloudAction(s.rowid, 'toggle_priority', toStar ? 'Starred' : 'Normal'); }));
            }
        };
    }
    // ── UX-E-31 (batch 21): keep a just-visited row on screen for the Undo window ──
    // UX-E-37 (batch 42): a just-starred row keeps its place too (it used to jump to the top of its group mid-tap)
    const keepIds = new Set(), keepStar = new Map();   // keepStar: UX-E-37 (batch 42) id → star state before the tap
    function keepRow(id) {
        const k = String(id); keepIds.add(k);
        setTimeout(() => { keepIds.delete(k); keepStar.delete(k); try { if (activeTabID === 'list' && !document.querySelector('.v6-sl-row:focus-within')) render(); } catch (_) {} }, 8500);
    }
    function pendingNote(s) { if (has('v6Notify')) v6Notify('info', s && s._queued ? 'This spot is waiting to be added. You can star it or mark it visited once it is.' : 'Still syncing this spot. Try again in a moment.', { ms: 3500 }); }
    // ── UX-E-37 (batch 42, 23 Dec 2026): acknowledge a star / visited tap on the control itself ──
    // Before: the whole list was rebuilt, so the tapped icon was swapped for a new one with no transition; the only
    // feedback was the snack at the bottom. Now: the new star / check pops (scale 1 → 1.3 → 1, 180 ms, transform
    // only) with a soft ring, keeps keyboard focus, and repaints from the write queue wait until the pop is over.
    // Reduce Motion: no scale; the fill change and a ring fade are the acknowledgment.
    let ackUntil = 0;
    // ── UX-E-37 (batch 51, 24 Dec 2026): row-level update instead of a full list rebuild on star / visited ──
    // Before: every tap rebuilt all ~310 rows (renderListAnimated → render) and repainted the map pins and trip view
    // inside the tap handler: 114–123 ms of script, first frame with the pop 131–199 ms after the tap.
    // Now: the tapped row's controls are patched in place (star / check state, aria, row "visited" look and icon) and
    // the pop starts in the next frame; the full repaint (sub-line "Syncing", order) follows from the write queue
    // after the 520 ms pop, and the map / trip view repaint 600 ms later (aap.js updateCloudAction).
    // ── UX-E-37 (batch 60, 24 Dec 2026): acknowledgment is synchronous in the tap handler ──
    // Before: the tap ran updateCloudAction (data, write queue, compass_cache JSON of every spot, location ping, POST)
    // before the first paint, so 2 of 9 taps took 95–111 ms to the pop frame. Now: the button's state, aria and the
    // row's visited look flip and the pop starts in the tap itself; the rest runs after the next frame is painted.
    function flipNow(b, s, act, on) {
        b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on));
        const i = b.querySelector('i');
        if (act === 'star') { b.setAttribute('aria-label', `${on ? 'Unstar' : 'Star'} ${s.spot_name}`); if (i) i.className = `fa-${on ? 'solid' : 'regular'} fa-star`; }
        else {
            if (i) i.className = `fa-${on ? 'solid' : 'regular'} fa-circle-check`;
            const row = b.closest('.v6-sl-row'); if (row) { row.classList.toggle('is-done', on); const ic = row.querySelector('.v6-sl-ic i'); if (ic) ic.className = `fa-solid ${on ? 'fa-check' : iconFor(s)}`; }
        }
        ackUntil = Date.now() + 520;
    }
    function later(fn) { ackUntil = Date.now() + 520; requestAnimationFrame(() => setTimeout(fn, 0)); }
    function rowPatchRun(id, fn) {
        ackUntil = Date.now() + 520;   // queue repaints wait for the pop
        window.__v6RowPatch = String(id);
        try { fn(); } finally { window.__v6RowPatch = null; }
    }
    function patchRow(id) {
        const s = spotsAll().find(x => String(x.rowid) === String(id));
        const el = document.querySelector(`.v6-sl-row[data-id="${String(id).replace(/["\\]/g, '')}"]`);
        if (!s || !el) return false;
        const done = isDone(s), star = isStar(s);
        el.classList.toggle('is-done', done);
        const st = el.querySelector('.v6-sl-star');
        if (st) { st.classList.toggle('is-on', star); st.setAttribute('aria-pressed', String(star)); st.setAttribute('aria-label', `${star ? 'Unstar' : 'Star'} ${s.spot_name}`); const i = st.querySelector('i'); if (i) i.className = `fa-${star ? 'solid' : 'regular'} fa-star`; }
        const dn = el.querySelector('.v6-sl-done');
        if (dn) { dn.classList.toggle('is-on', done); dn.setAttribute('aria-pressed', String(done)); const i = dn.querySelector('i'); if (i) i.className = `fa-${done ? 'solid' : 'regular'} fa-circle-check`; }
        const ic = el.querySelector('.v6-sl-ic i'); if (ic) ic.className = `fa-solid ${done ? 'fa-check' : iconFor(s)}`;
        return true;
    }
    function ack(id, act, top0) {
        const sel = act === 'star' ? '.v6-sl-star' : '.v6-sl-done';
        const el = document.querySelector(`.v6-sl-row[data-id="${String(id).replace(/["\\]/g, '')}"] ${sel}`);
        if (!el) return;
        // the rebuilt list may place the row a little higher or lower (area groups re-cluster): keep it under the finger
        const box = $('gesture-touch-container');
        if (box && top0 != null) { const dy = el.getBoundingClientRect().top - top0; if (Math.abs(dy) > 1) box.scrollTop += dy; }
        el.classList.remove('is-ack'); void el.offsetWidth; el.classList.add('is-ack');
        ackUntil = Date.now() + 520;
        setTimeout(() => el.classList.remove('is-ack'), 520);
        try { if (document.activeElement === document.body || !document.activeElement || !document.contains(document.activeElement)) el.focus({ preventScroll: true }); } catch (_) {}
    }

    // ── UX-E-05 (batch 21, 21 Dec 2026): show a spot that was just saved ──
    // Before: no confirmation; the new row appeared ~1 s later only if a sync ran, with nothing pointing at it.
    // Now: aap.js inserts a "Saved, syncing" row and a snack "Saved <name> · Show"; Show (and the AI panel's
    // "View in Saved spots") switches to this tab only on tap, scrolls to the row and tints it for 1.4 s.
    // If filters hide it the snack says so and offers "Show anyway".
    function locate(t) {
        const all = spotsAll();
        if (t.rowid != null) { const hit = all.find(x => String(x.rowid) === String(t.rowid)); if (hit) return hit; }
        if (!t.name) return null;
        const k = norm(t.name), c = norm(t.city || 'Global');
        return all.filter(x => norm(x.spot_name) === k && norm(x.city || 'Global') === c).sort((a, b) => (b._pending ? 1e12 : idNum(b)) - (a._pending ? 1e12 : idNum(a)))[0] || null;
    }
    const rowEl = s => document.querySelector(`.v6-sl-row[data-id="${String(s.rowid).replace(/["\\]/g, '')}"]`);
    function flash(el) {
        const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
        el.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
        el.classList.remove('is-flash'); void el.offsetWidth; el.classList.add('is-flash');
        setTimeout(() => el.classList.remove('is-flash'), 1400);
        const m = el.querySelector('.v6-sl-main'); if (m) try { m.focus({ preventScroll: true }); } catch (_) {}
    }
    window.v6SpotsIsShown = t => { const s = locate(t || {}); return !!(s && rowEl(s)); };
    window.v6SpotsReveal = function (t) {
        t = t || {};
        const go = () => {
            render();
            const s = locate(t);
            if (!s) { if (has('v6Notify')) v6Notify('info', 'Saved. It will show here after the next sync.', { ms: 4000 }); return; }
            const el = rowEl(s);
            if (el) return flash(el);
            const showAnyway = () => {
                chipsOn.clear();
                if (has('v6ClearAllFilters')) v6ClearAllFilters();
                if (isDone(s) && has('v6ShowDoneSpots')) v6ShowDoneSpots();
                render(); const e2 = rowEl(s); if (e2) flash(e2);
            };
            if (t.force) return showAnyway();   // the user already chose "Show anyway"
            if (has('v6Notify')) v6Notify('action', `${s.spot_name} is hidden by your filters`, { label: 'Show anyway', fn: showAnyway, ms: 8000 });
        };
        let tab = 'list'; try { tab = activeTabID; } catch (_) {}
        if (tab !== 'list' && has('switchMasterMenuDashboardTab')) { switchMasterMenuDashboardTab('list'); setTimeout(go, 350); } else go();
    };

    // ── UX-E-30 (batch 21, 21 Dec 2026): is this spot already saved? Same normaliser as fold() above.
    // Match: same name + city (articles and accents ignored), the same link (query string dropped), or a
    // Maps link whose position is within 30 m of a saved spot with that name. No fuzzy matching (v1).
    // Reference links drop the whole query (?igsh=…); Maps links keep it (?q=lat,lng is the place) minus tracking.
    const linkKey = (u, keepQ) => { try { const x = new URL(String(u || '').trim()); ['igsh', 'igshid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'g_st', 'entry'].forEach(p => x.searchParams.delete(p)); const q = keepQ ? x.searchParams.toString() : ''; return (x.hostname.replace(/^www\./, '') + x.pathname.replace(/\/+$/, '') + (q ? '?' + q : '')).toLowerCase(); } catch (_) { return ''; } };
    function linkCoords(u) {
        let v = String(u || ''); try { v = decodeURIComponent(v); } catch (_) {}
        const m = v.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || v.match(/[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/);
        return m ? { lat: +m[1], lon: +m[2] } : null;
    }
    window.v6FindSavedTwin = function (q) {
        q = q || {};
        const k = norm(q.name), c = norm(q.city || 'Global'), refK = linkKey(q.ref), mapK = linkKey(q.maps, true), at = linkCoords(q.maps);
        for (const s of spotsAll()) {
            if (q.exclude != null && String(s.rowid) === String(q.exclude)) continue;   // UX-E-28 (batch 56): editing this one
            if (k && norm(s.spot_name) === k && norm(s.city || 'Global') === c) return { s, why: 'name' };
            if (refK && /\/[^/]{4,}/.test(refK) && linkKey(s.instagram_url) === refK) return { s, why: 'link' };
            if (mapK && !/\/maps$/.test(mapK) && linkKey(s.maps_url, true) === mapK) return { s, why: 'link' };
            if (at && k && norm(s.spot_name) === k) { const sc = coords(s); if (sc && km(at, sc) < 0.03) return { s, why: 'place' }; }
        }
        return null;
    };
    window.v6OpenSavedSpot = id => { const s = spotsAll().find(x => String(x.rowid) === String(id)); if (s) openSpot(s); };

    function openSpot(s) {
        const g = gps(), c = coords(s);
        const d = g && c ? km(g, c) : null;
        const distStr = !c ? (typeof S2G_NO_LOCATION === 'string' ? S2G_NO_LOCATION : 'No location saved') : d == null || d > 50 ? '' : kmTxt(d);   // distance only helps when you're nearby
        if (has('revealMapItemDetailTrayHUD')) revealMapItemDetailTrayHUD(Object.assign({}, s, { distStr }), isStar(s));
    }

    // ════════════════════════════════════════════════════════════════════
    //  Undo for star / visited (everywhere updateCloudAction is used)
    // ════════════════════════════════════════════════════════════════════
    function hookUndo() {
        const orig = window.updateCloudAction;
        if (typeof orig !== "function" || orig.__v6undo) return;
        window.updateCloudAction = function (rowId, action, value) {
            const s = spotsAll().find(x => x.rowid === rowId || String(x.rowid) === String(rowId));
            const prev = s ? (action === 'update_status' ? (s.status || 'Pending') : action === 'toggle_priority' ? (s.priority || 'Normal') : null) : null;
            const r = orig.call(this, s ? s.rowid : rowId, action, value);
            if (s && prev != null && !window.__v6UndoRun && has('v6Notify')) {
                const name = s.spot_name;
                let msg = action === 'update_status' ? (String(value).toLowerCase() === 'done' ? `${name} marked visited` : `${name} marked not visited`)
                    : (isStar({ priority: value }) ? `Starred ${name}` : `Unstarred ${name}`);
                // UX-E-01 (batch 33, 23 Dec 2026): offline, the snack says where the change is. Undo stays an Undo
                // (it is not proof the sheet has it; the row and the header line show that).
                if (navigator.onLine === false) msg += '. Saved on this phone · will sync when online';
                // UX-E-15 (batch 52, 24 Dec 2026): quick star taps (or quick visited taps) within 3 s join one Undo
                // ("3 starred · Undo all" reverts all three); the restored rows flash. Mixed star/unstar stay separate.
                const on = action === 'update_status' ? String(value).toLowerCase() === 'done' : isStar({ priority: value });
                const group = action + ':' + (on ? 1 : 0);
                const off = navigator.onLine === false ? ' · will sync when online' : '';
                const groupLabel = n => (action === 'update_status' ? (on ? `${n} marked visited` : `${n} marked not visited`) : (on ? `${n} starred` : `${n} unstarred`)) + off;
                const rid = String(s.rowid).replace(/["\\]/g, '');
                const flash = () => [...document.querySelectorAll(`.v6-sl-row[data-id="${rid}"]`)];
                v6Notify('action', msg, { label: 'Undo', fn: () => { window.__v6UndoRun = true; try { orig.call(window, s.rowid, action, prev); } finally { window.__v6UndoRun = false; } }, ...{ group, groupLabel, flash } });
            }
            return r;
        };
        window.updateCloudAction.__v6undo = true;
    }
    // UX-E-01 (batch 33): repaint the rows + header line as writes move through sending → sent / offline / failed;
    // a failed write gets a sticky warning with Retry (announced once, not on every re-render).
    let _wsT = null; const _failSaid = new Set();
    window.addEventListener('s2g-spot-write', e => {
        const d = e.detail || {};
        clearTimeout(_wsT); _wsT = setTimeout(() => { try { if (activeTabID === 'list') render(); else paintSync(); } catch (_) { paintSync(); } }, Math.max(60, ackUntil - Date.now()));   // UX-E-37 (batch 42): let the pop finish
        if (d.state === 'failed' && !_failSaid.has(d.key)) {
            _failSaid.add(d.key);
            const what = d.action === 'update_status' ? (String(d.value).toLowerCase() === 'done' ? 'visited mark' : 'visited change') : (isStar({ priority: d.value }) ? 'star' : 'unstar');
            const msg = `Couldn't save the ${what} for ${d.spot || 'this spot'}. It's kept on this phone. Try again.`;
            // Decision B (batch 34, 23 Dec 2026): "Undo change" next to Retry puts this spot back to its last confirmed value.
            if (has('v6ToastAction')) v6ToastAction(msg, 0, 'warn', 'Retry', () => { _failSaid.clear(); if (has('s2gFlushSpotWrites')) s2gFlushSpotWrites(); },
                'Undo change', () => { _failSaid.delete(d.key); if (has('s2gUndoSpotWrite')) s2gUndoSpotWrite(d.rowId, d.action); });
            else if (has('v6Notify')) v6Notify('warn', msg, { ms: 0 });
        }
        if (d.state === 'undone') {
            if (d.rowId == null) _failSaid.clear(); else [..._failSaid].forEach(k => { if (k.split('|')[0] === String(d.rowId)) _failSaid.delete(k); });
        }
        if (d.state === 'sent' || d.state === 'undone') {
            _failSaid.delete(d.key);
            // the warning is no longer true once nothing has failed
            let anyFailed = false; try { anyFailed = Object.values(JSON.parse(localStorage.getItem('s2g_spot_writes') || '{}')).some(x => x.state === 'failed'); } catch (_) {}
            if (!anyFailed && has('v6HideToastIf')) v6HideToastIf(/^Couldn't save the /);
        }
    });
    try { new MutationObserver(() => paintSync()).observe(document.body, { attributes: true, attributeFilter: ['class'] }); } catch (_) {}
    window.addEventListener('online', () => setTimeout(paintSync, 50)); window.addEventListener('offline', () => setTimeout(paintSync, 50));

    // ── UX-E-28 (batch 56, 24 Dec 2026): Recently removed (spots removed on this phone, 7 days) ──
    function openSpotTrash() {
        let sh = $('v6SpotTrash'), ov = $('v6SpotTrashOv');
        if (!sh) {
            ov = document.createElement('div'); ov.id = 'v6SpotTrashOv'; ov.className = 'v6-sheet-overlay';
            sh = document.createElement('div'); sh.id = 'v6SpotTrash'; sh.className = 'v6-sheet';
            sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); sh.setAttribute('aria-labelledby', 'v6SpotTrashTitle');
            sh.innerHTML = `<div class="v6-sheet-handle" aria-hidden="true"></div>
                <div class="v6-sheet-head"><h2 id="v6SpotTrashTitle" class="v6-sheet-title">Recently removed</h2>
                  <button type="button" class="v6-sheet-close" data-x aria-label="Close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>
                <div style="padding:0 20px 24px"><p class="v6-row-sub" style="margin:0 0 8px">Spots you removed stay here on this phone for 7 days. The row is kept in the Sheet, so Restore brings it back for everyone.</p>
                  <div id="v6SpotTrashList" class="v6-grp" role="list" aria-live="polite"></div></div>`;
            document.body.appendChild(ov); document.body.appendChild(sh);
            const close = () => { sh.classList.remove('is-open'); ov.classList.remove('is-open'); };
            ov.addEventListener('click', close); sh.querySelector('[data-x]').addEventListener('click', close);
            sh.addEventListener('click', e => {
                const b = e.target.closest('[data-restore]'); if (!b) return;
                if (has('s2gRestoreSpot') && s2gRestoreSpot(b.dataset.restore, false)) { paintTrash(); if (!s2gSpotTrashList().length) close(); else { const nb = sh.querySelector('[data-restore]'); if (nb) try { nb.focus(); } catch (_) {} } }
            });
            if (has('s2gDialogize')) try { s2gDialogize(sh); } catch (_) {}
        }
        paintTrash();
        ov.classList.add('is-open'); sh.classList.add('is-open');
        setTimeout(() => { const f = sh.querySelector('[data-restore]') || sh.querySelector('[data-x]'); try { f.focus({ preventScroll: true }); } catch (_) {} }, 60);
    }
    function paintTrash() {
        const box = $('v6SpotTrashList'); if (!box) return;
        const list = has('s2gSpotTrashList') ? s2gSpotTrashList() : [];
        const D = 86400000;
        box.innerHTML = list.length ? list.map(e => {
            const s = e.spot, left = Math.max(1, Math.ceil((e.at + 7 * D - Date.now()) / D));
            const when = new Date(e.at).toLocaleDateString(s2gUiLocale(), { day: 'numeric', month: 'short' });
            // UX-E-28 (batch 57, 24 Dec 2026): who removed it, when known ("you" for this profile; another profile on this phone by name)
            let me = ''; try { me = String(currentUser || ''); } catch (_) {}
            const by = String(e.by || (s && s.removed_by) || '').trim();
            const byTxt = by ? ` by ${by.toLowerCase() === me.toLowerCase() ? 'you' : by}` : '';
            return `<div class="v6-row" role="listitem"><span class="v6-row-main"><span class="v6-row-title">${esc(s.spot_name || 'Unnamed spot')}</span>
                <span class="v6-row-sub">${esc([s.city && !/^global$/i.test(s.city) ? s.city : '', firstCat(s)].filter(Boolean).join(' · '))} · removed${esc(byTxt)} ${when} · kept ${left} more day${left !== 1 ? 's' : ''}</span></span>
                <button type="button" class="v6-btn v6-btn-ghost" data-restore="${esc(s.rowid)}" aria-label="Restore ${esc(s.spot_name || 'spot')}">Restore</button></div>`;
        }).join('') : '<p class="v6-row-sub" style="padding:8px 0">Nothing here.</p>';
    }
    window.v6OpenSpotTrash = openSpotTrash;

    // "No booking required" isn't an alert — show it calmly on the spot card
    function hookTray() {
        const reveal = window.revealMapItemDetailTrayHUD;
        if (typeof reveal !== 'function' || reveal.__v6s) return;
        window.revealMapItemDetailTrayHUD = function (spot) {
            const r = reveal.apply(this, arguments);
            try {
                const card = $('trayBackBookingWarningCard');
                if (card) card.classList.toggle('v6-book-calm', !needsBooking(spot || {}));
            } catch (_) {}
            // UX-E-28 (batch 56, 24 Dec 2026): Details › "Edit details" / "Remove from list" act on this spot
            try {
                const id = spot && spot.rowid, ed = $('trayEditSpotBtn'), rm = $('trayRemoveSpotBtn');
                if (ed) ed.onclick = () => { if (has('s2gOpenEditSpot')) s2gOpenEditSpot(id); };
                if (rm) rm.onclick = () => { if (has('s2gRemoveSpot')) s2gRemoveSpot(id); };
                const nm = (spot && spot.spot_name) || 'spot';
                if (ed) ed.setAttribute('aria-label', 'Edit details: ' + nm);
                if (rm) rm.setAttribute('aria-label', 'Remove from list: ' + nm);
            } catch (_) {}
            // UX-E-28 (batch 57, 24 Dec 2026): "Added by Maya" fact on the card when the Sheet knows (added_by is written by
            // the batch 57 script for spots added from the app; older rows have none, so nothing is shown).
            try {
                const facts = document.querySelector('#mapDetailTrayHUD .v6-spot-facts');
                let f = $('trayAddedBy');
                if (facts && !f) { f = document.createElement('span'); f.id = 'trayAddedBy'; f.className = 'v6-fact v6-fact-by'; facts.appendChild(f); }
                const by = String((spot && spot.added_by) || '').trim();
                if (f) {
                    let me = ''; try { me = String(currentUser || ''); } catch (_) {}
                    const who = by && me && by.toLowerCase() === me.toLowerCase() ? 'you' : by;
                    f.hidden = !by;
                    f.innerHTML = by ? `<i class="fa-solid fa-user-plus" aria-hidden="true"></i>Added by ${esc(who)}` : '';
                }
            } catch (_) {}
            return r;
        };
        window.revealMapItemDetailTrayHUD.__v6s = true;
    }

    function hook() {
        window.renderList = render;
        window.renderListAnimated = function (rowId) { if (window.__v6RowPatch != null && String(rowId) === window.__v6RowPatch && patchRow(rowId)) return; render(); };   // UX-E-37 (batch 51): patch the tapped row
        window.updateLiveDistancesUI = function () {
            try { if (activeTabID !== 'list') return; } catch (_) { return; }
            if (effectiveSort(getFilteredDatasetRows()) === 'near' && Date.now() - (window.__v6SlLast || 0) > 20000) { window.__v6SlLast = Date.now(); render(); }
        };
        window.refreshAllWeatherBadges = window.refreshAllWeatherBadges || function () {};
        hookUndo();
        hookTray();
        const head = $('v6SpotsHead');
        if (head) head.addEventListener('click', e => {
            const c = e.target.closest('[data-chip]');
            if (c) { const k = c.dataset.chip; chipsOn.has(k) ? chipsOn.delete(k) : chipsOn.add(k); render(); const box = $('gesture-touch-container'); if (box) box.scrollTop = 0; }
            // UX-E-18 (batch 33): Refresh button (non-touch route) and UX-E-01 Retry for unsaved changes
            if (e.target.closest('#v6SlRefresh')) { if (has('s2gRunSync')) s2gRunSync({ source: 'manual' }); else if (has('syncData')) syncData(true); }
            if (e.target.closest('[data-act="retrywrites"]') && has('s2gFlushSpotWrites')) s2gFlushSpotWrites();
            if (e.target.closest('[data-act="undowrites"]') && has('s2gUndoFailedSpotWrites')) s2gUndoFailedSpotWrites();   // Decision B (batch 34)
        });
        paintSync(); setInterval(paintSync, 30000);   // "Updated just now" → "Updated 14:05"
        const sel = $('v6SlSort');
        if (sel) sel.addEventListener('change', () => { sortMode = sel.value; localStorage.setItem(LS_SORT, sortMode); clusterCache = null; render(); const box = $('gesture-touch-container'); if (box) box.scrollTop = 0; });
        try { if (activeTabID === 'list') render(); } catch (_) {}
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hook); else hook();
})();
