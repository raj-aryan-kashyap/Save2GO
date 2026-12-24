// UX-0-20 (batch 37, 23 Dec 2026): dates and times here use s2gUiLocale() / s2gTimeOpts() (aap.js), so they follow the phone's
// locale and 12/24 h. Before: [] / undefined (browser default) or forced 'en-US'.
// ================================================================
//  planner_v6.js  —  Save2Go V6 · itinerary planner (build + recalculate)
//
//  Replaces generateIntelligentItinerary() and executeRecalculateEngine()
//  from itinerary.js. Same data shape (days[].timeline[] with sch_start /
//  sch_end in minutes), so every existing screen keeps working.
//
//  1. Real data — per-weekday opening hours (incl. split hours), visit length
//     for every category the sheet uses, fixed times only for real bookings.
//  2. Base — "Staying at" (saved spot, address or city centre). Days start
//     there; spots > 40 km away become day trips.
//  3. Areas — each day focuses on one dense part of town; must-dos spread.
//  4. Order — booked times first, lunch/dinner at meal times near where you
//     are, rest ordered for short travel within opening hours, then a 2-opt
//     clean-up. Viewpoints near sunset, museums/markets in the morning.
//  5. Gaps — walk / transit / train-or-car time from distance.
//  6. Weather + pacing — outdoor spots avoided on rainy days; Relaxed = fewer
//     stops + an afternoon break.
//  7. Reasons — every stop gets _reason; itinerary gets _planNotes.
//  8. Recalculate — re-plans the rest of today from now (and your location)
//     with the same rules, moves unfinished past stops forward.
// ================================================================
(function () {
    'use strict';

    // ── small helpers ────────────────────────────────────────────────────────
    const $ = id => document.getElementById(id);
    const has = n => typeof window[n] === 'function';
    const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const DAY_RADIUS_KM = 40;
    // UX-B-37 (batch 23, 22 Dec 2026): day-trip distances and the "more than 40 km away" note use s2gFmtDistance (follows Distance units)
    const DAYTRIP_GROUP_KM = 30;
    const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const pad = n => String(n).padStart(2, '0');
    const hhmm = m => { m = Math.round(m); const h = Math.floor(m / 60) % 24; return `${pad(h)}:${pad(m % 60)}`; };
    const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const addDays = (dateStr, n) => { const [y, m, d] = dateStr.split('-').map(Number); return ymd(new Date(y, m - 1, d + n)); };
    const weekday = dateStr => { const [y, m, d] = dateStr.split('-').map(Number); return new Date(y, m - 1, d).getDay(); };
    const dayName = dateStr => DAYS[weekday(dateStr)].replace(/^./, c => c.toUpperCase());

    function km(a, b) {
        if (!a || !b || a.lat == null || b.lat == null) return null;
        const R = 6371, r = x => x * Math.PI / 180;
        const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lon - a.lon) / 2) ** 2;
        return 2 * R * Math.asin(Math.sqrt(h));
    }
    function realCoords(o) {
        const la = parseFloat(String((o && (o.latitude ?? o._lat)) ?? '').trim());
        const lo = parseFloat(String((o && (o.longitude ?? o._lng)) ?? '').trim());
        return (!isNaN(la) && !isNaN(lo) && !(la === 0 && lo === 0)) ? { lat: la, lon: lo } : null;
    }

    // ── 5. Travel model ──────────────────────────────────────────────────────
    // ≤ 1.8 km on foot (×1.3 detour, 4.8 km/h) · ≤ 15 km city transit
    // (~18 km/h + 8 min) · ≤ 120 km regional train/car (~50 km/h + 15 min)
    // · beyond that intercity (~80 km/h + 25 min).
    function travel(a, b) {
        const d = km(a, b);
        if (d == null) return { min: 15, km: null, mode: 'unknown' };
        const road = d * 1.3;
        if (road <= 1.8) return { min: Math.max(2, Math.round(road / 4.8 * 60)), km: d, mode: 'walk' };
        if (d <= 15) return { min: Math.round(road / 18 * 60 + 8), km: d, mode: 'transit' };
        if (d <= 120) return { min: Math.round(road / 50 * 60 + 15), km: d, mode: 'long' };
        return { min: Math.round(road / 80 * 60 + 25), km: d, mode: 'long' };
    }
    function travelText(tr) {
        if (!tr || tr.km == null) return '';
        const t = tr.min < 60 ? `${tr.min} min` : `${Math.floor(tr.min / 60)} h${tr.min % 60 ? ' ' + (tr.min % 60) + ' min' : ''}`;
        return tr.mode === 'walk' ? `${t} walk` : tr.mode === 'transit' ? `${t} by transit` : `${t} by train or car`;
    }

    // ── 1a. Categories: visit length + typical hours + preferences ───────────
    // dur = [Max pacing, Relaxed pacing] in minutes; open/close used only when
    // the sheet has no hours for that weekday.
    const CAT_RULES = [
        { key: 'breakfast', re: /breakfast|brunch/, dur: [45, 60], open: 420, close: 690, meal: true },
        { key: 'food', re: /food|restaurant|dining|eat|bistro|brasserie|trattoria|pizz|street food|dinner|lunch/, dur: [60, 90], open: 480, close: 1380, meal: true },
        { key: 'cafe', re: /caf[eé]|coffee|bakery|boulangerie|patisserie|p[aâ]tisserie|dessert|ice cream|gelato/, dur: [30, 45], open: 420, close: 1140 },
        { key: 'museum', re: /museum|mus[eé]e/, dur: [90, 120], open: 600, close: 1080, morning: true },
        { key: 'gallery', re: /gallery|exhibition|art/, dur: [60, 90], open: 600, close: 1080 },
        { key: 'culture', re: /culture|cultural|history|heritage|library|theatre|theater|opera/, dur: [75, 105], open: 600, close: 1080, morning: true },
        { key: 'market', re: /market|march[eé]/, dur: [60, 90], open: 480, close: 840, morning: true, outdoor: true },
        { key: 'viewpoint', re: /viewpoint|view|lookout|panorama|sunset|rooftop|observ/, dur: [30, 45], open: 0, close: 1440, sunset: true, outdoor: true },
        { key: 'photo', re: /photo|instagram|street art|mural/, dur: [30, 45], open: 0, close: 1440, outdoor: true },
        { key: 'landmark', re: /landmark|monument|church|cathedral|basilica|chapel|palace|castle|ch[aâ]teau|tower|bridge|square|attraction|sight/, dur: [60, 90], open: 540, close: 1140 },
        { key: 'park', re: /park|garden|jardin/, dur: [60, 90], open: 420, close: 1200, outdoor: true },
        { key: 'nature', re: /nature|hike|trail|lake|mountain|beach|waterfall|forest|river|coast/, dur: [90, 150], open: 420, close: 1200, outdoor: true },
        { key: 'village', re: /village|town|old town/, dur: [120, 180], open: 540, close: 1140, outdoor: true },
        { key: 'shopping', re: /shop|boutique|mall|street|souvenir|flea/, dur: [60, 90], open: 600, close: 1200 },
        { key: 'activity', re: /activity|tour|experience|sport|class|workshop|cruise|boat|bike/, dur: [90, 120], open: 540, close: 1140 },
        { key: 'relax', re: /relax|spa|wellness|bath|hammam/, dur: [60, 90], open: 540, close: 1260 },
        { key: 'bar', re: /\bbar\b|pub|wine|cocktail|brewery|speakeasy/, dur: [60, 90], open: 1020, close: 1500, evening: true },
        { key: 'nightlife', re: /night|club|cabaret|show|concert|jazz|live music/, dur: [90, 120], open: 1200, close: 1560, evening: true },
        { key: 'hotel', re: /hotel|hostel|stay|accommodation|airbnb/, dur: [0, 0], open: 0, close: 1440, skip: true },
    ];
    const DEFAULT_RULE = { key: 'other', dur: [60, 90], open: 540, close: 1080 };
    const _catCache = new Map();
    function catInfo(catString) {
        const k = String(catString || '');
        if (_catCache.has(k)) return _catCache.get(k);
        const parts = k.toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
        let primary = null; const flags = {};
        parts.forEach(p => {
            const r = CAT_RULES.find(r => r.re.test(p));
            if (!r) return;
            if (!primary) primary = r;
            ['outdoor', 'morning', 'evening', 'meal'].forEach(f => { if (r[f]) flags[f] = true; });
            if (r.sunset && r === primary) flags.sunset = true;
        });
        const info = Object.assign({}, primary || DEFAULT_RULE, flags, { key: (primary || DEFAULT_RULE).key, label: (parts[0] || 'spot') });
        _catCache.set(k, info);
        return info;
    }
    const isFoodCat = c => /food|restaurant|dining|eat|bistro|brunch|breakfast|lunch|dinner/i.test(c || '');
    const isHotelCat = c => /hotel|hostel|stay|accommodation/i.test(c || '');

    // ── 1b. Opening hours from the sheet ─────────────────────────────────────
    // "Monday Closed\nTuesday 10:00 AM to 8:00 PM\n…", split hours with commas,
    // "Open 24 hours", "Monday to Friday …". Anything else → unknown (guess).
    function parseClock(s) {
        s = String(s || '').trim().toLowerCase();
        if (/noon/.test(s)) return { m: 720, mer: true };
        if (/midnight/.test(s)) return { m: 1440, mer: true };
        const m = s.match(/(\d{1,2})(?:[:.h](\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?/);
        if (!m) return null;
        let h = +m[1]; const min = +(m[2] || 0);
        if (h > 24 || min > 59) return null;
        if (m[3]) { h = h % 12; if (m[3][0] === 'p') h += 12; }
        return { m: h * 60 + min, mer: !!m[3], pm: m[3] && m[3][0] === 'p', h12: +m[1] };
    }
    function parseRange(txt) {
        const parts = txt.split(/\s*(?:\bto\b|–|—|-)\s*/i);
        if (parts.length < 2) return null;
        const a = parseClock(parts[0]), b = parseClock(parts[1]);
        if (!a || !b) return null;
        let s = a.m, e = b.m;
        if (!a.mer && b.mer && b.pm && a.h12 < 12 && a.h12 <= b.h12) s += 720;  // "1–6 PM"
        if (e <= s) e += 1440;                                                // past midnight
        return [s, e];
    }
    const _hoursCache = new Map();
    function parseHours(text) {
        const key = String(text || '');
        if (_hoursCache.has(key)) return _hoursCache.get(key);
        const byDay = {};
        const dayIdx = w => DAYS.findIndex(d => d.startsWith(w.toLowerCase().slice(0, 3)));
        key.split(/\n|;/).forEach(line => {
            const m = line.match(/^\s*(mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?(?:\s*(?:to|–|—|-)\s*(mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?)?\s*:?\s*(.*)$/i);
            let days = [];
            let rest = '';
            if (m) {
                const a = dayIdx(m[1]), b = m[2] ? dayIdx(m[2]) : a;
                for (let i = a; ; i = (i + 1) % 7) { days.push(i); if (i === b) break; }
                rest = m[3];
            } else if (/^\s*(daily|every ?day|open daily)/i.test(line)) {
                days = [0, 1, 2, 3, 4, 5, 6]; rest = line.replace(/^\s*(daily|every ?day|open daily)\s*:?/i, '');
            } else return;
            let ranges;
            if (/closed/i.test(rest)) ranges = [];
            else if (/24\s*hours|24\/7|all day/i.test(rest)) ranges = [[0, 1440]];
            else { ranges = rest.split(',').map(parseRange).filter(Boolean); if (!ranges.length) return; }
            days.forEach(d => { byDay[d] = ranges; });
        });
        const res = { byDay, known: Object.keys(byDay).length > 0 };
        _hoursCache.set(key, res);
        return res;
    }
    function hoursFor(spot, info, dateStr) {
        const p = parseHours(spot.opening_hours);
        const wd = weekday(dateStr);
        if (p.known && p.byDay[wd]) {
            // a range that started the day before and runs past midnight also counts
            const prev = (p.byDay[(wd + 6) % 7] || []).filter(r => r[1] > 1440).map(r => [0, r[1] - 1440]);
            return { ranges: prev.concat(p.byDay[wd]), real: true };
        }
        return { ranges: [[info.open, info.close]], real: false };
    }

    // ── 1c. Fixed times only for real bookings ───────────────────────────────
    // "Booked for 19:30", "reservation at 8 pm", "tour starts 10:00" — not
    // "shops open from 10:00" or "booking recommended".
    const BOOK_RE = /\b(booked|reserved|reservation (?:at|for)|confirmed|my (?:ticket|booking|slot|reservation)|tickets? (?:for|at)|entry (?:at|slot)|time ?slot|tour (?:at|starts?)|check-?in at)\b[^.\n]{0,30}?\b(\d{1,2}(?:[:.h]\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)|\d{1,2}[:.h]\d{2})/i;
    const ADVICE_RE = /\b(recommend|advis|suggest|should|must|required|optional|not needed|no booking|if you|consider|in advance)/i;
    function detectBooking(text) {
        const t = String(text || '');
        const m = t.match(BOOK_RE);
        if (!m) return null;
        const sentence = t.slice(Math.max(0, t.lastIndexOf('.', m.index) + 1), t.indexOf('.', m.index + m[0].length) + 1 || t.length);
        if (ADVICE_RE.test(sentence)) return null;
        const c = parseClock(m[2]);
        return c ? c.m : null;
    }
    window.v6DetectBooking = detectBooking;

    // ── 6. Weather + sunset (Open-Meteo, cached; solar maths as fallback) ────
    function solarSunsetUTC(dateStr, lat, lon) {
        const [y, mo, d] = dateStr.split('-').map(Number);
        const N = Math.floor((Date.UTC(y, mo - 1, d) - Date.UTC(y, 0, 0)) / 864e5);
        const rad = Math.PI / 180, lngH = lon / 15, t = N + (18 - lngH) / 24;
        const M = 0.9856 * t - 3.289;
        let L = (M + 1.916 * Math.sin(M * rad) + 0.020 * Math.sin(2 * M * rad) + 282.634 + 360) % 360;
        let RA = (Math.atan(0.91764 * Math.tan(L * rad)) / rad + 360) % 360;
        RA = (RA + Math.floor(L / 90) * 90 - Math.floor(RA / 90) * 90) / 15;
        const sinDec = 0.39782 * Math.sin(L * rad), cosDec = Math.cos(Math.asin(sinDec));
        const cosH = (Math.cos(90.833 * rad) - sinDec * Math.sin(lat * rad)) / (cosDec * Math.cos(lat * rad));
        if (cosH > 1 || cosH < -1) return null;
        const H = Math.acos(cosH) / rad / 15;
        const T = H + RA - 0.06571 * t - 6.622;
        return (((T - lngH) % 24) + 24) % 24 * 60;
    }
    const _wxCache = new Map();
    async function fetchWeather(lat, lon) {
        const k = `${lat.toFixed(2)},${lon.toFixed(2)}`;
        const c = _wxCache.get(k);
        if (c && Date.now() - c.at < 3 * 36e5) return c;
        const out = { at: Date.now(), days: {}, offsetMin: null };
        try {
            const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 5000);
            const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&daily=weather_code,sunset,precipitation_probability_max&timezone=auto&forecast_days=16`, { signal: ctl.signal });
            clearTimeout(tm);
            const j = await r.json();
            out.offsetMin = j.utc_offset_seconds != null ? j.utc_offset_seconds / 60 : null;
            (j.daily && j.daily.time || []).forEach((dt, i) => {
                const code = j.daily.weather_code[i], pp = (j.daily.precipitation_probability_max || [])[i];
                const ss = String(j.daily.sunset[i] || '').slice(11, 16);
                out.days[dt] = { rain: ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) && (pp == null || pp >= 50),
                                 sunset: ss ? (+ss.slice(0, 2)) * 60 + (+ss.slice(3)) : null };
            });
        } catch (_) { /* offline → solar maths + device offset */ }
        _wxCache.set(k, out);
        return out;
    }
    function dayWeather(wx, dateStr, base, city) {
        const d = (wx && wx.days[dateStr]) || {};
        let sunset = d.sunset;
        if (sunset == null && base) {
            const utc = solarSunsetUTC(dateStr, base.lat, base.lon);
            let off = wx && wx.offsetMin != null ? wx.offsetMin : -new Date().getTimezoneOffset();
            // Open-Meteo gives today's offset; shift by an hour when the trip date and today
            // fall on different sides of daylight saving (Europe / North America only)
            if (wx && wx.offsetMin != null && base.lat > 25 && base.lon > -130 && base.lon < 45) {
                const inDst = ds => { const [y, m, dd] = ds.split('-').map(Number); const lastSun = mo => { const d = new Date(y, mo + 1, 0); return d.getDate() - d.getDay(); };
                    return (m > 3 && m < 10) || (m === 3 && dd >= lastSun(2)) || (m === 10 && dd < lastSun(9)); };
                off += (inDst(dateStr) ? 60 : 0) - (inDst(ymd(new Date())) ? 60 : 0);
            }
            if (utc != null) sunset = Math.round((utc + off + 1440) % 1440);
        }
        let rain = !!d.rain;
        try { if (!rain && city && has('_dayHasRain')) rain = !!_dayHasRain(city, dateStr); } catch (_) {}
        return { rain, sunset };
    }

    // ── 2. Base ("Staying at") ───────────────────────────────────────────────
    function cityCentre(city, spots) {
        try {
            const cc = cityCenterCache && cityCenterCache.get(String(city || '').trim().toLowerCase());
            if (cc) return { lat: cc.lat, lon: cc.lon };
        } catch (_) {}
        const pts = spots.map(realCoords).filter(Boolean);
        if (!pts.length) return null;
        const med = a => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
        // densest point near the median = the real centre even with far-off outliers
        const m = { lat: med(pts.map(p => p.lat)), lon: med(pts.map(p => p.lon)) };
        const near = pts.filter(p => km(p, m) < 15);
        return near.length ? { lat: near.reduce((a, p) => a + p.lat, 0) / near.length, lon: near.reduce((a, p) => a + p.lon, 0) / near.length } : m;
    }
    async function resolveBase(text, city, cityPool) {
        const q = String(text || '').trim();
        const centre = cityCentre(city, cityPool);
        if (!q) return centre ? { lat: centre.lat, lon: centre.lon, label: `${city} centre`, source: 'centre' } : null;
        if (/^(my location|current location)$/i.test(q)) {
            try { if (gpsStatusCachedBool && userLat && userLon) return { lat: +userLat, lon: +userLon, label: 'Your location', source: 'gps' }; } catch (_) {}
        }
        const hit = cityPool.find(s => String(s.spot_name || '').trim().toLowerCase() === q.toLowerCase());
        const hc = hit && realCoords(hit);
        if (hc) return { lat: hc.lat, lon: hc.lon, label: hit.spot_name, source: 'spot', rowid: hit.rowid };
        try {
            const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 6000);
            const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q + (city ? ', ' + city : ''))}`, { signal: ctl.signal });
            clearTimeout(tm);
            const j = await r.json();
            if (j && j[0]) {
                const p = { lat: parseFloat(j[0].lat), lon: parseFloat(j[0].lon) };
                if (!centre || km(p, centre) < 80) return { lat: p.lat, lon: p.lon, label: q, source: 'address' };
            }
        } catch (_) {}
        return centre ? { lat: centre.lat, lon: centre.lon, label: `${city} centre`, source: 'centre', failed: q } : null;
    }

    // ── entries (prepared spots) ─────────────────────────────────────────────
    const isStar = s => ['high', '🔥', 'must do', 'starred'].includes(String((s && s.priority) || '').toLowerCase()) || !!(s && s.isStarred);
    function prep(s, pacingIdx) {
        const c = realCoords(s);
        const info = catInfo(s.category);
        return { s, id: String(s.rowid), lat: c ? c.lat : null, lon: c ? c.lon : null, info,
                 dur: info.dur[pacingIdx] || 60, starred: isStar(s), isFood: isFoodCat(s.category) };
    }
    const MEALS = {
        breakfast: { key: 'breakfast', label: 'Breakfast', from: 450, target: 510, latest: 600, dur: [40, 50] },
        lunch:     { key: 'lunch',     label: 'Lunch',     from: 690, target: 750, latest: 840, dur: [60, 75] },
        dinner:    { key: 'dinner',    label: 'Dinner',    from: 1110, target: 1170, latest: 1260, dur: [75, 90] },
    };

    // ════════════════════════════════════════════════════════════════════
    //  4. DAY SCHEDULER
    // ════════════════════════════════════════════════════════════════════
    //  o = { date, start, end, eveningEnd, startPos, startLabel, base, focus,
    //        sights[], foods[], fixed[{e,time}], meals[], pacingIdx, rainy,
    //        sunset, used:Set, seqCats[], mustIds:Set, returnBase }
    function scheduleDay(o) {
        const relaxed = o.pacingIdx === 1;
        const settle = relaxed ? 10 : 5;
        const cap = relaxed ? 5 : 9;
        const closedToday = [];
        const usedLocal = new Set();
        const nameKey = e => String(e.s.spot_name || '').trim().toLowerCase();
        const usedNames = o.usedNames || new Set();
        // near-duplicate rows ("Champs-Élysées" / "Avenue des Champs-Élysées" 100 m apart)
        const norm = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\b(the|le|la|les|l|de|des|du|avenue|rue|place|av)\b|[^a-z0-9]/g, '');
        const dupOf = e => { const n = norm(e.s.spot_name); return n.length > 3 && st.route.concat(o.tripPlaced || []).some(c => { const m = norm(c.e.s.spot_name); return c.e.isFood === e.isFood && Math.min(m.length, n.length) / Math.max(m.length, n.length) >= 0.6 && (m.includes(n) || n.includes(m)) && (km(c.e, e) || 99) < 0.4; }); };
        const isUsed = e => o.used.has(e.id) || usedLocal.has(e.id) || usedNames.has(nameKey(e)) || (typeof st !== 'undefined' && dupOf(e));

        // One step: can entry e be visited next from state st? → timing or null
        function step(st, e, kind, meal, nextFixed) {
            if (e.lat == null) return null;
            const tr = travel(st.pos, e);
            let arrive = st.t + (st.route.length || o.startPos ? tr.min : 0) + settle;
            if (relaxed && !st.breakDone && arrive >= 900 && arrive < 1050 && st.route.length) arrive += 30;  // afternoon break
            const dur = meal ? meal.dur[o.pacingIdx] : e.dur;
            const h = hoursFor(e.s, e.info, o.date);
            let earliest = meal ? Math.max(arrive, meal.from) : arrive;
            let start = null, rng = null;
            for (const r of h.ranges) { const s0 = Math.max(earliest, r[0]); if (s0 + dur <= r[1]) { start = s0; rng = r; break; } }
            if (start == null) { if (h.real && !h.ranges.length) closedToday.push(e); return null; }
            const wait = start - arrive;
            if (wait > (meal ? 60 : 45)) return null;
            if (meal && start > meal.latest) return null;
            const end = start + dur;
            const limit = e.info.evening && o.eveningEnd ? o.eveningEnd : o.end;
            if (end > limit) return null;
            if (nextFixed && end + travel(e, nextFixed.e).min + settle > nextFixed.time) return null;
            if (!meal) {
                const nm = st.meals.find(m => !m.done);
                if (nm && end + 15 > nm.latest) return null;                  // must still be able to eat
                if (e.info.evening && st.meals.some(m => m.key === 'dinner' && !m.done)) return null;  // eat first
            }
            if (o.returnBase && end + travel(e, o.base).min > o.end + 90) return null;
            return { e, start, end, tr, wait, rng, real: h.real, meal, kind,
                     breakAdded: relaxed && !st.breakDone && st.t + tr.min + settle >= 900 && st.t + tr.min + settle < 1050 && st.route.length > 0 };
        }
        function score(st, c) {
            let sc = c.tr.min + c.wait * 0.5;
            const e = c.e;
            if (c.meal) return sc + Math.abs(c.start - c.meal.target) / 4 - (e.starred ? 15 : 0) - (o.mustIds && o.mustIds.has(e.id) ? 25 : 0) + (o.focus ? (km(e, o.focus) || 0) * 1.5 : 0);
            const last = st.route.length ? st.route[st.route.length - 1] : null;
            if (last && !last.meal && last.e.info.key === e.info.key) sc += 20;
            if (st.cats.has(e.info.key)) sc += 6;
            if (e.info.morning && c.start > 780) sc += 25;
            if (e.info.sunset && o.sunset && !st.sunsetUsed) { const mid = c.start + e.dur / 2; if (mid >= o.sunset - 60 && mid <= o.sunset + 10) sc -= 25; }
            if (o.rainy && e.info.outdoor) sc += 40;
            if (c.rng && c.rng[1] - c.end < 60 && c.rng[1] < 1440) sc -= 10;
            if (e.starred) sc -= 30;
            if (o.mustIds && o.mustIds.has(e.id)) sc -= 25;
            if (o.ownIds && o.ownIds.has(e.id)) sc -= 20;          // a day's own stops beat carried-over ones
            if (o.focus) sc += (km(e, o.focus) || 0) * 8;
            if (o.seqCats && o.seqCats.length && last && !last.meal) {
                const li = o.seqCats.findIndex(sc2 => last.e.s.category && String(last.e.s.category).toLowerCase().includes(sc2));
                const nx = o.seqCats[(li + 1) % o.seqCats.length];
                if (li >= 0 && nx && String(e.s.category || '').toLowerCase().includes(nx)) sc -= 8;
            }
            return sc;
        }

        const st = { t: o.start, pos: o.startPos, route: [], breakDone: !relaxed, cats: new Set(), sunsetUsed: false,
                     meals: (o.meals || []).map(k => Object.assign({ done: false }, MEALS[k])).filter(m => m.latest >= o.start && m.from + 30 <= o.end) };
        const fixedQ = (o.fixed || []).slice().sort((a, b) => a.time - b.time);
        // a booked meal counts as that meal
        fixedQ.forEach(f => { if (f.e.isFood) st.meals.forEach(m => { if (!m.done && f.time >= m.from - 30 && f.time <= m.latest) m.done = 'booked'; }); });
        let sightsPlaced = 0, guard = 0;
        const missedMeals = [];
        while (guard++ < 80) {
            st.meals.forEach(m => { if (!m.done && st.t > m.latest) { m.done = true; missedMeals.push(m.label); } });
            const nf = fixedQ[0];
            const due = st.meals.find(m => !m.done && st.t + 25 >= m.from);
            let best = null, bestSc = Infinity;
            const consider = (e, meal) => {
                if (isUsed(e)) return;
                const c = step(st, e, meal ? 'meal' : 'sight', meal, nf);
                if (!c) return;
                const sc = score(st, c);
                if (sc < bestSc) { bestSc = sc; best = c; }
            };
            if (due) o.foods.forEach(e => consider(e, due));
            else if (sightsPlaced < cap) o.sights.forEach(e => consider(e, null));
            if (best) {
                if (best.breakAdded) st.breakDone = true;
                st.route.push(best); usedLocal.add(best.e.id); usedNames.add(nameKey(best.e));
                st.t = best.end; st.pos = best.e;
                if (best.meal) best.meal.done = true;
                else { sightsPlaced++; st.cats.add(best.e.info.key); if (best.e.info.sunset && o.sunset && Math.abs(best.start - o.sunset) <= 75) st.sunsetUsed = true; }
                continue;
            }
            if (due) { due.done = true; missedMeals.push(due.label); continue; }
            if (nf) {
                const tr = travel(st.pos, nf.e);
                const start = Math.max(nf.time, st.t);
                const dur = nf.e.dur || 60;
                st.route.push({ e: nf.e, start, end: start + dur, tr, wait: 0, fixed: true, real: true, kind: 'fixed' });
                usedLocal.add(nf.e.id); usedNames.add(nameKey(nf.e)); fixedQ.shift();
                st.t = start + dur; st.pos = nf.e;
                continue;
            }
            // jump ahead to the next meal window if nothing else fits before it
            const nextMeal = st.meals.find(m => !m.done && m.from > st.t);
            if (nextMeal && nextMeal.from - 25 > st.t) { st.t = nextMeal.from - 25; continue; }
            break;
        }

        // ── 2-opt clean-up on runs of flexible sights (keeps meals / fixed) ──
        let route = st.route;
        const legSum = r => r.reduce((a, c, i) => a + travel(i ? r[i - 1].e : o.startPos, c.e).min, 0);
        function retime(order) {
            const s2 = { t: o.start, pos: o.startPos, route: [], breakDone: !relaxed, meals: st.meals.map(m => Object.assign({}, m, { done: m.done === 'booked' ? 'booked' : false })) };
            const out = [];
            for (let i = 0; i < order.length; i++) {
                const it = order[i];
                if (it.fixed) {
                    const tr = travel(s2.pos, it.e);
                    if (s2.t + tr.min > it.start + 5) return null;
                    out.push(Object.assign({}, it, { tr })); s2.t = it.end; s2.pos = it.e; s2.route.push(it); continue;
                }
                const nf = order.slice(i + 1).find(x => x.fixed);
                const meal = it.meal ? s2.meals.find(m => m.key === it.meal.key) : null;
                const c = step(s2, it.e, it.kind, meal, nf ? { e: nf.e, time: nf.start } : null);
                if (!c) return null;
                if (c.breakAdded) s2.breakDone = true;
                if (meal) meal.done = true;
                out.push(c); s2.route.push(c); s2.t = c.end; s2.pos = it.e;
            }
            return out;
        }
        let improved = true, iter = 0;
        while (improved && iter++ < 25) {
            improved = false;
            const base = legSum(route);
            for (let i = 0; i < route.length - 1 && !improved; i++) {
                if (route[i].fixed || route[i].meal) continue;
                for (let j = i + 1; j < route.length; j++) {
                    if (route[j].fixed || route[j].meal) break;
                    const cand = route.slice(0, i).concat(route.slice(i, j + 1).reverse(), route.slice(j + 1));
                    const rt = retime(cand);
                    if (rt && legSum(rt) < base - 1) { route = rt; improved = true; break; }
                }
            }
        }
        route.forEach(c => { o.used.add(c.e.id); if (o.tripPlaced) o.tripPlaced.push(c); });
        const seenN = new Set();
        const closedU = closedToday.filter(e => !e.isFood && !seenN.has(nameKey(e)) && seenN.add(nameKey(e)) && !route.some(c => nameKey(c.e) === nameKey(e)));
        return { route, closedToday: closedU, missedMeals: [...new Set(missedMeals)] };
    }

    // ── 7. Reasons ───────────────────────────────────────────────────────────
    function nearLabel(route, i) {
        const pick = (route[i - 1] && !route[i - 1].meal && route[i - 1]) || (route[i + 1] && !route[i + 1].meal && route[i + 1]);
        return pick ? String(pick.e.s.spot_name).split(/[,(–-]/)[0].trim() : '';
    }
    function reasonFor(route, i, ctx) {
        const c = route[i], e = c.e, parts = [];
        if (c.fixed) parts.push(`Booked for ${hhmm(c.start)}`);
        else if (c.meal) { const n = nearLabel(route, i); parts.push(`${c.meal.label}${n ? ' near ' + n : ''}`); }
        else {
            if (e.starred) parts.push('Must-do');
            if (e.info.sunset && ctx.sunset && c.start + e.dur / 2 >= ctx.sunset - 60 && c.start + e.dur / 2 <= ctx.sunset + 10) parts.push(`Sunset ${hhmm(ctx.sunset)}`);
            else if (e.info.morning && c.start < 780) parts.push('Best in the morning');
            if (ctx.rainy && e.info.outdoor) parts.push('Outdoor · rain forecast');
            if (e.info.evening) parts.push('Evening');
        }
        if (!c.fixed && c.rng && c.real && c.rng[1] < 1440 && c.rng[1] - c.end < 90) parts.push(`Open until ${hhmm(c.rng[1])}`);
        else if (!c.fixed && !c.real && !e.info.outdoor) parts.push('Hours not confirmed');
        const tt = travelText(c.tr);
        if (tt) parts.push(i === 0 ? `${tt} from ${ctx.startLabel || 'base'}` : tt);
        return parts.slice(0, 3).join(' · ');
    }
    function toItem(c, i, route, ctx) {
        const s = c.e.s;
        return Object.assign({}, s, {
            isAnchored: !!c.fixed,
            anchoredTime: c.fixed ? c.start : null,
            logicDur: c.end - c.start,
            logicOpen: c.rng ? c.rng[0] : 0,
            logicClose: c.rng ? Math.min(c.rng[1], 1440) : 1440,
            _lat: c.e.lat, _lng: c.e.lon,
            sch_start: Math.round(c.start), sch_end: Math.round(c.end),
            isDone: !!s.isDone && ctx.keepDone ? true : false,
            _reason: reasonFor(route, i, ctx),
            _travelMin: c.tr ? c.tr.min : null,
            _travelMode: c.tr ? c.tr.mode : null,
            _meal: c.meal ? c.meal.key : undefined,
            _planner: 'v6',
            _confidence: undefined,
        });
    }

    // ── 3. Area focus for a day ──────────────────────────────────────────────
    function pickFocus(sights, used, rainy, prevFoci) {
        const free = sights.filter(e => !used.has(e.id) && e.lat != null);
        if (!free.length) return null;
        let best = null, bestSc = -1;
        free.forEach(p => {
            let sc = 0;
            free.forEach(q => { const d = km(p, q); if (d <= 1.8) sc += (q.starred ? 4 : 1) * (rainy && q.info.outdoor ? 0.3 : 1) * (1 - d / 3); });
            // keep days apart: penalise focus near a previous day's focus
            prevFoci.forEach(f => { const d = km(p, f); if (d < 2) sc *= 0.35 + d * 0.3; });
            if (sc > bestSc) { bestSc = sc; best = p; }
        });
        // centre of mass of the neighbourhood
        const nb = free.filter(q => km(best, q) <= 1.5);
        return { lat: nb.reduce((a, q) => a + q.lat, 0) / nb.length, lon: nb.reduce((a, q) => a + q.lon, 0) / nb.length };
    }

    // ════════════════════════════════════════════════════════════════════
    //  TRIP PLANNER  (pure — no DOM, no saving)
    // ════════════════════════════════════════════════════════════════════
    //  cfg = { city, dates[], categories[], pacing, start, end, base, wx, exclude:Set }
    function planTrip(cfg) {
        const pacingIdx = cfg.pacing === 'relaxed' ? 1 : 0;
        const wanted = (cfg.categories || []).map(c => String(c).trim().toLowerCase()).filter(Boolean);
        const foodCount = wanted.filter(isFoodCat).length;
        // meals can be passed explicitly (new trip form) or derived from how many times "Food" was picked (old form)
        const meals = Array.isArray(cfg.meals) ? cfg.meals.slice() : !foodCount ? [] : foodCount >= 3 ? ['breakfast', 'lunch', 'dinner'] : foodCount === 2 ? ['lunch', 'dinner'] : ['lunch'];
        const wantsFood = meals.length > 0;
        const sightCats = wanted.filter(c => !isFoodCat(c) && !isHotelCat(c));
        const wantsEvening = sightCats.some(c => catInfo(c).evening);
        const catMatch = (spotCat, list) => String(spotCat || '').toLowerCase().split(',').some(c => { c = c.trim(); return c && list.some(t => c.includes(t) || t.includes(c)); });

        const pool = (cfg.spots || []).filter(s => s.city === cfg.city && !(cfg.exclude && cfg.exclude.has(String(s.rowid))) && String(s.status || '').toLowerCase().trim() !== 'done');
        const base = cfg.base;
        const notes = { trip: [], days: {}, dayTrips: [], base: base ? { label: base.label, source: base.source, lat: base.lat, lon: base.lon } : null, v: 1 };
        const all = pool.map(s => prep(s, pacingIdx));
        const noLoc = all.filter(e => e.lat == null && catMatch(e.s.category, wanted));
        const located = all.filter(e => e.lat != null);
        const near = located.filter(e => !base || km(base, e) <= DAY_RADIUS_KM);
        const far = located.filter(e => base && km(base, e) > DAY_RADIUS_KM);

        const sights = near.filter(e => !e.info.skip && sightCats.length && catMatch(e.s.category, sightCats) && !(e.isFood && wantsFood));
        const foods = wantsFood ? near.filter(e => e.isFood) : [];

        // fixed bookings (step 1c)
        const bookings = near.map(e => ({ e, time: detectBooking(e.s.booking_requirement) })).filter(b => b.time != null && (catMatch(b.e.s.category, wanted) || b.e.isFood));

        // day trips (step 2)
        const farWanted = far.filter(e => catMatch(e.s.category, sightCats));
        const groups = [];
        farWanted.forEach(e => { const g = groups.find(g => km(g.c, e) <= DAYTRIP_GROUP_KM); if (g) g.items.push(e); else groups.push({ c: { lat: e.lat, lon: e.lon }, items: [e] }); });
        notes.dayTrips = groups.filter(g => km(base, g.c) <= 200).map(g => ({ label: String(g.items.slice().sort((a, b) => b.starred - a.starred)[0].s.spot_name), count: g.items.length,
            km: Math.round(km(base, g.c)), rowids: g.items.map(e => e.id), lat: g.c.lat, lon: g.c.lon })).sort((a, b) => b.count - a.count || a.km - b.km);

        const used = new Set();
        const usedNames = new Set();
        const tripPlaced = [];
        const days = [];
        const prevFoci = [];
        const dates = (cfg.dates || []).slice().sort();
        // rainy days first get the most indoor areas → plan rainy dates first
        const wxOf = d => dayWeather(cfg.wx, d, base, cfg.city);
        const order = dates.map(d => ({ d, w: wxOf(d) })).sort((a, b) => (b.w.rain - a.w.rain) || (a.d < b.d ? -1 : 1));
        const byDate = {};
        const todayYMD = ymd(new Date());
        order.forEach(({ d, w }) => {
            // a day that is today starts from now (rounded up), not from the morning
            let dayStart = cfg.start;
            if (d === todayYMD && cfg.fromNow !== false) { const n = new Date(); const nm = Math.ceil((n.getHours() * 60 + n.getMinutes() + 15) / 15) * 15; if (nm > dayStart) dayStart = nm; }
            // stops the user has locked (done / booked / pinned) keep their time on this date
            const locked = ((cfg.fixedByDate || {})[d] || []).map(f => { const e = prep(f.item, pacingIdx); e.dur = f.dur || e.dur; return { e, time: f.time, locked: true }; });
            const fixed = bookings.filter(b => !used.has(b.e.id) && b.time >= cfg.start && b.time + (b.e.dur || 60) <= Math.max(cfg.end, wantsEvening ? 1440 : cfg.end))
                .filter(b => { const h = hoursFor(b.e.s, b.e.info, d); return !h.real || h.ranges.some(r => b.time >= r[0] && b.time < r[1]); });
            const fx = locked.slice(); let lastEnd = -1;
            const overlapsLocked = b => locked.some(l => b.time < l.time + (l.e.dur || 60) && b.time + (b.e.dur || 60) > l.time);
            fixed.filter(b => b.time >= dayStart && !overlapsLocked(b)).sort((a, b) => a.time - b.time).forEach(b => { if (b.time >= lastEnd) { fx.push(b); lastEnd = b.time + (b.e.dur || 60); used.add(b.e.id); } });
            fx.sort((a, b) => a.time - b.time);
            fx.forEach(b => used.delete(b.e.id));   // scheduleDay marks them used
            const focus = pickFocus(sights, used, w.rain, prevFoci);
            if (focus) prevFoci.push(focus);
            const res = scheduleDay({ date: d, start: dayStart, end: cfg.end, eveningEnd: wantsEvening ? Math.max(cfg.end, 1410) : null,
                startPos: base, startLabel: base ? (base.source === 'centre' ? 'the centre' : base.label) : '', base, focus, sights, foods, fixed: fx,
                meals, pacingIdx, rainy: w.rain, sunset: w.sunset, used, usedNames, tripPlaced, seqCats: sightCats });
            const ctx = { sunset: w.sunset, rainy: w.rain, startLabel: base ? (base.source === 'centre' ? 'the centre' : base.label) : '' };
            byDate[d] = res.route.map((c, i) => toItem(c, i, res.route, ctx));
            const dn = [];
            if (dayStart > cfg.start) dn.push(`Planned from ${hhmm(dayStart)} — the morning has already passed`);
            if (w.rain) dn.push('Rain forecast — indoor places first');
            if (res.closedToday.length) dn.push(`${res.closedToday.length} nearby ${res.closedToday.length === 1 ? 'spot is' : 'spots are'} closed on ${dayName(d)}s: ${res.closedToday.slice(0, 3).map(e => e.s.spot_name).join(', ')}${res.closedToday.length > 3 ? '…' : ''}`);
            if (res.missedMeals.length) dn.push(`No saved food spot open nearby for ${res.missedMeals.join(' and ').toLowerCase()}`);
            if (w.sunset && sightCats.some(c => catInfo(c).sunset)) dn.push(`Sunset ${hhmm(w.sunset)}`);
            notes.days[d] = dn;
        });
        dates.forEach(d => days.push({ date: d, timeline: byDate[d] || [] }));

        // trip notes
        const placed = days.reduce((a, d) => a + d.timeline.length, 0);
        const leftover = sights.filter(e => !used.has(e.id)).length;
        if (base) notes.trip.push(base.source === 'centre' ? `Days start from the ${cfg.city} centre${base.failed ? ` (couldn't find "${base.failed}")` : ''}` : `Days start from ${base.label}`);
        if (!wantsFood) notes.trip.push(Array.isArray(cfg.meals) ? 'No meals planned' : 'No meals planned — add Food to your categories to include lunch and dinner');
        const tooFar = groups.filter(g => km(base, g.c) > 200);
        const tripN = farWanted.length - tooFar.reduce((a, g) => a + g.items.length, 0);
        if (tripN) notes.trip.push(`${tripN} ${tripN === 1 ? 'spot is' : 'spots are'} more than ${s2gFmtDistance(DAY_RADIUS_KM * 1000)} away — kept as day trips`);
        if (tooFar.length) notes.trip.push(`Too far for a day trip (needs its own stay): ${tooFar.slice().sort((a, b) => b.items.length - a.items.length).slice(0, 4).map(g => g.items[0].s.spot_name).join(', ')}${tooFar.length > 4 ? '…' : ''}`);
        if (leftover) notes.trip.push(`${leftover} more matching ${leftover === 1 ? 'spot' : 'spots'} nearby didn't fit — add a day or move unfinished stops later`);
        if (noLoc.length) notes.trip.push(`${noLoc.length} ${noLoc.length === 1 ? 'spot has' : 'spots have'} no location and ${noLoc.length === 1 ? 'was' : 'were'} left out`);
        notes.placed = placed;
        return { days, notes };
    }

    // Plan one day-trip day (used by "Add as day trip" and suggested days)
    function planSingleDay({ date, entries, foods, base, start, end, pacingIdx, meals, wx, city, used, mustIds, ownIds, returnBase, startPos, startLabel, fixed, keepDone }) {
        const w = dayWeather(wx, date, base, city);
        const res = scheduleDay({ date, start, end, startPos: startPos || base, startLabel, base, focus: null, sights: entries, foods: foods || [], fixed: fixed || [],
            meals: meals || [], pacingIdx, rainy: w.rain, sunset: w.sunset, used: used || new Set(), mustIds, ownIds, returnBase });
        const ctx = { sunset: w.sunset, rainy: w.rain, startLabel: startLabel || (base ? base.label : ''), keepDone };
        return { timeline: res.route.map((c, i) => toItem(c, i, res.route, ctx)), res, w };
    }

    // ── Config-based API for the trip form (no DOM) ─────────────────────
    //  cfg = { city, dates[], categories[], meals[], pacing, start, end, baseText, fixedByDate, exclude:Set, fromNow }
    window.v6PlanFromConfig = async function (cfg) {
        const cityPool = (travelSpots || []).filter(s => s.city === cfg.city);
        const base = cfg.base && cfg.base.lat != null && !cfg.baseText ? cfg.base : await resolveBase(cfg.baseText || '', cfg.city, cityPool);
        const wx = base ? await fetchWeather(base.lat, base.lon) : null;
        const plan = planTrip(Object.assign({}, cfg, { base, wx, spots: travelSpots || [] }));
        return { plan, base, wx };
    };
    window.v6Planner = { planTrip, planSingleDay, parseHours, hoursFor, catInfo, detectBooking, travel, resolveBase, fetchWeather, dayWeather, prep, km, MEALS };

    // ════════════════════════════════════════════════════════════════════
    //  BUILD (replaces generateIntelligentItinerary)
    // ════════════════════════════════════════════════════════════════════
    async function generateV6() {
        const title = ($('itin-new-name').value || '').trim();
        const city = $('itin-new-city').value;
        const startMins = parseTimeToMinutes($('itin-new-start').value || '09:00');
        const endMins = parseTimeToMinutes($('itin-new-end').value || '21:00');
        const baseText = ($('itin-new-base') && $('itin-new-base').value) || '';

        const missing = [];
        if (!title) missing.push('Trip name');
        if (!city) missing.push('City Selection');
        if (selectedMultiDatesArray.length === 0) missing.push('Travel Dates');
        if (itinSelectedCategorySequence.length === 0) missing.push('Category Sequence');
        if (missing.length) { showFormErrorSpeechBubble(missing); return; }
        if (endMins <= startMins + 60) { showFormErrorSpeechBubble(['Daily time window must be at least an hour']); return; }

        const loader = $('buildingItineraryLoaderPopup');
        loader.classList.remove('hidden');
        try {
            const cityPool = (travelSpots || []).filter(s => s.city === city);
            const base = await resolveBase(baseText, city, cityPool);
            const wx = base ? await fetchWeather(base.lat, base.lon) : null;
            const plan = planTrip({ city, dates: selectedMultiDatesArray, categories: itinSelectedCategorySequence, pacing: itinPacingMode,
                start: startMins, end: endMins, base, wx, spots: travelSpots || [] });

            if (plan.days.every(d => d.timeline.length === 0)) {
                loader.classList.add('hidden');
                showFormErrorSpeechBubble([`No matching spots found in ${city} for the selected categories.`]);
                return;
            }
            const newItinerary = {
                id: isEditingMode ? editingItinId : Date.now().toString(),
                title, city,
                user: (typeof currentUser !== 'undefined') ? currentUser : null,
                days: plan.days,
                config: { dates: [...selectedMultiDatesArray], categories: [...itinSelectedCategorySequence], pacing: itinPacingMode,
                          start: startMins, end: endMins, base: base ? { label: base.label, lat: base.lat, lon: base.lon, source: base.source, input: baseText.trim() } : null, engine: 'v6' },
                _planNotes: plan.notes,
            };
            if (isEditingMode) {
                const old = savedItineraries.find(i => i.id === editingItinId);
                if (old && old.starred) newItinerary.starred = old.starred;
                const idx = savedItineraries.findIndex(i => i.id === editingItinId);
                if (idx > -1) savedItineraries[idx] = newItinerary; else savedItineraries.push(newItinerary);
            } else savedItineraries.push(newItinerary);
            syncItineraryToCloud(newItinerary, 'save');

            const wasEditing = isEditingMode, id = newItinerary.id;
            const total = plan.notes.placed, dayCount = plan.days.length;
            isEditingMode = false; editingItinId = null; _itinEditSnapshot = null;
            selectedMultiDatesArray = []; itinSelectedCategorySequence = [];
            if ($('itin-new-base')) $('itin-new-base').value = '';
            loader.classList.add('hidden');
            toggleItineraryCreationDrawerForm(false);
            openItineraryDetailView(id);
            showFormErrorSpeechBubble([`"${title}" ${wasEditing ? 'rebuilt' : 'created'} — ${dayCount} day${dayCount !== 1 ? 's' : ''}, ${total} stop${total !== 1 ? 's' : ''}`]);
        } catch (err) {
            console.error('[Planner V6] build failed', err);
            loader.classList.add('hidden');
            showFormErrorSpeechBubble(['Couldn’t build the trip. Try again.']);
        }
    }

    // ════════════════════════════════════════════════════════════════════
    //  8. RECALCULATE (replaces executeRecalculateEngine)
    // ════════════════════════════════════════════════════════════════════
    function itinBase(itin) {
        const b = itin.config && itin.config.base;
        if (b && b.lat != null) return b;
        const c = cityCentre(itin.city, (travelSpots || []).filter(s => s.city === itin.city));
        return c ? { lat: c.lat, lon: c.lon, label: `${itin.city} centre`, source: 'centre' } : null;
    }
    function itinMeals(itin) {
        if (itin.config && Array.isArray(itin.config.meals)) return itin.config.meals.slice();
        const cats = (itin.config && itin.config.categories) || [];
        const n = cats.filter(isFoodCat).length;
        return !n ? [] : n >= 3 ? ['breakfast', 'lunch', 'dinner'] : n === 2 ? ['lunch', 'dinner'] : ['lunch'];
    }
    // Re-prepare a stored timeline item (keeps its identity, re-reads the spot)
    function prepItem(item, pacingIdx) {
        const live = (travelSpots || []).find(s => String(s.rowid) === String(item.rowid));
        const e = prep(Object.assign({}, item, live || {}, { isDone: item.isDone, isDeferToLastDay: item.isDeferToLastDay }), pacingIdx);
        e.item = item;
        // a time the user booked or pinned in the app wins over text in the sheet
        e.booked = item._bookedTime != null ? item._bookedTime : item._pinned ? item.sch_start : detectBooking((live || item).booking_requirement);
        return e;
    }
    function foodsNear(itin, base, pacingIdx, excludeIds) {
        return (travelSpots || []).filter(s => s.city === itin.city && isFoodCat(s.category) && !excludeIds.has(String(s.rowid)))
            .map(s => prep(s, pacingIdx)).filter(e => e.lat != null && (!base || km(base, e) <= DAY_RADIUS_KM));
    }

    // UX-F-02 (batch 43, 23 Dec 2026): the engine now runs on a COPY first (computeRecalc), so the person sees what
    // will move before anything changes. Before: one yes/no ("Move unfinished stops?"), a 350 ms loader, the plan was
    // rewritten and a "Plan updated" sheet whose only button was "Done"; Undo lived in ⋯ › Trip actions.
    // Now: ⋯ › Move unfinished stops → (loader only if the dry run takes > 300 ms) → a confirm that lists the moves
    // ("3 stops move: Louvre → Day 3, …", "4 stops today get new times", "1 extra day suggested", "1 won't fit"),
    // Confirm/Cancel → applied, synced, and Undo on the 9 s snackbar (batch 37 s2gUndo, also in Recent changes) AND on
    // the header of every day that changed ("Stops moved here · Undo"). Nothing to move → said up front, no loader
    // theatre. "Too late to fit more today" → the button reads "Move to later days".
    function recalcV6() { return previewRecalc(); }
    async function computeRecalc(itin) {
                const today = _getLocalYMD(0);
                const now = new Date();
                const nowMins = now.getHours() * 60 + now.getMinutes();
                const pacingIdx = (itin.config && itin.config.pacing) === 'relaxed' ? 1 : 0;
                const dayStart = (itin.config && itin.config.start) ?? 540;
                const dayEnd = (itin.config && itin.config.end) ?? 1260;
                const base = itinBase(itin);
                const wx = base ? await fetchWeather(base.lat, base.lon) : null;
                const meals = itinMeals(itin);
                const wantsEvening = ((itin.config && itin.config.categories) || []).some(c => catInfo(c).evening);

                itin.days = itin.days.filter(d => !(d && d.isSuggested));
                itin._suggestedBanner = { active: false, count: 0 };
                itin._recalcMoveGuidance = null;
                itin._pendingSuggestedDays = null;
                const before = JSON.stringify(itin.days);
                itin._preRecalcSnapshot = JSON.parse(before);

                // ── lift unfinished flexible stops from past days ────────────
                const liftedByDay = new Map(), liftedIds = new Set(), affected = new Set();
                let missed = [], deferred = [];
                itin.days.forEach((day, i) => {
                    if (!day || !day.date || day.date >= today) return;
                    for (let j = day.timeline.length - 1; j >= 0; j--) {
                        const s = day.timeline[j];
                        if (s.isDone || s.isSkipped) continue;
                        const e = prepItem(s, pacingIdx);
                        if (e.booked != null && s.isAnchored) continue;      // real bookings stay where they were
                        day.timeline.splice(j, 1);
                        e.missed = true; liftedIds.add(e.id);
                        liftedByDay.set(i, (liftedByDay.get(i) || 0) + 1);
                        (s.isDeferToLastDay ? deferred : missed).push(e);
                    }
                });

                const future = itin.days.map((d, i) => ({ d, i })).filter(x => x.d && x.d.date && x.d.date >= today);
                const lastIdx = future.length ? future[future.length - 1].i : -1;
                const msgs = [];
                let todayNote = null, droppedToday = [];
                const allIds = new Set(); itin.days.forEach(d => (d.timeline || []).forEach(s => allIds.add(String(s.rowid))));

                for (const { d: day, i } of future) {
                    const isToday = day.date === today;
                    const done = day.timeline.filter(s => s.isDone);
                    const pending = day.timeline.filter(s => !s.isDone && !s.isSkipped);
                    const receive = (i === lastIdx) ? missed.concat(deferred) : missed;
                    if (!isToday && !receive.length) continue;                   // untouched future day
                    let start = dayStart, startPos = base, startLabel = base ? (base.source === 'centre' ? 'the centre' : base.label) : '';
                    if (isToday) {
                        start = Math.max(dayStart, Math.ceil((nowMins + 5) / 5) * 5);
                        let gps = null;
                        try { if (gpsStatusCachedBool && userLat && userLon) gps = { lat: +userLat, lon: +userLon }; } catch (_) {}
                        const lastDone = done.slice().sort((a, b) => b.sch_end - a.sch_end).map(s => prepItem(s, pacingIdx)).find(e => e.lat != null);
                        if (gps && (!base || km(base, gps) <= DAY_RADIUS_KM)) { startPos = gps; startLabel = 'your location'; }
                        else if (lastDone) { startPos = lastDone; startLabel = lastDone.s.spot_name; }
                    }
                    if (start >= dayEnd - 30 && !wantsEvening) {
                        if (isToday) todayNote = 'Too late to fit more today';
                        // whole day is over → everything pending moves on
                        if (isToday) { pending.forEach(s => { const e = prepItem(s, pacingIdx); e.missed = true; missed.push(e); liftedIds.add(e.id); }); day.timeline = done.concat(day.timeline.filter(s => s.isSkipped && !s.isDone)); }
                        continue;
                    }
                    const pendEntries = pending.map(s => prepItem(s, pacingIdx));
                    // keep bookings that are still ahead; booked-but-passed stay as they are
                    const fixed = [], keepAsIs = [];
                    pendEntries.forEach(e => {
                        if (e.booked != null && e.item.isAnchored) { if (e.item.sch_start >= start) fixed.push({ e, time: e.item.sch_start }); else keepAsIs.push(e.item); }
                    });
                    const flex = pendEntries.filter(e => !fixed.some(f => f.e === e) && !keepAsIs.includes(e.item));
                    const candidates = flex.concat(receive.filter(e => !flex.some(f => f.id === e.id)));
                    const mustIds = new Set(candidates.map(e => e.id));
                    const exclude = new Set();
                    itin.days.forEach(dd => (dd.timeline || []).forEach(t => { const k = String(t.rowid); if (!mustIds.has(k)) exclude.add(k); }));
                    const usedSet = new Set(done.map(s => String(s.rowid)));
                    // meals already eaten today don't repeat
                    const mealsLeft = meals.filter(m => !(isToday && done.some(s => s._meal === m)));
                    const foodPool = foodsNear(itin, base, pacingIdx, exclude).filter(f => !mustIds.has(f.id));
                    const flexFoods = candidates.filter(e => e.isFood);
                    const runPlan = cands => planSingleDay({ date: day.date, entries: cands.filter(e => !e.isFood || !mealsLeft.length), foods: cands.filter(e => e.isFood).concat(foodPool),
                        base, start, end: dayEnd, pacingIdx, meals: mealsLeft, wx, city: itin.city, used: new Set(usedSet), mustIds, ownIds: new Set(flex.map(e => e.id)),
                        startPos, startLabel, fixed });
                    let plan = runPlan(candidates);
                    if (!isToday && receive.length) {
                        // a future day keeps its own stops: carried-over stops only fill spare time
                        const ownPlaced = p => flex.filter(e => !e.isFood).every(e => p.timeline.some(t => String(t.rowid) === e.id));
                        if (!ownPlaced(plan)) { const solo = runPlan(flex); if (ownPlaced(solo)) plan = solo; }
                    }
                    // keep only food spots that were already in the plan, or that fill a meal
                    const placedIds = new Set(plan.timeline.map(t => String(t.rowid)));
                    const notPlaced = candidates.filter(e => !placedIds.has(e.id));
                    day.timeline = done.concat(day.timeline.filter(s => s.isSkipped && !s.isDone), keepAsIs, plan.timeline).sort((a, b) => a.sch_start - b.sch_start);
                    // what got placed from the carried list
                    missed = missed.filter(e => !placedIds.has(e.id));
                    deferred = deferred.filter(e => !placedIds.has(e.id));
                    plan.timeline.forEach(t => { if (liftedIds.has(String(t.rowid))) affected.add(i); });
                    // this day's own stops that no longer fit move on
                    // meals are interchangeable: a replaced restaurant isn't carried forward (unless starred)
                    const own = notPlaced.filter(e => flex.includes(e) && (!e.isFood || e.starred || !mealsLeft.length));
                    if (isToday) droppedToday = own.map(e => e.s.spot_name);
                    own.forEach(e => { e.missed = true; liftedIds.add(e.id); missed.push(e); });
                    const dn = (itin._planNotes = itin._planNotes || { trip: [], days: {}, dayTrips: [] }).days;
                    dn[day.date] = [];
                    if (isToday) dn[day.date].push(`Rearranged at ${hhmm(nowMins)} from ${startLabel || 'your base'}`);
                    if (plan.w.rain) dn[day.date].push('Rain forecast — indoor places first');
                    if (plan.res.missedMeals.length) dn[day.date].push(`No saved food spot open nearby for ${plan.res.missedMeals.join(' and ').toLowerCase()}`);
                }

                // ── overflow → suggested extra days (user confirms via banner) ─
                const overflow = missed.concat(deferred);
                const suggested = [];
                let cantFit = 0;
                if (overflow.length) {
                    let last = itin.days.filter(d => d.date).map(d => d.date).sort().pop() || today;
                    const used = new Set();
                    let left = overflow.slice();
                    for (let n = 1; n <= 7 && left.length; n++) {
                        last = addDays(last < today ? addDays(today, -1) : last, 1);
                        const inPlan = new Set(); itin.days.concat(suggested).forEach(dd => (dd.timeline || []).forEach(t => inPlan.add(String(t.rowid))));
                        const plan = planSingleDay({ date: last, entries: left.filter(e => !e.isFood || !meals.length), foods: left.filter(e => e.isFood).concat(foodsNear(itin, base, pacingIdx, inPlan)), base, start: dayStart, end: dayEnd,
                            pacingIdx, meals, wx, city: itin.city, used, mustIds: new Set(left.map(e => e.id)) });
                        const ids = new Set(plan.timeline.map(t => String(t.rowid)));
                        if (!left.some(e => ids.has(e.id))) break;
                        left = left.filter(e => !ids.has(e.id));
                        suggested.push({ date: last, isSuggested: true, suggestedIndex: n, timeline: plan.timeline });
                    }
                    cantFit = left.length;
                    if (left.length) msgs.push(`${left.length} activit${left.length !== 1 ? 'ies' : 'y'} couldn't fit even with extra days.`);
                }

                if (liftedByDay.size && affected.size) {
                    itin._recalcMoveGuidance = { liftedByDayIdx: Object.fromEntries(liftedByDay), toDayIndices: [...affected].sort((a, b) => a - b) };
                }
                const changed = JSON.stringify(itin.days) !== before;
                if (suggested.length) {
                    itin._pendingSuggestedDays = suggested;
                    itin._suggestedBanner = { active: true, count: suggested.length };
                } else if (changed) {
                    if (!itin._recalcBaseSnapshot) itin._recalcBaseSnapshot = itin._preRecalcSnapshot;
                    itin._preRecalcSnapshot = null;
                } else itin._preRecalcSnapshot = null;

                const moved = [...liftedIds].length;
                if (todayNote) msgs.unshift(todayNote);
                else if (future.some(x => x.d.date === today)) msgs.unshift(`Rest of today rearranged from ${hhmm(Math.max(dayStart, nowMins))}.`);
                if (droppedToday.length) msgs.push(`${droppedToday.length} stop${droppedToday.length !== 1 ? 's' : ''} no longer fit today and moved on: ${droppedToday.slice(0, 2).join(', ')}${droppedToday.length > 2 ? '…' : ''}`);
                if (moved && affected.size) msgs.push(`${moved} unfinished activit${moved !== 1 ? 'ies' : 'y'} moved to upcoming days.`);
                if (suggested.length) msgs.push(`${suggested.length} extra day${suggested.length !== 1 ? 's' : ''} suggested. Tap the banner to extend your trip.`);
                if (!changed && !suggested.length) msgs.push('Your plan already works — nothing to change.');
                return { msgs, changed, suggested: suggested.length, todayNote, cantFit };
    }

    // ── UX-F-02 (batch 43): dry run → what changes → confirm → apply with Undo ─────────────────────────────
    const RECALC_KEYS = ['days', '_planNotes', '_suggestedBanner', '_recalcMoveGuidance', '_pendingSuggestedDays', '_preRecalcSnapshot', '_recalcBaseSnapshot', '_recalcChangedDates'];
    function recalcDiff(before, after) {
        const pos = it => { const m = new Map(); (it.days || []).forEach((d, i) => (d.timeline || []).forEach(x => { if (!x.isSkipped && !m.has(String(x.rowid))) m.set(String(x.rowid), { i, d, t: x.sch_start, name: x.spot_name }); })); return m; };
        const b = pos(before), a = pos(after);
        const lbl = (it, i) => { const d = it.days[i]; return d && d.isSuggested ? 'an extra day' : `Day ${i + 1}`; };
        const moves = [], retimed = [], gone = [], changedDates = new Set(), movedTo = {};
        b.forEach((v, k) => {
            const n = a.get(k);
            if (!n) { gone.push(v.name); return; }
            if (n.d.date !== v.d.date) { moves.push(`${v.name} → ${lbl(after, n.i)}`); changedDates.add(v.d.date); changedDates.add(n.d.date); if (n.d.date) movedTo[n.d.date] = (movedTo[n.d.date] || 0) + 1; }
            else if (Math.abs(n.t - v.t) >= 15) { retimed.push(v.name); changedDates.add(n.d.date); }
        });
        return { moves, retimed, gone, movedTo, changedDates: [...changedDates].filter(Boolean) };
    }
    function recalcBody(diff, res) {
        const L = [];
        if (diff.moves.length) L.push(`${diff.moves.length} stop${diff.moves.length !== 1 ? 's move' : ' moves'}: ${diff.moves.slice(0, 4).join(', ')}${diff.moves.length > 4 ? ` and ${diff.moves.length - 4} more` : ''}`);
        if (diff.retimed.length) L.push(`${diff.retimed.length} stop${diff.retimed.length !== 1 ? 's get' : ' gets'} a new time: ${diff.retimed.slice(0, 3).join(', ')}${diff.retimed.length > 3 ? '…' : ''}`);
        if (res.suggested) L.push(`${res.suggested} extra day${res.suggested !== 1 ? 's' : ''} suggested (you choose whether to add ${res.suggested !== 1 ? 'them' : 'it'})`);
        if (res.cantFit) L.push(`${res.cantFit} stop${res.cantFit !== 1 ? 's' : ''} won't fit anywhere`);
        if (res.todayNote) L.unshift(`${res.todayNote}, so today's unfinished stops go to later days.`);
        L.push('Booked times stay put. You can undo this right after.');
        return L.join('\n');
    }
    function recalcSummary(diff, res) {
        const p = [];
        const n = diff.moves.length + diff.retimed.length;
        p.push(diff.moves.length ? `${diff.moves.length} stop${diff.moves.length !== 1 ? 's' : ''} moved` : n ? `${n} stop${n !== 1 ? 's' : ''} re-timed` : 'Plan updated');
        if (res.suggested) p.push(`${res.suggested} extra day${res.suggested !== 1 ? 's' : ''} suggested`);
        return p.join(' · ');
    }
    async function previewRecalc() {
        const real = getActiveItinerary(); if (!real) return;
        const loader = $('buildingItineraryLoaderPopup');
        const lt = setTimeout(() => loader && loader.classList.remove('hidden'), 300);   // MI-63: loader only if > 300 ms
        let work, res;
        try { work = JSON.parse(JSON.stringify(real)); res = await computeRecalc(work); }
        catch (err) {
            console.error('[Planner V6] recalc failed', err);
            clearTimeout(lt); if (loader) loader.classList.add('hidden');
            if (has('v6Alert')) v6Alert("Couldn't work out the moves", 'Something went wrong while planning. Your trip was not changed. Try again.', 'warn');
            return;
        }
        clearTimeout(lt); if (loader) loader.classList.add('hidden');
        const diff = recalcDiff(real, work);
        if (!res.changed && !res.suggested) {
            if (has('v6Alert')) v6Alert('Nothing to move', 'Your plan already works. No stop needs a new day or time.', 'info');
            return;
        }
        const ok = has('v6Confirm') ? await v6Confirm({ title: 'Move unfinished stops?', body: recalcBody(diff, res), action: res.todayNote ? 'Move to later days' : 'Move stops', cancel: 'Cancel' }) : true;
        if (!ok) return;
        if (getActiveItinerary() !== real) return;                       // trip switched while the dialog was open
        const snap = {}; RECALC_KEYS.forEach(k => { snap[k] = real[k] === undefined ? undefined : JSON.parse(JSON.stringify(real[k])); });
        RECALC_KEYS.forEach(k => { real[k] = work[k]; });
        real._recalcChangedDates = diff.changedDates;
        // UX-F-02 (batch 47, 24 Dec 2026): "2 moved" badges on the day chips that received stops. Kept in memory only
        // (not synced): a day's badge clears when that day is viewed, all clear on Undo (snackbar, day, ⋯ menu).
        window.__s2gMovedBadges = { itinId: real.id, counts: Object.assign({}, diff.movedTo) };
        _saveItineraries();
        syncItineraryToCloud(real, 'save');
        renderDetailViewTimeline();
        _updateBurgerMenuUndoBtn();
        const label = recalcSummary(diff, res);
        const undo = () => {
            RECALC_KEYS.forEach(k => { if (snap[k] === undefined) delete real[k]; else real[k] = snap[k]; });
            window.__s2gMovedBadges = null;                               // UX-F-02 (batch 47): badges go with Undo
            if (typeof activeItineraryDayTracker === 'number' && activeItineraryDayTracker >= real.days.length) activeItineraryDayTracker = Math.max(0, real.days.length - 1);
            _saveItineraries();
            syncItineraryToCloud(real, 'save');                           // I-02: Undo syncs too
            renderDetailViewTimeline();
            _updateBurgerMenuUndoBtn();
            if (has('v6Notify')) v6Notify('info', 'Moved stops are back where they were');
        };
        let uid = null;
        if (window.s2gUndo) uid = window.s2gUndo.push({ label, undo, ttl: 9000 });
        else if (has('v6Notify')) v6Notify('undo', label, { undo: undo, ms: 9000 });
        window.__s2gRecalcUndo = { id: uid, itinId: real.id, undo };
    }
    // The "Undo" on a changed day's header: the snackbar's entry if it is still the newest change, else the
    // confirmed restore from the stored snapshot (works after a reload too).
    window.s2gUndoMoveStops = function (e) {
        if (e) e.stopPropagation();
        const it = getActiveItinerary(); const r = window.__s2gRecalcUndo;
        if (r && it && r.itinId === it.id && window.s2gUndo) {
            const live = window.s2gUndo.list().filter(x => x.state === 'live');
            if (live.length && live[live.length - 1].id === r.id) { window.s2gUndo.undoLast(); window.__s2gRecalcUndo = null; return; }
        }
        if (typeof window._s2gUndoRecalcFromGuidance === 'function') return window._s2gUndoRecalcFromGuidance();
    };

    // ════════════════════════════════════════════════════════════════════
    //  DAY TRIPS — "Add as day trip"
    // ════════════════════════════════════════════════════════════════════
    async function addDayTrip(itinId, tripIdx) {
        const itin = savedItineraries.find(i => i.id === itinId);
        const trip = itin && itin._planNotes && itin._planNotes.dayTrips && itin._planNotes.dayTrips[tripIdx];
        if (!trip) return;
        const pacingIdx = (itin.config && itin.config.pacing) === 'relaxed' ? 1 : 0;
        const base = itinBase(itin);
        const lastDate = itin.days.filter(d => d.date && !d.isSuggested).map(d => d.date).sort().pop();
        const date = addDays(lastDate || _getLocalYMD(0), 1);
        const entries = (travelSpots || []).filter(s => trip.rowids.includes(String(s.rowid))).map(s => prep(s, pacingIdx));
        const tripFoods = (travelSpots || []).filter(s => s.city === itin.city && isFoodCat(s.category)).map(s => prep(s, pacingIdx))
            .filter(e => e.lat != null && km(e, trip) <= DAYTRIP_GROUP_KM);
        const wx = base ? await fetchWeather(base.lat, base.lon) : null;
        const plan = planSingleDay({ date, entries, foods: tripFoods, base, start: (itin.config && itin.config.start) ?? 540, end: (itin.config && itin.config.end) ?? 1260,
            pacingIdx, meals: itinMeals(itin), wx, city: itin.city, mustIds: new Set(trip.rowids), returnBase: true,
            startLabel: base ? (base.source === 'centre' ? 'the centre' : base.label) : '' });
        if (!plan.timeline.length) { if (has('v6Alert')) v6Alert('Day trip doesn\'t fit', `The places around ${trip.label} can't be reached and visited within your daily time window.`, 'warn'); return; }
        const back = travel(plan.res.route[plan.res.route.length - 1].e, base);
        const ok = has('v6Confirm') ? await v6Confirm({ title: `Add a day trip to ${trip.label}?`,
            body: `${plan.timeline.length} stop${plan.timeline.length !== 1 ? 's' : ''} on ${new Date(date + 'T12:00:00').toLocaleDateString(s2gUiLocale(), { weekday: 'short', day: 'numeric', month: 'short' })} · ${trip.km} km from your base · back around ${hhmm(plan.timeline[plan.timeline.length - 1].sch_end + back.min)}`,
            action: 'Add day' }) : true;
        if (!ok) return;
        // UX-F-17 (batch 46, 24 Dec 2026): "Add as day" is undoable. Before: one tap added a day, its stops, a plan note
        // and a config date, then toasted "Day trip added · Sat 21" with no way back except "Remove this day" (which
        // left the note and did not bring the suggestion back). Now: the snackbar has Undo (9 s, shared s2gUndo service,
        // also in Recent changes) that restores the days, config.dates and the plan notes, so the suggestion returns.
        const undoSnap = JSON.stringify({ days: itin.days, dates: itin.config ? itin.config.dates : null, notes: itin._planNotes || null }), dayWas = activeItineraryDayTracker;
        itin.days.push({ date, timeline: plan.timeline, isDayTrip: true });
        itin.days.sort((a, b) => (a.date < b.date ? -1 : 1));
        if (itin.config && itin.config.dates && !itin.config.dates.includes(date)) itin.config.dates.push(date);
        itin._planNotes.dayTrips.splice(tripIdx, 1);
        itin._planNotes.days[date] = [`Day trip to ${trip.label} · back around ${hhmm(plan.timeline[plan.timeline.length - 1].sch_end + back.min)}`]
            .concat(plan.res.missedMeals.length ? [`No saved food spot near ${trip.label} for ${plan.res.missedMeals.join(' and ').toLowerCase()} — find one on the way`] : []);
        syncItineraryToCloud(itin, 'save');
        activeItineraryDayTracker = itin.days.findIndex(d => d.date === date);
        renderDetailViewTimeline();
        const undo = () => {
            const u = JSON.parse(undoSnap);
            itin.days = u.days; if (itin.config && u.dates) itin.config.dates = u.dates; if (u.notes) itin._planNotes = u.notes;
            syncItineraryToCloud(itin, 'save');
            activeItineraryDayTracker = Math.min(dayWas, itin.days.length - 1);
            if (getActiveItinerary() && getActiveItinerary().id === itin.id) renderDetailViewTimeline();
            if (has('v6Notify')) v6Notify('info', 'Undone');
        };
        if (has('v6Notify')) v6Notify('undo', `Day trip to ${trip.label} added · ${dayName(date)}`, { undo: undo, ms: 9000 });
        else if (has('v6Notify')) v6Notify('info', `Day trip added · ${dayName(date)}`);
    }

    // ════════════════════════════════════════════════════════════════════
    //  UI — reasons on cards, plan notes card, "Staying at" field
    // ════════════════════════════════════════════════════════════════════
    function decorateTimeline() {
        const itin = getActiveItinerary(); if (!itin) return;
        const day = itin.days[activeItineraryDayTracker]; if (!day) return;
        if (window.__v6ItinTab) return;   // itin_tab_v6.js renders reasons + notes itself
        (day.timeline || []).forEach((s, i) => {
            const card = $(`itin-timeline-card-${activeItineraryDayTracker}-${i}`);
            if (!card || !s._reason || s.isDone) return;
            const row = card.querySelector('.pl-2 > div:nth-child(2)');
            if (!row || row.querySelector('.v6-why')) return;
            const span = document.createElement('span');
            span.className = 'v6-why';
            span.innerHTML = `<i class="fa-solid ${s._meal ? 'fa-utensils' : s.isAnchored ? 'fa-lock' : 'fa-lightbulb'}"></i>${esc(s._reason)}`;
            row.appendChild(span);
        });
        const container = $('itineraryTimelineScrollContainer');
        if (!container || container.querySelector('.v6-plan-notes')) return;
        const pn = itin._planNotes;
        if (!pn) return;
        const dayNotes = (pn.days && pn.days[day.date]) || [];
        const trips = pn.dayTrips || [];
        const trip = pn.trip || [];
        if (!dayNotes.length && !trips.length && !trip.length) return;
        const box = document.createElement('div');
        box.className = 'v6-plan-notes';
        const open = sessionStorage.getItem('v6_plan_notes_open') === '1';
        box.innerHTML = `<button class="v6-pn-head" aria-expanded="${open}"><i class="fa-solid fa-lightbulb"></i><span>How this day was planned</span><i class="fa-solid fa-chevron-down v6-pn-chev"></i></button>
          <div class="v6-pn-body${open ? '' : ' hidden'}">
            ${dayNotes.map(n => `<div class="v6-pn-line">${esc(n)}</div>`).join('')}
            ${trip.map(n => `<div class="v6-pn-line is-sub">${esc(n)}</div>`).join('')}
            ${trips.length ? `<div class="v6-pn-title">Day trips</div>` + trips.slice(0, 6).map((t, i) =>
                `<div class="v6-pn-trip"><span><b>${esc(t.label)}</b>${t.count > 1 ? ` + ${t.count - 1} more` : ''} · ${s2gFmtDistance(t.km * 1000)}</span><button data-trip="${i}">Add as day</button></div>`).join('') : ''}
          </div>`;
        box.querySelector('.v6-pn-head').onclick = () => {
            const b = box.querySelector('.v6-pn-body'); const now = b.classList.toggle('hidden');
            box.querySelector('.v6-pn-head').setAttribute('aria-expanded', String(!now));
            sessionStorage.setItem('v6_plan_notes_open', now ? '0' : '1');
        };
        box.querySelectorAll('[data-trip]').forEach(b => b.onclick = e => { e.stopPropagation(); addDayTrip(itin.id, Number(b.dataset.trip)); });
        // just above the first stop (the timeline auto-scrolls there)
        const first = container.querySelector('[data-itin-block]');
        if (first) first.before(box); else container.prepend(box);
    }

    // Plan-notes card for a day (used by itin_tab_v6.js)
    window.v6PlanNotesEl = function (itin, day) {
        const pn = itin && itin._planNotes; if (!pn || !day) return null;
        const dayNotes = (pn.days && pn.days[day.date]) || [];
        const trips = pn.dayTrips || [], trip = pn.trip || [];
        if (!dayNotes.length && !trips.length && !trip.length) return null;
        const box = document.createElement('div');
        box.className = 'v6-plan-notes';
        const open = sessionStorage.getItem('v6_plan_notes_open') === '1';
        box.innerHTML = `<button class="v6-pn-head" aria-expanded="${open}"><i class="fa-solid fa-lightbulb"></i><span>How this day was planned</span><i class="fa-solid fa-chevron-down v6-pn-chev"></i></button>
          <div class="v6-pn-body${open ? '' : ' hidden'}">
            ${dayNotes.map(n => `<div class="v6-pn-line">${esc(n)}</div>`).join('')}
            ${trip.map(n => `<div class="v6-pn-line is-sub">${esc(n)}</div>`).join('')}
            ${trips.length ? `<div class="v6-pn-title">Day trips</div>` + trips.slice(0, 6).map((t, i) =>
                `<div class="v6-pn-trip"><span><b>${esc(t.label)}</b>${t.count > 1 ? ` + ${t.count - 1} more` : ''} · ${s2gFmtDistance(t.km * 1000)}</span><button data-trip="${i}">Add as day</button></div>`).join('') : ''}
          </div>`;
        box.querySelector('.v6-pn-head').onclick = () => {
            const b = box.querySelector('.v6-pn-body'); const now = b.classList.toggle('hidden');
            box.querySelector('.v6-pn-head').setAttribute('aria-expanded', String(!now));
            sessionStorage.setItem('v6_plan_notes_open', now ? '0' : '1');
        };
        box.querySelectorAll('[data-trip]').forEach(b => b.onclick = e => { e.stopPropagation(); addDayTrip(itin.id, Number(b.dataset.trip)); });
        return box;
    };

    function fillBaseList() {
        const list = $('itin-base-list'); const city = $('itin-new-city') && $('itin-new-city').value;
        if (!list) return;
        const spots = (travelSpots || []).filter(s => s.city === city && realCoords(s));
        spots.sort((a, b) => isHotelCat(b.category) - isHotelCat(a.category));
        list.innerHTML = '<option value="My location"></option>' + spots.slice(0, 200).map(s => `<option value="${esc(s.spot_name)}"></option>`).join('');
    }

    function hook() {
        window.generateIntelligentItinerary = generateV6;
        window.executeRecalculateEngine = recalcV6;
        window.promptRecalculateItinerary = function () {
            // UX-F-16 (batch 12, 18 Dec 2026): was "Recalculate plan" / "Recalculate"
            // UX-F-02 (batch 43): the confirm now comes AFTER a dry run and lists what will move (previewRecalc).
            // Before: a generic yes/no with no counts, here.
            try { closeItinDetailMenuDrawer(); } catch (_) {}
            previewRecalc();
        };
        // Recalculate is also useful mid-day on a trip day
        const hasRc = window._hasRecalculatableItems;
        if (typeof hasRc === 'function' && !hasRc.__v6) {
            window._hasRecalculatableItems = function () {
                if (hasRc.apply(this, arguments)) return true;
                const itin = getActiveItinerary();
                if (!itin || itin._recalcBaseSnapshot || itin._preRecalcSnapshot) return false;
                const t = itin.days.find(d => d && !d.isSuggested && d.date === _getLocalYMD(0));
                return !!(t && t.timeline.some(s => !s.isDone && !s.isSkipped));
            };
            window._hasRecalculatableItems.__v6 = true;
        }
        const render = window.renderDetailViewTimeline;
        if (typeof render === 'function' && !render.__v6) {
            window.renderDetailViewTimeline = function () { const r = render.apply(this, arguments); try { decorateTimeline(); } catch (e) { console.warn('[Planner V6]', e); } return r; };
            window.renderDetailViewTimeline.__v6 = true;
        }
        const openNew = window.openItineraryCreationDrawerForm;
        if (typeof openNew === 'function' && !openNew.__v6) {
            window.openItineraryCreationDrawerForm = function () { const r = openNew.apply(this, arguments); if ($('itin-new-base')) $('itin-new-base').value = ''; fillBaseList(); return r; };
            window.openItineraryCreationDrawerForm.__v6 = true;
        }
        const openEdit = window.openEditItineraryModal;
        if (typeof openEdit === 'function' && !openEdit.__v6) {
            window.openEditItineraryModal = function (id) {
                const r = openEdit.apply(this, arguments);
                const itin = savedItineraries.find(i => i.id === id);
                const b = itin && itin.config && itin.config.base;
                if ($('itin-new-base')) $('itin-new-base').value = b && b.source !== 'centre' ? (b.input || b.label || '') : '';
                if (typeof _itinEditSnapshot !== 'undefined' && _itinEditSnapshot) _itinEditSnapshot.base = $('itin-new-base') ? $('itin-new-base').value : '';
                fillBaseList();
                validateItineraryForm();
                return r;
            };
            window.openEditItineraryModal.__v6 = true;
        }
        const validate = window.validateItineraryForm;
        if (typeof validate === 'function' && !validate.__v6) {
            window.validateItineraryForm = function () {
                const r = validate.apply(this, arguments);
                const btn = $('buildItinerarySubmitBtn');
                try {
                    if (btn && btn.disabled && isEditingMode && _itinEditSnapshot && $('itin-new-base') &&
                        ($('itin-new-base').value || '') !== (_itinEditSnapshot.base || '') &&
                        ($('itin-new-name').value || '').trim().length >= 3 &&
                        $('itinTitleDuplicateWarning').classList.contains('hidden') &&
                        $('itin-new-city').value && selectedMultiDatesArray.length && itinSelectedCategorySequence.length) {
                        btn.disabled = false;
                        btn.classList.remove('opacity-50', 'grayscale', 'cursor-not-allowed');
                        btn.classList.add('active:scale-95');
                    }
                } catch (_) {}
                return r;
            };
            window.validateItineraryForm.__v6 = true;
        }
        const cityEl = $('itin-new-city');
        if (cityEl && !cityEl.__v6) { cityEl.addEventListener('change', fillBaseList); cityEl.__v6 = true; }
        const baseEl = $('itin-new-base');
        if (baseEl && !baseEl.__v6) { baseEl.addEventListener('input', () => validateItineraryForm()); baseEl.__v6 = true; }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hook); else hook();
})();
