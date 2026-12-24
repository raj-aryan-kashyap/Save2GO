// UX-0-20 (batch 37, 23 Dec 2026): dates and times here use s2gUiLocale() / s2gTimeOpts() (aap.js), so they follow the phone's
// locale and 12/24 h. Before: [] / undefined (browser default) or forced 'en-US'.
// ================================================================
//  itin_map_v6.js  —  Save2Go V6 · itinerary day on the map
//
//  When an itinerary day is active (activeItineraryFilter), this file
//  takes over drawing the map markers and adds:
//    • numbered stop pins (order first), next stop highlighted
//    • clusters that show order ranges ("1–3"), tap to zoom / fan out
//    • a progress-aware route: done = solid grey, next leg = violet + arrow,
//      upcoming = dotted; long legs (>50 km) = thin arc labelled "900 km"
//    • off-screen chips for stops outside the view
//    • smart fit (main group of stops, far-away stops become chips)
//    • a day bar ("Up next · in 25 min") + full day sheet
//    • day context on the spot card (Stop 4 of 10, time, getting there, skip)
//    • states: done / now / up next / upcoming / overdue / skipped
//  Without an active day the original map code runs unchanged.
//
//  Decisions (see BACKLOG.md):
//    • Skip is stored on this device only (localStorage), not in itinerary data.
//    • Walking time is estimated from distance (×1.3 detour, 4.8 km/h).
// ================================================================
(function () {
    'use strict';

    const $   = id => document.getElementById(id);
    const has = n => typeof window[n] === 'function';
    const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const LS_SKIP = 'v6_itin_skipped';
    const LONG_LEG_KM = 50;
    const MAIN_GROUP_KM = 50;
    // UX-0-10 (batch 35, 23 Dec 2026): read Reduce Motion live (TD-36). Before: read once at load, so turning the
    // setting on mid-session still animated the day fan-in and the stop fly-to. Now: one shared check from map.js.
    const RM_MQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
    const isRM = () => (typeof window.s2gReduceMotion === 'function' ? window.s2gReduceMotion() : !!RM_MQ.matches);

    const G = {
        map:   () => { try { return leafletMapInstance || null; } catch (_) { return null; } },
        layer: () => { try { return mapMarkersLayerGroup || null; } catch (_) { return null; } },
        f:     () => { try { return activeItineraryFilter || null; } catch (_) { return null; } },
        itins: () => { try { return savedItineraries || []; } catch (_) { return []; } },
        spots: () => { try { return travelSpots || []; } catch (_) { return []; } },
        tab:   () => { try { return activeTabID; } catch (_) { return 'map'; } },
        gps:   () => { try { return (gpsStatusCachedBool && userLat && userLon) ? { lat: userLat, lon: userLon } : null; } catch (_) { return null; } },
    };

    // ── helpers ─────────────────────────────────────────────────────────────
    function km(a, b) {
        const R = 6371, r = d => d * Math.PI / 180;
        const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lon - a.lon) / 2) ** 2;
        return 2 * R * Math.asin(Math.sqrt(h));
    }
    const fmtKm = d => s2gFmtDistance(d * 1000);   // UX-B-37 (batch 16): one formatter (aap.js)
    function walkMin(d) { return Math.max(1, Math.round(d * 1.3 / 4.8 * 60)); }
    function fmtDur(min) {
        if (min < 60) return `${min} min`;
        const h = Math.floor(min / 60), m = min % 60;
        return m ? `${h} h ${m} min` : `${h} h`;
    }
    function dayDate(day, minutes) {
        if (!day || !day.date) return null;
        const [y, mo, d] = String(day.date).split('-').map(Number);
        if (!y) return null;
        return new Date(y, mo - 1, d, 0, Number(minutes) || 0);
    }
    const fmtTime = dt => dt ? dt.toLocaleTimeString(s2gUiLocale(), s2gTimeOpts()) : '';
    const fmtDay  = day => { const dt = dayDate(day, 0); return dt ? dt.toLocaleDateString(s2gUiLocale(), { weekday: 'short', day: 'numeric', month: 'short' }) : ''; };
    function rel(min) {   // minutes from now → "in 25 min" / "in 3 h"
        if (min <= 0) return 'now';
        if (min < 60) return `in ${min} min`;
        if (min < 24 * 60) { const h = Math.floor(min / 60), m = min % 60; return `in ${h} h${m ? ' ' + m + ' min' : ''}`; }
        const d = Math.round(min / 1440); return `in ${d} day${d === 1 ? '' : 's'}`;
    }
    function realCoords(o) {
        const la = parseFloat(String((o && o.latitude) || '').trim()), lo = parseFloat(String((o && o.longitude) || '').trim());
        return (!isNaN(la) && !isNaN(lo) && !(la === 0 && lo === 0)) ? { lat: la, lon: lo } : null;
    }
    function skipped() { try { return new Set(JSON.parse(localStorage.getItem(LS_SKIP) || '[]')); } catch (_) { return new Set(); } }
    function setSkipped(s) { localStorage.setItem(LS_SKIP, JSON.stringify([...s])); }
    const skipKey = (itinId, dayIdx, rowid) => `${itinId}:${dayIdx}:${rowid}`;
    const isStarSpot = s => ['high', '🔥', 'must do', 'starred'].includes(String((s && s.priority) || '').toLowerCase());

    // ── Day context: everything the views need, computed once per render ───
    function ctx() {
        const f = G.f(); if (!f) return null;
        const itin = G.itins().find(i => i.id === f.itineraryId); if (!itin) return null;
        const day = (itin.days || [])[f.dayIndex]; if (!day) return null;
        const realDays = (itin.days || []).map((d, i) => ({ d, i })).filter(x => !x.d || !x.d.isSuggested);
        const dayNo = Math.max(1, realDays.findIndex(x => x.i === f.dayIndex) + 1);
        const now = new Date();
        const sk = skipped();
        const spots = G.spots();
        const items = (day.timeline || []).map((it, idx) => {
            const spot = spots.find(s => String(s.rowid) === String(it.rowid)) || null;
            const src = spot || it;
            // Real coordinates only — a city-centre guess would put a numbered stop in the wrong place
            const c = realCoords(src) || (spot ? realCoords(it) : null);
            const start = it.sch_start != null && it.sch_start !== '' ? dayDate(day, it.sch_start) : null;
            const end = it.sch_end != null && it.sch_end !== '' ? dayDate(day, it.sch_end) : null;
            const done = !!it.isDone || String((spot && spot.status) || '').toLowerCase().trim() === 'done';
            return { n: idx + 1, idx, it, spot: spot || it, lat: c ? c.lat : null, lon: c ? c.lon : null, hasLoc: !!c,
                     start, end, done, skipped: sk.has(skipKey(itin.id, f.dayIndex, it.rowid)),
                     anchored: !!it.isAnchored, name: (spot && spot.spot_name) || it.spot_name || 'Stop' };
        });
        const d0 = dayDate(day, 0), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const when = !d0 ? 'unknown' : d0 < today ? 'past' : d0 > today ? 'future' : 'today';
        let nextIdx = -1;
        items.forEach(x => {
            const open = !x.done && !x.skipped;
            if (when === 'today' && x.start && x.end) {
                if (x.done) x.state = 'done';
                else if (x.skipped) x.state = 'skipped';
                else if (now >= x.start && now < x.end) x.state = 'now';
                else if (now >= x.end) x.state = 'overdue';
                else x.state = 'upcoming';
            } else if (when === 'past') x.state = x.done ? 'done' : x.skipped ? 'skipped' : 'missed';
            else x.state = x.done ? 'done' : x.skipped ? 'skipped' : 'upcoming';
            if (nextIdx < 0 && open && (x.state === 'now' || x.state === 'upcoming')) nextIdx = x.idx;
        });
        if (nextIdx >= 0 && items[nextIdx].state === 'upcoming') items[nextIdx].state = 'next';
        const doneCount = items.filter(x => x.done).length;
        return { f, itin, day, dayNo, items, nextIdx, when, now, doneCount, title: itin.title || 'Untitled' };
    }
    window.v6ItinDayContext = ctx;

    // ════════════════════════════════════════════════════════════════════
    //  MAP RENDERER (replaces plotDynamicMarkersOnCanvasMap while a day is on)
    // ════════════════════════════════════════════════════════════════════
    let lastDayKey = null, lastOrderSig = null, fanKey = null, enterAnim = false;

    function renderDayOnMap() {
        const map = G.map(), layer = G.layer(); if (!map || !layer) return false;
        const c = ctx(); if (!c) return false;
        layer.clearLayers();

        const dayKey = `${c.itin.id}:${c.f.dayIndex}`;
        const sig = c.items.map(x => x.it.rowid).join(',');
        if (dayKey !== lastDayKey) { enterAnim = !isRM(); fanKey = null; }
        else if (lastOrderSig && sig !== lastOrderSig && has('v6Notify')) v6Notify('info', 'Order updated');
        lastDayKey = dayKey; lastOrderSig = sig;

        const stops = c.items.filter(x => x.hasLoc);
        const zoom = map.getZoom();

        // Group stops that overlap on screen (34 px) → range clusters
        const groups = [];
        stops.forEach(s => {
            const p = map.latLngToLayerPoint([s.lat, s.lon]);
            let g = groups.find(g => g.p.distanceTo(p) < 34);
            if (g) g.stops.push(s); else groups.push({ p, stops: [s] });
        });
        const pos = new Map();   // idx → [lat, lon] actually drawn
        groups.forEach(g => {
            const key = g.stops.map(s => s.n).join('-');
            if (g.stops.length > 1 && key === fanKey) {
                // Fanned out: spread around the group centre
                const cLat = g.stops.reduce((a, s) => a + s.lat, 0) / g.stops.length;
                const cLon = g.stops.reduce((a, s) => a + s.lon, 0) / g.stops.length;
                const cp = map.latLngToLayerPoint([cLat, cLon]);
                g.stops.forEach((s, i) => {
                    const ang = (i / g.stops.length) * Math.PI * 2 - Math.PI / 2;
                    const ll = map.layerPointToLatLng(L.point(cp.x + Math.cos(ang) * 34, cp.y + Math.sin(ang) * 34));
                    pos.set(s.idx, [ll.lat, ll.lng]);
                    addPin(layer, c, s, [ll.lat, ll.lng], zoom);
                });
            } else if (g.stops.length > 1) {
                const lat = g.stops.reduce((a, s) => a + s.lat, 0) / g.stops.length;
                const lon = g.stops.reduce((a, s) => a + s.lon, 0) / g.stops.length;
                g.stops.forEach(s => pos.set(s.idx, [lat, lon]));
                addRange(layer, c, g.stops, [lat, lon], key);
            } else {
                const s = g.stops[0];
                pos.set(s.idx, [s.lat, s.lon]);
                addPin(layer, c, s, [s.lat, s.lon], zoom);
            }
        });

        // Route legs in order
        let legNo = 0;
        for (let i = 1; i < stops.length; i++) {
            const a = stops[i - 1], b = stops[i];
            const pa = pos.get(a.idx), pb = pos.get(b.idx);
            if (!pa || !pb || (pa[0] === pb[0] && pa[1] === pb[1])) continue;
            const kind = c.when === 'past' ? 'done' : b.idx < c.nextIdx || (c.nextIdx < 0 && (b.done || b.skipped)) ? 'done'
                       : b.idx === c.nextIdx ? 'next' : (b.state === 'overdue' ? 'overdue' : 'up');
            const dist = km({ lat: a.lat, lon: a.lon }, { lat: b.lat, lon: b.lon });
            addLeg(layer, map, pa, pb, kind, dist, legNo++);
        }
        updateOffscreen(c, stops);
        if (enterAnim) setTimeout(() => { enterAnim = false; }, 1200);
        return true;
    }

    function pinIconHtml(c, s, zoom) {
        const st = s.state;
        const label = st === 'now' ? `Now · until ${fmtTime(s.end)}`
                    : st === 'next' ? (c.when === 'today' && s.start ? `${fmtTime(s.start)} · Up next` : c.when === 'future' ? (s.start ? `${s.idx > 0 ? 'Next' : 'First'} · ${fmtTime(s.start)}` : 'Up next') : 'Up next')
                    : st === 'overdue' ? `Was due ${fmtTime(s.start)}`
                    : (zoom >= 16 && s.start ? fmtTime(s.start) : '');
        const inner = st === 'done' ? '<i class="fa-solid fa-check"></i>' : st === 'skipped' ? '<i class="fa-solid fa-forward"></i>' : s.n;
        const delay = enterAnim ? `style="animation-delay:${Math.min(s.idx, 15) * 60}ms"` : '';
        return `<div class="v6-ip v6-ip--${st}${enterAnim ? ' is-enter' : ''}" ${delay} aria-label="Stop ${s.n}: ${esc(s.name)}">` +
               `<span class="v6-ip-dot">${inner}</span>` +
               (s.n === 1 && st !== 'done' ? '<span class="v6-ip-flag">Start</span>' : '') +
               (label ? `<span class="v6-ip-label">${esc(label)}</span>` : '') + `</div>`;
    }
    function addPin(layer, c, s, ll, zoom) {
        const big = s.state === 'next' || s.state === 'now';
        const icon = L.divIcon({ html: pinIconHtml(c, s, zoom), className: 'v6-ip-wrap', iconSize: [44, 44], iconAnchor: [22, 22] });   // UX-B-18: 44 px tap target (was 28/34 px); the dot stays 26/32 px
        const m = L.marker(ll, { icon, zIndexOffset: big ? 2000 : (s.state === 'done' ? 0 : 1000 - s.idx), keyboard: true, title: `Stop ${s.n}: ${s.name}` });
        m.on('click', e => { L.DomEvent.stopPropagation(e); openStop(s.idx); });
        layer.addLayer(m);
    }
    function compressRange(nums) {
        const out = []; let a = nums[0], b = nums[0];
        for (let i = 1; i <= nums.length; i++) {
            if (nums[i] === b + 1) { b = nums[i]; continue; }
            out.push(a === b ? `${a}` : `${a}–${b}`); a = b = nums[i];
        }
        return out.join(', ');
    }
    function addRange(layer, c, group, ll, key) {
        const nums = group.map(s => s.n).sort((x, y) => x - y);
        const allDone = group.every(s => s.done || s.skipped);
        const hasNext = group.some(s => s.idx === c.nextIdx);
        const label = compressRange(nums);
        const w = Math.max(34, 14 + label.length * 7);
        // The next / current stop keeps its label even when it's inside a range
        const nx = group.find(s => s.idx === c.nextIdx);
        const sub = nx ? (nx.state === 'now' ? `${nx.n} · Now` : `${nx.n} · ${c.when === 'today' && nx.start ? fmtTime(nx.start) + ' · ' : ''}Up next`) : '';
        const icon = L.divIcon({
            html: `<div class="v6-ir${allDone ? ' is-done' : ''}${hasNext ? ' has-next' : ''}${nx && nx.state === 'now' ? ' is-now' : ''}${enterAnim ? ' is-enter' : ''}" aria-label="Stops ${label}">${allDone ? '<i class="fa-solid fa-check"></i> ' : ''}${label}${sub ? `<span class="v6-ip-label">${esc(sub)}</span>` : ''}</div>`,
            className: 'v6-ip-wrap', iconSize: [w, 30], iconAnchor: [w / 2, 15] });
        const m = L.marker(ll, { icon, zIndexOffset: hasNext ? 1900 : 900, title: `Stops ${label}` });
        m.on('click', e => {
            L.DomEvent.stopPropagation(e);
            const map = G.map();
            if (map.getZoom() < 17) {
                const b = L.latLngBounds(group.map(s => [s.lat, s.lon]));
                map.fitBounds(b, { padding: [90, 90], maxZoom: 18, animate: true });
            } else { fanKey = key; plotDynamicMarkersOnCanvasMap(); }
        });
        layer.addLayer(m);
    }
    function addLeg(layer, map, pa, pb, kind, dist, legNo) {
        const cls = `v6-leg v6-leg--${kind}${enterAnim ? ' is-enter' : ''}`;
        const style = { done: { color: '#5f6a80', weight: 3, opacity: 0.85 },
                        next: { color: '#8b7cf6', weight: 4, opacity: 1 },
                        up:   { color: '#8b7cf6', weight: 3, opacity: 0.85, dashArray: '1 8' },
                        // UX-B-20 (batch 26, 23 Dec 2026): overdue legs get their own shape, not just amber.
                        // Before: up and overdue were both dotted '1 8' (same in greyscale). Now: overdue is dash-dot
                        // ('10 6 1 6', round caps) plus an amber direction arrow on every overdue leg; up stays dotted, next solid.
                        overdue: { color: '#fbbf24', weight: 3, opacity: 0.9, dashArray: '10 6 1 6' } }[kind];
        let pts = [pa, pb];
        if (dist > LONG_LEG_KM) {
            // Long legs (train / flight): a thin arc instead of a line across the country
            const A = map.latLngToLayerPoint(pa), B = map.latLngToLayerPoint(pb);
            const mid = A.add(B).divideBy(2), v = B.subtract(A);
            const ctrl = mid.add(L.point(-v.y, v.x).multiplyBy(0.18));
            pts = [];
            for (let t = 0; t <= 1.0001; t += 0.05) {
                const x = (1 - t) * (1 - t) * A.x + 2 * (1 - t) * t * ctrl.x + t * t * B.x;
                const y = (1 - t) * (1 - t) * A.y + 2 * (1 - t) * t * ctrl.y + t * t * B.y;
                const ll = map.layerPointToLatLng(L.point(x, y)); pts.push([ll.lat, ll.lng]);
            }
            Object.assign(style, { weight: 2, dashArray: '2 6', opacity: 0.8 });
            const m = pts[Math.floor(pts.length / 2)];
            layer.addLayer(L.marker(m, { interactive: false, icon: L.divIcon({ className: 'v6-ip-wrap', iconSize: [70, 20], iconAnchor: [35, 10],
                html: `<div class="v6-leg-km">${fmtKm(dist)}</div>` }) }));
        }
        const line = L.polyline(pts, Object.assign({ lineCap: 'round', lineJoin: 'round', interactive: false, className: cls }, style));
        layer.addLayer(line);
        if (enterAnim && line._path) line._path.style.animationDelay = `${Math.min(legNo, 15) * 60 + 80}ms`;
        // Direction arrow on the next leg (and every 3rd upcoming leg)
        if (kind === 'next' || kind === 'overdue' || (kind === 'up' && legNo % 3 === 0)) {   // UX-B-20 (batch 26): + every overdue leg
            const A = map.latLngToLayerPoint(pts[Math.floor((pts.length - 1) / 2)]);
            const B = map.latLngToLayerPoint(pts[Math.min(pts.length - 1, Math.floor((pts.length - 1) / 2) + 1)]);
            if (A.distanceTo(B) > 0 && map.latLngToLayerPoint(pa).distanceTo(map.latLngToLayerPoint(pb)) > 70) {
                const ang = Math.atan2(B.y - A.y, B.x - A.x) * 180 / Math.PI;
                layer.addLayer(L.marker(pts[Math.floor((pts.length - 1) / 2)], { interactive: false, icon: L.divIcon({ className: 'v6-ip-wrap', iconSize: [16, 16], iconAnchor: [8, 8],
                    html: `<div class="v6-leg-arrow v6-leg-arrow--${kind}" style="transform:rotate(${ang}deg)"><i class="fa-solid fa-chevron-right"></i></div>` }) }));
            }
        }
    }

    // ── Off-screen chips ────────────────────────────────────────────────────
    // UX-B-21 (batch 40, 23 Dec 2026): edge indicators sit at the edge, are real touch targets and never overlap.
    // Before: 30 px chips with 12 px text on an inset ellipse (85 px inside the left/right edges, over pins), one
    // chip per 150 km group, a second group in the same direction pushed to the next sector, so chips could cover
    // each other and the route. Now: one chip per direction (8 sectors, west = −4 = +4), 44 px tall, 13 px text,
    // pinned 8 px inside the edge of the free map area — below the header/chips, above the day bar, FAB and tab
    // bar, clear of the right rail, info pill and map credit (measured live, so safe-area padding from batch 24
    // is included); chips that would still touch slide along their edge, and as a last resort merge into the
    // neighbour ("3 stops · 342 km"). Labels: "3–4 · 342 km" (≤ 3 stops) or "5 stops · 176 km" (nearest).
    const OFF_AVOID = '#v6Header, #v6ChipRow, #v6InfoPill, #v6LayersBtn, #shortcutMagnifyingButton, #hardwareCompassRecenterButtonNode, #v6DayBar, #globalFloatingActionPlusButton, #v6SpotsPill, .leaflet-control-attribution, nav, #v6Snack';
    const DIRS = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
    function offFreeArea(box) {
        const br = box.getBoundingClientRect();
        const obs = [...document.querySelectorAll(OFF_AVOID)].map(el => {
            if (el.offsetParent === null && getComputedStyle(el).position !== 'fixed') return null;
            const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return null;
            if (getComputedStyle(el).visibility === 'hidden') return null;
            return { l: r.left - br.left, t: r.top - br.top, r: r.right - br.left, b: r.bottom - br.top, id: el.id || el.tagName };
        }).filter(Boolean);
        const W = br.width, H = br.height, M = 8;
        // top band: everything that spans the top (header + chip row); bottom band: day bar / FAB / tab bar
        let top = M, bottom = H - M;
        obs.forEach(o => {
            const wide = (o.r - o.l) > W * 0.45;
            if (wide && o.t < H * 0.35) top = Math.max(top, o.b + M);
            if ((wide || o.id === 'globalFloatingActionPlusButton') && o.b > H * 0.65) bottom = Math.min(bottom, o.t - M);
        });
        const side = obs.filter(o => !((o.r - o.l) > W * 0.45) && o.t < bottom && o.b > top);   // rail, info pill, credit
        return { W, H, M, top, bottom, left: M, right: W - M, side };
    }
    const hit = (a, b, gap) => a.l < b.r + gap && b.l < a.r + gap && a.t < b.b + gap && b.t < a.b + gap;
    function updateOffscreen(c, stops) {
        const box = $('v6OffChips'); const map = G.map(); if (!box || !map) return;
        if (!c || G.tab() !== 'map') { box.innerHTML = ''; return; }
        const b = map.getBounds().pad(-0.02);
        const out = stops.filter(s => !b.contains([s.lat, s.lon]));
        if (!out.length || out.length === stops.length) { box.innerHTML = ''; return; }
        const center = map.getCenter(), cp = map.latLngToContainerPoint(center);
        const A = offFreeArea(box);
        const ax = (A.left + A.right) / 2, ay = (A.top + A.bottom) / 2;
        // one bucket per direction (8 sectors; −4 and +4 are the same "west")
        const buckets = new Map();
        out.forEach(s => {
            const p = map.latLngToContainerPoint([s.lat, s.lon]);
            const k = ((Math.round(Math.atan2(p.y - cp.y, p.x - cp.x) / (Math.PI / 4)) % 8) + 8) % 8;
            if (!buckets.has(k)) buckets.set(k, []);
            buckets.get(k).push(s);
        });
        const label = items => {
            const nums = items.map(s => s.n).sort((x, y) => x - y);
            const near = Math.min(...items.map(s => km({ lat: center.lat, lon: center.lng }, { lat: s.lat, lon: s.lon })));
            const txt = nums.length <= 3 ? compressRange(nums) : `${nums.length} stops`;
            return { txt: `${txt} · ${fmtKm(near)}`, aria: `${nums.length === 1 ? 'Stop' : 'Stops'} ${compressRange(nums)}, ${fmtKm(near)} away`, nums };
        };
        let chips = [...buckets.entries()].map(([k, items]) => ({ k, items, ang: k * Math.PI / 4 }));
        const html = ch => { const L1 = label(ch.items); const dir = DIRS[((ch.dirK != null ? ch.dirK : ch.k) % 8 + 8) % 8];
            return `<button type="button" class="v6-offchip" data-stops="${ch.items.map(s => s.idx).join(',')}" aria-label="${esc(L1.aria)}, to the ${dir}">` +
                   `<i class="fa-solid fa-arrow-right" aria-hidden="true" style="transform:rotate(${ch.k * 45}deg)"></i>${esc(L1.txt)}</button>`; };
        // place: ray from the free area's centre to its edge, chip kept fully inside, then off the side controls
        function place(list) {
            box.innerHTML = list.map(html).join('');
            const els = [...box.children];
            const placed = [];
            list.forEach((ch, i) => {
                const el = els[i], w = el.offsetWidth || 100, h = el.offsetHeight || 44;
                const dx = Math.cos(ch.ang), dy = Math.sin(ch.ang);
                const tx = dx ? ((dx > 0 ? A.right - w / 2 : A.left + w / 2) - ax) / dx : Infinity;
                const ty = dy ? ((dy > 0 ? A.bottom - h / 2 : A.top + h / 2) - ay) / dy : Infinity;
                const t = Math.min(Math.abs(tx), Math.abs(ty));
                let x = Math.min(A.right - w / 2, Math.max(A.left + w / 2, ax + dx * t));
                let y = Math.min(A.bottom - h / 2, Math.max(A.top + h / 2, ay + dy * t));
                const vertEdge = Math.abs(tx) <= Math.abs(ty);   // on the left/right edge → slide up/down
                const rect = () => ({ l: x - w / 2, r: x + w / 2, t: y - h / 2, b: y + h / 2 });
                for (let n = 0; n < 12; n++) {
                    const blk = A.side.concat(placed.map(p => p.r)).find(o => hit(rect(), o, 4));
                    if (!blk) break;
                    if (vertEdge) y = (y >= (blk.t + blk.b) / 2 && blk.b + 8 + h / 2 <= A.bottom) || blk.t - 8 - h / 2 < A.top ? blk.b + 8 + h / 2 : blk.t - 8 - h / 2;
                    else x = (x >= (blk.l + blk.r) / 2 && blk.r + 8 + w / 2 <= A.right) || blk.l - 8 - w / 2 < A.left ? blk.r + 8 + w / 2 : blk.l - 8 - w / 2;
                    if (y < A.top + h / 2 || y > A.bottom - h / 2 || x < A.left + w / 2 || x > A.right - w / 2) { x = NaN; break; }
                }
                const r = rect();
                const clash = isNaN(x) || A.side.concat(placed.map(p => p.r)).some(o => hit(r, o, 4));
                placed.push({ ch, el, r, x, y, clash });
            });
            return placed;
        }
        let placed = place(chips);
        // last resort: a chip with no free spot merges into the nearest-direction chip (then re-layout)
        for (let guard = 0; guard < 8 && placed.some(p => p.clash) && chips.length > 1; guard++) {
            const bad = placed.find(p => p.clash).ch;
            const others = chips.filter(c2 => c2 !== bad);
            const dist = c2 => Math.min((c2.k - bad.k + 8) % 8, (bad.k - c2.k + 8) % 8);
            const into = others.sort((p, q) => dist(p) - dist(q))[0];
            into.items = into.items.concat(bad.items);
            chips = others;
            placed = place(chips);
        }
        placed.forEach(p => { if (isNaN(p.x)) { p.el.remove(); return; } p.el.style.left = Math.round(p.x) + 'px'; p.el.style.top = Math.round(p.y) + 'px'; });
        box.dataset.free = [A.left, A.top, A.right, A.bottom].map(Math.round).join(',');   // for QA
    }

    // ── Smart fit: main group of stops; far ones become off-screen chips ────
    function fitDay() {
        const map = G.map(); if (!map) return;
        try { if (_mapDetailTrayVisible) return; } catch (_) {}
        const c = ctx(); if (!c) return;
        const stops = c.items.filter(x => x.hasLoc); if (!stops.length) return;
        let best = stops[0], bestN = 0;
        stops.forEach(s => { const n = stops.filter(t => km(s, t) <= MAIN_GROUP_KM).length; if (n > bestN) { bestN = n; best = s; } });
        const main = stops.filter(t => km(best, t) <= MAIN_GROUP_KM);
        try { isCameraLocked = false; if (has('syncCameraLockVisualUIState')) syncCameraLockVisualUIState(); } catch (_) {}
        if (main.length === 1) map.setView([main[0].lat, main[0].lon], 16, { animate: true });
        else map.fitBounds(L.latLngBounds(main.map(s => [s.lat, s.lon])), { paddingTopLeft: [50, 140], paddingBottomRight: [50, 170], animate: true, duration: 0.6, maxZoom: 17 });
    }

    // ════════════════════════════════════════════════════════════════════
    //  DAY BAR + DAY SHEET
    // ════════════════════════════════════════════════════════════════════
    function stateText(c, s) {
        if (!s) return '';
        const mins = s.start ? Math.round((s.start - c.now) / 60000) : null;
        if (s.state === 'now') return `Now · until ${fmtTime(s.end)}`;
        // UX-B-20 (batch 26, 23 Dec 2026): the words carry the state, not only the colour. Before: "Was due 14:00"
        // (amber) next to "Up next · in 25 min" (violet). Now: "Overdue · 25 min" (minutes past the planned start)
        // with a warning icon, and "Up next" with an arrow icon (stateIcon below).
        if (s.state === 'overdue') { const late = s.start ? Math.max(1, Math.round((c.now - s.start) / 60000)) : null; return late ? `Overdue · ${fmtDur(late)}` : 'Overdue'; }
        if (s.state === 'next') return c.when === 'today' && mins != null ? `Up next · ${rel(mins)}` : c.when === 'future' ? `${c.doneCount || s.idx > 0 ? 'Next' : 'First'} stop · ${fmtDay(c.day)}` : 'Up next';
        if (s.state === 'done') return 'Done';
        if (s.state === 'skipped') return 'Skipped';
        if (s.state === 'missed') return 'Not visited';
        if (c.when === 'today' && mins != null && mins > 0) return rel(mins);
        return '';
    }
    // UX-B-20 (batch 26): a shape cue for each live state, used before the state words in the bar, day sheet and card.
    function stateIcon(st) {
        const ic = { next: 'fa-arrow-right', overdue: 'fa-triangle-exclamation', now: 'fa-circle-play', done: 'fa-check', skipped: 'fa-forward' }[st];
        return ic ? `<i class="fa-solid ${ic} v6-st-ico" aria-hidden="true"></i>` : '';
    }
    function updateBar() {
        const bar = $('v6DayBar'); if (!bar) return;
        const c = ctx();
        document.body.classList.toggle('v6-day-on', !!c);
        if (!c || G.tab() !== 'map') { bar.classList.add('hidden'); return; }
        bar.classList.remove('hidden');
        const total = c.items.length;
        let top, main, sub = '', walk = null;
        const nx = c.nextIdx >= 0 ? c.items[c.nextIdx] : null;
        const overdue = c.items.filter(x => x.state === 'overdue');
        if (!total) { top = `${fmtDay(c.day)} · Day ${c.dayNo}`; main = 'No stops planned'; }
        else if (c.when === 'past') { top = `${fmtDay(c.day)} · Day ${c.dayNo}`; main = 'This day is over'; sub = `${c.doneCount} of ${total} done`; }
        else if (nx) {
            top = stateText(c, nx);
            main = `${nx.n} · ${nx.name}`;
            // UX-B-19 (batch 15, 21 Dec 2026): the walk time is the actionable value, so it gets its own icon,
            // the brighter text colour and says where it is measured from ("from you" / "from stop 3").
            sub = nx.start ? `${fmtTime(nx.start)}${nx.end ? '–' + fmtTime(nx.end) : ''}` : '';
            walk = nx.state === 'next' ? travelInfo(c, nx) : null;
        } else if (overdue.length) { top = `${overdue.length} ${overdue.length === 1 ? 'stop' : 'stops'} overdue`; main = `${overdue[0].n} · ${overdue[0].name}`; sub = 'Mark visited or skip'; }
        else { top = 'All stops visited'; main = `${c.title} · Day ${c.dayNo}`; }
        const tone = nx && nx.state === 'now' ? 'is-now' : (!nx && overdue.length) ? 'is-warn' : '';
        const topIco = !total || c.when === 'past' ? '' : nx ? stateIcon(nx.state) : overdue.length ? stateIcon('overdue') : '';
        const walkHtml = walk ? `<span class="v6-db-walk"><i class="fa-solid ${walk.long ? 'fa-route' : 'fa-person-walking'}" aria-hidden="true"></i>${esc(walk.text)}<span class="v6-db-from"> ${esc(walk.from)}</span></span>` : '';
        // Walk first (the actionable value), the time range after it: at 390 px the range is what gets cut, not "from stop 4".
        const subHtml = (sub || walkHtml) ? `<div class="v6-db-sub">${walkHtml}${sub && walkHtml ? '<span aria-hidden="true"> · </span>' : ''}${sub ? `<span>${esc(sub)}</span>` : ''}</div>` : '';
        bar.innerHTML = `<div class="v6-db-main"><div class="v6-db-top ${tone}">${topIco}${esc(top)}</div><div class="v6-db-name">${esc(main)}</div>${subHtml}</div>` +
            `<div class="v6-db-side"><span class="v6-db-count" aria-hidden="true">${c.doneCount}/${total}</span><i class="fa-solid fa-chevron-up" aria-hidden="true"></i></div>`;
        const subTxt = [walk ? `${walk.text} ${walk.from}` : '', sub].filter(Boolean).join(', ');
        bar.setAttribute('aria-label', `${top}. ${main}.${subTxt ? ' ' + subTxt + '.' : ''} ${c.doneCount} of ${total} done. Open day plan`);
    }
    // UX-B-19 (batch 15): returns { text, from, long } so the bar can say where the walk starts.
    // Before: "~8 min walk" meant "from you" or "from the previous stop" with no way to tell.
    function travelInfo(c, s) {
        const prev = c.items.slice(0, s.idx).reverse().find(x => x.hasLoc);
        const useGps = c.when === 'today' && G.gps() && s.hasLoc && km(G.gps(), s) < 30;
        const from = useGps ? G.gps() : prev;
        if (!from || !s.hasLoc) return null;
        const d = km(from, s);
        const fromTxt = useGps ? 'from you' : `from stop ${prev.n}`;
        if (d > LONG_LEG_KM) return { text: `${fmtKm(d)} away`, from: fromTxt, long: true };
        return { text: `~${fmtDur(walkMin(d))} walk`, from: fromTxt, long: false };
    }

    function openDaySheet() {
        const c = ctx(); if (!c) return;
        renderDaySheet(c);
        $('v6DayOverlay').classList.remove('hidden');
        requestAnimationFrame(() => $('v6DaySheet').classList.add('is-open'));
        if (has('_setFabsVisible')) _setFabsVisible(false);
    }
    function closeDaySheet() {
        $('v6DaySheet').classList.remove('is-open');
        $('v6DayOverlay').classList.add('hidden');
        if (has('_setFabsVisible')) setTimeout(() => _setFabsVisible(true), 200);
    }
    function realDays(itin) { return (itin.days || []).map((d, i) => ({ d, i })).filter(x => !x.d || !x.d.isSuggested); }
    function renderDaySheet(c) {
        const days = realDays(c.itin);
        const pos = days.findIndex(x => x.i === c.f.dayIndex);
        const prev = days[pos - 1], next = days[pos + 1];
        const total = c.items.length, pct = total ? Math.round(c.doneCount / total * 100) : 0;
        const noLoc = c.items.filter(x => !x.hasLoc).length;
        $('v6DayTitle').textContent = `Day ${c.dayNo} · ${fmtDay(c.day)}`;
        let h = `<div class="v6-ds-head">
            <button class="v6-x" data-act="day" data-val="${prev ? prev.i : ''}" ${prev ? '' : 'disabled'} aria-label="Previous day"><i class="fa-solid fa-chevron-left"></i></button>
            <div class="v6-ds-mid"><div class="v6-row-sub">${esc(c.title)}${c.itin.city ? ' · ' + esc(c.itin.city) : ''}</div>
              <div class="v6-ds-progress"><span style="width:${pct}%"></span></div>
              <div class="v6-row-sub">${c.doneCount} of ${total} done${c.when === 'past' ? ' · this day is over' : c.when === 'future' ? ' · ' + esc(fmtDay(c.day)) : ''}</div></div>
            <button class="v6-x" data-act="day" data-val="${next ? next.i : ''}" ${next ? '' : 'disabled'} aria-label="Next day"><i class="fa-solid fa-chevron-right"></i></button></div>`;
        if (!total) h += `<div class="v6-empty">No stops planned for this day.</div>`;
        else {
            h += `<div class="v6-grp v6-ds-list">` + c.items.map(s => `
              <button class="v6-row v6-ds-row is-${s.state}" data-act="stop" data-val="${s.idx}">
                <span class="v6-ip v6-ip--${s.state} v6-ip--static"><span class="v6-ip-dot">${s.state === 'done' ? '<i class="fa-solid fa-check"></i>' : s.state === 'skipped' ? '<i class="fa-solid fa-forward"></i>' : s.n}</span></span>
                <span class="v6-row-main"><span class="v6-row-title">${esc(s.name)}</span>
                  <span class="v6-row-sub">${s.start ? fmtTime(s.start) + (s.end ? '–' + fmtTime(s.end) : '') : 'No time set'}${s.anchored ? ' · fixed time' : ''}${!s.hasLoc ? ' · no location' : ''}</span></span>
                <span class="v6-ds-state is-${s.state}">${stateText(c, s) ? stateIcon(s.state) : ''}${esc(stateText(c, s))}</span>
              </button>`).join('') + `</div>`;
            if (noLoc) h += `<div class="v6-fhint">${noLoc} ${noLoc === 1 ? 'stop has' : 'stops have'} no location and ${noLoc === 1 ? 'isn\'t' : 'aren\'t'} on the map.</div>`;
        }
        $('v6DayBody').innerHTML = h;
    }
    function switchDay(dayIndex) {
        const c = ctx(); if (!c || dayIndex === '' || dayIndex == null) return;
        if (has('applyItineraryDayFilter')) applyItineraryDayFilter(c.itin.id, Number(dayIndex));
        setTimeout(() => { const c2 = ctx(); if (c2) renderDaySheet(c2); updateBar(); }, 60);
    }

    // ════════════════════════════════════════════════════════════════════
    //  STOP CARD — day context
    // ════════════════════════════════════════════════════════════════════
    let cardIdx = null;
    function openStop(idx) {
        const c = ctx(); if (!c) return;
        const s = c.items[idx]; if (!s) return;
        cardIdx = idx;
        const spot = (has('getFilteredDatasetRows') ? getFilteredDatasetRows() : []).find(x => String(x.rowid) === String(s.it.rowid)) || Object.assign({ distStr: '' }, s.spot);
        if (spot.distStr == null) spot.distStr = '';
        if (has('revealMapItemDetailTrayHUD')) revealMapItemDetailTrayHUD(spot, isStarSpot(spot));
    }
    function stepStop(dir) {
        const c = ctx(); if (!c || cardIdx == null) return;
        let i = cardIdx + dir;
        while (c.items[i] && !c.items[i].hasLoc) i += dir;
        const s = c.items[i]; if (!s) return;
        // UX-B-25 (batch 26, 23 Dec 2026): one camera move per step. Before: panTo(stop) started, then the card's
        // selected-pin pan (map.js) fired 60 ms later from a mid-animation position, so the camera jumped about
        // (stop 4 landed dead centre, stop 5 above the card) and rapid taps queued moves. Now: any running move is
        // stopped, and the selected-pin code pans once to put the stop in the middle of the strip above the card
        // (a jump under Reduce Motion). The saved view is untouched while stepping (batch 7 rule), so closing the
        // card returns to the view from before the first stop was opened.
        const map = G.map();
        if (map) { try { map.stop(); } catch (_) {} }
        window._s2gSelPinCentre = true;
        openStop(i);
    }
    function injectCardContext() {
        const tray = $('mapDetailTrayHUD'); if (!tray) return;
        const front = tray.querySelector('.flip-card-front-face'); if (!front) return;
        let box = $('trayDayCtx');
        const c = ctx();
        const rowid = ($('trayActionBtn') || {}).getAttribute ? $('trayActionBtn').getAttribute('data-row-id') : null;
        const s = c && c.items.find(x => String(x.it.rowid) === String(rowid));
        if (!c || !s) { if (box) box.remove(); tray.classList.remove('v6-day-farcard'); cardIdx = null; return; }
        cardIdx = s.idx;
        // UX-B-25 (batch 26): ‹ › are disabled when no stop with a location exists that way, and say why.
        const hasPrev = c.items.slice(0, s.idx).some(x => x.hasLoc), hasNext = c.items.slice(s.idx + 1).some(x => x.hasLoc);
        if (!box) {
            box = document.createElement('div'); box.id = 'trayDayCtx'; box.className = 'v6-dctx';
            const facts = front.querySelector('.v6-spot-facts');
            (facts || front.firstChild).after(box);
        }
        // Distance from the user is noise during a day unless they're nearby
        const g = G.gps();
        tray.classList.toggle('v6-day-farcard', !(g && s.hasLoc && km(g, s) < 30));
        const timeChip = s.start ? `${fmtTime(s.start)}${s.end ? '–' + fmtTime(s.end) : ''}` : 'No time set';
        const st = stateText(c, s);
        const prev = c.items.slice(0, s.idx).reverse().find(x => x.hasLoc);
        let travel = '';
        if (prev && s.hasLoc) {
            const d = km(prev, s);
            if (d > LONG_LEG_KM) travel = `${fmtKm(d)} from stop ${prev.n}`;
            else {
                const w = walkMin(d);
                const leave = (c.when === 'today' && s.start && (s.state === 'next' || s.state === 'upcoming')) ? ` · leave by ${fmtTime(new Date(s.start - w * 60000))}` : '';
                travel = `~${fmtDur(w)} walk · ${fmtKm(d)} from stop ${prev.n}${leave}`;
            }
        }
        box.innerHTML = `
          <div class="v6-dctx-head"><span>Stop ${s.n} of ${c.items.length} · Day ${c.dayNo}</span>
            <span class="v6-dctx-nav"><button data-dir="-1" aria-label="${hasPrev ? 'Previous stop' : 'No earlier stops on the map'}" ${hasPrev ? '' : 'disabled'}><i class="fa-solid fa-chevron-left" aria-hidden="true"></i></button>
            <button data-dir="1" aria-label="${hasNext ? 'Next stop' : 'No later stops on the map'}" ${hasNext ? '' : 'disabled'}><i class="fa-solid fa-chevron-right" aria-hidden="true"></i></button></span></div>
          <div class="v6-dctx-chips"><span class="v6-dctx-chip is-time">${esc(timeChip)}</span>${st && st !== timeChip ? `<span class="v6-dctx-chip is-${s.state}">${stateIcon(s.state)}${esc(st)}</span>` : ''}${s.anchored ? '<span class="v6-dctx-chip">Fixed time</span>' : ''}</div>
          ${travel ? `<div class="v6-dctx-travel"><i class="fa-solid fa-person-walking"></i>${esc(travel)}</div>` : ''}
          ${s.it._reason && !s.done ? `<div class="v6-dctx-why"><i class="fa-solid fa-lightbulb"></i><span>${esc(s.it._reason.split(' · ').filter(p => !/walk$|transit$|train or car$|from /.test(p)).join(' · ') || s.it._reason)}</span></div>` : ''}
          <button class="v6-dctx-skip" data-skip="1">${s.skipped ? '<i class="fa-solid fa-rotate-left"></i> Undo skip' : '<i class="fa-solid fa-forward"></i> Skip this stop'}</button>`;
        box.querySelectorAll('[data-dir]').forEach(b => b.onclick = e => { e.stopPropagation(); stepStop(Number(b.dataset.dir)); });
        box.querySelector('[data-skip]').onclick = e => { e.stopPropagation(); toggleSkip(s); };
    }
    function toggleSkip(s) {
        const c = ctx(); if (!c) return;
        const set = skipped(), k = skipKey(c.itin.id, c.f.dayIndex, s.it.rowid);
        const was = set.has(k);
        if (was) set.delete(k); else set.add(k);
        setSkipped(set);
        refreshAll();
        injectCardContext();
        if (!was && has('v6Notify')) v6Notify('info', `Skipped ${s.name}`);
    }

    // ════════════════════════════════════════════════════════════════════
    //  WIRING
    // ════════════════════════════════════════════════════════════════════
    function refreshAll() {
        if (has('plotDynamicMarkersOnCanvasMap')) plotDynamicMarkersOnCanvasMap();
        updateBar();
        if (!$('v6DaySheet').classList.contains('hidden') && $('v6DaySheet').classList.contains('is-open')) { const c = ctx(); if (c) renderDaySheet(c); }
    }

    function hook() {
        const plot = window.plotDynamicMarkersOnCanvasMap;
        if (typeof plot === 'function' && !plot.__v6i) {
            window.plotDynamicMarkersOnCanvasMap = function () {
                if (G.f() && G.tab() !== 'itinerary') {
                    try { if (renderDayOnMap()) { updateBar(); return; } } catch (e) { console.warn('[V6 itin map] fallback to classic', e); }
                }
                const r = plot.apply(this, arguments);
                const box = $('v6OffChips'); if (box) box.innerHTML = '';
                updateBar();
                return r;
            };
            window.plotDynamicMarkersOnCanvasMap.__v6i = true;
        }
        if (has('autoFitMapToItineraryDaySpots') && !window.autoFitMapToItineraryDaySpots.__v6i) {
            window.autoFitMapToItineraryDaySpots = fitDay;
            window.autoFitMapToItineraryDaySpots.__v6i = true;
        }
        const reveal = window.revealMapItemDetailTrayHUD;
        if (typeof reveal === 'function' && !reveal.__v6i) {
            window.revealMapItemDetailTrayHUD = function () { const r = reveal.apply(this, arguments); try { injectCardContext(); } catch (e) { console.warn(e); } return r; };
            window.revealMapItemDetailTrayHUD.__v6i = true;
        }
        const sw = window.switchMasterMenuDashboardTab;
        if (typeof sw === 'function' && !sw.__v6i) {
            window.switchMasterMenuDashboardTab = function () { const r = sw.apply(this, arguments); updateBar(); const c = ctx(); updateOffscreen(c, c ? c.items.filter(x => x.hasLoc) : []); return r; };
            window.switchMasterMenuDashboardTab.__v6i = true;
        }
    }

    function init() {
        if (!$('v6DayBar')) return;
        hook();
        $('v6DayBar').addEventListener('click', openDaySheet);
        $('v6DayOverlay').addEventListener('click', closeDaySheet);
        $('v6DayClose').addEventListener('click', closeDaySheet);
        if ($('v6DayOpenTrip')) $('v6DayOpenTrip').addEventListener('click', () => { const c = ctx(); closeDaySheet(); if (c && has('v6OpenTripDay')) v6OpenTripDay(c.itin.id, c.f.dayIndex); });
        $('v6DayOff').addEventListener('click', () => { closeDaySheet(); if (has('v6ClearItineraryDay')) v6ClearItineraryDay(); updateBar(); });
        $('v6DayBody').addEventListener('click', e => {
            const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
            if (b.dataset.act === 'day') switchDay(b.dataset.val);
            if (b.dataset.act === 'stop') {
                const idx = Number(b.dataset.val); const c = ctx(); const s = c && c.items[idx];
                closeDaySheet();
                const map = G.map();
                if (s && s.hasLoc && map) map.setView([s.lat, s.lon], Math.max(map.getZoom(), 16), { animate: !isRM() });
                setTimeout(() => openStop(idx), isRM() ? 0 : 380);
            }
        });
        $('v6OffChips').addEventListener('click', e => {
            const b = e.target.closest('.v6-offchip'); if (!b) return;
            const c = ctx(); if (!c) return;
            const list = b.dataset.stops.split(',').map(Number).map(i => c.items[i]).filter(s => s && s.hasLoc);
            const map = G.map(); if (!map || !list.length) return;
            if (list.length === 1) map.setView([list[0].lat, list[0].lon], 15, { animate: true });
            else map.fitBounds(L.latLngBounds(list.map(s => [s.lat, s.lon])), { paddingTopLeft: [50, 140], paddingBottomRight: [50, 170], maxZoom: 16, animate: true });
        });
        document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('v6DaySheet').classList.contains('is-open')) closeDaySheet(); });
        // Keep "in 25 min", now/overdue states fresh
        setInterval(() => { if (G.f() && G.tab() === 'map' && !document.hidden) { if (has('plotDynamicMarkersOnCanvasMap')) plotDynamicMarkersOnCanvasMap(); } }, 60000);
        updateBar();
        if (G.f() && has('plotDynamicMarkersOnCanvasMap')) setTimeout(() => plotDynamicMarkersOnCanvasMap(), 300);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
