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
            if (twin) { twin.twins.push(s); if ((isStar(s) && !isStar(twin.s)) || (isDone(twin.s) && !isDone(s))) { twin.twins.push(twin.s); twin.twins.splice(twin.twins.indexOf(s), 1); twin.s = s; } return; }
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
        return (isDone(s) && !keepIds.has(String(s.rowid)) ? 1000 : 0) + (far ? 500 : 0) + (!c ? 300 : 0) - (isStar(s) ? 100 : 0) - (st && st.open ? 10 : 0);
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
                <div class="v6-row-sub">Save places you want to visit. They show up here and on the map, ready to plan into days.</div>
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
    let lastDoneHidden = 0, lastRowIds = [];   // lastRowIds: UX-E-31 (batch 21)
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
            else if (doneOnlyCount()) html0 = `<i class="fa-solid fa-circle-check"></i><div class="v6-row-title">All your spots here are done</div><div class="v6-row-sub">Done spots are hidden by default.</div><button class="v6-btn v6-btn-ghost" data-act="showdone">Show done spots</button>`;   // UX-C-28 (batch 9)
            else if (spotsAll().length) html0 = `<i class="fa-solid fa-magnifying-glass"></i><div class="v6-row-title">Nothing matches your filters or search</div><button class="v6-btn v6-btn-ghost" data-act="clearall">Clear filters</button>`;
            else html0 = `<i class="fa-regular fa-folder-open"></i><div class="v6-row-title">No saved spots yet</div><div class="v6-row-sub">Use + to save a place from a link.</div>`;
            wrap.innerHTML = `<div class="v6-empty-card">${html0}</div>`;
            bind(wrap); return;
        }

        let html = '';
        // UX-C-28 (batch 9, 18 Dec 2026): say when the default "hide done" is keeping spots out.
        // Before: done spots vanished from the list and only a switch deep in the filter sheet said so.
        // Now: "3 done spots hidden · Show" at the top of the list (not in a day plan, 0 → no line).
        const hid = dc ? 0 : Math.max(0, (has('v6DoneHiddenCount') ? v6DoneHiddenCount() : 0) - kept);
        if (hid) html += `<div class="v6-sl-donehint${lastDoneHidden ? '' : ' is-new'}"><span><i class="fa-solid fa-circle-check" aria-hidden="true"></i>${hid} done ${hid === 1 ? 'spot' : 'spots'} hidden</span><button type="button" data-act="showdone" aria-label="Show ${hid} done ${hid === 1 ? 'spot' : 'spots'}">Show</button></div>`;
        lastDoneHidden = hid;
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
                html += `<div class="v6-fmsg is-info"><i class="fa-solid fa-plane"></i>You're far from these spots. Grouping by area is more useful while planning. <button class="v6-linkbtn" data-act="toarea">Group by area</button></div>`;
            if (!gs) {
                html += `<div class="v6-fmsg is-info"><i class="fa-solid fa-location-crosshairs"></i>Turn on location to sort by distance. Showing by area for now.</div>`;
                gs = grouped(shown, 'area', near);
            }
            gs.forEach(g => {
                html += `<section class="v6-sl-sec" aria-label="${esc(g.label)}, ${g.items.length} ${g.items.length === 1 ? 'spot' : 'spots'}"><div class="v6-sl-sech"><span>${esc(g.label)}</span><span class="v6-sl-count" aria-hidden="true">${g.items.length}</span></div><div class="v6-grp">`;
                g.items.forEach(o => { html += row(o, near, '', 0, mode === 'near'); });
                html += '</div></section>';
            });
        }
        const dupes = rows.length - items.length;
        html += `<div class="v6-sl-end">${shown.length} spot${shown.length !== 1 ? 's' : ''}${dupes ? ` · ${dupes} duplicate save${dupes !== 1 ? 's' : ''} folded in` : ''}</div>`;
        wrap.innerHTML = html;
        bind(wrap);
        if (keep && document.body.contains(box)) box.scrollTop = keep;
    }
    function row(o, near, lead, stopNo, showDist) {
        const s = o.s, done = isDone(s), star = isStar(s);
        const g = gps(), c = coords(s);
        const d = g && c ? km(g, c) : null;
        // UX-E-32 (batch 11, 18 Dec 2026): order by decision value and let the line wrap between bits.
        // Before: category · distance · Book ahead · opening · No location · Ticket · Visited on one
        // ellipsis line, so at 360 px 64 of 310 rows lost their right end (the states). Now: Visited,
        // opening status, Book ahead, No location, Ticket, then category and distance; 2 lines max.
        const bits = [];
        const pend = !!s._pending;   // UX-E-05 (batch 21): saved from this phone, waiting for the sync to give it an id
        if (pend) bits.push('<span class="is-pend"><i class="fa-solid fa-circle" aria-hidden="true"></i> Saved, syncing</span>');
        // UX-E-01 (batch 33, 23 Dec 2026): a star / visited change that hasn't reached the sheet says so on the row
        const ws = !pend && typeof window.s2gSpotWriteState === 'function' ? window.s2gSpotWriteState(s.rowid) : null;
        const WS = { sending: ['is-pend', 'fa-circle', 'Syncing'], offline: ['is-pend', 'fa-cloud-arrow-up', 'Will sync when online'], failed: ['is-warn', 'fa-triangle-exclamation', 'Not saved'] }[ws];
        if (WS) bits.unshift(`<span class="${WS[0]}"><i class="fa-solid ${WS[1]}" aria-hidden="true"></i> ${WS[2]}</span>`);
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
        if (pend) spoken.push('saved, syncing');
        if (WS) spoken.push(WS[2].toLowerCase());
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
        return `<div class="v6-sl-row${done ? ' is-done' : ''}" data-id="${esc(s.rowid)}">
            <button class="v6-sl-main" data-act="open" aria-label="${esc(ariaRow)}">
              ${lead || `<span class="v6-sl-ic"><i class="fa-solid ${done ? 'fa-check' : iconFor(s)}"></i></span>`}
              <span class="v6-sl-txt"><span class="v6-sl-name"><span class="v6-sl-nm">${stopNo ? `<b>${stopNo}</b> ` : ''}${esc(s.spot_name)}</span>${o.twins.length ? `<em>· ${o.twins.length + 1} saves</em>` : ''}${isNew ? '<span class="v6-sl-new" aria-hidden="true">New</span>' : ''}</span><span class="v6-sl-sub">${bits.map(b => `<span class="v6-sl-bit">${b}</span>`).join(' · ')}</span></span>
            </button>
            <button type="button" class="v6-sl-done${done ? ' is-on' : ''}" data-act="visited" aria-pressed="${done}" aria-label="Mark visited: ${esc(s.spot_name)}"><i class="fa-${done ? 'solid' : 'regular'} fa-circle-check" aria-hidden="true"></i></button>
            <button class="v6-sl-star${star ? ' is-on' : ''}" data-act="star" aria-pressed="${star}" aria-label="${star ? 'Unstar' : 'Star'} ${esc(s.spot_name)}"><i class="fa-${star ? 'solid' : 'regular'} fa-star"></i></button>
            ${ws === 'failed' ? `<div class="v6-sl-failline" role="group" aria-label="Change not saved: ${esc(s.spot_name)}"><span><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> Not saved</span><button type="button" class="v6-linkbtn" data-act="rowretry">Retry</button><button type="button" class="v6-linkbtn" data-act="rowundo">Undo change</button></div>` : ''}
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
        let txt, retry = false, tone = '';
        if (busy) txt = 'Checking for changes…';
        else if (failed && navigator.onLine !== false) { txt = `${ch(failed)} not saved`; retry = true; tone = 'is-warn'; }
        else if (n && navigator.onLine === false) txt = `${ch(n)} will sync when online`;
        else if (n) txt = `Sending ${ch(n)}…`;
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
    function bind(wrap) {
        wrap.onclick = e => {
            const b = e.target.closest('[data-act]'); if (!b) return;
            const a = b.dataset.act;
            if (a === 'clearchips') { chipsOn.clear(); return render(); }
            if (a === 'showdone') { if (has('v6ShowDoneSpots')) v6ShowDoneSpots(); return render(); }   // UX-C-28 (batch 9)
            if (a === 'allstars') { if (has('setPriorityFilterState')) setPriorityFilterState(false); else { try { showStarredOnly = false; } catch (_) {} } return render(); }
            if (a === 'toarea') { sortMode = 'area'; localStorage.setItem(LS_SORT, sortMode); render(); const bx = $('gesture-touch-container'); if (bx) bx.scrollTop = 0; return; }
            if (a === 'clearall') { if (has('v6ClearAllFilters')) v6ClearAllFilters(); else { try { checkedCitiesStateArray = []; checkedFilterStateArray = []; showStarredOnly = false; } catch (_) {} if (has('commitFilterChanges')) commitFilterChanges(); } return render(); }
            if (a === 'addspot') { if (has('toggleQuickAddModal')) toggleQuickAddModal(true); return; }          // UX-E-17
            if (a === 'aiadd') { if (has('openAIAssistNotepad')) openAIAssistNotepad(); return; }
            if (a === 'retryload') { window.s2gSpotsSync = { state: 'loading', at: Date.now() }; render(); if (has('syncData')) syncData(true); return; }
            if (a === 'dayoff') { if (has('v6ClearItineraryDay')) v6ClearItineraryDay(); else if (has('clearItineraryFilter')) clearItineraryFilter(); return render(); }
            const id = b.closest('.v6-sl-row') && b.closest('.v6-sl-row').dataset.id;
            const s = spotsAll().find(x => String(x.rowid) === String(id)); if (!s) return;
            if (a === 'open') return openSpot(s);
            // Decision B (batch 34, 23 Dec 2026): the failed row's own line — Retry sends again, Undo change reverts this spot.
            if (a === 'rowretry') { if (has('s2gFlushSpotWrites')) s2gFlushSpotWrites(); return; }
            if (a === 'rowundo') { if (has('s2gUndoSpotWrite')) s2gUndoSpotWrite(s.rowid); return; }
            // UX-E-31 (batch 21, 21 Dec 2026): one tap marks visited from the list (Undo snack from hookUndo).
            // Before: only the spot card or the planner could set Visited. Now: a 44 px check next to the star.
            if (a === 'visited') {
                if (s._pending) return pendingNote();
                const toDone = !isDone(s);
                if (toDone) keepRow(s.rowid);
                if (has('updateCloudAction')) updateCloudAction(s.rowid, 'update_status', toDone ? 'Done' : 'Pending');
                return;
            }
            if (a === 'star' && s._pending) return pendingNote();
            if (a === 'star') { if (has('updateCloudAction')) updateCloudAction(s.rowid, 'toggle_priority', isStar(s) ? 'Normal' : 'Starred'); }
        };
    }
    // ── UX-E-31 (batch 21): keep a just-visited row on screen for the Undo window ──
    const keepIds = new Set();
    function keepRow(id) {
        const k = String(id); keepIds.add(k);
        setTimeout(() => { keepIds.delete(k); try { if (activeTabID === 'list' && !document.querySelector('.v6-sl-row:focus-within')) render(); } catch (_) {} }, 8500);
    }
    function pendingNote() { if (has('v6Toast')) v6Toast('Still syncing this spot. Try again in a moment.', 3000, 'info'); }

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
            if (!s) { if (has('v6Toast')) v6Toast('Saved. It will show here after the next sync.', 4000, 'info'); return; }
            const el = rowEl(s);
            if (el) return flash(el);
            const showAnyway = () => {
                chipsOn.clear();
                if (has('v6ClearAllFilters')) v6ClearAllFilters();
                if (isDone(s) && has('v6ShowDoneSpots')) v6ShowDoneSpots();
                render(); const e2 = rowEl(s); if (e2) flash(e2);
            };
            if (t.force) return showAnyway();   // the user already chose "Show anyway"
            if (has('v6Snack')) v6Snack(`${s.spot_name} is hidden by your filters`, 'Show anyway', showAnyway, 8000);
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
            if (s && prev != null && !window.__v6UndoRun && has('v6Snack')) {
                const name = s.spot_name;
                let msg = action === 'update_status' ? (String(value).toLowerCase() === 'done' ? `${name} marked visited` : `${name} marked not visited`)
                    : (isStar({ priority: value }) ? `Starred ${name}` : `Unstarred ${name}`);
                // UX-E-01 (batch 33, 23 Dec 2026): offline, the snack says where the change is. Undo stays an Undo
                // (it is not proof the sheet has it; the row and the header line show that).
                if (navigator.onLine === false) msg += '. Saved on this phone · will sync when online';
                v6Snack(msg, 'Undo', () => { window.__v6UndoRun = true; try { orig.call(window, s.rowid, action, prev); } finally { window.__v6UndoRun = false; } });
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
        clearTimeout(_wsT); _wsT = setTimeout(() => { try { if (activeTabID === 'list') render(); else paintSync(); } catch (_) { paintSync(); } }, 60);
        if (d.state === 'failed' && !_failSaid.has(d.key)) {
            _failSaid.add(d.key);
            const what = d.action === 'update_status' ? (String(d.value).toLowerCase() === 'done' ? 'visited mark' : 'visited change') : (isStar({ priority: d.value }) ? 'star' : 'unstar');
            const msg = `Couldn't save the ${what} for ${d.spot || 'this spot'}. It's kept on this phone. Try again.`;
            // Decision B (batch 34, 23 Dec 2026): "Undo change" next to Retry puts this spot back to its last confirmed value.
            if (has('v6ToastAction')) v6ToastAction(msg, 0, 'warn', 'Retry', () => { _failSaid.clear(); if (has('s2gFlushSpotWrites')) s2gFlushSpotWrites(); },
                'Undo change', () => { _failSaid.delete(d.key); if (has('s2gUndoSpotWrite')) s2gUndoSpotWrite(d.rowId, d.action); });
            else if (has('v6Toast')) v6Toast(msg, 0, 'warn');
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
            return r;
        };
        window.revealMapItemDetailTrayHUD.__v6s = true;
    }

    function hook() {
        window.renderList = render;
        window.renderListAnimated = function () { render(); };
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
