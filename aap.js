const APP_VERSION = "v6.0.0";
const API_URL = "https://script.google.com/macros/s/AKfycbyYTU_I0zel50EKpB767LmQ2NjeKudS93yv8-DYSYnBxaFS5_I1TWily79rOkMdGTu5IA/exec";
const BACKEND_URL = API_URL;

// UX-B-37 (batch 16, 21 Dec 2026): ONE distance formatter for the whole app (spot list badge, spot card,
// Spots sheet, Saved Spots, itinerary legs and off-screen chips, route HUD and route status).
// Before: six copies giving "3.2km" (no space), "3.2 km", "1240.0 km" and "1240 km" for the same kind of value.
// Now: a no-break space before the unit; under 1 km → metres rounded to 10 ("0 m" when you are there; never "1000 m"); 1–10 km → one
// decimal in the phone's locale ("3,2 km" in de/fr); 10 km+ → whole km with grouping ("1,240 km").
// Latin digits are kept so numbers match the sheet.
// UX-B-37 (batch 23, 22 Dec 2026): miles. Settings › "Distance units": Automatic / km / mi, stored in
// localStorage 's2g_distance_units' ('auto' | 'km' | 'mi', default auto). Automatic = miles when the phone's
// region is US, GB, LR or MM (Intl.Locale(...).maximize().region, else the "-XX" part of the tag), km otherwise.
// mi: under 0.1 mi → feet rounded to 10 ("500 ft"); under 10 mi → one decimal ("2.0 mi"); then whole miles.
// UX-B-13 (batch 26, 23 Dec 2026): one string for "this spot has no saved location" (card chip, Saved list).
// Before: "Missing Location" (itinerary.js) and "No location" (spots_v6.js) for the same state.
const S2G_NO_LOCATION = 'No location saved';
const S2G_UNITS_KEY = 's2g_distance_units';
const S2G_MILE_REGIONS = ['US', 'GB', 'LR', 'MM'];
function s2gRegionOf(tag) {
    let region = '';
    try { if (typeof Intl !== 'undefined' && Intl.Locale) { const l = new Intl.Locale(tag); region = (l.maximize ? l.maximize() : l).region || ''; } } catch (_) {}
    if (!region) { const m = String(tag || '').match(/[-_]([A-Za-z]{2}|\d{3})(?:[-_]|$)/); region = m ? m[1].toUpperCase() : ''; }
    return region;
}
function s2gAutoDistanceUnit(tag) {
    let t = tag; try { if (!t) t = (navigator.languages && navigator.languages[0]) || navigator.language || ''; } catch (_) {}
    return S2G_MILE_REGIONS.includes(s2gRegionOf(t)) ? 'mi' : 'km';
}
function s2gDistancePref() { let p = 'auto'; try { p = localStorage.getItem(S2G_UNITS_KEY) || 'auto'; } catch (_) {} return (p === 'km' || p === 'mi') ? p : 'auto'; }
function s2gDistanceUnit() { const p = s2gDistancePref(); return p === 'auto' ? s2gAutoDistanceUnit() : p; }
function s2gFmtDistance(meters) {
    const m = Number(meters);
    if (!isFinite(m) || m < 0) return '';
    const NB = '\u00a0';
    let loc; try { loc = (navigator.languages && navigator.languages[0]) || navigator.language || undefined; } catch (_) {}
    const nf = (min, max) => { try { return new Intl.NumberFormat(loc, { minimumFractionDigits: min, maximumFractionDigits: max, numberingSystem: 'latn' }); } catch (_) { return new Intl.NumberFormat('en', { minimumFractionDigits: min, maximumFractionDigits: max }); } };
    if (s2gDistanceUnit() === 'mi') {
        const mi = m / 1609.344;
        if (mi < 0.095) return nf(0, 0).format(Math.round(m * 3.28084 / 10) * 10) + NB + 'ft';
        if (mi < 9.95) return nf(1, 1).format(mi) + NB + 'mi';
        return nf(0, 0).format(Math.round(mi)) + NB + 'mi';
    }
    if (m < 995) return nf(0, 0).format(Math.round(m / 10) * 10) + NB + 'm';
    const km = m / 1000;
    if (km < 9.95) return nf(1, 1).format(km) + NB + 'km';
    return nf(0, 0).format(Math.round(km)) + NB + 'km';
}
/** Settings › Distance units. v = 'auto' | 'km' | 'mi'. */
function s2gSetDistanceUnits(v) {
    if (v !== 'km' && v !== 'mi') v = 'auto';
    try { if (v === 'auto') localStorage.removeItem(S2G_UNITS_KEY); else localStorage.setItem(S2G_UNITS_KEY, v); } catch (_) {}
    s2gPaintDistanceUnits();
    try { window.dispatchEvent(new CustomEvent('s2g-units', { detail: { unit: s2gDistanceUnit() } })); } catch (_) {}
}
function s2gPaintDistanceUnits() {
    const p = s2gDistancePref();
    ['auto', 'km', 'mi'].forEach(k => {
        const b = document.getElementById('distUnitBtn-' + k);
        if (b) { b.classList.toggle('is-on', k === p); b.setAttribute('aria-pressed', k === p ? 'true' : 'false'); }
    });
    const hint = document.getElementById('distUnitHint');
    if (hint) hint.textContent = p === 'auto'
        ? `Automatic follows your phone’s region: ${s2gAutoDistanceUnit() === 'mi' ? 'miles' : 'kilometres'} here.`
        : `Always ${p === 'mi' ? 'miles and feet' : 'kilometres and metres'}.`;
    const rl = document.getElementById('sgHeatmapRadiusLabel'), rs = document.getElementById('sgHeatmapRadiusSlider');
    if (rl && rs) rl.textContent = s2gFmtDistance(parseInt(rs.value || '150', 10) * 1000);
    if (typeof _sgSyncRadiusUI === 'function') _sgSyncRadiusUI();   // UX-D-08 (batch 31): sky sheet radius label too
}
document.addEventListener('DOMContentLoaded', () => { try { s2gPaintDistanceUnits(); s2gPaintTempUnits(); } catch (_) {} });

// UX-0-20 (batch 37, 23 Dec 2026): ONE date/time formatter that follows the phone's locale.
// Before: ~12 hard-coded 'en-US' / 'en-GB' calls and hand-built "3 PM" strings, so a 24-hour or UK phone saw
// "9:30 PM" in the weather sheet next to "21:30" in the itinerary, and "Dec 17" dates.
// Now: s2gFmt.* uses Intl.DateTimeFormat. Words stay English (the app is English-only) but order and clock follow
// the device: the locale is the phone's own when it is English, else "en-<region>" (e.g. en-DE) when the browser
// knows it, else en-GB; the hour cycle (12 / 24 h) is read from the phone's full locale (ja-JP, de-DE → 24 h).
// Read on every call, so a language change (or a test stub of navigator.language) applies without a reload.
function s2gDeviceLocale() {
    try { return navigator.language || (navigator.languages && navigator.languages[0]) || 'en-GB'; } catch (_) { return 'en-GB'; }
}
function s2gUiLocale() {
    const dev = s2gDeviceLocale();
    if (/^en\b/i.test(dev)) return dev;
    const reg = s2gRegionOf(dev);
    try { if (reg && Intl.DateTimeFormat.supportedLocalesOf(['en-' + reg]).length) return 'en-' + reg; } catch (_) {}
    return 'en-GB';
}
function s2gHourCycle() {
    try { const hc = new Intl.DateTimeFormat(s2gDeviceLocale(), { hour: 'numeric' }).resolvedOptions().hourCycle; return (hc === 'h11' || hc === 'h12') ? 'h12' : 'h23'; } catch (_) { return 'h12'; }
}
const s2gFmt = (function () {
    const cache = {};
    const fmt = opts => {
        const loc = s2gUiLocale(), key = loc + JSON.stringify(opts);
        if (!cache[key]) { try { cache[key] = new Intl.DateTimeFormat(loc, opts); } catch (_) { const o = Object.assign({}, opts); delete o.timeZone; cache[key] = new Intl.DateTimeFormat(loc, o); } }
        return cache[key];
    };
    const asDate = d => d instanceof Date ? d : (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(d + 'T12:00') : new Date(d));
    const is12 = () => s2gHourCycle() === 'h12';
    const api = {
        is12,
        /** "3:05 PM" / "15:05". compact: "3 PM" on the hour in 12 h (24 h keeps "15:00"). tz = IANA zone or undefined. */
        time(d, o) {
            o = o || {}; d = asDate(d); if (isNaN(d)) return '—';
            const h12 = is12(), tz = o.tz || undefined;
            const onHour = (() => { try { const m = fmt({ hour: 'numeric', minute: '2-digit', hourCycle: 'h23', timeZone: tz }).formatToParts(d).find(x => x.type === 'minute'); return m ? +m.value === 0 : d.getMinutes() === 0; } catch (_) { return d.getMinutes() === 0; } })();
            const opts = { hour: h12 ? 'numeric' : '2-digit', hourCycle: h12 ? 'h12' : 'h23', timeZone: tz };
            if (!(o.compact && h12 && onHour)) opts.minute = '2-digit';
            return fmt(opts).format(d);
        },
        /** Wall-clock numbers (place-local strings already): hm(15, 0) → "3:00 PM" / "15:00". */
        hm(h, m, compact) { return api.time(new Date(2000, 0, 1, +h || 0, +m || 0), { compact }); },
        /** Compact hour label: "3 PM" / "15:00". */
        hour(h24) { return api.hm(h24, 0, true); },
        /** "9 PM – 11 PM" / "21:00 – 23:00" (end exclusive, like before). */
        hourRange(a, b) { return `${api.hour(a)} – ${api.hour(b % 24)}`; },
        /** "Wed 17 Dec" (en-GB, de, ja) / "Wed, Dec 17" (en-US). long: full weekday. */
        day(d, long) { d = asDate(d); if (isNaN(d)) return ''; return fmt({ weekday: long ? 'long' : 'short', day: 'numeric', month: 'short' }).format(d); },
        /** Any Intl options, in the app's locale (keeps weekday/month order consistent). */
        date(d, opts) { d = asDate(d); if (isNaN(d)) return ''; return fmt(opts || { day: 'numeric', month: 'short', year: 'numeric' }).format(d); },
        weekday(d, style) { d = asDate(d); return isNaN(d) ? '' : fmt({ weekday: style || 'short' }).format(d); },
        month(d, style) { d = asDate(d); return isNaN(d) ? '' : fmt({ month: style || 'short' }).format(d); },
        monthYear(d) { d = asDate(d); return isNaN(d) ? '' : fmt({ month: 'long', year: 'numeric' }).format(d); }
    };
    return api;
})();
window.s2gFmt = s2gFmt;
/** Options for toLocaleTimeString(s2gUiLocale(), s2gTimeOpts()): "9:30 AM" / "09:30" by the phone's 12/24 h. */
function s2gTimeOpts() { const h12 = s2gHourCycle() === 'h12'; return { hour: h12 ? 'numeric' : '2-digit', minute: '2-digit', hourCycle: h12 ? 'h12' : 'h23' }; }

// UX-0-20 (batch 37, 23 Dec 2026): Settings › "Temperature": Automatic / °C / °F, next to Distance units.
// Stored in 's2g_temp_units' ('auto' | 'c' | 'f'; default auto = °F when the phone's region uses Fahrenheit).
// Data stays in °C everywhere (scores, clothing advice); only what is shown is converted. Wind follows
// Distance units (miles → mph), so a US phone reads °F, mph and miles with no setting touched.
const S2G_TEMP_KEY = 's2g_temp_units';
// UX-0-20 (batch 60, 24 Dec 2026): decided list = regions where CLDR prefers Fahrenheit. Before: also MM (Myanmar
// uses °C day to day). Now: US, BS, BZ, KY, PW, PR, GU, VI, AS, MP, FM, MH, LR → °F; everywhere else °C (UK °C).
const S2G_F_REGIONS = ['US', 'BS', 'BZ', 'KY', 'PW', 'PR', 'GU', 'VI', 'AS', 'MP', 'FM', 'MH', 'LR'];
function s2gTempPref() { let p = 'auto'; try { p = localStorage.getItem(S2G_TEMP_KEY) || 'auto'; } catch (_) {} return (p === 'c' || p === 'f') ? p : 'auto'; }
function s2gAutoTempUnit() { return S2G_F_REGIONS.includes(s2gRegionOf(s2gDeviceLocale())) ? 'f' : 'c'; }
function s2gTempUnit() { const p = s2gTempPref(); return p === 'auto' ? s2gAutoTempUnit() : p; }
/** °C number → rounded number in the person's unit (null/undefined/'' pass through). */
function s2gTempVal(c) {
    if (c === null || c === undefined || c === '' || !isFinite(+c)) return c;
    return Math.round(s2gTempUnit() === 'f' ? (+c) * 9 / 5 + 32 : +c);
}
/** "21°C" / "70°F" ('—' when unknown). */
function s2gFmtTemp(c) { const v = s2gTempVal(c); return (v === null || v === undefined || v === '' || !isFinite(+v)) ? '—' : `${v}°${s2gTempUnit() === 'f' ? 'F' : 'C'}`; }
/** km/h number → "12 km/h" / "7 mph" (follows Distance units). */
function s2gFmtWind(kmh) {
    if (kmh === null || kmh === undefined || !isFinite(+kmh)) return '—';
    return s2gDistanceUnit() === 'mi' ? `${Math.round(+kmh / 1.609344)}\u00a0mph` : `${Math.round(+kmh)}\u00a0km/h`;
}
// UX-D-27 (batch 39, 23 Dec 2026): the last two weather amounts follow the person's units too. Precipitation
// "3 mm" / "0.12 in" and visibility "800 m" / "2 km" / "0.5 mi" follow Settings › Distance units (miles → inches),
// numbers via Intl in the phone's locale (s2gUiLocale). Data stays metric; only display converts.
function s2gFmtPrecip(mm) {
    if (mm == null || !isFinite(+mm)) return '—';
    const loc = (typeof s2gUiLocale === 'function') ? s2gUiLocale() : undefined;
    if (s2gDistanceUnit() === 'mi') { const inch = +mm / 25.4; return `${inch < 0.01 && inch > 0 ? '<\u00a00.01' : inch.toLocaleString(loc, { maximumFractionDigits: 2 })}\u00a0in`; }
    return `${(+mm < 0.1 && +mm > 0) ? '<\u00a00.1' : (+mm).toLocaleString(loc, { maximumFractionDigits: +mm < 10 ? 1 : 0 })}\u00a0mm`;
}
function s2gFmtVisibility(m) {
    if (m == null || !isFinite(+m)) return '—';
    return (typeof s2gFmtDistance === 'function') ? s2gFmtDistance(+m) : `${Math.round(+m / 100) / 10}\u00a0km`;
}
function s2gSetTempUnits(v) {
    if (v !== 'c' && v !== 'f') v = 'auto';
    try { if (v === 'auto') localStorage.removeItem(S2G_TEMP_KEY); else localStorage.setItem(S2G_TEMP_KEY, v); } catch (_) {}
    s2gPaintTempUnits();
    try { window.dispatchEvent(new CustomEvent('s2g-units', { detail: { temp: s2gTempUnit() } })); } catch (_) {}
    try { if (typeof refreshMapWeatherWidget === 'function') { _mapWeatherLastFetchTime = 0; refreshMapWeatherWidget(); } } catch (_) {}
}
function s2gPaintTempUnits() {
    const p = s2gTempPref();
    ['auto', 'c', 'f'].forEach(k => {
        const b = document.getElementById('tempUnitBtn-' + k);
        if (b) { b.classList.toggle('is-on', k === p); b.setAttribute('aria-pressed', k === p ? 'true' : 'false'); }
    });
    const hint = document.getElementById('tempUnitHint');
    if (hint) hint.textContent = p === 'auto'
        ? `Automatic follows your phone’s region: ${s2gAutoTempUnit() === 'f' ? 'Fahrenheit' : 'Celsius'} here.`
        : `Always ${p === 'f' ? 'Fahrenheit' : 'Celsius'}.`;
}

// ── Weather (Open-Meteo) ─────────────────────────────────────────────────────
// All live weather data now comes from Open-Meteo (free, no API key, CORS-safe).
// OpenWeatherMap code is preserved in the GAS backend for future use but is NOT
// called by the frontend.
//
// Nominatim reverse-geocode is used for city/country name only (cached 24 h,
// keyed to 0.1° precision so all spots in a city share one lookup).
const weatherCache        = new Map(); // key: "lat,lon" → { iconClass, temp, fetchedAt }
const WEATHER_CACHE_TTL   = 10 * 60 * 1000; // 10 minutes

const _nominatimCache     = new Map(); // key: "lat1,lon1" → { city, country, fetchedAt }
const _NOMINATIM_TTL      = 24 * 60 * 60 * 1000; // 24 h — city/country almost never changes

/**
 * Lightweight reverse-geocode via Nominatim.  Keyed to 0.1° (~10 km) so all
 * spots in the same city share one network call.
 * @returns {{ city: string, country: string }}
 */
async function _reverseGeocode(lat, lon) {
    const key    = `${parseFloat(lat).toFixed(1)},${parseFloat(lon).toFixed(1)}`;
    const cached = _nominatimCache.get(key);
    if (cached && (Date.now() - cached.fetchedAt) < _NOMINATIM_TTL) return cached;
    try {
        const res  = await fetch(
            `https://nominatim.openstreetmap.org/reverse` +
            `?format=json&lat=${lat}&lon=${lon}&zoom=10&addressdetails=1`
        );
        const data = await res.json();
        const addr = data.address || {};
        // Preserve settlement tier for Bortle scale estimation
        const tier = addr.city    ? 'city'
                   : addr.town    ? 'town'
                   : addr.village ? 'village'
                   : 'unknown';
        const result = {
            city:      addr.city || addr.town || addr.village || addr.county || '',
            country:   (addr.country_code || '').toUpperCase(),
            tier,
            fetchedAt: Date.now(),
        };
        _nominatimCache.set(key, result);
        return result;
    } catch (_) {
        return { city: '', country: '', tier: 'unknown', fetchedAt: Date.now() };
    }
}

// --- GLOBAL SHARED APPLICATION ENGINE MEMORY STATE ---
let currentUser = localStorage.getItem('compass_user');
let registeredUsersList = []; // cached from get_users fetch; used for profile rename duplicate check

// UX-0-19 (batch 55, 24 Dec 2026): privacy-first measurement, local only. s2gMetrics.count('name') adds 1 to a named
// counter on this phone. Nothing is sent (no fetch, no beacon); no place names, coordinates or typed text — names are
// fixed event ids [a-z0-9_]. One key per profile: s2g_metrics_<profile_slug> = { since, c: { name: n } }, capped at
// 60 names and 4 KB. Shown in Settings › Privacy and data ("Usage counts on this phone", with Clear) and included in
// Export my data. "Remove data from this phone" clears it; Log out keeps it. Before: no counters at all, so no
// backlog "Measure" line could be read.
window.s2gMetrics = (function () {
    const MAX_NAMES = 60, MAX_BYTES = 4096, PRE = 's2g_metrics_';
    const slug = n => String(n || '').trim().toLowerCase().replace(/\s+/g, '_') || '_';
    const key = u => PRE + slug(u !== undefined ? u : (function () { try { return currentUser; } catch (_) { return ''; } })());
    const read = u => { try { const o = JSON.parse(localStorage.getItem(key(u)) || 'null'); return (o && o.c) ? o : { since: Date.now(), c: {} }; } catch (_) { return { since: Date.now(), c: {} }; } };
    function count(name, by) {
        const n = String(name || '').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 40);
        if (!n) return;
        try {
            const o = read();
            if (!(n in o.c) && Object.keys(o.c).length >= MAX_NAMES) return;   // cap: no new names past 60
            o.c[n] = Math.min(999999, (o.c[n] || 0) + (by || 1));
            const s = JSON.stringify(o);
            if (s.length <= MAX_BYTES) localStorage.setItem(key(), s);
        } catch (_) {}   // private mode / storage full: never break the app
    }
    function snapshot(u) {
        const o = read(u);
        let j = {}; try { j = JSON.parse(localStorage.getItem('s2g_journey_v1') || '{}') || {}; } catch (_) {}
        return { since: o.since, counts: Object.assign({}, o.c), journey: { first_open: j.firstOpen || null, profile_created: j.profileAt || null, first_spot: j.firstSpotAt || null, first_trip: j.firstTripAt || null } };
    }
    function clear(u) { try { localStorage.removeItem(key(u)); } catch (_) {} }
    function restore(u, raw) { try { if (raw) localStorage.setItem(key(u), raw); } catch (_) {} }
    function raw(u) { try { return localStorage.getItem(key(u)); } catch (_) { return null; } }
    function move(oldU, newU) { if (key(oldU) === key(newU)) return; const r = raw(oldU); if (r != null) { restore(newU, r); clear(oldU); } }
    return { count, snapshot, clear, restore, raw, move, key };
})();

// UX-A-07 (batch 55, 24 Dec 2026): profiles used on this phone. The landing and Switch profile list only these
// (most recent first). Before: every profile on the server (get_users) was listed to anyone with the link.
// s2g_device_profiles = [{ name, at }], max 12. Seeded once from what this phone already holds: the signed-in profile
// and names whose per-profile trip/filter keys exist here. get_users is still used, but only to check a typed name.
const S2G_DEVICE_PROFILES_KEY = 's2g_device_profiles';
function s2gDeviceProfiles() {
    let a = null;
    try { a = JSON.parse(localStorage.getItem(S2G_DEVICE_PROFILES_KEY) || 'null'); } catch (_) {}
    if (!Array.isArray(a)) {
        a = [];
        const slug = n => String(n || '').trim().toLowerCase().replace(/\s+/g, '_');
        let known = []; try { known = JSON.parse(localStorage.getItem('compass_registered_users') || '[]'); } catch (_) {}
        const seen = new Set();
        const add = n => { if (n && !seen.has(slug(n))) { seen.add(slug(n)); a.push({ name: String(n), at: 0 }); } };
        try { if (localStorage.getItem('compass_user')) add(localStorage.getItem('compass_user')); } catch (_) {}
        try {
            for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i) || '';
                let s = null;
                if (k.indexOf('compass_itins_') === 0) s = k.slice(14);
                else if (k.indexOf('v6_itin_pending_') === 0) s = k.slice(16);
                else if (k.indexOf('s2g_filters_') === 0) s = k.slice(12);
                if (s) add(known.find(x => typeof x === 'string' && slug(x) === s) || null);
            }
        } catch (_) {}
        try { localStorage.setItem(S2G_DEVICE_PROFILES_KEY, JSON.stringify(a)); } catch (_) {}
    }
    return a.filter(e => e && e.name).sort((x, y) => (y.at || 0) - (x.at || 0)).map(e => e.name);
}
// UX-F-13 (batch 56, 24 Dec 2026): pick or create a profile from the shared-trip viewer, without leaving it.
// Only this phone's profiles are offered; a typed name that someone else already uses is refused (it would open
// their trips), the same rule as the profile screen. A new name goes through the normal create path (register,
// offline queue, first-run card), so nothing else changes.
window.s2gShareProfiles = () => { try { return s2gDeviceProfiles(); } catch (_) { return []; } };
window.s2gProfileFromShare = async function (name, isNew) {
    name = String(name || '').trim();
    const dev = window.s2gShareProfiles();
    const real = dev.find(n => n.toLowerCase() === name.toLowerCase());
    if (real) {
        localStorage.setItem('compass_user', real); currentUser = real;
        _s2gShareLoadTrips(real);
        s2gRememberDeviceProfile(real);
        const m = document.getElementById('userModal'); if (m) m.classList.add('hidden');
        initializeSessionDashboard();
        return { ok: true, user: real };
    }
    if (s2gNameLength(name) < S2G_MIN_NAME) return { ok: false, why: 'short' };
    if ((registeredUsersList || []).some(u => String(u).toLowerCase() === name.toLowerCase())) return { ok: false, why: 'taken' };
    const inp = document.getElementById('customUsernameInput'), dd = document.getElementById('user-dropdown-select');
    if (!inp) return { ok: false, why: 'failed' };
    if (dd) dd.value = '';
    inp.value = name;
    await handleInitialLoginSubmit();
    if (currentUser) _s2gShareLoadTrips(currentUser);
    return currentUser ? { ok: true, user: currentUser } : { ok: false, why: 'failed' };
};
// The viewer opened with no profile, so the trip list in memory is the no-profile one: load this profile's own
// trips before the copy is added (otherwise the copy would be saved together with trips that aren't theirs).
function _s2gShareLoadTrips(user) {
    try { savedItineraries = JSON.parse(localStorage.getItem(`compass_itins_${String(user).trim().toLowerCase().replace(/\s+/g, '_')}`) || '[]'); } catch (_) { savedItineraries = []; }
    try { activeItineraryId = null; activeItineraryDayTracker = 0; } catch (_) {}
}
function s2gRememberDeviceProfile(name, oldName) {
    if (!name) return;
    const low = s => String(s || '').trim().toLowerCase();
    s2gDeviceProfiles();
    let a = []; try { a = JSON.parse(localStorage.getItem(S2G_DEVICE_PROFILES_KEY) || '[]') || []; } catch (_) {}
    a = a.filter(e => e && low(e.name) !== low(name) && (!oldName || low(e.name) !== low(oldName)));
    a.unshift({ name: String(name), at: Date.now() });
    try { localStorage.setItem(S2G_DEVICE_PROFILES_KEY, JSON.stringify(a.slice(0, 12))); } catch (_) {}
}
// UX-A-07 (batch 55): "Use another profile" — the person types the exact name; one get_users read, case-insensitive,
// trimmed. Returns { state: 'found', name } | { state: 'none' } | { state: 'offline' } | { state: 'error' }.
// Only the match is shown; other names never reach the screen.
// ── UX-A-07 / UX-E-01 (batch 57, 24 Dec 2026): server version + one-name check ──────────────────────────────────
// The batch 57 Apps Script adds `api: 57` to its replies. s2g_server_v remembers the highest version seen, so the app
// can use the new actions (check_user, trips_moved, client_id echoes) and fall back cleanly while the old script is
// still deployed. s2gCheckUser(name) asks for ONE name (?action=check_user) → { state: 'found'|'none'|'offline'|'error',
// name, via }. Only when the reply isn't a check_user answer (the old script ignores unknown GET actions and returns
// the whole spot list) does it fall back to get_users, as before. Before: every lookup downloaded every profile name.
const S2G_SERVER_V_KEY = 's2g_server_v';
window.s2gServerV = function () { try { return parseInt(localStorage.getItem(S2G_SERVER_V_KEY) || '0', 10) || 0; } catch (_) { return 0; } };
window.s2gNoteServer = function (j) {
    try { if (j && typeof j === 'object' && !Array.isArray(j) && typeof j.api === 'number' && j.api > window.s2gServerV()) localStorage.setItem(S2G_SERVER_V_KEY, String(j.api)); } catch (_) {}
    return j;
};
/** New client id for one write: matched against the reply's client_id (register I-13). */
window.s2gNewClientId = p => (p || 'w') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
/** True unless the reply names a different client_id (an old script sends none, so it can't contradict). */
window.s2gReplyMatches = (j, cid) => !(j && j.client_id && cid && String(j.client_id) !== String(cid));
async function s2gCheckUser(typed) {
    const name = String(typed || '').trim().replace(/\s+/g, ' ');
    if (!name) return { state: 'none' };
    if (navigator.onLine === false) return { state: 'offline' };
    let j = null;
    try {
        const r = await fetch(`${BACKEND_URL}?action=check_user&name=${encodeURIComponent(name)}`);
        if (!r.ok) throw new Error('check_user ' + r.status);
        j = await r.json();
    } catch (e) { return { state: navigator.onLine === false ? 'offline' : 'error' }; }
    if (j && typeof j === 'object' && !Array.isArray(j) && typeof j.exists === 'boolean') {
        window.s2gNoteServer(j);
        return j.exists ? { state: 'found', name: String(j.name || name), via: 'check_user' } : { state: 'none', via: 'check_user' };
    }
    return null;   // not a check_user answer → the old script is deployed; the caller falls back to get_users
}
window.s2gCheckUser = s2gCheckUser;

async function s2gLookupProfile(typed) {
    const t = String(typed || '').trim().replace(/\s+/g, ' ').toLowerCase();
    if (!t) return { state: 'none' };
    if (navigator.onLine === false) return { state: 'offline' };
    const c = await s2gCheckUser(typed);   // UX-A-07 (batch 57): one name, not the list
    if (c) return c;
    let list;
    try {
        const r = await fetch(`${BACKEND_URL}?action=get_users`);
        if (!r.ok) throw new Error('get_users ' + r.status);
        list = await r.json();
    } catch (e) { return { state: navigator.onLine === false ? 'offline' : 'error' }; }
    if (!Array.isArray(list)) return { state: 'error' };
    registeredUsersList = list.slice();
    try { localStorage.setItem('compass_registered_users', JSON.stringify(registeredUsersList)); } catch (_) {}
    const hit = list.find(u => String(u).trim().replace(/\s+/g, ' ').toLowerCase() === t);
    return hit ? { state: 'found', name: String(hit), via: 'get_users' } : { state: 'none', via: 'get_users' };
}
window.s2gLookupProfile = s2gLookupProfile;
window.s2gDeviceProfiles = s2gDeviceProfiles;
window.s2gRememberDeviceProfile = s2gRememberDeviceProfile;
let deviceId = localStorage.getItem('compass_device_id') || generateAndSaveDeviceId();
let travelSpots = JSON.parse(localStorage.getItem('compass_cache')) || [];
let checkedFilterStateArray = JSON.parse(localStorage.getItem('compass_active_filters')) || [];
let checkedCitiesStateArray = JSON.parse(localStorage.getItem('compass_active_cities')) || [];
let showStarredOnly = JSON.parse(localStorage.getItem('compass_starred_only')) || false;
let hideCompletedSpotsStateBool = localStorage.getItem('compass_hide_completed') !== null ? JSON.parse(localStorage.getItem('compass_hide_completed')) : true;
// Active itinerary-day filter — { itineraryId, dayIndex } | null
// Persists across sessions; cleared automatically if the referenced itinerary is deleted.
let activeItineraryFilter = JSON.parse(localStorage.getItem('compass_itinerary_filter')) || null;
let currentMapStyleKey = localStorage.getItem('compass_map_style') || 'dark';

if (currentMapStyleKey === 'street') {
    currentMapStyleKey = 'terrain';
    localStorage.setItem('compass_map_style', 'terrain');
}

// Seed from last session if available; overwritten by live GPS on first fix.
// Falls back to Lisbon city-centre so distance math never operates on undefined.
const _storedLat = parseFloat(localStorage.getItem('compass_user_live_lat'));
const _storedLon = parseFloat(localStorage.getItem('compass_user_live_lng'));
let userLat = (!isNaN(_storedLat) && _storedLat !== 0) ? _storedLat : 38.7223;
let userLon = (!isNaN(_storedLon) && _storedLon !== 0) ? _storedLon : -9.1393;
// UX-D-03 (17 Dec 2026): remember whether userLat/userLon is a real fix or the Lisbon default,
// so no panel calls the default "Near you".
let _s2gHasRealFix = (!isNaN(_storedLat) && _storedLat !== 0 && !isNaN(_storedLon) && _storedLon !== 0);

// ── Proximity sort deferral ───────────────────────────────────────────────────
// Tracks the user's position at the last full list sort so we can decide
// whether an incoming GPS fix warrants a re-sort.
let _sortAnchorLat   = userLat;
let _sortAnchorLon   = userLon;
let _listSortPending = false;      // true = sort needed but list tab not active
const _SORT_MOVE_THRESHOLD_KM = 0.2; // 200 m — ignore smaller GPS drifts

/**
 * Called by the map.js GPS watchPosition callback on every live fix.
 * Decides whether the new position is far enough to warrant a re-sort:
 *  • <200 m from anchor  → silently ignored (distance badges already live-update)
 *  • ≥200 m, list active → update anchor; let badges update naturally (no reorder)
 *  • ≥200 m, list hidden → update anchor; set _listSortPending so the next
 *                          list-tab entry triggers a smooth FLIP reorder
 */
function notifyGpsPositionForListSort(lat, lon) {
    if (typeof calculateDistance !== 'function') return;
    const moved = calculateDistance(_sortAnchorLat, _sortAnchorLon, lat, lon);
    if (moved < _SORT_MOVE_THRESHOLD_KM) return; // not worth re-sorting

    _sortAnchorLat = lat;
    _sortAnchorLon = lon;

    if (activeTabID === 'list') {
        // User is actively browsing — only refresh distance badges, no reorder.
        updateLiveDistancesUI();
    } else {
        // User is on another tab — queue the reorder for when they come back.
        _listSortPending = true;
    }
}
// ─────────────────────────────────────────────────────────────────────────────

let cachedHardwareString = "Unknown Device Model";
let gpsStatusCachedBool = false; 
let activeTabID = 'map';

let liveGpsWatchId = null;
let speechBubbleHideTimer = null;
let _holidayCache = {};      // keyed by "countryCode-year" → array of holiday date strings
let _holidayRichCache = {};  // keyed by "countryCode-year" → array of { date, name, localName }
let continuousGpsFailsafeIntervalId = null; 
let lastGpsSuccessTime = 0; 
// Pre-populate from the last session so recenter is instant on first load,
// even before the GPS stream delivers its first fix this session.
// GPS success callbacks overwrite these values with live coordinates.
let cachedUserCoords = (() => {
    const lat = parseFloat(localStorage.getItem('compass_user_live_lat'));
    const lng = parseFloat(localStorage.getItem('compass_user_live_lng'));
    return (!isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0)
        ? { lat, lon: lng }
        : null;
})();
/**
 * ONE PLACE RULE for weather, stargazing, the sky overlay and currency:
 *   • a trip city is selected and you're NOT there  → that city ("Your trip")
 *   • otherwise (no city, or you're within 60 km)   → your location ("Near you")
 * Before this, weather used GPS while currency used the city filter, so the
 * two panels described different places.
 */
function getPlaceTarget() {
    if (cachedUserCoords && cachedUserCoords.lat) _s2gHasRealFix = true;
    const gps = (cachedUserCoords && cachedUserCoords.lat) ? cachedUserCoords
              : (_s2gHasRealFix && userLat && userLon ? { lat: userLat, lon: userLon } : null);
    const city = (typeof checkedCitiesStateArray !== 'undefined' && checkedCitiesStateArray.length)
        ? checkedCitiesStateArray[0] : null;
    let centre = null;
    if (city) {
        const pts = (travelSpots || []).filter(s => String(s.city || '').trim() === city)
            .map(s => [parseFloat(s.latitude), parseFloat(s.longitude)])
            .filter(([a, b]) => isFinite(a) && isFinite(b) && a !== 0 && b !== 0);
        if (pts.length) {
            const med = arr => { const v = arr.slice().sort((x, y) => x - y); return v[Math.floor(v.length / 2)]; };
            centre = { lat: med(pts.map(p => p[0])), lon: med(pts.map(p => p[1])) };
        }
    }
    const km = (a, b) => {
        const R = 6371, r = d => d * Math.PI / 180;
        const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lon - a.lon) / 2) ** 2;
        return 2 * R * Math.asin(Math.sqrt(h));
    };
    if (centre && (!gps || km(gps, centre) > 60)) {
        return { lat: centre.lat, lon: centre.lon, source: 'trip', city, label: 'Your trip · ' + city };
    }
    if (gps) return { lat: gps.lat, lon: gps.lon, source: 'gps', city, label: 'Near you' };
    if (centre) return { lat: centre.lat, lon: centre.lon, source: 'trip', city, label: 'Your trip · ' + city };
    // No fix and no trip city: the Lisbon fallback — say so (UX-D-03)
    return { lat: userLat, lon: userLon, source: 'default', city, label: 'Default location' };
}

// UX-D-03: one label + a "Use my location" action for every panel that shows the place
function _s2gPlaceSourceText(pt) {
    if (!pt) return 'Weather';
    return pt.source === 'trip' ? 'Your trip' : pt.source === 'default' ? 'Default location' : 'Near you';
}
function _s2gSyncUseLocation(placeEl, pt, closeFn) {
    if (!placeEl) return;
    let btn = placeEl.parentElement && placeEl.parentElement.querySelector('.v6-use-loc');
    if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'v6-use-loc';
        btn.innerHTML = '<i class="fa-solid fa-location-crosshairs" aria-hidden="true"></i> Use my location';
        btn.addEventListener('click', () => {
            if (typeof closeFn === 'function') closeFn();
            if (typeof handleGpsBadgeClickAction === 'function') handleGpsBadgeClickAction({ stopPropagation() {}, preventDefault() {} });
            if (typeof v6Notify === 'function') v6Notify('info', 'Turning on location…');
        });
        placeEl.insertAdjacentElement('afterend', btn);
    }
    btn.classList.toggle('hidden', !(pt && pt.source === 'default'));
}

let isCameraLocked = false;
let gpsLastKnownDenied = false; // true only after a PERMISSION_DENIED error — enables instant modal-show
let _gpsSyncingInProgress = false; // true while a GPS request is in-flight — prevents duplicate pings
let _gpsSyncTimeoutId     = null;  // handle for the hard-timeout that auto-resolves a stuck "Syncing…" HUD
let currentMapBearingAngle = 0;
let mapTileCleanupTimerId = null;
let hasInitialGpsLockRendered = false;

let leafletMapInstance = null;
let mapMarkersLayerGroup = null;
let userPositionPulseCircle = null;
let userAccuracyRadiusCircle = null;
let activeBaseTileLayer = null;
let proximityRippleMarker  = null;  // divIcon marker that hosts the pink ring animation
let proximityRippleActive  = false; // whether the user is currently within 100 m of a spot

let startY = 0; 
let isPulling = false;
let pullDelta = 0; 

let noteGestureTimerId = null;
let isNoteZoomActive = false;
let noteGestureStartX = 0;
let noteGestureStartY = 0;
let formPriorityState = "Normal";

const ENABLE_MAP_ROTATION = false;

function parseReadableDeviceHardware() {
    const ua = navigator.userAgent;
    let os = "Unknown OS";
    if (/Android/i.test(ua)) os = "Android";
    else if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
    const width = window.screen.width; const height = window.screen.height;
    let modelEstimate = "";
    if (os === "Android") {
        if ((width === 360 && height === 800) || (width === 412 && height === 915)) modelEstimate = " (Likely Samsung S-Series)";
        else if (width === 412 && height === 892) modelEstimate = " (Likely Pixel)";
        else modelEstimate = " Mobile";
    } else if (os === "iOS") {
        if (width === 393 && height === 852) modelEstimate = " (iPhone Pro)";
        else if (width === 430 && height === 932) modelEstimate = " (iPhone Pro Max)";
        else modelEstimate = " Phone";
    }
    return `${os}${modelEstimate}`;
}

function generateAndSaveDeviceId() {
    const newId = "DEV-" + Math.random().toString(36).substring(2, 7).toUpperCase();
    localStorage.setItem('compass_device_id', newId); return newId;
}

// ----------------- NOTES GESTURE ENGINE -----------------
function initializeNoteGestureEngine(clientX, clientY, textContent) {
    if (!textContent || textContent.trim() === "") return;
    killNoteGestureEngine();
    
    noteGestureStartX = clientX;
    noteGestureStartY = clientY;
    
    noteGestureTimerId = setTimeout(() => {
        isNoteZoomActive = true;
        const overlay = document.getElementById('noteExpandedOverlayHUD');
        const overlayCard = document.getElementById('noteExpandedOverlayCard');
        const overlayText = document.getElementById('noteExpandedOverlayText');
        const scrollBox = document.getElementById('noteExpandedOverlayScrollBox');
        
        overlayText.innerText = textContent;
        if(scrollBox) scrollBox.scrollTop = 0;
        
        overlay.classList.remove('hidden');
        if (overlayCard) {
            overlayCard.classList.remove('note-zoom-closing');
            overlayCard.classList.add('note-zoom-active');
        }
        
        if(navigator.vibrate) navigator.vibrate(15);
    }, 500);
}

function handleNoteTouchStartEvent(e, text) {
    // NOTE: Do NOT call e.stopPropagation() here.
    // iOS WebKit needs the touchstart to bubble up to gesture-touch-container so
    // the scroll container can register the touch and initiate a scroll gesture.
    // stopPropagation would silently kill all scroll attempts starting on a note.
    initializeNoteGestureEngine(e.touches[0].clientX, e.touches[0].clientY, text);
}
function handleNoteTouchMoveEvent(e) { evaluateNoteGestureMovement(e.touches[0].clientX, e.touches[0].clientY); }
function handleNoteTouchEndEvent(e) { killNoteGestureEngine(); }

function handleNoteMouseDownEvent(e, text) { e.stopPropagation(); initializeNoteGestureEngine(e.clientX, e.clientY, text); }
function handleNoteMouseMoveEvent(e) { evaluateNoteGestureMovement(e.clientX, e.clientY); }
function handleNoteMouseUpEvent(e) { killNoteGestureEngine(); }

function evaluateNoteGestureMovement(currentX, currentY) {
    if (!noteGestureStartX || isNoteZoomActive) return;
    if (Math.abs(currentX - noteGestureStartX) > 15 || Math.abs(currentY - noteGestureStartY) > 15) killNoteGestureEngine();
}
function killNoteGestureEngine() { if (noteGestureTimerId) { clearTimeout(noteGestureTimerId); noteGestureTimerId = null; } }
function manuallyCloseNoteOverlayHUD() {
    isNoteZoomActive = false;
    const overlay = document.getElementById('noteExpandedOverlayHUD');
    if(overlay) overlay.classList.add('hidden');
}

// ----------------- PULL TO REFRESH -----------------
function setupNativePullToRefreshGestures() {
    const GESTURE_CONTAINER = document.getElementById('gesture-touch-container');
    const PULL_INDICATOR = document.getElementById('pullToRefreshIndicatorHUD');
    if (!GESTURE_CONTAINER) return;

    GESTURE_CONTAINER.addEventListener('touchstart', (e) => {
        if (GESTURE_CONTAINER.scrollTop === 0) { 
            startY = e.touches[0].pageY; 
            isPulling = true; 
            pullDelta = 0; 
        }
    }, { passive: true });

    // UX-E-18 (batch 33, 23 Dec 2026): the indicator says what will happen and stays while the refresh runs.
    // Before: "Refresh..." 11 px #475569 (≈2.3:1) grew to ≤ 50 px, the sync fired at 64 px of finger travel
    // (indicator only ~26 px tall, so it never looked "ready") and it collapsed at release, with no result.
    // Now: "Pull to refresh" → at the threshold (70 px travel = 28 px indicator) "Release to refresh" →
    // released: held open at 40 px with a spinner, "Checking for changes…" until the sync answers (min 500 ms),
    // then "Updated just now" / "You're offline" / "Couldn't refresh" for 1.6 s. Released early: snaps back.
    const PTR_AT = 70;
    const ptrSet = (h, txt, ico) => {
        if (!PULL_INDICATOR) return;
        PULL_INDICATOR.style.height = h + 'px';
        const t = PULL_INDICATOR.querySelector('.v6-ptr-txt'), i = PULL_INDICATOR.querySelector('.v6-ptr-ico');
        if (t && txt != null) t.textContent = txt;
        if (i && ico) i.className = 'v6-ptr-ico fa-solid ' + ico;
    };
    window.s2gPullRefresh = async function () {
        if (!PULL_INDICATOR || PULL_INDICATOR.classList.contains('is-busy')) return;
        PULL_INDICATOR.classList.add('is-busy');
        const t0 = Date.now();
        let txt = 'Updated just now', ico = 'fa-check';
        if (navigator.onLine === false) { txt = "You're offline"; ico = 'fa-cloud'; ptrSet(40, txt, ico); }
        else {
            ptrSet(40, 'Checking for changes…', 'fa-arrows-rotate v6-spin');
            let res = null;
            try { res = (typeof window.s2gRunSync === 'function') ? await window.s2gRunSync({ source: 'pull' }) : await syncData(true); } catch (_) { res = null; }
            await new Promise(r => setTimeout(r, Math.max(0, 500 - (Date.now() - t0))));
            if (res === undefined && window.s2gLastSync && Date.now() - (window.s2gLastSync.at || 0) < 6000 && window.s2gLastSync.state !== 'failed') { /* pulled again within 5 s: already up to date */ }
            else if (!res || !res.ok) { txt = "Couldn't refresh"; ico = 'fa-triangle-exclamation'; }
            ptrSet(40, txt, ico);
        }
        setTimeout(() => { PULL_INDICATOR.classList.remove('is-busy'); ptrSet(0, 'Pull to refresh', 'fa-arrow-down'); }, 1600);
    };

    GESTURE_CONTAINER.addEventListener('touchmove', (e) => {
        if (!isPulling) return;
        const currentY = e.touches[0].pageY; 
        pullDelta = currentY - startY; 
        if (PULL_INDICATOR && PULL_INDICATOR.classList.contains('is-busy')) return;
        if (pullDelta > 0) { 
            const heightBound = Math.min(pullDelta * 0.4, 50); 
            const ready = pullDelta >= PTR_AT;
            ptrSet(heightBound, ready ? 'Release to refresh' : 'Pull to refresh', ready ? 'fa-arrow-rotate-right' : 'fa-arrow-down');
        }
    }, { passive: true });

    GESTURE_CONTAINER.addEventListener('touchend', () => {
        if (!isPulling) return; 
        isPulling = false;
        if (PULL_INDICATOR && PULL_INDICATOR.classList.contains('is-busy')) { pullDelta = 0; return; }
        // UX-A-05 (batch 14, 21 Dec 2026): pull-to-refresh goes through the same runSync as "Sync now".
        // UX-E-18 (batch 33): threshold 70 px (matches "Release to refresh"); the indicator is held until the answer.
        if (pullDelta >= PTR_AT && GESTURE_CONTAINER.scrollTop <= 0) window.s2gPullRefresh();
        else ptrSet(0, 'Pull to refresh', 'fa-arrow-down');
        pullDelta = 0; 
    }, { passive: true });

    GESTURE_CONTAINER.addEventListener('touchcancel', () => {
        if (!isPulling) return; 
        isPulling = false;
        if (PULL_INDICATOR && !PULL_INDICATOR.classList.contains('is-busy')) ptrSet(0, 'Pull to refresh', 'fa-arrow-down');
        pullDelta = 0; 
    }, { passive: true });
}

// ----------------- AUTH & SYNC -----------------
/** Shared helper — renders a users array into both dropdowns at once */
function _fillUserDropdowns(users) {
    // UX-A-07 (batch 55, 24 Dec 2026): the hidden selects hold only this phone's profiles (before: every server name
    // was in the DOM). registeredUsersList keeps the full list in memory for duplicate checks only.
    users = s2gDeviceProfiles();
    const optionsHTML = '<option value="">Choose your profile</option>'   /* UX-0-12 (batch 35): was "Select User" */
        + users.map(u => `<option value="${u}">${u}</option>`).join('');
    const loginDrop   = document.getElementById('user-dropdown-select');
    const settingsDrop = document.getElementById('settingsSwitchUserDropdown');
    if (loginDrop)    loginDrop.innerHTML    = optionsHTML;
    if (settingsDrop) {
        settingsDrop.innerHTML = optionsHTML;
        if (currentUser) settingsDrop.value = currentUser;
    }
}

async function populateUserDropdown() {
    // ── Step 1: instant synchronous paint from localStorage cache ──────────
    // This runs before the async fetch, so the settings dropdown is never
    // empty even if the user opens it the millisecond after app load.
    const cachedUsers = JSON.parse(localStorage.getItem('compass_registered_users') || '[]');
    if (cachedUsers.length > 0) {
        registeredUsersList = cachedUsers;
        _fillUserDropdowns(cachedUsers);
    }

    // ── Step 2: background fetch to refresh the list from the server ────────
    // UX-A-21 (batch 13, 21 Dec 2026): the landing shows this state (skeleton rows while loading
    // with no cache, an inline message + Try again when it fails). Before: nothing while loading,
    // and on failure a bare create form.
    window._s2gUsersLoad = 'loading';
    if (typeof window.v6RenderLanding === 'function') window.v6RenderLanding();
    // UX-A-07 (batch 57, 24 Dec 2026): when the Sheet runs the batch 57 script, the full name list is not downloaded
    // any more; typed names are checked one at a time (s2gCheckUser, also while typing a new name). One cheap probe
    // with a name this phone already knows tells the versions apart. Old script → get_users as before.
    try {
        let probe = null;
        if (window.s2gServerV() < 57) {
            let known = ''; try { known = currentUser || (s2gDeviceProfiles()[0] || ''); } catch (_) {}
            probe = await s2gCheckUser(known || 'check');
        }
        if (window.s2gServerV() >= 57 || (probe && probe.via === 'check_user')) {
            window._s2gUsersLoad = 'ok';
            if (typeof window.v6RenderLanding === 'function') window.v6RenderLanding();
            return;
        }
    } catch (_) {}
    try {
        const response = await fetch(`${BACKEND_URL}?action=get_users`);
        if (!response.ok) throw new Error('Failed to reach server');
        const freshUsers = await response.json();

        registeredUsersList = freshUsers;
        localStorage.setItem('compass_registered_users', JSON.stringify(freshUsers));
        window._s2gUsersLoad = 'ok';
        _fillUserDropdowns(freshUsers); // silently update both dropdowns
    } catch (err) {
        console.error('Failed to load users:', err);
        window._s2gUsersLoad = 'error';
        if (typeof window.v6RenderLanding === 'function') window.v6RenderLanding();
        // If we had nothing from cache either, show the error state
        if (cachedUsers.length === 0) {
            const select = document.getElementById('user-dropdown-select');
            if (select) select.innerHTML = '<option value="">Couldn\'t load profiles. Check your connection, then reopen.</option>';   // UX-0-12 (batch 35): was "Server Error" (what happened + what to do)
        }
        // Settings dropdown keeps whatever cache populated — still usable
    }
}

// UX-A-21 (batch 13, 21 Dec 2026): one request at a time. Before: no busy state or in-flight guard,
// so a double tap (or Enter + tap) on "Create profile" sent register_new_user twice.
// Now: the first tap disables the button and the name field and shows "Creating…" with a spinner;
// later taps and Enter are ignored until it finishes; on a thrown error the button comes back with
// the name kept.
let _s2gLoginBusy = false;

// UX-A-21 (batch 23, 22 Dec 2026): names need 2 user-perceived characters (was 3, counted in UTF-16 units, so
// "Al" was refused and an emoji counted as 2). Trimmed first; Intl.Segmenter counts graphemes where available.
const S2G_MIN_NAME = 2;
function s2gNameLength(v) {
    const t = String(v || '').trim();
    if (!t) return 0;
    try { if (typeof Intl !== 'undefined' && Intl.Segmenter) return Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(t)).length; } catch (_) {}
    return Array.from(t).length;
}

// UX-A-21 (batch 23, 22 Dec 2026): a profile created offline is queued on this phone and sent once when the
// phone is back online. Before: register_new_user was attempted once, and if it failed the profile stayed on
// this phone forever with a warning toast. Now: queue in localStorage 's2g_pending_profile'
// ({ name, at, attempted, status: 'pending' | 'sending' | 'conflict' }); on 'online' and at launch we first
// read get_users: if someone else now has the name we never send (no merge, no overwrite) and ask for a new
// name; otherwise one register_new_user is sent (in-flight guard + 'sending' state), the queue is cleared and
// "Profile synced" is shown. Trip changes of a waiting profile wait too (itin_tab_v6.js syncV6).
const S2G_PENDING_PROFILE_KEY = 's2g_pending_profile';
function _s2gPendingProfile() { try { return JSON.parse(localStorage.getItem(S2G_PENDING_PROFILE_KEY) || 'null'); } catch (_) { return null; } }
function _s2gSetPendingProfile(q) { try { if (q) localStorage.setItem(S2G_PENDING_PROFILE_KEY, JSON.stringify(q)); else localStorage.removeItem(S2G_PENDING_PROFILE_KEY); } catch (_) {} _s2gProfileStatusChanged(); }
function _s2gProfileStatusChanged() { if (typeof window.v6RefreshAvatar === 'function') { try { window.v6RefreshAvatar(); } catch (_) {} } }
/** True while this profile name only exists on this phone (waiting to sync, or waiting for a new name). */
window.s2gProfileWaiting = function (name) {
    const q = _s2gPendingProfile();
    return !!(q && (!name || String(q.name).toLowerCase() === String(name).toLowerCase()));
};
/** Short status for the account hub, '' when nothing is waiting. */
window.s2gProfileStatusText = function () {
    const q = _s2gPendingProfile();
    if (!q) return '';
    if (q.status === 'conflict') return 'Profile not online yet · pick a new name';
    if (q.status === 'sending') return 'Profile saved on this phone · syncing';
    return 'Saved on this phone · will sync when online';
};
let _s2gProfileFlushBusy = false;
async function s2gFlushPendingProfile() {
    const q = _s2gPendingProfile();
    if (!q || !q.name || _s2gProfileFlushBusy || navigator.onLine === false) return;
    if (q.status === 'conflict') { _s2gAskNewProfileName(q); return; }
    _s2gProfileFlushBusy = true;
    try {
        // UX-A-07 / UX-A-21 (batch 57, 24 Dec 2026): ask about this one name (check_user); get_users only when the old
        // script is deployed. If the name exists and this phone's queue marker says we already tried to send it
        // (attempted / sending), it is ours: the earlier send reached the sheet. Otherwise someone else took it.
        let taken;
        const c = await s2gCheckUser(q.name);
        if (c && (c.state === 'offline' || c.state === 'error')) { console.warn('[profile] still offline, keeping the queue'); return; }
        if (c) taken = c.state === 'found';
        else {
            let list;
            try {
                const r = await fetch(`${BACKEND_URL}?action=get_users`);
                if (!r.ok) throw new Error('get_users ' + r.status);
                list = await r.json();
            } catch (e) { console.warn('[profile] still offline, keeping the queue', e); return; }
            if (!Array.isArray(list)) return;
            registeredUsersList = list.slice();
            try { localStorage.setItem('compass_registered_users', JSON.stringify(registeredUsersList)); } catch (_) {}
            taken = list.some(u => String(u).toLowerCase() === String(q.name).toLowerCase());
        }
        if (taken) {
            if (q.attempted || q.status === 'sending') {
                // our earlier send (made while the connection was failing) reached the sheet after all
                _s2gSetPendingProfile(null);
                if (typeof window.v6Notify === 'function') v6Notify('confirm', 'Profile synced');   // UX-0-15 (batch 49): via v6Notify
                if (typeof window.v6FlushItinSync === 'function') window.v6FlushItinSync();
                return;
            }
            // someone else created this name while we were offline: never send, never merge
            const c = { ...q, status: 'conflict' };
            _s2gSetPendingProfile(c);
            _s2gAskNewProfileName(c);
            return;
        }
        _s2gSetPendingProfile({ ...q, status: 'sending' });
        try {
            await fetch(BACKEND_URL, { method: 'POST', mode: 'cors', body: JSON.stringify({ action: 'register_new_user', new_name: q.name }) });
        } catch (e) {
            console.warn('[profile] send failed, will retry', e);
            _s2gSetPendingProfile({ ...q, status: 'pending', attempted: true });
            return;
        }
        if (!registeredUsersList.some(u => String(u).toLowerCase() === String(q.name).toLowerCase())) registeredUsersList.push(q.name);
        try { localStorage.setItem('compass_registered_users', JSON.stringify(registeredUsersList)); } catch (_) {}
        _s2gSetPendingProfile(null);
        if (typeof _fillUserDropdowns === 'function') _fillUserDropdowns(registeredUsersList);
        if (typeof window.v6Notify === 'function') v6Notify('confirm', 'Profile synced');   // UX-0-15 (batch 49): via v6Notify
        if (typeof window.v6FlushItinSync === 'function') window.v6FlushItinSync();
    } finally { _s2gProfileFlushBusy = false; }
}
window.s2gFlushPendingProfile = s2gFlushPendingProfile;
window.addEventListener('online', () => { setTimeout(s2gFlushPendingProfile, 400); });
window.addEventListener('load', () => { setTimeout(s2gFlushPendingProfile, 2500); });

/** The name was taken by someone else while offline: ask for a new one (a .v6-sheet, so Back/Escape/focus work). */
function _s2gAskNewProfileName(q) {
    if (document.getElementById('s2gProfileRename')) { document.getElementById('s2gProfileRename').classList.add('is-open'); document.getElementById('s2gProfileRenameOv').classList.add('is-open'); return; }
    const esc = t => String(t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
    const ov = document.createElement('div'); ov.id = 's2gProfileRenameOv'; ov.className = 'v6-sheet-overlay is-open';
    const sh = document.createElement('div'); sh.id = 's2gProfileRename'; sh.className = 'v6-sheet is-open';
    sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); sh.setAttribute('aria-labelledby', 's2gPrTitle');
    sh.innerHTML = `<div class="v6-sheet-handle" aria-hidden="true"></div>
        <div class="v6-sheet-head">
          <h2 id="s2gPrTitle" class="v6-sheet-title">Pick a new profile name</h2>
          <button type="button" class="v6-sheet-close" aria-label="Close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
        </div>
        <div style="padding:4px 20px 24px">
          <p class="v6-landing-help" style="font-size:14px;line-height:1.45;color:var(--v6-text-2);margin:0 0 12px">Someone else created a profile called “${esc(q.name)}” while you were offline. Your trips are safe on this phone. Choose another name to put your profile online.</p>
          <input type="text" id="s2gPrInput" class="v6-input" aria-label="New profile name" maxlength="30" autocomplete="off" aria-describedby="s2gPrMsg">
          <div id="s2gPrMsg" class="v6-field-msg v6-warn hidden" role="status"></div>
          <div style="display:flex;gap:8px;margin-top:14px">
            <button type="button" id="s2gPrLater" class="v6-btn v6-btn-ghost" style="flex:1">Later</button>
            <button type="button" id="s2gPrSave" class="v6-btn v6-btn-primary" style="flex:1">Use this name</button>
          </div>
        </div>`;
    document.body.appendChild(ov); document.body.appendChild(sh);
    const close = () => { sh.classList.remove('is-open'); ov.classList.remove('is-open'); };
    ov.addEventListener('click', close);
    sh.querySelector('.v6-sheet-close').addEventListener('click', close);
    sh.querySelector('#s2gPrLater').addEventListener('click', close);
    const inp = sh.querySelector('#s2gPrInput'), msg = sh.querySelector('#s2gPrMsg');
    const say = t => { msg.textContent = t; msg.classList.toggle('hidden', !t); };
    sh.querySelector('#s2gPrSave').addEventListener('click', () => {
        const nm = inp.value.trim();
        if (s2gNameLength(nm) < S2G_MIN_NAME) { say('Use at least 2 characters'); inp.focus(); return; }
        if (registeredUsersList.some(u => String(u).toLowerCase() === nm.toLowerCase())) { say('That name is taken too. Try another.'); inp.focus(); return; }
        _s2gRenameLocalProfile(q.name, nm);
        _s2gSetPendingProfile({ name: nm, at: Date.now(), attempted: false, status: 'pending' });
        close();
        s2gFlushPendingProfile();
    });
    setTimeout(() => inp.focus(), 60);
}
/** Move this phone's profile (and its per-profile keys) to a new name. Local only; the sheet hasn't got the old name. */
function _s2gRenameLocalProfile(oldName, newName) {
    const slug = n => String(n || '').trim().toLowerCase().replace(/\s+/g, '_');
    ['compass_itins_', 'compass_itin_sync_', 'v6_itin_pending_'].forEach(pre => {
        const v = localStorage.getItem(pre + slug(oldName));
        if (v != null && slug(oldName) !== slug(newName)) { localStorage.setItem(pre + slug(newName), v); localStorage.removeItem(pre + slug(oldName)); }
    });
    s2gRememberDeviceProfile(newName, oldName);   // UX-A-07 (batch 55)
    if (window.s2gMetrics) s2gMetrics.move(oldName, newName);   // UX-0-19 (batch 55)
    if (String(currentUser || '').toLowerCase() === String(oldName).toLowerCase()) {
        currentUser = newName; localStorage.setItem('compass_user', newName);
        if (typeof window.v6RefreshAvatar === 'function') { try { window.v6RefreshAvatar(); } catch (_) {} }
    }
}

function _s2gSetCreateBusy(busy) {
    const btn = document.getElementById('beginSessionBtn');
    const inp = document.getElementById('customUsernameInput');
    if (inp) inp.disabled = busy;
    if (!btn) return;
    btn.setAttribute('aria-busy', busy ? 'true' : 'false');
    if (busy) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin" aria-hidden="true"></i> Creating…';
    } else {
        btn.textContent = 'Create profile';
        if (typeof validateLandingRegisterInput === 'function') validateLandingRegisterInput();
    }
}
async function handleInitialLoginSubmit() {
    if (_s2gLoginBusy) return;
    _s2gLoginBusy = true;
    try { await _s2gHandleInitialLoginSubmit(); }
    catch (e) {
        console.error('[landing] submit failed', e);
        _s2gSetCreateBusy(false);
        if (typeof v6Notify === 'function') v6Notify('warn', 'Couldn\u2019t create your profile. Check your connection and try again.', { ms: 0 });
    }
    finally { _s2gLoginBusy = false; }
}
async function _s2gHandleInitialLoginSubmit() {
    const dropdown    = document.getElementById('user-dropdown-select');
    const newNameInput = document.getElementById('customUsernameInput');
    const newName     = newNameInput ? newNameInput.value.trim() : '';
    const dropdownVal = dropdown ? dropdown.value.trim() : '';

    let selectedUser = '';

    if (s2gNameLength(newName) >= S2G_MIN_NAME) {   // UX-A-21 (batch 23): was newName.length >= 3
        // ── NEW REGISTRATION PATH ──────────────────────────────────────────
        // Defensive duplicate guard (validation UI should have caught this already)
        const isDup = registeredUsersList.some(u => u.toLowerCase() === newName.toLowerCase());
        if (isDup) return;

        _s2gSetCreateBusy(true);
        // UX-A-07 (batch 57, 24 Dec 2026): the batch 57 script doesn't send the name list any more, so the name is
        // checked on its own right before it is created (register_new_user would otherwise silently reuse it).
        if (navigator.onLine !== false && window.s2gServerV() >= 57) {
            const c = await s2gCheckUser(newName);
            if (c && c.state === 'found') {
                if (!registeredUsersList.some(u => String(u).toLowerCase() === c.name.toLowerCase())) registeredUsersList.push(c.name);
                _s2gSetCreateBusy(false);
                validateLandingRegisterInput();
                return;
            }
        }
        let _regFailed = false, _attempted = false;
        if (navigator.onLine === false) {
            _regFailed = true;   // UX-A-21 (batch 23): offline → queue, don't try
        } else {
            try {
                _attempted = true;
                await fetch(BACKEND_URL, {
                    method: 'POST',
                    mode:   'cors',
                    body: JSON.stringify({ action: 'register_new_user', new_name: newName })
                });
                // Keep in-memory and localStorage cache accurate for the rest of the session
                registeredUsersList.push(newName);
                localStorage.setItem('compass_registered_users', JSON.stringify(registeredUsersList));
            } catch (err) {
                console.error('Failed to register new user on server:', err);
                // Continue anyway — user still gets a local session
                _regFailed = true;
            }
        }
        // UX-A-21 (batch 23, 22 Dec 2026): queue it and say so in the trips' wording. Before (batch 13): a sticky
        // "isn't online yet" warning and no retry.
        if (_regFailed) {
            _s2gSetPendingProfile({ name: newName, at: Date.now(), attempted: _attempted, status: 'pending' });
            if (typeof v6Notify === 'function') setTimeout(() => v6Notify('warn', 'Saved on this phone · will sync when online', { ms: 6000 }), 800);
        }
        selectedUser = newName;

        // New users have no cloud itineraries — mark sync as done immediately
        // so the empty state shows the "create first itinerary" UI right away
        // without a "fetching..." loading phase.
        const _newUserSyncKey = `compass_itin_sync_${selectedUser.trim().toLowerCase().replace(/\s+/g, '_')}`;
        localStorage.setItem(_newUserSyncKey, JSON.stringify({ status: 'done', ts: Date.now() }));
        // UX-A-32 (batch 48, 24 Dec 2026): a brand-new profile gets the first-run card even though the shared library
        // already has spots (before: the card showed only when there were 0 spots, so a new profile never saw it).
        if (typeof window.s2gFirstRunMarkNew === 'function') { try { window.s2gFirstRunMarkNew(selectedUser); } catch (_) {} }

    } else if (dropdownVal !== '') {
        // ── EXISTING USER PATH ─────────────────────────────────────────────
        selectedUser = dropdownVal;

        // Pre-mark itinerary sync as in-progress so that if the user reaches
        // the Itinerary tab before the background fetch completes, they see
        // "Fetching saved data..." rather than the "create first" empty state.
        // Only set if not already tracked (avoid overwriting a recent 'done' state
        // which would indicate the user has a local cache that's already current).
        const _existSyncKey = `compass_itin_sync_${selectedUser.trim().toLowerCase().replace(/\s+/g, '_')}`;
        const _existSyncRaw = localStorage.getItem(_existSyncKey);
        if (!_existSyncRaw) {
            localStorage.setItem(_existSyncKey, JSON.stringify({ status: 'syncing', ts: Date.now() }));
        }

    } else {
        // Nothing valid selected — button should be disabled so we never reach here
        return;
    }

    localStorage.setItem('compass_user', selectedUser);
    currentUser = selectedUser;
    s2gRememberDeviceProfile(selectedUser);   // UX-A-07 (batch 55): listed on this phone's landing from now on
    document.getElementById('userModal').classList.add('hidden');
    initializeSessionDashboard();
}

// ─── LANDING PAGE VALIDATION ───────────────────────────────────────────────────

// Called by the "Or Register New" input field on every keystroke.
function validateLandingRegisterInput() {
    const input        = document.getElementById('customUsernameInput');
    const minCharWarn  = document.getElementById('landingRegisterMinCharWarning');
    const nameTakenWarn = document.getElementById('landingRegisterNameTakenWarning');
    const beginBtn     = document.getElementById('beginSessionBtn');
    const dropdown     = document.getElementById('user-dropdown-select');
    if (!input || !minCharWarn || !nameTakenWarn || !beginBtn) return;

    const val = input.value.trim();

    // Reset dropdown whenever the user is typing a new name
    if (val.length > 0 && dropdown) dropdown.value = '';

    if (val.length === 0) {
        // Input cleared — re-evaluate based on dropdown alone
        minCharWarn.classList.add('hidden');
        nameTakenWarn.classList.add('hidden');
        const hasDropdown = dropdown && dropdown.value.trim() !== '';
        _setBeginBtnState(beginBtn, hasDropdown);
        return;
    }

    if (s2gNameLength(val) < S2G_MIN_NAME) {   // UX-A-21 (batch 23): was val.length < 3
        minCharWarn.classList.remove('hidden');
        nameTakenWarn.classList.add('hidden');
        _setBeginBtnState(beginBtn, false);
        return;
    }

    minCharWarn.classList.add('hidden');
    const nameTaken = registeredUsersList.find(u => String(u).trim().toLowerCase() === val.toLowerCase());
    if (nameTaken) {
        // UX-A-07 (batch 55): the typed name doubles as the lookup: "Sign in as Maya" (only the typed match is shown)
        const sb = document.getElementById('landingTakenSignIn');
        if (sb) { sb.dataset.name = nameTaken; sb.textContent = `Sign in as ${nameTaken}`; }
        nameTakenWarn.classList.remove('hidden');
        _setBeginBtnState(beginBtn, false);
    } else {
        nameTakenWarn.classList.add('hidden');
        _setBeginBtnState(beginBtn, true);
        // UX-A-07 (batch 57, 24 Dec 2026): with the batch 57 script the list isn't downloaded, so check this one name
        // after a short pause in typing; a hit is kept in memory only and shows the same "Sign in as …" message.
        if (window.s2gServerV() >= 57 && navigator.onLine !== false) {
            clearTimeout(validateLandingRegisterInput._t);
            validateLandingRegisterInput._t = setTimeout(async () => {
                const c = await s2gCheckUser(val);
                if (c && c.state === 'found' && input.value.trim() === val) {
                    if (!registeredUsersList.some(u => String(u).toLowerCase() === c.name.toLowerCase())) registeredUsersList.push(c.name);
                    validateLandingRegisterInput();
                }
            }, 450);
        }
    }
}

// Called when the dropdown selection changes.
function handleLandingDropdownChange() {
    const dropdown     = document.getElementById('user-dropdown-select');
    const newNameInput = document.getElementById('customUsernameInput');
    const minCharWarn  = document.getElementById('landingRegisterMinCharWarning');
    const nameTakenWarn = document.getElementById('landingRegisterNameTakenWarning');
    const beginBtn     = document.getElementById('beginSessionBtn');
    if (!dropdown || !beginBtn) return;

    // Selecting an existing user clears the new-name field and all warnings
    if (newNameInput) newNameInput.value = '';
    if (minCharWarn)  minCharWarn.classList.add('hidden');
    if (nameTakenWarn) nameTakenWarn.classList.add('hidden');

    _setBeginBtnState(beginBtn, dropdown.value.trim() !== '');
}

// Resets the entire user modal form to its initial empty/disabled state.
// Called whenever the modal is shown (logout, first load).
function resetUserModalForm() {
    const input        = document.getElementById('customUsernameInput');
    const dropdown     = document.getElementById('user-dropdown-select');
    const minCharWarn  = document.getElementById('landingRegisterMinCharWarning');
    const nameTakenWarn = document.getElementById('landingRegisterNameTakenWarning');
    const beginBtn     = document.getElementById('beginSessionBtn');
    if (input)        input.value = '';
    if (dropdown)     dropdown.value = '';
    if (minCharWarn)  minCharWarn.classList.add('hidden');
    if (nameTakenWarn) nameTakenWarn.classList.add('hidden');
    if (beginBtn)     { beginBtn.textContent = 'Create profile'; beginBtn.removeAttribute('aria-busy'); _setBeginBtnState(beginBtn, false); }   // UX-A-21 (batch 13)
    if (input)        input.disabled = false;
    const off = document.getElementById('landingOfflineNote');
    if (off) off.classList.toggle('hidden', navigator.onLine !== false);
}

// Small helper — sets the Begin button's enabled/disabled visual state.
function _setBeginBtnState(btn, enabled) {
    btn.disabled = !enabled;
    if (enabled) {
        btn.classList.remove('opacity-40', 'cursor-not-allowed');
    } else {
        btn.classList.add('opacity-40', 'cursor-not-allowed');
    }
}

function initializeSessionDashboard() {
    // UX-A-05 (batch 14): boot sync is ambient (avatar ring only); a toast appears only if it fails.
    if (typeof window.s2gRunSync === 'function') window.s2gRunSync({ source: 'boot' }); else syncData(true);
    updateNetworkStatusHUD();
    updateUserGreetingCapsule();
    // Start the HUD cycle slot — will snap to GPS row immediately if GPS is not yet active
    _hudStartCycle();
    // Load per-user Smart Search state (filters, query cache, active filter)
    if (typeof initSmartSearch === 'function') initSmartSearch();
}

async function syncData(isManualForce) {
    const syncText = document.getElementById('syncText');
    const syncIconFrame = document.getElementById('syncButtonIconFrame');
    const PULL_INDICATOR = document.getElementById('pullToRefreshIndicatorHUD');
    
    if (PULL_INDICATOR && !PULL_INDICATOR.classList.contains('is-busy')) PULL_INDICATOR.style.height = '0px';   // UX-E-18 (batch 33): a pull holds it open

    if (syncText && isManualForce) syncText.innerText = "Checking…";   // UX-A-14 (batch 24, 23 Dec 2026): was "Checking cloud..."
    if (syncIconFrame && isManualForce) syncIconFrame.classList.add('animate-spin');
    if (isManualForce) hudCycleLockForSync();
    // UX-E-17 (17 Dec 2026): remember how the last load went, so an empty Saved Spots tab can
    // say "loading", "no spots yet" or "couldn't load" instead of spinning forever.
    window.s2gSpotsSync = { state: 'loading', at: Date.now() };
    // UX-A-05 (batch 14, 21 Dec 2026): syncData now returns what happened, so every entry point can say it:
    // { ok, offline, error, count, prevCount }. Before: nothing was returned and a JSON reply that was not a
    // list (e.g. an Apps Script error object) still led to "Synced · N spots".
    const _result = { ok: false, offline: false, error: '', count: 0, prevCount: (travelSpots || []).length };
    
    try {
        const response = await fetch(API_URL);
        let cloudData = null;
        try { cloudData = await response.json(); } catch (_) { _result.error = 'bad_reply'; }
        if (!Array.isArray(cloudData) && !_result.error) _result.error = (cloudData && cloudData.error) ? 'server' : 'bad_reply';
        if(Array.isArray(cloudData)) {
            _result.ok = true; _result.count = cloudData.length;
            window.s2gSpotsSync = { state: 'ok', at: Date.now() };
            try { localStorage.setItem('s2g_last_sync_at', String(Date.now())); } catch (_) {}   // UX-A-04: "Up to date · 14:32"
            travelSpots = (typeof _s2gApplySpotQueue === 'function') ? _s2gApplySpotQueue(cloudData) : cloudData;   // UX-E-01 (batch 33): keep queued star/visited changes
            if (typeof _s2gApplyAddQueue === 'function') travelSpots = _s2gApplyAddQueue(travelSpots);   // UX-E-29 (batch 42): adds not sent yet stay listed
            if (typeof _s2gApplyEditQueue === 'function') travelSpots = _s2gApplyEditQueue(travelSpots);   // UX-E-28 (batch 56): removed spots stay hidden, waiting edits stay
            if (typeof window.s2gFlushSpotEdits === 'function' && localStorage.getItem('s2g_spot_edits')) setTimeout(() => window.s2gFlushSpotEdits(), 0);   // UX-E-28: try waiting edits again
            localStorage.setItem('compass_cache', JSON.stringify(travelSpots));
            // Start geocoding city centres for spots with missing coordinates as early
            // as possible — before the user navigates to the map tab.  The guard handles
            // the case where map.js hasn't defined the function yet (shouldn't happen in
            // normal page load order, but safe to check).
            if (typeof prefetchMissingCityCenters === 'function') prefetchMissingCityCenters();
            calculateSmartCityDefaultFilters();
            renderList(); 
            
            // Only recalculate the viewport if the user has no saved position from a prior
            // session. Returning users already have the map at the right spot; calling
            // setView({ reset: true }) again causes an unnecessary black-screen flash.
            if (typeof triggerOptimalLandingViewportRecalculation === 'function') {
                const hasSavedPosition = localStorage.getItem('compass_map_state_lat')
                                      && localStorage.getItem('compass_map_state_lng');
                if (!hasSavedPosition) triggerOptimalLandingViewportRecalculation();
            }
            if (typeof plotDynamicMarkersOnCanvasMap === 'function') {
                plotDynamicMarkersOnCanvasMap();
            }
            if (typeof buildItinerarySubMenuChecklist === 'function') {
                buildItinerarySubMenuChecklist();
            }
            if (typeof loadUserItineraries === 'function') {
                await loadUserItineraries();
            }
            
            updateNetworkStatusHUD();

            if (typeof initTasksBadge === 'function') initTasksBadge();

            if (typeof prefetchBordersCountryTilesMapEngine === 'function') {
                prefetchBordersCountryTilesMapEngine();
            }
        }
        else window.s2gSpotsSync = { state: 'failed', at: Date.now() };
    } catch (e) {
        window.s2gSpotsSync = { state: 'failed', at: Date.now() };
        _result.offline = true; _result.error = 'network';
        if(syncText) syncText.innerText = "Offline";   // UX-A-14 (batch 24): was "Offline Mode"
    } finally {
        if (window.s2gSpotsSync && window.s2gSpotsSync.state !== 'ok' && !(travelSpots && travelSpots.length) && typeof renderList === 'function') {
            try { renderList(); } catch (_) {}
        }
        if (syncIconFrame) {
            setTimeout(() => { syncIconFrame.classList.remove('animate-spin'); }, 400);
        }
        hudCycleUnlockAfterSync();
    }
    return _result;
}

async function updateCloudAction(rowId, action, value) {
    // NOTE: spot name is intentionally NOT taken as a parameter — embedding
    // spot_name in inline onclick strings breaks on any name containing a
    // single-quote (e.g. "Jim's Bar"). We look it up from travelSpots instead.
    // UX-E-05 (batch 21, 21 Dec 2026): a just-saved spot has no sheet id until the sync; don't send a change for it.
    if (/^pending-/.test(String(rowId))) { if (typeof window.v6Notify === 'function') window.v6Notify('info', 'Still syncing this spot. Try again in a moment.', { ms: 3000 }); return; }
    const target = travelSpots.find(s => s.rowid === rowId);
    const resolvedSpotName = target ? (target.spot_name || '') : '';

    if (target) {
        // Decision B (batch 34, 23 Dec 2026): remember the last confirmed value so "Undo change" can put it back.
        const _confirmed = action === 'update_status' ? target.status : (action === 'toggle_priority' ? target.priority : undefined);
        if (action === 'update_status') target.status = value;
        if (action === 'toggle_priority') target.priority = value;
        _s2gSpotQueuePut({ rowId, action, value, spot: resolvedSpotName, prev: _confirmed });   // UX-E-01 (batch 33): queued before the row repaints, so it shows "Syncing"

        // Use the animated renderer so cards glide to their new sorted positions
        // instead of snapping instantly.  Falls back to a plain renderList() when
        // the list panel is not active (animation would have no visible effect).
        if (activeTabID === 'list') {
            renderListAnimated(rowId, action, value);
        } else {
            renderList();
        }
        // UX-E-37 (batch 51, 24 Dec 2026): a tap on a Saved spots row patches that row (spots_v6.js) and the map pins and
        // trip view repaint after the 180 ms pop, so the tap is acknowledged in the same frame. Before: both ran here,
        // in the tap handler, together with a full list rebuild (~115–125 ms of script before the first paint).
        const _later = function () {
            if (typeof plotDynamicMarkersOnCanvasMap === 'function') plotDynamicMarkersOnCanvasMap();
            if (typeof renderItineraryMasterDashboardWorkspace === 'function') renderItineraryMasterDashboardWorkspace();
        };
        if (window.__v6RowPatch != null) setTimeout(_later, 600); else _later();
    }
    if (typeof silentPassiveHardwareLocationPingRefresh === 'function') silentPassiveHardwareLocationPingRefresh();
    // UX-E-01 (batch 33, 23 Dec 2026): honest star / visited writes.
    // Before: a no-cors POST with an empty catch; offline or failed looked exactly like success, and the
    // local cache (compass_cache) only learned the change on the next full sync, so an offline reload
    // reverted it. Now: the change is written to compass_cache and to a pending queue (s2g_spot_writes,
    // one entry per spot + action, last wins) in the same tick; the POST is cors so the script's
    // {result} can be read; the row shows "Syncing" → clears when sent, "Will sync when online" offline,
    // "Not saved" + a Retry message on failure; the queue is retried on `online` and on return to the app.
    try { localStorage.setItem('compass_cache', JSON.stringify(travelSpots)); } catch (_) {}
    if (!target) _s2gSpotQueuePut({ rowId, action, value, spot: resolvedSpotName });
    return _s2gSpotWriteSend(_s2gSpotKey(rowId, action));
}

// ── UX-E-01 (batch 33, 23 Dec 2026): pending queue for star / visited writes ──
const _S2G_SPOT_Q = 's2g_spot_writes';
const _s2gSpotKey = (rowId, action) => String(rowId) + '|' + action;
const _s2gSpotInFlight = new Map();   // key → value being sent
function _s2gSpotQueue() { try { return JSON.parse(localStorage.getItem(_S2G_SPOT_Q) || '{}') || {}; } catch (_) { return {}; } }
function _s2gSpotQueueSave(q) { try { if (Object.keys(q).length) localStorage.setItem(_S2G_SPOT_Q, JSON.stringify(q)); else localStorage.removeItem(_S2G_SPOT_Q); } catch (_) {} }
function _s2gSpotQueuePut(e) {
    const q = _s2gSpotQueue(); const k = _s2gSpotKey(e.rowId, e.action);
    // Decision B (batch 34): still one entry per spot + action (last value wins), but `prev` keeps the value the
    // server last confirmed (from the first unsent change), not the previous unsent one.
    const prev = (q[k] && 'prev' in q[k]) ? q[k].prev : e.prev;
    // UX-E-01 (batch 57, 24 Dec 2026): each queued value gets its own client id; the reply must echo it (I-13)
    q[k] = Object.assign({}, e, { prev, cid: window.s2gNewClientId('w'), ts: Date.now(), state: navigator.onLine === false ? 'offline' : 'sending' });
    _s2gSpotQueueSave(q);
    if (typeof window.s2gUndoNoteSync === 'function') window.s2gUndoNoteSync();   // UX-0-07 (batch 52): offline undo wording
}
// Decision B (batch 34, 23 Dec 2026; relates to UX-E-01): "Undo change" next to Retry.
// Before: a failed star / visited change could only be retried (it stays, marked "Not saved", and retries on
// online / foreground / launch / before sync). Now also: Undo change puts that spot back to the last confirmed
// value, removes its queue entry(ies) and says "Change undone". Nothing is sent to the server.
window.s2gUndoSpotWrite = function (rowId, action) {
    const q = _s2gSpotQueue(); const keys = Object.keys(q).filter(k => k.split('|')[0] === String(rowId) && (!action || q[k].action === action) && q[k].state !== 'sending');
    if (!keys.length) return false;
    const s = (typeof travelSpots !== 'undefined' ? travelSpots : []).find(x => String(x.rowid) === String(rowId));
    let name = ''; const removed = {};
    keys.forEach(k => {
        const e = q[k]; name = name || e.spot || ''; removed[k] = Object.assign({}, e);
        if (s && e.prev !== undefined && e.prev !== null) {
            if (e.action === 'update_status') s.status = e.prev;
            if (e.action === 'toggle_priority') s.priority = e.prev;
        }
        delete q[k];
    });
    _s2gSpotQueueSave(q);
    try { localStorage.setItem('compass_cache', JSON.stringify(travelSpots)); } catch (_) {}
    try { if (typeof renderList === 'function') renderList(); } catch (_) {}
    try { if (typeof plotDynamicMarkersOnCanvasMap === 'function') plotDynamicMarkersOnCanvasMap(); } catch (_) {}
    try { if (typeof renderItineraryMasterDashboardWorkspace === 'function') renderItineraryMasterDashboardWorkspace(); } catch (_) {}
    _s2gSpotNotify({ rowId, action: action || null, state: 'undone' });
    // UX-0-07 (batch 52, 24 Dec 2026): "Undo change" now goes through the shared s2gUndo service. Before: a 3 s
    // "Change undone" toast that could not be taken back and never appeared in Recent changes. Now: the snackbar
    // "Change undone · Louvre" has Undo (puts the unsaved change back and sends it again) and is listed in Recent changes.
    const redo = _s2gRedoSpotWrites(keys.map(k => removed[k]));
    _s2gUndoneSnack(name ? `Change undone · ${name}` : 'Change undone', redo, [rowId]);
    return true;
};
function _s2gRedoSpotWrites(entries) {
    return () => {
        const prevRun = window.__v6UndoRun; window.__v6UndoRun = true;   // no second "Starred X · Undo" snackbar
        try { entries.forEach(e => { if (e && typeof updateCloudAction === 'function') updateCloudAction(e.rowId, e.action, e.value); }); }
        finally { window.__v6UndoRun = prevRun; }
    };
}
function _s2gUndoneSnack(label, redo, rowIds) {
    const flash = () => rowIds.map(r => document.querySelector(`.v6-sl-row[data-id="${String(r).replace(/["\\]/g, '')}"]`));
    if (window.s2gUndo) { window.s2gUndo.push({ label, undo: redo, ttl: 8000 }); if (window.s2gUndoFlash) window.s2gUndoFlash(flash); }
    else if (typeof window.v6Notify === 'function') window.v6Notify('confirm', label, { ms: 3000 });
}
// Undo every failed change (from the warning toast)
window.s2gUndoFailedSpotWrites = function () {
    const q = _s2gSpotQueue(); const rows = [...new Set(Object.keys(q).filter(k => q[k].state === 'failed').map(k => q[k].rowId))];
    const removed = [];   // UX-0-07 (batch 52): kept so the shared Undo can put them back
    rows.forEach(r => { const qq = _s2gSpotQueue(); Object.keys(qq).filter(k => String(qq[k].rowId) === String(r) && qq[k].state === 'failed').forEach(k => {
        const e = qq[k]; removed.push(Object.assign({}, e)); const s = travelSpots.find(x => String(x.rowid) === String(r));
        if (s && e.prev != null) { if (e.action === 'update_status') s.status = e.prev; if (e.action === 'toggle_priority') s.priority = e.prev; }
        delete qq[k]; }); _s2gSpotQueueSave(qq); });
    if (!rows.length) return 0;
    try { localStorage.setItem('compass_cache', JSON.stringify(travelSpots)); } catch (_) {}
    try { if (typeof renderList === 'function') renderList(); if (typeof plotDynamicMarkersOnCanvasMap === 'function') plotDynamicMarkersOnCanvasMap(); } catch (_) {}
    _s2gSpotNotify({ state: 'undone' });
    _s2gUndoneSnack(rows.length === 1 ? 'Change undone' : `${rows.length} changes undone`, _s2gRedoSpotWrites(removed), rows);   // UX-0-07 (batch 52)
    return rows.length;
};
function _s2gSpotNotify(detail) { try { window.dispatchEvent(new CustomEvent('s2g-spot-write', { detail })); } catch (_) {} }
// Per-row state for the list: 'sending' | 'offline' | 'failed' | null
window.s2gSpotWriteState = function (rowId) {
    const q = _s2gSpotQueue(); let st = null;
    Object.keys(q).forEach(k => { if (k.split('|')[0] === String(rowId)) { const s = q[k].state; if (s === 'failed' || (s === 'offline' && st !== 'failed') || !st) st = s; } });
    return st;
};
window.s2gSpotWritesWaiting = () => Object.keys(_s2gSpotQueue()).length;
async function _s2gSpotWriteSend(key) {
    let q = _s2gSpotQueue(); const e = q[key]; if (!e) return;
    if (_s2gSpotInFlight.has(key)) return;   // one write per row + action in flight; the newest value is sent when it returns
    if (navigator.onLine === false) { e.state = 'offline'; _s2gSpotQueueSave(q); _s2gSpotNotify({ key, rowId: e.rowId, action: e.action, value: e.value, state: 'offline' }); return 'offline'; }
    e.state = 'sending'; _s2gSpotQueueSave(q); _s2gSpotInFlight.set(key, e.value);
    _s2gSpotNotify({ key, rowId: e.rowId, action: e.action, value: e.value, state: 'sending' });
    let outcome = 'failed';
    try {
        // text/plain body (no custom header) keeps this a simple CORS request, like register_new_user
        // UX-E-01 (batch 57, 24 Dec 2026): client_id + user ride along. The batch 57 script echoes client_id; a reply
        // that names another id is not a confirmation of this value (it is kept as "Not saved", with Retry).
        // The old script sends no client_id, so its { result: "success" } still counts, as before.
        if (!e.cid) { e.cid = window.s2gNewClientId('w'); _s2gSpotQueueSave(q); }
        const r = await fetch(API_URL, { method: 'POST', mode: 'cors', body: JSON.stringify({ rowId: e.rowId, action: e.action, value: e.value, spot: e.spot, client_id: e.cid, user: (typeof currentUser !== 'undefined' && currentUser) || '', deviceMeta: cachedHardwareString }) });
        let j = null; try { j = await r.json(); } catch (_) {}
        window.s2gNoteServer(j);
        outcome = (j && j.result === 'error') ? 'failed' : (!window.s2gReplyMatches(j, e.cid) ? 'failed' : (r.ok || r.type === 'opaque' ? 'sent' : 'failed'));
    } catch (_) {
        outcome = navigator.onLine === false ? 'offline' : 'failed';
    }
    _s2gSpotInFlight.delete(key);
    q = _s2gSpotQueue(); const cur = q[key];
    if (cur && String(cur.value) !== String(e.value)) { _s2gSpotNotify({ key, rowId: e.rowId, action: e.action, state: 'superseded' }); return _s2gSpotWriteSend(key); }   // changed again while sending: send the newest
    if (outcome === 'sent') { delete q[key]; try { localStorage.setItem('s2g_spot_write_sent_at', String(Date.now())); } catch (_) {} }
    else if (cur) cur.state = outcome;
    _s2gSpotQueueSave(q);
    _s2gSpotNotify({ key, rowId: e.rowId, action: e.action, value: e.value, spot: e.spot, state: outcome });
    return outcome;
}
// Send everything still waiting (on `online`, on return to the app, before a sync, or from Retry)
window.s2gFlushSpotWrites = function () {
    if (navigator.onLine === false) return Promise.resolve();
    return Promise.all(Object.keys(_s2gSpotQueue()).map(k => _s2gSpotWriteSend(k).catch(() => 'failed')));
};
// A sync must not overwrite a change that is still waiting to be sent: re-apply queued values on top.
function _s2gApplySpotQueue(list) {
    const q = _s2gSpotQueue();
    Object.values(q).forEach(e => {
        const s = (list || []).find(x => String(x.rowid) === String(e.rowId)); if (!s) return;
        if (e.action === 'update_status') s.status = e.value;
        if (e.action === 'toggle_priority') s.priority = e.value;
    });
    return list;
}
window.addEventListener('online', () => { setTimeout(() => window.s2gFlushSpotWrites(), 500); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Object.keys(_s2gSpotQueue()).length) window.s2gFlushSpotWrites(); });
setTimeout(() => { if (Object.keys(_s2gSpotQueue()).length) window.s2gFlushSpotWrites(); }, 4000);   // left over from a previous session

// UX-E-05 (batch 21): local row + confirmation + refresh-on-save. Show switches to Saved spots only on tap.
function _s2gAfterSpotSaved(v) {
    let dec = String(v.mapsUrl || ''); try { dec = decodeURIComponent(dec); } catch (_) {}
    const m = dec.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || dec.match(/[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/);
    const pend = { rowid: 'pending-' + Date.now(), _pending: true, city: v.city, spot_name: v.name, category: v.category, notes: v.notes || '',
        instagram_url: v.url || '', maps_url: v.mapsUrl || '', priority: v.priority || 'Normal', status: 'Pending',
        latitude: m ? m[1] : '', longitude: m ? m[2] : '', opening_hours: '', booking_requirement: '', ticket_url: '' };
    try { travelSpots.push(pend); if (typeof renderList === 'function') renderList(); } catch (_) {}
    const target = { rowid: pend.rowid, name: v.name, city: v.city };
    const syncing = (typeof window.s2gRunSync === 'function') ? Promise.resolve(window.s2gRunSync({ source: 'add' })) : syncData(true);
    window.__s2gAddSync = syncing;
    const show = () => Promise.resolve(syncing).catch(() => {}).then(() => { if (typeof window.v6SpotsReveal === 'function') window.v6SpotsReveal(target); });
    const hidden = typeof window.v6SpotsIsShown === 'function' && !window.v6SpotsIsShown(target);
    if (hidden) target.force = true;
    if (typeof window.v6Notify === 'function') window.v6Notify('action', hidden ? `Saved ${v.name}. Hidden by your filters` : `Saved ${v.name}`, { label: hidden ? 'Show anyway' : 'Show', fn: show, ms: 8000 });
    // UX-E-28 (batch 56, 24 Dec 2026): an add can be undone from Account › Recent changes ("Added X · Undo"), without
    // replacing the "Saved X · Show" snack. Undo removes the new row softly (Recently removed keeps it for 7 days).
    if (window.s2gUndo && typeof window.s2gUndoAdd === 'function') window.s2gUndo.push({ label: `Added ${v.name}`, undo: () => window.s2gUndoAdd({ id: v.id, name: v.name, city: v.city }), ttl: 8000, silent: true });
    // UX-A-32 / UX-A-12 (batch 48, 24 Dec 2026): a save is the first win: record it, show "First spot saved · Plan a trip"
    // once for a new profile, and (iPhone Safari only) the one-time Add to Home Screen tip after it. ui_v6.js s2gOnSpotSaved.
    if (typeof window.s2gOnSpotSaved === 'function') { try { window.s2gOnSpotSaved({ name: v.name, city: v.city }); } catch (_) {} }
    // on the Saved spots tab the new row is right there: tint it once (no tab switch from the Map)
    try { if (activeTabID === 'list' && !hidden) { const el = document.querySelector('.v6-sl-row[data-id="' + pend.rowid + '"]'); if (el) { el.classList.add('is-flash'); setTimeout(() => el.classList.remove('is-flash'), 1400); } } } catch (_) {}
}

async function submitNewSpotToCloud() {
    // UX-E-07 (batch 11, 18 Dec 2026): validate inline, next to the field (ui_v6.js v6ValidateAddSpot).
    // Before: blocking v6Alert dialogs "Add a name" / "Add a link"; a name of only spaces was accepted
    // and any text passed as a link. Now: message under the field, focus moves there, values trimmed,
    // links normalised (https:// added, tracking stripped, javascript:/ftp: rejected).
    // UX-E-09 (batch 11): City/Category are matched to an existing spelling ("paris" → "Paris").
    if (window.__s2gEditingId != null) return _s2gSubmitEdit();   // UX-E-28 (batch 56): edit mode saves changes, not a new row
    const submitBtn = document.getElementById('form-submit-btn');
    let url, mapsUrl, city, cat, keyword, notes;
    if (typeof window.v6ValidateAddSpot === 'function') {
        const v = window.v6ValidateAddSpot(); if (!v) return;
        ({ url, mapsUrl, city, category: cat, name: keyword, notes } = v);
    } else {
        const val = id => String(document.getElementById(id).value || '').trim();
        url = val('new-url'); mapsUrl = val('new-maps-url'); city = val('new-city'); cat = val('new-category'); keyword = val('new-keyword'); notes = val('new-notes');
        if(!keyword) { v6Alert('Add a name', 'Give this spot a name so you can find it later.'); return; }
        if(!url && !mapsUrl) { v6Alert('Add a link', 'Paste a reference link (Instagram, website) or a Google Maps link.'); return; }
    }

    // UX-E-29 (batch 42, 23 Dec 2026): keep the form until the server confirms; queue offline adds.
    // Before: a no-cors POST whose opaque reply always counted as success, so a script error (quota, 500) still
    // cleared all six fields and closed the sheet; offline only failed after the network threw, with a dialog.
    // Now: cors + text/plain (a simple request, like batch 33's star writes) so {result} is read; "Saving…" until
    // the reply (20 s limit); success → clear + close + "Saved X · Show" (batch 21); server error or no reply → the
    // form stays filled with "Couldn't save … · Try again / Save on this phone"; offline → the spot goes to the
    // s2g_spot_adds queue, the sheet closes and the list shows it as "Will add when online" until it is sent.
    const errBox = document.getElementById('new-save-err'); if (errBox) { errBox.hidden = true; errBox.innerHTML = ''; }
    const entry = _s2gAddEntryFor({ name: keyword, city: city || 'Global', category: cat || 'General', notes: notes || '', url: url || '', mapsUrl: mapsUrl || '', priority: formPriorityState });
    if (navigator.onLine === false) { _s2gQueueAddFromForm(entry, 'offline'); return; }
    if (_s2gAddFormBusy) return;   // one save at a time (double tap)
    _s2gAddFormBusy = true;
    submitBtn.innerHTML = "<i class='fa-solid fa-arrows-rotate animate-spin mr-2' aria-hidden='true'></i> Saving…";
    submitBtn.disabled = true; submitBtn.setAttribute('aria-busy', 'true');
    let res = { out: 'failed', why: 'net' };
    try { res = await _s2gPostAdd(entry); } finally {
        _s2gAddFormBusy = false; submitBtn.disabled = false; submitBtn.removeAttribute('aria-busy');
        submitBtn.innerHTML = "<i class='fa-solid fa-floppy-disk mr-2'></i> Save spot";   // UX-E-24 (batch 41): was "Save"
    }
    if (res.out === 'sent') {
        _s2gAddFormEntry = null;
        _s2gClearAddForm();
        toggleQuickAddModal(false);
        // UX-E-05 (batch 21, 21 Dec 2026): confirm by name and show the row at once (local "Saved, syncing" row + snack).
        _s2gAfterSpotSaved({ name: keyword, city: city || 'Global', category: cat || 'General', notes, url, mapsUrl, priority: entry.priority, id: res.id });
        return;
    }
    if (res.out === 'offline') { _s2gQueueAddFromForm(entry, 'offline'); return; }
    entry.tries = (entry.tries || 0) + 1;
    console.warn('[Add spot] save not confirmed:', res.why);
    if (errBox) {
        const what = res.why === 'server' ? "The server couldn't save it, so nothing was added."
            : res.why === 'timeout' ? "The server didn't answer in 20 seconds. It may not have been added."
            : "Couldn't reach the server, so it may not have been added.";
        errBox.innerHTML = `<p><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> Couldn't save ${_s2gEscAdd(keyword)}. ${what} Your details are still here.</p>
            <div class="v6-qa-saveacts"><button type="button" class="v6-btn v6-btn-ghost" data-adderr="retry">Try again</button><button type="button" class="v6-btn v6-btn-ghost" data-adderr="queue">Save on this phone, send later</button></div>`;
        errBox.hidden = false;
        errBox.onclick = ev => { const b = ev.target.closest('[data-adderr]'); if (!b) return; if (b.dataset.adderr === 'retry') submitNewSpotToCloud(); else _s2gQueueAddFromForm(entry, 'failed'); };
        try { errBox.scrollIntoView({ block: 'nearest' }); } catch (_) {}
    }
}

// ── UX-E-29 (batch 42, 23 Dec 2026): Add spot outbox (s2g_spot_adds) ─────────────────────────────────────────
// One entry per spot the server hasn't confirmed: { cid, name, city, category, notes, url, mapsUrl, priority, ts,
// tries, state: 'offline' | 'sending' | 'failed' }. Sent in order on `online`, on return to the app, on launch and
// before a sync; shown in Saved spots as rows "Will add when online" / "Adding…" / "Not added yet". Retry dedupe:
// the same cid is reused while the form values don't change, and an entry that was tried before is dropped if the
// synced list already has that name + city with the same link (the earlier try reached the sheet after all).
// client_id is sent with every try; since batch 57 the Apps Script uses it to skip a retry it already saved (after redeploy).
const _S2G_ADD_Q = 's2g_spot_adds';
let _s2gAddFormBusy = false, _s2gAddFormEntry = null, _s2gAddFlushing = null;
const _s2gEscAdd = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function _s2gAddQueue() { try { const a = JSON.parse(localStorage.getItem(_S2G_ADD_Q) || '[]'); return Array.isArray(a) ? a : []; } catch (_) { return []; } }
function _s2gAddQueueSave(a) { try { if (a.length) localStorage.setItem(_S2G_ADD_Q, JSON.stringify(a)); else localStorage.removeItem(_S2G_ADD_Q); return true; } catch (_) { return false; } }
function _s2gAddEntryFor(v) {
    const sig = JSON.stringify([v.name, v.city, v.category, v.notes, v.url, v.mapsUrl, v.priority]);
    if (_s2gAddFormEntry && _s2gAddFormEntry.sig === sig) return _s2gAddFormEntry;   // a retry of the same values keeps its id
    _s2gAddFormEntry = Object.assign({ cid: 'add-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7), ts: Date.now(), tries: 0, sig }, v);
    return _s2gAddFormEntry;
}
function _s2gClearAddForm() {
    ['new-url', 'new-maps-url', 'new-city', 'new-category', 'new-keyword', 'new-notes', 'new-paste'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
    s2gSetFormStar(false);   // UX-E-25 (batch 41): the next spot starts unstarred (a failed save keeps the switch as it was)
    const eb = document.getElementById('new-save-err'); if (eb) { eb.hidden = true; eb.innerHTML = ''; }
}
async function _s2gPostAdd(e) {   // → { out: 'sent' | 'offline' | 'failed', why }
    if (navigator.onLine === false) return { out: 'offline' };
    const ac = typeof AbortController === 'function' ? new AbortController() : null;
    const t = ac ? setTimeout(() => ac.abort(), 20000) : null;
    try {
        // text/plain body (no custom header) keeps this a simple CORS request; the script parses postData.contents
        const r = await fetch(API_URL, { method: 'POST', mode: 'cors', signal: ac ? ac.signal : undefined, body: JSON.stringify({
            action: 'append_new_spot', city: e.city || 'Global', spot_name: e.name, category: e.category || 'General',
            instagram_url: e.url || '', maps_url: e.mapsUrl || '', notes: e.notes || '', priority: e.priority || 'Normal',
            client_id: e.cid, user: (typeof currentUser !== 'undefined' && currentUser) || '', deviceMeta: cachedHardwareString }) });
        let j = null; try { j = await r.json(); } catch (_) {}
        window.s2gNoteServer(j);
        if (j && j.result === 'error') return { out: 'failed', why: 'server' };
        // UX-E-26 / UX-E-29 (batch 57, 24 Dec 2026): the batch 57 script stores client_id, skips a retry it already has
        // (duplicate: true, same id back) and echoes client_id; `user` becomes the spot's added_by. A reply naming a
        // different client_id is not a confirmation of this spot.
        if (!window.s2gReplyMatches(j, e.cid)) return { out: 'failed', why: 'bad_reply' };
        return (r.ok || r.type === 'opaque') ? { out: 'sent', id: j && j.id != null ? j.id : null, duplicate: !!(j && j.duplicate) } : { out: 'failed', why: 'server' };   // UX-E-28 (batch 56): the new script returns the row id
    } catch (err) {
        if (navigator.onLine === false) return { out: 'offline' };
        return { out: 'failed', why: err && err.name === 'AbortError' ? 'timeout' : 'net' };
    } finally { if (t) clearTimeout(t); }
}
function _s2gQueueAddFromForm(entry, state) {
    const q = _s2gAddQueue().filter(x => x.cid !== entry.cid);
    const e = Object.assign({}, entry, { state }); delete e.sig;
    q.push(e);
    if (!_s2gAddQueueSave(q)) {   // storage full: keep the form as it is and say so
        const eb = document.getElementById('new-save-err');
        if (eb) { eb.innerHTML = '<p><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> This phone\'s storage is full, so the spot couldn\'t be kept for later. Your details are still here; try again when you\'re online.</p>'; eb.hidden = false; }
        return false;
    }
    _s2gAddFormEntry = null;
    _s2gClearAddForm();
    toggleQuickAddModal(false);
    _s2gAddRefreshRows();
    const n = _s2gAddQueue().length;
    if (typeof window.v6Notify === 'function') window.v6Notify('action', state === 'offline'
        ? `Saved ${e.name} on this phone. It will be added when you're online${n > 1 ? ` (${n} waiting)` : ''}`
        : `Kept ${e.name} on this phone. It will be sent again when the server answers`, { label: 'Show', fn: () => { if (typeof window.v6SpotsReveal === 'function') window.v6SpotsReveal({ rowid: 'queued-' + e.cid }); }, ms: 8000 });
    if (typeof window.s2gOnSpotSaved === 'function') { try { window.s2gOnSpotSaved({ name: e.name, city: e.city, queued: true }); } catch (_) {} }   // UX-A-32 (batch 48)
    return true;
}
// Queue entries as list rows (replace any earlier ones, so a sync or a reload never doubles them)
function _s2gApplyAddQueue(list) {
    list = (list || []).filter(x => !x._queued);
    _s2gAddQueue().forEach(e => {
        let dec = String(e.mapsUrl || ''); try { dec = decodeURIComponent(dec); } catch (_) {}
        const m = dec.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || dec.match(/[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/);
        list.push({ rowid: 'queued-' + e.cid, _pending: true, _queued: true, _qstate: e.state || 'offline', city: e.city, spot_name: e.name, category: e.category,
            notes: e.notes || '', instagram_url: e.url || '', maps_url: e.mapsUrl || '', priority: e.priority || 'Normal', status: 'Pending',
            latitude: m ? m[1] : '', longitude: m ? m[2] : '', opening_hours: '', booking_requirement: '', ticket_url: '' });
    });
    return list;
}
function _s2gAddRefreshRows() {
    try { travelSpots = _s2gApplyAddQueue(travelSpots); if (typeof renderList === 'function') renderList(); } catch (_) {}
}
function _s2gAddAlreadySaved(e) {
    const n = x => String(x || '').trim().toLowerCase(), lk = x => n(x).replace(/[?#].*$/, '').replace(/\/+$/, '');
    return (travelSpots || []).some(s => !s._pending && n(s.spot_name) === n(e.name) && n(s.city || 'Global') === n(e.city || 'Global')
        && ((e.mapsUrl && lk(s.maps_url) === lk(e.mapsUrl)) || (e.url && lk(s.instagram_url) === lk(e.url))));
}
window.s2gSpotAddsWaiting = () => _s2gAddQueue().length;
window.s2gFlushSpotAdds = function () {
    if (_s2gAddFlushing) return _s2gAddFlushing;
    if (navigator.onLine === false || !_s2gAddQueue().length) return Promise.resolve(0);
    _s2gAddFlushing = (async () => {
        let sent = 0;
        for (const e0 of _s2gAddQueue()) {   // in the order they were saved
            let q = _s2gAddQueue(); const e = q.find(x => x.cid === e0.cid); if (!e) continue;
            if (e.tries && _s2gAddAlreadySaved(e)) { _s2gAddQueueSave(q.filter(x => x.cid !== e.cid)); continue; }
            e.state = 'sending'; e.tries = (e.tries || 0) + 1; _s2gAddQueueSave(q); _s2gAddRefreshRows();
            const r = await _s2gPostAdd(e);
            q = _s2gAddQueue();
            if (r.out === 'sent') {
                _s2gAddQueueSave(q.filter(x => x.cid !== e.cid)); sent++;
                // the row becomes the batch 21 "Saved, syncing" row until the sync brings the real one
                try { const row = travelSpots.find(x => x.rowid === 'queued-' + e.cid); if (row) { row._queued = false; row.rowid = 'pending-' + e.cid; } } catch (_) {}
            } else { const c = q.find(x => x.cid === e.cid); if (c) { c.state = r.out; _s2gAddQueueSave(q); } if (r.out === 'offline') break; }
        }
        return sent;
    })().finally(() => { _s2gAddFlushing = null; _s2gAddRefreshRows(); });
    return _s2gAddFlushing.then(sent => {
        const left = _s2gAddQueue().length;
        if (sent && typeof window.v6Notify === 'function') window.v6Notify('confirm', sent === 1 ? 'Added 1 spot saved while offline' : `Added ${sent} spots saved while offline`, { ms: 3500 });
        if (left && _s2gAddQueue().some(x => x.state === 'failed') && typeof window.v6Notify === 'function') window.v6Notify('warn', `${left} ${left === 1 ? 'spot' : 'spots'} not added yet. Kept on this phone; Retry from Saved spots.`, { ms: 5000 });
        return sent;
    });
};
function _s2gAddFlushThenSync() {
    return window.s2gFlushSpotAdds().then(n => { if (n) { if (typeof window.s2gRunSync === 'function') window.s2gRunSync({ source: 'add' }); else syncData(true); } return n; });
}
window.addEventListener('online', () => setTimeout(_s2gAddFlushThenSync, 600));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && _s2gAddQueue().length) _s2gAddFlushThenSync(); });
setTimeout(() => {   // left over from a previous session (and drop stale queued rows a cached list may carry)
    try { if (_s2gAddQueue().length || (travelSpots || []).some(x => x && x._queued)) _s2gAddRefreshRows(); } catch (_) {}
    if (_s2gAddQueue().length) _s2gAddFlushThenSync();
}, 4200);

// ── UX-E-28 (batch 56, 24 Dec 2026): fix or remove a saved spot ──────────────────────────────────────────────
// Before: the app could only add a spot or change its star / visited value. A typo, a wrong city from the AI or a
// test row stayed in the shared sheet; the only fix was opening the Google Sheet. Now:
//  · "Edit details" (spot card › Details) opens the Add sheet in an edit mode with the same fields and validation
//    (batches 11 / 42 / 51). Only changed fields are sent (update_spot); a new Google Maps link with a position
//    also moves the pin; coordinates are never cleared. Undo puts the old values back.
//  · "Remove from list" hides the spot on this phone at once and shows "Removed X · Undo" (10 s, s2gUndo). The
//    server is told only after the Undo window (remove_spot: the row is marked, never deleted). A copy stays in
//    "Recently removed" (Saved spots, 7 days) and Restore brings it back (restore_spot if it was already sent).
//  · Every change waits in s2g_spot_edits until the Sheet confirms (cors + text/plain, like batch 33/42). If the
//    Sheet still runs the old script ("Invalid Action Key"), the change stays on this phone and the row says
//    "Will sync after the Sheet is updated"; it is sent again on every launch / sync, so nothing is lost.
const _S2G_EDIT_Q = 's2g_spot_edits', _S2G_SPOT_TRASH = 's2g_spot_trash_v1', _S2G_SPOT_TRASH_MS = 7 * 86400000, _S2G_RM_WINDOW = 10500;
const _S2G_EDIT_FIELDS = ['spot_name', 'city', 'category', 'notes', 'instagram_url', 'maps_url'];
let _s2gEditFlushing = null, _s2gEditNeedsSaid = false, _s2gEditOpening = false, _s2gEditDraft = null;
window.__s2gEditingId = null;
function _s2gEditQ() { try { const o = JSON.parse(localStorage.getItem(_S2G_EDIT_Q) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (_) { return {}; } }
function _s2gEditQSave(o) {
    try { if (Object.keys(o).length) localStorage.setItem(_S2G_EDIT_Q, JSON.stringify(o)); else localStorage.removeItem(_S2G_EDIT_Q); return true; }
    catch (_) { if (typeof window.v6Notify === 'function') window.v6Notify('error', "Couldn't keep this change on the phone: storage is full. Stay online so it can be sent.", { ms: 0 }); return false; }
}
function _s2gSpotTrash() { try { const a = JSON.parse(localStorage.getItem(_S2G_SPOT_TRASH) || '[]'); return Array.isArray(a) ? a.filter(e => e && e.spot && Date.now() - e.at < _S2G_SPOT_TRASH_MS) : []; } catch (_) { return []; } }
function _s2gSpotTrashSave(a) {
    try { if (a.length) localStorage.setItem(_S2G_SPOT_TRASH, JSON.stringify(a)); else localStorage.removeItem(_S2G_SPOT_TRASH); }
    catch (_) { if (typeof window.v6Notify === 'function') window.v6Notify('warn', "Couldn't keep a copy in Recently removed: phone storage is full. Undo still works for a few seconds.", { ms: 6000 }); }
}
const _s2gSpotById = id => (travelSpots || []).find(x => String(x.rowid) === String(id));
function _s2gSpotsChanged() {
    try { localStorage.setItem('compass_cache', JSON.stringify((travelSpots || []).filter(x => !x._queued))); } catch (_) {}
    try { if (typeof renderList === 'function') renderList(); } catch (_) {}
    try { if (typeof plotDynamicMarkersOnCanvasMap === 'function') plotDynamicMarkersOnCanvasMap(); } catch (_) {}
    try { if (typeof window.v6SpotsPaintSync === 'function') window.v6SpotsPaintSync(); } catch (_) {}
}
// A sync must not bring back a removed spot or undo an edit that is still waiting: re-apply the queue on top.
function _s2gApplyEditQueue(list) {
    list = list || [];
    // removed here and already sent: keep it hidden even if a cached or not-yet-updated reply still lists it (Restore brings it back)
    const gone = new Set(_s2gSpotTrash().map(e => String(e.spot.rowid)));
    if (gone.size) list = list.filter(x => !gone.has(String(x.rowid)));
    Object.values(_s2gEditQ()).forEach(e => {
        let i = list.findIndex(x => String(x.rowid) === String(e.rowId));
        if (e.vis === 'remove') { if (i >= 0) list.splice(i, 1); return; }
        if (e.vis === 'restore' && i < 0 && e.spot) { list.push(Object.assign({}, e.spot)); i = list.length - 1; }
        if (i < 0) return;
        const s = list[i];
        if (e.fields) Object.assign(s, e.fields);
        if (e.loc) { s.latitude = String(e.loc.lat); s.longitude = String(e.loc.lng); }
    });
    return list;
}
window.s2gSpotEditState = id => { const e = _s2gEditQ()[String(id)]; if (!e || (e.notBefore && Date.now() < e.notBefore)) return null; return e.state || 'waiting'; };
window.s2gSpotEditsInfo = function () {
    const v = Object.values(_s2gEditQ()).filter(e => !(e.notBefore && Date.now() < e.notBefore));
    return { waiting: v.length, needs: v.filter(e => e.state === 'needs_script').length, failed: v.filter(e => e.state === 'failed').length };
};
window.s2gSpotTrashList = () => _s2gSpotTrash().slice().reverse();
async function _s2gPostSpotEdit(body) {   // → { out: 'sent' | 'offline' | 'failed' | 'needs_script', why }
    if (navigator.onLine === false) return { out: 'offline' };
    const ac = typeof AbortController === 'function' ? new AbortController() : null;
    const t = ac ? setTimeout(() => ac.abort(), 20000) : null;
    try {
        // UX-E-01 (batch 57, 24 Dec 2026): every edit / remove / restore carries a client_id; the batch 57 script echoes it
        // and only a matching (or, from the old script, absent) echo counts as confirmed. `user` becomes removed_by.
        const cid = body.client_id || window.s2gNewClientId('e');
        const r = await fetch(API_URL, { method: 'POST', mode: 'cors', signal: ac ? ac.signal : undefined, body: JSON.stringify(Object.assign({ user: (typeof currentUser !== 'undefined' && currentUser) || '', deviceMeta: cachedHardwareString, client_id: cid }, body)) });
        let j = null; try { j = JSON.parse(await r.text()); } catch (_) {}
        window.s2gNoteServer(j);
        if (j && j.result === 'success' && !window.s2gReplyMatches(j, cid)) return { out: 'failed', why: 'bad_reply' };
        if (j && j.result === 'success') return { out: 'sent' };
        if (j && j.result === 'error') return /invalid action|unknown action/i.test(String(j.error || '')) ? { out: 'needs_script' } : { out: 'failed', why: 'server' };
        return { out: 'failed', why: r.ok ? 'bad_reply' : 'server' };   // an unreadable reply is not proof it was saved
    } catch (err) {
        if (navigator.onLine === false) return { out: 'offline' };
        return { out: 'failed', why: err && err.name === 'AbortError' ? 'timeout' : 'net' };
    } finally { if (t) clearTimeout(t); }
}
window.s2gFlushSpotEdits = function () {
    if (_s2gEditFlushing) return _s2gEditFlushing;
    if (navigator.onLine === false || !Object.keys(_s2gEditQ()).length) return Promise.resolve({ sent: 0, needs: 0, failed: 0 });
    let again = false;
    _s2gEditFlushing = (async () => {
        const res = { sent: 0, needs: 0, failed: 0 };
        for (const id of Object.keys(_s2gEditQ())) {
            let q = _s2gEditQ(); const e = q[id]; if (!e) continue;
            if (e.notBefore && Date.now() < e.notBefore) continue;   // still inside its Undo window
            const sig = JSON.stringify([e.fields, e.loc, e.vis]);
            e.state = 'sending'; _s2gEditQSave(q);
            let r = { out: 'sent' };
            if (e.fields || e.loc) r = await _s2gPostSpotEdit(Object.assign({ action: 'update_spot', rowId: e.rowId, spot: e.name, fields: e.fields || {} }, e.loc ? { set_location: true, latitude: e.loc.lat, longitude: e.loc.lng } : {}));
            if (r.out === 'sent' && e.vis) r = await _s2gPostSpotEdit({ action: e.vis === 'remove' ? 'remove_spot' : 'restore_spot', rowId: e.rowId, spot: e.name });
            q = _s2gEditQ(); const cur = q[id];
            if (cur) {
                if (JSON.stringify([cur.fields, cur.loc, cur.vis]) !== sig) { cur.state = 'waiting'; again = true; }   // changed while sending: send the newest
                else if (r.out === 'sent') { delete q[id]; res.sent++; if (e.vis === 'remove') _s2gSpotTrashSave(_s2gSpotTrash().map(x => String(x.spot.rowid) === String(id) ? Object.assign(x, { sent: true }) : x)); }
                else { cur.state = r.out === 'offline' ? 'waiting' : r.out; if (r.out === 'needs_script') res.needs++; if (r.out === 'failed') res.failed++; }
                _s2gEditQSave(q);
            }
            if (r.out === 'offline') break;
        }
        return res;
    })().finally(() => { _s2gEditFlushing = null; try { if (typeof renderList === 'function') renderList(); } catch (_) {} if (again) setTimeout(window.s2gFlushSpotEdits, 300); });
    return _s2gEditFlushing.then(res => {
        if (res.needs && !_s2gEditNeedsSaid && typeof window.v6Notify === 'function') {
            _s2gEditNeedsSaid = true;
            window.v6Notify('warn', `Kept on this phone. ${res.needs === 1 ? 'This spot change' : `${res.needs} spot changes`} will sync after the Sheet is updated.`, { ms: 7000 });
        }
        if (res.failed && typeof window.v6Notify === 'function') window.v6Notify('warn', `Couldn't send ${res.failed === 1 ? '1 spot change' : `${res.failed} spot changes`}. Kept on this phone; Retry from Saved spots.`, { ms: 6000 });
        return res;
    });
};
window.addEventListener('online', () => setTimeout(window.s2gFlushSpotEdits, 700));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Object.keys(_s2gEditQ()).length) window.s2gFlushSpotEdits(); });
setTimeout(() => { if (Object.keys(_s2gEditQ()).length) window.s2gFlushSpotEdits(); }, 4400);   // left over from a previous session

function _s2gSpotUsedIn(id) {   // "Day 2 of Paris trip" for the first trip that has this spot as a stop
    try {
        for (const it of (savedItineraries || [])) {
            const d = (it.days || []).findIndex(day => ((day && day.timeline) || []).some(x => String(x.rowid) === String(id)));
            if (d >= 0) return `Day ${d + 1} of ${it.title || 'a trip'}`;
        }
    } catch (_) {}
    return '';
}
function _s2gNotYetSaved(s) {
    if (typeof window.v6Notify === 'function') window.v6Notify('info', s && s._queued ? 'This spot is still waiting to be added. You can edit or remove it once it is saved.' : 'Still syncing this spot. Try again in a moment.', { ms: 3500 });
}
// Remove (soft): hide here now, tell the Sheet after the Undo window
window.s2gRemoveSpot = function (id, opts) {
    opts = opts || {};
    const s = _s2gSpotById(id); if (!s) return false;
    if (s._pending) { _s2gNotYetSaved(s); return false; }
    const copy = JSON.parse(JSON.stringify(s)); delete copy._edit;
    travelSpots = (travelSpots || []).filter(x => String(x.rowid) !== String(id));
    const trash = _s2gSpotTrash().filter(x => String(x.spot.rowid) !== String(id));
    let by = ''; try { by = currentUser || ''; } catch (_) {}
    trash.push({ at: Date.now(), by, spot: copy, sent: false }); _s2gSpotTrashSave(trash);
    const q = _s2gEditQ(), key = String(id);
    q[key] = Object.assign(q[key] || {}, { rowId: copy.rowid, name: copy.spot_name, vis: 'remove', spot: copy, state: 'waiting', ts: Date.now(), notBefore: Date.now() + (opts.now ? 0 : _S2G_RM_WINDOW) });
    _s2gEditQSave(q);
    try { if (typeof dismissMapDetailTrayHUDCard === 'function') dismissMapDetailTrayHUDCard(); } catch (_) {}
    _s2gSpotsChanged();
    setTimeout(() => window.s2gFlushSpotEdits(), (opts.now ? 0 : _S2G_RM_WINDOW) + 100);
    const used = _s2gSpotUsedIn(id);
    const label = `Removed ${copy.spot_name || 'spot'}${used ? ` · still a stop in ${used}` : ''}`;
    if (!opts.silent) {
        if (window.s2gUndo) window.s2gUndo.push({ label, undo: () => window.s2gRestoreSpot(id, true), ttl: 10000 });
        else if (typeof window.v6Notify === 'function') window.v6Notify('undo', label, { undo: () => window.s2gRestoreSpot(id, true), ms: 10000 });
    }
    return true;
};
window.s2gRestoreSpot = function (id, viaUndo) {
    const key = String(id);
    const e = _s2gSpotTrash().find(x => String(x.spot.rowid) === key);
    if (!e) { if (typeof window.v6Notify === 'function') window.v6Notify('info', 'That spot is no longer in Recently removed.', { ms: 3500 }); return false; }
    _s2gSpotTrashSave(_s2gSpotTrash().filter(x => String(x.spot.rowid) !== key));
    const q = _s2gEditQ(), cur = q[key];
    // not sent yet → the Sheet still lists it, only this phone changes; already sent (or maybe sent) → restore_spot
    const notSent = cur && cur.vis === 'remove' && cur.state !== 'sending' && !e.sent;
    if (notSent) { delete cur.vis; delete cur.notBefore; delete cur.spot; if (!cur.fields && !cur.loc) delete q[key]; }
    else { q[key] = Object.assign(cur || {}, { rowId: e.spot.rowid, name: e.spot.spot_name, vis: 'restore', spot: e.spot, state: 'waiting', ts: Date.now() }); delete q[key].notBefore; }
    _s2gEditQSave(q);
    if (!_s2gSpotById(id)) travelSpots.push(Object.assign({}, e.spot));
    travelSpots = _s2gApplyEditQueue(travelSpots);
    _s2gSpotsChanged();
    if (!notSent) window.s2gFlushSpotEdits();
    if (!viaUndo && typeof window.v6Notify === 'function') window.v6Notify('confirm', `${e.spot.spot_name || 'Spot'} is back in your list`, { ms: 3500 });
    return true;
};
// Edit: the Add sheet in edit mode
const _S2G_FORM_IDS = ['new-paste', 'new-keyword', 'new-city', 'new-category', 'new-notes', 'new-maps-url', 'new-url'];
function _s2gEditFormMode(on) {
    const m = document.getElementById('quickAddModal'); if (!m) return;
    m.classList.toggle('is-edit', !!on);
    const t = document.getElementById('quickAddTitle'); if (t) t.textContent = on ? 'Edit spot' : 'Add a spot';
    const b = document.getElementById('form-submit-btn'); if (b) b.innerHTML = on ? '<i class="fa-solid fa-floppy-disk mr-2" aria-hidden="true"></i> Save changes' : "<i class='fa-solid fa-floppy-disk mr-2'></i> Save spot";
    ['new-keyword', 'new-url', 'new-maps-url'].forEach(id => { const el = document.getElementById(id); if (el) { el.removeAttribute('aria-invalid'); el.classList.remove('is-invalid'); } });
    ['new-keyword-err', 'new-url-err', 'new-maps-err', 'new-form-err', 'new-save-err'].forEach(id => { const el = document.getElementById(id); if (el) { el.hidden = true; el.textContent = ''; } });
}
function _s2gExitEditMode() {
    window.__s2gEditingId = null; window.__s2gEditAllowNoLinks = false;
    _s2gEditFormMode(false);
    if (_s2gEditDraft) { _S2G_FORM_IDS.forEach((id, i) => { const el = document.getElementById(id); if (el) el.value = _s2gEditDraft[i] || ''; }); _s2gEditDraft = null; }   // an Add draft typed before comes back
}
window.s2gOpenEditSpot = function (id) {
    const s = _s2gSpotById(id); if (!s) return false;
    if (s._pending) { _s2gNotYetSaved(s); return false; }
    try { if (typeof dismissMapDetailTrayHUDCard === 'function') dismissMapDetailTrayHUDCard(); } catch (_) {}
    if (window.__s2gEditingId == null) _s2gEditDraft = _S2G_FORM_IDS.map(i => { const el = document.getElementById(i); return el ? el.value : ''; });
    window.__s2gEditingId = String(s.rowid);
    window.__s2gEditOrig = { url: String(s.instagram_url || '').trim(), maps: String(s.maps_url || '').trim() };   // ui_v6.js dupe note: unchanged links are not news
    window.__s2gEditAllowNoLinks = !String(s.instagram_url || '').trim() && !String(s.maps_url || '').trim();   // an old row with no link can still be fixed
    const val = { 'new-paste': '', 'new-keyword': s.spot_name || '', 'new-city': /^global$/i.test(s.city || '') ? '' : (s.city || ''), 'new-category': /^general$/i.test(s.category || '') ? '' : (s.category || ''),
        'new-notes': s.notes || '', 'new-maps-url': s.maps_url || '', 'new-url': s.instagram_url || '' };
    _S2G_FORM_IDS.forEach(i => { const el = document.getElementById(i); if (el) el.value = val[i]; });
    _s2gEditOpening = true;
    try { window.toggleQuickAddModal(true); } finally { _s2gEditOpening = false; }
    _s2gEditFormMode(true);
    setTimeout(() => { const n = document.getElementById('new-keyword'); if (n) try { n.focus({ preventScroll: true }); } catch (_) {} }, 80);
    return true;
};
function _s2gSubmitEdit() {
    const id = window.__s2gEditingId, s = _s2gSpotById(id);
    if (!s) { toggleQuickAddModal(false); if (typeof window.v6Notify === 'function') window.v6Notify('info', 'That spot is no longer in your list.', { ms: 3500 }); return; }
    const v = typeof window.v6ValidateAddSpot === 'function' ? window.v6ValidateAddSpot() : null; if (!v) return;
    const next = { spot_name: v.name, city: v.city || 'Global', category: v.category || 'General', notes: v.notes || '', instagram_url: v.url || '', maps_url: v.mapsUrl || '' };
    const fields = {}, prev = {};
    _S2G_EDIT_FIELDS.forEach(k => { if (String(next[k]) !== String(s[k] == null ? '' : s[k])) { fields[k] = next[k]; prev[k] = s[k] == null ? '' : s[k]; } });
    // a new Google Maps link with a position moves the pin; no position in the link → the old pin stays (never cleared)
    let loc = null;
    if ('maps_url' in fields && next.maps_url) { let dec = next.maps_url; try { dec = decodeURIComponent(dec); } catch (_) {} const m = dec.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || dec.match(/[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/); if (m) loc = { lat: +m[1], lng: +m[2] }; }
    toggleQuickAddModal(false);
    if (!Object.keys(fields).length && !loc) { if (typeof window.v6Notify === 'function') window.v6Notify('info', 'No changes to save', { ms: 2500 }); return; }
    const prevLoc = loc ? { lat: s.latitude, lng: s.longitude } : null;
    _s2gApplySpotEdit(id, fields, loc);
    const name = next.spot_name;
    const off = navigator.onLine === false ? ' · will sync when online' : '';
    const undo = () => _s2gApplySpotEdit(id, prev, prevLoc && parseFloat(prevLoc.lat) ? { lat: +prevLoc.lat, lng: +prevLoc.lng } : null);
    if (window.s2gUndo) window.s2gUndo.push({ label: `Saved changes to ${name}${off}`, undo, ttl: 8000 });
    else if (typeof window.v6Notify === 'function') window.v6Notify('undo', `Saved changes to ${name}${off}`, { undo: undo, ms: 8000 });
}
function _s2gApplySpotEdit(id, fields, loc) {
    const s = _s2gSpotById(id); if (!s) return;
    Object.assign(s, fields); if (loc) { s.latitude = String(loc.lat); s.longitude = String(loc.lng); }
    const q = _s2gEditQ(), key = String(id), cur = q[key] || { rowId: s.rowid };
    cur.fields = Object.assign(cur.fields || {}, fields); if (loc) cur.loc = loc;
    cur.name = s.spot_name; cur.state = 'waiting'; cur.ts = Date.now();
    q[key] = cur; _s2gEditQSave(q);
    _s2gSpotsChanged();
    try { const el = document.querySelector('.v6-sl-row[data-id="' + key.replace(/["\\]/g, '') + '"]'); if (el) { el.classList.add('is-flash'); setTimeout(() => el.classList.remove('is-flash'), 1400); } } catch (_) {}
    window.s2gFlushSpotEdits();
}
// Undo an add (Account › Recent changes): removes the row the add created, as soon as the sync has it
window.s2gUndoAdd = function (t) {
    const n = x => String(x || '').trim().toLowerCase();
    const hit = (travelSpots || []).filter(s => !s._pending && (t.id != null ? String(s.rowid) === String(t.id) : (n(s.spot_name) === n(t.name) && n(s.city || 'Global') === n(t.city || 'Global'))))
        .sort((a, b) => (parseInt(b.rowid, 10) || 0) - (parseInt(a.rowid, 10) || 0))[0];
    if (!hit) {   // the sync hasn't brought the new row yet: remove it as soon as it does
        if (!t.waited && window.__s2gAddSync) { if (typeof window.v6Notify === 'function') window.v6Notify('info', `Removing ${t.name} once it has synced…`, { ms: 3000 }); Promise.resolve(window.__s2gAddSync).catch(() => {}).then(() => window.s2gUndoAdd(Object.assign({}, t, { waited: true }))); return; }
        if (typeof window.v6Notify === 'function') window.v6Notify('warn', `Couldn't find ${t.name} yet. Remove it from its card after the next sync.`, { ms: 6000 }); return;
    }
    window.s2gRemoveSpot(hit.rowid, { silent: true, now: true });
    if (typeof window.v6Notify === 'function') setTimeout(() => window.v6Notify('info', `Removed ${t.name}. It's in Recently removed for 7 days.`, { ms: 4000 }), 0);
};

// ----------------- UI / TABS / MENUS -----------------
function switchMasterMenuDashboardTab(targetTabID) {
    killLiveSpeechBubbleHUDState();
    if(typeof dismissMapDetailTrayHUDCard === 'function') dismissMapDetailTrayHUDCard();
    if(typeof closeUnifiedFilterSheet === 'function') closeUnifiedFilterSheet();

    // UX-E-36 (batch 42, 23 Dec 2026): tapping the active Saved spots tab returns the list to the top (was: nothing).
    if(targetTabID === activeTabID) { if (targetTabID === 'list' && typeof window.v6SpotsToTop === 'function') window.v6SpotsToTop(); return; }
    
    const currentTabBtn = document.getElementById(`nav-tab-${activeTabID}`);
    currentTabBtn.className = "nav-tab-transition flex flex-col items-center gap-0.5 text-slate-500 opacity-50 scale-100 font-medium translate-y-0 brightness-100";
    document.getElementById(`view-${activeTabID}`).classList.remove('active-view');
    
    const nextTabBtn = document.getElementById(`nav-tab-${targetTabID}`);
    nextTabBtn.className = "nav-tab-transition flex flex-col items-center gap-0.5 text-pink-500 scale-110 font-black tracking-wide translate-y-[-2px] brightness-125";
    document.getElementById(`view-${targetTabID}`).classList.add('active-view');
    
    activeTabID = targetTabID;

    const priorityEl = document.getElementById('priorityFilterContainer');
    const typeEl = document.getElementById('filterMenuTriggerBtn');
    if (targetTabID === 'itinerary') {
        // The HUD "All / Starred" toggle is active on the itinerary tab too —
        // it filters itinerary master cards instead of saved spots.
        if (priorityEl) priorityEl.classList.remove('opacity-35', 'pointer-events-none');
        // Type/category filter is still saved-spots–only; keep it dimmed.
        if (typeEl) typeEl.classList.add('opacity-35', 'pointer-events-none');
        closeAllActiveHUDDropdownOverlays();
        // Reflect the remembered itinerary filter state in the shared toggle UI.
        syncPriorityFilterViewModeUI();

        const masterListView = document.getElementById('itineraryMasterListView');
        if (masterListView) masterListView.classList.remove('hidden');
        const detailView = document.getElementById('itineraryDetailView');
        if (detailView) detailView.classList.add('hidden');

        if(typeof renderItineraryMasterDashboardWorkspace === 'function') renderItineraryMasterDashboardWorkspace();
    } else {
        if (priorityEl) priorityEl.classList.remove('opacity-35', 'pointer-events-none');
        if (typeEl) typeEl.classList.remove('opacity-35', 'pointer-events-none');
        syncPriorityFilterViewModeUI();
        updateHeaderBadgeHUDCounters();
    }

    if (targetTabID === 'list' && _listSortPending) {
        // User has moved ≥200 m since the last sort while they were away.
        // Apply the new order with a smooth FLIP animation instead of an
        // instant snap — the flag is cleared here regardless of outcome.
        _listSortPending = false;
        // Small rAF delay lets the tab transition paint first so the FLIP
        // positions are measured against the fully-visible list.
        requestAnimationFrame(() => renderList());
    }

    if(targetTabID === 'map' && typeof leafletMapInstance !== 'undefined' && leafletMapInstance) {
        setTimeout(() => {
            leafletMapInstance.invalidateSize();
            const savedLat = localStorage.getItem('compass_map_state_lat');
            const savedLng = localStorage.getItem('compass_map_state_lng');
            const savedZoom = localStorage.getItem('compass_map_state_zoom') || '12';
            if (savedLat && savedLng) {
                leafletMapInstance.setView([parseFloat(savedLat), parseFloat(savedLng)], parseInt(savedZoom), { animate: false });
            } else if(typeof gpsStatusCachedBool !== 'undefined' && gpsStatusCachedBool) {
                leafletMapInstance.setView([userLat, userLon], 18, { animate: false });
            }
            // Check for nearby hidden spots whenever the user lands on the map tab
            if (typeof checkForNearbyHiddenSpots === 'function') checkForNearbyHiddenSpots();
            // Refresh map weather widget for the current viewport centre
            if (typeof refreshMapWeatherWidget === 'function') refreshMapWeatherWidget();
            // Refresh public-holiday notifier for the current city selection
            updateHolidayNotifierVisibility();
        }, 50);
    } else {
        // Navigating away from map — close drawer and clear HUD
        if (typeof closeHiddenPinsDrawer === 'function') closeHiddenPinsDrawer();
        if (typeof clearHiddenPinsSystemHUD === 'function') clearHiddenPinsSystemHUD();
    }
}

function killLiveSpeechBubbleHUDState() {
    const globalBubbleHUD = document.getElementById('globalToastSpeechBubbleHUD');
    if (globalBubbleHUD) {
        globalBubbleHUD.classList.add('hidden');
        globalBubbleHUD.classList.remove('bubble-popup-anim', 'bubble-popdown-anim');
    }
    if(speechBubbleHideTimer) clearTimeout(speechBubbleHideTimer);
}

/**
 * Show a speech-bubble tooltip anchored above a given element.
 *
 * @param {string}      message       - Text to display inside the bubble.
 * @param {HTMLElement} anchorElement - The button/element to point at.
 * @param {Event}       [event]       - Originating event (unused, kept for call-site compat).
 */
function triggerCuteSpeechBubbleHUD(message, anchorElement, event) {
    // UX-A-29 (batch 39, 23 Dec 2026): the speech bubble is retired; its 7 call sites ("This spot has no map
    // location yet", "No spots on the map for this day/city", "Pick a city first", "Added to Day N", …) are
    // tier-3 messages, so they use the one toast (role=status, toasts wait behind dialogs). Before: a separate
    // 2.6 s bubble with its own timer and no live region. The old bubble code stays below as the fallback.
    // UX-0-15 (batch 49, 24 Dec 2026): through v6Notify (same 3 s toast) so the kind, not the caller, sets the surface.
    if (typeof window.v6Notify === 'function') {
        const m = String(message || '');
        window.v6Notify(/^Added|^Saved/.test(m) ? 'confirm' : 'info', m);
        return;
    }
    if (typeof window.v6Notify === 'function') {
        const m = String(message || '');
        window.v6Notify(s2gToneKind(/^Added|^Saved/.test(m) ? 'ok' : 'info'), m, { ms: 3000 });
        return;
    }
    const hud      = document.getElementById('globalToastSpeechBubbleHUD');
    const textNode = document.getElementById('speechBubbleTextContainer');
    const pointer  = document.getElementById('bubblePointerNode');
    if (!hud || !textNode) return;

    // Tear down any currently-visible bubble / pending hide timer
    killLiveSpeechBubbleHUDState();

    textNode.textContent = message;

    if (anchorElement) {
        const rect          = anchorElement.getBoundingClientRect();
        const anchorCenterX = rect.left + rect.width / 2;
        const bubbleWidth   = 240;
        const margin        = 8;

        // Centre the bubble on the anchor horizontally, clamped to viewport edges
        let leftPos = anchorCenterX - bubbleWidth / 2;
        leftPos = Math.max(margin, Math.min(window.innerWidth - bubbleWidth - margin, leftPos));

        // The HUD origin sits at the TOP of the anchor button.
        // The CSS animation translates the inner div upward by 100% + 8 px gap,
        // so the bubble floats above the button with the pointer aimed at it.
        hud.style.left = leftPos + 'px';
        hud.style.top  = rect.top  + 'px';

        // Slide the pointer diamond so it lines up with the anchor's horizontal centre
        if (pointer) {
            const pLeft = Math.max(8, Math.min(bubbleWidth - 20, Math.round(anchorCenterX - leftPos - 6)));
            pointer.style.left  = pLeft + 'px';
            pointer.style.right = 'auto';
        }
    }

    // Reveal with pop-in animation (force reflow so re-triggering the same animation works)
    hud.classList.remove('hidden');
    hud.classList.remove('bubble-popup-anim');
    void hud.offsetWidth;
    hud.classList.add('bubble-popup-anim');

    // Auto-dismiss after 2.6 s
    speechBubbleHideTimer = setTimeout(() => {
        killLiveSpeechBubbleHUDState();
    }, 2600);
}

function toggleCityDropdownOverlayMenu(event) {
    event.stopPropagation();
    killLiveSpeechBubbleHUDState();
    
    const deck = document.getElementById('mapLayerStyleDropdownDeck');
    if (deck) deck.classList.add('hidden');

    const box = document.getElementById('cityHUDDropdownPopupBox');
    const backdrop = document.getElementById('dropdownBlurBackdrop');
    document.getElementById('filterCategoryDropdownPopupBox').classList.add('hidden');
    if (!box.classList.contains('hidden')) { box.classList.add('hidden'); backdrop.classList.add('hidden'); } 
    else { box.classList.remove('hidden'); backdrop.classList.remove('hidden'); calculateSmartCityDefaultFilters(); }
}

function toggleFilterDropdownOverlayMenu(event) {
    if (activeTabID === 'itinerary') return;
    event.stopPropagation();
    killLiveSpeechBubbleHUDState();
    
    const deck = document.getElementById('mapLayerStyleDropdownDeck');
    if (deck) deck.classList.add('hidden');

    const box = document.getElementById('filterCategoryDropdownPopupBox');
    const backdrop = document.getElementById('dropdownBlurBackdrop');
    document.getElementById('cityHUDDropdownPopupBox').classList.add('hidden');
    if (!box.classList.contains('hidden')) { box.classList.add('hidden'); backdrop.classList.add('hidden'); } 
    else { box.classList.remove('hidden'); backdrop.classList.remove('hidden'); buildDynamicShoppingCheckboxList(); }
}

function closeAllActiveHUDDropdownOverlays() {
    // Snapshot whether the type-filter dropdown was actually open BEFORE hiding it.
    // autoFitMapToItineraryDaySpots should only fire when the dropdown was genuinely
    // being closed — not on every arbitrary tap (e.g. the map-tray X button, Mark Done,
    // or any other backdrop click).  The document-level click handler calls this
    // function for ALL taps, so without this guard the auto-fit fires every time the
    // user interacts with the map tray while an itinerary day filter is active.
    const _typeFilterWasOpen = !document.getElementById('filterCategoryDropdownPopupBox')
                                         .classList.contains('hidden');

    document.getElementById('cityHUDDropdownPopupBox').classList.add('hidden');
    document.getElementById('filterCategoryDropdownPopupBox').classList.add('hidden');
    document.getElementById('dropdownBlurBackdrop').classList.add('hidden');

    // Only auto-pan if the type filter was the thing that was just closed.
    if (_typeFilterWasOpen && activeItineraryFilter && typeof autoFitMapToItineraryDaySpots === 'function') {
        setTimeout(autoFitMapToItineraryDaySpots, 120);
    }
}

function toggleQuickAddModal(show) {
    // UX-E-28 (batch 56, 24 Dec 2026): the same sheet edits a saved spot; closing it, or opening it to add, leaves edit mode
    if (window.__s2gEditingId != null && !(show && _s2gEditOpening)) _s2gExitEditMode();
    // UX-E-25 (batch 41, 23 Dec 2026): a form that opens empty starts with "Star this spot" off (a kept draft keeps its switch).
    if (show && ['new-url','new-maps-url','new-city','new-category','new-keyword','new-notes'].every(id => { const el = document.getElementById(id); return !el || !String(el.value || '').trim(); })) s2gSetFormStar(false);
    document.getElementById('quickAddModal').classList.toggle('hidden', !show);
}

/* ── AI Assist Notepad Modal ─────────────────────────────────────────────────
   Opened from fabSat3 (AI wand satellite).
   Two-step GAS flow:
     Step 1 → aiAssistProcessWithGemini(text)   — Gemini API call + JSON parse
     Step 2 → aiAssistWriteSpotToSheet(data)    — sheet append
   Draft auto-saved to localStorage across open/close cycles.
   App is locked (close blocked, backdrop click blocked) during processing.
   Retry is smart: AI failure retries from Step 1; DB failure retries Step 2
   only (Gemini result is preserved in _aiAssistParsedData).
   ─────────────────────────────────────────────────────────────────────────── */

let _aiAssistIsProcessing = false;
let _aiAssistParsedData   = null;   // survives between step 1 completion and step 2
let _aiAssistRetryFn      = null;   // set to the right retry closure on failure
const _AI_ASSIST_DRAFT_KEY = 'ai_assist_notepad_draft';
const _AI_ASSIST_DRAFT_AT_KEY = 'ai_assist_notepad_draft_at';   // UX-E-26 (batch 41): when the draft was last edited (7-day expiry)

// UX-E-02 (17 Dec 2026): every AI Assist request can be cancelled and times out.
// Before: no Cancel, close button hidden, backdrop/Escape ignored, fetch had no timeout,
// so a hung request locked the whole app until it was force-quit.
let _aiAssistAbort      = null;   // AbortController of the request in flight
let _aiAssistTimers     = [];     // reassurance + hard-timeout timers
let _aiAssistStep3Timer = null;   // the 900 ms hand-off between step 1 and step 3
const _AI_ASSIST_SLOW_MS    = 20000;  // after 20 s: reassure, keep Cancel
const _AI_ASSIST_TIMEOUT_MS = 60000;  // after 60 s: stop and say so

// UX-E-21 (batch 41, 23 Dec 2026): two real stages whose dot labels match the title: "Reading" (dot 1) and
// "Saving" (dot 2), then "Added" (dot 3) on success. Before: titles "Sending to AI…" → "Response received" →
// "Saving to database…" under dots "AI Analysis" / "Saving" / "Verified", one step out of line, plus a 900 ms
// cosmetic "verifying data structure…" pause. Now: no fake step; the save starts as soon as the AI answers.
const _AI_ASSIST_STEPS = {
    1: { title: 'Reading your text…', sub: 'This usually takes a few seconds.' },
    3: { title: 'Saving…',            sub: 'Adding them to your saved spots.' },
};
let _aiAssistFoundCount = 0;

/* ── Public ─────────────────────────────────────────────────────────────── */

function openAIAssistNotepad() {
    const modal = document.getElementById('aiAssistNotepadModal');
    if (!modal) return;

    // Restore unsaved draft from previous session
    // UX-E-26 (batch 41, 23 Dec 2026): a kept draft is shown with "Draft restored · Clear", and drafts older than
    // 7 days are dropped. Before: the old text reappeared silently, however old, with no way to clear it but by hand.
    const input = document.getElementById('aiAssistNotepadInput');
    let restored = false;
    if (input) {
        try {
            const at = +localStorage.getItem(_AI_ASSIST_DRAFT_AT_KEY) || 0;
            if (at && Date.now() - at > 7 * 864e5) { localStorage.removeItem(_AI_ASSIST_DRAFT_KEY); localStorage.removeItem(_AI_ASSIST_DRAFT_AT_KEY); }
            input.value = localStorage.getItem(_AI_ASSIST_DRAFT_KEY) || '';
            restored = !!input.value.trim();
        }
        catch (e) { input.value = ''; }
    }
    { const dn = document.getElementById('aiAssistDraftNote'); if (dn) dn.hidden = !restored; }

    _aiAssistHideStatus();
    _aiAssistSyncSubmitBtn();
    { const h = document.getElementById('aiAssistEmptyHint'); if (h) h.hidden = true; }   // UX-E-23 (batch 33)
    _aiAssistShowPanel('form');
    if (typeof window.s2gNoteOpener === 'function') window.s2gNoteOpener(modal, document.activeElement);   // UX-E-11 (batch 40): focus returns to + on close
    modal.classList.remove('hidden');
    // Small defer so soft keyboard doesn't fight the open animation
    setTimeout(function() { if (input) input.focus(); }, 120);
}

function closeAIAssistNotepad() {
    // Blocked while a GAS call is in flight — backdrop click and X both hit this
    if (_aiAssistIsProcessing) return;
    const modal = document.getElementById('aiAssistNotepadModal');
    if (modal) modal.classList.add('hidden');
    // Clear transient state; draft stays in localStorage until successful submit
    _aiAssistRetryFn    = null;
    _aiAssistParsedData = null;   // the AI answer is not kept after closing (UX-E-26 copy says only the text is saved)
    _aiAssistFoundCount = 0;
    _aiAssistReview = null; _aiAssistReviewStats = null;   // UX-E-03 (batch 51): closing at review writes nothing
}

/* ── UX-E-39 (batch 51, 24 Dec 2026): one Add sheet, two modes ─────────────────────────────────────────────
   Before: the + menu had "Add a spot" and "Ask AI to add spots", two sibling sheets with nothing linking them.
   Now: one + row "Add a spot"; #quickAddModal ("Type it in") and #aiAssistNotepadModal ("Let AI fill it in") are
   the two modes of one sheet, switched in place by the radio group at the top of both (or "Let AI fill this in"
   under the paste box). Text carries over: the paste box / typed fields go into the AI box when it is empty
   (appended to a kept draft otherwise), and links in the AI box fill empty link fields on the way back.
   Both ids stay, so back_v6.js layers, scrim taps and the share target keep working. */
let _s2gLastPaste = '';
window.s2gSetLastPaste = function (t) { _s2gLastPaste = String(t || ''); };
function s2gAddMode(mode, opts) {
    opts = opts || {};
    const qa = document.getElementById('quickAddModal'), ai = document.getElementById('aiAssistNotepadModal');
    if (!qa || !ai) return;
    const plus = document.getElementById('globalFloatingActionPlusButton');
    const gv = id => { const el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; };
    if (mode === 'ai') {
        let carry = opts.text || gv('new-paste') || _s2gLastPaste;
        // typed fields carry over only when there is a name or a link (a city filled from the filter alone is not "your text")
        if (!carry && (gv('new-keyword') || gv('new-maps-url') || gv('new-url'))) carry = [[gv('new-keyword'), gv('new-city')].filter(Boolean).join(', '), gv('new-notes'), gv('new-maps-url'), gv('new-url')].filter(Boolean).join('\n');
        qa.classList.add('hidden');
        openAIAssistNotepad();
        if (typeof window.s2gNoteOpener === 'function' && plus) window.s2gNoteOpener(ai, plus);
        const input = document.getElementById('aiAssistNotepadInput');
        if (input && carry && input.value.indexOf(carry) < 0) {
            input.value = input.value.trim() ? input.value.replace(/\s+$/, '') + '\n' + carry : carry;
            _aiAssistOnInput();
        }
        _s2gLastPaste = '';
        const pi = document.getElementById('new-paste'); if (pi) pi.value = '';
        if (navigator.onLine === false) _aiAssistShowStatus('error', '⚠', "You're offline, and AI needs the internet. Choose \u201cType it in\u201d to save the spot now.");
    } else {
        if (_aiAssistIsProcessing) return;
        const aiText = gv('aiAssistNotepadInput');
        closeAIAssistNotepad();
        toggleQuickAddModal(true);
        if (typeof window.s2gNoteOpener === 'function' && plus) window.s2gNoteOpener(qa, plus);
        if (aiText && /https?:\/\//.test(aiText) && !gv('new-url') && !gv('new-maps-url') && typeof window.s2gAddSpotRouteLinks === 'function') window.s2gAddSpotRouteLinks(aiText, true);
    }
    if (opts.focusSwitch !== false) {
        const host = mode === 'ai' ? ai : qa;
        const r = host.querySelector('.v6-add-modes [aria-checked="true"]');
        if (r && mode !== 'ai') setTimeout(() => { try { r.focus({ preventScroll: true }); } catch (_) {} }, 30);
    }
}
document.addEventListener('click', function (e) {
    const b = e.target.closest && e.target.closest('.v6-add-modes [data-add-mode]');
    if (!b || b.getAttribute('aria-checked') === 'true') return;
    s2gAddMode(b.dataset.addMode);
});
document.addEventListener('keydown', function (e) {   // radio group: ← → move and select
    const b = e.target.closest && e.target.closest('.v6-add-modes [data-add-mode]');
    if (!b || !/^(ArrowLeft|ArrowRight|ArrowUp|ArrowDown)$/.test(e.key)) return;
    e.preventDefault();
    const next = b.dataset.addMode === 'form' ? 'ai' : 'form';
    s2gAddMode(next, { focusSwitch: false });
    setTimeout(() => { const host = document.getElementById(next === 'ai' ? 'aiAssistNotepadModal' : 'quickAddModal'); const r = host && host.querySelector('.v6-add-modes [aria-checked="true"]'); if (r) try { r.focus(); } catch (_) {} }, 140);
});

/* ── UX-E-03 (batch 51, 24 Dec 2026): review step before the AI answer is written ──────────────────────────
   Each found spot: switch "Add this spot" (role=switch, batch 28), editable Name and City, category, link host,
   "Location found" / "No location found", and the batch 21 duplicate check (v6FindSavedTwin) plus same-name twins
   inside the batch; duplicates start switched off with the reason. Sticky "Add N spots"; "Back to text" keeps the
   draft; closing (✕, Escape, Back, scrim) writes nothing. Resolves the parked UX-E-30 piece (AI saves were not
   duplicate-checked). */
let _aiAssistReview = null;        // [{ d: spotObject, on: bool, edited: bool, dupe: string }]
let _aiAssistReviewStats = null;   // { found, added, excluded, edited } sent with the write (Measure line)
function _aiRvEsc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function _aiRvFold(t) { return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }
function _aiRvHost(u) { try { const x = new URL(String(u)); return (x.hostname.replace(/^www\./, '') + x.pathname.replace(/\/+$/, '')).slice(0, 36); } catch (_) { return ''; } }
function _aiRvHasLoc(d) {
    const ok = v => v !== '' && v != null && isFinite(+v) && +v !== 0;
    if (ok(d.latitude) && ok(d.longitude)) return true;
    let v = String(d.mapsUrl || ''); try { v = decodeURIComponent(v); } catch (_) {}
    return /@-?\d+\.\d+,-?\d+\.\d+/.test(v) || /[?&]q=-?\d+\.\d+,-?\d+\.\d+/.test(v);
}
function _aiRvDupe(i) {
    const it = _aiAssistReview[i], d = it.d;
    const k = _aiRvFold(d.spotName) + '|' + _aiRvFold(d.city || 'Global');
    for (let j = 0; j < i; j++) { const o = _aiAssistReview[j].d; if (_aiRvFold(o.spotName) + '|' + _aiRvFold(o.city || 'Global') === k) return 'Same as spot ' + (j + 1) + ' above.'; }
    if (typeof window.v6FindSavedTwin === 'function') {
        const hit = window.v6FindSavedTwin({ name: d.spotName, city: d.city || 'Global', ref: d.instagramUrl || '', maps: d.mapsUrl || '' });
        if (hit) { const ct = hit.s.city && !/^global$/i.test(hit.s.city) ? ' in ' + hit.s.city : ''; return (hit.why === 'link' ? 'This link is already saved as ' : 'You already saved ') + (hit.s.spot_name || 'this spot') + ct + '.'; }
    }
    return '';
}
function _aiAssistShowReview(text) {
    _aiAssistReview = _aiAssistParsedData.map(d => ({ d: Object.assign({}, d), on: true, edited: false, dupe: '' }));
    _aiAssistReview.forEach((it, i) => { it.dupe = _aiRvDupe(i); if (it.dupe) it.on = false; });
    const n = _aiAssistReview.length;
    const t = document.getElementById('aiAssistReviewTitle');
    if (t) t.textContent = n === 1 ? 'Found 1 spot. Check it before saving.' : 'Found ' + n + ' spots. Check them before saving.';
    const list = document.getElementById('aiAssistReviewList');
    if (list) {
        list.innerHTML = _aiAssistReview.map((it, i) => {
            const d = it.d, loc = _aiRvHasLoc(d), link = _aiRvHost(d.instagramUrl) || _aiRvHost(d.mapsUrl);
            return '<li class="v6-ai-rv-item' + (it.on ? '' : ' is-off') + '" data-i="' + i + '" style="animation-delay:' + Math.min(i * 40, 240) + 'ms">' +
                '<div class="v6-ai-rv-top" data-rv-toggle><span class="v6-ai-rv-num">Spot ' + (i + 1) + ' of ' + n + '</span><span class="v6-ai-rv-state" aria-hidden="true">' + (it.on ? 'Will be added' : 'Not added') + '</span>' +
                '<button type="button" class="v6-switch" role="switch" aria-checked="' + it.on + '" aria-label="Add ' + _aiRvEsc(d.spotName || 'this spot') + '"><span></span></button></div>' +
                '<div class="v6-ai-rv-fields"><label>Name<input class="v6-qa-input" data-f="spotName" type="text" autocomplete="off" autocapitalize="words" value="' + _aiRvEsc(d.spotName) + '"></label>' +
                '<label>City<input class="v6-qa-input" data-f="city" type="text" autocomplete="off" autocapitalize="words" value="' + _aiRvEsc(d.city) + '" placeholder="No city"></label></div>' +
                '<p class="v6-ai-rv-meta"><span>Category: ' + _aiRvEsc(d.category || 'General') + '</span>' + (link ? '<span>Link: ' + _aiRvEsc(link) + '</span>' : '<span>No link</span>') +
                (loc ? '<span class="is-ok"><i class="fa-solid fa-location-dot" aria-hidden="true"></i> Location found</span>' : '<span class="is-warn"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> No location found · it will show in the list, not on the map</span>') + '</p>' +
                '<p class="v6-ai-rv-dupe" role="status"' + (it.dupe ? '' : ' hidden') + '>' + (it.dupe ? '<i class="fa-solid fa-clone" aria-hidden="true"></i>' + _aiRvEsc(it.dupe) + ' Switched off so it isn\u2019t added twice.' : '') + '</p></li>';
        }).join('');
        if (!list.__rv) {
            list.__rv = true;
            list.addEventListener('click', e => {
                const top = e.target.closest('[data-rv-toggle]'); if (!top) return;
                const li = top.closest('.v6-ai-rv-item'), it = _aiAssistReview && _aiAssistReview[+li.dataset.i]; if (!it) return;
                it.on = !it.on; _aiRvPaintItem(li, it); _aiRvPaintFoot(true);
            });
            list.addEventListener('input', e => {
                const inp = e.target.closest('input[data-f]'); if (!inp) return;
                const li = inp.closest('.v6-ai-rv-item'), i = +li.dataset.i, it = _aiAssistReview && _aiAssistReview[i]; if (!it) return;
                it.d[inp.dataset.f] = inp.value; it.edited = true;
                if (inp.dataset.f === 'spotName') { const sw = li.querySelector('.v6-switch'); if (sw) sw.setAttribute('aria-label', 'Add ' + (inp.value.trim() || 'this spot')); }
            });
            list.addEventListener('change', e => {   // re-check duplicates when a name or city is changed
                const inp = e.target.closest('input[data-f]'); if (!inp || !_aiAssistReview) return;
                if (inp.dataset.f === 'city' && typeof window.s2gMatchExisting === 'function') { const m = window.s2gMatchExisting('city', inp.value); if (m && m !== inp.value) { inp.value = m; _aiAssistReview[+inp.closest('.v6-ai-rv-item').dataset.i].d.city = m; } }
                list.querySelectorAll('.v6-ai-rv-item').forEach(li => { const it = _aiAssistReview[+li.dataset.i]; it.dupe = _aiRvDupe(+li.dataset.i); const p = li.querySelector('.v6-ai-rv-dupe'); if (p) { p.hidden = !it.dupe; p.innerHTML = it.dupe ? '<i class="fa-solid fa-clone" aria-hidden="true"></i>' + _aiRvEsc(it.dupe) + (it.on ? ' Switch it off if you don\u2019t want it twice.' : ' Switched off so it isn\u2019t added twice.') : ''; } });
            });
        }
    }
    { const h = document.getElementById('aiAssistReviewHint'); if (h) { h.hidden = true; h.textContent = ''; } }
    _aiRvPaintFoot(false);
    _aiAssistShowPanel('review');
    if (t) setTimeout(() => { try { t.focus({ preventScroll: true }); } catch (_) {} }, 50);
}
function _aiRvPaintItem(li, it) {
    li.classList.toggle('is-off', !it.on);
    const sw = li.querySelector('.v6-switch'); if (sw) sw.setAttribute('aria-checked', String(it.on));
    const st = li.querySelector('.v6-ai-rv-state'); if (st) st.textContent = it.on ? 'Will be added' : 'Not added';
}
function _aiRvPaintFoot(announce) {
    const n = (_aiAssistReview || []).filter(x => x.on).length;
    const b = document.getElementById('aiAssistReviewSave'); if (!b) return;
    b.textContent = n === 0 ? 'Add spots' : n === 1 ? 'Add 1 spot' : 'Add ' + n + ' spots';
    b.setAttribute('aria-disabled', String(n === 0));
    const h = document.getElementById('aiAssistReviewHint');
    if (h && announce) { h.hidden = false; h.textContent = n === 0 ? 'No spots chosen. Switch on at least one, or go back to the text.' : n + ' of ' + _aiAssistReview.length + ' will be added.'; }
}
function _aiAssistReviewSave() {
    if (!_aiAssistReview) return;
    const keep = _aiAssistReview.filter(x => x.on);
    const h = document.getElementById('aiAssistReviewHint');
    if (!keep.length) { if (h) { h.hidden = false; h.textContent = ''; setTimeout(() => { h.textContent = 'No spots chosen. Switch on at least one, or go back to the text.'; }, 30); } return; }
    const unnamed = keep.find(x => !String(x.d.spotName || '').trim());
    if (unnamed) { if (h) { h.hidden = false; h.textContent = 'Add a name to spot ' + (_aiAssistReview.indexOf(unnamed) + 1) + ' first.'; } const li = document.querySelector('.v6-ai-rv-item[data-i="' + _aiAssistReview.indexOf(unnamed) + '"] input[data-f="spotName"]'); if (li) li.focus(); return; }
    _aiAssistParsedData = keep.map(x => Object.assign({}, x.d, { spotName: String(x.d.spotName).trim().slice(0, 100), city: String(x.d.city || '').trim() }));
    _aiAssistReviewStats = { found: _aiAssistReview.length, added: keep.length, excluded: _aiAssistReview.length - keep.length, edited: _aiAssistReview.filter(x => x.edited).length };
    try { const k = 's2g_ai_review_stats'; const o = JSON.parse(localStorage.getItem(k) || '{}'); o.batches = (o.batches || 0) + 1; if (_aiAssistReviewStats.excluded || _aiAssistReviewStats.edited) o.changed = (o.changed || 0) + 1; localStorage.setItem(k, JSON.stringify(o)); } catch (_) {}   // Measure: share of batches with an edit or exclusion
    const text = (document.getElementById('aiAssistNotepadInput') || {}).value || '';
    _aiAssistShowPanel('progress');
    _aiAssistStep3(text);
}
function _aiAssistReviewBack() {
    _aiAssistReview = null; _aiAssistParsedData = null; _aiAssistReviewStats = null;
    _aiAssistShowPanel('form');
    _aiAssistShowStatus('success', '✓', 'Nothing was saved. Edit your text and try again.');
    const input = document.getElementById('aiAssistNotepadInput'); if (input) setTimeout(() => { try { input.focus(); } catch (_) {} }, 50);
}

function submitAIAssistNotepad() {
    const input = document.getElementById('aiAssistNotepadInput');
    const text  = input ? input.value.trim() : '';
    // UX-E-23 (batch 33, 23 Dec 2026): an empty Submit gives a quiet hint under the box and puts the cursor there.
    // Before: a red banner "⚠ Please paste or type some travel data before submitting" (only reachable by
    // keyboard, since the dim button had pointer-events:none but stayed focusable and was announced as enabled).
    if (!text) {
        _aiAssistHideStatus();
        const hint = document.getElementById('aiAssistEmptyHint');
        if (hint) { hint.hidden = false; hint.textContent = ''; setTimeout(() => { hint.innerHTML = '<i class="fa-solid fa-circle-info" aria-hidden="true"></i> Paste a link or describe a place first.'; }, 30); }
        if (input) input.focus();
        return;
    }
    if (navigator.onLine === false) {
        // UX-E-02: don't spend a minute on a request that cannot leave the phone
        _aiAssistShowStatus('error', '⚠', "You're offline. Your text is saved here; try again when you're connected.");
        return;
    }
    _aiAssistParsedData = null;
    _aiAssistRetryFn    = null;
    _aiAssistFoundCount = 0;
    { const dn = document.getElementById('aiAssistDraftNote'); if (dn) dn.hidden = true; }
    _aiAssistStep1(text);
}

/* ── Cancel + timeouts (UX-E-02) ────────────────────────────────────────── */

function _aiAssistClearTimers() {
    _aiAssistTimers.forEach(clearTimeout);
    _aiAssistTimers = [];
    if (_aiAssistStep3Timer) { clearTimeout(_aiAssistStep3Timer); _aiAssistStep3Timer = null; }
}

// Start a guarded request: returns the AbortSignal and arms the 20 s / 60 s timers.
function _aiAssistArm(onTimeout) {
    _aiAssistClearTimers();
    if (_aiAssistAbort) { try { _aiAssistAbort.abort(); } catch (e) {} }
    _aiAssistAbort = (typeof AbortController === 'function') ? new AbortController() : null;
    const ctrl = _aiAssistAbort;
    _aiAssistTimers.push(setTimeout(function() {
        const subEl = document.getElementById('aiAssistProgressSub');
        if (subEl) subEl.textContent = 'Still working. This can take up to a minute.';
    }, _AI_ASSIST_SLOW_MS));
    _aiAssistTimers.push(setTimeout(function() {
        if (ctrl) { ctrl._s2gTimedOut = true; try { ctrl.abort(); } catch (e) {} }
        if (typeof onTimeout === 'function') onTimeout();
    }, _AI_ASSIST_TIMEOUT_MS));
    return ctrl ? ctrl.signal : undefined;
}

function _aiAssistCancel() {
    const ctrl = _aiAssistAbort;
    _aiAssistAbort = null;
    _aiAssistClearTimers();
    if (ctrl) { ctrl._s2gCancelled = true; try { ctrl.abort(); } catch (e) {} }
    _aiAssistParsedData = null;
    _aiAssistRetryFn    = null;
    _aiAssistShowPanel('form');          // draft is still in the field and in localStorage
    _aiAssistShowStatus('success', '✓', 'Stopped. Your text is still here.');
    const input = document.getElementById('aiAssistNotepadInput');
    if (input) setTimeout(function() { input.focus(); }, 50);
}

// True when this error came from our own Cancel (stay quiet) or timeout (handled by the timer)
function _aiAssistWasStopped(err, ctrl) {
    return !!(ctrl && (ctrl._s2gCancelled || ctrl._s2gTimedOut)) || (err && err.name === 'AbortError' && !ctrl);
}

// UX-E-04 (18 Dec 2026): people see four plain messages; the raw server text goes to the console.
// Before: server text was shown as-is, e.g. "…try switching to gemini-1.5-flash in
// AI_ASSIST_CONFIG. Raw: {…}" or "A server error occurred: SyntaxError…".
function _s2gAiError(raw, stage) {
    const txt = String(raw || '');
    if (txt) console.warn('[AI Assist] ' + stage + ' error:', txt);
    const offline = navigator.onLine === false || /failed to fetch|network|load failed|err_internet|timeout|timed out/i.test(txt);
    if (offline) return { title: 'Couldn\u2019t reach the server', detail: 'You might be offline. Your text is saved here; try again when you\u2019re connected.' };
    if (/429|quota|rate.?limit|too many|overload|busy|503|unavailable|resource.?exhausted/i.test(txt))
        return { title: 'The AI is busy', detail: 'Too many requests right now. Wait a minute and try again. Your text is saved.' };
    if (stage === 'read' && /parse|json|extract|no (spots|places|results)|could not|couldn.t|empty|invalid|unexpected token/i.test(txt))
        return { title: 'The AI couldn\u2019t read that', detail: 'Try adding the place name and city, or paste a single link.' };
    // UX-E-26 (batch 41, 23 Dec 2026): promise only what is kept. The text draft is kept on this phone; the AI's
    // answer is kept only while this sheet stays open (Try again reuses it, no second AI call); closing drops it.
    // Before: "…Tap Retry to save the same result." also shown after the sheet had been closed and reopened.
    if (stage === 'save') return { title: 'Couldn\u2019t save the spots', detail: 'Nothing was added. Your text is saved. Try again to add the spots.' };
    return { title: 'Something went wrong on our side', detail: 'Your text is saved. Try again in a moment.' };
}

/* ── Step 1: Gemini API ─────────────────────────────────────────────────── */

async function _aiAssistStep1(text) {
    _aiAssistShowPanel('progress');
    _aiAssistSetProgressStep(1);
    const signal = _aiAssistArm(function() {
        _aiAssistRetryFn = function() { _aiAssistStep1(text); };
        _aiAssistShowPanel('error');
        _aiAssistShowError('This is taking too long', 'Nothing was saved. Your text is still here. Try again in a moment.', true);
    });
    const ctrl = _aiAssistAbort;

    try {
        const resp = await fetch(API_URL, {
            method : 'POST',
            mode   : 'cors',
            body   : JSON.stringify({ action: 'ai_assist_process', input: text }),
            signal : signal,
        });
        const json = await resp.json();
        if (ctrl !== _aiAssistAbort) return;   // cancelled or superseded while waiting
        _aiAssistClearTimers();

        if (!json || json.result !== 'success') {
            _aiAssistRetryFn = function() { _aiAssistStep1(text); };
            _aiAssistShowPanel('error');
            const m = _s2gAiError((json && json.error) || 'no spots extracted', 'read');
            _aiAssistShowError(m.title, m.detail, true);
            return;
        }

        _aiAssistParsedData = Array.isArray(json.data) ? json.data : (json.data ? [json.data] : []); // array of spot objects
        _aiAssistFoundCount = _aiAssistParsedData.length;
        // UX-E-03 (batch 51, 24 Dec 2026): review before writing. Before: _aiAssistStep3(text) ran here, so the AI
        // answer went straight into the shared sheet. Now: the list is shown; only "Add N spots" calls step 3 with
        // the spots the user kept (and their edits). The backend already has the two actions (ai_assist_process,
        // ai_assist_write), so no Apps Script change is needed.
        if (!_aiAssistFoundCount) {
            _aiAssistRetryFn = function() { _aiAssistStep1(text); };
            _aiAssistShowPanel('error');
            _aiAssistShowError('No spots found in that', 'Nothing was saved. Try adding the place name and city, or paste a single link.', true);
            return;
        }
        _aiAssistShowReview(text);

    } catch (err) {
        if (_aiAssistWasStopped(err, ctrl) || ctrl !== _aiAssistAbort) return;
        _aiAssistClearTimers();
        _aiAssistRetryFn = function() { _aiAssistStep1(text); };
        const msg   = err && err.message ? err.message : String(err);
        _aiAssistShowPanel('error');
        const m = _s2gAiError(msg, 'read');
        _aiAssistShowError(m.title, m.detail, true);
    }
}

/* ── Step 3: Database write ─────────────────────────────────────────────── */

async function _aiAssistStep3(text) {
    _aiAssistSetProgressStep(3);
    { const subEl = document.getElementById('aiAssistProgressSub');   // UX-E-21 (batch 41): say what was found
      const n = Array.isArray(_aiAssistParsedData) ? _aiAssistParsedData.length : _aiAssistFoundCount;   // UX-E-03 (batch 51): the spots you kept
      if (subEl && n) subEl.textContent = n > 1 ? 'Adding ' + n + ' spots to your saved spots.' : 'Adding 1 spot to your saved spots.'; }
    const signal = _aiAssistArm(function() {
        // The write may still land on the server, so don't invite a blind retry that could add duplicates.
        _aiAssistRetryFn = function() { _aiAssistStep3(text); };
        _aiAssistShowPanel('error');
        // UX-E-26 (batch 57): with the batch 57 script a retry can't add them twice (client_id), so say that instead
        _aiAssistShowError('Saving is taking too long', window.s2gServerV() >= 57 ? 'The spots may still have been added. Trying again is safe: spots that already arrived aren\u2019t added twice.' : 'The spots may still have been added. Check Saved spots before you try again, so they aren\u2019t added twice.', true);   // UX-E-24 (batch 41): "Saved Spots" → "Saved spots"
    });
    const ctrl = _aiAssistAbort;

    // UX-E-26 (batch 57, 24 Dec 2026): each kept spot gets one client_id, stored on the spot so every retry sends the
    // same id; the batch 57 script skips ids it already has and returns their existing row ids. `user` → added_by.
    try { (_aiAssistParsedData || []).forEach(sp => { if (sp && typeof sp === 'object' && !sp.client_id) sp.client_id = window.s2gNewClientId('ai'); }); } catch (_) {}
    try {
        const resp = await fetch(API_URL, {
            method : 'POST',
            mode   : 'cors',
            body   : JSON.stringify({ action: 'ai_assist_write', data: _aiAssistParsedData, user: (typeof currentUser !== 'undefined' && currentUser) || '', review: _aiAssistReviewStats || undefined }),   // UX-E-03 (batch 51): review counts ride along (Measure line; the script ignores them today)
            signal : signal,
        });
        const json = await resp.json();
        window.s2gNoteServer(json);
        if (ctrl !== _aiAssistAbort) return;
        _aiAssistClearTimers();
        _aiAssistAbort = null;

        if (!json || json.result !== 'success') {
            // AI data still in _aiAssistParsedData — retry DB only, no Gemini re-call
            _aiAssistRetryFn = function() { _aiAssistStep3(text); };
            _aiAssistShowPanel('error');
            const m = _s2gAiError((json && json.error) || 'save failed', 'save');
            _aiAssistShowError(m.title, m.detail, true);
            return;
        }

        _aiAssistShowSuccess(json.count || 1, json.newIds || []);
        try { localStorage.removeItem(_AI_ASSIST_DRAFT_KEY); localStorage.removeItem(_AI_ASSIST_DRAFT_AT_KEY); } catch (e) {}
        _aiAssistParsedData = null;
        _aiAssistFoundCount = 0;
        _aiAssistRetryFn    = null;
        _aiAssistReview = null; _aiAssistReviewStats = null;   // UX-E-03 (batch 51)
        // UX-E-05 (batch 21): refresh the list now, so "View in Saved spots" lands on the new rows.
        window.__s2gAddSync = (typeof window.s2gRunSync === 'function') ? Promise.resolve(window.s2gRunSync({ source: 'add' })) : syncData(true);

    } catch (err) {
        if (_aiAssistWasStopped(err, ctrl) || ctrl !== _aiAssistAbort) return;
        _aiAssistClearTimers();
        _aiAssistRetryFn = function() { _aiAssistStep3(text); };
        const msg = err && err.message ? err.message : String(err);
        _aiAssistShowPanel('error');
        const m = _s2gAiError(msg, 'save');
        _aiAssistShowError(m.title, m.detail, true);
    }
}

/* ── Retry ──────────────────────────────────────────────────────────────── */

function _aiAssistRetry() {
    if (typeof _aiAssistRetryFn === 'function') {
        _aiAssistShowPanel('progress');
        _aiAssistRetryFn();
    }
}

/* ── Panel switcher ─────────────────────────────────────────────────────── */

function _aiAssistShowPanel(panel) {
    const formEl     = document.getElementById('aiAssistFormPanel');
    const progressEl = document.getElementById('aiAssistProgressPanel');
    const errorEl    = document.getElementById('aiAssistErrorPanel');
    const reviewEl   = document.getElementById('aiAssistReviewPanel');   // UX-E-03 (batch 51)
    const closeBtn   = document.getElementById('aiAssistCloseBtn');

    if (formEl)     formEl.style.display     = 'none';
    if (reviewEl)   reviewEl.style.display   = 'none';
    if (progressEl) progressEl.style.display = 'none';
    if (errorEl)    errorEl.style.display    = 'none';

    if (panel === 'form') {
        if (formEl)   formEl.style.display   = 'flex';
        if (closeBtn) closeBtn.style.display = '';
        _aiAssistIsProcessing = false;
    } else if (panel === 'progress') {
        if (progressEl) progressEl.style.display = 'flex';
        if (closeBtn)   closeBtn.style.display   = 'none'; // the visible way out is the Cancel button (UX-E-02)
        const cancelBtn = document.getElementById('aiAssistCancelBtn');
        if (cancelBtn) cancelBtn.style.display = '';
        _aiAssistIsProcessing = true;
    } else if (panel === 'error') {
        if (errorEl)  errorEl.style.display  = 'flex';
        if (closeBtn) closeBtn.style.display = '';         // allow close on failure
        _aiAssistIsProcessing = false;
    } else if (panel === 'review') {   // UX-E-03 (batch 51): closing here writes nothing
        if (reviewEl) reviewEl.style.display = 'flex';
        if (closeBtn) closeBtn.style.display = '';
        _aiAssistIsProcessing = false;
    }
    // UX-E-39 (batch 51): the mode switch only shows on the text step (not while reading, reviewing or saving)
    { const m = document.querySelector('#aiAssistNotepadModal .v6-add-modes'); if (m) m.hidden = panel !== 'form'; }
}

/* ── Progress step UI ───────────────────────────────────────────────────── */

function _aiAssistSetProgressStep(step) {
    const cfg = _AI_ASSIST_STEPS[step];
    if (!cfg) return;

    const titleEl = document.getElementById('aiAssistProgressTitle');
    const subEl   = document.getElementById('aiAssistProgressSub');
    if (titleEl) { titleEl.textContent = cfg.title; titleEl.style.color = ''; }
    if (subEl)   subEl.textContent   = cfg.sub;
    // UX-E-02: Cancel is offered while the AI reads (steps 1-2). During the save (step 3)
    // stopping could leave a half-known result, so the 60 s timeout is the way out instead.
    const cancelBtn = document.getElementById('aiAssistCancelBtn');
    if (cancelBtn) cancelBtn.style.display = step >= 3 ? 'none' : '';
    const viewBtn = document.getElementById('aiAssistViewBtn'); if (viewBtn) viewBtn.style.display = 'none';   // UX-E-05 (batch 21)

    // UX-E-21 (batch 41): dot states follow the title. Reading (step 1) → [active, pending, pending];
    // Saving (step 3) → [done, active, pending]; success (_aiAssistShowSuccess) → all done, title "N spots added".
    // UX-E-03 (batch 51, 24 Dec 2026): dots are Reading → Review → Added. Saving (step 3) = [done, done, active].
    _aiAssistUpdateStepDot(1, step === 1 ? 'active' : 'done');
    _aiAssistUpdateStepDot(2, step < 3 ? 'pending' : 'done');
    _aiAssistUpdateStepDot(3, step < 3 ? 'pending' : 'active');

    const c1 = document.getElementById('aiAssistConnector1');
    const c2 = document.getElementById('aiAssistConnector2');
    if (c1) c1.style.width = step >= 3 ? '100%' : '0';
    if (c2) c2.style.width = step >= 3 ? '100%' : '0';

    // Restore wand icon/animation (in case a previous success changed it)
    const icon = document.getElementById('aiAssistProgressCenterIcon');
    if (icon) {
        icon.className        = 'fa-solid fa-wand-magic-sparkles text-violet-400';
        icon.style.fontSize   = '22px';
        icon.style.animation  = 'aiAssistIconFloat 2.4s ease-in-out infinite';
        icon.style.color      = '';
    }
    const wrap = document.getElementById('aiAssistProgressIconWrap');
    if (wrap) {
        wrap.style.background = 'linear-gradient(135deg,rgba(124,58,237,0.18),rgba(219,39,119,0.12))';
        wrap.style.border     = '1px solid rgba(124,58,237,0.22)';
    }
}

function _aiAssistShowSuccess(count, newIds) {
    const titleEl = document.getElementById('aiAssistProgressTitle');
    const subEl   = document.getElementById('aiAssistProgressSub');
    const isMulti = count && count > 1;
    if (titleEl) {
        // UX-E-05 (batch 21, 21 Dec 2026): outcome words, no sheet internals.
        // Before: "2 spots added!" / "2 locations saved to Database (IDs #813–#817)", "Saved to Database (Row #812)",
        // and the list was not refreshed. Now: "2 spots added" / "They’re in your saved spots." (one: "Spot added" / "Saved to your spots.") + "View in Saved spots".
        titleEl.textContent = isMulti ? count + ' spots added' : 'Spot added';
        titleEl.style.color = '#86efac';
    }
    if (subEl) subEl.textContent = isMulti ? 'They\u2019re in your saved spots.' : 'Saved to your spots.';
    if (typeof window.s2gOnSpotSaved === 'function') { try { window.s2gOnSpotSaved({ ai: true, quiet: true }); } catch (_) {} }   // UX-A-32 (batch 48): AI Assist saves count too (card shows after the sheet closes)
    const viewBtn = document.getElementById('aiAssistViewBtn');
    if (viewBtn) {
        viewBtn.style.display = '';
        viewBtn.onclick = function () {
            closeAIAssistNotepad();
            const first = newIds && newIds.length ? newIds[0] : null;
            Promise.resolve(window.__s2gAddSync).catch(function () {}).then(function () {
                if (typeof window.v6SpotsReveal === 'function') window.v6SpotsReveal({ rowid: first });
                else if (typeof switchMasterMenuDashboardTab === 'function') switchMasterMenuDashboardTab('list');
            });
        };
        setTimeout(function () { try { viewBtn.focus(); } catch (_) {} }, 50);
    }

    _aiAssistUpdateStepDot(1, 'done');
    _aiAssistUpdateStepDot(2, 'done');
    _aiAssistUpdateStepDot(3, 'done');
    const c1 = document.getElementById('aiAssistConnector1');
    const c2 = document.getElementById('aiAssistConnector2');
    if (c1) c1.style.width = '100%';
    if (c2) c2.style.width = '100%';

    // Swap animated wand for a green checkmark
    const icon = document.getElementById('aiAssistProgressCenterIcon');
    if (icon) {
        icon.className       = 'fa-solid fa-check';
        icon.style.fontSize  = '22px';
        icon.style.animation = 'none';
        icon.style.color     = '#86efac';
    }
    const wrap = document.getElementById('aiAssistProgressIconWrap');
    if (wrap) {
        wrap.style.background = 'rgba(34,197,94,0.12)';
        wrap.style.border     = '1px solid rgba(34,197,94,0.28)';
    }

    // Processing is done — re-enable the X button and backdrop dismiss
    _aiAssistIsProcessing = false;
    _aiAssistClearTimers();
    const cancelBtn = document.getElementById('aiAssistCancelBtn');
    if (cancelBtn) cancelBtn.style.display = 'none';
    const closeBtn = document.getElementById('aiAssistCloseBtn');
    if (closeBtn) closeBtn.style.display = '';
}

function _aiAssistUpdateStepDot(n, state) {
    const dot   = document.getElementById('aiAssistStep'     + n + 'Dot');
    const icon  = document.getElementById('aiAssistStepIcon' + n);
    const label = document.getElementById('aiAssistStepLabel' + n);
    if (!dot) return;

    const ICONS = { 1: 'fa-wand-magic-sparkles', 2: 'fa-list-check', 3: 'fa-check' };   // UX-E-03 (batch 51): dot 2 = Review   // UX-E-21 (batch 41): no database icon

    if (state === 'active') {
        dot.style.cssText   = 'background:rgba(124,58,237,0.18);border:2px solid rgba(124,58,237,0.55);animation:aiAssistStepDotPulse 1.2s ease-in-out infinite;width:2rem;height:2rem;border-radius:9999px;display:flex;align-items:center;justify-content:center;margin-bottom:6px;transition:all 0.3s;';
        if (icon)  { icon.className = 'fa-solid ' + ICONS[n]; icon.style.color = '#a78bfa'; icon.style.fontSize = '9px'; }
        if (label) label.style.color = '#a78bfa';
    } else if (state === 'done') {
        dot.style.cssText   = 'background:rgba(124,58,237,0.22);border:2px solid rgba(124,58,237,0.55);animation:none;width:2rem;height:2rem;border-radius:9999px;display:flex;align-items:center;justify-content:center;margin-bottom:6px;transition:all 0.3s;';
        if (icon)  { icon.className = 'fa-solid fa-check'; icon.style.color = '#a78bfa'; icon.style.fontSize = '9px'; }
        if (label) label.style.color = '#a78bfa';
    } else {
        dot.style.cssText   = 'background:rgba(30,41,59,0.9);border:2px solid rgba(51,65,85,0.5);animation:none;width:2rem;height:2rem;border-radius:9999px;display:flex;align-items:center;justify-content:center;margin-bottom:6px;transition:all 0.3s;';
        if (icon)  { icon.className = 'fa-solid ' + ICONS[n]; icon.style.color = '#475569'; icon.style.fontSize = '9px'; }
        if (label) label.style.color = '#8c95a8';   // UX-E-22 (batch 21): was #475569 (~2.3:1), now text-3 (≥4.5:1)
    }
}

/* ── Error panel ────────────────────────────────────────────────────────── */

function _aiAssistShowError(title, detail, showRetry) {
    const t   = document.getElementById('aiAssistErrorTitle');
    const d   = document.getElementById('aiAssistErrorDetail');
    const btn = document.getElementById('aiAssistRetryBtn');
    if (t)   t.textContent = title;
    if (d)   d.textContent = detail;
    if (btn) btn.style.display = (showRetry && typeof _aiAssistRetryFn === 'function') ? '' : 'none';
}

/* ── Form panel helpers ─────────────────────────────────────────────────── */

function _aiAssistOnInput() {
    const input = document.getElementById('aiAssistNotepadInput');
    if (input) {
        try {
            if (input.value) { localStorage.setItem(_AI_ASSIST_DRAFT_KEY, input.value); localStorage.setItem(_AI_ASSIST_DRAFT_AT_KEY, String(Date.now())); }
            else { localStorage.removeItem(_AI_ASSIST_DRAFT_KEY); localStorage.removeItem(_AI_ASSIST_DRAFT_AT_KEY); }
        } catch (e) {}
    }
    { const dn = document.getElementById('aiAssistDraftNote'); if (dn && !(input && input.value.trim())) dn.hidden = true; }   // UX-E-26 (batch 41)
    _aiAssistSyncSubmitBtn();
}

// UX-E-26 (batch 41, 23 Dec 2026): "Clear" beside "Draft restored" empties the box and forgets the draft.
function _aiAssistClearDraft() {
    const input = document.getElementById('aiAssistNotepadInput');
    if (input) input.value = '';
    try { localStorage.removeItem(_AI_ASSIST_DRAFT_KEY); localStorage.removeItem(_AI_ASSIST_DRAFT_AT_KEY); } catch (e) {}
    const dn = document.getElementById('aiAssistDraftNote'); if (dn) dn.hidden = true;
    _aiAssistSyncSubmitBtn();
    if (input) input.focus();
}

function _aiAssistSyncSubmitBtn() {
    const input = document.getElementById('aiAssistNotepadInput');
    const btn   = document.getElementById('aiAssistSubmitBtn');
    if (!btn || !input) return;
    const hasText = input.value.trim().length > 0;
    // UX-E-23 (batch 33, 23 Dec 2026): the dim state is real for assistive tech (aria-disabled → "dimmed"),
    // but the button stays focusable and tappable so a tap explains what's missing instead of doing nothing.
    // Before: opacity .45 + pointer-events:none only (announced as enabled; Enter still submitted).
    btn.style.opacity       = hasText ? '1'    : '0.45';
    btn.style.pointerEvents = 'auto';
    btn.setAttribute('aria-disabled', String(!hasText));
    const hint = document.getElementById('aiAssistEmptyHint');
    if (hint && hasText) hint.hidden = true;
}

// UX-0-15 (batch 59, 24 Dec 2026): AI Assist status goes through the one inline banner (s2gBanner → .v6-inline).
// Before: inline-styled green/red div with an emoji icon. Now: same text and tone (success → ok ✓, error → error, role=alert).
function _aiAssistShowStatus(type, icon, text) {
    const banner = document.getElementById('aiAssistStatusBanner');
    if (!banner) return;
    banner.classList.remove('hidden');
    if (typeof window.s2gBanner === 'function') { window.s2gBanner(banner, { tone: type === 'success' ? 'ok' : 'error', text }); return; }
    banner.textContent = (icon ? icon + ' ' : '') + text;
}

function _aiAssistHideStatus() {
    const banner = document.getElementById('aiAssistStatusBanner');
    if (banner) { banner.classList.add('hidden'); banner.textContent = ''; }
}

/* ── FAB Radial Satellite Menu ───────────────────────────────────────────────
   toggleFabMenu()      — toggled by the main + button; opens / closes the arc.
   closeFabMenuIfOpen() — call from any code that should dismiss the menu as a
                          side-effect (e.g. tab switches, overlay opens).
   Outside-tap listener — capture-phase so it fires before any child onclick;
                          skips the event if the target lives inside the FAB group.
────────────────────────────────────────────────────────────────────────────── */
let _fabMenuOpen = false;

function toggleFabMenu() {
    _fabMenuOpen = !_fabMenuOpen;

    // Toggle .fab-open on every satellite
    document.querySelectorAll('.fab-satellite').forEach(el =>
        el.classList.toggle('fab-open', _fabMenuOpen)
    );

    // Cone glow
    const glow = document.getElementById('fabConeGlow');
    if (glow) glow.classList.toggle('fab-open', _fabMenuOpen);

    // Rotate + icon 45° → becomes × when open; reset when closed
    const icon = document.getElementById('fabPlusIcon');
    if (icon) icon.style.transform = _fabMenuOpen ? 'rotate(45deg)' : '';
    _s2gSyncFabA11y();
}

// UX-B-03 (17 Dec 2026): the "+" button has a name and state; closed satellites are out of the
// tab/swipe order. Before: unnamed button, no aria-expanded, invisible satellites still focusable.
function _s2gSyncFabA11y() {
    const btn = document.getElementById('globalFloatingActionPlusButton');
    if (btn) {
        btn.setAttribute('aria-expanded', String(!!_fabMenuOpen));
        btn.setAttribute('aria-label', _fabMenuOpen ? 'Close add menu' : 'Add a spot or plan a route');   // UX-B-04 (batch 39); UX-E-39 (batch 51): two actions now
    }
    document.querySelectorAll('.fab-satellite').forEach(el => {
        if (_fabMenuOpen) { el.removeAttribute('inert'); el.removeAttribute('aria-hidden'); }
        else { el.setAttribute('inert', ''); el.setAttribute('aria-hidden', 'true'); }
    });
    if (!_fabMenuOpen && btn && document.activeElement && document.activeElement.classList && document.activeElement.classList.contains('fab-satellite')) {
        try { btn.focus({ preventScroll: true }); } catch (_) {}   // return focus to the "+" on close
    }
    // UX-B-04 (batch 39, 23 Dec 2026): focus moves to the first labelled row on open (Add a spot)
    if (_fabMenuOpen) setTimeout(() => { if (_fabMenuOpen) { const f = document.querySelector('.fab-satellite[data-fab-i="0"]'); try { f && f.focus({ preventScroll: true }); } catch (_) {} } }, 60);
}
// UX-B-04 (batch 39, 23 Dec 2026): ↑/↓/Home/End move between the labelled rows; a tap on the dimmed map closes.
document.addEventListener('keydown', e => {
    if (!_fabMenuOpen || !e.target.classList || !e.target.classList.contains('fab-satellite')) return;
    const items = Array.from(document.querySelectorAll('.fab-satellite')).sort((a, b) => (+a.dataset.fabI || 0) - (+b.dataset.fabI || 0));
    const i = items.indexOf(e.target); let j = -1;
    if (e.key === 'ArrowDown') j = (i + 1) % items.length; else if (e.key === 'ArrowUp') j = (i - 1 + items.length) % items.length;
    else if (e.key === 'Home') j = 0; else if (e.key === 'End') j = items.length - 1;
    if (j >= 0) { e.preventDefault(); items[j].focus(); }
});
document.addEventListener('DOMContentLoaded', () => { const g = document.getElementById('fabConeGlow'); if (g) g.addEventListener('click', () => closeFabMenuIfOpen()); });
document.addEventListener('DOMContentLoaded', () => { try { _s2gSyncFabA11y(); } catch (_) {} });

function closeFabMenuIfOpen() {
    if (_fabMenuOpen) toggleFabMenu();
}

// ── FAB visibility when drawers are open ─────────────────────────────────────
/**
 * Hides or shows the main FAB button.
 * Satellite buttons are already invisible in their default (closed) state;
 * we close the arc first so no satellite lingers on screen.
 */
function _setFabsVisible(visible) {
    const mainBtn = document.getElementById('globalFloatingActionPlusButton');
    if (!mainBtn) return;
    if (visible) {
        mainBtn.classList.remove('fab-drawer-suppressed');
    } else {
        closeFabMenuIfOpen(); // collapse arc before hiding the anchor button
        mainBtn.classList.add('fab-drawer-suppressed');
    }
}

/**
 * Re-checks whether any drawer is currently open and updates FAB visibility.
 * Call this in every drawer close handler so FABs only reappear when the
 * last open drawer has been dismissed.
 */
function _updateFabVisibility() {
    const anyOpen = [
        document.getElementById('weatherDrawerOverlay'),
        document.getElementById('unifiedFilterSheetOverlay'),
        document.getElementById('currencyDrawerOverlay'),
    ].some(el => el && !el.classList.contains('hidden'));
    _setFabsVisible(!anyOpen);
}

// Dismiss the FAB menu on any tap outside the FAB group
document.addEventListener('click', function _fabOutsideClose(e) {
    if (!_fabMenuOpen) return;
    const mainBtn = document.getElementById('globalFloatingActionPlusButton');
    const sats    = Array.from(document.querySelectorAll('.fab-satellite'));
    const inGroup = (mainBtn && mainBtn.contains(e.target))
                 || sats.some(s => s.contains(e.target));
    if (!inGroup) toggleFabMenu();
}, true /* capture phase — fires before child onclick handlers */);

// UX-E-25 (batch 41, 23 Dec 2026): "Star this spot" is a role=switch (aria-checked + ✓ knob, batch 28 style).
// Before: a pill swapping "Normal" ↔ "★ Starred" with no aria state, never reset after a save.
function s2gSetFormStar(on) {
    formPriorityState = on ? "Starred" : "Normal";
    const btn = document.getElementById('form-priority-btn');
    if (btn) btn.setAttribute('aria-checked', String(!!on));
}
function toggleFormPriorityState() { s2gSetFormStar(formPriorityState !== "Starred"); }

// ----------------- FILTERS & LIST VIEW -----------------
function setPriorityFilterState(shouldShowStarredOnly) {
    killLiveSpeechBubbleHUDState();
    if (activeTabID === 'itinerary') {
        // On the itinerary tab the toggle filters itinerary master cards,
        // not saved spots — delegate to the itinerary-specific setter.
        if (typeof setItinFilterState === 'function') setItinFilterState(shouldShowStarredOnly);
        syncPriorityFilterViewModeUI();
        return;
    }
    showStarredOnly = shouldShowStarredOnly;
    localStorage.setItem('compass_starred_only', JSON.stringify(showStarredOnly));
    syncPriorityFilterViewModeUI();
    renderList();
    if(typeof plotDynamicMarkersOnCanvasMap === 'function') plotDynamicMarkersOnCanvasMap();
}

// ── Priority capsule toggle — bounce animation ──────────────────────────────
let _priorityToggleLocked = false;

function _setPriorityToggleCell(el, isStarred) {
    const track = document.getElementById('priorityToggleTrack');
    if (!track) return;
    if (isStarred) {
        track.classList.add('is-starred');
    } else {
        track.classList.remove('is-starred');
    }
}

function togglePriorityFilterCapsule() {
    if (_priorityToggleLocked) return;
    _priorityToggleLocked = true;

    const isItinTab  = activeTabID === 'itinerary';
    const curStarred = isItinTab
        ? (typeof itinShowStarredOnly !== 'undefined' ? itinShowStarredOnly : false)
        : showStarredOnly;
    const nextStarred = !curStarred;

    // Commit state immediately — _setPriorityToggleCell (called via
    // syncPriorityFilterViewModeUI inside setPriorityFilterState) updates
    // the pill content and the border glow in the same synchronous frame.
    setPriorityFilterState(nextStarred);

    // Release lock after the thumb slide animation completes (280ms + margin).
    setTimeout(() => { _priorityToggleLocked = false; }, 320);
}

function syncPriorityFilterViewModeUI() {
    // On the itinerary tab reflect the itinerary-specific star filter;
    // on all other tabs reflect the saved-spots star filter.
    const isStarred = (activeTabID === 'itinerary')
        ? (typeof itinShowStarredOnly !== 'undefined' ? itinShowStarredOnly : false)
        : showStarredOnly;
    _setPriorityToggleCell(null, isStarred);
}

function calculateSmartCityDefaultFilters() {
    const container = document.getElementById('cityHUDChecklistContainer');
    if (!container) return; container.innerHTML = '';
    let citySet = new Set();
    // On the itinerary tab build the city list from itinerary data, not spots.
    if (activeTabID === 'itinerary') {
        if (typeof savedItineraries !== 'undefined') {
            savedItineraries.forEach(itin => {
                if (itin.city && String(itin.city).trim() !== '') citySet.add(itin.city.trim());
            });
        }
    } else {
        travelSpots.forEach(spot => { if (spot.city && String(spot.city).trim() !== "") citySet.add(spot.city.trim()); });
    }
    if (citySet.size === 0) {
        container.innerHTML = `<div class="text-slate-500 text-[11px] p-2">No cities recorded</div>`; return;
    }
    citySet.forEach(city => {
        const label = document.createElement('label');
        label.className = "flex items-center justify-between p-2 rounded-lg hover:bg-slate-800 cursor-pointer";
        const isChecked = checkedCitiesStateArray.includes(city);
        label.innerHTML = `<span class="truncate pr-2">${city}</span><input type="checkbox" value="${city}" ${isChecked ? 'checked' : ''} onchange="handleCityHUDCheckboxEventToggle(this)" class="w-3.5 h-3.5 accent-pink-500 rounded bg-slate-950">`;
        container.appendChild(label);
    });
    updateCityHUDTriggerButtonLabelText();
}

function handleCityHUDCheckboxEventToggle(checkboxElement) {
    const val = checkboxElement.value;
    if (checkboxElement.checked) { if(!checkedCitiesStateArray.includes(val)) checkedCitiesStateArray.push(val); }
    else { checkedCitiesStateArray = checkedCitiesStateArray.filter(c => c !== val); }
    localStorage.setItem('compass_active_cities', JSON.stringify(checkedCitiesStateArray));
    updateCityHUDTriggerButtonLabelText();
    if (activeTabID === 'itinerary') {
        // On the itinerary tab, re-render the itinerary master list
        if (typeof renderItineraryMasterDashboardWorkspace === 'function') renderItineraryMasterDashboardWorkspace();
    } else {
        renderList();
        if(typeof plotDynamicMarkersOnCanvasMap === 'function') plotDynamicMarkersOnCanvasMap();
        // City filter changed — re-evaluate hidden spot proximity
        if (typeof checkForNearbyHiddenSpots === 'function') checkForNearbyHiddenSpots();
    }
}

function clearAllSelectedCityCheckboxes() {
    checkedCitiesStateArray = []; localStorage.setItem('compass_active_cities', JSON.stringify([]));
    const checkboxes = document.getElementById('cityHUDChecklistContainer').querySelectorAll('input[type="checkbox"]');
    checkboxes.forEach(cb => cb.checked = false);
    updateCityHUDTriggerButtonLabelText();
    if (activeTabID === 'itinerary') {
        // On the itinerary tab, re-render the itinerary master list
        if (typeof renderItineraryMasterDashboardWorkspace === 'function') renderItineraryMasterDashboardWorkspace();
    } else {
        renderList();
        if(typeof plotDynamicMarkersOnCanvasMap === 'function') plotDynamicMarkersOnCanvasMap();
        // City filter cleared — no hidden spots possible, dismiss any active HUD
        if (typeof clearHiddenPinsSystemHUD === 'function') clearHiddenPinsSystemHUD();
    }
}

function updateCityHUDTriggerButtonLabelText() {
    const textNode = document.getElementById('cityHUDTriggerText');
    const btn = document.getElementById('cityFilterHUDTriggerBtn');
    const count = checkedCitiesStateArray.length;
    if (count === 0) {
        if (textNode) textNode.innerText = "All cities";   // UX-0-12 (batch 35, 23 Dec 2026): sentence case
        if (btn) btn.className = "w-full bg-slate-950 border border-slate-800/80 rounded-xl h-[38px] px-2 text-center text-[11px] font-black text-slate-300 flex items-center justify-center gap-1 truncate shadow-inner";
    } else {
        if (textNode) textNode.innerText = count === 1 ? checkedCitiesStateArray[0] : `Cities (${count})`;
        if (btn) btn.className = "w-full bg-pink-500/10 border border-pink-500/30 rounded-xl h-[38px] px-2 text-center text-[11px] font-black text-pink-400 flex items-center justify-center gap-1 truncate shadow-inner";
    }
    // Sync the unified filter capsule badge whenever the city filter changes
    if (typeof updateFilterCapsuleBadge === 'function') updateFilterCapsuleBadge();
    // Refresh the public-holiday notifier for the newly selected city
    updateHolidayNotifierVisibility();
}

function buildDynamicShoppingCheckboxList() {
    const scrollContainer = document.getElementById('checkboxScrollRegionContainer');
    const stickyPanel = document.getElementById('hideCompletedTargetRowContainer');
    if(!scrollContainer || !stickyPanel) return;
    scrollContainer.innerHTML = ''; stickyPanel.innerHTML = '';
    
    let uniqueCategories = new Set();
    travelSpots.forEach(spot => { if (spot.category) spot.category.split(',').forEach(c => uniqueCategories.add(c.trim())); });
    
    uniqueCategories.forEach(cat => {
        if(!cat) return;
        const label = document.createElement('label');
        label.className = "flex items-center justify-between p-2 rounded-lg hover:bg-slate-800 cursor-pointer";
        label.innerHTML = `<span class="truncate pr-2">${cat}</span><input type="checkbox" value="${cat}" ${checkedFilterStateArray.includes(cat) ? 'checked' : ''} onchange="handleCheckboxToggleEvent(this)" class="w-3.5 h-3.5 accent-pink-500 rounded bg-slate-950">`;
        scrollContainer.appendChild(label);
    });

    const hideCompletedLabel = document.createElement('label');
    hideCompletedLabel.className = "flex items-center justify-between p-2 rounded-lg bg-pink-500/5 hover:bg-pink-500/10 text-pink-400 cursor-pointer text-xs font-bold w-full";
    hideCompletedLabel.innerHTML = `<span class="truncate pr-2 font-black">Hide completed</span><input type="checkbox" id="hideCompletedFilterSystemCheckbox" ${hideCompletedSpotsStateBool ? 'checked' : ''} onchange="handleHideCompletedStateToggleCheckboxEvent(this)" class="w-3.5 h-3.5 accent-pink-500 rounded bg-slate-950">`;
    stickyPanel.appendChild(hideCompletedLabel);
    updateHeaderBadgeHUDCounters();
}

function handleCheckboxToggleEvent(checkboxElement) {
    const val = checkboxElement.value;
    if (checkboxElement.checked) { if(!checkedFilterStateArray.includes(val)) checkedFilterStateArray.push(val); }
    else { checkedFilterStateArray = checkedFilterStateArray.filter(i => i !== val); }
    // Selecting a category is mutually exclusive with an itinerary day filter — clear it
    // and also reset the city filter that was auto-applied alongside it.
    if (activeItineraryFilter) {
        activeItineraryFilter = null;
        localStorage.removeItem('compass_itinerary_filter');
        clearAllSelectedCityCheckboxes();
    }
    localStorage.setItem('compass_active_filters', JSON.stringify(checkedFilterStateArray));
    updateHeaderBadgeHUDCounters(); renderList();
    if(typeof plotDynamicMarkersOnCanvasMap === 'function') plotDynamicMarkersOnCanvasMap();
    // If type filter changed, re-evaluate whether nearby hidden spots need alerting
    if (typeof checkForNearbyHiddenSpots === 'function') checkForNearbyHiddenSpots();
}

function handleHideCompletedStateToggleCheckboxEvent(checkboxElement) {
    hideCompletedSpotsStateBool = checkboxElement.checked;
    localStorage.setItem('compass_hide_completed', JSON.stringify(hideCompletedSpotsStateBool));
    renderList(); 
    if(typeof plotDynamicMarkersOnCanvasMap === 'function') plotDynamicMarkersOnCanvasMap();
}

function clearAllFilterCheckboxes() {
    // Capture before clearing — city filter should only be reset when the itinerary
    // filter was active (it auto-applied the city).  Pure category filters should
    // leave the city filter untouched.
    const _hadItinFilter = !!activeItineraryFilter;
    checkedFilterStateArray = [];
    activeItineraryFilter = null;
    localStorage.setItem('compass_active_filters', JSON.stringify([]));
    localStorage.removeItem('compass_itinerary_filter');
    const checkboxes = document.getElementById('checkboxScrollRegionContainer').querySelectorAll('input[type="checkbox"]');
    checkboxes.forEach(cb => cb.checked = false);
    if (_hadItinFilter) clearAllSelectedCityCheckboxes();
    updateHeaderBadgeHUDCounters(); renderList();
    if(typeof plotDynamicMarkersOnCanvasMap === 'function') plotDynamicMarkersOnCanvasMap();
    // Type filter cleared — no hidden spots possible, dismiss any active HUD
    if (typeof clearHiddenPinsSystemHUD === 'function') clearHiddenPinsSystemHUD();
}

/**
 * Apply an itinerary-day filter from the bottom-sheet selector.
 * Called by itinerary.js after the user picks a day with spots.
 *
 * Side-effects:
 *  - Clears category checkboxes (mutually exclusive with itinerary filter)
 *  - Auto-applies the itinerary's city if no city filter is currently active
 *  - Persists both filter states to localStorage
 *  - Re-renders the list + map markers
 *  - Triggers map auto-pan (delayed to let the sheet close animation finish)
 */
function applyItineraryDayFilter(itineraryId, dayIndex) {
    // Clear category filter — mutually exclusive
    checkedFilterStateArray = [];
    localStorage.setItem('compass_active_filters', JSON.stringify([]));
    const _cbs = document.getElementById('checkboxScrollRegionContainer')?.querySelectorAll('input[type="checkbox"]');
    if (_cbs) _cbs.forEach(cb => cb.checked = false);

    // Set itinerary filter
    activeItineraryFilter = { itineraryId, dayIndex };
    localStorage.setItem('compass_itinerary_filter', JSON.stringify(activeItineraryFilter));

    // Auto-apply city if no city filter is currently active
    if (checkedCitiesStateArray.length === 0 && typeof savedItineraries !== 'undefined') {
        const _itin = savedItineraries.find(i => i.id === itineraryId);
        if (_itin?.city) {
            checkedCitiesStateArray = [_itin.city];
            localStorage.setItem('compass_active_cities', JSON.stringify(checkedCitiesStateArray));
            if (typeof updateCityHUDTriggerButtonLabelText === 'function') updateCityHUDTriggerButtonLabelText();
            // Sync city checkbox UI if the city dropdown is open
            const _cityBoxes = document.querySelectorAll('#cityHUDChecklistContainer input[type="checkbox"]');
            _cityBoxes.forEach(cb => { cb.checked = checkedCitiesStateArray.includes(cb.value); });
        }
    }

    // Re-render
    updateHeaderBadgeHUDCounters();
    renderList();
    if (typeof plotDynamicMarkersOnCanvasMap === 'function') plotDynamicMarkersOnCanvasMap();

    // Close both sheets
    if (typeof closeItineraryFilterSheets === 'function') closeItineraryFilterSheets();

    // Auto-pan map after sheet close animation completes (380 ms)
    setTimeout(() => {
        if (typeof autoFitMapToItineraryDaySpots === 'function') autoFitMapToItineraryDaySpots();
    }, 380);
}

function updateHeaderBadgeHUDCounters() {
    const badge = document.getElementById('activeFilterBadgeCount');
    const btn = document.getElementById('filterMenuTriggerBtn');
    // btn may be a ghost element (display:none) — guard defensively
    const count = checkedFilterStateArray.length + (activeItineraryFilter ? 1 : 0);
    if(count > 0) {
        if(badge) { badge.innerText = count; badge.classList.remove('hidden'); }
        if(btn) btn.className = "w-full bg-pink-500/10 border border-pink-500/30 rounded-xl h-[38px] text-center text-[11px] font-black text-pink-400 flex items-center justify-center gap-1 shadow-inner";
    } else {
        if(badge) badge.classList.add('hidden');
        if(btn) btn.className = "w-full bg-slate-950 border border-slate-800/80 rounded-xl h-[38px] text-center text-[11px] font-black text-slate-300 flex items-center justify-center gap-1 shadow-inner";
    }
    // Itinerary-specific badge on the Type Filter dropdown row
    const itinBadge = document.getElementById('itinTypeBadge');
    if (itinBadge) {
        if (activeItineraryFilter) { itinBadge.classList.remove('hidden'); }
        else { itinBadge.classList.add('hidden'); }
    }
    // Sync the unified filter capsule badge whenever type/itin filter changes
    if (typeof updateFilterCapsuleBadge === 'function') updateFilterCapsuleBadge();
}

// ── Unified Filter Bottom Sheet ───────────────────────────────────────────────
// City icon map — FA solid class for popular destinations (text-only fallback
// for any city not listed here).
const _CITY_FILTER_ICONS = {
    'Paris':        'fa-tower-observation',
    'London':       'fa-crown',
    'Rome':         'fa-landmark-dome',
    'New York':     'fa-city',
    'Tokyo':        'fa-torii-gate',
    'Barcelona':    'fa-sun',
    'Amsterdam':    'fa-bicycle',
    'Dubai':        'fa-star-and-crescent',
    'Sydney':       'fa-opera',
    'Bangkok':      'fa-bahai',
    'Vienna':       'fa-music',
    'Prague':       'fa-chess-rook',
    'Istanbul':     'fa-mosque',
    'Lisbon':       'fa-tram',
    'Berlin':       'fa-tv',
    'Madrid':       'fa-guitar',
    'Athens':       'fa-building-columns',
    'Cairo':        'fa-monument',
    'Singapore':    'fa-map-pin',
    'Mumbai':       'fa-gopuram',
    'Delhi':        'fa-gopuram',
};

let _filterSheetCurrentPage = 1;

function openUnifiedFilterSheet(event) {
    if (event) event.stopPropagation();
    killLiveSpeechBubbleHUDState();
    closeFabMenuIfOpen();
    _setFabsVisible(false); // hide FAB while filter sheet is open
    closeAllActiveHUDDropdownOverlays();

    // Always open on page 1 so the user sees and can change the city
    _filterSheetCurrentPage = 1;
    const page1 = document.getElementById('filterSheetPage1Scroll');
    if (page1) page1.scrollTop = 0;        // reset scroll so top fade starts hidden
    _buildFilterSheetCityGrid();           // → calls _filterSheetSyncFades via rAF
    const inner = document.getElementById('filterSheetPagesInner');
    if (inner) inner.style.transform = 'translateX(0)';
    const headerIcon = document.getElementById('filterSheetHeaderIcon');
    if (headerIcon) headerIcon.style.display = '';
    const title = document.getElementById('filterSheetTitle');
    if (title) title.textContent = 'Filters';

    // Sync Apply button so it's correct the moment the sheet becomes visible
    _filterSheetSyncApplyBtn();

    const overlay = document.getElementById('unifiedFilterSheetOverlay');
    const sheet   = document.getElementById('unifiedFilterSheet');
    if (!overlay || !sheet) return;
    overlay.classList.remove('hidden');
    // Double rAF ensures the translate-100 starting value is painted before
    // we remove it — same pattern used by the itinerary filter sheet.
    requestAnimationFrame(() => {
        requestAnimationFrame(() => {
            sheet.style.transform = 'translateY(0)';
        });
    });
}

function closeUnifiedFilterSheet() {
    const sheet   = document.getElementById('unifiedFilterSheet');
    const overlay = document.getElementById('unifiedFilterSheetOverlay');
    if (!sheet || !overlay) return;
    // Hide overlay immediately — removes dim/blur at the moment of close
    overlay.classList.add('hidden');
    sheet.style.transform = 'translateY(100%)';
    // Post-animation cleanup only (FAB restore)
    setTimeout(() => {
        _updateFabVisibility();
    }, 310);
}

/**
 * Lock or unlock the filter-sheet close affordances while AI Smart Search
 * is processing.  Called by submitSmartSearch() in smart_search.js.
 *
 * locked = true  → dims X + back buttons, blocks overlay tap
 * locked = false → restores everything to normal
 */
function _ssFilterSheetLockUI(locked) {
    const closeBtn = document.getElementById('filterSheetCloseBtn');
    const backBtn  = document.getElementById('filterSheetBackBtn');
    const overlay  = document.getElementById('unifiedFilterSheetOverlay');

    if (closeBtn) {
        closeBtn.style.opacity       = locked ? '0.25' : '';
        closeBtn.style.pointerEvents = locked ? 'none'  : '';
    }
    if (backBtn) {
        backBtn.style.opacity       = locked ? '0.25' : '';
        backBtn.style.pointerEvents = locked ? 'none'  : '';
    }
    // Disable backdrop tap-to-close while AI is running
    if (overlay) {
        overlay.style.pointerEvents = locked ? 'none' : '';
    }
}

function _filterSheetNavBack() {
    const inner      = document.getElementById('filterSheetPagesInner');
    const headerIcon = document.getElementById('filterSheetHeaderIcon');
    const title      = document.getElementById('filterSheetTitle');

    if (_filterSheetCurrentPage === 1) {
        // Already on page 1 — back button closes the sheet
        closeUnifiedFilterSheet();
    } else if (_filterSheetCurrentPage === 4) {
        // Page 4 → Page 3 (day list → itinerary list)
        _filterSheetCurrentPage = 3;
        if (inner) inner.style.transform = 'translateX(-50%)';
        if (headerIcon) headerIcon.style.display = 'none';
        if (title) title.textContent = 'Itineraries';
        requestAnimationFrame(() => {
            const el = document.getElementById('filterSheetPage3Scroll');
            if (el) _filterSheetSyncFades(el);
        });
    } else if (_filterSheetCurrentPage === 3) {
        // Page 3 → Page 2 (itinerary list → categories)
        _filterSheetCurrentPage = 2;
        if (inner) inner.style.transform = 'translateX(-25%)';
        if (headerIcon) headerIcon.style.display = 'none';
        const cityName = checkedCitiesStateArray.length ? checkedCitiesStateArray[0] : '';
        if (title) title.textContent = cityName || 'Filters';
        requestAnimationFrame(() => {
            const el = document.getElementById('filterSheetPage2Scroll');
            if (el) _filterSheetSyncFades(el);
        });
    } else {
        // Page 2 → Page 1 (categories → city grid)
        _filterSheetCurrentPage = 1;
        if (inner) inner.style.transform = 'translateX(0)';
        if (headerIcon) headerIcon.style.display = '';
        if (title) title.textContent = 'Filters';
        // Rebuild grid so the currently selected city tile reflects the live state
        _buildFilterSheetCityGrid(); // already calls _filterSheetSyncFades via rAF
    }
}

function _buildFilterSheetCityGrid() {
    const grid = document.getElementById('filterSheetCityGrid');
    if (!grid) return;
    grid.innerHTML = '';

    // Collect unique cities from the appropriate data source
    const citySet = new Set();
    if (activeTabID === 'itinerary') {
        if (typeof savedItineraries !== 'undefined') {
            savedItineraries.forEach(it => {
                if (it.city && String(it.city).trim()) citySet.add(it.city.trim());
            });
        }
    } else {
        travelSpots.forEach(spot => {
            if (spot.city && String(spot.city).trim()) citySet.add(spot.city.trim());
        });
    }

    // No "All Cities" tile — clearing city selection is done via "Clear All Filters"
    citySet.forEach(city => {
        const isActive = checkedCitiesStateArray.includes(city);
        const iconKey  = _CITY_FILTER_ICONS[city];
        const iconHtml = iconKey
            ? `<i class="fa-solid ${iconKey} text-[11px] shrink-0"></i>`
            : '';
        const btn = document.createElement('button');
        btn.className = 'filter-city-capsule' + (isActive ? ' fs-active' : '');
        btn.style.cssText = '-webkit-tap-highlight-color:transparent';
        btn.onclick = () => _filterSheetSelectCity(city);
        btn.innerHTML = `${iconHtml}<span class="text-[11px] font-black truncate">${city}</span>`;
        grid.appendChild(btn);
    });

    _filterSheetSyncCityBadge();
    // Sync fades after the grid has been painted — rAF ensures layout is ready
    requestAnimationFrame(() => {
        const el = document.getElementById('filterSheetPage1Scroll');
        if (el) _filterSheetSyncFades(el);
    });
}

function _filterSheetSelectCity(city) {
    if (city === null) {
        // Clear city filter — stay on page 1
        checkedCitiesStateArray = [];
        localStorage.setItem('compass_active_cities', JSON.stringify([]));
    } else {
        // Detect whether the city actually changed
        const _prevCity = checkedCitiesStateArray.length ? checkedCitiesStateArray[0] : null;
        const _cityChanged = _prevCity !== city;

        // Single-select: replace whatever was selected
        checkedCitiesStateArray = [city];
        localStorage.setItem('compass_active_cities', JSON.stringify(checkedCitiesStateArray));

        // If the city changed, downstream filters (categories + itinerary) no longer
        // apply to the new city — clear them automatically so stale data can't bleed through
        if (_cityChanged && (checkedFilterStateArray.length > 0 || activeItineraryFilter)) {
            checkedFilterStateArray = [];
            activeItineraryFilter   = null;
            localStorage.setItem('compass_active_filters', JSON.stringify([]));
            localStorage.removeItem('compass_itinerary_filter');
        }
    }

    // Keep ghost checkbox container in sync so legacy clear functions work
    document.querySelectorAll('#cityHUDChecklistContainer input[type="checkbox"]')
        .forEach(cb => { cb.checked = checkedCitiesStateArray.includes(cb.value); });

    // updateCityHUDTriggerButtonLabelText also calls updateFilterCapsuleBadge (patched below)
    updateCityHUDTriggerButtonLabelText();

    if (activeTabID === 'itinerary') {
        if (typeof renderItineraryMasterDashboardWorkspace === 'function')
            renderItineraryMasterDashboardWorkspace();
    } else {
        renderList();
        if (typeof plotDynamicMarkersOnCanvasMap === 'function') plotDynamicMarkersOnCanvasMap();
        if (typeof checkForNearbyHiddenSpots === 'function') checkForNearbyHiddenSpots();
    }

    if (city !== null && activeTabID !== 'itinerary') {
        // Navigate to page 2: build categories for the chosen city, then slide
        const page2 = document.getElementById('filterSheetPage2Scroll');
        if (page2) page2.scrollTop = 0;    // reset scroll so top fade starts hidden
        _buildFilterSheetCategoryList(city); // → calls _filterSheetSyncFades via rAF
        _filterSheetCurrentPage = 2;
        const inner = document.getElementById('filterSheetPagesInner');
        if (inner) inner.style.transform = 'translateX(-25%)';
        // On page 2 the sliders icon is replaced by the back chevron — hide it
        const headerIcon = document.getElementById('filterSheetHeaderIcon');
        if (headerIcon) headerIcon.style.display = 'none';
        const title = document.getElementById('filterSheetTitle');
        if (title) title.textContent = city;
    } else if (city !== null && activeTabID === 'itinerary') {
        // On the itinerary tab, category filters don't apply — just close the sheet
        closeUnifiedFilterSheet();
    } else {
        // city === null: refresh the grid (no tile to highlight — clear via footer button)
        _buildFilterSheetCityGrid();
    }
}

/**
 * Builds the innerHTML for a single category row.
 * Left side:  category icon (same getCategoryIconClass helper used everywhere
 *             in the app) + category name.
 * Right side: pink check mark when active, empty checkbox outline when not.
 * Kept in one place so both _buildFilterSheetCategoryList (initial render)
 * and _filterSheetSelectCategory (in-place toggle) stay in sync.
 */
function _filterSheetCatRowHTML(cat, isActive) {
    const iconCls = (typeof getCategoryIconClass === 'function')
        ? getCategoryIconClass(cat)
        : 'fa-location-dot text-slate-400';
    const left  = `<span class="flex items-center gap-2 flex-1 min-w-0 pr-2">`
                + `<i class="fa-solid ${iconCls} text-[13px] shrink-0"></i>`
                + `<span class="text-[12px] font-semibold truncate">${cat}</span>`
                + `</span>`;
    const right = isActive
        ? `<i class="fa-solid fa-check text-pink-400 text-[11px] shrink-0"></i>`
        : `<div class="w-4 h-4 rounded-md border border-slate-600 shrink-0"></div>`;
    return left + right;
}

function _buildFilterSheetCategoryList(city) {
    const container = document.getElementById('filterSheetCategoryList');
    if (!container) return;
    container.innerHTML = '';

    // Gather categories from spots in the selected city
    const catSet = new Set();
    travelSpots.forEach(spot => {
        const spotCity = spot.city ? String(spot.city).trim() : '';
        if (!city || spotCity === city) {
            if (spot.category) {
                spot.category.split(',').forEach(c => { if (c.trim()) catSet.add(c.trim()); });
            }
        }
    });

    if (catSet.size === 0) {
        container.innerHTML = '<div class="text-slate-500 text-[11px] p-3 text-center">No categories found for this city</div>';
    } else {
        catSet.forEach(cat => {
            const isActive = checkedFilterStateArray.includes(cat);
            const btn = document.createElement('button');
            btn.className = 'filter-category-row w-full text-left' + (isActive ? ' fs-active' : '');
            btn.style.cssText = '-webkit-tap-highlight-color:transparent';
            btn.onclick = () => _filterSheetSelectCategory(cat, btn);
            btn.innerHTML = _filterSheetCatRowHTML(cat, isActive);
            container.appendChild(btn);
        });
    }

    _filterSheetSyncCategoryBadge();
    _filterSheetSyncItinBadge();
    // Sync fades after the list has been painted — rAF ensures layout is ready
    requestAnimationFrame(() => {
        const el = document.getElementById('filterSheetPage2Scroll');
        if (el) _filterSheetSyncFades(el);
    });
}

function _filterSheetSelectCategory(cat, btnEl) {
    const idx = checkedFilterStateArray.indexOf(cat);
    if (idx === -1) {
        checkedFilterStateArray.push(cat);
        // Category and itinerary day filters are mutually exclusive
        if (activeItineraryFilter) {
            activeItineraryFilter = null;
            localStorage.removeItem('compass_itinerary_filter');
        }
    } else {
        checkedFilterStateArray.splice(idx, 1);
    }
    localStorage.setItem('compass_active_filters', JSON.stringify(checkedFilterStateArray));

    // Update the tapped row in-place — avoids rebuilding the whole list
    const isActive = checkedFilterStateArray.includes(cat);
    btnEl.className = 'filter-category-row w-full text-left' + (isActive ? ' fs-active' : '');
    btnEl.innerHTML = _filterSheetCatRowHTML(cat, isActive);

    _filterSheetSyncCategoryBadge();
    _filterSheetSyncItinBadge();
    // updateHeaderBadgeHUDCounters also calls updateFilterCapsuleBadge (patched below)
    updateHeaderBadgeHUDCounters();
    renderList();
    if (typeof plotDynamicMarkersOnCanvasMap === 'function') plotDynamicMarkersOnCanvasMap();
    if (typeof checkForNearbyHiddenSpots === 'function') checkForNearbyHiddenSpots();
}

let _filterSheetSelectedItineraryId   = null;
let _filterSheetSelectedItineraryName = null;

function _filterSheetOpenItinList() {
    // Navigate to page 3 (itinerary list) inside the unified sheet
    const page3 = document.getElementById('filterSheetPage3Scroll');
    if (page3) page3.scrollTop = 0;
    _buildFilterSheetItineraryList();
    _filterSheetCurrentPage = 3;
    const inner = document.getElementById('filterSheetPagesInner');
    if (inner) inner.style.transform = 'translateX(-50%)';
    const headerIcon = document.getElementById('filterSheetHeaderIcon');
    if (headerIcon) headerIcon.style.display = 'none';
    const title = document.getElementById('filterSheetTitle');
    if (title) title.textContent = 'Itineraries';
}

function _buildFilterSheetItineraryList() {
    const container = document.getElementById('filterSheetItineraryList');
    if (!container) return;
    container.innerHTML = '';

    const selectedCity = checkedCitiesStateArray.length ? checkedCitiesStateArray[0] : null;
    const itins = (typeof savedItineraries !== 'undefined' ? savedItineraries : [])
        .filter(it => !selectedCity || (it.city && it.city.trim() === selectedCity));

    if (itins.length === 0) {
        container.innerHTML = '<div class="text-slate-500 text-[11px] p-3 text-center">No saved trips found' +
            (selectedCity ? ' for ' + selectedCity : '') + '</div>';
        requestAnimationFrame(() => {
            const el = document.getElementById('filterSheetPage3Scroll');
            if (el) _filterSheetSyncFades(el);
        });
        return;
    }

    itins.forEach(itin => {
        const realDays = (itin.days || []).filter(d => !d?.isSuggested);
        const isActive = activeItineraryFilter && activeItineraryFilter.itineraryId === itin.id;

        const btn = document.createElement('button');
        btn.style.cssText = '-webkit-tap-highlight-color:transparent';
        btn.className = 'w-full text-left flex items-center gap-3 px-4 py-3.5 rounded-2xl border transition-all '
            + (isActive
                ? 'bg-pink-500/10 border-pink-500/30'
                : 'bg-slate-900/60 border-slate-800/60');
        btn.onclick = () => _filterSheetSelectItinerary(itin);

        const iconPill = `<div class="flex items-center justify-center w-10 h-10 rounded-xl bg-pink-500/15 shrink-0">
            <i class="fa-solid fa-route text-pink-400 text-[16px]"></i>
        </div>`;
        const textBlock = `<div class="flex-1 min-w-0">
            <div class="text-[13px] font-black text-slate-200 truncate">${itin.title || 'Untitled'}</div>
            <div class="text-[10px] text-slate-500 font-semibold mt-0.5">${realDays.length} day${realDays.length !== 1 ? 's' : ''}${itin.city ? ' · ' + itin.city : ''}</div>
        </div>`;
        const chevron = `<i class="fa-solid fa-chevron-right text-[10px] text-slate-500 shrink-0 opacity-60"></i>`;

        btn.innerHTML = iconPill + textBlock + chevron;
        container.appendChild(btn);
    });

    // Sync the page 3 badge on the banner (reuse itinBadge in page 2 is separate — add page3 badge)
    const p3badge = document.getElementById('filterSheetItinListBadge');
    if (p3badge) {
        p3badge.classList.toggle('hidden', !activeItineraryFilter);
    }

    requestAnimationFrame(() => {
        const el = document.getElementById('filterSheetPage3Scroll');
        if (el) _filterSheetSyncFades(el);
    });
}

function _filterSheetSelectItinerary(itin) {
    _filterSheetSelectedItineraryId   = itin.id;
    _filterSheetSelectedItineraryName = itin.title || 'Untitled';

    // Set the page 4 context header
    const nameEl = document.getElementById('filterSheetDayListItinName');
    if (nameEl) nameEl.textContent = _filterSheetSelectedItineraryName;

    const page4 = document.getElementById('filterSheetPage4Scroll');
    if (page4) page4.scrollTop = 0;
    _buildFilterSheetDayList(itin);

    _filterSheetCurrentPage = 4;
    const inner = document.getElementById('filterSheetPagesInner');
    if (inner) inner.style.transform = 'translateX(-75%)';
    const headerIcon = document.getElementById('filterSheetHeaderIcon');
    if (headerIcon) headerIcon.style.display = 'none';
    const title = document.getElementById('filterSheetTitle');
    if (title) title.textContent = _filterSheetSelectedItineraryName;
}

function _buildFilterSheetDayList(itin) {
    const container = document.getElementById('filterSheetDayList');
    if (!container) return;
    container.innerHTML = '';

    const realDays = (itin.days || []).filter(d => !d?.isSuggested);

    if (realDays.length === 0) {
        // Speech bubble empty state — mirrors existing itinerary filter empty state
        container.innerHTML = `<div class="flex flex-col items-center justify-center gap-3 py-8 px-4">
            <div class="w-12 h-12 rounded-full bg-slate-800/80 flex items-center justify-center">
                <i class="fa-regular fa-comment-dots text-slate-500 text-[20px]"></i>
            </div>
            <div class="text-center">
                <div class="text-[12px] font-black text-slate-400">No days yet</div>
                <div class="text-[10px] text-slate-600 mt-1">Add days to this trip to filter by them.</div>
            </div>
        </div>`;
        requestAnimationFrame(() => {
            const el = document.getElementById('filterSheetPage4Scroll');
            if (el) _filterSheetSyncFades(el);
        });
        return;
    }

    realDays.forEach((day, visIdx) => {
        const realIdx   = itin.days.indexOf(day);
        const isActive  = activeItineraryFilter &&
                          activeItineraryFilter.itineraryId === itin.id &&
                          activeItineraryFilter.dayIndex    === realIdx;

        // Parse date for display
        let dateLabel = '';
        try {
            if (day.date) {
                const d = new Date(day.date);
                dateLabel = d.toLocaleDateString(s2gUiLocale(), { weekday: 'short', month: 'short', day: 'numeric' });
            }
        } catch(e) {}

        const spotCount = (day.timeline || []).length;
        const isEmpty   = spotCount === 0;

        const btn = document.createElement('button');
        btn.style.cssText = '-webkit-tap-highlight-color:transparent';
        btn.className = 'w-full text-left flex items-center gap-3 px-4 py-3.5 rounded-2xl border transition-all '
            + (isActive
                ? 'bg-pink-500/10 border-pink-500/30'
                : 'bg-slate-900/60 border-slate-800/60');

        // Tapping an empty day does nothing (show speech bubble row but not clickable)
        if (!isEmpty) {
            btn.onclick = () => {
                applyItineraryDayFilter(itin.id, realIdx);
                closeUnifiedFilterSheet();
            };
        } else {
            btn.style.opacity = '0.5';
            btn.style.cursor  = 'default';
        }

        const iconPill = `<div class="flex items-center justify-center w-10 h-10 rounded-xl ${isEmpty ? 'bg-slate-800/60' : 'bg-pink-500/15'} shrink-0">
            <i class="fa-solid ${isEmpty ? 'fa-comment-dots text-slate-500' : 'fa-calendar-day text-pink-400'} text-[15px]"></i>
        </div>`;
        const textBlock = `<div class="flex-1 min-w-0">
            <div class="text-[13px] font-black text-slate-200">Day ${visIdx + 1}${dateLabel ? ' · ' + dateLabel : ''}</div>
            <div class="text-[10px] text-slate-500 font-semibold mt-0.5">${isEmpty ? 'No spots yet' : spotCount + ' spot' + (spotCount !== 1 ? 's' : '')}</div>
        </div>`;
        const right = isActive
            ? `<i class="fa-solid fa-check text-pink-400 text-[12px] shrink-0"></i>`
            : `<i class="fa-solid fa-chevron-right text-[10px] text-slate-500 shrink-0 opacity-60"></i>`;

        btn.innerHTML = iconPill + textBlock + right;
        container.appendChild(btn);
    });

    requestAnimationFrame(() => {
        const el = document.getElementById('filterSheetPage4Scroll');
        if (el) _filterSheetSyncFades(el);
    });
}

function _filterSheetClearAll() {
    const _hadItinFilter = !!activeItineraryFilter;
    checkedCitiesStateArray = [];
    checkedFilterStateArray = [];
    activeItineraryFilter   = null;
    localStorage.setItem('compass_active_cities',  JSON.stringify([]));
    localStorage.setItem('compass_active_filters', JSON.stringify([]));
    localStorage.removeItem('compass_itinerary_filter');
    // Deactivate any active Custom Filter (without deleting it — broom does that)
    if (typeof deactivateCustomFilter === 'function') deactivateCustomFilter();

    // Sync any ghost checkboxes so legacy clear helpers stay consistent
    document.querySelectorAll('#cityHUDChecklistContainer input[type="checkbox"]').forEach(cb => cb.checked = false);
    document.querySelectorAll('#checkboxScrollRegionContainer input[type="checkbox"]').forEach(cb => cb.checked = false);

    updateCityHUDTriggerButtonLabelText(); // → updateFilterCapsuleBadge
    updateHeaderBadgeHUDCounters();        // → updateFilterCapsuleBadge

    if (activeTabID === 'itinerary') {
        if (typeof renderItineraryMasterDashboardWorkspace === 'function') renderItineraryMasterDashboardWorkspace();
    } else {
        renderList();
        if (typeof plotDynamicMarkersOnCanvasMap === 'function') plotDynamicMarkersOnCanvasMap();
        if (_hadItinFilter && typeof clearHiddenPinsSystemHUD === 'function') clearHiddenPinsSystemHUD();
    }

    // Jump directly to page 1 (regardless of current depth) and rebuild the grid
    _filterSheetCurrentPage = 1;
    const _clrInner = document.getElementById('filterSheetPagesInner');
    if (_clrInner) _clrInner.style.transform = 'translateX(0)';
    const _clrIcon = document.getElementById('filterSheetHeaderIcon');
    if (_clrIcon) _clrIcon.style.display = '';
    const _clrTitle = document.getElementById('filterSheetTitle');
    if (_clrTitle) _clrTitle.textContent = 'Filters';
    _buildFilterSheetCityGrid();
}

// Scroll-fade helpers ─────────────────────────────────────────────────────────

/**
 * Reads scrollTop / clientHeight / scrollHeight of a scrollable page div and
 * updates the opacity of the two sibling fade overlays (.fs-fade-top-overlay
 * and .fs-fade-btm-overlay) that live in the same relative wrapper.
 *
 * Call on every 'scroll' event AND once after content is (re)built so the
 * initial state is always correct (e.g. content shorter than the viewport
 * → both fades hidden; content taller → bottom fade shows immediately).
 */
function _filterSheetSyncFades(scrollEl) {
    const wrap = scrollEl.parentElement;
    if (!wrap) return;
    const fadeTop = wrap.querySelector('.fs-fade-top-overlay');
    const fadeBtm = wrap.querySelector('.fs-fade-btm-overlay');
    const st       = scrollEl.scrollTop;
    const atTop    = st <= 2;
    const atBottom = st + scrollEl.clientHeight >= scrollEl.scrollHeight - 2;
    if (fadeTop) fadeTop.style.opacity = atTop    ? '0' : '1';
    if (fadeBtm) fadeBtm.style.opacity = atBottom ? '0' : '1';
}

// Badge sync helpers ──────────────────────────────────────────────────────────

function _filterSheetSyncCityBadge() {
    const badge = document.getElementById('filterSheetCityBadge');
    if (!badge) return;
    const n = checkedCitiesStateArray.length;
    badge.textContent = n;
    badge.classList.toggle('hidden', n === 0);
}

function _filterSheetSyncCategoryBadge() {
    const badge = document.getElementById('filterSheetCategoryBadge');
    if (!badge) return;
    const n = checkedFilterStateArray.length;
    badge.textContent = n;
    badge.classList.toggle('hidden', n === 0);
}

function _filterSheetSyncItinBadge() {
    const badge = document.getElementById('filterSheetItinBadge');
    if (!badge) return;
    badge.classList.toggle('hidden', !activeItineraryFilter);
}

/**
 * Enable or disable the Apply button in the filter sheet footer.
 * Apply is only meaningful when at least one filter is selected — otherwise
 * it is visually muted and non-interactive via .fs-apply-disabled.
 * Called from updateFilterCapsuleBadge (which fires on every filter change)
 * and once on sheet open so the button always reflects the live state.
 */
function _filterSheetSyncApplyBtn() {
    const btn = document.getElementById('filterSheetApplyBtn');
    if (!btn) return;
    const hasFilters = checkedCitiesStateArray.length > 0
                    || checkedFilterStateArray.length > 0
                    || !!activeItineraryFilter;
    btn.classList.toggle('fs-apply-disabled', !hasFilters);
}

/**
 * Sync the unified capsule button's label, badge dot, and active styling.
 * Called from updateCityHUDTriggerButtonLabelText + updateHeaderBadgeHUDCounters
 * so it stays consistent whenever any filter state changes.
 */
function updateFilterCapsuleBadge() {
    const btn   = document.getElementById('filterUnifiedCapsuleBtn');
    const badge = document.getElementById('filterCapsuleActiveBadge');
    const wrap  = document.getElementById('filterCapsuleLabelWrap');
    if (!btn || !badge || !wrap) return;

    const cityCount  = checkedCitiesStateArray.length;
    const catCount   = checkedFilterStateArray.length;
    const itinActive = !!activeItineraryFilter;
    // Pull active custom filter name from smart_search.js (guard for load order)
    const customFilterName = (typeof getActiveCustomFilterName === 'function')
        ? getActiveCustomFilterName() : null;
    const isActive = cityCount > 0 || catCount > 0 || itinActive || !!customFilterName;

    // Pink glow via CSS class
    btn.classList.toggle('filter-capsule-active', isActive);

    // ── No filters: restore static "Filter" label ────────────────────────────
    if (!isActive) {
        badge.classList.add('hidden');
        wrap.innerHTML = '<span id="filterCapsuleLabel" class="block text-[11px] font-black whitespace-nowrap">Filter</span>';
        _filterSheetSyncApplyBtn();
        return;
    }

    // ── Build the ordered segment list ───────────────────────────────────────
    // Each entry: { text: string, html: string } — text used for pixel-width
    // measurement, html used for final rendering (allows per-segment colour).
    const segs = [];

    // Helper: HTML-escape a plain string safely
    function _fcEsc(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

    // 1. City
    if (cityCount === 1) {
        const t = checkedCitiesStateArray[0];
        segs.push({ text: t, html: _fcEsc(t) });
    }

    // 2. All selected category names, comma-separated
    if (catCount > 0) {
        const t = checkedFilterStateArray.join(', ');
        segs.push({ text: t, html: _fcEsc(t) });
    }

    // 3. Itinerary title + Day
    if (itinActive) {
        const itin = (typeof savedItineraries !== 'undefined')
            ? savedItineraries.find(i => i.id === activeItineraryFilter.itineraryId)
            : null;
        if (itin) {
            const titleT = itin.title || 'Itinerary';
            segs.push({ text: titleT, html: _fcEsc(titleT) });
            if (typeof activeItineraryFilter.dayIndex === 'number') {
                const realDays = (itin.days || []).filter(d => !d?.isSuggested);
                const rawDay   = (itin.days || [])[activeItineraryFilter.dayIndex];
                const visIdx   = rawDay ? realDays.indexOf(rawDay) + 1 : activeItineraryFilter.dayIndex + 1;
                if (visIdx > 0) segs.push({ text: 'Day ' + visIdx, html: _fcEsc('Day ' + visIdx) });
            }
        } else {
            segs.push({ text: 'Itinerary', html: 'Itinerary' });
        }
    }

    // 4. Active custom filter(s) — violet/indigo to match AI Smart Search theme.
    //    getActiveCustomFilterName() returns string[]|null (one entry per active filter).
    //    1 active  → show the name
    //    2 active  → "Name1 + Name2"
    //    3+ active → "Name1 + N more"
    if (customFilterName) {
        let cfText, cfHtml;
        if (customFilterName.length === 1) {
            cfText = customFilterName[0];
            cfHtml = '<span style="color:#a78bfa;font-weight:900;">' + _fcEsc(cfText) + '</span>';
        } else if (customFilterName.length === 2) {
            cfText = customFilterName.join(' + ');
            cfHtml = customFilterName.map(n =>
                '<span style="color:#a78bfa;font-weight:900;">' + _fcEsc(n) + '</span>'
            ).join('<span style="color:#a78bfa;opacity:0.6;"> + </span>');
        } else {
            cfText = customFilterName[0] + ' + ' + (customFilterName.length - 1) + ' more';
            cfHtml = '<span style="color:#a78bfa;font-weight:900;">'
                   + _fcEsc(customFilterName[0])
                   + '</span><span style="color:#a78bfa;opacity:0.65;"> + '
                   + (customFilterName.length - 1) + ' more</span>';
        }
        segs.push({ text: cfText, html: cfHtml });
    }

    // Update badge count (each active custom filter counts as +1)
    const total = cityCount + catCount + (itinActive ? 1 : 0)
                + (customFilterName ? customFilterName.length : 0);
    badge.textContent = total;
    badge.classList.remove('hidden');

    // ── Build label: measure first, then static or animated ─────────────────
    const SEP_TEXT = ' · ';
    const SEP_HTML = '<span style="opacity:0.45;"> · </span>';
    const fullText = segs.map(s => s.text).join(SEP_TEXT);
    const fullHtml = segs.map(s => s.html).join(SEP_HTML);

    // Render a single invisible plain-text copy to measure natural pixel width
    // before committing to either a static or scrolling layout.
    wrap.innerHTML = '<span id="_fcMeasure" class="text-[11px] font-bold whitespace-nowrap"'
                   + ' style="display:inline-block;visibility:hidden;">' + fullText + '</span>';

    requestAnimationFrame(() => {
        const measureEl = document.getElementById('_fcMeasure');
        const wrapWidth = wrap ? wrap.clientWidth : 0;
        const textWidth = measureEl ? measureEl.scrollWidth : Infinity;

        if (textWidth <= wrapWidth) {
            // Fits entirely — show plain static text, no animation needed
            wrap.innerHTML = '<span class="text-[11px] font-bold whitespace-nowrap"'
                           + ' style="display:block;width:100%;">' + fullHtml + '</span>';
        } else {
            // Overflows — activate the looping ticker with pipe bookends
            const paddedHtml = '|&nbsp;&nbsp;' + fullHtml + '&nbsp;&nbsp;|&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;';
            const dur = Math.max(8, Math.min(22, Math.round(fullText.length * 0.38)));
            wrap.innerHTML =
                '<div id="filterCapsuleTicker"'
              + ' style="display:flex;width:max-content;will-change:transform;'
              + 'animation:filterCapsuleScroll ' + dur + 's linear infinite;white-space:nowrap;">'
              + '<span class="text-[11px] font-bold">' + paddedHtml + '</span>'
              + '<span class="text-[11px] font-bold" aria-hidden="true">' + paddedHtml + '</span>'
              + '</div>';
        }
    });

    // Keep Apply button in sync with the live filter state
    _filterSheetSyncApplyBtn();
}

function calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; const dLat = (lat2 - lat1) * Math.PI / 180; const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon/2) * Math.sin(dLon/2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}

// ── Hidden Pins Alert Banner ─────────────────────────────────────────────────
// Shows a sliding banner on the map tab when the user is within 500m of spots
// that are hidden because both a city filter AND a type filter are active.
// After dismissal the banner shrinks into a small red bubble with a periodic
// attention wiggle. Tapping the bubble re-opens the banner.
// ────────────────────────────────────────────────────────────────────────────

let hiddenPinsBannerIsVisible    = false;  // sliding banner currently shown
let hiddenPinsMiniBubbleVisible  = false;  // shrunken bubble currently shown
let hiddenPinsBubbleAttentionLoop = null;  // setInterval handle for icon wiggle
let hiddenPinsLastTriggeredCount  = 0;     // spot count when banner last opened

function checkForNearbyHiddenSpots() {
    // Only act when the user is on the map tab
    if (typeof activeTabID === 'undefined' || activeTabID !== 'map') return;

    // Feature only fires when BOTH a city AND a type filter are active
    if (!checkedCitiesStateArray.length || !checkedFilterStateArray.length) {
        clearHiddenPinsSystemHUD();
        return;
    }

    // Need a live GPS fix to know where the user is
    if (!gpsStatusCachedBool || typeof userLat === 'undefined' || typeof userLon === 'undefined') return;

    // Count spots that pass the city filter but FAIL the type filter and are within 500 m
    const hiddenNearbyCount = travelSpots.filter(spot => {
        if (!checkedCitiesStateArray.includes(spot.city)) return false;             // must match city
        const spotCats = spot.category
            ? spot.category.split(',').map(c => c.trim().toLowerCase())
            : [];
        const passesType = checkedFilterStateArray.some(f => spotCats.includes(f.toLowerCase()));
        if (passesType) return false;                                               // visible — skip
        const lat = parseFloat(spot.latitude);
        const lon = parseFloat(spot.longitude);
        if (!lat || !lon) return false;                                             // no coordinates
        return calculateDistance(userLat, userLon, lat, lon) <= 0.5;               // within 500 m
    }).length;

    if (hiddenNearbyCount > 0) {
        // Show or refresh the banner only when neither UI element is already up
        if (!hiddenPinsBannerIsVisible && !hiddenPinsMiniBubbleVisible) {
            showHiddenPinsBannerHUD(hiddenNearbyCount);
        } else {
            hiddenPinsLastTriggeredCount = hiddenNearbyCount;   // keep count in sync
        }
    } else {
        clearHiddenPinsSystemHUD();
    }
}

function showHiddenPinsBannerHUD(count) {
    const banner   = document.getElementById('hiddenPinsAlertBanner');
    if (!banner) return;

    hiddenPinsLastTriggeredCount = count;

    // UX-0-15 (batch 59, 24 Dec 2026): built with the one inline banner (s2gBanner). Before: a hand-built card in
    // index.html with "Show them" and "Dismiss" buttons. Now: same title / text, action "Show them", ✕ = Dismiss
    // (folds into the mini bubble as before).
    if (typeof window.s2gBanner === 'function') {
        window.s2gBanner(banner, { tone: 'info', icon: 'fa-map-pin', title: 'Nearby spots are hidden',
            text: 'Saved spots are nearby but hidden by your filter.',
            action: { label: 'Show them', fn: () => unhideHiddenPinsBannerAction() },
            onDismiss: () => dismissHiddenPinsBannerToMiniBubble() });
    }

    // Make sure the bubble is gone before showing the banner
    const bubble = document.getElementById('hiddenPinsMiniBubble');
    if (bubble) bubble.classList.add('hidden');
    hiddenPinsMiniBubbleVisible = false;
    stopHiddenPinsBubbleAttentionLoop();

    // Trigger slide-in animation (force reflow to replay it if already animated)
    banner.classList.remove('hidden-pins-banner-enter', 'hidden-pins-banner-exit');
    banner.classList.remove('hidden');
    void banner.offsetWidth;
    banner.classList.add('hidden-pins-banner-enter');
    hiddenPinsBannerIsVisible = true;
}

function dismissHiddenPinsBannerToMiniBubble() {
    const banner = document.getElementById('hiddenPinsAlertBanner');
    const bubble = document.getElementById('hiddenPinsMiniBubble');
    if (!banner) return;

    // Slide banner back up
    banner.classList.remove('hidden-pins-banner-enter');
    banner.classList.add('hidden-pins-banner-exit');

    setTimeout(() => {
        banner.classList.add('hidden');
        banner.classList.remove('hidden-pins-banner-exit');
        hiddenPinsBannerIsVisible = false;

        // Reveal the mini bubble and start its attention loop
        if (bubble) {
            bubble.classList.remove('hidden');
            hiddenPinsMiniBubbleVisible = true;
            startHiddenPinsBubbleAttentionLoop();
        }
    }, 280);
}

function unhideHiddenPinsBannerAction() {
    // Clear the type filter so all pins in the active city become visible again
    clearAllFilterCheckboxes();
    clearHiddenPinsSystemHUD();
}

function clearHiddenPinsSystemHUD() {
    const banner = document.getElementById('hiddenPinsAlertBanner');
    const bubble = document.getElementById('hiddenPinsMiniBubble');

    if (banner && !banner.classList.contains('hidden')) {
        banner.classList.remove('hidden-pins-banner-enter');
        banner.classList.add('hidden-pins-banner-exit');
        setTimeout(() => {
            banner.classList.add('hidden');
            banner.classList.remove('hidden-pins-banner-exit');
        }, 260);
    }
    hiddenPinsBannerIsVisible = false;

    if (bubble) bubble.classList.add('hidden');
    hiddenPinsMiniBubbleVisible   = false;
    hiddenPinsLastTriggeredCount  = 0;
    stopHiddenPinsBubbleAttentionLoop();

    // Also close the drawer if it happens to be open
    if (typeof closeHiddenPinsDrawer === 'function') closeHiddenPinsDrawer();
}

function startHiddenPinsBubbleAttentionLoop() {
    stopHiddenPinsBubbleAttentionLoop();

    const fireWiggle = () => {
        if (!hiddenPinsMiniBubbleVisible) return;
        // UX-0-10 (batch 35, 23 Dec 2026): no looping attention wiggle under Reduce Motion (RUI-66). Before: re-fired every 6 s.
        if (typeof window.s2gReduceMotion === 'function' && window.s2gReduceMotion()) return;
        const icon = document.getElementById('hiddenPinsMiniBubbleIcon');
        if (!icon) return;
        icon.classList.remove('hidden-pins-bubble-attention');
        void icon.offsetWidth;
        icon.classList.add('hidden-pins-bubble-attention');
        // Clean up class once the animation finishes so it can replay next time
        setTimeout(() => icon.classList.remove('hidden-pins-bubble-attention'), 800);
    };

    // First wiggle after 2.5 s so the bubble has a moment to settle
    setTimeout(fireWiggle, 2500);
    // Then repeat every 6 s
    hiddenPinsBubbleAttentionLoop = setInterval(fireWiggle, 6000);
}

function stopHiddenPinsBubbleAttentionLoop() {
    if (hiddenPinsBubbleAttentionLoop !== null) {
        clearInterval(hiddenPinsBubbleAttentionLoop);
        hiddenPinsBubbleAttentionLoop = null;
    }
}

function reopenHiddenPinsBanner() {
    // Bubble tap now opens the detailed drawer instead of the simple banner
    openHiddenPinsDrawer();
}

// ── Hidden Pins Drawer ───────────────────────────────────────────────────────
// Left-side slide-in panel that lists every spot hidden by the active type
// filter, grouped into Starred and Unstarred sections.
// Each row shows the category icon, spot name, a reference link, and a
// per-spot Unhide button that adds that spot's category to the type filter.
// "Unhide All" at the bottom clears the type filter entirely.
// ────────────────────────────────────────────────────────────────────────────

// Maps a category string to a Font Awesome icon class + colour class pair.
// Used by the drawer rows, the list-card badges, and the map-tray badge.
// Mirrors the marker icon logic in map.js so all three views stay in sync.
function getCategoryIconClass(category) {
    const s = (category || "").toLowerCase();
    if (s.includes("photo"))     return "fa-camera-retro text-pink-500";
    if (s.includes("food"))      return "fa-utensils text-orange-500";
    if (s.includes("viewpoint")) return "fa-binoculars text-sky-500";
    if (s.includes("landmark"))  return "fa-landmark text-yellow-500";
    if (s.includes("nature"))    return "fa-leaf text-emerald-500";
    if (s.includes("culture"))   return "fa-landmark text-violet-500";
    if (s.includes("shopping") || s.includes("shop")) return "fa-bag-shopping text-rose-500";
    if (s.includes("activity"))  return "fa-person-running text-amber-500";
    if (s.includes("relax"))     return "fa-spa text-teal-500";
    if (s.includes("nightlife") || s.includes("bar") || s.includes("drink")) return "fa-martini-glass text-indigo-500";
    return "fa-location-dot text-slate-400";
}
// Legacy alias — keeps the drawer code working without any other edits
const getCategoryIconClassForDrawer = getCategoryIconClass;

// ── Weather helpers ──────────────────────────────────────────────────────────

/**
 * Maps WMO weather interpretation codes → Font Awesome 6 Free class strings.
 * isDay: true = daytime variant (sun/cloud-sun), false = night variant (moon/cloud-moon).
 */
function _wmoIconClass(code, isDay) {
    const c = parseInt(code, 10);
    if (c === 0 || c === 1)  return isDay ? 'fa-sun text-yellow-400'       : 'fa-moon text-slate-300';
    if (c === 2)             return isDay ? 'fa-cloud-sun text-yellow-300'  : 'fa-cloud-moon text-slate-400';
    if (c === 3)             return 'fa-cloud text-slate-400';
    if (c === 45 || c === 48) return 'fa-smog text-slate-400';
    if (c >= 51 && c <= 57) return 'fa-cloud-rain text-blue-400';
    if (c >= 61 && c <= 67) return 'fa-cloud-rain text-blue-300';
    if (c >= 71 && c <= 77) return 'fa-snowflake text-sky-300';
    if (c >= 80 && c <= 82) return 'fa-cloud-showers-heavy text-blue-400';
    if (c === 85 || c === 86) return 'fa-snowflake text-sky-300';
    if (c >= 95)             return 'fa-cloud-bolt text-amber-400';
    return 'fa-cloud text-slate-400';
}

/** Maps WMO weather codes → human-readable description string. */
function _wmoDescription(code) {
    const c = parseInt(code, 10);
    const map = {
        0:'Clear Sky', 1:'Mainly Clear', 2:'Partly Cloudy', 3:'Overcast',
        45:'Foggy', 48:'Rime Fog',
        51:'Light Drizzle', 53:'Drizzle', 55:'Dense Drizzle',
        56:'Light Freezing Drizzle', 57:'Freezing Drizzle',
        61:'Light Rain', 63:'Rain', 65:'Heavy Rain',
        66:'Light Freezing Rain', 67:'Freezing Rain',
        71:'Light Snow', 73:'Snow', 75:'Heavy Snow', 77:'Snow Grains',
        80:'Light Showers', 81:'Showers', 82:'Heavy Showers',
        85:'Light Snow Showers', 86:'Snow Showers',
        95:'Thunderstorm', 96:'Thunderstorm with hail', 99:'Thunderstorm',
    };
    // UX-0-12 (batch 35, 23 Dec 2026): sentence case for weather words. Before: "Partly Cloudy", "Thunderstorm w/ Hail".
    // Now: "Partly cloudy", "Thunderstorm with hail".
    const t = map[c] || 'Cloudy';
    return t.charAt(0) + t.slice(1).toLowerCase();
}

// Legacy OWM icon mapper — preserved for future reference but no longer called.
// function getWeatherFAIconClass(owmIconCode) { ... }
function getWeatherFAIconClass(owmIconCode) {
    const code = (owmIconCode || ''); const prefix = code.substring(0, 2); const isNight = code.endsWith('n');
    if (prefix === '01') return isNight ? 'fa-moon text-slate-300'        : 'fa-sun text-yellow-400';
    if (prefix === '02') return isNight ? 'fa-cloud-moon text-slate-400'  : 'fa-cloud-sun text-yellow-300';
    if (prefix === '03') return 'fa-cloud text-slate-300';
    if (prefix === '04') return 'fa-cloud text-slate-400';
    if (prefix === '09') return 'fa-cloud-showers-heavy text-blue-400';
    if (prefix === '10') return isNight ? 'fa-cloud-moon-rain text-blue-400' : 'fa-cloud-rain text-blue-300';
    if (prefix === '11') return 'fa-cloud-bolt text-amber-400';
    if (prefix === '13') return 'fa-snowflake text-sky-300';
    if (prefix === '50') return 'fa-smog text-slate-400';
    return 'fa-cloud text-slate-400';
}

/**
 * Fetches current weather for the given lat/lon via Open-Meteo.
 * Returns { iconClass, temp, feelsLike, country, city } on success, or null.
 */
// Weather is fetched per ~10 km grid cell (0.1°), not per spot: Open-Meteo's
// model resolution is coarser than that anyway, and per-spot keys meant one
// list render fired ~680 requests and tripped the hourly API limit (429),
// which then blanked the map weather for an hour.
//  • in-flight requests are shared (no duplicate calls for the same cell)
//  • results persist in localStorage for WEATHER_CACHE_TTL across reloads
//  • the place-name lookup (Nominatim, 1 req/s policy) only runs when asked
const _WX_LS_KEY   = 'compass_wx_cache_v2';
const _wxInflight  = new Map();
let   _wxBackoffUntil = 0;   // after a 429 / network error, pause all weather calls briefly
const _wxCellKey   = (lat, lon) => `${parseFloat(lat).toFixed(1)},${parseFloat(lon).toFixed(1)}`;
(function _wxLoadPersisted() {
    try {
        const saved = JSON.parse(localStorage.getItem(_WX_LS_KEY) || '{}');
        const now = Date.now();
        Object.entries(saved).forEach(([k, v]) => { if (v && now - v.fetchedAt < WEATHER_CACHE_TTL) weatherCache.set(k, v); });
    } catch (_) {}
})();
function _wxPersist() {
    try {
        const now = Date.now(), out = {};
        weatherCache.forEach((v, k) => { if (now - v.fetchedAt < WEATHER_CACHE_TTL) out[k] = v; });
        localStorage.setItem(_WX_LS_KEY, JSON.stringify(out));
    } catch (_) {}
}

async function fetchWeatherForCoords(lat, lon, opts = {}) {
    const withPlace = opts.place !== false;
    const key    = _wxCellKey(lat, lon);
    const cached = weatherCache.get(key);
    if (cached && (Date.now() - cached.fetchedAt) < WEATHER_CACHE_TTL) {
        if (withPlace && !cached.country) {
            const geo = await _reverseGeocode(lat, lon).catch(() => ({}));
            if (geo && geo.country) { cached.country = geo.country; cached.city = geo.city; _wxPersist(); }
        }
        return cached;
    }
    if (Date.now() < _wxBackoffUntil) return null;   // rate-limited — don't hammer the API
    if (_wxInflight.has(key)) {
        const r = await _wxInflight.get(key);
        if (r && withPlace && !r.country) return fetchWeatherForCoords(lat, lon, opts);
        return r;
    }
    const p = (async () => {
        try {
            const latStr = parseFloat(lat).toFixed(4);
            const lonStr = parseFloat(lon).toFixed(4);
            const [wxResp, geo] = await Promise.all([
                fetch(
                    `https://api.open-meteo.com/v1/forecast` +
                    `?latitude=${latStr}&longitude=${lonStr}` +
                    `&current=temperature_2m,apparent_temperature,weather_code,is_day` +
                    `&timezone=auto&forecast_days=1`
                ),
                withPlace ? _reverseGeocode(lat, lon).catch(() => ({})) : Promise.resolve({}),
            ]);
            if (!wxResp.ok) {
                // 429 = hourly quota hit → back off 5 min; other errors → 30 s
                _wxBackoffUntil = Date.now() + (wxResp.status === 429 ? 5 * 60 * 1000 : 30 * 1000);
                return null;
            }
            const wx = await wxResp.json();
            if (!wx.current) return null;
            const cur       = wx.current;
            const iconClass = _wmoIconClass(cur.weather_code, cur.is_day === 1);
            const temp      = Math.round(cur.temperature_2m      ?? 0);
            const feelsLike = Math.round(cur.apparent_temperature ?? cur.temperature_2m ?? 0);
            const result    = { iconClass, temp, feelsLike, code: cur.weather_code, country: (geo || {}).country || '', city: (geo || {}).city || '', fetchedAt: Date.now() };
            weatherCache.set(key, result);
            _wxPersist();
            return result;
        } catch (_) {
            _wxBackoffUntil = Date.now() + 30 * 1000;
            return null;
        } finally {
            _wxInflight.delete(key);
        }
    })();
    _wxInflight.set(key, p);
    return p;
}

// Walks all currently-rendered list cards and fills in their weather badges.
// Skips spots with no coordinates (they show the disabled state from render time).
async function refreshAllWeatherBadges() {
    for (const spot of travelSpots) {
        const latStr = spot.latitude  ? String(spot.latitude).trim()  : '';
        const lngStr = spot.longitude ? String(spot.longitude).trim() : '';
        if (!latStr || latStr === '0' || !lngStr || lngStr === '0') continue;
        const el = document.getElementById(`weather-badge-${spot.rowid}`);
        if (!el) continue;
        const w = await fetchWeatherForCoords(parseFloat(latStr), parseFloat(lngStr), { place: false });
        if (w) {
            el.innerHTML = `<i class="fa-solid ${w.iconClass} text-[10px]"></i><span>${s2gTempVal(w.temp)}°</span>`;
        }
    }
}

// ════════════════════════════════════════════════════════════════════════════
//  WEATHER DRAWER
//  Opened by tapping the map weather capsule (mapWeatherWidget).
//  Fetches weather (full), AQI, and UV in parallel via the GAS backend proxy.
//  All times are derived client-side from UNIX timestamps; no extra API calls.
// ════════════════════════════════════════════════════════════════════════════

const _wdDataCache         = new Map();            // "lat,lon" → { data, fetchedAt } — in-session mem cache
const _WD_CACHE_TTL        = 5  * 60 * 1000;      // 5 min  — how long mem cache is considered fresh
const _WD_BG_INTERVAL      = 30 * 60 * 1000;      // 30 min — background refresh cadence (drawer closed)
const _WD_LS_KEY           = 'compass_wd_cache_v5'; // localStorage key for persisted weather cache
let   _wdActiveTab         = 'weather';             // 'weather' | 'stargazing'
let   _wdRefreshInterval   = null;                 // in-drawer live-refresh (5 min)
let   _wdStatusTickId      = null;                 // 1-min tick to keep "Updated X mins ago" current
let   _wdBgRefreshInterval = null;                 // background refresh while drawer is closed
let   _wdLastFetchedAt     = null;                 // ms timestamp of the most recent successful fetch

// ── localStorage cache helpers ─────────────────────────────────────────────────
/** Persist a weather payload to localStorage (capped at 5 locations). */
function _wdSaveToStorage(key, data) {
    try {
        const raw   = localStorage.getItem(_WD_LS_KEY);
        const store = raw ? JSON.parse(raw) : {};
        store[key]  = { data, fetchedAt: Date.now() };
        // Evict oldest entries if we're above 5 locations
        const keys = Object.keys(store);
        if (keys.length > 5) {
            keys.sort((a, b) => store[a].fetchedAt - store[b].fetchedAt)
                .slice(0, keys.length - 5)
                .forEach(k => delete store[k]);
        }
        localStorage.setItem(_WD_LS_KEY, JSON.stringify(store));
    } catch (_) {}
}

/** Load the persisted weather entry for given coords, or null if absent. */
function _wdLoadFromStorage(lat, lon) {
    try {
        const key   = `${parseFloat(lat).toFixed(3)},${parseFloat(lon).toFixed(3)}`;
        const raw   = localStorage.getItem(_WD_LS_KEY);
        if (!raw) return null;
        return JSON.parse(raw)[key] || null;   // { data, fetchedAt } | null
    } catch (_) { return null; }
}

// ── Sync-status label ─────────────────────────────────────────────────────────
/**
 * Update the small status line in the drawer header.
 * @param {'syncing'|'done'} state
 */
// UX-D-34 (batch 32, 23 Dec 2026): ONE "as of" wording for every cached or polled number (weather sheet, Tonight's
// sky, weather pill, currency rate, sky overlay, saved stargazing places). Before: "Updated 2880 mins ago",
// "3h ago", "updated 7:40 PM", "Rate of 18 Dec" were five separate formatters. Now: s2gAgo / s2gAsOf below.
/** "just now" · "5 min ago" · "3 h ago" (to 48 h) · "3 days ago" (to 7 days) · "on 14 Dec". */
function s2gAgo(ts) {
    ts = Number(ts) || 0;
    if (!ts) return 'a while ago';
    const mins = Math.max(0, Math.round((Date.now() - ts) / 60000));   // clock moved back → "just now", never "-3 min"
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins} min ago`;
    const h = Math.round(mins / 60);
    if (h < 48) return `${h} h ago`;
    const days = Math.round(h / 24);
    if (days <= 7) return `${days} days ago`;
    try { return 'on ' + new Date(ts).toLocaleDateString(s2gUiLocale(), { day: 'numeric', month: 'short' }); } catch (_) { return `${days} days ago`; }
}
/**
 * The shared as-of line. opts: { offline, failed, kind: 'updated' | 'rate', date: 'YYYY-MM-DD' (rate day) }
 *   s2gAsOf(t)                     → "Updated 5 min ago"
 *   s2gAsOf(t, {offline:true})     → "Offline · updated 3 h ago"
 *   s2gAsOf(t, {failed:true})      → "Couldn’t refresh · updated 3 h ago"
 *   s2gAsOf(t, {kind:'rate'})      → "Rate of 18 Dec"   ({offline:true} → "Offline rate from 18 Dec")
 */
function s2gAsOf(ts, opts) {
    opts = opts || {};
    if (opts.kind === 'rate') {
        let when = '';
        try { const d = opts.date ? new Date(opts.date + 'T12:00:00') : (ts ? new Date(ts) : null); when = d && !isNaN(d) ? d.toLocaleDateString(s2gUiLocale(), { day: 'numeric', month: 'short' }) : ''; } catch (_) {}
        return opts.offline ? `Offline rate from ${when || 'an earlier day'}` : (when ? `Rate of ${when}` : 'Daily rate');
    }
    const ago = s2gAgo(ts);
    if (opts.offline) return `Offline · updated ${ago}`;
    if (opts.failed)  return `Couldn\u2019t refresh · updated ${ago}`;
    return `Updated ${ago}`;
}
/** Announce an as-of line politely, only when its state changes (not on every 60 s tick). */
const _s2gAsOfState = {};
function s2gAsOfAnnounce(key, state, text) {
    if (_s2gAsOfState[key] === state) return;
    const first = !(key in _s2gAsOfState);
    _s2gAsOfState[key] = state;
    if (first && state === 'fresh') return;   // opening a sheet with fresh data says nothing extra
    let live = document.getElementById('s2gAsOfLive');
    if (!live) { live = document.createElement('div'); live.id = 's2gAsOfLive'; live.className = 'sr-only'; live.setAttribute('role', 'status'); live.setAttribute('aria-live', 'polite'); document.body.appendChild(live); }
    live.textContent = '';
    setTimeout(() => { live.textContent = text; }, 60);
}
window.s2gAgo = s2gAgo; window.s2gAsOf = s2gAsOf; window.s2gAsOfAnnounce = s2gAsOfAnnounce;
function _wdAgo(ts) { return s2gAgo(ts); }   // kept for older callers

// UX-D-05 (batch 7): cold open with no cache. Before: "LOADING LIVE DATA..." forever if the
// fetch failed. Now: skeleton; "Still loading…" at 3 s; at 8 s (or on failure) an error with
// Retry; a late answer still renders.
let _wdColdSeq = 0, _wdColdRetried = false;
function _wdColdLoad(lat, lon) {
    const seq = ++_wdColdSeq;
    const loading = document.getElementById('wdLoading');
    const content = document.getElementById('wdContent');
    if (!loading) return;
    loading.classList.remove('hidden'); loading.setAttribute('role', 'status');
    if (content) content.classList.add('hidden');
    loading.innerHTML = '<div class="v6-skel" aria-hidden="true"><div></div><div></div><div></div></div><p class="v6-wx-load-text">Loading weather…</p>';
    _wdSetSyncStatus('syncing');
    let settled = false;
    const showError = () => {
        if (settled || seq !== _wdColdSeq) return;
        settled = true;
        if (window.s2gMetrics) s2gMetrics.count('wx_cold_fail');   // UX-D-05 Measure (batch 55): wx_cold_fail vs wx_retry_ok
        _wdColdRetried = false;
        const off = navigator.onLine === false;
        // UX-0-15 (batch 59, 24 Dec 2026): the one load-error block (_s2gLoadState) instead of a copy of its markup with
        // its own "Trying…" fa-spin button. Same title, text and Try again (disabled on tap; the skeleton comes back).
        _s2gLoadState(loading, 'error', { icon: 'fa-cloud-bolt', title: 'Couldn\u2019t load weather',
            text: off ? 'You\u2019re offline. Connect, then try again.' : 'Check your connection and try again.',
            retry: () => {
                const key = `${parseFloat(lat).toFixed(3)},${parseFloat(lon).toFixed(3)}`;
                _wdDataCache.delete(key);
                _wdColdLoad(lat, lon);
                _wdColdRetried = true;   // UX-D-05 Measure (batch 55)
            } });
        const st = document.getElementById('wdSyncStatus'); if (st) st.innerHTML = '';
        const cond = document.getElementById('wdCondition'); if (cond) cond.textContent = 'No data yet';
    };
    const t3 = setTimeout(() => { if (!settled && seq === _wdColdSeq) { const t = loading.querySelector('.v6-wx-load-text'); if (t) t.textContent = 'Still loading…'; } }, 3000);
    const t8 = setTimeout(showError, 8000);
    _fetchWeatherDrawerData(lat, lon).then(data => {
        clearTimeout(t3); clearTimeout(t8);
        if (seq !== _wdColdSeq) return;
        if (data) {
            settled = true;
            loading.setAttribute('role', 'status');
            _renderWeatherDrawer(data);       // late answers still render, even after the error showed
            _wdSetSyncStatus('done');
            if (_wdColdRetried && window.s2gMetrics) s2gMetrics.count('wx_retry_ok');   // UX-D-05 Measure (batch 55)
            _wdColdRetried = false;
        } else showError();
    }).catch(() => { clearTimeout(t3); clearTimeout(t8); showError(); });
}

// UX-D-34 / UX-D-24 (batch 32, 23 Dec 2026): the header line uses the shared as-of wording.
// Before: "Updated 2880 mins ago" (minutes forever), "Syncing…" at 9 px, a failed refresh without a way to retry.
// Now: "Updated 2 days ago" / "Updated 3 h ago · updating…" / "Couldn't refresh · updated 3 h ago · Retry";
// text-2 colour; state changes are announced once (s2gAsOfAnnounce), the 60 s tick is silent.
let _wdSyncState = 'done';
let _wdCurLatLon = null;   // place the open sheet shows (for Retry)
function _wdSetSyncStatus(state) {
    const el = document.getElementById('wdSyncStatus');
    if (!el) return;
    _wdSyncState = state;
    el.className = 'v6-asof';
    if (state === 'offline' && _wdLastFetchedAt) {
        const off = navigator.onLine === false;
        const txt = s2gAsOf(_wdLastFetchedAt, off ? { offline: true } : { failed: true });
        el.classList.add('is-stale');
        el.innerHTML =
            `<i class="fa-solid fa-cloud-arrow-down" aria-hidden="true"></i><span class="v6-asof-text">${txt}</span>` +
            `<button type="button" class="v6-asof-retry" onclick="_wdRetryRefresh()">Retry</button>`;
        s2gAsOfAnnounce('weather', off ? 'offline' : 'failed', `Weather ${txt.charAt(0).toLowerCase() + txt.slice(1)}`);
        return;
    }
    if (state === 'syncing') {
        el.innerHTML =
            `<i class="fa-solid fa-rotate fa-spin" aria-hidden="true"></i>` +
            `<span class="v6-asof-text">${_wdLastFetchedAt ? s2gAsOf(_wdLastFetchedAt) + ' · updating…' : 'Updating…'}</span>`;
    } else {
        if (!_wdLastFetchedAt) { el.innerHTML = ''; return; }
        const txt = s2gAsOf(_wdLastFetchedAt);
        el.innerHTML = `<i class="fa-solid fa-circle-check" aria-hidden="true"></i><span class="v6-asof-text">${txt}</span>`;
        s2gAsOfAnnounce('weather', 'fresh', `Weather ${txt.charAt(0).toLowerCase() + txt.slice(1)}`);
    }
}
/** Retry button on the as-of line: refetch the place the sheet shows; keep the data on failure. */
function _wdRetryRefresh() {
    if (_wdActiveTab === 'stargazing' && typeof _sgLoadAndRender === 'function') { _sgLoadAndRender(); return; }
    const p = _wdCurLatLon; if (!p) return;
    _wdDataCache.delete(`${parseFloat(p.lat).toFixed(3)},${parseFloat(p.lon).toFixed(3)}`);
    _wdSetSyncStatus('syncing');
    _fetchWeatherDrawerData(p.lat, p.lon).then(data => {
        if (data) {
            _renderWeatherDrawer(data);
            _wdSetSyncStatus('done');
        } else _wdSetSyncStatus('offline');
    }).catch(() => _wdSetSyncStatus('offline'));
}

/** Start a 60-second tick that keeps the "Updated 5 min ago" label counting up (silently). */
function _wdStartStatusTick() {
    clearInterval(_wdStatusTickId);
    _wdStatusTickId = setInterval(() => {
        // Not while a fetch is running; the done and offline/failed lines both keep counting
        if (_wdSyncState === 'done' || _wdSyncState === 'offline') _wdSetSyncStatus(_wdSyncState);
    }, 60 * 1000);
}

// ── Open ──────────────────────────────────────────────────────────────────────
function openWeatherDrawer() {
    if (window.s2gMetrics) s2gMetrics.count('open_weather');   // UX-0-26 review (batch 61, 24 Dec 2026): which tools people open
    const overlay = document.getElementById('weatherDrawerOverlay');
    const sheet   = document.getElementById('weatherDrawerSheet');
    if (!overlay || !sheet) return;

    _setFabsVisible(false);

    // Hide bottom nav so the drawer gets the full bottom screen space
    const _wdNav = document.getElementById('masterGlobalNavigationBarDeck');
    if (_wdNav) _wdNav.style.display = 'none';

    // Reveal overlay + animate sheet in
    overlay.classList.remove('hidden');
    _s2gSheetA11y(sheet, true);   // UX-D-13 (batch 10)
    requestAnimationFrame(() => {
        requestAnimationFrame(() => {
            sheet.style.transform = 'translateY(0)';
        });
    });

    // Reset "Don't show on map" toggle — it's a per-session pending action, not persistent state
    _setWeatherHideToggle(false);

    // Restore last-visited tab (weather or stargazing)
    _wdSwitchTabUI(_wdActiveTab || 'weather');

    // Same place as the map pill and currency (see getPlaceTarget)
    const _pt = getPlaceTarget();
    let lat = _pt ? _pt.lat : userLat, lon = _pt ? _pt.lon : userLon;
    _wdCurLatLon = { lat, lon };   // UX-D-34 (batch 32): for the as-of line's Retry
    const _src = document.getElementById('wdPlaceSource');
    if (_src) _src.textContent = _s2gPlaceSourceText(_pt);
    _s2gSyncUseLocation(_src && _src.closest('.v6-place'), _pt, closeWeatherDrawer);

    const loading = document.getElementById('wdLoading');
    const content = document.getElementById('wdContent');

    // ── Stale-while-revalidate ────────────────────────────────────────────────
    // If we have persisted data from a previous session or background refresh,
    // render it instantly (no loading spinner) and kick off a background refresh.
    // On mobile this means the user sees weather data in <10ms instead of waiting
    // for a cold network fetch.
    const cached = _wdLoadFromStorage(lat, lon);
    if (cached) {
        // Show cached data immediately — skip the loading spinner
        if (loading) loading.classList.add('hidden');
        if (content) content.classList.remove('hidden');
        _renderWeatherDrawer(cached.data);
        _wdLastFetchedAt = cached.fetchedAt || _wdLastFetchedAt;   // UX-D-34 (batch 32): "Updated 2 days ago · updating…" names the shown data's age
        _wdSetSyncStatus('syncing');

        // Force-bypass in-session mem cache so we always hit the network here
        const key = `${parseFloat(lat).toFixed(3)},${parseFloat(lon).toFixed(3)}`;
        _wdDataCache.delete(key);
        _fetchWeatherDrawerData(lat, lon).then(data => {
            if (data) {
                _renderWeatherDrawer(data);
                _wdSetSyncStatus('done');
            } else {
                // Network failed — keep the cached data and say it's old (UX-D-05)
                _wdLastFetchedAt = cached.fetchedAt;
                _wdSetSyncStatus('offline');
            }
        });
    } else {
        // No cache at all — skeleton, then an error with Retry if nothing arrives (UX-D-05)
        _wdColdLoad(lat, lon);
    }

    // UX-D-34 (batch 32, 23 Dec 2026, D-S6): reopening on Tonight's sky refreshes it too (before: only a tab tap did,
    // so the sky panel could show a previous visit's hours with no age).
    if (_wdActiveTab === 'stargazing' && typeof _sgLoadAndRender === 'function') setTimeout(_sgLoadAndRender, 0);

    // Start the 1-min tick so "Updated X mins ago" counts up while drawer is open
    _wdStartStatusTick();

    // Live-refresh every 5 min while drawer stays open so UV/AQI stay current.
    // Clear any stale interval first (e.g. drawer reopened without closing properly).
    clearInterval(_wdRefreshInterval);
    _wdRefreshInterval = setInterval(() => {
        const key = `${parseFloat(lat).toFixed(3)},${parseFloat(lon).toFixed(3)}`;
        _wdDataCache.delete(key);
        _wdSetSyncStatus('syncing');
        _fetchWeatherDrawerData(lat, lon).then(data => {
            if (data) {
                _renderWeatherDrawer(data);
                _wdSetSyncStatus('done');
            } else {
                _wdSetSyncStatus(_wdLastFetchedAt ? 'offline' : 'done');   // UX-D-05: failed refresh is no longer silent
            }
        });
    }, _WD_CACHE_TTL);
}

// ── Close ─────────────────────────────────────────────────────────────────────
function closeWeatherDrawer() {
    const sheet   = document.getElementById('weatherDrawerSheet');
    const overlay = document.getElementById('weatherDrawerOverlay');
    if (!sheet || !overlay) return;

    // If user toggled "Don't show on map" — persist and hide the capsule
    const toggle = document.getElementById('wdHideCapsuleToggle');
    if (toggle && toggle.dataset.active === 'true') {
        localStorage.setItem('compass_show_weather_capsule', 'false');
        const capsule = document.getElementById('mapWeatherWidget');
        if (capsule) capsule.style.display = 'none';
        // Sync settings toggle to OFF
        _syncSettingsWeatherToggle(false);
    }

    // Hide overlay immediately — removes blur/dim at the moment of close
    overlay.classList.add('hidden');
    sheet.style.transform = 'translateY(100%)';
    _s2gSheetA11y(sheet, false);   // UX-D-13 (batch 10)
    // Stop both in-drawer timers
    clearInterval(_wdRefreshInterval);
    clearInterval(_wdStatusTickId);
    _wdRefreshInterval = null;
    _wdStatusTickId    = null;
    // Post-animation cleanup only (nav + FAB restore)
    setTimeout(() => {
        const _wdNav = document.getElementById('masterGlobalNavigationBarDeck');
        if (_wdNav) _wdNav.style.display = '';
        _updateFabVisibility();
    }, 340);
}

// ── Data fetch — fully Open-Meteo ────────────────────────────────────────────
// Three parallel calls: weather+hourly (Open-Meteo forecast),
// air quality (Open-Meteo air-quality), and reverse geocode (Nominatim).
// OWM / GAS proxy is no longer used by the drawer.
async function _fetchWeatherDrawerData(lat, lon) {
    const key = `${parseFloat(lat).toFixed(3)},${parseFloat(lon).toFixed(3)}`;
    const hit  = _wdDataCache.get(key);
    if (hit && (Date.now() - hit.fetchedAt) < _WD_CACHE_TTL) return hit.data;

    try {
        const latStr = parseFloat(lat).toFixed(4);
        const lonStr = parseFloat(lon).toFixed(4);

        const [wxResp, aqiResp, geo] = await Promise.all([
            fetch(
                `https://api.open-meteo.com/v1/forecast` +
                `?latitude=${latStr}&longitude=${lonStr}` +
                `&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation` +
                `,weather_code,wind_speed_10m,uv_index,is_day` +
                `&hourly=temperature_2m,weather_code,precipitation_probability,precipitation,wind_speed_10m,is_day` +
                `,cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high` +
                `,relative_humidity_2m,dew_point_2m,visibility` +
                `,cape,lifted_index,wind_speed_250hPa` +
                `&daily=sunrise,sunset` +
                `&timezone=auto&forecast_days=2`
            ),
            fetch(
                `https://air-quality-api.open-meteo.com/v1/air-quality` +
                `?latitude=${latStr}&longitude=${lonStr}` +
                `&current=us_aqi,pm2_5&timezone=auto`
            ).catch(() => null),
            _reverseGeocode(lat, lon),
        ]);

        const wx  = await wxResp.json();
        const aqi = aqiResp ? await aqiResp.json().catch(() => null) : null;

        if (!wx.current) return null;

        const cur   = wx.current;
        const daily = wx.daily || {};

        // sunrise/sunset: Open-Meteo returns ISO strings "2024-01-15T07:30" (local TZ)
        const toUnix = iso => iso ? Math.round(new Date(iso).getTime() / 1000) : 0;
        const sunriseUnix = toUnix(daily.sunrise?.[0]);
        const sunsetUnix  = toUnix(daily.sunset?.[0]);

        // AQI: prefer Open-Meteo us_aqi; fall back to PM2.5 EPA calc
        let aqiValue = null;   // UX-D-04: null = unavailable (was 0, which rendered a green "Good")
        if (aqi?.current?.us_aqi != null && isFinite(aqi.current.us_aqi)) {
            aqiValue = Math.round(aqi.current.us_aqi);
        } else if (aqi?.current?.pm2_5 != null) {
            aqiValue = _calcUsAqi(aqi.current.pm2_5);
        }

        // UX-D-12 (batch 19): remember the place's zone, and find "now" on the place's clock.
        // Before: "now" came from the phone's clock, so a trip city 1–12 h away started the strip at the wrong hour.
        const tzInfo  = _s2gRememberTz(lat, lon, wx);
        const nowH    = new Date(Date.now() + (tzInfo ? tzInfo.offset * 1000 : -new Date().getTimezoneOffset() * 60000));
        const nowISO  = `${nowH.getUTCFullYear()}-` +
                        `${String(nowH.getUTCMonth()+1).padStart(2,'0')}-` +
                        `${String(nowH.getUTCDate()).padStart(2,'0')}T` +
                        `${String(nowH.getUTCHours()).padStart(2,'0')}:00`;
        const htimes  = wx.hourly?.time || [];
        let   startIdx = htimes.findIndex(t => t >= nowISO);
        if (startIdx < 0) startIdx = 0;

        const hourly = [];
        for (let i = startIdx; i < Math.min(startIdx + 24, htimes.length); i++) {
            hourly.push({
                time:           htimes[i],
                temp:           Math.round(wx.hourly.temperature_2m[i] ?? 0),
                code:           wx.hourly.weather_code[i] ?? 0,
                isDay:          wx.hourly.is_day[i] === 1,
                precip:         wx.hourly.precipitation_probability[i] ?? 0,
                // Stargazing fields
                cloudCover:     wx.hourly.cloud_cover?.[i]      ?? null,
                cloudCoverLow:  wx.hourly.cloud_cover_low?.[i]  ?? null,
                cloudCoverMid:  wx.hourly.cloud_cover_mid?.[i]  ?? null,
                cloudCoverHigh: wx.hourly.cloud_cover_high?.[i] ?? null,
                humidity:       wx.hourly.relative_humidity_2m?.[i] ?? null,
                dewPoint:       wx.hourly.dew_point_2m?.[i]     ?? null,
                visibility:     wx.hourly.visibility?.[i]       ?? null, // meters
                windSpeed:      wx.hourly.wind_speed_10m[i]     ?? 0,
                // Atmospheric stability / seeing fields
                precipMm:       wx.hourly.precipitation?.[i]           ?? 0,
                cape:           wx.hourly.cape?.[i]              ?? null, // J/kg convective instability
                liftedIndex:    wx.hourly.lifted_index?.[i]      ?? null, // atmospheric stability index
                wind250:        wx.hourly.wind_speed_250hPa?.[i] ?? null, // km/h jet-stream layer
            });
        }

        const data = {
            city:          geo.city    || '',
            country:       geo.country || '',
            tier:          geo.tier    || 'unknown',
            description:   _wmoDescription(cur.weather_code),
            wmoCode:       cur.weather_code,
            isDay:         cur.is_day === 1,
            temp:          cur.temperature_2m == null ? null : Math.round(cur.temperature_2m),   // UX-D-04: no fake 0°
            feelsLike:     (cur.apparent_temperature ?? cur.temperature_2m) == null ? null : Math.round(cur.apparent_temperature ?? cur.temperature_2m),
            humidity:      cur.relative_humidity_2m ?? null,
            windSpeed:     cur.wind_speed_10m       ?? null,
            sunrise:       sunriseUnix,
            sunset:        sunsetUnix,
            aqi:           aqiValue,
            uvi:           cur.uv_index ?? 0,
            hourly,
            tz:            tzInfo ? { tz: tzInfo.tz, abbr: tzInfo.abbr, offset: tzInfo.offset } : null,   // UX-D-12 (batch 19); offset: batch 34 (moon per hour)
            lat:           parseFloat(lat), lon: parseFloat(lon),                   // UX-D-37 (batch 32): for moonrise/moonset
        };

        const now = Date.now();
        _wdDataCache.set(key, { data, fetchedAt: now });
        _wdLastFetchedAt = now;          // track for "Updated X mins ago"
        _wdSaveToStorage(key, data);     // persist across sessions + page reloads
        return data;
    } catch (e) {
        console.warn('[WeatherDrawer] fetch failed:', e.message);
        return null;
    }
}

// ── Render ────────────────────────────────────────────────────────────────────
function _renderWeatherDrawer(data) {
    const loading = document.getElementById('wdLoading');
    const content = document.getElementById('wdContent');
    if (loading) loading.classList.add('hidden');
    if (content) content.classList.remove('hidden');

    // ── Header ────────────────────────────────────────────────────────────────
    const cityEl    = document.getElementById('wdCity');
    const condEl    = document.getElementById('wdCondition');
    const tempHero  = document.getElementById('wdTempHero');
    const feelsLine = document.getElementById('wdFeelsLine');
    const feelsVal  = document.getElementById('wdFeelsVal');

    // UX-D-12 (batch 19, 21 Dec 2026): note whose clock the hours, sunrise and golden hour use
    const wdTzEl = document.getElementById('wdTzNote');
    if (wdTzEl) { const n = _s2gTzNote(data.tz, data.city); wdTzEl.textContent = n; wdTzEl.classList.toggle('hidden', !n); }
    if (data.tz && !_s2gPlaceTz) _s2gPlaceTz = { tz: data.tz.tz, abbr: data.tz.abbr, offset: 0, lat: NaN, lon: NaN };
    if (cityEl) {
        cityEl.textContent = (data.city && data.country)
            ? `${data.city}, ${data.country}`
            : (data.city || 'Your Location');
    }
    if (condEl) {
        const ic = _wmoIconClass(data.wmoCode ?? 0, data.isDay !== false);
        condEl.innerHTML =
            `<i class="fa-solid ${ic} text-[10px]"></i>` +
            `<span>${_wdCapitalize(data.description || '')}</span>`;
    }
    if (tempHero && data.temp !== undefined) {
        tempHero.textContent = data.temp == null ? '—°' : `${s2gTempVal(data.temp)}°`;   // UX-0-20 (batch 37): °C or °F by Settings › Temperature
    }
    if (feelsLine && feelsVal && data.feelsLike !== undefined) {
        feelsVal.textContent = data.feelsLike == null ? '—°' : `${s2gTempVal(data.feelsLike)}°`;
        feelsLine.classList.remove('hidden');
    }

    // ── AQI ───────────────────────────────────────────────────────────────────
    // UX-D-04 (17 Dec 2026): a failed air-quality fetch says "Unavailable" in grey.
    // Before: value "—" with a green "Good" label (the failure became a reassuring reading).
    const aqiMissing = data.aqi == null || !isFinite(data.aqi);
    const aqiInfo  = aqiMissing ? { label: 'Unavailable', color: 'var(--v6-text-3)' } : _getAqiLabel(data.aqi);
    const aqiValEl = document.getElementById('wdAqiValue');
    const aqiLblEl = document.getElementById('wdAqiLabel');
    if (aqiValEl) {
        aqiValEl.textContent  = aqiMissing ? '—' : String(data.aqi);
        aqiValEl.style.color  = aqiInfo.color;
    }
    if (aqiLblEl) {
        aqiLblEl.textContent  = aqiInfo.label;
        aqiLblEl.style.color  = aqiInfo.color;
        aqiLblEl.classList.toggle('is-unavailable', aqiMissing);
    }

    // ── UV ────────────────────────────────────────────────────────────────────
    // The deprecated OWM /data/2.5/uvi endpoint can return stale values (e.g. UV 9 at midnight).
    // Clamp to 0 client-side whenever the current time is outside sunrise–sunset.
    const _nowSec       = Date.now() / 1000;
    const _isNight      = (data.sunrise && data.sunset)
                            ? (_nowSec < data.sunrise || _nowSec > data.sunset)
                            : false;
    const effectiveUvi  = _isNight ? 0 : (data.uvi || 0);

    const uvInfo    = _getUvLabel(effectiveUvi);
    const uvValEl   = document.getElementById('wdUvValue');
    const uvPulseEl = document.getElementById('wdUvPulse');
    const uvLblEl   = document.getElementById('wdUvLabel');
    const uvAdvEl   = document.getElementById('wdUvAdvice');
    if (uvValEl) {
        uvValEl.textContent = Math.round(effectiveUvi);
        uvValEl.style.color = uvInfo.color;
    }
    if (uvLblEl) { uvLblEl.textContent = uvInfo.label;  uvLblEl.style.color = uvInfo.color; }
    if (uvAdvEl) { uvAdvEl.textContent = _isNight ? 'No UV at night' : uvInfo.advice; }
    if (uvPulseEl) {
        if (effectiveUvi >= 6) {
            uvPulseEl.classList.remove('hidden');
            uvPulseEl.classList.add('wd-uv-pulse');
            uvPulseEl.style.backgroundColor = uvInfo.color;
        } else {
            uvPulseEl.classList.add('hidden');
            uvPulseEl.classList.remove('wd-uv-pulse');
        }
    }

    // ── Golden / Blue Hour ────────────────────────────────────────────────────
    const goldenEl = document.getElementById('wdGoldenHour');
    const blueEl   = document.getElementById('wdBlueHour');
    if (data.sunset) {
        const golden = _calcGoldenHour(data.sunset);
        const blue   = _calcBlueHour(data.sunset);
        if (goldenEl) goldenEl.textContent = `${golden.start} – ${golden.end}`;
        if (blueEl)   blueEl.textContent   = `${blue.start} – ${blue.end}`;
    } else {
        if (goldenEl) goldenEl.textContent = 'Unavailable';
        if (blueEl)   blueEl.textContent   = 'Unavailable';
    }

    // ── Solar Cycle ───────────────────────────────────────────────────────────
    const sunriseEl = document.getElementById('wdSunrise');
    const sunsetEl  = document.getElementById('wdSunset');
    if (sunriseEl) sunriseEl.textContent = data.sunrise ? _wdFormatTime(data.sunrise) : '—';
    if (sunsetEl)  sunsetEl.textContent  = data.sunset  ? _wdFormatTime(data.sunset)  : '—';

    // ── Hourly Forecast (next 24 h from Open-Meteo) ──────────────────────────
    // UX-D-28 + UX-D-24 (batch 32, 23 Dec 2026): Before: rain printed only when > 0 at 8 px blue, a transparent
    // "0%" otherwise (blank = no rain or no data?), time labels 9 px / 11.5 px in text-3 (4.0:1), no sentence.
    // Now: one 14 px summary above the strip ("Rain soon: likely from 2 PM (70%)", "Dry for the next 24 h",
    // "Rain forecast unavailable"); every chip prints its chance ("0%" dry, "—" no data); chips ≥ 40 % get a
    // drop icon and tint (not colour alone); time labels 12 px text-2; the strip is a named, focusable region.
    const strip = document.getElementById('wdForecastStrip');
    const sumEl = document.getElementById('wdRainSummary');
    if (sumEl) sumEl.textContent = (data.hourly && data.hourly.length) ? _wdRainSummary(data.hourly) : '';
    if (strip) {
        if (data.hourly && data.hourly.length > 0) {
            strip.innerHTML = data.hourly.map(slot => {
                const timePart = _wdHourLabel(slot.time);           // "12 AM", "3 PM"
                const ic = _wmoIconClass(slot.code, slot.isDay);
                const p = slot.precip;
                const wet = p != null && p >= 40;
                const pTxt = p == null ? '—' : `${Math.round(p)}%`;
                const pLbl = p == null ? 'rain chance unknown' : `${Math.round(p)}% chance of ${_wdIsSnow(slot.code) ? 'snow' : 'rain'}`;
                return (
                    `<div class="v6-hr${wet ? ' is-wet' : ''}" role="listitem" aria-label="${timePart}, ${s2gTempVal(slot.temp)}°, ${pLbl}">` +
                        `<span class="v6-hr-time" aria-hidden="true">${timePart}</span>` +
                        `<i class="fa-solid ${ic} text-[14px]" aria-hidden="true"></i>` +
                        `<span class="v6-hr-temp" aria-hidden="true">${s2gTempVal(slot.temp)}°</span>` +
                        `<span class="v6-hr-rain" aria-hidden="true">${wet ? '<i class="fa-solid fa-droplet"></i>' : ''}${pTxt}</span>` +
                    `</div>`
                );
            }).join('');
            strip.setAttribute('role', 'list');
        } else {
            strip.removeAttribute('role');
            strip.innerHTML =
                `<span class="v6-hours-empty">Forecast unavailable</span>`;
        }
    }
}

/** "2026-12-23T14:00" → "2 PM" (the place's wall clock; the strings are already place-local). */
function _wdHourLabel(t) {
    const h = parseInt(String(t || '').slice(11, 13), 10);
    if (!isFinite(h)) return '—';
    return s2gFmt.hour(h);   // UX-0-20 (batch 37): "2 PM" / "14:00" by the phone's clock (was always 12 h)
}
function _wdIsSnow(code) { return (code >= 71 && code <= 77) || code === 85 || code === 86; }
/**
 * UX-D-28 (batch 32): one sentence for the next 24 h. Threshold "likely" = 40 %.
 * Dry → "Dry for the next 24 h"; low chances → "Mostly dry · 30% chance around 5 PM";
 * wet now → "Rain likely until 4 PM (70%)"; within 2 h → "Rain soon: likely from 2 PM (70%)";
 * later → "Showers likely 2 – 5 PM (70%)" (≤ 4 h) or "Rain likely from 6 AM tomorrow (80%)"; all day →
 * "Rain likely all day (up to 80%)"; no precipitation data → "Rain forecast unavailable".
 */
// UX-D-27 (batch 39, 23 Dec 2026): when rain is in the sentence, add the 24 h amount in the person's unit
// ("Rain likely from 2 PM (70%) · about 4 mm" / "· about 0.16 in"). Before: no amount anywhere.
function _wdRainSummary(hourly) {
    const txt = _wdRainSummaryCore(hourly);
    if (/^(Dry|Rain forecast unavailable)/.test(txt)) return txt;
    const sum = hourly.slice(0, 24).reduce((t, h) => t + (isFinite(+h.precipMm) ? +h.precipMm : 0), 0);
    return sum >= 0.2 ? `${txt} · about ${s2gFmtPrecip(sum)}` : txt;
}
function _wdRainSummaryCore(hourly) {
    const hs = hourly.slice(0, 24);
    if (!hs.length || hs.every(h => h.precip == null)) return 'Rain forecast unavailable';
    const P = h => (h.precip == null ? 0 : h.precip);
    const day0 = String(hs[0].time).slice(0, 10);
    const when = i => `${_wdHourLabel(hs[i].time)}${String(hs[i].time).slice(0, 10) !== day0 ? ' tomorrow' : ''}`;
    const endLbl = j => (j + 1 < hs.length ? when(j + 1) : null);   // end of the last wet hour
    const first = hs.findIndex(h => P(h) >= 40);
    if (first < 0) {
        let mi = 0; hs.forEach((h, i) => { if (P(h) > P(hs[mi])) mi = i; });
        return P(hs[mi]) < 20 ? 'Dry for the next 24 h' : `Mostly dry · ${Math.round(P(hs[mi]))}% chance around ${when(mi)}`;
    }
    let last = first; while (last + 1 < hs.length && P(hs[last + 1]) >= 40) last++;
    let peak = 0; for (let i = first; i <= last; i++) peak = Math.max(peak, P(hs[i]));
    const snowy = hs.slice(first, last + 1).some(h => _wdIsSnow(h.code));
    const word = snowy ? 'Snow' : 'Rain', shower = snowy ? 'Snow' : 'Showers';
    const pct = `(${Math.round(peak)}%)`;
    const wetCount = hs.filter(h => P(h) >= 40).length;
    if (first === 0 && last >= hs.length - 1) return `${word} likely all day (up to ${Math.round(peak)}%)`;
    if (wetCount >= 18) return `${word} likely most of the next 24 h (up to ${Math.round(peak)}%)`;
    if (first === 0) return endLbl(last) ? `${word} likely until ${endLbl(last)} ${pct}` : `${word} likely ${pct}`;
    const lead = first <= 2 ? `${word} soon: likely from` : `${word} likely from`;
    if (last === first && first > 2) return `${shower} likely around ${when(first)} ${pct}`;
    if (last - first <= 3 && endLbl(last) && first > 2) return `${shower} likely ${_wdHourLabel(hs[first].time)} – ${endLbl(last)} ${pct}`;
    return `${lead} ${when(first)} ${pct}`;
}

// ══════════════════════════════════════════════════════════════════════════════
// STARGAZING ENGINE
// Astronomical seeing score based on:
//   Cloud cover (50%) · Humidity/dew-point/fog (25%) · Wind (15%) · Moon (10%)
// All data from Open-Meteo hourly fields; moon phase from Meeus algorithm.
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Moon phase via simplified Meeus algorithm.
 * Returns { illumination: 0–1, phase: 0–1, phaseName, phaseEmoji }
 * phase 0/1 = New Moon, 0.5 = Full Moon
 */
function _sgMoonPhase(date) {
    const JD = (date.getTime() / 86400000) + 2440587.5;
    const T  = (JD - 2451545.0) / 36525.0;
    // Moon's mean longitude (deg)
    const Lm = ((218.3165 + 481267.8813 * T) % 360 + 360) % 360;
    // Sun's mean longitude (deg)
    const Ls = ((280.4665 + 36000.7698 * T) % 360 + 360) % 360;
    // Elongation (0°= new, 180°= full)
    const elong = ((Lm - Ls) % 360 + 360) % 360;
    const phase = elong / 360;
    // Illuminated fraction (0=new, 1=full)
    const illumination = (1 - Math.cos(elong * Math.PI / 180)) / 2;

    let phaseName, phaseEmoji;
    if (phase < 0.025 || phase >= 0.975) { phaseName = 'New Moon';        phaseEmoji = '🌑'; }
    else if (phase < 0.24)               { phaseName = 'Waxing Crescent';  phaseEmoji = '🌒'; }
    else if (phase < 0.26)               { phaseName = 'First Quarter';    phaseEmoji = '🌓'; }
    else if (phase < 0.49)               { phaseName = 'Waxing Gibbous';   phaseEmoji = '🌔'; }
    else if (phase < 0.51)               { phaseName = 'Full Moon';        phaseEmoji = '🌕'; }
    else if (phase < 0.74)               { phaseName = 'Waning Gibbous';   phaseEmoji = '🌖'; }
    else if (phase < 0.76)               { phaseName = 'Third Quarter';    phaseEmoji = '🌗'; }
    else                                 { phaseName = 'Waning Crescent';  phaseEmoji = '🌘'; }

    // UX-0-12 (batch 35, 23 Dec 2026): sentence case ("Waxing Gibbous" → "Waxing gibbous")
    phaseName = phaseName.charAt(0) + phaseName.slice(1).toLowerCase();
    return { illumination, phase, phaseName, phaseEmoji };
}

/**
 * Bortle scale estimate from geocoder tier + well-known mega-city list.
 * Returns { bortle: 2–9, label, desc }
 */
function _sgBortleEstimate(cityName, tier) {
    const MEGA = [
        'london','paris','tokyo','osaka','beijing','shanghai','new york','los angeles',
        'chicago','houston','dubai','seoul','jakarta','mumbai','delhi','mexico city',
        'cairo','karachi','dhaka','manila','istanbul','moscow','sao paulo','kinshasa',
        'lagos','rio de janeiro','bangalore','singapore','hong kong','bangkok','toronto',
        'sydney','melbourne','kuala lumpur','bogota','lima','chicago','philadelphia',
        'phoenix','san antonio','san diego','dallas','austin','san francisco',
        'amsterdam','berlin','madrid','rome','barcelona','vienna','zürich','brussels',
        'warsaw','prague','budapest','bucharest','tehran','baghdad','riyadh',
    ];
    const lower = (cityName || '').toLowerCase();
    const isMega = MEGA.some(c => lower.includes(c));

    if (isMega)               return { bortle: 8, label: 'City Sky (Bortle 8)',    desc: 'Only Moon, planets & brightest stars visible' };
    if (tier === 'city')      return { bortle: 7, label: 'Suburban-City (Bortle 7)', desc: 'Few stars; Milky Way invisible' };
    if (tier === 'town')      return { bortle: 5, label: 'Suburban Sky (Bortle 5)', desc: 'Milky Way glimpsed on best nights' };
    if (tier === 'village')   return { bortle: 3, label: 'Rural Sky (Bortle 3)',    desc: 'Milky Way plainly visible' };
    /* unknown */             return { bortle: 4, label: 'Rural-Suburban (Bortle 4)', desc: 'Milky Way faintly visible' };
}

/**
 * Per-hour atmospheric quality score (0–100, higher = better).
 *
 * Returns BOTH a combined score and two orthogonal sub-scores:
 *   transparencyScore — how clear/dry the sky is (DSO faintness)
 *   seeingScore       — how stable the air column is (planetary detail)
 *
 * Transparency weights: cloud 55% | humidity/fog 25% | precip/code 20%
 * Seeing weights:       jet-stream 40% | CAPE+LI stability 35% | surface wind 25%
 * Combined:             transparency 50% + seeing 50%, then moon blended at 12%
 *
 * Optional stHour: { seeing:1-8, transparency:1-8 } from 7Timer! ASTRO.
 * When present it is blended at 25% weight into the final combined score.
 */
// UX-D-37 (batch 32, 23 Dec 2026): moonrise / moonset calculated from the Moon's position (low-precision lunar
// series from Meeus, no network). Before: interpolated from the phase between sunrise and sunset, "sets" was
// always rise + 12 h, printed as "~9:00 PM". Checked against PyEphem for 6 dates and cities.
/** Geocentric altitude of the Moon minus its rise/set altitude (Meeus h0 = 0.7275·parallax − 34′), radians. */
function s2gMoonAltRel(date, lat, lon) {
    const rad = Math.PI / 180, d = date.getTime() / 864e5 - 0.5 + 2440588 - 2451545, e = rad * 23.4397;
    const L = 218.316 + 13.176396 * d, M = rad * (134.963 + 13.064993 * d), F = rad * (93.272 + 13.229350 * d);
    const D = rad * (297.850 + 12.190749 * d), Ms = rad * (357.529 + 0.98560028 * d);
    const l = rad * (L + 6.289 * Math.sin(M) + 1.274 * Math.sin(2 * D - M) + 0.658 * Math.sin(2 * D)
        + 0.214 * Math.sin(2 * M) - 0.186 * Math.sin(Ms) - 0.114 * Math.sin(2 * F));
    const b = rad * (5.128 * Math.sin(F) + 0.281 * Math.sin(M + F) + 0.278 * Math.sin(M - F) + 0.173 * Math.sin(2 * D - F));
    const dist = 385001 - 20905 * Math.cos(M) - 3699 * Math.cos(2 * D - M) - 2956 * Math.cos(2 * D);
    const ra = Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l));
    const dec = Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l));
    const H = rad * (280.16 + 360.9856235 * d) + rad * lon - ra, phi = rad * lat;
    const h = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
    return h - (0.7275 * Math.asin(6378.14 / dist) - 0.5667 * rad);
}
/** First moonrise and moonset in the 24 h after `from`. { rise: Date|null, set: Date|null, alwaysUp, alwaysDown } */
function s2gMoonTimes(from, lat, lon) {
    const step = 10 * 60000, t0 = from.getTime();
    let rise = null, set = null, prev = s2gMoonAltRel(from, lat, lon), anyUp = prev > 0, allUp = prev > 0;
    for (let t = t0 + step; t <= t0 + 864e5; t += step) {
        const cur = s2gMoonAltRel(new Date(t), lat, lon);
        if (cur > 0) anyUp = true; else allUp = false;
        if ((prev <= 0) !== (cur <= 0)) {
            const at = new Date(t - step + step * (prev / (prev - cur)));
            if (cur > 0) { if (!rise) rise = at; } else if (!set) set = at;
        }
        prev = cur;
        if (rise && set) break;
    }
    return { rise, set, alwaysUp: allUp && !rise && !set, alwaysDown: !anyUp };
}
// Decision C (batch 34, 23 Dec 2026; relates to UX-D-37, UX-D-30): the moon counts only while it is in the sky.
// Before: every hour lost moonIllum × 28 (moon "down") or × 72 ("up") on a 12 % weight, and rise/set were never
// known, so a full moon cost ~3 points all night (a clear full-moon night read "Excellent") and a moon that set at
// 1 AM changed nothing. Now: per hour, the Moon's altitude for the place (s2gMoonAltRel) decides; an hour with
// the moon up loses illumination × SG_MOON_MAX of its score, an hour with it down loses nothing. One helper is
// used by Tonight's sky (gauge, sentence, best window, hourly strip), the planner nights / saved places and the
// map overlay. Cloud caps (batch 23) still apply on top.
const SG_MOON_MAX = 0.5;   // full moon up: a clear ~100 hour reads 50 ("Fair"), below the 55 best-window line
/** Moon glare for one instant: { up, alt (deg), glare 0–1 } or null when the place is unknown. */
function s2gMoonGlare(date, lat, lon, illum) {
    if (!date || !isFinite(date.getTime()) || !isFinite(lat) || !isFinite(lon) || lat == null || lon == null) return null;
    const alt = s2gMoonAltRel(date, +lat, +lon) * 180 / Math.PI;
    const up = alt > 0;
    return { up, alt, glare: up ? Math.max(0, Math.min(1, Number(illum) || 0)) : 0 };
}
/** Real instant of a place-clock hour "2026-12-23T22:00". ctx: { utc } | { offset (s) } | { tz } — else phone clock. */
function _sgSlotDate(iso, ctx) {
    if (!iso) return null;
    const base = Date.parse(String(iso).slice(0, 16) + ':00Z');
    if (!isFinite(base)) return null;
    if (ctx && ctx.utc) return new Date(base);
    if (ctx && isFinite(ctx.offset) && ctx.offset != null) return new Date(base - ctx.offset * 1000);
    if (ctx && ctx.tz && typeof _s2gTzOffsetMin === 'function') {
        let off = _s2gTzOffsetMin(ctx.tz, new Date(base));
        if (off != null) { off = _s2gTzOffsetMin(ctx.tz, new Date(base - off * 60000)) ?? off; return new Date(base - off * 60000); }
    }
    return new Date(iso);
}

// UX-D-09 follow-up (batch 23, 22 Dec 2026): one cloud ceiling for every sky score (Tonight's sky hours and
// average, planner nights, saved places, map overlay points in map.js). cloudPct = effective cloud cover 0–100.
function _sgCloudCap(cloudPct) {
    const c = Number(cloudPct) || 0;
    return c >= 95 ? 10 : c >= 80 ? 20 : c >= 60 ? 40 : 100;
}
/** Average of hourly scores, capped by the average effective cloud (so the night never reads better than its sky). */
function _sgNightScore(scored) {
    if (!scored || !scored.length) return 0;
    const avg = Math.round(scored.reduce((a, h) => a + (h.score || 0), 0) / scored.length);
    const cloud = scored.reduce((a, h) => a + (100 - (h.cloudScore ?? 100)), 0) / scored.length;
    return Math.min(avg, _sgCloudCap(cloud));
}

function _sgHourScore(slot, moonIllum, moonriseUnix, moonsetUnix, stHour, moonCtx) {

    // ══════════════════════════════════════════════════════════════
    //  TRANSPARENCY — how clear / dry the sky is
    // ══════════════════════════════════════════════════════════════

    // ── T1. Cloud cover (55%) ──
    const ccl = slot.cloudCoverLow  ?? 0;
    const ccm = slot.cloudCoverMid  ?? 0;
    const cch = slot.cloudCoverHigh ?? 0;
    // Low clouds are fully opaque; cirrus is ~25% as bad for DSOs
    const effectiveCloud = Math.min(100, ccl * 1.0 + ccm * 0.65 + cch * 0.25);
    const cloudScore = Math.max(0, 100 - effectiveCloud);

    // ── T2. Humidity / dew-point / fog (25%) ──
    const rh   = slot.humidity  ?? 50;
    const temp = slot.temp      ?? 15;
    const dew  = slot.dewPoint  ?? (temp - (100 - rh) / 5);
    const ddelta = temp - dew;   // dew-point spread — lower = more fog risk

    let humScore = 100;
    if      (ddelta < 1)  humScore = 10;  // fog imminent
    else if (ddelta < 3)  humScore = 30;  // mist risk
    else if (ddelta < 6)  humScore = 55;  // high humidity
    else if (rh > 90)     humScore = 55;
    else if (rh > 80)     humScore = 72;
    else if (rh > 70)     humScore = 86;

    // Visibility override (Open-Meteo in metres)
    const vis = slot.visibility ?? 20000;
    if      (vis < 1000)  humScore = Math.min(humScore, 15);
    else if (vis < 3000)  humScore = Math.min(humScore, 40);
    else if (vis < 6000)  humScore = Math.min(humScore, 65);

    // ── T3. Precipitation / weather code (20%) ──
    const precipMm = slot.precipMm ?? 0;
    const wcode    = slot.code     ?? 0;
    let precipScore = 100;
    if      (precipMm >= 5)   precipScore = 0;   // heavy rain
    else if (precipMm >= 1)   precipScore = 15;  // rain
    else if (precipMm >= 0.3) precipScore = 45;  // drizzle
    else if (precipMm > 0)    precipScore = 70;  // trace
    // Weather code penalties for fog / storm / snow regardless of precipMm
    if (wcode >= 95)          precipScore = Math.min(precipScore, 5);  // thunderstorm
    else if (wcode >= 80)     precipScore = Math.min(precipScore, 20); // showers
    else if (wcode >= 71 && wcode <= 77) precipScore = Math.min(precipScore, 30); // snow
    else if (wcode >= 51 && wcode <= 67) precipScore = Math.min(precipScore, 50); // drizzle/rain
    else if (wcode === 45 || wcode === 48) precipScore = Math.min(precipScore, 20); // fog

    const transparencyScore = Math.round(
        cloudScore  * 0.55 +
        humScore    * 0.25 +
        precipScore * 0.20
    );

    // ══════════════════════════════════════════════════════════════
    //  SEEING — how stable the atmospheric column is
    // ══════════════════════════════════════════════════════════════

    // ── S1. Jet stream — wind_speed_250hPa at ~10 km altitude (40%) ──
    const w250 = slot.wind250 ?? 40; // km/h — assume moderate if unknown
    const jetScore = w250 < 20  ? 100
                   : w250 < 40  ? 85
                   : w250 < 60  ? 65
                   : w250 < 80  ? 40
                   : w250 < 100 ? 20 : 5;

    // ── S2. CAPE + Lifted Index — convective stability (35%) ──
    const cape = slot.cape        ?? 0;    // J/kg
    const li   = slot.liftedIndex ?? 2;   // positive = stable

    // CAPE component (lower is better)
    const capeScore = cape <= 0   ? 100
                    : cape < 100  ? 90
                    : cape < 300  ? 75
                    : cape < 500  ? 55
                    : cape < 1000 ? 30
                    : cape < 2000 ? 12 : 2;

    // Lifted Index component (positive = stable = good)
    const liScore = li >= 3    ? 100
                  : li >= 0    ? 85
                  : li >= -2   ? 65
                  : li >= -5   ? 35
                  : li >= -10  ? 15 : 2;

    const stabilityScore = Math.round((capeScore + liScore) / 2);

    // ── S3. Surface wind (25%) ──
    const wind = slot.windSpeed ?? 0; // km/h
    const surfWindScore = wind < 5  ? 100
                        : wind < 10 ? 90
                        : wind < 20 ? 75
                        : wind < 30 ? 55
                        : wind < 45 ? 30 : 10;

    const seeingScore = Math.round(
        jetScore       * 0.40 +
        stabilityScore * 0.35 +
        surfWindScore  * 0.25
    );

    // ══════════════════════════════════════════════════════════════
    //  COMBINED — transparency + seeing, then moon + 7Timer blend
    // ══════════════════════════════════════════════════════════════

    let combined = transparencyScore * 0.50 + seeingScore * 0.50;

    // ── Optional 7Timer! ASTRO calibration anchor (25% blend) ──
    let calibrated = false;
    if (stHour && stHour.seeing >= 1 && stHour.transparency >= 1) {
        // 7Timer seeing & transparency are 1-8 scales (8 = best)
        const st7Transparency = Math.round(((stHour.transparency - 1) / 7) * 100);
        const st7Seeing       = Math.round(((stHour.seeing       - 1) / 7) * 100);
        const st7Combined     = (st7Transparency + st7Seeing) / 2;
        combined   = combined * 0.75 + st7Combined * 0.25;
        calibrated = true;
    }

    // ── Moon impact — 12% of combined score ──
    const slotUnix = slot.time
        ? Math.round(new Date(slot.time).getTime() / 1000)
        : 0;
    let moonAbove = false;
    if (moonriseUnix && moonsetUnix && slotUnix) {
        if (moonriseUnix < moonsetUnix) {
            moonAbove = slotUnix >= moonriseUnix && slotUnix <= moonsetUnix;
        } else {
            moonAbove = slotUnix >= moonriseUnix || slotUnix <= moonsetUnix;
        }
    }
    // Decision C (batch 34): with a place (moonCtx {lat, lon, tz|offset|utc}) the moon's real altitude at the
    // middle of the hour decides. Without one, the old formula is kept unchanged.
    let moonGlare = null, moonAlt = null;
    if (moonCtx && slot.time) {
        const at = _sgSlotDate(slot.time, moonCtx);
        const g = at ? s2gMoonGlare(new Date(at.getTime() + 30 * 60000), moonCtx.lat, moonCtx.lon, moonIllum) : null;
        if (g) { moonAbove = g.up; moonGlare = g.glare; moonAlt = Math.round(g.alt); }
    }
    let moonScore, rawScore;
    if (moonGlare != null) {
        moonScore = Math.round(100 - moonGlare * 100);
        rawScore  = Math.round((combined * 0.88 + 12) * (1 - SG_MOON_MAX * moonGlare));   // moon down: same as a new moon
    } else {
        const moonPenalty = moonAbove ? moonIllum * 72 : moonIllum * 28;
        moonScore = Math.max(0, 100 - moonPenalty);
        rawScore  = Math.round(combined * 0.88 + moonScore * 0.12);
    }

    // UX-D-09 follow-up (batch 23, 22 Dec 2026): clouds are a ceiling, not a weight. Before: cloud was ~27% of
    // the score, so a fully overcast hour could still score ~50 ("Fair") while the sentence said "Stars hidden".
    // Now: effective cloud ≥ 95% → at most 10 ("Hidden"), ≥ 80% → 20, ≥ 60% → 40; below 60% unchanged.
    const score = Math.min(_sgCloudCap(effectiveCloud), rawScore);

    return {
        score:             Math.max(0, Math.min(100, score)),
        effectiveCloud:    Math.round(effectiveCloud),
        transparencyScore: Math.max(0, Math.min(100, Math.round(transparencyScore))),
        seeingScore:       Math.max(0, Math.min(100, Math.round(seeingScore))),
        moonAbove,
        moonGlare,                 // Decision C (batch 34): 0–1 while the moon is up, 0 when down, null if unknown
        moonAlt,
        cloudScore:    Math.round(cloudScore),
        humScore:      Math.round(humScore),
        precipScore:   Math.round(precipScore),
        jetScore:      Math.round(jetScore),
        stabilityScore:Math.round(stabilityScore),
        surfWindScore: Math.round(surfWindScore),
        moonScore:     Math.round(moonScore),
        calibrated,
    };
}

// UX-D-09 (batch 19, 21 Dec 2026): one band table for Tonight's sky, the overlay legend bar, the overlay
// controls legend and the planner. We keep the sheet's 80/60/40/20 cut-offs (the legend used 90/70/50/30, so
// a 75 was "Good" in the sheet and sat in the "Good (70–89)" swatch on the map but read differently by colour).
// Legend colours come from the canvas colour function (_sgScoreToRgb in map.js) at each band's midpoint.
// UX-D-09 follow-up (batch 23, 22 Dec 2026): new lowest band "Hidden" (0–10) for overcast nights (cloud ceiling,
// _sgCloudCap); "mid" is where the colour ramp (map.js SG_RAMP) puts each band's colour.
const SG_BANDS = [
    { min: 80, max: 100, mid: 90, word: 'Excellent' },
    { min: 60, max: 79,  mid: 70, word: 'Good' },
    { min: 40, max: 59,  mid: 50, word: 'Fair' },
    { min: 20, max: 39,  mid: 30, word: 'Poor' },
    { min: 11, max: 19,  mid: 15, word: 'Very poor' },
    { min: 0,  max: 10,  mid: 5,  word: 'Hidden' },
];
function _sgBandFor(score) { const s = Math.round(score || 0); return SG_BANDS.find(b => s >= b.min) || SG_BANDS[SG_BANDS.length - 1]; }
function _sgBandRgb(b) {
    if (typeof _sgScoreToRgb !== 'function') return null;
    const { r, g, b: bl } = _sgScoreToRgb(b.mid ?? (b.min + b.max) / 2);
    return `rgb(${r},${g},${bl})`;
}
/** Draw the overlay legends from SG_BANDS + the canvas colours (controls drawer list + bottom bar gradient). */
function _sgRenderLegends() {
    const list = document.getElementById('sgLegendBands');
    if (list && typeof _sgScoreToRgb === 'function') {
        list.setAttribute('role', 'list');
        list.innerHTML = SG_BANDS.map(b => {
            const c = _sgBandRgb(b);
            return `<div class="flex items-center gap-2.5" role="listitem"><div class="sg-swatch" style="background:${c}" aria-hidden="true"></div>` +
                   `<span class="text-[11px] text-slate-300">${b.word} <span class="text-slate-500">(${b.min}–${b.max})</span></span></div>`;
        }).join('');
    }
    const bar = document.querySelector('#sgHeatLegendPill > div > .w-3');
    if (bar && typeof _sgScoreToRgb === 'function') {
        const stops = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map(s => { const { r, g, b } = _sgScoreToRgb(s); return `rgb(${r},${g},${b}) ${s}%`; });
        bar.style.setProperty('background', `linear-gradient(90deg, ${stops.join(', ')})`, 'important');
        bar.setAttribute('role', 'img');
        bar.setAttribute('aria-label', 'Colour scale from dim, stars hidden (0) to bright, excellent (100)');
        const spans = bar.parentElement.querySelectorAll(':scope > span');
        // UX-B-17 (batch 39, 23 Dec 2026): numeric end stops so colour is not the only channel (was words only)
        if (spans[0]) spans[0].textContent = 'Excellent 100';   // right end (CSS order 3)
        if (spans[1]) spans[1].textContent = '0 Hidden';        // left end (CSS order 1) — batch 23: was "Very poor"
    }
    _sgRenderBestSpots();
}

// UX-B-17 (batch 39, 23 Dec 2026): a text route to the canvas scores. "Best sky spots" in the overlay controls
// sheet: the 5 highest-scoring areas as 44 px buttons ("82 · Excellent · 34 km NE · best 9 – 11 PM"); a tap
// closes the sheet, centres that area and opens its detail bar. Before: scores existed only as canvas pixels,
// so a screen reader or keyboard user could not reach them.
function _sgRenderBestSpots() {
    const ol = document.getElementById('sgBestSpots');
    if (!ol) return;
    const samples = (typeof _sgHeatSamples !== 'undefined' && Array.isArray(_sgHeatSamples)) ? _sgHeatSamples.filter(x => x && isFinite(x.score)) : [];
    const head = document.getElementById('sgBestTitle');
    if (!samples.length) { ol.innerHTML = ''; ol.hidden = true; if (head) head.hidden = true; return; }
    ol.hidden = false; if (head) head.hidden = false;
    let c = null; try { c = leafletMapInstance.getCenter(); } catch (_) {}
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const top = samples.slice().sort((a, b) => b.score - a.score).slice(0, 5);
    window._sgBestTop = top;
    ol.innerHTML = top.map((x, i) => {
        const sc = Math.round(x.score), band = _sgBandFor(sc).word;
        let where = '';
        if (c) {
            const m = (typeof L !== 'undefined') ? L.latLng(x.lat, x.lon).distanceTo(c) : 0;
            const br = (Math.atan2((x.lon - c.lng) * Math.cos(c.lat * Math.PI / 180), x.lat - c.lat) * 180 / Math.PI + 360) % 360;
            where = m < 1000 ? 'Map centre' : `${typeof s2gFmtDistance === 'function' ? s2gFmtDistance(m) : Math.round(m / 1000) + ' km'} ${dirs[Math.round(br / 45) % 8]}`;
        }
        const win = (typeof _sgComputeTonightBestWindow === 'function') ? _sgComputeTonightBestWindow(x.hourlyScores || []) : null;
        const sub = [where, win && win.label ? 'best ' + win.label : ''].filter(Boolean).join(' · ');
        return `<li><button type="button" class="sg-best-btn" data-i="${i}" onclick="sgFocusBestSpot(${i})" aria-label="Score ${sc}, ${band}${sub ? ', ' + sub : ''}. Show on map">` +
               `<span class="sg-best-score num">${sc}</span><span class="sg-best-main"><span class="sg-best-band">${band}</span>` +
               `<span class="sg-best-sub">${sub}</span></span><i class="fa-solid fa-chevron-right" aria-hidden="true"></i></button></li>`;
    }).join('');
}
function sgFocusBestSpot(i) {
    const x = (window._sgBestTop || [])[i];
    if (!x) return;
    sgCloseHeatmapControls();
    try { leafletMapInstance.setView([x.lat, x.lon], Math.max(leafletMapInstance.getZoom(), 9)); } catch (_) {}
    setTimeout(() => { try { if (typeof sgShowSpotDetail === 'function') sgShowSpotDetail({ lat: x.lat, lon: x.lon, score: x.score, bortle: x.bortle ?? null, hourlyScores: x.hourlyScores || [] }); } catch (e) { console.warn('[sky] best spot', e); } }, 350);
}

// UX-D-38 (batch 19, 21 Dec 2026): "Rural Sky (Bortle 3)" → "Dark sky: rural (Bortle 3)"
function _sgDarkSkyWords(b) {
    if (!b) return 'Dark sky: unknown';
    const words = String(b.label || '').replace(/\s*\(Bortle \d\)\s*/, '').replace(/\s*sky\s*$/i, '').trim().toLowerCase();
    return `Dark sky: ${words || 'unknown'}${b.bortle ? ` (Bortle ${b.bortle})` : ''}`;
}
// ⓘ buttons next to sky terms: tap toggles a two-line explanation below; one open at a time; state kept on refresh
document.addEventListener('click', e => {
    const btn = e.target.closest && e.target.closest('.v6-term-btn');
    if (!btn) return;
    e.stopPropagation();
    const tip = document.getElementById(btn.getAttribute('aria-controls'));
    if (!tip) return;
    const open = btn.getAttribute('aria-expanded') !== 'true';
    document.querySelectorAll('.v6-term-btn[aria-expanded="true"]').forEach(b => {
        b.setAttribute('aria-expanded', 'false');
        const t = document.getElementById(b.getAttribute('aria-controls')); if (t) t.hidden = true;
    });
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    tip.hidden = !open;
});

/** Seeing quality label from score 0–100 */
// UX-D-09 follow-up (batch 23, 22 Dec 2026): word from SG_BANDS and colour from the one ramp (map.js).
// Before: its own red/amber/green/violet list. Now: .color = text-safe tint (≥ 4.5:1 on the dark sheet),
// .fill = the ramp colour itself (gauge arc, dots, borders).
function _sgSeeingLabel(score) {
    const band = _sgBandFor(score);
    const s = Math.max(0, Math.min(100, Math.round(score || 0)));
    const hex = o => '#' + [o.r, o.g, o.b].map(v => v.toString(16).padStart(2, '0')).join('');
    const fill  = typeof _sgScoreToRgb === 'function'   ? hex(_sgScoreToRgb(s))   : '#a6aaee';
    const color = typeof _sgScoreTextRgb === 'function' ? hex(_sgScoreTextRgb(s)) : '#c5c8f9';
    return { label: band.word, color, fill };
}

/**
 * Format a Unix timestamp (seconds) as "9PM", "12AM" etc.
 * Re-uses _wdFormatTime() which already exists.
 */
function _sgFormatHour(unixSec) {
    if (!unixSec) return '—';
    return _wdFormatTime(unixSec); // "9:30 PM" format
}

// UX-D-23 (batch 20, 21 Dec 2026): a best window is a real window.
// Before: one qualifying hour printed "Best window: 3 AM – 3 AM" (start = end, and the end was the START of the
// last hour), and night hours from two different nights (tonight + tomorrow evening in the 24 h list) were
// treated as one run. Now: runs must be hour-contiguous, the end is the end of the last hour, a single hour
// reads "Best around 3 AM", and the caller passes tonight's hours only (_sgTonightHours).
function _sgIsoHour(iso) { const h = parseInt(String(iso || '').slice(11, 13), 10); return isNaN(h) ? null : h; }
function _sgHourLbl(h24) { return s2gFmt.hour(h24); }   // UX-0-20 (batch 37): follows 12/24 h
/** "9 – 11 PM", "11 PM – 2 AM" (end hour is exclusive, so a 9 PM and a 10 PM slot read "9 – 11 PM"). */
function _sgHourRange(a, b) {
    // UX-0-20 (batch 37): 12 h keeps the short "9 – 11 PM"; 24 h reads "21:00 – 23:00"
    if (!s2gFmt.is12()) return s2gFmt.hourRange(a, b);
    const ap = h => h % 24 < 12 ? 'am' : 'pm';
    if (ap(a) === ap(b) && a < b) return `${a % 12 || 12} – ${_sgHourLbl(b % 24)}`;
    return `${_sgHourLbl(a)} – ${_sgHourLbl(b % 24)}`;
}
/** First unbroken run of night hours in the 24 h list = tonight (or the rest of it after midnight). */
function _sgTonightHours(hourly) {
    const hrs = hourly || [];
    const first = hrs.findIndex(h => !h.isDay);
    if (first < 0) return [];
    let end = first;
    while (end + 1 < hrs.length && !hrs[end + 1].isDay) end++;
    return hrs.slice(first, end + 1);
}
/** Best run of hours scoring ≥ 55. { none:'dark'|'clear' } or { startH, endH, single, len, avg, startIdx, endIdx }. */
function _sgBestWindowInfo(nightScores) {
    const s = nightScores || [];
    if (!s.length) return { none: 'dark' };
    const threshold = 55;
    const gapOk = (a, b) => { const d = (new Date(b.time) - new Date(a.time)) / 3600000; return d > 0.5 && d < 1.5; };
    let best = null, i = 0;
    while (i < s.length) {
        if (s[i].score >= threshold) {
            let j = i, sum = 0;
            while (j < s.length && s[j].score >= threshold && (j === i || gapOk(s[j - 1], s[j]))) { sum += s[j].score; j++; }
            const len = j - i, avg = sum / len;
            if (!best || avg > best.avg || (avg === best.avg && len > best.len)) best = { startIdx: i, endIdx: j - 1, len, avg };
            i = j;
        } else i++;
    }
    if (!best) return { none: 'clear' };
    const startH = _sgIsoHour(s[best.startIdx].time);
    const endH   = (_sgIsoHour(s[best.endIdx].time) + 1) % 24;
    return { ...best, startH, endH, single: best.len === 1 };
}
/** Short phrase for the window: "Best 10 PM – 2 AM", "Best around 3 AM", "No clear spell tonight", "No dark hours tonight". */
function _sgWindowPhrase(info) {
    if (!info || info.none === 'dark') return 'No dark hours tonight';
    if (info.none === 'clear') return 'No clear spell tonight';
    return info.single ? `Best around ${_sgHourLbl(info.startH)}` : `Best ${_sgHourRange(info.startH, info.endH)}`;
}
// UX-D-33 (batch 40, 23 Dec 2026): Tonight's sky as one shareable message. Pure builder (tested with fixtures):
// "Tonight's sky in Lisbon, Fri 25 Dec: Good night for stars: … Best window: 10 PM – 2 AM. Score 84 of 100 (Good).
// via Save2Go". City name only (no coordinates, UXH-82); date in the place's clock and the phone's language.
function _sgShareText(o) {
    if (!o || !o.verdict) return '';
    let day = '';
    try { day = (o.date || new Date()).toLocaleDateString(typeof s2gUiLocale === 'function' ? s2gUiLocale() : undefined, { weekday: 'short', day: 'numeric', month: 'short', timeZone: o.tz || undefined }); } catch (_) { try { day = (o.date || new Date()).toDateString(); } catch (__) {} }
    const where = String(o.city || '').trim();
    const head = `Tonight's sky${where ? ' in ' + where : ''}${day ? ', ' + day : ''}:`;
    const v = String(o.verdict).trim().replace(/([^.!?])$/, '$1.');
    const win = o.window && !/^[—-]$/.test(o.window) ? ` ${String(o.window).replace(/([^.!?])$/, '$1.')}` : '';
    const sc = o.score != null ? ` Score ${o.score} of 100${o.band ? ' (' + o.band + ')' : ''}.` : '';
    return `${head} ${v}${win}${sc}\nvia Save2Go`;
}
// Share button: Web Share when the phone has it (system sheet; cancel = nothing), else copy + "Copied" toast.
async function sgShareTonight() {
    if (window.s2gMetrics) s2gMetrics.count('sky_share');   // UX-D-33 Measure (batch 55): shares per sessions
    const text = _sgShareText(window._sgShareCtx);
    const toast = (m, ms, tone) => { if (typeof window.v6Notify === 'function') window.v6Notify(s2gToneKind(tone), m, { ms: ms }); };
    if (!text) { toast('Tonight\u2019s sky hasn\u2019t loaded yet. Try again in a moment.', 3000, 'info'); return; }
    try { const k = 's2g_sky_shares'; localStorage.setItem(k, String((parseInt(localStorage.getItem(k) || '0', 10) || 0) + 1)); } catch (_) {}   // Measure: local only
    const url = /^https?:/.test(location.href) ? location.origin + location.pathname : '';
    if (navigator.share) {
        try { await navigator.share({ title: 'Tonight\u2019s sky', text, url: url || undefined }); return; }
        catch (e) { if (e && e.name === 'AbortError') return; /* other errors: fall back to copy */ }
    }
    const full = url ? text + ' ' + url : text;
    let ok = false;
    try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(full); ok = true; } } catch (_) {}
    if (!ok) { try { const ta = document.createElement('textarea'); ta.value = full; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;top:0'; document.body.appendChild(ta); ta.select(); ok = document.execCommand('copy'); ta.remove(); } catch (_) {} }
    toast(ok ? 'Copied' : 'Couldn\u2019t copy. Select the sentence and copy it yourself.', ok ? 3000 : 5000, ok ? 'ok' : 'warn');
}
window.sgShareTonight = sgShareTonight;
window._sgShareText = _sgShareText;

/** Kept for callers that want the old one-string API. */
function _sgBestWindow(nightScores) {
    const info = _sgBestWindowInfo(nightScores);
    if (info.none) return _sgWindowPhrase(info);
    return info.single ? `Best around ${_sgHourLbl(info.startH)}` : `Best window: ${_sgHourRange(info.startH, info.endH)}`;
}

// UX-D-30 (batch 20, 21 Dec 2026): one plain sentence that answers "is it worth going out tonight?".
// Verdict from the score band (same 80/60/40/20 bands as the gauge), the window from _sgBestWindowInfo,
// and one reason: the weakest factor of tonight's hours. Pure function, so it can be checked with fixtures.
// Before: gauge + eleven numbers, and the user combined score, window, moon and cloud by hand.
function _sgSkyVerdict(o) {
    if (!o || o.noDark) return 'No dark hours tonight. The sky stays light all night here at this time of year.';
    const sc = o.scored || [];
    const score = o.score || 0;
    const avg = k => sc.length ? Math.round(sc.reduce((a, h) => a + (h[k] ?? 100), 0) / sc.length) : 100;
    const illum = Math.round((o.moonIllum || 0) * 100);
    // Decision C (batch 34): when per-hour moon data is known, the moon's weight is its glare over tonight's hours
    // (0 when it is down all night), not its phase alone.
    const knownMoon = sc.length && sc.every(h => h.moonGlare != null);
    const moonV = knownMoon ? Math.round(100 - 100 * sc.reduce((a, h) => a + h.moonGlare, 0) / sc.length) : 100 - illum;
    const cands = [
        { v: avg('precipScore'),   t: 'rain is likely' },
        { v: avg('cloudScore'),    t: `about ${100 - avg('cloudScore')}% cloud cover` },
        { v: avg('humScore'),      t: 'damp, hazy air' },
        { v: moonV,                t: `a bright moon (${illum}% lit)`, moon: true },
        { v: avg('surfWindScore'), t: 'strong wind' },
        { v: avg('seeingScore'),   t: 'unsteady air (twinkly stars)' },
    ];
    // UX-D-09 follow-up (batch 23, 22 Dec 2026): the sentence follows the gauge's band, so they never disagree.
    // Clouds now cap the score (_sgCloudCap), so "Stars hidden" is said exactly when the gauge says "Hidden"
    // (score ≤ 10). Before: "Stars hidden tonight" could sit under a gauge reading 48 "Fair".
    const cloudPct = 100 - avg('cloudScore');
    const band = _sgBandFor(score).word;
    const worst = cands.reduce((a, b) => b.v < a.v ? b : a);
    const reason = worst.v < 70 ? worst.t : null;
    if (band === 'Hidden' && sc.length) {
        if (cloudPct >= 60) return `Stars hidden tonight: the sky stays overcast (about ${cloudPct}% cloud).`;
        if (avg('precipScore') < 30) return `Stars hidden tonight: rain is likely most of the night.`;
        return `Stars hidden tonight: ${reason || 'conditions are very poor all night'}.`;
    }
    if (cloudPct >= 60 && sc.length) {
        const clearest = sc.reduce((a, b) => (b.cloudScore ?? 0) > (a.cloudScore ?? 0) ? b : a);
        const gap = (clearest.cloudScore ?? 0) >= 50 ? ` Clearest around ${_sgHourLbl(_sgIsoHour(clearest.time))}.` : '';
        return `${band} night for stars: ${cloudPct >= 70 ? 'mostly cloudy' : 'a lot of cloud'} (about ${cloudPct}% cloud).${gap}`;
    }
    if (avg('precipScore') < 30) return `${band} night for stars: rain is likely most of the night.`;
    // Decision C (batch 34, 23 Dec 2026): name the moon when it is the main limit, with when it sets / rises.
    // "Bright moon until 1:10 AM — best after it sets (1 – 5 AM)." / "Moon rises at 1:10 AM — best before then (…)."
    if (worst.moon && reason && knownMoon) {
        const up = sc.map(h => h.moonGlare > 0);
        const first = up.indexOf(false), lastDown = up.lastIndexOf(false);
        const hr = i => _sgIsoHour(sc[i].time);
        const endH = (hr(sc.length - 1) + 1) % 24;
        const at = (idx, dir) => {   // exact moonset / moonrise (s2gMoonTimes) in the place's clock
            try {
                const ctx = o.moonCtx; if (!ctx) return _sgHourLbl(hr(idx));
                const from = _sgSlotDate(sc[Math.max(0, idx - 1)].time, ctx);
                const mt = s2gMoonTimes(from, ctx.lat, ctx.lon), d = dir === 'set' ? mt.set : mt.rise;
                return d ? _s2gFmtHourIn(d, ctx.tz) : _sgHourLbl(hr(idx));
            } catch (_) { return _sgHourLbl(hr(idx)); }
        };
        const lead = `${band} night for stars.`;
        if (up[0] && first > 0 && up.slice(first).every(x => !x)) {
            // the best window already starts while the moon is up (a thin moon): keep the window, add the set time
            if (o.info && !o.info.none && o.info.startIdx < first) return `${lead} ${_sgWindowPhrase(o.info)}; moon sets at ${at(first, 'set')}, darkest after.`;
            return `${lead} Bright moon until ${at(first, 'set')} — best after it sets (${_sgHourRange(hr(first), endH)}).`;
        }
        if (!up[0] && up[sc.length - 1] && up.slice(0, up.indexOf(true)).every(x => !x) && up.slice(up.indexOf(true)).every(x => x)) {
            const ri = up.indexOf(true);
            return `${lead} Moon rises at ${at(ri, 'rise')} — best before then (${_sgHourRange(hr(0), hr(ri))}).`;
        }
        if (up.every(x => x)) return `${lead} A bright moon (${illum}% lit) is up all night; best for the moon and planets.`;
    }
    const win = _sgWindowPhrase(o.info);
    if (score >= 40) {
        return `${band} night for stars. ${win}${reason ? `; held back by ${reason}` : ', clear and calm'}.`;
    }
    const tail = o.info && !o.info.none ? ` ${o.info.single ? `Best chance around ${_sgHourLbl(o.info.startH)}` : `Best chance ${_sgHourRange(o.info.startH, o.info.endH)}`}.` : '';
    return `${band} night for stars: ${reason || 'conditions are weak all night'}.${tail}`;
}

/** Switch tab UI only (no data ops) */
function _wdSwitchTabUI(tab) {
    if (tab === 'stargazing' && window.s2gMetrics) s2gMetrics.count('open_tonights_sky');   // UX-0-26 review (batch 61)
    _wdActiveTab = tab;
    const btnW   = document.getElementById('wdTabWeather');
    const btnS   = document.getElementById('wdTabStargazing');
    const wxPanel = document.getElementById('wdWeatherPanel');
    const sgPanel = document.getElementById('sgPanel');

    if (tab === 'weather') {
        if (wxPanel) wxPanel.classList.remove('hidden');
        if (sgPanel) sgPanel.classList.add('hidden');
        if (btnW) { btnW.className = btnW.className.replace(/wd-tab-inactive|wd-tab-active-sg/g, '').trim() + ' wd-tab-active-wx'; }
        if (btnS) { btnS.className = btnS.className.replace(/wd-tab-active-wx|wd-tab-active-sg/g, '').trim() + ' wd-tab-inactive'; }
    } else {
        if (wxPanel) wxPanel.classList.add('hidden');
        if (sgPanel) sgPanel.classList.remove('hidden');
        if (btnW) { btnW.className = btnW.className.replace(/wd-tab-active-wx|wd-tab-active-sg/g, '').trim() + ' wd-tab-inactive'; }
        if (btnS) { btnS.className = btnS.className.replace(/wd-tab-inactive|wd-tab-active-wx/g, '').trim() + ' wd-tab-active-sg'; }
    }
    // UX-D-13 (batch 10, 18 Dec 2026): state is in the markup, not only in the colour.
    // Before: role="tab" with no aria-selected / aria-controls; both tabs in the Tab order.
    const wx = tab === 'weather';
    if (btnW) { btnW.setAttribute('aria-selected', String(wx));  btnW.tabIndex = wx ? 0 : -1; }
    if (btnS) { btnS.setAttribute('aria-selected', String(!wx)); btnS.tabIndex = wx ? -1 : 0; }
}
/** UX-D-13 (batch 10): ArrowLeft/Right, Home/End move between and select the tabs; focus stays on the tab. */
function _wdTabKeys(e) {
    const order = ['weather', 'stargazing'];
    const ids = { weather: 'wdTabWeather', stargazing: 'wdTabStargazing' };
    const cur = order.indexOf(_wdActiveTab || 'weather');
    let next = null;
    if (e.key === 'ArrowRight') next = order[(cur + 1) % order.length];
    else if (e.key === 'ArrowLeft') next = order[(cur - 1 + order.length) % order.length];
    else if (e.key === 'Home') next = order[0];
    else if (e.key === 'End') next = order[order.length - 1];
    if (!next) return;
    e.preventDefault();
    if (next !== _wdActiveTab) switchWeatherTab(next);
    const b = document.getElementById(ids[next]); if (b) b.focus();
}
/** UX-D-13 (batch 10): a sheet parked off-screen is hidden from screen readers and the Tab order. */
function _s2gSheetA11y(sheet, open) {
    if (!sheet) return;
    if (open) { sheet.removeAttribute('inert'); sheet.setAttribute('aria-hidden', 'false'); }
    else { sheet.setAttribute('inert', ''); sheet.setAttribute('aria-hidden', 'true'); }
}

/**
 * Public entry point called by the tab buttons.
 * Switches UI and, for stargazing, forces a fresh data fetch.
 */
function switchWeatherTab(tab) {
    _wdSwitchTabUI(tab);
    if (tab === 'stargazing') {
        _sgLoadAndRender();
    }
}

/**
 * Force-bypass the weather cache, show sgLoading, fetch fresh data, then render
 * the stargazing panel.  Always called when the Stargazing tab is opened.
 */

/**
 * Fetch 7Timer! ASTRO product for a location.
 * Returns the parsed JSON object or null on any failure.
 * 7Timer uses 3-hourly time slots starting at a UTC init time.
 */
async function _sgFetch7Timer(lat, lon) {
    try {
        const url = `https://www.7timer.info/bin/api.pl` +
            `?lon=${parseFloat(lon).toFixed(4)}&lat=${parseFloat(lat).toFixed(4)}` +
            `&product=astro&output=json`;
        const res = await fetch(url);
        if (!res.ok) return null;
        const json = await res.json();
        if (!json || !json.dataseries || !json.init) return null;
        return json;
    } catch (_) {
        return null; // graceful fallback — HTTPS may not always be available
    }
}

/**
 * Given an ISO datetime string (e.g. "2025-08-10T22:00") and the 7Timer response,
 * return the matching dataseries slot { seeing, transparency, ... } or null.
 * 7Timer slots are every 3 hours starting from json.init (format "YYYYMMDDHH" UTC).
 */
function _sg7TimerHourFor(isoTime, stJson) {
    if (!stJson || !stJson.dataseries || !stJson.init) return null;
    try {
        const initStr = stJson.init; // e.g. "2025081000"
        const initUTC = new Date(Date.UTC(
            parseInt(initStr.slice(0, 4), 10),
            parseInt(initStr.slice(4, 6), 10) - 1,
            parseInt(initStr.slice(6, 8), 10),
            parseInt(initStr.slice(8, 10), 10)
        ));
        const slotTime = new Date(isoTime);
        const diffH = (slotTime - initUTC) / 3600000; // hours offset
        if (diffH < 0) return null;
        // Each dataseries entry covers 3 hours; find the closest one
        const idx = Math.round(diffH / 3);
        if (idx < 0 || idx >= stJson.dataseries.length) return null;
        return stJson.dataseries[idx];
    } catch (_) {
        return null;
    }
}

// UX-D-05 (batch 7): one loading / error pattern for both weather tabs. Before, the sky tab
// replaced #sgLoading with "DATA UNAVAILABLE" / "NETWORK ERROR" (11 px caps) for good, with no
// way to retry; reopening the tab showed the same dead end.
function _s2gLoadState(el, state, opts) {
    if (!el) return;
    opts = opts || {};
    if (state === 'loading') {
        el.setAttribute('role', 'status');
        el.innerHTML = '<div class="v6-skel" aria-hidden="true"><div></div><div></div><div></div></div>' +
                       `<p class="v6-wx-load-text">${opts.text || 'Loading…'}</p>`;
        return;
    }
    el.setAttribute('role', 'alert');
    el.innerHTML = '<div class="v6-wx-err"><i class="fa-solid ' + (opts.icon || 'fa-cloud-bolt') + '" aria-hidden="true"></i>' +
        `<p class="v6-wx-err-title">${opts.title}</p><p class="v6-wx-err-text">${opts.text}</p>` +
        (opts.retry ? '<button type="button" class="v6-btn v6-btn-primary v6-load-retry">Try again</button>' : '') + '</div>';
    const b = el.querySelector('.v6-load-retry');
    if (b && opts.retry) b.addEventListener('click', () => { b.disabled = true; opts.retry(); });
}

function _sgLoadAndRender() {
    const sgLoading = document.getElementById('sgLoading');
    const sgContent = document.getElementById('sgContent');

    // Stale-while-revalidate: if content was already rendered once, keep it visible
    // while silently refreshing in the background — no glitch / spinner flash.
    const alreadyRendered = sgContent && !sgContent.classList.contains('hidden');
    if (!alreadyRendered) {
        if (sgLoading) sgLoading.classList.remove('hidden');
        if (sgContent) sgContent.classList.add('hidden');
        _s2gLoadState(sgLoading, 'loading', { text: 'Checking tonight\u2019s sky…' });
    }

    const _pt = getPlaceTarget();
    let lat = _pt ? _pt.lat : userLat, lon = _pt ? _pt.lon : userLon;
    if (!lat || !lon) {
        if (!alreadyRendered) _s2gLoadState(sgLoading, 'error', { icon: 'fa-location-crosshairs',
            title: 'No place to check', text: 'Turn on location or choose a city, then try again.', retry: _sgLoadAndRender });
        return;
    }

    // Bust in-session mem cache so we always get fresh data on tab open
    const cacheKey = `${parseFloat(lat).toFixed(3)},${parseFloat(lon).toFixed(3)}`;
    _wdDataCache.delete(cacheKey);

    const fail = () => {
        _wdSetSyncStatus(_wdLastFetchedAt ? 'offline' : 'done');   // UX-D-34 (batch 32): never left on "updating…"
        if (alreadyRendered) return;
        _s2gLoadState(sgLoading, 'error', { title: 'Couldn\u2019t load tonight\u2019s sky',
            text: navigator.onLine === false ? 'You\u2019re offline. Connect, then try again.' : 'Check your connection and try again.',
            retry: _sgLoadAndRender });
    };
    // UX-D-34 (batch 32, 23 Dec 2026): reopening Tonight's sky says it is updating and then how old the data is
    // (before: a silent background refresh, D-S6; a failed one left the old "Updated" line, D-S9).
    _wdCurLatLon = { lat, lon };
    _wdSetSyncStatus('syncing');
    // 8 s time box, same as the Today tab
    let done = false;
    const t8 = setTimeout(() => { if (!done) fail(); }, 8000);

    // Fetch Open-Meteo weather + 7Timer ASTRO in parallel; 7Timer failing is non-fatal
    Promise.all([
        _fetchWeatherDrawerData(lat, lon),
        _sgFetch7Timer(lat, lon),
    ]).then(([data, stData]) => {
        done = true; clearTimeout(t8);
        if (!data) { fail(); return; }
        if (sgLoading) sgLoading.setAttribute('role', 'status');
        _renderStargazingPanel(data, alreadyRendered, stData || null);
        _wdSetSyncStatus('done');   // UX-D-34 (batch 32)
    }).catch(() => { done = true; clearTimeout(t8); fail(); });
}

/**
 * Font Awesome icon + style for a given moon phase.
 * Returns { icon: 'fa-*', style: 'inline CSS string' }
 * Uses: fa-circle (full/new), fa-circle-half-stroke (quarters), fa-moon (crescents)
 */
function _sgMoonFAIcon(moon) {
    const p = moon.phase;
    if (p < 0.025 || p >= 0.975)
        // New moon — dark hollow circle
        return { icon: 'fa-regular fa-circle', style: 'color:rgba(100,116,139,0.45); font-size:26px;' };
    if (p < 0.24)
        // Waxing crescent — FA moon icon rotated to face right
        return { icon: 'fa-solid fa-moon',     style: 'color:#e2e8f0; font-size:26px; transform:rotate(120deg); display:inline-block;' };
    if (p < 0.26)
        // First quarter — half-circle, lit on right
        return { icon: 'fa-solid fa-circle-half-stroke', style: 'color:#e2e8f0; font-size:26px; transform:rotate(180deg); display:inline-block;' };
    if (p < 0.49)
        // Waxing gibbous — mostly lit solid circle
        return { icon: 'fa-solid fa-circle',  style: 'color:rgba(226,232,240,0.72); font-size:26px;' };
    if (p < 0.51)
        // Full moon — bright white glowing circle
        return { icon: 'fa-solid fa-circle',  style: 'color:#f8fafc; font-size:26px; filter:drop-shadow(0 0 6px rgba(248,250,252,0.55));' };
    if (p < 0.74)
        // Waning gibbous — mostly lit, slightly dimmer
        return { icon: 'fa-solid fa-circle',  style: 'color:rgba(226,232,240,0.65); font-size:26px;' };
    if (p < 0.76)
        // Third quarter — half-circle, lit on left
        return { icon: 'fa-solid fa-circle-half-stroke', style: 'color:#e2e8f0; font-size:26px;' };
    // Waning crescent — FA moon, mirrored to face left
    return { icon: 'fa-solid fa-moon', style: 'color:#e2e8f0; font-size:26px; transform:rotate(-60deg) scaleX(-1); display:inline-block;' };
}

/**
 * Render the full Stargazing panel from weather data object.
 * @param {boolean} silentRefresh - if true, skip entry animation (content already visible)
 * @param {object|null} stData    - parsed 7Timer! ASTRO JSON (optional calibration anchor)
 */
function _renderStargazingPanel(data, silentRefresh = false, stData = null) {
    const sgLoading = document.getElementById('sgLoading');
    const sgContent = document.getElementById('sgContent');
    if (!sgContent) return;

    // ── Moon phase ────────────────────────────────────────────────────────────
    // Use Meeus algorithm (always authoritative; Open-Meteo moon_phase is a fallback
    // cross-check only)
    const moon = _sgMoonPhase(new Date());

    // ── Moon rise/set — not from API (field unsupported in free tier).
    // Seeing score uses conservative half-penalty when rise/set unknown.
    const moonriseUnix = null;
    const moonsetUnix  = null;

    // ── Bortle scale estimate ─────────────────────────────────────────────────
    const bortle = _sgBortleEstimate(data.city, data.tier);

    // ── Night hours from hourly forecast ─────────────────────────────────────
    // UX-D-23 (batch 20): tonight only. Before: every night hour of the next 24 h, so tomorrow evening's
    // hours were averaged into "tonight" and joined into the best window.
    const nightHours = _sgTonightHours(data.hourly);
    // Decision C (batch 34): where the moon is, per hour, for this place (its clock = data.tz)
    const _mPt = (typeof getPlaceTarget === 'function') ? getPlaceTarget() : null;
    const sgMoonCtx = (() => {
        const la = data.lat != null ? data.lat : (_mPt ? _mPt.lat : userLat), lo = data.lon != null ? data.lon : (_mPt ? _mPt.lon : userLon);
        if (!isFinite(la) || !isFinite(lo) || (!la && !lo)) return null;
        return { lat: +la, lon: +lo, tz: data.tz && data.tz.tz, offset: data.tz && data.tz.offset != null ? data.tz.offset : undefined };
    })();
    // Fallback: if no night hours (e.g. Arctic summer), use all hours for the score (the text says "No dark hours")
    const targetHours = nightHours.length > 0 ? nightHours : data.hourly || [];

    // ── Per-hour seeing scores ────────────────────────────────────────────────
    const scored = targetHours.map(slot => {
        const stHour = stData ? _sg7TimerHourFor(slot.time, stData) : null;
        return {
            ...slot,
            ..._sgHourScore(slot, moon.illumination, moonriseUnix, moonsetUnix, stHour, sgMoonCtx),
        };
    });

    // ── Overall tonight score = average of scored night hours ────────────────
    let overallScore = 0;
    let avgTransparency = 0;
    let avgSeeing = 0;
    let anyCalibrated = false;
    if (scored.length > 0) {
        overallScore    = _sgNightScore(scored);   // UX-D-09 follow-up (batch 23): average, capped by the night's cloud
        avgTransparency = Math.round(scored.reduce((a, h) => a + (h.transparencyScore ?? 0), 0) / scored.length);
        avgSeeing       = Math.round(scored.reduce((a, h) => a + (h.seeingScore ?? 0), 0) / scored.length);
        anyCalibrated   = scored.some(h => h.calibrated);
    }
    const qual = _sgSeeingLabel(overallScore);

    // ── Best viewing window ───────────────────────────────────────────────────
    const bestInfo   = nightHours.length ? _sgBestWindowInfo(scored) : { none: 'dark' };
    let bestWindow = bestInfo.none ? _sgWindowPhrase(bestInfo) : _sgBestWindow(scored);
    // Decision C (batch 34): a clear night held below the window line only by the moon says so (not "No clear spell")
    if (bestInfo.none === 'clear' && scored.length && scored.every(h => h.moonGlare > 0) &&
        scored.reduce((a, h) => a + (h.cloudScore ?? 0), 0) / scored.length >= 60) bestWindow = 'Moon up all night';

    // ── Conditions: UX-D-30 (batch 20) the first hour of the best window, so the numbers describe the hour
    // the sentence recommends (before: always the first night hour, often a different hour) ──────
    const curSlot = (bestInfo.startIdx != null ? scored[bestInfo.startIdx] : scored[0]) || {};
    const condHead = document.getElementById('sgCondHead');
    if (condHead) condHead.textContent = curSlot.time ? `Conditions at ${_sgHourLbl(_sgIsoHour(curSlot.time))}` : 'Conditions';

    // ── Render gauge ─────────────────────────────────────────────────────────
    const gaugeArc   = document.getElementById('sgGaugeArc');
    const gaugeScore = document.getElementById('sgGaugeScore');
    const gaugeQual  = document.getElementById('sgGaugeQual');
    const gaugeWrap  = document.getElementById('sgGaugeWrapper');

    const CIRCUMFERENCE = 301.6; // 2π × 48
    if (gaugeArc) {
        const offset = CIRCUMFERENCE * (1 - overallScore / 100);
        // Short delay so CSS transition fires after element is visible
        setTimeout(() => {
            gaugeArc.style.strokeDashoffset = offset.toFixed(1);
            gaugeArc.style.stroke = qual.fill || qual.color;   // batch 23: ramp colour (was red→green list)
        }, 80);
    }
    if (gaugeScore) gaugeScore.textContent = overallScore;
    if (gaugeQual)  gaugeQual.setAttribute('fill', qual.color + 'aa');
    // UX-D-06 (batch 10, 18 Dec 2026): the gauge is read once as one image with the score + word.
    // Before: unlabelled SVG with a 5.4 px "SEEING" sub-label (now removed from index.html).
    const gaugeSvg = document.getElementById('sgGaugeSvg');
    if (gaugeSvg) {
        const noDark = bestInfo.none === 'dark';
        gaugeSvg.setAttribute('aria-label', `Tonight's sky score ${overallScore} of 100, ${qual.label.toLowerCase()}` + (noDark ? '. No dark hours tonight' : ''));
    }
    if (gaugeWrap && overallScore >= 80) {
        gaugeWrap.classList.add('sg-gauge-excellent');
    } else if (gaugeWrap) {
        gaugeWrap.classList.remove('sg-gauge-excellent');
    }

    // ── Quality label + best window ───────────────────────────────────────────
    const qualLabelEl  = document.getElementById('sgQualLabel');
    const bestWindowEl = document.getElementById('sgBestWindow');
    const bortleEl     = document.getElementById('sgBortleText');
    if (qualLabelEl)  {
        // UX-D-06 (batch 10): live only after the first render, so a changed verdict on refresh is announced
        if (qualLabelEl.textContent && qualLabelEl.textContent !== '—') qualLabelEl.setAttribute('aria-live', 'polite');
        qualLabelEl.textContent = qual.label; qualLabelEl.style.color = qual.color;
    }
    if (bestWindowEl) bestWindowEl.textContent = bestWindow;
    // UX-D-30 (batch 20, 21 Dec 2026): verdict sentence under the score. On refresh only the text changes
    // (150 ms fade, none under reduced motion); the gauge animation is not replayed.
    const verdictEl = document.getElementById('sgVerdict');
    if (verdictEl) {
        const v = _sgSkyVerdict({ score: overallScore, scored, info: bestInfo, moonIllum: moon.illumination, noDark: bestInfo.none === 'dark', moonCtx: sgMoonCtx });
        if (verdictEl.textContent !== v) {
            if (verdictEl.textContent) {
                verdictEl.setAttribute('aria-live', 'polite');
                verdictEl.classList.remove('is-fresh'); void verdictEl.offsetWidth; verdictEl.classList.add('is-fresh');
            }
            verdictEl.textContent = v;
        }
    }
    // UX-D-33 (batch 40, 23 Dec 2026): keep what the share text needs (city name only, never coordinates)
    {
        const tzName = data.tz && data.tz.tz;
        window._sgShareCtx = { verdict: verdictEl ? verdictEl.textContent : '', score: overallScore, band: qual.label,
            window: bestWindow, city: data.city || '', date: new Date(), tz: tzName || undefined };
        const sb = document.getElementById('sgShareBtn'); if (sb) sb.hidden = !window._sgShareCtx.verdict;   // no share while loading, on error or without a verdict
    }
    // UX-D-38 (batch 19): plain words first — "Dark sky: city (Bortle 8) — …". Before: "City Sky (Bortle 8) — …"
    if (bortleEl)     bortleEl.textContent = `${_sgDarkSkyWords(bortle)} — ${bortle.desc}`;
    // UX-D-12 (batch 19): these times are the place's own clock; say so when it differs from the phone's
    const tzNoteEl = document.getElementById('sgTzNote');
    if (tzNoteEl) { const n = _s2gTzNote(data.tz, data.city); tzNoteEl.textContent = n; tzNoteEl.classList.toggle('hidden', !n); }

    // ── Sub-score chips: Transparency + Seeing ────────────────────────────────
    const tScoreEl  = document.getElementById('sgTransparencyScore');
    const sScoreEl  = document.getElementById('sgSeeingScore');
    const calibEl   = document.getElementById('sgCalibrationBadge');

    const _subColor = v => _sgSeeingLabel(v).color;   // UX-D-09 follow-up (batch 23): same ramp (was red/amber/green/violet)

    if (tScoreEl) {
        tScoreEl.textContent = `Clarity ${avgTransparency}`;          // UX-D-38 (batch 19): was "☁ Transparency"
        tScoreEl.style.color = _subColor(avgTransparency);
    }
    if (sScoreEl) {
        sScoreEl.textContent = `Steadiness ${avgSeeing}`;             // UX-D-38 (batch 19): was "✦ Seeing"
        sScoreEl.style.color = _subColor(avgSeeing);
    }
    if (calibEl) {
        calibEl.classList.toggle('hidden', !anyCalibrated);
    }

    // ── Moon card ─────────────────────────────────────────────────────────────
    const moonEmoji  = document.getElementById('sgMoonEmoji');
    const moonName   = document.getElementById('sgMoonName');
    const moonIllum  = document.getElementById('sgMoonIllum');
    const moonrise   = document.getElementById('sgMoonrise');
    const moonset    = document.getElementById('sgMoonset');
    const moonImpact = document.getElementById('sgMoonImpact');

    if (moonEmoji) {
        const fi = _sgMoonFAIcon(moon);
        moonEmoji.innerHTML = `<i class="${fi.icon}" style="${fi.style}"></i>`;
    }
    if (moonName)   moonName.textContent   = moon.phaseName;
    if (moonIllum)  moonIllum.textContent  = `${Math.round(moon.illumination * 100)}% illuminated`;
    // UX-D-37 (batch 32, 23 Dec 2026): real moonrise / moonset for the place (s2gMoonTimes, Meeus series, within
    // about 3 min of PyEphem in 6 test cases), in the place's clock. Before: interpolated from the phase,
    // "sets" = rise + 12 h, printed "~9:00 PM" (could be hours off). Moon up/down all night is said in words.
    if (moonrise || moonset) {
        const _pt = (typeof getPlaceTarget === 'function') ? getPlaceTarget() : null;
        const mLat = data.lat != null ? data.lat : (_pt ? _pt.lat : userLat);
        const mLon = data.lon != null ? data.lon : (_pt ? _pt.lon : userLon);
        const tz = data.tz && data.tz.tz;
        let riseTxt = '—', setTxt = '—';
        if (isFinite(mLat) && isFinite(mLon) && (mLat || mLon)) {
            // Tonight = the 24 h from 6 h before sunset (place clock), so an evening rise and a morning set both show
            const from = new Date(((data.sunset || Math.round(Date.now() / 1000)) - 6 * 3600) * 1000);
            const mt = s2gMoonTimes(from, mLat, mLon);
            const f = d => _s2gFmtHourIn(d, tz);
            if (mt.alwaysUp) { riseTxt = 'Up all night'; setTxt = '—'; }
            else if (mt.alwaysDown) { riseTxt = 'Not up tonight'; setTxt = '—'; }
            else { riseTxt = mt.rise ? f(mt.rise) : 'Not tonight'; setTxt = mt.set ? f(mt.set) : 'Not tonight'; }
        }
        if (moonrise) moonrise.textContent = riseTxt;
        if (moonset)  moonset.textContent  = setTxt;
    }

    if (moonImpact) {
        const illumPct = Math.round(moon.illumination * 100);
        let impact;
        if (illumPct <= 15) {
            impact = `New Moon phase — minimal light pollution. Ideal for deep-sky observing.`;
        } else if (illumPct <= 40) {
            impact = `Crescent Moon (${illumPct}% lit) — sets early, leaving dark skies for most of the night.`;
        } else if (illumPct <= 65) {
            impact = `${moon.phaseName} (${illumPct}% lit) — some interference. Best observing after moonset.`;
        } else if (illumPct <= 90) {
            impact = `${moon.phaseName} (${illumPct}% lit) — significant glare. Stick to bright objects & planets.`;
        } else {
            impact = `Full Moon (${illumPct}% lit) — sky is very bright. Suitable for lunar observing only.`;
        }
        moonImpact.textContent = impact;
    }

    // ── Condition cards ───────────────────────────────────────────────────────
    // Cloud cover
    // UX-D-23 (batch 20): effective cloud (low + mid + high, as the score uses it). Before: low cloud only, so
    // high cirrus read "0% · Clear" while the score was low.
    const cc = curSlot.cloudScore != null ? 100 - Math.round(curSlot.cloudScore)
             : curSlot.cloudCover != null ? Math.round(curSlot.cloudCover) : null;
    const _layers = (curSlot.cloudCoverLow != null || curSlot.cloudCoverHigh != null)
        ? ` · low ${Math.round(curSlot.cloudCoverLow ?? 0)}%, mid ${Math.round(curSlot.cloudCoverMid ?? 0)}%, high ${Math.round(curSlot.cloudCoverHigh ?? 0)}%` : '';
    const cloudValEl   = document.getElementById('sgCloudVal');
    const cloudLabelEl = document.getElementById('sgCloudLabel');
    if (cloudValEl) cloudValEl.textContent = cc != null ? `${cc}%` : '—';
    if (cloudLabelEl) {
        cloudLabelEl.textContent = cc == null ? '—'
            : (cc < 20  ? 'Clear'
            : cc < 40  ? 'Mostly clear'
            : cc < 70  ? 'Partly cloudy'
            : cc < 90  ? 'Mostly cloudy'
            : 'Overcast') + _layers;
    }

    // Humidity
    const rh      = curSlot.humidity != null ? Math.round(curSlot.humidity) : (data.humidity != null ? Math.round(data.humidity) : null);
    const dewPt   = curSlot.dewPoint != null ? Math.round(curSlot.dewPoint) : null;
    const humValEl  = document.getElementById('sgHumidVal');
    const humLblEl  = document.getElementById('sgHumidLabel');
    if (humValEl)  humValEl.textContent  = rh != null ? `${rh}%` : '—';
    if (humLblEl) {
        humLblEl.textContent = rh == null ? '—'
            : rh < 50 ? 'Dry — great for optics'
            : rh < 70 ? 'Moderate'
            : rh < 85 ? 'High — dew risk'
            : 'Very high — fog likely';
        // UX-D-27 (batch 39, 23 Dec 2026): low visibility in the person's unit (fog/haze), e.g. "· visibility 800 m"
        if (rh != null && curSlot.visibility != null && curSlot.visibility < 10000) humLblEl.textContent += ` · visibility ${s2gFmtVisibility(curSlot.visibility)}`;
    }

    // Wind
    const wnd      = curSlot.windSpeed != null ? Math.round(curSlot.windSpeed) : (data.windSpeed != null ? Math.round(data.windSpeed) : null);
    const windValEl  = document.getElementById('sgWindVal');
    const windLblEl  = document.getElementById('sgWindLabel');
    if (windValEl) windValEl.textContent  = wnd != null ? s2gFmtWind(wnd) : '—';   // UX-0-20 (batch 37): mph when Distance units = miles
    if (windLblEl) {
        windLblEl.textContent = wnd == null ? '—'
            : wnd < 5  ? 'Calm — excellent'
            : wnd < 15 ? 'Light breeze'
            : wnd < 30 ? 'Moderate — some turbulence'
            : wnd < 50 ? 'Windy — atmospheric blur'
            : 'Strong — poor seeing';
    }

    // Dew point spread
    const curTemp  = curSlot.temp != null ? curSlot.temp : data.temp;
    const dp       = dewPt != null ? dewPt : (curTemp != null && rh != null ? Math.round(curTemp - (100 - rh) / 5) : null);
    const spread   = (curTemp != null && dp != null) ? Math.round(curTemp - dp) : null;
    const dewValEl  = document.getElementById('sgDewVal');
    const dewLblEl  = document.getElementById('sgDewLabel');
    if (dewValEl)  dewValEl.textContent  = dp != null ? `${s2gTempVal(dp)}°` : '—';
    if (dewLblEl) {
        dewLblEl.textContent = spread == null ? '—'
            : spread < 1  ? 'Fog forming — stay in'
            : spread < 3  ? 'Mist risk — optics may dew'
            : spread < 6  ? 'Watch for dew'
            : 'Safe — low dew risk';
    }

    // ── Hourly seeing forecast strip ──────────────────────────────────────────
    const strip = document.getElementById('sgHourlyStrip');
    if (strip) {
        if (scored.length > 0) {
            strip.innerHTML = scored.map(slot => {
                const h24   = parseInt((slot.time || '').slice(11, 13), 10);
                const timeLbl = isNaN(h24) ? '—' : s2gFmt.hour(h24);   // UX-0-20 (batch 37): was a hand-built "3PM"
                const q = _sgSeeingLabel(slot.score);
                const starOpacity = slot.score >= 60 ? '1' : slot.score >= 40 ? '0.55' : '0.25';
                return (
                    `<div class="shrink-0 flex flex-col items-center gap-1 ` +
                    `bg-[#0d0a1a] border border-violet-500/15 rounded-xl ` +
                    `px-3 py-2.5 min-w-[54px]">` +
                        `<span class="text-[9px] text-slate-500 font-black uppercase tracking-wider tabular-nums">${timeLbl}</span>` +
                        `<i class="fa-solid fa-star text-[13px]" style="color:${q.color}; opacity:${starOpacity}"></i>` +
                        `<span class="text-[13px] font-black tabular-nums" style="color:${q.color}">${slot.score}</span>` +
                        `<span class="text-[8px] font-bold text-slate-600 tabular-nums sg-hr-cloud">${100 - Math.round(slot.cloudScore)}% cloud</span>` +   /* UX-D-23 (batch 20): was "100%☁" for a CLEAR sky (it printed the clear-sky score) */
                    `</div>`
                );
            }).join('');
        } else {
            strip.innerHTML = `<span class="text-[10px] text-slate-500 italic pl-1">No night hours in forecast range</span>`;
        }
    }

    // ── Show content ─────────────────────────────────────────────────────────
    if (sgLoading) sgLoading.classList.add('hidden');
    if (sgContent) {
        if (!silentRefresh) {
            // First appearance — play entry animation
            sgContent.classList.remove('sg-panel-in');
            void sgContent.offsetWidth; // reflow to restart animation
            sgContent.classList.add('sg-panel-in');
        }
        sgContent.classList.remove('hidden');
    }
}

// ═══════════════════════════════════════════════════════════════════════════════
// STARGAZING LOCATION PLANNER
// Allows users to search any location by name, coordinates, or Google Maps URL
// and get a 7-day seeing forecast, astronomical events, and trip recommendations.
// Saved results persist in localStorage and auto-refresh on next open.
// ═══════════════════════════════════════════════════════════════════════════════

const _SGP_LS_KEY   = 'compass_sg_planner_v1';
const _SGP_MAX_SAVED = 10;

/** Open the planner panel with a slide-in animation. */
function _sgpOpenPlanner() {
    if (window.s2gMetrics) s2gMetrics.count('open_sky_planner');   // UX-0-26 review (batch 61, 24 Dec 2026): which tools people open
    const panel = document.getElementById('sgPlannerPanel');
    if (!panel) return;
    panel.classList.remove('hidden', 'sgp-slide-out');
    void panel.offsetWidth; // reflow to restart animation
    panel.classList.add('sgp-slide-in');
    _sgpRenderSaved();
    _sgpSyncEmptyState();
}

/** Close the planner panel with a slide-out animation. */
function _sgpClosePlanner() {
    const panel = document.getElementById('sgPlannerPanel');
    if (!panel) return;
    _sgpCloseCalendar(true);   // never leave the date sheet behind once the planner is gone
    panel.classList.remove('sgp-slide-in');
    void panel.offsetWidth;
    panel.classList.add('sgp-slide-out');
    const onEnd = () => {
        panel.classList.add('hidden');
        panel.classList.remove('sgp-slide-out');
    };
    panel.addEventListener('animationend', onEnd, { once: true });
    // Safety fallback in case animationend doesn't fire
    setTimeout(() => {
        if (!panel.classList.contains('hidden')) onEnd();
    }, 400);
}

/**
 * Resolve a user query to { lat, lon, name, country, tier }.
 * Handles: decimal coords, degree-notation coords, Google Maps URLs (full),
 * and plain text via the Open-Meteo Geocoding API (free, no key, same origin
 * as weather data — more reliable than Nominatim search for this use-case).
 */
// UX-D-20 (batch 19, 21 Dec 2026): one coordinate parser for the planner search.
// Before: one regex that needed two separators, so "48.8566,2.3522" and "-33.8688 151.2093" fell through to
// "Couldn't find … or enter GPS coordinates" (1 of 6 common formats worked).
// Now accepts: "lat,lon", "lat lon", "48.8566° N, 2.3522° E", "48.85N 2.35E", "N48 51.4 E2 21.1"
// (degrees + decimal minutes), degrees-minutes-seconds, and "geo:lat,lon" share links. Ranges are checked.
// Returns {lat, lon}, {invalid:true} when the text looks like coordinates but isn't valid, or null.
function _sgpParseCoords(raw) {
    let q = String(raw || '').trim().replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').trim();
    if (/^geo:/i.test(q)) q = q.slice(4).split(/[;?]/)[0].trim();
    if (!q || !/\d/.test(q)) return null;
    const coordLike = /^[-+\d.,;:\s°º'′"″NSEWnsew]+$/.test(q);
    if (!coordLike) return null;
    const ok = (lat, lon) => isFinite(lat) && isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
    const num = '([-+]?\\d{1,3}(?:\\.\\d+)?)';
    // a) Two signed decimals, optional ° and hemisphere letter on either side, comma/semicolon/space between
    const dec = new RegExp(`^([NS])?\\s*${num}\\s*[°º]?\\s*([NS])?\\s*(?:[,;]\\s*|\\s+)([EW])?\\s*${num}\\s*[°º]?\\s*([EW])?$`, 'i');
    let m = q.match(dec);
    if (m) {
        let lat = parseFloat(m[2]), lon = parseFloat(m[5]);
        if (/s/i.test(m[1] || m[3] || '')) lat = -Math.abs(lat);
        if (/w/i.test(m[4] || m[6] || '')) lon = -Math.abs(lon);
        return ok(lat, lon) ? { lat, lon } : { invalid: true };
    }
    // b) Degrees with minutes (and seconds), hemisphere letters required: "N48 51.4 E2 21.1", 48°51'24"N 2°21'8"E
    m = q.match(/^([NS])?\s*([\d.°º'′"″\s]+?)\s*([NS])?\s*[,;]?\s*([EW])?\s*([\d.°º'′"″\s]+?)\s*([EW])?$/i);
    if (m && (m[1] || m[3]) && (m[4] || m[6])) {
        const dms = part => {
            const n = (part.match(/\d+(?:\.\d+)?/g) || []).map(Number);
            if (!n.length || n.length > 3 || (n[1] || 0) >= 60 || (n[2] || 0) >= 60) return NaN;
            return n[0] + (n[1] || 0) / 60 + (n[2] || 0) / 3600;
        };
        let lat = dms(m[2]), lon = dms(m[5]);
        if (/s/i.test(m[1] || m[3])) lat = -lat;
        if (/w/i.test(m[4] || m[6])) lon = -lon;
        return ok(lat, lon) ? { lat: +lat.toFixed(6), lon: +lon.toFixed(6) } : { invalid: true };
    }
    // Digits and separators only, but no format matched → treat as a coordinate typo, not a place name.
    // A lone number (e.g. a postcode) still goes to the place search.
    return /[\s,;°º'′"″]/.test(q) ? { invalid: true } : null;
}

async function _sgpResolveLocation(query) {
    const q = query.trim();

    // ── 1. Coordinates in any common format (UX-D-20)
    const pc = _sgpParseCoords(q);
    if (pc && pc.invalid) {
        return { error: 'format', message: 'That doesn\'t look like a latitude and longitude. Try 48.8566, 2.3522.' };
    }
    if (pc) {
        const { lat, lon } = pc;
        const geo = await _reverseGeocode(lat, lon);
        // Show what was understood, so a typo that lands somewhere else is visible
        const coords = `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
        return { lat, lon, name: geo.city ? `${coords} · near ${geo.city}` : coords, country: geo.country, tier: geo.tier };
    }

    // ── 2. Google Maps full URL — extract @lat,lon from URL
    const mapsLatLonRe = /@(-?\d+\.?\d+),(-?\d+\.?\d+)/;
    const mapsMatch = q.match(mapsLatLonRe);
    if (mapsMatch) {
        const lat = parseFloat(mapsMatch[1]);
        const lon = parseFloat(mapsMatch[2]);
        if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
            const geo = await _reverseGeocode(lat, lon);
            return { lat, lon, name: geo.city || `${lat.toFixed(4)}, ${lon.toFixed(4)}`, country: geo.country, tier: geo.tier };
        }
    }

    // ── Shortened Maps URL (goo.gl/maps or maps.app.goo.gl) — CORS-blocked, guide user
    if (/goo\.gl\/maps|maps\.app\.goo\.gl/i.test(q)) {
        return { error: 'shortened_url', message: 'Shortened Maps links can\'t be used here. Open the link in a browser, copy the full URL (it contains @lat,lon) — or just type the place name.' };
    }

    // ── 3. Open-Meteo Geocoding API — free, no API key, CORS-safe, same provider as weather
    //    Docs: https://open-meteo.com/en/docs/geocoding-api
    try {
        const res  = await fetch(
            `https://geocoding-api.open-meteo.com/v1/search` +
            `?name=${encodeURIComponent(q)}&count=1&language=en&format=json`
        );
        const json = await res.json();
        const r    = json?.results?.[0];
        if (!r) {
            // UX-D-20 (batch 19): not-found copy no longer tells people to type coordinates they may have just typed
            return {
                error:   'not_found',
                message: `No place called “${q.length > 40 ? q.slice(0, 40) + '…' : q}”. Try adding the country, e.g. “Matera, Italy”.`,
            };
        }
        // Derive Bortle-relevant tier from population + feature code
        const pop  = r.population || 0;
        const fc   = r.feature_code || '';
        const tier = (pop > 500000 || fc === 'PPLC' || fc === 'PPLA')  ? 'city'
                   : (pop > 50000  || fc === 'PPLA2')                  ? 'town'
                   : (pop > 5000   || fc === 'PPLA3' || fc.startsWith('PPL')) ? 'village'
                   : 'unknown';
        return {
            lat:     r.latitude,
            lon:     r.longitude,
            name:    r.name,
            country: (r.country_code || '').toUpperCase(),
            tier,
        };
    } catch (_) {
        return { error: 'network', message: 'Couldn\'t reach the place search. Check your connection and try again.' };
    }
}

/**
 * Fetch 7-day Open-Meteo forecast for a location.
 * Primary model (GFS/best_match) is used for all 7 days.
 * For days 4-7 (hours 72+), ECMWF is fetched as a secondary model
 * and blended 50/50 into cloud_cover, cloud_cover_low, cape,
 * lifted_index, and wind_speed_250hPa for improved late-week confidence.
 * Returns null on primary fetch failure.
 */
async function _sgpFetch7Day(lat, lon) {
    const BASE = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}`;
    const HOURLY_FIELDS =
        `temperature_2m,weather_code,precipitation_probability,precipitation,wind_speed_10m,is_day` +
        `,cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high` +
        `,relative_humidity_2m,dew_point_2m,visibility` +
        `,cape,lifted_index,wind_speed_250hPa`;
    const DAILY_FIELDS = `sunrise,sunset,temperature_2m_max,temperature_2m_min,precipitation_sum`;

    // ── Primary fetch (GFS / best-match) ──────────────────────────────────────
    let json;
    try {
        const res = await fetch(
            `${BASE}&hourly=${HOURLY_FIELDS}&daily=${DAILY_FIELDS}&timezone=auto&forecast_days=16`
        );
        json = await res.json();
    } catch (_) { return null; }
    if (!json || !json.hourly || !json.daily) return null;

    // ── Secondary fetch (ECMWF IFS 0.4°) for days 4-7 blend ─────────────────
    // Only key stability/cloud fields; failure is non-fatal
    let ecmwf = null;
    try {
        const ecmwfFields =
            `cloud_cover,cloud_cover_low,cape,lifted_index,wind_speed_250hPa`;
        const res2 = await fetch(
            `${BASE}&hourly=${ecmwfFields}&timezone=auto&forecast_days=16&models=ecmwf_ifs04`
        );
        const j2 = await res2.json();
        if (j2 && j2.hourly) ecmwf = j2.hourly;
    } catch (_) { /* non-fatal */ }

    // ── Build hourly slots ────────────────────────────────────────────────────
    const h = json.hourly;
    const hourly = (h.time || []).map((t, i) => {
        // For hours 72+ (days 4-7), blend ECMWF if available
        const useEcmwf = ecmwf && i >= 72;
        const blend = (primary, secondary) => {
            if (useEcmwf && secondary?.[i] != null && primary != null)
                return (primary + secondary[i]) / 2;
            return primary;
        };
        return {
            time:          t,
            temp:          h.temperature_2m?.[i]           ?? null,
            code:          h.weather_code?.[i]              ?? null,
            isDay:         h.is_day?.[i] === 1,
            precip:        h.precipitation_probability?.[i] ?? null,
            precipMm:      h.precipitation?.[i]             ?? 0,
            cloudCover:    blend(h.cloud_cover?.[i]      ?? null, ecmwf?.cloud_cover),
            cloudCoverLow: blend(h.cloud_cover_low?.[i]  ?? null, ecmwf?.cloud_cover_low),
            cloudCoverMid: h.cloud_cover_mid?.[i]           ?? null,
            cloudCoverHigh:h.cloud_cover_high?.[i]          ?? null,
            humidity:      h.relative_humidity_2m?.[i]      ?? null,
            dewPoint:      h.dew_point_2m?.[i]              ?? null,
            visibility:    h.visibility?.[i]                ?? null,
            windSpeed:     h.wind_speed_10m?.[i]            ?? null,
            cape:          blend(h.cape?.[i]             ?? null, ecmwf?.cape),
            liftedIndex:   blend(h.lifted_index?.[i]     ?? null, ecmwf?.lifted_index),
            wind250:       blend(h.wind_speed_250hPa?.[i]?? null, ecmwf?.wind_speed_250hPa),
            ecmwfBlended:  useEcmwf,
        };
    });

    // ── Build daily summaries ─────────────────────────────────────────────────
    const d = json.daily;
    const daily = (d.time || []).map((t, i) => ({
        date:      t,
        sunrise:   d.sunrise?.[i]           ?? null,
        sunset:    d.sunset?.[i]            ?? null,
        tempMax:   d.temperature_2m_max?.[i]?? null,
        tempMin:   d.temperature_2m_min?.[i]?? null,
        precipSum: d.precipitation_sum?.[i] ?? null,
    }));

    // UX-D-12 (batch 19): keep the place's zone so the result can say whose clock its times use
    const tz = json.timezone ? { tz: json.timezone, abbr: json.timezone_abbreviation || '' } : null;
    return { hourly, daily, hasEcmwf: !!ecmwf, tz };
}

// UX-D-31 (batch 20, 21 Dec 2026): a planner "night" is sunset on that date to sunrise the next morning, on
// the place's clock (Open-Meteo timezone=auto). Before: each card averaged the dark hours of one calendar
// day (the early morning of the PREVIOUS night + the evening of that date, D-P2), yet was called a night.
/** Night of daily[i]: { hours, from, to, partial } — hours strictly after sunset and before the next sunrise. */
function _sgpNightOf(hourly, daily, i) {
    const day = daily[i], next = daily[i + 1];
    if (!day) return { hours: [], partial: false };
    if (day.nightSum) return _sgpNightFromSum(day.nightSum);   // UX-D-32 (batch 60): saved place, nights 8–16
    const from = day.sunset || null;
    const to   = next && next.sunrise ? next.sunrise : null;
    let hours;
    if (from) {
        hours = to ? hourly.filter(h => h.time > from && h.time < to && !h.isDay) : [];
        if (!to) { // last day in the data: keep the contiguous dark hours after sunset, mark as partial
            const out = []; for (const h of hourly) { if (h.time > from && !h.isDay) out.push(h); else if (out.length) break; }
            hours = out;
        }
    } else {
        // polar day / night: no sunset that date — use dark hours from noon to next noon
        const a = day.date + 'T12:00', b = next ? next.date + 'T12:00' : '9999';
        hours = hourly.filter(h => h.time >= a && h.time < b && !h.isDay);
    }
    const lastH = hours.length ? hours[hours.length - 1].time : null;
    const partial = !to && hours.length > 0;
    return { hours, from, to, partial, startH: hours.length ? _sgIsoHour(hours[0].time) : null, endH: lastH ? (_sgIsoHour(lastH) + 1) % 24 : null };
}
/** UX-D-18 (batch 31, 23 Dec 2026): one short date format for the planner, trigger and calendar: "Wed 28 Dec". */
function _sgpDayShort(dateOrStr) {
    const d = typeof dateOrStr === 'string' ? new Date(dateOrStr + 'T12:00') : dateOrStr;
    return s2gFmt.day(d).replace(',', '');   // UX-0-20 (batch 37): phone's date order (was forced en-GB)
}
/** "Night of Wed 28 Dec" (long: "Night of Wednesday 28 Dec"). */
function _sgpNightName(dateStr, long) {
    const d = new Date(dateStr + 'T12:00');
    return 'Night of ' + s2gFmt.day(d, long).replace(',', '');   // UX-0-20 (batch 37)
}
/** Today's date on the place's clock (D-P11); falls back to the phone's date. */
function _sgpPlaceToday(tz) {
    try { if (tz) return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); } catch (_) {}
    const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Compute average seeing score for a set of night hours on a given date.
 * Returns an object { score, transparencyScore, seeingScore }.
 */
function _sgpDayScore(nightHours, moonIllumination, moonCtx) {
    if (!nightHours || nightHours.length === 0)
        return { score: 0, transparencyScore: 0, seeingScore: 0 };
    // Decision C (batch 34): moonCtx { lat, lon, tz } — the moon counts only for the hours it is up
    const scored = nightHours.map(h => _sgHourScore(h, moonIllumination, null, null, null, moonCtx));
    const avg = key => Math.round(scored.reduce((a, s) => a + (s[key] ?? 0), 0) / scored.length);
    return {
        score:             _sgNightScore(scored),   // UX-D-09 follow-up (batch 23): capped by the night's cloud
        transparencyScore: avg('transparencyScore'),
        seeingScore:       avg('seeingScore'),
    };
}

/** Confidence level for a given day index (0=today, up to 15=day 16). */
function _sgpConfidence(dayIndex) {
    // Days 0-6: high-to-moderate confidence; days 7-15: low and declining
    const TABLE = [92, 84, 74, 63, 54, 46, 39, 33, 28, 24, 20, 17, 15, 13, 11, 10];
    return TABLE[Math.min(Math.max(dayIndex, 0), TABLE.length - 1)];
}

/** Hardcoded major annual meteor showers. */
const _SGP_METEOR_SHOWERS = [
    { name: 'Quadrantids',    peak: '01-03', zhr: 100, dur: 2 },
    { name: 'Lyrids',         peak: '04-22', zhr: 20,  dur: 4 },
    { name: 'Eta Aquariids',  peak: '05-06', zhr: 50,  dur: 7 },
    { name: 'Perseids',       peak: '08-12', zhr: 100, dur: 5 },
    { name: 'Draconids',      peak: '10-08', zhr: 10,  dur: 2 },
    { name: 'Orionids',       peak: '10-21', zhr: 25,  dur: 5 },
    { name: 'Leonids',        peak: '11-17', zhr: 15,  dur: 3 },
    { name: 'Geminids',       peak: '12-14', zhr: 150, dur: 4 },
    { name: 'Ursids',         peak: '12-22', zhr: 10,  dur: 3 },
];

/**
 * Return astronomical events visible in the next 7 days starting from startDate.
 * Includes: moon phase milestones and meteor shower windows.
 */
function _sgpAstroEvents(startDate) {
    const events = [];
    const MS = 86400000;
    for (let i = 0; i < 7; i++) {
        const d = new Date(startDate.getTime() + i * MS);
        const dateLabel = _sgpDayShort(d);   // UX-D-18/19 (batch 31): "Wed 23 Dec", same format as "Night of Wed 23 Dec" (was "Wed, Dec 23")
        const moon = _sgMoonPhase(d);
        const moonNext = _sgMoonPhase(new Date(d.getTime() + MS));
        // Moon phase milestone detection (crossing 0, 0.25, 0.5, 0.75)
        const MOON_MILESTONES = [
            { t: 0.02, name: 'New moon',      icon: 'fa-regular fa-circle',           color: '#94a3b8', note: 'Darkest skies — ideal for deep sky' },
            { t: 0.25, name: 'First quarter', icon: 'fa-solid fa-circle-half-stroke', color: '#818cf8', note: 'Moon sets around midnight' },
            { t: 0.50, name: 'Full moon',     icon: 'fa-solid fa-circle',             color: '#fbbf24', note: 'Bright sky — lunar observing only' },
            { t: 0.75, name: 'Last quarter',  icon: 'fa-solid fa-circle-half-stroke', color: '#818cf8', note: 'Moon rises around midnight' },
        ];
        for (const m of MOON_MILESTONES) {
            const distToday = Math.abs(moon.phase - m.t);
            const distTomorrow = Math.abs(moonNext.phase - m.t);
            if (distToday < 0.045 && distToday <= distTomorrow && !events.find(e => e.name === m.name)) {
                events.push({ dayIndex: i, dateLabel, type: 'moon', name: m.name, icon: m.icon, color: m.color, note: m.note });
                break;
            }
        }
        // Meteor showers
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        for (const shower of _SGP_METEOR_SHOWERS) {
            const [pm, pd] = shower.peak.split('-').map(Number);
            const peakDate = new Date(d.getFullYear(), pm - 1, pd);
            const diffDays = Math.round((d - peakDate) / MS);
            const halfDur  = Math.floor(shower.dur / 2);
            if (Math.abs(diffDays) <= halfDur) {
                const atPeak = diffDays === 0;
                // Avoid duplicating same shower on adjacent days
                if (!events.find(e => e.name.startsWith(shower.name))) {
                    events.push({
                        dayIndex: i, dateLabel, type: 'meteor',
                        name: `${shower.name}${atPeak ? ' (peak)' : ''}`,   // UX-D-19 (batch 31, 23 Dec 2026): sentence case (shower names stay proper nouns)
                        icon: 'fa-solid fa-meteor', color: '#f43f5e',
                        note: atPeak ? `Peak night — ~${shower.zhr} meteors/hr` : `Active · peak ${_sgpDayShort(new Date(d.getFullYear() + '-' + shower.peak + 'T12:00')).replace(/^\S+ /, '')}`,
                    });
                }
            }
        }
    }
    return events;
}

/** Return clothing recommendations for a given forecast minimum temperature (°C). */
function _sgpClothing(tempMin) {
    if (tempMin == null) return [];
    if (tempMin >= 20) return ['Light layers — T-shirt and long sleeves', 'Insect repellent for late-night sessions'];
    if (tempMin >= 12) return ['Warm jacket or fleece', 'Comfortable trousers', 'Light gloves optional'];
    if (tempMin >=  4) return ['Insulating mid-layer + windproof jacket', 'Warm hat and gloves', 'Thermal base layer recommended'];
    if (tempMin >= -5) return ['Heavy winter jacket', 'Full thermal layers', 'Wool hat + insulated gloves', 'Hand warmers'];
    return ['Extreme cold gear', 'Multiple thermal layers essential', 'Insulated boots + balaclava', 'Hand and foot warmers'];
}

/** Format a timestamp as a human-readable "time ago" string. */
// UX-D-34 (batch 32, 23 Dec 2026): same wording as every other as-of line ("3 h ago", was "3h ago" / "2d ago").
function _sgpTimeAgo(ts) {
    if (!ts) return 'at an unknown time';
    return s2gAgo(ts);
}

/** Sync the empty-state div visibility. */
function _sgpSyncEmptyState() {
    const empty   = document.getElementById('sgpEmpty');
    const results = document.getElementById('sgpResults');
    const saved   = document.getElementById('sgpSavedSection');
    if (!empty) return;
    const hasResults = results && !results.classList.contains('hidden');
    const hasSaved   = saved   && !saved.classList.contains('hidden');
    empty.classList.toggle('hidden', hasResults || hasSaved);
}

/** Main search entry point — called from "Go" button and Enter key. */
// UX-D-20 (batch 19, 21 Dec 2026): one search in flight. Before: a second tap on Go (or a hint) started a
// second request that could overwrite the first. Now Go is disabled + aria-busy while searching, extra taps
// are ignored, and a sequence token drops any late response.
let _sgpBusy = false, _sgpSeq = 0;
function _sgpSetBusy(on) {
    _sgpBusy = on;
    const go = document.getElementById('sgpGoBtn');
    if (go) { go.disabled = on; go.setAttribute('aria-busy', on ? 'true' : 'false'); go.textContent = on ? 'Searching…' : 'Go'; }
}
function _sgpSearchFor(text) {
    const input = document.getElementById('sgpInput');
    if (!input || _sgpBusy) return;
    input.value = text;
    _sgpSearch();
}

async function _sgpSearch() {
    const input = document.getElementById('sgpInput');
    if (!input) return;
    const query = input.value.trim();
    if (_sgpBusy) return;
    input.removeAttribute('aria-invalid');
    if (!query) {
        // UX-D-20: empty Go used to do nothing at all
        input.focus();
        _sgpShowError('Type a place, coordinates or a Maps link.');
        return;
    }
    const seq = ++_sgpSeq;
    _sgpSetBusy(true);

    // Hide previous results and show loading
    const errEl = document.getElementById('sgpError');
    if (errEl) errEl.classList.add('hidden');
    _sgpShowResults(false);
    _sgpShowLoading(true);
    _sgpSyncEmptyState();

    try {
        // Step 1: resolve to coordinates
        const loc = await _sgpResolveLocation(query);
        if (seq !== _sgpSeq) return;
        if (loc.error) {
            _sgpShowLoading(false);
            if (loc.error === 'format') input.setAttribute('aria-invalid', 'true');
            _sgpShowError(loc.message);
            _sgpSyncEmptyState();
            return;
        }

        // Step 2: fetch 7-day Open-Meteo data
        const weatherData = await _sgpFetch7Day(loc.lat, loc.lon);
        if (seq !== _sgpSeq) return;
        if (!weatherData) {
            _sgpShowLoading(false);
            _sgpShowError('Weather data unavailable. Please try again in a moment.');
            _sgpSyncEmptyState();
            return;
        }

        // Step 3: build result object
        const result = {
            id:          `${loc.lat.toFixed(3)}_${loc.lon.toFixed(3)}`,
            lat:         loc.lat,
            lon:         loc.lon,
            name:        loc.name,
            country:     loc.country,
            tier:        loc.tier,
            fetchedAt:   Date.now(),
            weatherData,
        };

        // Step 4: render and show (reset date picker for new searches)
        _sgpTargetDate = null;
        _sgpShowLoading(false);
        _sgpRenderResults(result);
        _sgpShowResults(true);
        _sgpSyncEmptyState();

        // Auto-refresh saved entry if this location is already saved
        _sgpAutoRefreshSaved(result);

    } catch (err) {
        _sgpShowLoading(false);
        _sgpShowError('Something went wrong. Check your connection and try again.');
        _sgpSyncEmptyState();
    } finally {
        if (seq === _sgpSeq) _sgpSetBusy(false);
    }
}

function _sgpShowLoading(show) {
    const el = document.getElementById('sgpLoading');
    if (el) el.classList.toggle('hidden', !show);
}

function _sgpShowResults(show) {
    const el = document.getElementById('sgpResults');
    if (el) el.classList.toggle('hidden', !show);
}

function _sgpShowError(msg) {
    const el = document.getElementById('sgpError');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(el._hideTimer);
    el._hideTimer = setTimeout(() => el.classList.add('hidden'), 7000);
}

/** Build a 2-column condition card (used in tonight's conditions grid). */
function _sgpCondCard(icon, label, value, sublabel) {
    return `<div class="rounded-xl px-3 py-2.5" style="background:rgba(13,10,26,0.8);border:1px solid rgba(51,65,85,0.35);">
        <div class="flex items-center gap-1.5 mb-1.5">
            <i class="fa-solid ${icon} text-slate-600 text-[9px]"></i>
            <span class="text-[8px] font-black uppercase tracking-wider text-slate-600">${label}</span>
        </div>
        <div class="text-[20px] font-black text-slate-200 leading-none">${value}</div>
        <div class="text-[9px] text-slate-500 mt-1 leading-snug">${sublabel || '—'}</div>
    </div>`;
}

/**
 * Render the full results UI for a location result object.
 * @param {object} result       - location + weatherData object
 * @param {string|null} targetDateStr - YYYY-MM-DD target date, or null for default (today)
 */
// UX-D-02 (18 Dec 2026): sky darkness in words. The estimator returns `.bortle`, but the
// templates read `.class`, which printed "Bortle undefined" and "Bundefined".
function _s2gSkyLabel(b) {
    if (!b) return 'Sky darkness unknown';
    // UX-D-38 (batch 19): same words as Tonight's sky — "Dark sky: city · Bortle 8 of 9" (was "City sky · Bortle 8 of 9")
    const words = String(b.label || '').replace(/\s*\(Bortle \d\)\s*/, '').replace(/\s*sky\s*$/i, '').trim().toLowerCase();
    const nice = `Dark sky: ${words || 'unknown'}`;
    return b.bortle ? `${nice} · Bortle ${b.bortle} of 9` : nice;
}
function _s2gSkyShort(b) {
    const words = b ? String(b.label || '').replace(/\s*\(Bortle \d\)\s*/, '').trim() : '';
    return words ? words.charAt(0) + words.slice(1).toLowerCase() : 'Sky';
}

function _sgpRenderResults(result, targetDateStr = null) {
    const container = document.getElementById('sgpResults');
    if (!container) return;
    const { name, country, tier, lat, lon, weatherData, fetchedAt } = result;
    const { hourly, daily } = weatherData;
    const bortle = _sgBortleEstimate(name, tier);

    // ── Date-picker window setup ────────────────────────────────────────────
    // today's YYYY-MM-DD string (local timezone)
    const _localYMD = d => {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    };
    const todayStr  = _sgpPlaceToday(weatherData.tz && weatherData.tz.tz);   // UX-D-31 (batch 20): "tonight" on the place's clock
    const targetStr = targetDateStr || todayStr;
    const isCustomDate = !!targetDateStr && targetDateStr !== todayStr;

    // Find target day index in the daily array (0 = today, etc.)
    const targetDayIdx = daily.findIndex(d => d.date === targetStr);
    // Default view: always show the first 7 days (today → today+6).
    // Date-picker view: ±3-day window centred on the chosen date, clamped to available data.
    let winStart, winEnd;
    if (!isCustomDate) {
        winStart = 0;
        winEnd   = Math.min(6, daily.length - 1);
    } else {
        const idx = targetDayIdx >= 0 ? targetDayIdx : 0;
        winStart  = Math.max(0, idx - 3);
        winEnd    = Math.min(daily.length - 1, idx + 3);
    }
    const windowDaily  = daily.slice(winStart, winEnd + 1);
    const windowOffset = winStart; // how many days into `daily` the window starts

    // ── Per-day seeing scores ───────────────────────────────────────────────
    const dayScores = windowDaily.map((day, wi) => {
        const i = wi + windowOffset; // global day index from today
        const isTarget   = day.date === targetStr;
        const isPast     = day.date < todayStr;
        const night      = _sgpNightOf(hourly, daily, i);              // UX-D-31 (batch 20): sunset → next sunrise
        const nightHours = night.hours;
        const moon       = _sgMoonPhase(new Date(day.date + 'T23:00'));
        const dayResult  = _sgpDayScore(nightHours, moon.illumination, { lat, lon, tz: weatherData.tz && weatherData.tz.tz });   // batch 34
        const score      = dayResult.score;
        const conf       = _sgpConfidence(i);
        const qual       = _sgSeeingLabel(score);
        const _dd        = new Date(day.date + 'T12:00');
        const dayLabel   = s2gFmt.date(_dd, { weekday: 'short', day: 'numeric' }).replace(',', '');   // UX-0-20 (batch 37): was forced en-US   // "Mon 21" (Chrome printed "21 Mon")
        const nextD      = new Date(day.date + 'T12:00'); nextD.setDate(nextD.getDate() + 1);
        const toLabel    = 'to ' + s2gFmt.weekday(nextD);
        // UX-D-09 follow-up (batch 23, 22 Dec 2026): border from the one ramp (was violet/green/amber by its own cut-offs)
        const _fr = typeof _sgScoreToRgb === 'function' ? _sgScoreToRgb(score) : { r: 139, g: 92, b: 246 };
        const border     = isTarget ? 'rgba(139,92,246,0.70)' : `rgba(${_fr.r},${_fr.g},${_fr.b},0.45)`;
        return { score, conf, qual, dayLabel, toLabel, border, day, moon, isTarget, isPast, night, noDark: !nightHours.length };
    });

    // Best night (within the visible window)
    const bestDay   = dayScores.reduce((b, d) => d.score > b.score ? d : b, dayScores[0] || { score: 0 });
    const bestLabel = bestDay.day ? _sgpNightName(bestDay.day.date, true) : '—';   // UX-D-31 (batch 20): was "Wednesday, Dec 28"
    // Target date display label (for conditions header)
    const targetDayEntry = daily.find(d => d.date === targetStr);
    const targetDateLabel = targetDayEntry ? _sgpNightName(targetStr) : null;   // UX-D-31 (batch 20): "Night of Wed 28 Dec"

    // ── Next New Moon countdown ─────────────────────────────────────────────
    // Phase 0/1 = New Moon, increases linearly over 29.53 days.
    // Days remaining = (1 - phase) * 29.53  (wraps correctly at any phase)
    const todayMoon      = _sgMoonPhase(new Date());
    // phase < 0.025 means we're IN the new moon window → 0 days remaining
    const daysToNewMoon  = todayMoon.phase < 0.025
        ? 0
        : Math.max(1, Math.round((1 - todayMoon.phase) * 29.53));
    const newMoonDate    = new Date(Date.now() + daysToNewMoon * 86400000);
    const newMoonDateLbl = _sgpDayShort(newMoonDate);   // UX-D-18/19 (batch 31): "Thu 7 Jan" (was "Thu, Jan 7")
    // Also compute days to Full Moon (phase 0.5)
    // Guard: if we're in the full moon window (phase 0.47–0.53), daysToFull = 0
    const phaseToFull    = todayMoon.phase < 0.5 ? 0.5 - todayMoon.phase : 1.5 - todayMoon.phase;
    const daysToFull     = (todayMoon.phase >= 0.47 && todayMoon.phase <= 0.53)
        ? 0
        : Math.round(phaseToFull * 29.53);

    // Decide what to feature: if New Moon is sooner (or same), show it; otherwise show Full Moon warning
    const showNewMoon    = daysToNewMoon <= daysToFull;
    let moonBannerHtml;
    if (showNewMoon && daysToNewMoon === 0) {
        moonBannerHtml = `
        <div class="rounded-2xl px-4 py-3 flex items-center gap-3"
             style="background:linear-gradient(135deg,rgba(15,23,42,0.95) 0%,rgba(30,41,59,0.70) 100%);border:1px solid rgba(148,163,184,0.20);">
            <i class="fa-regular fa-circle text-slate-300 text-[16px] flex-shrink-0"></i>
            <div class="flex-1 min-w-0">
                <div class="text-[8.5px] font-black uppercase tracking-widest text-slate-400/70 mb-0.5">New moon tonight</div><!-- UX-D-19 (batch 31) -->
                <div class="text-[12px] font-black text-white">Darkest skies of the month</div>
                <div class="text-[9px] text-slate-400 mt-0.5">Ideal for faint galaxies and the Milky Way</div>
            </div>
        </div>`;
    } else if (showNewMoon) {
        const urgency = daysToNewMoon <= 3 ? 'rgba(167,139,250,0.18)' : 'rgba(51,65,85,0.35)';
        const urgencyBorder = daysToNewMoon <= 3 ? 'rgba(167,139,250,0.35)' : 'rgba(71,85,105,0.30)';
        const countdownText = daysToNewMoon === 1 ? 'Tomorrow' : `In ${daysToNewMoon} days`;
        moonBannerHtml = `
        <div class="rounded-2xl px-4 py-3 flex items-center gap-3"
             style="background:${urgency};border:1px solid ${urgencyBorder};">
            <i class="fa-regular fa-circle text-slate-400 text-[15px] flex-shrink-0"></i>
            <div class="flex-1 min-w-0">
                <div class="text-[8.5px] font-black uppercase tracking-widest text-slate-500/80 mb-0.5">Next new moon</div>
                <div class="text-[12px] font-black text-slate-200">${countdownText} · ${newMoonDateLbl}</div>
                <div class="text-[9px] text-slate-500 mt-0.5">Darkest skies — best for deep-sky &amp; Milky Way</div>
            </div>
            ${daysToNewMoon <= 3 ? `<span class="text-[8px] font-black uppercase px-2 py-0.5 rounded-full flex-shrink-0"
                style="background:rgba(167,139,250,0.18);color:rgb(196,181,253);border:1px solid rgba(167,139,250,0.30);">Soon</span>` : ''}
        </div>`;
    } else {
        // Full Moon is nearer — warn
        const fullCountdown = daysToFull === 0 ? 'tonight' : daysToFull === 1 ? 'tomorrow' : `in ${daysToFull} days`;   // UX-D-19 (batch 31, 23 Dec 2026): sentence case
        moonBannerHtml = `
        <div class="rounded-2xl px-4 py-3 flex items-center gap-3"
             style="background:rgba(251,191,36,0.07);border:1px solid rgba(251,191,36,0.18);">
            <i class="fa-solid fa-circle text-amber-300 text-[15px] flex-shrink-0" style="filter:drop-shadow(0 0 5px rgba(251,191,36,0.45));"></i>
            <div class="flex-1 min-w-0">
                <div class="text-[8.5px] font-black uppercase tracking-widest text-amber-400/60 mb-0.5">Full moon ${fullCountdown}</div>
                <div class="text-[12px] font-black text-amber-100">Bright skies this week</div>
                <div class="text-[9px] text-slate-500 mt-0.5">New moon ${daysToNewMoon > 0 ? `in ${daysToNewMoon} days` : 'tonight'} · ${newMoonDateLbl}</div>
            </div>
        </div>`;
    }

    // ── Day card moon icon helper (compact FA, 11px) ─────────────────────────
    const _moonMiniIcon = (moon) => {
        const p = moon.phase;
        const illumPct = Math.round(moon.illumination * 100);
        let icon, color;
        if (p < 0.025 || p >= 0.975) { icon = 'fa-regular fa-circle';          color = 'rgba(148,163,184,0.5)'; }
        else if (p < 0.26)            { icon = 'fa-solid fa-moon';              color = '#cbd5e1'; }
        else if (p < 0.49)            { icon = 'fa-solid fa-circle';            color = 'rgba(203,213,225,0.65)'; }
        else if (p < 0.51)            { icon = 'fa-solid fa-circle';            color = '#f8fafc'; }
        else if (p < 0.74)            { icon = 'fa-solid fa-circle';            color = 'rgba(203,213,225,0.55)'; }
        else if (p < 0.76)            { icon = 'fa-solid fa-circle-half-stroke'; color = '#cbd5e1'; }
        else                          { icon = 'fa-solid fa-moon';              color = '#94a3b8'; }
        return { icon, color, illumPct };
    };

    // UX-D-01 + UX-D-25 (18 Dec 2026): readable day cards. Before: date 8.5 px, quality word 7.5 px
    // cut to its first word ("Very Poor" → "Very"), moon "72%" at 7 px, "92% conf" at 6.5 px slate-700,
    // past cards at 38 % opacity. Now: 12 px floor, full quality word, "Moon 72% lit", reliability
    // only when it is low, past cards labelled instead of faded.
    const dayCardHtml = dayScores.map(({ score, conf, qual, dayLabel, toLabel, border, moon, isTarget, isPast, night, noDark }) => {
        const mi = _moonMiniIcon(moon);
        const qWord = qual.label.charAt(0) + qual.label.slice(1).toLowerCase();
        const tag = isTarget ? `<span class="v6-sg-tag">${isPast ? 'Past' : 'Selected'}</span>`
                  : isPast ? '<span class="v6-sg-tag is-past">Past</span>' : '';
        const lowRel = conf < 60;
        const hrs  = night && night.startH != null ? `, ${_sgHourRange(night.startH, night.endH)}` : '';
        const aria = noDark ? `Night of ${dayLabel} ${toLabel}: no dark hours`
                   : `Night of ${dayLabel} ${toLabel}${hrs}${isPast ? ', past' : ''}${night && night.partial ? ', forecast ends mid-night' : ''}: score ${score}, ${qWord}, moon ${mi.illumPct}% lit${lowRel ? ', low reliability' : ''}`;
        return (
            `<div class="v6-sg-day${isTarget ? ' is-target' : ''}${isPast ? ' is-past' : ''}" ${isTarget ? 'data-sel="1"' : ''}
                  style="border-color:${border};" role="group" aria-label="${aria}">
                <span class="v6-sg-date">${dayLabel}</span>
                <span class="v6-sg-to">${toLabel}</span>
                ${tag}
                ${noDark ? '<span class="v6-sg-qual">No dark hours</span>' : `<span class="v6-sg-score" style="color:${qual.color}">${score}</span>
                <span class="v6-sg-qual" style="color:${qual.color}">${qWord}</span>`}
                <span class="v6-sg-moon"><i class="${mi.icon}" style="color:${mi.color}" aria-hidden="true"></i> Moon ${mi.illumPct}% lit</span>
                ${lowRel ? '<span class="v6-sg-rel">Low reliability</span>' : ''}
            </div>`
        );
    }).join('');

    // ── Target-night conditions (the selected date, or tonight by default) ───
    // UX-D-31 (batch 20): the conditions describe the whole selected night (sunset → sunrise), averaged.
    // Before: the first hour after 8 PM of that calendar date, low cloud only, and the calendar day's low.
    const tonight       = targetDayEntry || daily[0];
    const tIdx          = Math.max(0, daily.indexOf(tonight));
    const tNight        = _sgpNightOf(hourly, daily, tIdx);
    const tonightNightHrs = tNight.hours;
    const _avgOf = (arr, f) => { const v = arr.map(f).filter(x => x != null && isFinite(x)); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
    const repSlot = tonightNightHrs.length ? {
        cloudEff:  _avgOf(tonightNightHrs, h => h.cloudCoverLow == null && h.cloudCoverMid == null && h.cloudCoverHigh == null ? h.cloudCover : Math.min(100, (h.cloudCoverLow ?? 0) + (h.cloudCoverMid ?? 0) * 0.65 + (h.cloudCoverHigh ?? 0) * 0.25)),
        humidity:  _avgOf(tonightNightHrs, h => h.humidity),
        windSpeed: _avgOf(tonightNightHrs, h => h.windSpeed),
        low:       (() => { const t = tonightNightHrs.map(h => h.temp).filter(x => x != null); return t.length ? Math.min(...t) : null; })(),
    } : {};
    const nightHrsLbl = tNight.startH != null ? `${_sgHourRange(tNight.startH, tNight.endH)}${tNight.partial ? ' (forecast ends)' : ''}` : 'no dark hours';
    const condTitle = (targetStr === todayStr ? 'Tonight' : _sgpNightName(tonight.date)) + ' · ' + nightHrsLbl;

    // ── Astronomical events ─────────────────────────────────────────────────
    const events    = _sgpAstroEvents(new Date());
    const eventsHtml = events.length === 0
        ? `<div class="text-[10px] text-slate-600 italic px-1 py-3">No major events in the next 7 days.</div>`
        : events.map(ev => `
            <div class="flex items-start gap-3 py-2.5 border-b border-slate-800/40 last:border-0">
                <div class="w-7 flex-shrink-0 flex items-center justify-center pt-0.5">
                    <i class="${ev.icon} text-[13px]" style="color:${ev.color}"></i>
                </div>
                <div class="flex-1 min-w-0">
                    <div class="text-[11px] font-black text-slate-200">${ev.name}</div>
                    <div class="text-[9px] text-slate-500 mt-0.5 leading-snug">${ev.dateLabel} · ${ev.note}</div>
                </div>
            </div>`).join('');

    // ── Clothing ────────────────────────────────────────────────────────────
    const minTemps  = daily.map(d => d.tempMin).filter(t => t != null);
    const weekLow   = minTemps.length > 0 ? Math.min(...minTemps) : null;
    const clothes   = _sgpClothing(weekLow);
    const clothesHtml = clothes.map(c =>
        `<div class="flex items-start gap-2">
            <i class="fa-solid fa-circle text-[4px] text-violet-500/60 mt-1.5 flex-shrink-0"></i>
            <span class="text-[10px] text-slate-300 leading-relaxed">${c}</span>
        </div>`
    ).join('');

    // ── Check if already saved ──────────────────────────────────────────────
    const isSaved = _sgpIsLocationSaved(lat, lon);

    container.innerHTML = `
        <!-- Location header -->
        <div class="flex items-start justify-between gap-2">
            <div class="flex-1 min-w-0">
                <div class="text-[19px] font-black text-white leading-tight">
                    ${name}${country ? `<span class="text-slate-500 font-bold">, ${country}</span>` : ''}
                </div>
                <div class="flex items-center gap-2 mt-1.5 flex-wrap">
                    <span class="text-[9px] font-bold px-2 py-0.5 rounded-full"
                          style="background:rgba(139,92,246,0.12);color:rgba(196,181,253,0.85);border:1px solid rgba(139,92,246,0.22);">
                        ${_s2gSkyLabel(bortle)}
                    </span>
                    <span class="v6-asof">${s2gAsOf(fetchedAt)}</span><!-- UX-D-34 (batch 32): was 8 px slate-600 "Updated 3h ago" -->
                </div>
                ${(() => { const n = _s2gTzNote(weatherData.tz, String(name).split(' · near ').pop()); return n ? `<p class="v6-tz-note" role="note">${n}</p>` : ''; })()}
                <!-- UX-D-12 (batch 19): zone note above; UX-D-38: plain words in the sky label -->
            </div>
            <button id="sgpSaveBtn" onclick="_sgpToggleSave()"
                    class="flex-shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-wider"
                    style="background:${isSaved ? 'rgba(139,92,246,0.22)' : 'rgba(51,65,85,0.5)'};color:${isSaved ? 'rgb(196,181,253)' : 'rgba(148,163,184,0.8)'};border:1px solid ${isSaved ? 'rgba(139,92,246,0.40)' : 'rgba(71,85,105,0.4)'};-webkit-tap-highlight-color:transparent;">
                <i class="fa-${isSaved ? 'solid' : 'regular'} fa-bookmark text-[9px]"></i>
                ${isSaved ? 'Saved' : 'Save'}
            </button>
        </div>

        <!-- Best night banner -->
        <div class="rounded-2xl px-4 py-3 flex items-center gap-3"
             style="background:linear-gradient(135deg,rgba(139,92,246,0.10) 0%,rgba(99,102,241,0.07) 100%);border:1px solid rgba(139,92,246,0.18);">
            <i class="fa-solid fa-star text-violet-400 text-[18px]"></i>
            <div class="flex-1 min-w-0">
                <div class="text-[8.5px] font-black uppercase tracking-widest text-violet-400/70 mb-0.5">${isCustomDate ? 'Best night of these 7' : 'Best night this week'}</div>
                <div class="text-[13px] font-black text-violet-100">${bestLabel}</div>
                <div class="text-[9px] text-slate-400 mt-0.5">Score <span class="font-black" style="color:${bestDay.qual?.color}">${bestDay.score}</span> · ${bestDay.qual?.label || '—'}</div>
            </div>
        </div>

        <!-- Moon phase / new moon countdown -->
        ${moonBannerHtml}

        <!-- 7-day grid -->
        <div>
            <div class="flex items-center justify-between mb-2.5">
                <div class="text-[9px] font-black uppercase tracking-widest text-slate-500">
                    ${isCustomDate ? `Nights around ${(targetDateLabel || targetStr).replace('Night of ', '')}` : 'Next 7 nights'}
                </div>
                ${isCustomDate
                    ? `<button onclick="_sgpResetDate()"
                              class="sgp-reset flex items-center gap-1 px-2 py-1 rounded-lg text-[8px] font-black"
                              style="background:rgba(51,65,85,0.5);color:rgba(148,163,184,0.8);border:1px solid rgba(71,85,105,0.35);-webkit-tap-highlight-color:transparent;">
                          <i class="fa-solid fa-xmark text-[8px] pointer-events-none"></i> Reset
                      </button>`
                    : ''}
            </div>
            ${isCustomDate ? `
            <div class="flex items-center gap-2 mb-2.5 px-3 py-2 rounded-xl"
                 style="background:rgba(139,92,246,0.08);border:1px solid rgba(139,92,246,0.18);">
                <i class="fa-regular fa-calendar text-violet-400 text-[10px]"></i>
                <span class="text-[9px] font-black text-violet-300">${targetDateLabel || targetStr}</span>
                <span class="text-[8px] text-slate-600 ml-auto">3 nights either side</span><!-- UX-D-18 (batch 31): was "Viewing …" / "±3 days shown" -->
            </div>` : ''}
            <div class="flex gap-2 overflow-x-auto pb-1 wd-forecast-strip">${dayCardHtml}</div>
            <!-- UX-D-01/D-25: the 7.5 px legend ("Moon % = illumination · Conf %…") is gone; each card says what it means -->
        </div>

        <!-- Pick a night: date picker trigger. UX-D-18 (batch 31, 23 Dec 2026): id for focus return; the caption shows the
             same "Night of Wed 28 Dec" text as the calendar's footer and the conditions header. -->
        <div>
            <button id="sgpDateBtn" type="button" onclick="_sgpOpenCalendar()"
                    class="w-full flex items-center justify-between px-4 py-3 rounded-2xl"
                    style="background:rgba(30,41,59,0.40);border:1px solid rgba(71,85,105,0.28);-webkit-tap-highlight-color:transparent;">
                <div class="flex items-center gap-2.5">
                    <i class="fa-regular fa-calendar-days text-slate-400 text-[13px]"></i>
                    <div class="text-left">
                        <div class="text-[11px] font-black text-slate-300">
                            ${isCustomDate ? 'Change night' : 'Pick a night'}
                        </div>
                        <div class="text-[8.5px] text-slate-600 mt-0.5">
                            ${isCustomDate
                                ? `${targetDateLabel || targetStr}`
                                : 'Up to 16 nights ahead'}
                        </div>
                    </div>
                </div>
                <i class="fa-solid fa-chevron-right text-slate-600 text-[10px]"></i>
            </button>
        </div>

        <!-- Target-night conditions -->
        <div>
            <div class="text-[9px] font-black uppercase tracking-widest text-slate-500 mb-2.5">
                ${condTitle}
            </div>
            <div class="grid grid-cols-2 gap-2">
                ${_sgpCondCard('fa-cloud', 'Cloud cover',
                    repSlot.cloudEff != null ? `${Math.round(repSlot.cloudEff)}%` : '—',
                    repSlot.cloudEff == null ? '—' : repSlot.cloudEff < 20 ? 'Clear — excellent' : repSlot.cloudEff < 50 ? 'Partly cloudy' : 'Cloudy')}
                ${_sgpCondCard('fa-droplet', 'Humidity',
                    repSlot.humidity != null ? `${Math.round(repSlot.humidity)}%` : '—',
                    repSlot.humidity == null ? '—' : repSlot.humidity < 50 ? 'Dry — great for optics' : repSlot.humidity < 75 ? 'Moderate' : 'High — dew risk')}
                ${_sgpCondCard('fa-wind', 'Wind',
                    repSlot.windSpeed != null ? s2gFmtWind(repSlot.windSpeed) : '—',
                    repSlot.windSpeed == null ? '—' : repSlot.windSpeed < 10 ? 'Calm' : repSlot.windSpeed < 25 ? 'Light breeze' : 'Windy')}
                ${_sgpCondCard('fa-temperature-half', 'Night low',
                    repSlot.low != null ? s2gFmtTemp(repSlot.low) : '—',
                    repSlot.low == null ? '—' : repSlot.low < 5 ? 'Cold — dress warm' : repSlot.low < 15 ? 'Cool' : 'Mild')}
            </div>
        </div>

        <!-- Astronomical events -->
        <div>
            <div class="text-[9px] font-black uppercase tracking-widest text-slate-500 mb-2">Sky events, next 7 nights</div><!-- UX-D-19 (batch 31): was "Astronomical Events (7 Days)" -->
            <div class="rounded-xl border border-violet-500/10 px-3 divide-y divide-slate-800/30"
                 style="background:rgba(13,10,26,0.6);">
                ${eventsHtml}
            </div>
        </div>

        ${clothes.length > 0 ? `
        <!-- Clothing recommendations -->
        <div>
            <div class="text-[9px] font-black uppercase tracking-widest text-slate-500 mb-2.5">What to wear</div>
            <div class="rounded-xl px-3.5 py-3 space-y-2"
                 style="background:rgba(13,10,26,0.6);border:1px solid rgba(51,65,85,0.35);">
                <div class="text-[8px] text-slate-600 mb-1">Based on forecast low: ${weekLow != null ? s2gFmtTemp(weekLow) : '—'}</div>
                ${clothesHtml}
            </div>
        </div>` : ''}

        <!-- Footer: UX-D-38 (batch 19) plain words; UX-D-26 (batch 19) 12.5 px source line from S2G_SOURCES.
             Before: 7.5 px slate-700 "Score = Transparency (…) × 50% + Seeing (…) … Weather: Open-Meteo." -->
        <div class="sgp-foot pb-4 border-t border-slate-800/40 pt-3">
            <p class="v6-footnote">How the score works: clarity (cloud, damp air, rain) and steadiness (high and ground wind, air stability) count half each; the moon counts about 12%. A night runs from sunset to the next sunrise, on the place's clock.${weatherData.hasEcmwf ? ' From day 4 on, two weather models are blended (ECMWF and GFS).' : ''} Forecasts get less certain after day 3.</p>
            <p class="v6-src">${s2gCreditHtml('planner')}</p>
        </div>
    `;

    // Store current result for save/toggle
    window._sgpCurrentResult = result;
}

// ──────────────────────────────────────────────────────────────────────────────
//  DATE PICKER — calendar overlay + date-centred render
// ──────────────────────────────────────────────────────────────────────────────

/** Currently selected target date string (YYYY-MM-DD), or null for "today". */
let _sgpTargetDate = null;

/**
 * Open the date picker calendar overlay inside the planner panel.
 * Only dates in the range [today, today+15] are selectable.
 */
function _sgpOpenCalendar() {
    // V6 bottom-sheet calendar. Lives above the planner panel (z 995), so it
    // opens in place instead of hiding behind it.
    _sgpCloseCalendar(true);

    // UX-D-18 (batch 31, 23 Dec 2026): the calendar uses the same night semantics and words as its trigger.
    // Before: "today" was the phone's date (the results use the place's date), the subtitle/footer used the phone
    // locale ("Wed, Dec 28") while the trigger said "Night of Wed 28 Dec", past days and days beyond the forecast
    // looked identical, days 8–16 were not marked, and focus fell to the panel after picking.
    // Now: place-local today, last selectable night = min(today + 15, last forecast day), one date format
    // (_sgpDayShort / _sgpNightName), a dot on less-reliable nights (8–16), dashed "no forecast yet", dimmer past
    // nights, a legend line, and focus lands on the new "Change night" button.
    const pad = n => String(n).padStart(2, '0');
    const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const res = window._sgpCurrentResult;
    const tz = res && res.weatherData && res.weatherData.tz && res.weatherData.tz.tz;
    const todayStr = _sgpPlaceToday(tz);
    const today = new Date(todayStr + 'T00:00');
    const maxDate = new Date(today); maxDate.setDate(maxDate.getDate() + 15);   // 16-night forecast window
    let maxStr = ymd(maxDate);
    const daily = res && res.weatherData && res.weatherData.daily;
    if (daily && daily.length && daily[daily.length - 1].date < maxStr) maxStr = daily[daily.length - 1].date;   // never past the data
    const relStr = (() => { const r = new Date(today); r.setDate(r.getDate() + 6); return ymd(r); })();         // nights 1–7 reliable
    const selected = _sgpTargetDate || todayStr;
    const maxD = new Date(maxStr + 'T00:00');

    // months that contain selectable days (1 or 2)
    const months = [{ y: today.getFullYear(), m: today.getMonth() }];
    if (maxD.getMonth() !== today.getMonth()) months.push({ y: maxD.getFullYear(), m: maxD.getMonth() });
    let mi = Math.max(0, months.findIndex(o => o.y === +selected.slice(0, 4) && o.m === +selected.slice(5, 7) - 1));

    const overlay = document.createElement('div');
    overlay.id = 'sgpCalendarOverlay';
    overlay.className = 'v6-sgcal-ov';
    overlay.innerHTML = `<div class="v6-sgcal" role="dialog" aria-modal="true" aria-labelledby="sgpCalTitle" aria-describedby="sgpCalSub">
        <div class="v6-sheet-handle"></div>
        <div class="v6-sheet-head"><div><span id="sgpCalTitle" class="v6-sheet-title">Pick a night</span>
            <div id="sgpCalSub" class="v6-row-sub">Up to 16 nights ahead, until ${_sgpDayShort(maxStr)}. Nights after ${_sgpDayShort(relStr)} are less reliable.</div></div>
          <button class="v6-sheet-close" data-cal-close aria-label="Close"><i class="fa-solid fa-xmark"></i></button></div>
        <div class="v6-sgcal-body"><div class="v6-cal" id="sgpCalGrid"></div></div>
        <div class="v6-ffoot">${_sgpTargetDate ? '<button class="v6-btn v6-btn-ghost" data-cal-reset>Back to next 7 nights</button>' : ''}<button class="v6-btn v6-btn-ghost" data-cal-close>Cancel</button></div>
      </div>`;
    document.body.appendChild(overlay);

    const grid = overlay.querySelector('#sgpCalGrid');
    const paint = () => {
        const { y, m } = months[mi];
        const first = new Date(y, m, 1), nDays = new Date(y, m + 1, 0).getDate();
        let cells = '';
        for (let i = 0; i < first.getDay(); i++) cells += '<span></span>';
        for (let d = 1; d <= nDays; d++) {
            const ds = ymd(new Date(y, m, d));
            const past = ds < todayStr, beyond = ds > maxStr, off = past || beyond;
            const lessRel = !off && ds > relStr;
            const cls = `v6-cal-d${ds === selected ? ' is-on' : ''}${ds === todayStr ? ' is-today' : ''}${past ? ' is-past' : ''}${beyond ? ' is-beyond' : ''}${lessRel ? ' is-lessrel' : ''}`;
            const label = _sgpNightName(ds, true) + (ds === todayStr ? ', tonight' : '') + (past ? ', past' : beyond ? ', no forecast yet' : lessRel ? ', less reliable forecast' : '');   // UX-D-31 (batch 20) + UX-D-18 (batch 31)
            cells += `<button class="${cls}" data-cal-day="${ds}" ${off ? 'disabled' : ''} aria-pressed="${ds === selected}"${ds === todayStr ? ' aria-current="date"' : ''} aria-label="${label}">${d}</button>`;
        }
        grid.innerHTML = `<div class="v6-cal-head">
              <button class="v6-x" data-cal-nav="-1" aria-label="Previous month" ${mi === 0 ? 'disabled' : ''}><i class="fa-solid fa-chevron-left"></i></button>
              <b>${s2gFmt.monthYear(first)}</b>
              <button class="v6-x" data-cal-nav="1" aria-label="Next month" ${mi === months.length - 1 ? 'disabled' : ''}><i class="fa-solid fa-chevron-right"></i></button></div>
            <div class="v6-cal-wk">${[0, 1, 2, 3, 4, 5, 6].map(i => `<span>${s2gFmt.weekday(new Date(2023, 0, 1 + i), 'narrow')}</span>`).join('')}</div>
            <div class="v6-cal-grid">${cells}</div>
            <div class="v6-cal-key" aria-hidden="true"><span><i class="k-dot"></i>Less reliable</span><span><i class="k-dash"></i>No forecast yet</span><span><i class="k-past">9</i>Past</span></div>
            <div class="v6-cal-foot"><span>${_sgpTargetDate && _sgpTargetDate !== todayStr ? 'Selected: ' + _sgpNightName(selected) : 'Showing the next 7 nights'}</span></div>`;
    };
    paint();
    overlay.addEventListener('click', e => {
        if (e.target === overlay || e.target.closest('[data-cal-close]')) return _sgpCloseCalendar();
        if (e.target.closest('[data-cal-reset]')) return _sgpResetDate();
        const nav = e.target.closest('[data-cal-nav]');
        if (nav && !nav.disabled) { mi = Math.min(months.length - 1, Math.max(0, mi + Number(nav.dataset.calNav))); return paint(); }
        const day = e.target.closest('[data-cal-day]');
        if (day && !day.disabled) _sgpSelectDate(day.dataset.calDay);
    });
    overlay._onKey = e => { if (e.key === 'Escape') _sgpCloseCalendar(); };
    document.addEventListener('keydown', overlay._onKey);
    overlay._returnFocus = document.activeElement;
    requestAnimationFrame(() => {
        overlay.classList.add('is-open');
        const f = overlay.querySelector('.v6-cal-d.is-on') || overlay.querySelector('[data-cal-close]');
        if (f) f.focus({ preventScroll: true });
    });
}

/** Close the calendar overlay without selecting a date. */
function _sgpCloseCalendar(instant) {
    const overlay = document.getElementById('sgpCalendarOverlay');
    if (!overlay) return;
    if (overlay._onKey) document.removeEventListener('keydown', overlay._onKey);
    overlay.removeAttribute('id');                       // a new one can open right away
    const back = overlay._returnFocus;
    if (instant) { overlay.remove(); return; }
    overlay.classList.remove('is-open');
    setTimeout(() => overlay.remove(), 220);
    if (back && document.body.contains(back)) try { back.focus({ preventScroll: true }); } catch (_) {}
}

/**
 * Select a date from the calendar. Closes the calendar and re-renders
 * the results view centred on the chosen date.
 * @param {string} dateStr YYYY-MM-DD
 */
function _sgpSelectDate(dateStr) {
    _sgpCloseCalendar();
    _sgpTargetDate = dateStr;
    const result = window._sgpCurrentResult;
    if (result) { _sgpRenderResults(result, dateStr); _sgpScrollToForecast(); _sgpFocusDateBtn(); }
}

/** UX-D-18 (batch 31, 23 Dec 2026): after picking, focus lands on the re-rendered "Change night" button (was the panel). */
function _sgpFocusDateBtn() {
    requestAnimationFrame(() => { const b = document.getElementById('sgpDateBtn'); if (b) try { b.focus({ preventScroll: true }); } catch (_) {} });
}

/** After a date change, bring the forecast strip (now centred on that date) into view. */
function _sgpScrollToForecast() {
    requestAnimationFrame(() => {
        const strip = document.querySelector('#sgpResults .wd-forecast-strip');
        const panel = document.getElementById('sgPlannerPanel');
        if (!strip || !panel) return;
        const sticky = panel.querySelector('.sticky');
        const top = strip.getBoundingClientRect().top - panel.getBoundingClientRect().top + panel.scrollTop - (sticky ? sticky.offsetHeight : 0) - 70;
        panel.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
        // centre the chosen night in the horizontal strip (scrollIntoView would also move the page under the sticky header)
        const sel = strip.querySelector('[data-sel="1"]');
        if (sel) strip.scrollLeft = Math.max(0, sel.offsetLeft - strip.offsetLeft - (strip.clientWidth - sel.offsetWidth) / 2);
    });
}

/** Reset the date picker back to the default (today) view. */
function _sgpResetDate() {
    _sgpCloseCalendar();
    _sgpTargetDate = null;
    const result = window._sgpCurrentResult;
    if (result) { _sgpRenderResults(result, null); _sgpScrollToForecast(); _sgpFocusDateBtn(); }
}

/** Check if a location (by lat/lon) is already saved. */
function _sgpIsLocationSaved(lat, lon) {
    try {
        const saved = JSON.parse(localStorage.getItem(_SGP_LS_KEY) || '[]');
        return saved.some(s => Math.abs(s.lat - lat) < 0.1 && Math.abs(s.lon - lon) < 0.1);
    } catch (_) { return false; }
}

// UX-D-32 (batch 20, 21 Dec 2026): saving never deletes a place on its own and never fails silently.
// Before: the 11th save ran saved.shift() (oldest place gone, no message) and every write was wrapped in
// try { … } catch (_) {}, so a full storage made Save look like it worked. Now: one write helper that reports
// failure; at 10 places a sheet lets the user pick which place to remove (with Undo); a quota error shows a
// message and leaves the stored list as it was.
function _sgpReadSaved() {
    try { const a = JSON.parse(localStorage.getItem(_SGP_LS_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (_) { return []; }
}
/** Write the list; true on success. On failure the previous stored value is untouched (setItem is atomic). */
function _sgpWriteSaved(list) {
    try { localStorage.setItem(_SGP_LS_KEY, JSON.stringify((list || []).map(_sgpSlim))); return true; }   // UX-D-32 (batch 60): slim copy
    catch (e) { console.warn('[Planner] save failed:', e && e.name); return false; }
}

// ── UX-D-32 (batch 60, 24 Dec 2026): saved stargazing places keep hourly data for nights 1–7 only ──
// Before: every saved place stored all 16 days × 24 hours × 18 fields (384 hourly slots). Now: the hours up to
// sunrise after night 7 are kept as they are; nights 8–16 (already shown as less reliable) keep one summary each
// (night averages, the night's low, 3 sample hour times for the moon, dark-hours range) on daily[i].nightSum, and
// _sgpNightOf() turns that summary back into 3 night hours, so the planner strip and saved cards still show
// nights 8–16. A fresh fetch (open or refresh a place) is full again in memory; only the stored copy is slim.
// Existing saved places are migrated once on load (_sgpMigrateSaved). The in-memory result is never changed.
const _SGP_SUM_KEYS = ['temp', 'precip', 'precipMm', 'cloudCover', 'cloudCoverLow', 'cloudCoverMid', 'cloudCoverHigh', 'humidity', 'dewPoint', 'visibility', 'windSpeed', 'cape', 'liftedIndex', 'wind250'];
function _sgpSlim(loc) {
    const wd = loc && loc.weatherData;
    if (!wd || wd.slim || !Array.isArray(wd.hourly) || !Array.isArray(wd.daily) || wd.daily.length <= 7) return loc;
    const hourly = wd.hourly, daily = wd.daily;
    const cut = (daily[7] && daily[7].sunrise) || (daily[7] && daily[7].date + 'T12:00');
    const nd = daily.map((d, i) => {
        if (i < 7) return d;
        const n = _sgpNightOf(hourly, daily, i), hs = n.hours;
        const avg = {};
        _SGP_SUM_KEYS.forEach(k => { const v = hs.map(h => h[k]).filter(x => x != null && isFinite(x)); avg[k] = v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10) / 10 : null; });
        const codes = hs.map(h => h.code).filter(x => x != null), cc = {}; codes.forEach(c => cc[c] = (cc[c] || 0) + 1);
        avg.code = codes.length ? +Object.keys(cc).sort((a, b) => cc[b] - cc[a])[0] : null;
        const temps = hs.map(h => h.temp).filter(x => x != null);
        const t = hs.length ? [...new Set([hs[0].time, hs[Math.floor(hs.length / 2)].time, hs[hs.length - 1].time])] : [];
        return Object.assign({}, d, { nightSum: { n: hs.length, a: avg, lo: temps.length ? Math.min(...temps) : null, t, from: n.from || null, to: n.to || null, s: n.startH, e: n.endH, p: !!n.partial, x: hs.some(h => h.ecmwfBlended) } });
    });
    return Object.assign({}, loc, { weatherData: Object.assign({}, wd, { hourly: hourly.filter(h => h.time < cut), daily: nd, slim: 1 }) });
}
function _sgpNightFromSum(s) {
    const hours = (s.t || []).map((time, k, arr) => Object.assign({}, s.a, { time, isDay: false, ecmwfBlended: !!s.x, fromSummary: true }, (k === arr.length - 1 && s.lo != null) ? { temp: s.lo } : {}));
    return { hours, from: s.from, to: s.to, partial: !!s.p && hours.length > 0, startH: hours.length ? s.s : null, endH: hours.length ? s.e : null, summary: true };
}
/** One-time migration of stored places; keeps byte counts for the changelog / support info. */
function _sgpMigrateSaved() {
    try {
        const raw = localStorage.getItem(_SGP_LS_KEY); if (!raw) return;
        const list = JSON.parse(raw); if (!Array.isArray(list) || !list.some(l => l && l.weatherData && !l.weatherData.slim)) return;
        const before = raw.length;
        if (_sgpWriteSaved(list)) window.__sgpSlimStats = { places: list.length, before, after: (localStorage.getItem(_SGP_LS_KEY) || '').length };
    } catch (_) {}
}
setTimeout(_sgpMigrateSaved, 0);
function _sgpStorageFull() {
    const msg = 'Couldn\u2019t save: storage is full. Remove a saved place and try again.';
    if (typeof window.v6Notify === 'function') window.v6Notify('error', msg, { ms: 0 }); else alert(msg);
}
function _sgpSameLoc(a, b) { return a && b && Math.abs(a.lat - b.lat) < 0.1 && Math.abs(a.lon - b.lon) < 0.1; }
function _sgpEsc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch])); }

/** Refresh the Save button, the saved list and the empty state after any change. */
function _sgpAfterSaveChange() {
    const result = window._sgpCurrentResult;
    const btn = document.getElementById('sgpSaveBtn');
    if (btn && result) {
        const saved = _sgpIsLocationSaved(result.lat, result.lon);
        btn.innerHTML = `<i class="fa-${saved ? 'solid' : 'regular'} fa-bookmark text-[9px]"></i> ${saved ? 'Saved' : 'Save'}`;
        btn.style.background = saved ? 'rgba(139,92,246,0.22)' : 'rgba(51,65,85,0.5)';
        btn.style.color      = saved ? 'rgb(196,181,253)'      : 'rgba(148,163,184,0.8)';
        btn.style.border     = `1px solid ${saved ? 'rgba(139,92,246,0.40)' : 'rgba(71,85,105,0.4)'}`;
        btn.setAttribute('aria-pressed', String(saved));
    }
    _sgpRenderSaved();
    _sgpSyncEmptyState();
}

/** Toggle save state for the currently displayed result. */
function _sgpToggleSave() {
    const result = window._sgpCurrentResult;
    if (!result) return;
    if (_sgpIsLocationSaved(result.lat, result.lon)) {
        _sgpDeleteByLatLon(result.lat, result.lon);
    } else {
        _sgpSaveResult(result);
    }
    _sgpAfterSaveChange();
}

/** Save a result. Returns 'saved' | 'updated' | 'full' (chooser opened) | 'error'. */
function _sgpSaveResult(result) {
    const saved = _sgpReadSaved();
    const idx   = saved.findIndex(s => _sgpSameLoc(s, result));
    const snack = (m, label, fn) => { if (typeof window.v6Notify === 'function') window.v6Notify('action', m, { label: label || null, fn: fn || null, ms: label ? 8000 : 3000 }); };
    if (idx !== -1) {
        const next = saved.slice(); next[idx] = result;
        if (!_sgpWriteSaved(next)) { _sgpStorageFull(); return 'error'; }
        snack('Updated'); return 'updated';
    }
    if (saved.length >= _SGP_MAX_SAVED) { _sgpOpenLimit(result); return 'full'; }
    const next = saved.concat([result]);
    if (!_sgpWriteSaved(next)) { _sgpStorageFull(); return 'error'; }
    snack(`Saved \u00b7 ${next.length} of ${_SGP_MAX_SAVED}`);
    return 'saved';
}

/** "You can keep 10 places" sheet: the user picks which place to remove so the new one fits. */
function _sgpOpenLimit(result) {
    _sgpCloseLimit(true);
    const saved = _sgpReadSaved();
    const rows = saved.map((loc, i) => ({ loc, i })).sort((a, b) => (a.loc.fetchedAt || 0) - (b.loc.fetchedAt || 0));
    const overlay = document.createElement('div');
    overlay.id = 'sgpLimitOverlay';
    overlay.className = 'sgp-limit-ov';
    overlay.innerHTML = `<div class="v6-sgcal" role="dialog" aria-modal="true" aria-labelledby="sgpLimitTitle" aria-describedby="sgpLimitSub">
        <div class="v6-sheet-handle"></div>
        <div class="v6-sheet-head"><div><span id="sgpLimitTitle" class="v6-sheet-title">You can keep ${_SGP_MAX_SAVED} places</span>
            <div id="sgpLimitSub" class="v6-row-sub">Choose one to remove so ${_sgpEsc(result.name || 'this place')} fits. Nothing is removed until you choose.</div></div>
          <button class="v6-sheet-close" data-limit-close aria-label="Close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>
        <div class="sgp-limit-list">${rows.map(({ loc, i }, k) => `
            <button type="button" class="sgp-limit-row" data-limit-rm="${i}">
                <span><span>${_sgpEsc(loc.name || 'Saved place')}${loc.country ? `<span style="color:var(--v6-text-3)">, ${_sgpEsc(loc.country)}</span>` : ''}</span>
                <small>${k === 0 ? 'Oldest · ' : ''}updated ${_sgpTimeAgo(loc.fetchedAt || 0)}</small></span>
                <span class="sgp-limit-act">Remove and save</span>
            </button>`).join('')}</div>
        <div class="v6-ffoot"><button class="v6-btn v6-btn-ghost" data-limit-close>Cancel</button></div>
      </div>`;
    document.body.appendChild(overlay);
    overlay.addEventListener('click', e => {
        if (e.target === overlay || e.target.closest('[data-limit-close]')) return _sgpCloseLimit();
        const rm = e.target.closest('[data-limit-rm]');
        if (rm) _sgpReplaceSaved(Number(rm.dataset.limitRm), result);
    });
    overlay._onKey = e => { if (e.key === 'Escape') _sgpCloseLimit(); };
    document.addEventListener('keydown', overlay._onKey);
    overlay._returnFocus = document.activeElement;
    requestAnimationFrame(() => {
        overlay.classList.add('is-open');
        const f = overlay.querySelector('[data-limit-rm]') || overlay.querySelector('[data-limit-close]');
        if (f) f.focus({ preventScroll: true });
    });
}
function _sgpCloseLimit(instant) {
    const overlay = document.getElementById('sgpLimitOverlay');
    if (!overlay) return;
    if (overlay._onKey) document.removeEventListener('keydown', overlay._onKey);
    overlay.removeAttribute('id');
    const back = overlay._returnFocus;
    if (instant) { overlay.remove(); return; }
    overlay.classList.remove('is-open');
    setTimeout(() => overlay.remove(), 220);
    if (back && document.body.contains(back)) try { back.focus({ preventScroll: true }); } catch (_) {}
}
/** Remove saved[removeIdx], add result; Undo puts the old list back. */
function _sgpReplaceSaved(removeIdx, result) {
    const before = _sgpReadSaved();
    const removed = before[removeIdx];
    if (!removed) return;
    const next = before.filter((_, k) => k !== removeIdx).concat([result]);
    _sgpCloseLimit();
    if (!_sgpWriteSaved(next)) { _sgpStorageFull(); _sgpAfterSaveChange(); return; }
    _sgpAfterSaveChange();
    if (typeof window.v6Notify === 'function') window.v6Notify('undo', `Removed ${removed.name || 'a place'} and saved ${result.name || 'this place'}`, { undo: () => {
        if (!_sgpWriteSaved(before)) { _sgpStorageFull(); return; }
        _sgpAfterSaveChange();
    }, ms: 8000 });
}

// UX-D-21 (batch 32, 23 Dec 2026): removing a saved stargazing place can be undone.
// Before: the trash button (and tapping "Saved" on a result) deleted at once with no message and no Undo, and
// "is this the place on screen?" compared latitude only (deleting Oslo could hide a result for a place at the
// same latitude). Now: one remove helper keeps the removed object (with its cached forecast) and its index;
// snackbar "Removed Matera" + Undo (8 s, the app's Undo length; a second delete stacks the first snack) puts it
// back in the same position without refetching; lat AND lon are compared.
function _sgpRemoveWithUndo(realIndex) {
    const saved = _sgpReadSaved();
    const removed = saved[realIndex];
    if (!removed) return false;
    const next = saved.filter((_, k) => k !== realIndex);
    if (!_sgpWriteSaved(next)) { _sgpStorageFull(); return false; }
    const curr = window._sgpCurrentResult;
    const wasShown = !!(curr && _sgpSameLoc(curr, removed));
    _sgpAfterSaveChange();
    const name = removed.name || 'saved place';
    if (typeof window.v6Notify === 'function') window.v6Notify('undo', `Removed ${name}`, { undo: () => {
        const now = _sgpReadSaved();
        if (now.some(s => _sgpSameLoc(s, removed))) { _sgpAfterSaveChange(); return; }   // already back (e.g. saved again)
        if (now.length >= _SGP_MAX_SAVED) {
            const msg = `Couldn’t put ${name} back: you already keep ${_SGP_MAX_SAVED} places. Remove one first.`;
            if (typeof window.v6Notify === 'function') window.v6Notify('error', msg, { ms: 0 }); else alert(msg);
            return;
        }
        now.splice(Math.min(realIndex, now.length), 0, removed);   // same position, same cached forecast
        if (!_sgpWriteSaved(now)) { _sgpStorageFull(); return; }
        _sgpAfterSaveChange();
        if (typeof window.v6Notify === 'function') window.v6Notify('info', `${name} is back`, { ms: 3000 });
    }, ms: 8000 });
    return wasShown;
}

/** Delete a saved entry by lat/lon match (the result's "Saved" toggle). Undo as above. */
function _sgpDeleteByLatLon(lat, lon) {
    const i = _sgpReadSaved().findIndex(s => _sgpSameLoc(s, { lat, lon }));
    if (i !== -1) _sgpRemoveWithUndo(i);
}

/** Delete a saved entry by its position in the newest-first list (trash button). */
function _sgpDeleteSaved(index) {
    const saved = _sgpReadSaved();
    const realIndex = saved.length - 1 - index;   // index is from the reversed display list
    if (realIndex < 0 || realIndex >= saved.length) return;
    _sgpRemoveWithUndo(realIndex);
    // The result on screen stays visible: its Save button now reads "Save" (before: the results view was
    // cleared, so Undo had nothing to come back to).
}

/** Auto-refresh a saved entry if its location already exists in saved list. */
function _sgpAutoRefreshSaved(result) {
    try {
        const saved = JSON.parse(localStorage.getItem(_SGP_LS_KEY) || '[]');
        const idx   = saved.findIndex(s => Math.abs(s.lat - result.lat) < 0.1 && Math.abs(s.lon - result.lon) < 0.1);
        if (idx !== -1) {
            saved[idx] = result;
            _sgpWriteSaved(saved);   // UX-D-32 (batch 60): slim copy (was a raw setItem of the full 16-day hourly data)
            _sgpRenderSaved();
        }
    } catch (_) {}
}

/** Load and display a saved location (tapping a saved card). */
function _sgpLoadSaved(displayIndex) {
    try {
        const saved = JSON.parse(localStorage.getItem(_SGP_LS_KEY) || '[]');
        const realIndex = saved.length - 1 - displayIndex;
        const loc = saved[realIndex];
        if (!loc) return;

        window._sgpCurrentResult = loc;
        _sgpTargetDate = null; // Reset date picker when loading a new location

        // Show stale data immediately (stale-while-revalidate)
        _sgpRenderResults(loc);
        _sgpShowResults(true);
        _sgpSyncEmptyState();

        // Scroll results into view
        const section = document.getElementById('sgpResultsSection');
        if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });

        // Silently refresh data in background
        _sgpFetch7Day(loc.lat, loc.lon).then(weatherData => {
            if (!weatherData) return;
            loc.weatherData = weatherData;
            loc.fetchedAt   = Date.now();
            // UX-D-32 (batch 20): re-read and update by place, so a place removed meanwhile is not brought back
            // (before: wrote back the array read before the fetch, D-P3)
            const cur = _sgpReadSaved(), ci = cur.findIndex(s => _sgpSameLoc(s, loc));
            if (ci !== -1) { cur[ci] = loc; _sgpWriteSaved(cur); }
            window._sgpCurrentResult = loc;
            _sgpRenderResults(loc); // re-render with fresh data
            _sgpRenderSaved();
        }).catch(() => {});
    } catch (_) {}
}

/** Render the saved locations list. */
function _sgpRenderSaved() {
    const container = document.getElementById('sgpSavedList');
    const section   = document.getElementById('sgpSavedSection');
    if (!container) return;
    try {
        const saved = JSON.parse(localStorage.getItem(_SGP_LS_KEY) || '[]');
        if (saved.length === 0) {
            if (section) section.classList.add('hidden');
            _sgpSyncEmptyState();
            return;
        }
        if (section) section.classList.remove('hidden');

        // Display newest first (reverse index)
        container.innerHTML = saved.slice().reverse().map((loc, displayIdx) => {
            const bortle = _sgBortleEstimate(loc.name, loc.tier);
            const ago    = loc.fetchedAt ? s2gAsOf(loc.fetchedAt) : 'Not updated yet';   // UX-D-34 (batch 32): "Updated 3 h ago" (was "3h ago")
            // Build 7 mini dot scores
            // UX-D-31 (batch 20): same night definition as the cards (sunset → next sunrise)
            const _d = loc.weatherData?.daily || [], _h = loc.weatherData?.hourly || [];
            const dots = _d.slice(0, 7).map((day, di) => {
                const nightHrs = _sgpNightOf(_h, _d, di).hours;
                const moon  = _sgMoonPhase(new Date(day.date + 'T23:00'));
                const score = _sgpDayScore(nightHrs, moon.illumination, { lat: loc.lat, lon: loc.lon, tz: loc.weatherData?.tz?.tz }).score;   // batch 34
                const c     = _sgSeeingLabel(score).fill;   // UX-D-09 follow-up (batch 23): ramp colour (was violet/green/amber/grey)
                return `<span title="${score}" style="width:6px;height:6px;border-radius:50%;background:${c};display:inline-block;flex-shrink:0;"></span>`;
            }).join('');
            // Best score
            const allScores = _d.map((day, di) => {
                const nightHrs = _sgpNightOf(_h, _d, di).hours;
                const moon = _sgMoonPhase(new Date(day.date + 'T23:00'));
                return _sgpDayScore(nightHrs, moon.illumination, { lat: loc.lat, lon: loc.lon, tz: loc.weatherData?.tz?.tz }).score;   // batch 34
            });
            const best    = allScores.length > 0 ? Math.max(...allScores) : 0;
            const bestQ   = _sgSeeingLabel(best);
            // UX-D-20 (batch 19, 21 Dec 2026): the card body is a real <button> (was a div with onclick, not
            // reachable by keyboard); the trash is a separate named button beside it.
            const safeName = String(loc.name || 'this place').replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
            return `<div class="flex items-center gap-3 px-4 py-3 border-b border-slate-800/40 last:border-0">
                <button type="button" class="sgp-saved-open flex-1 min-w-0 text-left" onclick="_sgpLoadSaved(${displayIdx})"
                        style="-webkit-tap-highlight-color:transparent;cursor:pointer;background:none;border:0;padding:0;color:inherit;">
                    <div class="flex items-center gap-2 flex-wrap">
                        <span class="text-[13px] font-black text-white truncate">${loc.name}</span>
                        ${loc.country ? `<span class="text-[10px] text-slate-500">${loc.country}</span>` : ''}
                    </div>
                    <div class="flex items-center gap-2 mt-1">
                        <div class="flex items-center gap-0.5 flex-shrink-0">${dots}</div>
                        <span class="v6-asof">${_s2gSkyShort(bortle)} · ${ago}</span>
                    </div>
                    <div class="text-[9px] mt-0.5 font-bold" style="color:${bestQ.color}">Best night: ${best} · ${bestQ.label.charAt(0) + bestQ.label.slice(1).toLowerCase()}</div>
                </button>
                <button type="button" aria-label="Remove ${safeName}" onclick="event.stopPropagation();_sgpDeleteSaved(${displayIdx});"
                        class="sgp-saved-del">
                    <i class="fa-solid fa-trash pointer-events-none" aria-hidden="true"></i>   <!-- UX-D-14 (batch 20): 44×44, 13 px icon (was 28×28, 9 px) -->
                </button>
            </div>`;
        }).join('');
    } catch (_) {
        if (section) section.classList.add('hidden');
    }
    _sgpSyncEmptyState();
}

// ── Background refresh (drawer closed) ───────────────────────────────────────
/**
 * Starts a 30-min background interval that keeps the localStorage weather cache
 * warm even when the drawer is never opened.  This means the very first time the
 * user taps the weather capsule after a long idle period they still see
 * near-current data instantly instead of a cold-start spinner.
 *
 * The interval is intentionally skipped if the drawer is already open — the
 * in-drawer 5-min timer handles freshness while the user is looking at it.
 */
function _wdStartBgRefresh() {
    clearInterval(_wdBgRefreshInterval);
    _wdBgRefreshInterval = setInterval(() => {
        // Skip if drawer is currently open — its own interval handles freshness
        const overlay = document.getElementById('weatherDrawerOverlay');
        if (overlay && !overlay.classList.contains('hidden')) return;

        // Resolve best-available coordinates
        let lat = userLat, lon = userLon;
        if (cachedUserCoords) { lat = cachedUserCoords.lat; lon = cachedUserCoords.lon; }
        if (!lat || !lon) return;

        // Bypass in-session mem cache to force a live API call
        const key = `${parseFloat(lat).toFixed(3)},${parseFloat(lon).toFixed(3)}`;
        _wdDataCache.delete(key);
        // Fire-and-forget — _fetchWeatherDrawerData saves result to LS automatically
        _fetchWeatherDrawerData(lat, lon).catch(() => {});
    }, _WD_BG_INTERVAL);
}

// _fetchWeatherDrawerForecast is no longer needed — hourly data is embedded
// in the _fetchWeatherDrawerData response and rendered directly in _renderWeatherDrawer.

// ── Currency Conversion ───────────────────────────────────────────────────────
// Ambient rate display in a dedicated currency capsule + drawer on the map screen.
// Rates are fetched from frankfurter.app (free, no API key, CORS-enabled, ECB-backed).
// The home currency is set inline in the currency drawer and persisted in localStorage.
// Rate cache has a 24-hour TTL — ECB updates daily.

const _FX_LS_KEY        = 'compass_home_currency';
const _FX_CACHE_LS_KEY  = 'compass_fx_cache';
const _FX_CACHE_TTL     = 24 * 60 * 60 * 1000; // 24 h
// Persists converter FROM / TO / last entered amount across drawer sessions
const _CD_FROM_LS_KEY   = 'compass_cd_from';
const _CD_TO_LS_KEY     = 'compass_cd_to';
const _CD_AMOUNT_LS_KEY = 'compass_cd_amount';

let _homeCurrency = localStorage.getItem(_FX_LS_KEY) || 'USD';

// ISO 3166-1 alpha-2 country code → ISO 4217 currency code
const _COUNTRY_CURRENCY_MAP = {
    // Eurozone
    AD:'EUR', AT:'EUR', BE:'EUR', CY:'EUR', EE:'EUR', FI:'EUR', FR:'EUR', DE:'EUR',
    GR:'EUR', IE:'EUR', IT:'EUR', LV:'EUR', LT:'EUR', LU:'EUR', MT:'EUR', MC:'EUR',
    ME:'EUR', NL:'EUR', PT:'EUR', SM:'EUR', SK:'EUR', SI:'EUR', ES:'EUR', VA:'EUR',
    // Major currencies
    AU:'AUD', CA:'CAD', CN:'CNY', DK:'DKK', HK:'HKD', HU:'HUF', IN:'INR', ID:'IDR',
    IL:'ILS', JP:'JPY', KR:'KRW', MY:'MYR', MX:'MXN', NZ:'NZD', NO:'NOK', PH:'PHP',
    PL:'PLN', QA:'QAR', RO:'RON', RU:'RUB', SA:'SAR', SG:'SGD', ZA:'ZAR', SE:'SEK',
    CH:'CHF', TW:'TWD', TH:'THB', TR:'TRY', GB:'GBP', US:'USD', AE:'AED', VN:'VND',
    // Extended travel destinations
    AR:'ARS', BD:'BDT', BG:'BGN', BR:'BRL', CL:'CLP', CO:'COP', CZ:'CZK', EG:'EGP',
    GE:'GEL', GH:'GHS', IS:'ISK', JO:'JOD', KZ:'KZT', KE:'KES', KW:'KWD', MA:'MAD',
    MV:'MVR', MN:'MNT', MM:'MMK', NP:'NPR', NG:'NGN', PK:'PKR', RS:'RSD', LK:'LKR',
    UA:'UAH', UZ:'UZS', TN:'TND', TZ:'TZS', UG:'UGX', AM:'AMD', AZ:'AZN', BA:'BAM',
    BH:'BHD', HR:'HRK', KH:'KHR', LA:'LAK', MK:'MKD', OM:'OMR', AL:'ALL', ET:'ETB',
};

// ISO 3166-1 alpha-2 country code → full English country name
const _ISO_COUNTRY_NAMES = {
    AD:'Andorra',         AE:'UAE',              AL:'Albania',         AM:'Armenia',
    AR:'Argentina',       AT:'Austria',          AU:'Australia',       AZ:'Azerbaijan',
    BA:'Bosnia',          BD:'Bangladesh',        BE:'Belgium',         BG:'Bulgaria',
    BH:'Bahrain',         BR:'Brazil',            CA:'Canada',          CH:'Switzerland',
    CL:'Chile',           CN:'China',             CO:'Colombia',        CY:'Cyprus',
    CZ:'Czech Republic',  DE:'Germany',           DK:'Denmark',         EE:'Estonia',
    EG:'Egypt',           ES:'Spain',             ET:'Ethiopia',        FI:'Finland',
    FR:'France',          GB:'United Kingdom',    GE:'Georgia',         GH:'Ghana',
    GR:'Greece',          HK:'Hong Kong',         HR:'Croatia',         HU:'Hungary',
    ID:'Indonesia',       IE:'Ireland',           IL:'Israel',          IN:'India',
    IS:'Iceland',         IT:'Italy',             JO:'Jordan',          JP:'Japan',
    KE:'Kenya',           KH:'Cambodia',          KR:'South Korea',     KW:'Kuwait',
    KZ:'Kazakhstan',      LA:'Laos',              LK:'Sri Lanka',       LT:'Lithuania',
    LU:'Luxembourg',      LV:'Latvia',            MA:'Morocco',         MC:'Monaco',
    ME:'Montenegro',      MK:'North Macedonia',   MM:'Myanmar',         MN:'Mongolia',
    MT:'Malta',           MV:'Maldives',          MX:'Mexico',          MY:'Malaysia',
    NG:'Nigeria',         NL:'Netherlands',        NO:'Norway',          NP:'Nepal',
    NZ:'New Zealand',     OM:'Oman',              PH:'Philippines',     PK:'Pakistan',
    PL:'Poland',          PT:'Portugal',           QA:'Qatar',           RO:'Romania',
    RS:'Serbia',          RU:'Russia',             SA:'Saudi Arabia',    SE:'Sweden',
    SG:'Singapore',       SI:'Slovenia',           SK:'Slovakia',        SM:'San Marino',
    TH:'Thailand',        TN:'Tunisia',            TR:'Turkey',          TW:'Taiwan',
    TZ:'Tanzania',        UA:'Ukraine',            UG:'Uganda',          US:'United States',
    UZ:'Uzbekistan',      VA:'Vatican',            VN:'Vietnam',         ZA:'South Africa',
};

// Currency symbols for display
const _CURRENCY_SYMBOLS = {
    AED:'د.إ', ALL:'L',   AMD:'֏',   ARS:'$',   AUD:'A$',  AZN:'₼',  BAM:'KM', BDT:'৳',
    BGN:'лв',  BHD:'BD',  BRL:'R$',  CAD:'C$',  CHF:'Fr',  CLP:'$',  CNY:'¥',  COP:'$',
    CZK:'Kč',  DKK:'kr',  EGP:'£',   ETB:'Br',  EUR:'€',   GBP:'£',  GEL:'₾',  GHS:'₵',
    HKD:'HK$', HRK:'kn',  HUF:'Ft',  IDR:'Rp',  ILS:'₪',   INR:'₹',  ISK:'kr', JOD:'JD',
    JPY:'¥',   KES:'KSh', KHR:'៛',   KRW:'₩',   KWD:'KD',  KZT:'₸',  LAK:'₭',  LKR:'Rs',
    MAD:'د.م', MKD:'ден', MMK:'K',   MNT:'₮',   MVR:'Rf',  MXN:'$',  MYR:'RM', NGN:'₦',
    NOK:'kr',  NPR:'Rs',  NZD:'NZ$', OMR:'﷼',   PHP:'₱',   PKR:'Rs', PLN:'zł', QAR:'﷼',
    RON:'lei', RSD:'din', RUB:'₽',   SAR:'﷼',   SEK:'kr',  SGD:'S$', THB:'฿',  TND:'د.ت',
    TRY:'₺',   TWD:'NT$', TZS:'TSh', UAH:'₴',   UGX:'USh', USD:'$',  UZS:'сўм',VND:'₫',
    ZAR:'R',   AMB:'֏',   BAM:'KM',
};

// Currency full names (for the Settings selector)
const _CURRENCY_NAMES = {
    AED:'UAE Dirham',          ALL:'Albanian Lek',       AMD:'Armenian Dram',
    ARS:'Argentine Peso',      AUD:'Australian Dollar',  AZN:'Azerbaijani Manat',
    BAM:'Bosnia Mark',         BDT:'Bangladeshi Taka',   BGN:'Bulgarian Lev',
    BHD:'Bahraini Dinar',      BRL:'Brazilian Real',     CAD:'Canadian Dollar',
    CHF:'Swiss Franc',         CLP:'Chilean Peso',       CNY:'Chinese Yuan',
    COP:'Colombian Peso',      CZK:'Czech Koruna',       DKK:'Danish Krone',
    EGP:'Egyptian Pound',      ETB:'Ethiopian Birr',     EUR:'Euro',
    GBP:'British Pound',       GEL:'Georgian Lari',      GHS:'Ghanaian Cedi',
    HKD:'Hong Kong Dollar',    HRK:'Croatian Kuna',      HUF:'Hungarian Forint',
    IDR:'Indonesian Rupiah',   ILS:'Israeli Shekel',     INR:'Indian Rupee',
    ISK:'Icelandic Króna',     JOD:'Jordanian Dinar',    JPY:'Japanese Yen',
    KES:'Kenyan Shilling',     KHR:'Cambodian Riel',     KRW:'South Korean Won',
    KWD:'Kuwaiti Dinar',       KZT:'Kazakhstani Tenge',  LAK:'Lao Kip',
    LKR:'Sri Lankan Rupee',    MAD:'Moroccan Dirham',    MKD:'Macedonian Denar',
    MMK:'Myanmar Kyat',        MNT:'Mongolian Tögrög',   MVR:'Maldivian Rufiyaa',
    MXN:'Mexican Peso',        MYR:'Malaysian Ringgit',  NGN:'Nigerian Naira',
    NOK:'Norwegian Krone',     NPR:'Nepalese Rupee',     NZD:'New Zealand Dollar',
    OMR:'Omani Rial',          PHP:'Philippine Peso',    PKR:'Pakistani Rupee',
    PLN:'Polish Złoty',        QAR:'Qatari Riyal',       RON:'Romanian Leu',
    RSD:'Serbian Dinar',       RUB:'Russian Ruble',      SAR:'Saudi Riyal',
    SEK:'Swedish Krona',       SGD:'Singapore Dollar',   THB:'Thai Baht',
    TND:'Tunisian Dinar',      TRY:'Turkish Lira',       TWD:'Taiwan Dollar',
    TZS:'Tanzanian Shilling',  UAH:'Ukrainian Hryvnia',  UGX:'Ugandan Shilling',
    USD:'US Dollar',           UZS:'Uzbekistani Som',    VND:'Vietnamese Dong',
    ZAR:'South African Rand',
};

// In-memory + localStorage FX rate cache (24 h TTL)
// Shape: { "EUR→INR": { rate: 92.3, fetchedAt: 1719000000000 }, ... }
let _fxRateCache = (() => {
    try { return JSON.parse(localStorage.getItem(_FX_CACHE_LS_KEY)) || {}; }
    catch (_) { return {}; }
})();

/**
 * Fetch the exchange rate  1 fromCur → X toCur.
 * Returns a number, or null on failure. Results are cached 24 h.
 *
 * API: fawazahmed0/exchange-api (open-source, no key, CORS-enabled, daily ECB+IMF data).
 *   Primary:  https://latest.currency-api.pages.dev  (Cloudflare Pages)
 *   Fallback: https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest
 * Both are in sw.js NETWORK_ONLY_HOSTS so the Service Worker never stale-caches them.
 */
async function _fetchFXRate(fromCur, toCur) {
    if (!fromCur || !toCur || fromCur === toCur) return 1;
    const cacheKey = `${fromCur}→${toCur}`;
    const hit = _fxRateCache[cacheKey];
    if (hit && (Date.now() - hit.fetchedAt) < _FX_CACHE_TTL) return hit.rate;

    const from = fromCur.toLowerCase();
    const to   = toCur.toLowerCase();

    const urls = [
        `https://latest.currency-api.pages.dev/v1/currencies/${from}.json`,
        `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/${from}.json`,
    ];

    for (const url of urls) {
        try {
            const resp = await fetch(url);
            if (!resp.ok) continue;
            const json = await resp.json();
            const rate = json[from]?.[to];
            if (rate == null) continue;

            _fxRateCache[cacheKey] = { rate, fetchedAt: Date.now(), date: json.date || null };   // UX-D-15: keep the rate date
            try { localStorage.setItem(_FX_CACHE_LS_KEY, JSON.stringify(_fxRateCache)); } catch (_) {}
            delete _fxStaleKeys[cacheKey];
            return rate;
        } catch (_) {
            // try next URL
        }
    }

    // UX-D-16 (batch 10, 18 Dec 2026): offline → use the last cached rate of any age, flagged.
    // Before: after 24 h nothing was used even though a rate was cached.
    if (hit && hit.rate != null) { _fxStaleKeys[cacheKey] = true; return hit.rate; }
    return null;
}
/** Pairs whose shown rate is an old cached one used because the network failed (UX-D-16). */
const _fxStaleKeys = {};

/**
 * Format a rate number to a readable string based on its magnitude.
 */
function _fmtFXRate(r) {
    if (r >= 100) return r.toLocaleString(undefined, { maximumFractionDigits: 0 });
    if (r >= 10)  return r.toLocaleString(undefined, { maximumFractionDigits: 1 });
    if (r >= 1)   return r.toLocaleString(undefined, { maximumFractionDigits: 2 });
    if (r >= 0.01) return r.toLocaleString(undefined, { maximumFractionDigits: 3 });
    return r.toLocaleString(undefined, { maximumFractionDigits: 4 });
}

// Tracks the most recently resolved country code from the weather fetch,
// so the currency drawer can populate instantly when opened.
let _currencyCurrentCountryCode = null;
let _currencyCurrentCityLabel   = null; // e.g. "Paris, FR"

// ── Currency Drawer (open / close) ────────────────────────────────────────────

/**
 * Resolves the ISO 3166-1 alpha-2 country code for a given city name.
 *
 * Resolution order (fastest → slowest):
 *  1. weatherCache  – any cached entry for a spot in that city (instant, no network)
 *  2. fetchWeatherForCoords – OWM call on the first spot with valid coords (populates cache)
 *  3. Nominatim addressdetails search – last-resort geocode when no spots have coords
 *
 * @param   {string}          cityName  – e.g. "Paris", "Tokyo"
 * @returns {Promise<string|null>}       ISO country code (e.g. "FR") or null
 */
async function _resolveCityCountry(cityName) {
    if (!cityName) return null;

    // ── 1. Find first spot in that city with valid coordinates ────────────────
    const spot = (typeof travelSpots !== 'undefined' ? travelSpots : []).find(s => {
        if (s.city !== cityName) return false;
        const lat = parseFloat(s.latitude);
        const lon = parseFloat(s.longitude);
        return !isNaN(lat) && lat !== 0 && !isNaN(lon) && lon !== 0;
    });

    if (spot) {
        const lat = parseFloat(spot.latitude);
        const lon = parseFloat(spot.longitude);

        // Check weatherCache instantly (same ~10 km cell key as fetchWeatherForCoords)
        const key = _wxCellKey(lat, lon);
        const hit = weatherCache.get(key);
        if (hit && hit.country) return hit.country;

        // Not cached — fetch weather (also populates cache for the map capsule)
        try {
            const w = await fetchWeatherForCoords(lat, lon);
            if (w && w.country) return w.country;
        } catch (_) {}
    }

    // ── 2. Nominatim geocode fallback (city name → country_code) ──────────────
    try {
        const resp = await fetch(
            `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(cityName)}&format=json&limit=1&addressdetails=1`,
            { headers: { 'User-Agent': 'Save2Go/5.0 (outsidekashyap@gmail.com)' } }
        );
        if (resp.ok) {
            const hits = await resp.json();
            if (hits[0]?.address?.country_code) {
                return hits[0].address.country_code.toUpperCase();
            }
        }
    } catch (_) {}

    return null;
}

// UX-D-15 (batch 54, 24 Dec 2026): request sequence numbers for the currency sheet.
// Before: a slow place lookup (or a slow rate) from an earlier render could land after a newer one, e.g. open the sheet
// for Paris, then show Tokyo → the late Paris lookup rewrote the header to "France — Euro" over a JPY converter.
// Now: every render takes a number; async results that come back after a newer render are ignored.
let _cdPopSeq = 0;

function openCurrencyDrawer() {
    if (window.s2gMetrics) s2gMetrics.count('open_currency');   // UX-0-26 review (batch 61, 24 Dec 2026): which tools people open
    const overlay = document.getElementById('currencyDrawerOverlay');
    const sheet   = document.getElementById('currencyDrawerSheet');
    if (!overlay || !sheet) return;

    const _pt = getPlaceTarget();

    _setFabsVisible(false);

    // Hide bottom nav so the drawer gets the full bottom screen space
    const _cdNav = document.getElementById('masterGlobalNavigationBarDeck');
    if (_cdNav) _cdNav.style.display = 'none';

    // Reset the "don't show" toggle to OFF each time the drawer opens
    _setCurrencyHideToggle(false);

    overlay.classList.remove('hidden');
    _s2gSheetA11y(sheet, true);   // UX-D-13 (batch 10)
    requestAnimationFrame(() => {
        requestAnimationFrame(() => {
            sheet.style.transform  = 'translateY(0)';
            sheet.style.transition = 'transform 0.32s cubic-bezier(0.32,0.72,0,1)';
        });
    });

    initHomeCurrency();

    // ── Same place rule as weather (getPlaceTarget) ──────────────────────────
    const _cdSrc = document.getElementById('cdPlaceSource');
    if (_cdSrc) _cdSrc.textContent = _s2gPlaceSourceText(_pt);
    _s2gSyncUseLocation(_cdSrc && _cdSrc.closest('.v6-place'), _pt, closeCurrencyDrawer);
    if (!_pt || _pt.source === 'gps') {
        const cc = _currencyCurrentCountryCode;
        _populateCurrencyDrawerContent(cc || null, _currencyCurrentCityLabel || 'Near you');
        const _gpsSeq = _cdPopSeq;   // UX-D-15 (batch 54)
        if (!cc && _pt) {
            fetchWeatherForCoords(_pt.lat, _pt.lon).then(w => {
                if (_gpsSeq !== _cdPopSeq) return;   // a newer render happened: this answer is stale
                if (w && w.country) { _currencyCurrentCountryCode = w.country; _populateCurrencyDrawerContent(w.country, w.city || 'Near you'); }
            });
        }
        return;
    }
    const cityName = _pt.city;
    _currencyCurrentCityLabel = cityName;

    // Show loading skeleton immediately, then fill in once the country resolves
    _populateCurrencyDrawerContent(null, cityName);
    const _citySeq = _cdPopSeq;   // UX-D-15 (batch 54)
    _resolveCityCountry(cityName).then(countryCode => {
        if (_citySeq !== _cdPopSeq) return;   // a newer render (another place) happened: ignore this late lookup
        _currencyCurrentCountryCode = countryCode || null;
        // Only re-render if the drawer is still open (user may have closed it during lookup)
        const o = document.getElementById('currencyDrawerOverlay');
        if (o && !o.classList.contains('hidden')) {
            _populateCurrencyDrawerContent(countryCode, cityName);
        }
    });
}

function closeCurrencyDrawer() {
    const overlay = document.getElementById('currencyDrawerOverlay');
    const sheet   = document.getElementById('currencyDrawerSheet');
    if (!sheet) return;

    // If user toggled "Don't show on map" — persist and hide the capsule
    const toggle = document.getElementById('cdHideCapsuleToggle');
    if (toggle && toggle.dataset.active === 'true') {
        localStorage.setItem('compass_show_currency_capsule', 'false');
        const capsule = document.getElementById('mapCurrencyWidget');
        if (capsule) capsule.style.display = 'none';
        // Sync settings toggle to OFF
        _syncSettingsCurrencyToggle(false);
    }

    // Close the converter currency picker panel if open
    closeConverterCurrencyPicker();

    // Hide overlay immediately — removes blur/dim at the moment of close
    if (overlay) overlay.classList.add('hidden');
    sheet.style.transition = 'transform 0.28s cubic-bezier(0.32,0.72,0,1)';
    sheet.style.transform  = 'translateY(100%)';
    _s2gSheetA11y(sheet, false);   // UX-D-13 (batch 10)
    // Post-animation cleanup only (nav + FAB restore)
    setTimeout(() => {
        const _cdNav = document.getElementById('masterGlobalNavigationBarDeck');
        if (_cdNav) _cdNav.style.display = '';
        _updateFabVisibility();
    }, 300);
}

// ── Currency Drawer content ────────────────────────────────────────────────────

async function _populateCurrencyDrawerContent(countryCode, cityLabel) {
    const _seq = ++_cdPopSeq;   // UX-D-15 (batch 54): newest render wins
    const locationEl = document.getElementById('cdLocation');
    const labelEl    = document.getElementById('cdLocalCurrencyLabel');
    // Show country name (+ local currency) once resolved; city name during async load
    if (locationEl) {
        const countryName = countryCode ? (_ISO_COUNTRY_NAMES[countryCode] || countryCode) : null;
        if (countryName) {
            // Derive the country's local currency name for the secondary label
            const locCode = _COUNTRY_CURRENCY_MAP[countryCode] || '';
            const locName = locCode ? (_CURRENCY_NAMES[locCode] || locCode) : '';
            locationEl.innerHTML = locName
                ? `${countryName}<span class="font-normal text-[13px] text-slate-500 ml-2">— ${locName}</span>`
                : countryName;
        } else {
            locationEl.textContent = cityLabel || 'Your Location';
        }
    }

    const loadingEl      = document.getElementById('cdLoading');
    const rateBlock      = document.getElementById('cdRateBlock');
    const zoneBlock      = document.getElementById('cdHomeCurrencyZone');
    const errorBlock     = document.getElementById('cdError');
    const converterBlock = document.getElementById('cdConverterBlock');
    if (loadingEl)      loadingEl.classList.remove('hidden');
    if (rateBlock)      rateBlock.classList.add('hidden');
    if (zoneBlock)      zoneBlock.classList.add('hidden');   // always hidden — no zone concept
    if (errorBlock)     errorBlock.classList.add('hidden');
    if (converterBlock) converterBlock.classList.add('hidden');

    // ── Determine FROM and TO currencies ────────────────────────────────────
    // Priority (highest → lowest):
    //   1. User's persisted selection (localStorage) — always wins once set
    //   2. Location-derived currency (localCur) — only used as a first-visit hint
    //   3. First-launch defaults: EUR → INR
    //
    // localCur must NEVER override a persisted choice.  The previous ordering
    // (localCur first) was what caused the drawer to revert on reopen.
    const localCur = _COUNTRY_CURRENCY_MAP[(countryCode || '').toUpperCase()] || null;
    _cdLocalCur = localCur;                       // UX-D-15: for the "Convert to <local>" chip
    _cdCountryKnown = !!countryCode;

    const fromCur = localStorage.getItem(_CD_FROM_LS_KEY) || 'EUR';
    const toCur   = localStorage.getItem(_CD_TO_LS_KEY)   // 1st: user's saved choice
        || localCur                                        // 2nd: city's local currency
        || (fromCur !== 'INR' ? 'INR' : 'USD');            // 3rd: first-launch default (EUR→INR)

    // Update the "local currency" label
    const localName   = _CURRENCY_NAMES[toCur]  || toCur;
    const localSymbol = _CURRENCY_SYMBOLS[toCur] || toCur;
    if (labelEl) labelEl.textContent = `To ${localName} (${toCur})`;


    // ── Same currency on both sides → rate is 1 ──────────────────────────────
    if (fromCur === toCur) {
        if (loadingEl) loadingEl.classList.add('hidden');
        _initCurrencyConverter(fromCur, toCur, 1);
        _updateCurrencyCapsuleText(fromCur, toCur, 1, null);
        return;
    }

    // ── Fetch rate and initialise converter ──────────────────────────────────
    const rate = await _fetchFXRate(fromCur, toCur);
    if (_seq !== _cdPopSeq) return;   // UX-D-15 (batch 54): a newer render owns the sheet now
    if (loadingEl) loadingEl.classList.add('hidden');

    if (rate == null) {
        // UX-D-16 (batch 10): keep the converter usable (amount, pickers) and explain with Try again.
        // Before: the whole converter was hidden behind "Rate for EUR → JPY unavailable".
        _initCurrencyConverter(fromCur, toCur, null);
        _cdShowRateError(fromCur, toCur);
        _updateCurrencyCapsuleText(null, null, null, null);
        return;
    }

    // Initialise the converter — it owns the Live Rate block + capsule text from here on
    _initCurrencyConverter(fromCur, toCur, rate);
}

// ── Currency capsule updater ──────────────────────────────────────────────────

/**
 * Updates the two ticker spans in mapCurrencyWidget and toggles the marquee
 * animation on/off.  Called from notifyWeatherCountryForCurrency and from
 * the converter when rate/direction/amount changes.
 *
 * @param {string}      fromCur – FROM currency code (e.g. "USD")
 * @param {string}      toCur   – TO currency code   (e.g. "INR")
 * @param {number|null} rate    – FROM→TO rate; null clears to "Exchange"
 * @param {number|null} amount  – the amount typed by the user; falls back to 1
 */
function _updateCurrencyCapsuleText(fromCur, toCur, rate, amount) {
    const ticker = document.getElementById('mapCurrencyTicker');
    const spanA  = document.getElementById('mapCurrencyRateA');
    const spanB  = document.getElementById('mapCurrencyRateB');
    if (!ticker || !spanA || !spanB) return;

    // The pill is a glanceable rate, not a mirror of the converter: always
    // "1 <stronger currency> = N <weaker>", whatever amount/direction was typed.
    let text;
    if (fromCur && toCur && rate != null && isFinite(rate) && rate > 0) {
        let a = fromCur, b = toCur, r = rate;
        if (r < 1) { a = toCur; b = fromCur; r = 1 / rate; }
        const aSym = _CURRENCY_SYMBOLS[a] || a;
        const bSym = _CURRENCY_SYMBOLS[b] || b;
        text = `${aSym}1 = ${bSym}${typeof _fmtFXRate === 'function' ? _fmtFXRate(r) : _fmtAmount(r)}`;  // same rounding as the sheet
    } else {
        text = 'Exchange';
    }

    spanA.textContent = text;
    spanB.textContent = text;

    if (text !== 'Exchange') {
        ticker.classList.add('currency-ticker-anim');
    } else {
        ticker.classList.remove('currency-ticker-anim');
    }
}

async function _updateCurrencyCapsule(countryCode, rate, sameZone) {
    // sameZone argument is ignored — there is no home-currency zone concept.
    // Always defer to the active converter state if available.
    if (_cdFromCur && _cdToCur && _cdCurrentRate != null) {
        const persistedAmt = parseFloat(localStorage.getItem(_CD_AMOUNT_LS_KEY));
        _updateCurrencyCapsuleText(
            _cdFromCur, _cdToCur, _cdCurrentRate,
            (!isNaN(persistedAmt) && persistedAmt > 0) ? persistedAmt : null
        );
        return;
    }

    // No converter state yet this session — use the pair the user last chose in
    // the Currency sheet so the pill and the sheet always show the same currencies
    const savedFrom = localStorage.getItem(_CD_FROM_LS_KEY);
    const savedTo   = localStorage.getItem(_CD_TO_LS_KEY);
    if (savedFrom && savedTo && savedFrom !== savedTo) {
        const r2 = await _fetchFXRate(savedFrom, savedTo);
        _updateCurrencyCapsuleText(savedFrom, savedTo, r2, null);
        return;
    }

    // Nothing chosen yet — infer from country
    const localCur = _COUNTRY_CURRENCY_MAP[(countryCode || '').toUpperCase()] || null;
    _cdLocalCur = localCur;                       // UX-D-15: for the "Convert to <local>" chip
    _cdCountryKnown = !!countryCode;
    const homeCur  = _homeCurrency;
    if (!localCur) {
        _updateCurrencyCapsuleText(null, null, null, null);
        return;
    }

    let r = rate;
    if (r == null) {
        _updateCurrencyCapsuleText(homeCur, localCur, null, null); // "Exchange" while loading
        r = await _fetchFXRate(homeCur, localCur);
    }
    _updateCurrencyCapsuleText(homeCur, localCur, r, null);
}

/**
 * Called by map.js after weather data resolves with a country code.
 * Persists the country so the drawer can open without waiting for GPS.
 */
function notifyWeatherCountryForCurrency(countryCode, cityLabel) {
    if (!countryCode) return;
    _currencyCurrentCountryCode = countryCode;
    _currencyCurrentCityLabel   = cityLabel || countryCode;
    _updateCurrencyCapsule(countryCode, null, false);
}

/** Load the persisted home currency code at startup. */
function initHomeCurrency() {
    _homeCurrency = localStorage.getItem(_FX_LS_KEY) || 'USD';
}

// ── Converter currency picker (inline, shared for FROM and TO) ────────────────

/** Which side the inline picker is currently open for: 'from' | 'to' | null */
let _cdPickerSide = null;
let _cdPickerOpen = false;

/**
 * Opens the inline cdPickerPanel to let the user choose a currency for
 * side 'from' (home) or side 'to' (local).
 */
function openConverterCurrencyPicker(side) {
    if (window.s2gMetrics) s2gMetrics.count('cd_picker_opens');   // UX-D-15 Measure (batch 55)
    _cdPickerSide = side;
    _cdPickerOpen = true;
    const panel  = document.getElementById('cdPickerPanel');
    const title  = document.getElementById('cdPickerPanelTitle');
    const search = document.getElementById('cdPickerSearch');
    if (!panel) return;

    if (title) title.textContent = side === 'from' ? 'Your currency' : 'Convert to';   // UX-D-17: sentence case, names the job · UX-D-15 (batch 59): was "You pay in"

    panel.classList.remove('hidden');
    panel.style.maxHeight  = '0px';
    panel.style.opacity    = '0';
    panel.style.transition = 'none';
    requestAnimationFrame(() => requestAnimationFrame(() => {
        panel.style.transition = 'max-height 0.22s ease, opacity 0.18s ease';
        panel.style.maxHeight  = '340px';
        panel.style.opacity    = '1';
    }));

    _renderConverterCurrencyList('');
    if (search) {
        search.value = '';
        setTimeout(() => search.focus(), 80);
    }
    // Scroll the converter block into view so the picker is visible
    setTimeout(() => {
        const block = document.getElementById('cdConverterBlock');
        if (block) block.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 120);
}

/** Closes the inline currency picker panel. */
function closeConverterCurrencyPicker() {
    if (!_cdPickerOpen) return;
    _cdPickerOpen = false;
    _cdPickerSide = null;
    const panel = document.getElementById('cdPickerPanel');
    if (panel) {
        panel.style.transition = 'max-height 0.18s ease, opacity 0.15s ease';
        panel.style.maxHeight  = '0px';
        panel.style.opacity    = '0';
        setTimeout(() => panel.classList.add('hidden'), 200);
    }
}

/** Called by the picker search input's oninput. */
function filterConverterCurrencyList(query) {
    _renderConverterCurrencyList(query);
}

/**
 * Renders the currency list for the inline picker.
 * Highlights the currency already selected on the active side.
 * Sort: exact code → name starts → code starts → name contains.
 */
function _renderConverterCurrencyList(query) {
    const list = document.getElementById('cdPickerList');
    if (!list) return;

    const q = (query || '').trim().toLowerCase();
    const allEntries = Object.entries(_CURRENCY_NAMES).sort((a, b) => a[1].localeCompare(b[1]));

    let displayed;
    let suggestedCount = 0;
    if (!q) {
        // UX-D-17 (17 Dec 2026): the likely picks first — this place's currency, the two in use,
        // and recently chosen ones — then the full A–Z list. Before: A–Z only (170+ rows).
        const local = _COUNTRY_CURRENCY_MAP[String(_currencyCurrentCountryCode || '').toUpperCase()] || null;
        let recent = []; try { recent = JSON.parse(localStorage.getItem('s2g_cur_recent') || '[]'); } catch (_) {}
        const picks = [local, _cdFromCur, _cdToCur, ...recent].filter((c, i, a) => c && _CURRENCY_NAMES[c] && a.indexOf(c) === i).slice(0, 5);
        const top = picks.map(c => [c, _CURRENCY_NAMES[c]]);
        suggestedCount = top.length;
        displayed = [...top, ...allEntries.filter(([c]) => !picks.includes(c))];
    } else {
        const exactCode    = allEntries.filter(([c])    => c.toLowerCase() === q);
        const nameStarts   = allEntries.filter(([c, n]) => n.toLowerCase().startsWith(q)  && c.toLowerCase() !== q);
        const codeStarts   = allEntries.filter(([c, n]) => c.toLowerCase().startsWith(q)  && !n.toLowerCase().startsWith(q) && c.toLowerCase() !== q);
        const nameContains = allEntries.filter(([c, n]) => n.toLowerCase().includes(q)    && !n.toLowerCase().startsWith(q) && c.toLowerCase() !== q);
        displayed = [...exactCode, ...nameStarts, ...codeStarts, ...nameContains];
    }

    if (displayed.length === 0) {
        list.innerHTML = `<div class="px-4 py-6 text-center text-[11px] text-slate-600 italic">No currencies found</div>`;
        return;
    }

    const activeCur = _cdPickerSide === 'from' ? _cdFromCur : _cdToCur;

    list.innerHTML = displayed.map(([code, name], idx) => {
        const head = (suggestedCount && idx === 0) ? '<div class="v6-cur-sec">Suggested</div>'
                   : (suggestedCount && idx === suggestedCount) ? '<div class="v6-cur-sec">All currencies</div>' : '';
        const sym        = _CURRENCY_SYMBOLS[code] || code;
        const isSelected = code === activeCur;
        const borderTop  = idx > 0 ? 'border-t border-slate-800/50' : '';
        const bgClass    = isSelected ? 'bg-emerald-500/8' : '';
        return (
            head + `<button onclick="selectConverterCurrency('${code}')"` +
            ` class="w-full flex items-center gap-3 px-4 py-3 text-left ${bgClass} ${borderTop}` +
            ` active:bg-slate-800/60 transition-colors"` +
            ` style="-webkit-tap-highlight-color:transparent;">` +
                `<span class="shrink-0 w-8 h-8 rounded-lg ` +
                    `${isSelected ? 'bg-emerald-500/20 border border-emerald-500/30 text-emerald-300' : 'bg-slate-800 border border-slate-700/50 text-slate-400'}` +
                    ` flex items-center justify-center text-[11px] font-black leading-none">${sym}</span>` +
                `<div class="flex-1 min-w-0">` +
                    `<div class="text-[11.5px] font-bold ${isSelected ? 'text-emerald-200' : 'text-slate-300'} leading-tight truncate">${name}</div>` +
                    `<div class="text-[9.5px] ${isSelected ? 'text-emerald-500' : 'text-slate-600'} font-black leading-tight mt-0.5 tracking-wider">${code}</div>` +
                `</div>` +
                (isSelected
                    ? `<i class="fa-solid fa-circle-check text-emerald-400 text-[13px] shrink-0"></i>`
                    : `<i class="fa-solid fa-chevron-right text-slate-700 text-[9px] shrink-0"></i>`) +
            `</button>`
        );
    }).join('');

    if (!q) {
        requestAnimationFrame(() => {
            const selected = list.querySelector('button:has(.fa-circle-check)');
            if (selected) selected.scrollIntoView({ block: 'nearest' });
        });
    }
}

/**
 * Called when the user taps a currency row in the inline picker.
 * Persists the chosen FROM/TO and refreshes the rate.
 */
function selectConverterCurrency(code) {
    try {   // UX-D-17: remember recent picks for the "Suggested" group
        const r = JSON.parse(localStorage.getItem('s2g_cur_recent') || '[]').filter(c => c !== code);
        r.unshift(code); localStorage.setItem('s2g_cur_recent', JSON.stringify(r.slice(0, 4)));
    } catch (_) {}
    if (_cdPickerSide === 'from') {
        _cdFromCur    = code;
        _homeCurrency = code;
        try {
            localStorage.setItem(_FX_LS_KEY,      code);
            localStorage.setItem(_CD_FROM_LS_KEY, code);
        } catch (_) {}
    } else {
        _cdToCur = code;
        try { localStorage.setItem(_CD_TO_LS_KEY, code); } catch (_) {}
        // Immediately update the "To …" subtitle so it reflects the new selection
        // without needing to close and reopen the drawer.
        const labelEl = document.getElementById('cdLocalCurrencyLabel');
        if (labelEl) labelEl.textContent = `To ${_CURRENCY_NAMES[code] || code} (${code})`;
    }
    // UX-D-16 (batch 10): keep the rate cache (entries are per pair and expire after 24 h);
    // wiping it on every pick removed the offline fallback. Before: _fxRateCache = {} + removeItem.

    _updateConverterRowUI(_cdPickerSide, code);
    closeConverterCurrencyPicker();
    _refreshConverterRate();
}

/** Keeps the FROM/TO row symbol + code labels in sync. */
function _updateConverterRowUI(side, code) {
    const sym = _CURRENCY_SYMBOLS[code] || code;
    if (side === 'from') {
        const symEl  = document.getElementById('cdConvFromSymbol');
        const codeEl = document.getElementById('cdConvFromCode');
        if (symEl) {
            symEl.textContent = sym;
            symEl.className   = 'w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-[13px] font-black text-emerald-300';
        }
        if (codeEl) codeEl.textContent = code;
    } else {
        const symEl  = document.getElementById('cdConvToSymbol');
        const codeEl = document.getElementById('cdConvToCode');
        if (symEl) {
            symEl.textContent = sym;
            symEl.className   = 'w-8 h-8 rounded-lg bg-slate-800 border border-slate-700/40 flex items-center justify-center text-[13px] font-black text-slate-400';
        }
        if (codeEl) codeEl.textContent = code;
    }
}

/** Legacy stubs — keep so any stale references don't throw. */
function toggleCurrencyPicker()   {}
function saveHomeCurrency()       {}
function selectCurrencyFromPicker(code) { selectConverterCurrency(code); }

// ── Converter engine ──────────────────────────────────────────────────────────

/** Converter state */
let _cdFromCur      = null;   // current FROM currency code
let _cdToCur        = null;   // current TO currency code
let _cdCurrentRate  = null;   // FROM→TO rate

/**
 * Formats a converted amount for display in the converter result field.
 * Always shows at least 2 significant decimal places.
 */
/** Plain number for <input type=number> (never locale-formatted — "1,234" is invalid there). */
function _cdInputValue(v) {
    if (!isFinite(v)) return '';
    const dp = v >= 100 ? 0 : v >= 1 ? 2 : 4;
    return String(parseFloat(v.toFixed(dp)));
}
/** A friendly starting amount: ~10 of a strong currency, 1,000 of a weak one. */
function _cdDefaultAmount(rate) {
    if (!rate || !isFinite(rate)) return 10;
    return rate > 20 ? 10 : (rate < 0.05 ? 1000 : 10);
}

// ── UX-D-36 (batch 10, 18 Dec 2026): money is formatted by currency and locale ──────────
// Before: decimals came from the size of the number ("1,500.00" yen, KWD cut to 2 dp), no code,
// and the amount field was type=number so "12,50" was rejected. Now Intl picks the currency's own
// decimals (JPY 0, KWD 3), the ISO code is shown next to the amount, and the parser accepts
// "12,50", "1.234,50", "1,234.50", "€ 20" and says what is wrong otherwise.
const _CD_MAX_AMOUNT = 1e12;
const _CD_AMBIG = { USD: 'US$', CAD: 'CA$', AUD: 'A$', NZD: 'NZ$', SGD: 'S$', HKD: 'HK$', MXN: 'MX$', TWD: 'NT$', JPY: 'JP¥', CNY: 'CN¥' };   // UX-0-20 (batch 52)
function _cdFmtMoney(v, code, opts) {
    opts = opts || {};
    if (!isFinite(v)) return '';
    const base = { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol' };
    if (opts.whole) { base.minimumFractionDigits = 0; base.maximumFractionDigits = 0; }
    try {
        let nf = new Intl.NumberFormat(undefined, base);
        const dp = nf.resolvedOptions().maximumFractionDigits;
        // Very small amounts would round to 0: keep 3 significant digits instead
        if (!opts.whole && v > 0 && v < Math.pow(10, -dp) * 10) {
            nf = new Intl.NumberFormat(undefined, Object.assign({}, base, { maximumSignificantDigits: 3 }));
        }
        // UX-0-20 (batch 52, 24 Dec 2026): a symbol shared by several currencies gets a country prefix when the code
        // isn't shown next to it. Before: USD, CAD and AUD all printed "$12" (JPY and CNY both "¥"). Now: "US$12",
        // "CA$12", "A$12", "JP¥1,200", "CN¥80". opts.codeShown (the converter's "¥16,340 JPY") keeps the plain symbol.
        if (!opts.codeShown && _CD_AMBIG[code]) {
            return nf.formatToParts(v).map(p => p.type === 'currency' && (p.value === '$' || p.value === '¥' || p.value === '￥') ? _CD_AMBIG[code] : p.value).join('');
        }
        return nf.format(v);
    } catch (_) {
        // Currency Intl does not know: plain number + code
        return v.toLocaleString(undefined, { maximumFractionDigits: opts.whole ? 0 : 2 }) + ' ' + code;
    }
}
/** "¥16,340" + muted "JPY" (code skipped when the formatted text already shows it). */
function _cdMoneyHTML(v, code) {
    const txt = _cdFmtMoney(v, code, { codeShown: true });   // UX-0-20 (batch 52): the code follows, so no prefix
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    return txt.indexOf(code) >= 0 ? esc(txt) : `${esc(txt)} <span class="v6-cd-code">${esc(code)}</span>`;
}
/**
 * Parse a typed amount. Returns { value } or { error: 'empty'|'invalid'|'negative'|'tooLarge' }.
 * The last "." or "," is the decimal mark when 1–2 digits follow it (or the whole part is 0);
 * otherwise separators are thousands marks.
 */
function _cdParseAmount(raw) {
    let s = String(raw == null ? '' : raw).replace(/[  ]/g, ' ').trim();
    if (!s) return { error: 'empty' };
    if (/^-?\d+(\.\d+)?e[+-]?\d+$/i.test(s)) {                     // "1e15"
        const v = Number(s);
        if (v < 0) return { error: 'negative' };
        return !isFinite(v) || v > _CD_MAX_AMOUNT ? { error: 'tooLarge' } : { value: v };
    }
    let neg = false;
    s = s.replace(/^[^\d\-.,]+/, '').replace(/[^\d.,]+$/, '');   // "€ 20", "20 EUR", "kr 5"
    if (s.startsWith('-')) { neg = true; s = s.slice(1).replace(/^[^\d.,]+/, ''); }
    s = s.replace(/[\s'’]/g, '');                                   // "1 234", "1'234"
    if (!/^[\d.,]+$/.test(s) || !/\d/.test(s)) return { error: 'invalid' };
    // "12..5", "1.23.4": doubled separators or uneven thousands groups are typos, not numbers (batch 10 test fix)
    if (/[.,]{2,}/.test(s)) return { error: 'invalid' };
    if (!(s.indexOf('.') >= 0 && s.indexOf(',') >= 0) && (s.match(/[.,]/g) || []).length > 1 &&
        !/^\d{1,3}([.,]\d{3})+$/.test(s)) return { error: 'invalid' };
    const last = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','));
    let num;
    if (last < 0) num = s;
    else {
        const intPart = s.slice(0, last).replace(/[.,]/g, '');
        const frac = s.slice(last + 1);
        const sepCount = (s.match(/[.,]/g) || []).length;
        const mixed = s.indexOf('.') >= 0 && s.indexOf(',') >= 0;
        const isDecimal = frac.length > 0 && (frac.length <= 2 || mixed || /^0*$/.test(intPart) || (sepCount === 1 && frac.length !== 3));
        if (frac.length === 0) num = intPart;                       // "12," while typing
        else if (isDecimal && !(sepCount > 1 && !mixed)) num = intPart + '.' + frac;
        else num = intPart + frac;                                  // "1,234" / "1.234.567"
    }
    const v = parseFloat(num);
    if (!isFinite(v)) return { error: num.length > 15 ? 'tooLarge' : 'invalid' };
    if (neg && v > 0) return { error: 'negative' };
    if (v > _CD_MAX_AMOUNT) return { error: 'tooLarge' };
    return { value: v };
}
const _CD_AMOUNT_ERRORS = {
    invalid:  'Enter an amount, like 12.50',
    negative: 'Enter a positive amount',
    tooLarge: 'Amount is too large. Enter up to 1,000,000,000,000.',
};

function _fmtAmount(v) {
    if (!isFinite(v) || v === 0) return '0';
    if (v >= 10000) return v.toLocaleString(undefined, { maximumFractionDigits: 0 });
    if (v >= 100)   return v.toLocaleString(undefined, { maximumFractionDigits: 2 });
    if (v >= 1)     return v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (v >= 0.001) return v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 });
    return v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 6 });
}

/**
 * Updates the Live Rate block (cdRatePrimary / cdRateInverse) to reflect the
 * currently active FROM→TO direction and rate.
 */
// ── UX-D-15 (batch 7): header and converter must agree ─────────────────────────
// Before: the header said "Japan — Japanese Yen" while a saved pair could convert EUR→INR, and
// the source line said "ECB · Updated daily" with no date. Now a one-tap chip offers the local
// currency whenever TO differs, and the source line shows the real API and the rate's date.
let _cdLocalCur = null, _cdCountryKnown = false, _cdChipDismissed = false;
function _cdRenderSwitchChip() {
    const host = document.getElementById('cdLocalCurrencyLabel');
    if (!host) return;
    let chip = document.getElementById('cdSwitchChip');
    if (!chip) {
        chip = document.createElement('div'); chip.id = 'cdSwitchChip'; chip.className = 'v6-cd-switch';
        host.insertAdjacentElement('afterend', chip);
    }
    const loc = _cdLocalCur;
    if (_cdCountryKnown && !loc) {
        chip.innerHTML = '<span class="v6-cd-note">We don\u2019t know the local currency here. Pick one with the buttons below.</span>';
        chip.hidden = false; return;
    }
    const show = loc && _cdToCur && loc !== _cdToCur && loc !== _cdFromCur && !_cdChipDismissed;
    if (!show) { chip.hidden = true; chip.innerHTML = ''; return; }
    const name = (_CURRENCY_NAMES[loc] || loc);
    chip.innerHTML =
        `<button type="button" class="v6-cd-switch-btn" id="cdSwitchBtn"><i class="fa-solid fa-arrow-right-arrow-left" aria-hidden="true"></i>` +
        `<span>Convert to ${name} (${loc})</span></button>` +
        `<button type="button" class="v6-cd-switch-x" id="cdSwitchDismiss" aria-label="Keep ${_cdToCur}"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>`;
    chip.hidden = false;
    document.getElementById('cdSwitchBtn').onclick = () => {
        if (window.s2gMetrics) s2gMetrics.count('cd_chip_taps');   // UX-D-15 Measure (batch 55): chip taps vs picker opens
        _cdToCur = loc;
        try { localStorage.setItem(_CD_TO_LS_KEY, loc); } catch (_) {}
        const labelEl = document.getElementById('cdLocalCurrencyLabel');
        if (labelEl) labelEl.textContent = `To ${_CURRENCY_NAMES[loc] || loc} (${loc})`;
        _updateConverterRowUI('to', loc);
        chip.hidden = true; chip.innerHTML = '';
        _refreshConverterRate();
    };
    document.getElementById('cdSwitchDismiss').onclick = () => { _cdChipDismissed = true; chip.hidden = true; chip.innerHTML = ''; };
}
/** "10 Dec" from the cached rate's date (API date, else the day we fetched it). */
function _cdRateWhen(hit) {
    if (!hit) return '';
    try {
        const d = hit.date ? new Date(hit.date + 'T12:00:00') : new Date(hit.fetchedAt);
        return d.toLocaleDateString(s2gUiLocale(), { day: 'numeric', month: 'short' });
    } catch (_) { return hit.date || ''; }
}
function _cdRenderRateSource(fromCur, toCur) {
    const el = document.getElementById('cdRateAttrib'); if (!el) return;
    const key = `${fromCur}→${toCur}`;
    const hit = _fxRateCache[key];
    const when = _cdRateWhen(hit);
    // UX-D-16 (batch 10): an old cached rate used offline says so, here and next to the result
    const stale = !!_fxStaleKeys[key] && fromCur !== toCur;
    // UX-D-34 (batch 32, 23 Dec 2026): wording from the shared as-of helper (same words, one source)
    const asOf = hit ? s2gAsOf(hit.fetchedAt, { kind: 'rate', date: hit.date, offline: stale }) : '';
    el.textContent = fromCur === toCur ? 'Same currency' : `${asOf || 'Daily rate'} · currency-api`;
    if (hit && !stale && fromCur !== toCur) el.title = s2gAsOf(hit.fetchedAt);   // "Updated 3 h ago" (when the app fetched it)
    const dot = el.previousElementSibling;
    if (dot) dot.className = stale ? 'v6-dot-warn' : 'v6-dot-ok';
    const note = document.getElementById('cdResultNote');
    if (note) { note.textContent = stale ? asOf : ''; note.hidden = !stale; }
    if (fromCur !== toCur && hit) s2gAsOfAnnounce('rate', stale ? 'offline' : 'fresh', stale ? asOf : 'Rate updated');
}

// ── UX-D-16 (batch 10, 18 Dec 2026): say why the result is blank, keep the stale rate ─────
// Before: a failed refetch left "—" with no message and the previous pair's rate line beneath
// it; after 24 h offline no rate was used though one was cached; "-5" and overflow showed "—"
// or "0" silently. Now: an old rate is used offline and flagged; with no rate at all the rate
// line is cleared and "Rate unavailable for EUR → JPY. Check your connection." shows with
// Try again (the typed amount is kept); bad input gets an inline message under the field;
// a polite live region announces the result 600 ms after typing stops.
function _cdShowRateError(fromCur, toCur) {
    const errorBlock = document.getElementById('cdError');
    const errTxt = document.getElementById('cdErrorText');
    const rateBlock = document.getElementById('cdRateBlock');
    if (rateBlock) rateBlock.classList.add('hidden');            // never show another pair's rate
    const note = document.getElementById('cdResultNote'); if (note) { note.hidden = true; note.textContent = ''; }
    const anyCached = Object.keys(_fxRateCache || {}).length > 0;
    if (errTxt) errTxt.textContent = anyCached
        ? `Rate unavailable for ${fromCur} → ${toCur}. Check your connection.`
        : 'Rates need a connection once. Check your connection and try again.';
    if (errorBlock) errorBlock.classList.remove('hidden');
    _cdAnnounce(`Rate unavailable for ${fromCur} to ${toCur}.`);
}
function _cdHideRateError() {
    const errorBlock = document.getElementById('cdError');
    if (errorBlock) errorBlock.classList.add('hidden');
}
function cdRetryRate() {
    const b = document.getElementById('cdRetryBtn');
    if (b) { b.disabled = true; b.textContent = 'Trying…'; }
    const done = () => { if (b) { b.disabled = false; b.textContent = 'Try again'; } };
    if (_cdFromCur && _cdToCur) _refreshConverterRate().then(done, done);
    else _populateCurrencyDrawerContent(_currencyCurrentCountryCode, _currencyCurrentCityLabel).then(done, done);
}
let _cdAnnounceTimer = null;
function _cdAnnounce(msg, delay) {
    const live = document.getElementById('cdResultLive'); if (!live) return;
    clearTimeout(_cdAnnounceTimer);
    _cdAnnounceTimer = setTimeout(() => { live.textContent = msg; }, delay == null ? 0 : delay);
}
let _cdAmountErrTimer = null;
function _cdShowAmountError(code) {
    const inputEl = document.getElementById('cdConverterInput');
    const errEl = document.getElementById('cdAmountErr');
    clearTimeout(_cdAmountErrTimer);
    if (!errEl) return;
    if (!code || code === 'empty') {
        errEl.hidden = true; errEl.textContent = '';
        if (inputEl) inputEl.removeAttribute('aria-invalid');
        return;
    }
    // shown after a 300 ms pause so it doesn't flash while typing
    _cdAmountErrTimer = setTimeout(() => {
        errEl.textContent = _CD_AMOUNT_ERRORS[code] || _CD_AMOUNT_ERRORS.invalid;
        errEl.hidden = false;
        if (inputEl) inputEl.setAttribute('aria-invalid', 'true');
    }, 300);
}

function _updateLiveRateBlock(fromCur, toCur, rate) {
    _cdRenderSwitchChip();
    _cdHideRateError();
    _cdRenderRateSource(fromCur, toCur);
    const primaryEl = document.getElementById('cdRatePrimary');
    const inverseEl = document.getElementById('cdRateInverse');
    const rateBlock = document.getElementById('cdRateBlock');
    if (!primaryEl) return;

    const fromSym = _CURRENCY_SYMBOLS[fromCur] || fromCur;
    const toSym   = _CURRENCY_SYMBOLS[toCur]   || toCur;
    primaryEl.textContent = `1 ${fromSym} = ${toSym}${_fmtFXRate(rate)}`;
    if (inverseEl) {
        inverseEl.textContent = `1 ${toSym} = ${fromSym}${_fmtFXRate(1 / rate)}`;
        inverseEl.classList.remove('hidden');
    }
    if (rateBlock) rateBlock.classList.remove('hidden');
}

/**
 * Updates the result field, Live Rate block, and map capsule ticker from the
 * current converter state.  Pass null to reset the result to "—".
 */
function _updateConverterDisplay(amount, announceDelay) {
    const resultEl = document.getElementById('cdConverterResult');
    const validAmt = (amount != null && !isNaN(amount) && amount >= 0);
    if (resultEl) {
        if (!validAmt || _cdCurrentRate == null) {
            resultEl.textContent = '—';
        } else {
            // UX-D-36 (batch 10): Intl currency format + ISO code. Before: _fmtAmount (size-based decimals, no code)
            resultEl.innerHTML = _cdMoneyHTML(amount * _cdCurrentRate, _cdToCur);
            // UX-D-13 / D-16 (batch 10): one polite, debounced announcement instead of every keystroke
            _cdAnnounce(`${_cdFmtMoney(amount, _cdFromCur)} is about ${_cdFmtMoney(amount * _cdCurrentRate, _cdToCur)}` +
                (_fxStaleKeys[`${_cdFromCur}→${_cdToCur}`] ? ', offline rate' : ''), announceDelay == null ? 600 : announceDelay);
        }
    }
    if (_cdCurrentRate != null) {
        _updateLiveRateBlock(_cdFromCur, _cdToCur, _cdCurrentRate);
        // Pass the actual input amount so the capsule mirrors what the user typed
        _updateCurrencyCapsuleText(_cdFromCur, _cdToCur, _cdCurrentRate, validAmt ? amount : null);
    }
}

/**
 * Fetches a fresh rate for the current _cdFromCur → _cdToCur pair, then
 * re-renders the display.  Called after currency selection or swap.
 */
async function _refreshConverterRate() {
    if (!_cdFromCur || !_cdToCur) return;

    // Same currency on both sides → trivial 1:1
    if (_cdFromCur === _cdToCur) {
        _cdCurrentRate = 1;
        const inputEl = document.getElementById('cdConverterInput');
        const p = _cdParseAmount(inputEl?.value);
        _updateConverterDisplay(p.error ? (p.error === 'empty' ? 1 : null) : p.value);
        return;
    }

    _cdCurrentRate = null;
    const inputEl  = document.getElementById('cdConverterInput');
    const resultEl = document.getElementById('cdConverterResult');
    if (resultEl) resultEl.textContent = '…';
    // UX-D-16 (batch 10): the old pair's rate line must not stay under a new pair
    const rateBlock = document.getElementById('cdRateBlock');
    if (rateBlock) rateBlock.classList.add('hidden');

    const pairAtStart = `${_cdFromCur}→${_cdToCur}`;
    const rate = await _fetchFXRate(_cdFromCur, _cdToCur);
    if (pairAtStart !== `${_cdFromCur}→${_cdToCur}`) return;     // user changed the pair meanwhile
    _cdCurrentRate = rate;
    if (rate == null) {
        if (resultEl) resultEl.textContent = '—';
        _cdShowRateError(_cdFromCur, _cdToCur);                  // typed amount is kept
        _updateCurrencyCapsuleText(null, null, null, null);
        return;
    }
    const p = _cdParseAmount(inputEl?.value);
    _updateConverterDisplay(p.error ? null : p.value);
}

/**
 * Swaps the FROM and TO currencies, mirrors the result → input, refreshes the
 * rate, and persists the new direction so it survives drawer close / reopen.
 */
function swapCurrencyDirection() {
    if (!_cdFromCur || !_cdToCur) return;

    // Capture the current numeric result (input × rate) to use as the new input
    const inputEl    = document.getElementById('cdConverterInput');
    const _pp        = _cdParseAmount(inputEl ? inputEl.value : '');   // UX-D-36: accepts "12,50"
    const prevAmt    = _pp.error ? NaN : _pp.value;
    const prevResultNum = (!isNaN(prevAmt) && _cdCurrentRate) ? prevAmt * _cdCurrentRate : NaN;

    // Swap codes and invert the cached rate so we don't need to re-fetch
    [_cdFromCur, _cdToCur] = [_cdToCur, _cdFromCur];
    if (_cdCurrentRate != null && _cdCurrentRate !== 0) {
        _cdCurrentRate = 1 / _cdCurrentRate;
    }

    // Persist the new FROM/TO directly so direction survives close/reopen
    try {
        localStorage.setItem(_CD_FROM_LS_KEY, _cdFromCur);
        localStorage.setItem(_CD_TO_LS_KEY,   _cdToCur);
    } catch (_) {}

    _updateConverterRowUI('from', _cdFromCur);
    _updateConverterRowUI('to',   _cdToCur);

    // Mirror result → input (only if it looks like a number)
    let newAmt;
    if (!isNaN(prevResultNum) && prevResultNum > 0) {
        newAmt = parseFloat(_cdInputValue(prevResultNum));
    } else {
        newAmt = _cdDefaultAmount(_cdCurrentRate);
    }
    if (inputEl) inputEl.value = _cdInputValue(newAmt);
    try { localStorage.setItem(_CD_AMOUNT_LS_KEY, String(newAmt)); } catch (_) {}
    _cdShowAmountError(null);
    // UX-D-16 (batch 10): swapping while no rate is known tries to fetch one (was a silent "—")
    if (_cdCurrentRate == null) { _refreshConverterRate(); return; }
    _updateConverterDisplay(newAmt);
}

/**
 * Initialises the converter block.
 * Called by _populateCurrencyDrawerContent once the rate is known.
 * Restores the user's last entered amount from localStorage; if none,
 * pre-fills so that the result shows exactly 1 toCur (i.e. input = 1/rate).
 *
 * @param {string} fromCur – FROM currency code (e.g. "USD")
 * @param {string} toCur   – TO currency code   (e.g. "INR")
 * @param {number} rate    – fromCur→toCur rate
 */
function _initCurrencyConverter(fromCur, toCur, rate) {
    _cdFromCur    = fromCur;
    _cdToCur      = toCur;
    _cdCurrentRate = rate;

    // Persist FROM and TO so next open restores them
    try {
        localStorage.setItem(_CD_FROM_LS_KEY, fromCur);
        localStorage.setItem(_CD_TO_LS_KEY,   toCur);
    } catch (_) {}

    _updateConverterRowUI('from', _cdFromCur);
    _updateConverterRowUI('to',   _cdToCur);

    const block   = document.getElementById('cdConverterBlock');
    const inputEl = document.getElementById('cdConverterInput');
    if (block) block.classList.remove('hidden');

    // Restore the last amount the user typed; fall back to inverse-of-rate (shows 1 toCur)
    const persistedAmt = parseFloat(localStorage.getItem(_CD_AMOUNT_LS_KEY));
    let displayAmt;
    if (!isNaN(persistedAmt) && persistedAmt > 0) {
        displayAmt = persistedAmt;
    } else {
        displayAmt = _cdDefaultAmount(rate);
    }

    if (inputEl) inputEl.value = _cdInputValue(displayAmt);
    _cdShowAmountError(null);
    _updateConverterDisplay(displayAmt);
}

/**
 * Called on every keystroke in the converter input.
 * Persists the entered amount so it survives drawer close/reopen.
 */
/** Quick-amount chips (10 / 50 / 100 …) */
function setConverterAmount(v) {
    const inputEl = document.getElementById('cdConverterInput');
    if (!inputEl) return;
    inputEl.value = _cdInputValue(v);
    onCurrencyConverterInput(0);
}

function onCurrencyConverterInput(announceDelay) {
    const inputEl = document.getElementById('cdConverterInput');
    if (!inputEl) return;
    // UX-D-16 / D-36 (batch 10): flexible parse + inline message. Before: parseFloat on a
    // type=number field; "12,50", "-5" and 1e400 all gave a silent "—" (or "0").
    const p = _cdParseAmount(inputEl.value);
    if (!p.error) {
        try { localStorage.setItem(_CD_AMOUNT_LS_KEY, String(p.value)); } catch (_) {}
    }
    _cdShowAmountError(p.error || null);
    _updateConverterDisplay(p.error ? null : p.value, typeof announceDelay === 'number' ? announceDelay : 600);
}

// ── Currency capsule visibility preference ────────────────────────────────────

/**
 * Sets the visual state of the "Don't show on map" toggle inside the currency drawer.
 * @param {boolean} active – true = toggle is ON (red; capsule will be hidden on close)
 */
function _setCurrencyHideToggle(active) {
    const toggle  = document.getElementById('cdHideCapsuleToggle');
    const infoMsg = document.getElementById('cdHideCapsuleInfo');
    if (!toggle) return;

    toggle.dataset.active = active ? 'true' : 'false';
    toggle.setAttribute('aria-pressed', String(active));

    if (active) {
        toggle.classList.add('cd-toggle-on');
    } else {
        toggle.classList.remove('cd-toggle-on');
    }

    if (infoMsg) {
        if (active) {
            infoMsg.classList.remove('hidden');
        } else {
            infoMsg.classList.add('hidden');
        }
    }
}

/**
 * Called by the toggle's onclick — flips the "don't show on map" state.
 */
function toggleCurrencyHidePreference() {
    const toggle = document.getElementById('cdHideCapsuleToggle');
    if (!toggle) return;
    const current = toggle.dataset.active === 'true';
    _setCurrencyHideToggle(!current);
}

/**
 * Reads compass_show_currency_capsule from localStorage and shows/hides the
 * map capsule accordingly. Called once at app startup.
 */
function _applyCurrencyCapsuleVisibility() {
    const capsule = document.getElementById('mapCurrencyWidget');
    if (!capsule) return;
    // Default is to show (pref is null on first run, or 'true')
    const pref = localStorage.getItem('compass_show_currency_capsule');
    capsule.style.display = (pref === 'false') ? 'none' : '';
}

/**
 * Syncs the Settings toggle visual state to match the current capsule preference.
 * @param {boolean} visible – true = capsule is showing (toggle ON / emerald)
 */
function _syncSettingsCurrencyToggle(visible) {
    const btn = document.getElementById('settingsCurrencyToggle');
    if (!btn) return;
    btn.setAttribute('aria-pressed', String(visible));
    if (visible) {
        btn.classList.add('cd-toggle-settings-on');
    } else {
        btn.classList.remove('cd-toggle-settings-on');
    }
}

/**
 * Called by the Settings toggle onclick — flips capsule visibility, persists the
 * preference and keeps both toggles in sync.
 */
function settingsToggleCurrencyCapsule() {
    const current = localStorage.getItem('compass_show_currency_capsule') !== 'false';
    const next    = !current;
    localStorage.setItem('compass_show_currency_capsule', next ? 'true' : 'false');
    const capsule = document.getElementById('mapCurrencyWidget');
    if (capsule) capsule.style.display = next ? '' : 'none';
    _syncSettingsCurrencyToggle(next);
    // Keep the in-drawer "don't show" toggle consistent
    if (next) _setCurrencyHideToggle(false);
}

/**
 * Called at app startup — initialises the Settings toggle to reflect the stored preference.
 */
function initSettingsCurrencyToggle() {
    const visible = localStorage.getItem('compass_show_currency_capsule') !== 'false';
    _syncSettingsCurrencyToggle(visible);
}

// ── Weather capsule visibility preference ─────────────────────────────────────

/**
 * Sets the visual state of the "Don't show on map" toggle inside the weather drawer.
 * @param {boolean} active – true = toggle is ON (red; capsule will be hidden on close)
 */
function _setWeatherHideToggle(active) {
    const toggle  = document.getElementById('wdHideCapsuleToggle');
    const infoMsg = document.getElementById('wdHideCapsuleInfo');
    if (!toggle) return;

    toggle.dataset.active = active ? 'true' : 'false';
    toggle.setAttribute('aria-pressed', String(active));
    toggle.classList.toggle('cd-toggle-on', active);

    if (infoMsg) infoMsg.classList.toggle('hidden', !active);
}

/** Called by the toggle's onclick — flips the "don't show on map" state. */
function toggleWeatherHidePreference() {
    const toggle = document.getElementById('wdHideCapsuleToggle');
    if (!toggle) return;
    _setWeatherHideToggle(toggle.dataset.active !== 'true');
}

/**
 * Reads compass_show_weather_capsule from localStorage and shows/hides the
 * map capsule accordingly. Called once at app startup.
 */
function _applyWeatherCapsuleVisibility() {
    const capsule = document.getElementById('mapWeatherWidget');
    if (!capsule) return;
    const pref = localStorage.getItem('compass_show_weather_capsule');
    capsule.style.display = (pref === 'false') ? 'none' : '';
}

/**
 * Syncs the Settings toggle visual state to match the current capsule preference.
 * @param {boolean} visible – true = capsule is showing (toggle ON / emerald)
 */
function _syncSettingsWeatherToggle(visible) {
    const btn = document.getElementById('settingsWeatherToggle');
    if (!btn) return;
    btn.setAttribute('aria-pressed', String(visible));
    btn.classList.toggle('cd-toggle-settings-on', visible);
}

/**
 * Called by the Settings toggle onclick — flips capsule visibility, persists the
 * preference and keeps both toggles in sync.
 */
function settingsToggleWeatherCapsule() {
    const current = localStorage.getItem('compass_show_weather_capsule') !== 'false';
    const next    = !current;
    localStorage.setItem('compass_show_weather_capsule', next ? 'true' : 'false');
    const capsule = document.getElementById('mapWeatherWidget');
    if (capsule) capsule.style.display = next ? '' : 'none';
    _syncSettingsWeatherToggle(next);
    // Keep the in-drawer "don't show" toggle consistent
    if (next) _setWeatherHideToggle(false);
}

/** Called at app startup — initialises the Settings toggle to reflect the stored preference. */
function initSettingsWeatherToggle() {
    const visible = localStorage.getItem('compass_show_weather_capsule') !== 'false';
    _syncSettingsWeatherToggle(visible);
}

// ── Time helpers ──────────────────────────────────────────────────────────────

// Golden Hour: sunset − 60 min → sunset − 5 min
function _calcGoldenHour(sunsetUnix) {
    return {
        start: _wdFormatTime(sunsetUnix - 60 * 60),
        end:   _wdFormatTime(sunsetUnix -  5 * 60),
    };
}

// Blue Hour: sunset → sunset + 30 min
function _calcBlueHour(sunsetUnix) {
    return {
        start: _wdFormatTime(sunsetUnix),
        end:   _wdFormatTime(sunsetUnix + 30 * 60),
    };
}

// Format a UNIX timestamp (seconds) as a clock time in the device's zone and 12/24 h setting.
function _wdFormatTime(unixSec) {
    return s2gFmt.time(new Date(unixSec * 1000));   // UX-0-20 (batch 37): "9:30 PM" / "21:30" by the phone (was always "9:30PM")
}

// ── UX-D-12 (batch 19, 21 Dec 2026): times in the place's local time ─────────────
// Weather, Tonight's sky and the planner ask Open-Meteo for timezone=auto, so their clock values are the
// place's own wall clock. The sky overlay works in UTC internally and used to print it bare ("18:00–20:00"
// for a 7–9 PM Paris window). These helpers format a real moment in the place's IANA zone and add the zone
// tag only when the place's clock differs from this phone's ("7 – 9 PM CET"); same zone → no tag.
var _s2gPlaceTz = null;   // { tz, abbr, offset, lat, lon } of the last weather place (set by the weather fetch)
function _s2gRememberTz(lat, lon, json) {
    if (!json || !json.timezone || json.timezone === 'GMT' && json.utc_offset_seconds === 0 && !json.timezone_abbreviation) return null;
    _s2gPlaceTz = { tz: json.timezone, abbr: json.timezone_abbreviation || '', offset: json.utc_offset_seconds || 0, lat: +lat, lon: +lon };
    return _s2gPlaceTz;
}
function _s2gTzOffsetMin(tz, when) {
    try {
        const d = when || new Date();
        const p = {};
        new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })
            .formatToParts(d).forEach(x => { p[x.type] = +x.value; });
        return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute) - Math.floor(d.getTime() / 60000) * 60000) / 60000);
    } catch (_) { return null; }
}
/** True when the place's clock differs from the phone's right now. */
function _s2gTzDiffers(tz) {
    if (!tz) return false;
    const off = _s2gTzOffsetMin(tz);
    return off !== null && off !== -new Date().getTimezoneOffset();
}
/** Short zone name: Open-Meteo's abbreviation when it is letters (CET, JST), else "GMT+5:30". */
function _s2gTzAbbr(tz, abbr) {
    if (abbr && /^[A-Z]{2,5}$/.test(abbr)) return abbr;
    const off = _s2gTzOffsetMin(tz);
    if (off === null) return 'local time';
    const s = off < 0 ? '-' : '+', a = Math.abs(off);
    return `GMT${s}${Math.floor(a / 60)}${a % 60 ? ':' + String(a % 60).padStart(2, '0') : ''}`;
}
/** "7 PM" / "7:30 PM" for a Date in the given zone (same 12-hour style as the weather sheet). */
function _s2gFmtHourIn(date, tz) {
    // UX-0-20 (batch 37, 23 Dec 2026): follows the phone's 12/24 h ("7 PM" / "19:00"). Before: forced en-US 12 h.
    try { return s2gFmt.time(date, { tz: tz || undefined, compact: true }); }
    catch (_) { return _wdFormatTime(Math.round(date.getTime() / 1000)); }
}
/** One-line note for sheets whose clock values are the place's wall clock. '' when zones match. */
function _s2gTzNote(tzInfo, placeName) {
    if (!tzInfo || !_s2gTzDiffers(tzInfo.tz)) return '';
    const off = _s2gTzOffsetMin(tzInfo.tz), mine = -new Date().getTimezoneOffset();
    const diffH = Math.abs(off - mine) / 60;
    const diff = `${Number.isInteger(diffH) ? diffH : diffH.toFixed(1)} h ${off > mine ? 'ahead of' : 'behind'} you`;
    return `Times are ${placeName ? placeName + ' time' : 'local time'} (${_s2gTzAbbr(tzInfo.tz, tzInfo.abbr)}), ${diff}.`;
}

// ── UX-D-26 (batch 19, 21 Dec 2026): one list of data sources, credited where the data is shown ─────
// Before: the only credits were a hover-only "7Timer ✓" chip, a 7.5 px "Weather: Open-Meteo" in the planner,
// and the map's 8 px tile line hidden under the tab bar; the sky overlay credited "Falchi LP 2022" although
// the tiles are David J. Lorenz's 2022 light-pollution atlas. Now every sheet ends with a 12.5 px source line
// built from this table, the map has a "©" credit button, and Privacy and data lists them all.
// Keep in step with the hosts listed in Privacy and data (batch 14) and NETWORK_ONLY_HOSTS in sw.js.
const S2G_SOURCES = {
    openMeteo: { name: 'Open-Meteo',     url: 'https://open-meteo.com/' },
    sevenTimer:{ name: '7Timer',         url: 'https://www.7timer.info/' },
    lorenz:    { name: 'David J. Lorenz light pollution atlas 2022', url: 'https://djlorenz.github.io/astronomy/lp2022/' },
    osm:       { name: 'OpenStreetMap',  url: 'https://www.openstreetmap.org/copyright' },
    nager:     { name: 'Nager.Date',     url: 'https://date.nager.at/' },
    currency:  { name: 'currency-api',   url: 'https://github.com/fawazahmed0/exchange-api' },
};
const S2G_CREDITS = {
    today:   'Weather and air quality by {openMeteo}. Place names by {osm}.',
    sky:     'Weather by {openMeteo}, astronomy forecast by {sevenTimer}. Sky darkness here is estimated from the size of the place; the map overlay uses the {lorenz}.',
    planner: 'Weather and place search by {openMeteo}. Place names for coordinates by {osm}. Moon times are calculated on this phone.',
    overlay: 'Weather by {openMeteo}, astronomy forecast by {sevenTimer}, light pollution from the {lorenz}.',
    holiday: 'Holiday dates from {nager}, for the cities the app knows (about 300); other places show no holiday reminder.',   // UX-D-35 (batch 50): coverage said where the source is credited
    all:     'Weather, air quality and place search: {openMeteo}. Astronomy forecast: {sevenTimer}. Light pollution: {lorenz}. Place names and map data: {osm}. Public holidays: {nager}. Currency rates: {currency}. Map images: Stadia Maps, CARTO, Esri (credited on the map).',
};
function s2gCreditHtml(key) {
    return String(S2G_CREDITS[key] || '').replace(/\{(\w+)\}/g, (m, k) => {
        const s = S2G_SOURCES[k];
        return s ? `<a href="${s.url}" target="_blank" rel="noopener noreferrer">${s.name}</a>` : m;
    });
}
function s2gFillCredits(root) {
    (root || document).querySelectorAll('[data-s2g-credit]').forEach(el => {
        if (!el.dataset.s2gFilled) { el.innerHTML = s2gCreditHtml(el.dataset.s2gCredit); el.dataset.s2gFilled = '1'; }
    });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => s2gFillCredits());
else setTimeout(() => s2gFillCredits(), 0);

// ── Label helpers ─────────────────────────────────────────────────────────────

/**
 * Converts a PM2.5 concentration (µg/m³) to the US EPA AQI (0–500 scale).
 * Uses the official EPA piecewise linear formula with the 2024 PM2.5 breakpoints.
 *
 * Other sites (IQAir, Weather.com, Apple Weather) all use this scale, so the
 * value here will match what the user expects to see.
 *
 * @param {number} pm25 – PM2.5 concentration in µg/m³ (from OWM components.pm2_5)
 * @returns {number} US AQI integer 0–500
 */
function _calcUsAqi(pm25) {
    if (pm25 == null || isNaN(pm25) || pm25 < 0) return 0;
    // EPA PM2.5 AQI breakpoints [cLow, cHigh, iLow, iHigh]
    const bp = [
        [0.0,   9.0,   0,  50],   // 2024 revised breakpoints
        [9.1,  35.4,  51, 100],
        [35.5,  55.4, 101, 150],
        [55.5, 125.4, 151, 200],
        [125.5, 225.4, 201, 300],
        [225.5, 325.4, 301, 400],
        [325.5, 500.4, 401, 500],
    ];
    // Truncate to 1 decimal as per EPA guidance
    const c = Math.floor(pm25 * 10) / 10;
    for (const [cL, cH, iL, iH] of bp) {
        if (c >= cL && c <= cH) {
            return Math.round(((iH - iL) / (cH - cL)) * (c - cL) + iL);
        }
    }
    return c > 500 ? 500 : 0;
}

/**
 * UV index label + SPF advice.
 * Pulse animation threshold set to 6 (High) — calibrated for Fitzpatrick IV–V
 * (Indian skin tones with higher melanin protection up to UV 5).
 */
function _getUvLabel(uvi) {
    const u = Math.round(uvi || 0);
    if (u <= 2)  return { label: 'Low',       color: '#4ade80', advice: 'Sunscreen optional'    };
    if (u <= 5)  return { label: 'Moderate',  color: '#facc15', advice: 'Use sunscreen'  };
    if (u <= 7)  return { label: 'High',      color: '#fb923c', advice: 'SPF 50+ advised'       };
    if (u <= 10) return { label: 'Very High', color: '#f87171', advice: 'Limit 10am–4pm'      };
    return              { label: 'Extreme',   color: '#e879f9', advice: 'Avoid midday sun'       };
}

/**
 * US EPA AQI label + colour (0–500 scale).
 * Mirrors the colour coding used by IQAir, Weather.com, and Apple Weather.
 */
function _getAqiLabel(aqi) {
    const v = Math.round(aqi || 0);
    if (v <= 50)  return { label: 'Good',                    color: '#4ade80' };
    if (v <= 100) return { label: 'Moderate',                color: '#facc15' };
    if (v <= 150) return { label: 'Unhealthy for sensitive groups',   color: '#fb923c' };
    if (v <= 200) return { label: 'Unhealthy',               color: '#f87171' };
    if (v <= 300) return { label: 'Very Unhealthy',          color: '#e879f9' };
    return              { label: 'Hazardous',                color: '#dc2626' };
}

function _wdCapitalize(str) {
    return str ? str.charAt(0).toUpperCase() + str.slice(1) : '';
}

// ── END WEATHER DRAWER ────────────────────────────────────────────────────────

function openHiddenPinsDrawer() {
    const overlay = document.getElementById('hiddenPinsDrawerOverlay');
    const panel   = document.getElementById('hiddenPinsDrawerPanel');
    if (!overlay || !panel) return;

    // Stop the bubble's attention wiggle while the drawer is open
    stopHiddenPinsBubbleAttentionLoop();

    renderHiddenPinsDrawerContent();

    overlay.classList.remove('hidden');
    panel.classList.remove('hidden-pins-drawer-enter', 'hidden-pins-drawer-exit');
    void panel.offsetWidth;
    panel.classList.add('hidden-pins-drawer-enter');
}

function renderHiddenPinsDrawerContent() {
    const body       = document.getElementById('hiddenPinsDrawerBody');
    const countLabel = document.getElementById('hiddenPinsDrawerCount');
    if (!body) return;

    // Collect ALL spots hidden by the type filter (not just nearby ones —
    // the drawer gives the user the full picture)
    const hiddenSpots = travelSpots.filter(spot => {
        if (checkedCitiesStateArray.length > 0 && !checkedCitiesStateArray.includes(spot.city)) return false;
        if (!checkedFilterStateArray.length) return false;
        const spotCats = spot.category
            ? spot.category.split(',').map(c => c.trim().toLowerCase())
            : [];
        return !checkedFilterStateArray.some(f => spotCats.includes(f.toLowerCase()));
    });

    if (countLabel) {
        const n = hiddenSpots.length;
        countLabel.textContent = n === 0 ? 'All Spots Are Visible' : `${n} spot${n !== 1 ? 's' : ''} hidden by type filter`;
    }

    body.innerHTML = '';

    if (hiddenSpots.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'flex flex-col items-center justify-center py-12 gap-3';
        empty.innerHTML = `
            <div class="w-11 h-11 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
                <i class="fa-solid fa-eye text-emerald-400 text-base"></i>
            </div>
            <p class="text-[11px] text-slate-400 font-bold">All spots are now visible!</p>`;
        body.appendChild(empty);
        return;
    }

    const isStarredFn = s => ['high', '🔥', 'must do', 'starred'].includes((s.priority || "").toLowerCase());
    const starred   = hiddenSpots.filter(isStarredFn);
    const unstarred = hiddenSpots.filter(s => !isStarredFn(s));

    if (starred.length > 0) {
        body.appendChild(buildDrawerSection(
            'Starred', 'fa-star text-amber-400', starred
        ));
    }
    if (unstarred.length > 0) {
        body.appendChild(buildDrawerSection(
            'Unstarred', 'fa-location-dot text-slate-500', unstarred
        ));
    }
}

function buildDrawerSection(title, titleIconClass, spots) {
    const section = document.createElement('div');
    section.className = 'space-y-2';

    // Section label
    const labelRow = document.createElement('div');
    labelRow.className = 'flex items-center gap-1.5 px-1 mb-1.5';
    labelRow.innerHTML = `
        <i class="fa-solid ${titleIconClass} text-[9px]"></i>
        <span class="text-[9px] font-black uppercase tracking-widest text-slate-500">${title}</span>
        <span class="text-[9px] font-mono text-slate-600">(${spots.length})</span>`;
    section.appendChild(labelRow);

    spots.forEach(spot => {
        section.appendChild(buildDrawerRow(spot));
    });

    return section;
}

function buildDrawerRow(spot) {
    // Use only the first category token so the unhide button targets exactly
    // one category, avoiding ambiguity on multi-category spots.
    const rawCat    = (spot.category || 'General').split(',')[0].trim();
    const iconClass = getCategoryIconClassForDrawer(rawCat);
    const isStarred = ['high', '🔥', 'must do', 'starred'].includes((spot.priority || "").toLowerCase());

    const row = document.createElement('div');
    row.className = `flex items-center gap-2.5 rounded-xl px-3 py-2.5 border ${isStarred ? 'bg-amber-500/5 border-amber-500/15' : 'bg-slate-950/50 border-slate-800/60'}`;

    // ── Category icon ────────────────────────────────────────────────────────
    const iconWrap = document.createElement('div');
    iconWrap.className = 'w-8 h-8 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0';
    iconWrap.innerHTML = `<i class="fa-solid ${iconClass} text-[13px]"></i>`;

    // ── Name + category label ────────────────────────────────────────────────
    const textWrap = document.createElement('div');
    textWrap.className = 'flex-1 min-w-0';

    const nameEl = document.createElement('p');
    nameEl.className = 'text-[11px] font-bold text-slate-200 truncate';
    nameEl.textContent = spot.spot_name || 'Unnamed';   // textContent is injection-safe

    const catEl = document.createElement('p');
    catEl.className = 'text-[9px] text-slate-500 truncate mt-0.5';
    catEl.textContent = rawCat;

    textWrap.appendChild(nameEl);
    textWrap.appendChild(catEl);

    // ── Action buttons ───────────────────────────────────────────────────────
    const btnWrap = document.createElement('div');
    btnWrap.className = 'flex items-center gap-1.5 shrink-0';

    // Reference link button
    const linkBtn = document.createElement('a');
    linkBtn.href      = spot.instagram_url || '#';
    linkBtn.target    = '_blank';
    linkBtn.className = 'w-7 h-7 bg-slate-800 border border-slate-700 rounded-lg flex items-center justify-center text-slate-400 active:bg-slate-700 text-[11px]';
    linkBtn.innerHTML = '<i class="fa-solid fa-link"></i>';

    // Unhide button — closure captures rawCat directly; no inline string injection
    const unhideBtn = document.createElement('button');
    unhideBtn.className = 'w-7 h-7 bg-pink-500/10 border border-pink-500/20 rounded-lg flex items-center justify-center text-pink-400 active:bg-pink-500/20 text-[11px]';
    unhideBtn.innerHTML = '<i class="fa-solid fa-eye-slash"></i>';
    unhideBtn.title     = `Unhide "${rawCat}"`;
    unhideBtn.addEventListener('click', function() {
        unhideSpecificSpotCategory(rawCat);
    });

    btnWrap.appendChild(linkBtn);
    btnWrap.appendChild(unhideBtn);

    row.appendChild(iconWrap);
    row.appendChild(textWrap);
    row.appendChild(btnWrap);

    return row;
}

function closeHiddenPinsDrawer() {
    const overlay = document.getElementById('hiddenPinsDrawerOverlay');
    const panel   = document.getElementById('hiddenPinsDrawerPanel');
    if (!overlay || overlay.classList.contains('hidden')) return;

    panel.classList.remove('hidden-pins-drawer-enter');
    panel.classList.add('hidden-pins-drawer-exit');

    setTimeout(() => {
        overlay.classList.add('hidden');
        panel.classList.remove('hidden-pins-drawer-exit');
        // Restart bubble attention loop if the bubble is still on screen
        if (hiddenPinsMiniBubbleVisible) startHiddenPinsBubbleAttentionLoop();
    }, 240);
}

function unhideSpecificSpotCategory(categoryRaw) {
    const catLower = (categoryRaw || '').toLowerCase().trim();

    // Find canonical casing from the live travelSpots data
    const allCats = new Set();
    travelSpots.forEach(s => {
        if (s.category) s.category.split(',').forEach(c => allCats.add(c.trim()));
    });

    let canonical = categoryRaw; // fallback to whatever was passed
    allCats.forEach(c => {
        if (c.toLowerCase() === catLower) canonical = c;
    });

    // Add to the type filter if not already present
    if (!checkedFilterStateArray.map(c => c.toLowerCase()).includes(catLower)) {
        checkedFilterStateArray.push(canonical);
        localStorage.setItem('compass_active_filters', JSON.stringify(checkedFilterStateArray));

        // Keep the checkbox UI in sync with the filter state
        const checkboxes = document.getElementById('checkboxScrollRegionContainer')
            ? document.getElementById('checkboxScrollRegionContainer').querySelectorAll('input[type="checkbox"]')
            : [];
        checkboxes.forEach(cb => {
            if (cb.value.toLowerCase() === catLower) cb.checked = true;
        });

        updateHeaderBadgeHUDCounters();
        renderList();
        if (typeof plotDynamicMarkersOnCanvasMap === 'function') plotDynamicMarkersOnCanvasMap();
    }

    // Refresh the drawer content to reflect the newly visible spot
    renderHiddenPinsDrawerContent();

    // If no more hidden spots exist, auto-close the drawer and clear the HUD
    if (!hiddenPinsDrawerHasRemainingSpots()) {
        closeHiddenPinsDrawer();
        setTimeout(() => clearHiddenPinsSystemHUD(), 260);
    }
}

function unhideAllAndCloseDrawer() {
    closeHiddenPinsDrawer();
    // Wait for the slide-out to finish before blowing away the filter state
    setTimeout(() => {
        clearAllFilterCheckboxes();
        clearHiddenPinsSystemHUD();
    }, 260);
}

// Returns true when at least one spot is still hidden by the type filter
function hiddenPinsDrawerHasRemainingSpots() {
    if (!checkedFilterStateArray.length) return false;
    return travelSpots.some(spot => {
        if (checkedCitiesStateArray.length > 0 && !checkedCitiesStateArray.includes(spot.city)) return false;
        const spotCats = spot.category
            ? spot.category.split(',').map(c => c.trim().toLowerCase())
            : [];
        return !checkedFilterStateArray.some(f => spotCats.includes(f.toLowerCase()));
    });
}

// ── End Hidden Pins Drawer ────────────────────────────────────────────────────

// ── End Hidden Pins Alert Banner ─────────────────────────────────────────────

function getFilteredDatasetRows() {
    // ── Itinerary filter guard ────────────────────────────────────────────────
    // If the referenced itinerary was deleted since the filter was saved, clear
    // silently so the app doesn't get stuck in an empty-list state.
    if (activeItineraryFilter) {
        const _itins = (typeof savedItineraries !== 'undefined') ? savedItineraries : [];
        const _refItin = _itins.find(i => i.id === activeItineraryFilter.itineraryId);
        if (!_refItin) {
            activeItineraryFilter = null;
            localStorage.removeItem('compass_itinerary_filter');
            // Also clear the city filter that was paired with this itinerary.
            // State-only update here (no DOM) because we're inside a render cycle.
            checkedCitiesStateArray = [];
            localStorage.setItem('compass_active_cities', JSON.stringify([]));
        }
    }
    // Pre-compute the rowid set for the selected day so the filter below is O(1).
    let _itinDayRowIds = null;
    if (activeItineraryFilter) {
        const _itins = (typeof savedItineraries !== 'undefined') ? savedItineraries : [];
        const _itin  = _itins.find(i => i.id === activeItineraryFilter.itineraryId);
        const _day   = _itin?.days[activeItineraryFilter.dayIndex];
        _itinDayRowIds = new Set((_day?.timeline || []).map(s => String(s.rowid)));
    }

    return travelSpots.map(spot => {
        const latStr = spot.latitude ? String(spot.latitude).trim() : "";
        const lngStr = spot.longitude ? String(spot.longitude).trim() : "";
        const hasLatLon = latStr !== "" && latStr !== "0" && lngStr !== "" && lngStr !== "0";
        
        // Keep fallback strings short — the badge has a max-width and long text overflows.
        let distanceOutputLabel = !hasLatLon ? "<i class='fa-solid fa-triangle-exclamation'></i>" : (!gpsStatusCachedBool ? "<i class='fa-solid fa-location-dot'></i>" : "");
        let rawDistanceValue = 99999;
        let stableDistanceZoneBucket = 4; 

        if (hasLatLon && gpsStatusCachedBool) {
            const dist = calculateDistance(userLat, userLon, parseFloat(spot.latitude), parseFloat(spot.longitude));
            rawDistanceValue = dist; 
            distanceOutputLabel = s2gFmtDistance(dist * 1000);   // UX-B-37 (batch 16): was `${dist.toFixed(1)}km` (no space)
            
            if (dist <= 0.5) stableDistanceZoneBucket = 1;       
            else if (dist <= 2.0) stableDistanceZoneBucket = 2;  
            else if (dist <= 10.0) stableDistanceZoneBucket = 3; 
            else stableDistanceZoneBucket = 4;                  
        }

        return { 
            ...spot, 
            distRaw: rawDistanceValue, 
            distStr: distanceOutputLabel,
            distZone: stableDistanceZoneBucket 
        };
    }).filter(s => {
        if (hideCompletedSpotsStateBool && (s.status || "").toLowerCase().trim() === "done") return false;
        if (showStarredOnly && !['high','🔥','must do','starred'].includes((s.priority || "").toLowerCase())) return false;
        // Itinerary day filter takes priority over city/category filters — it is a
        // direct rowId whitelist so city-string mismatches must not block spots.
        // The done + starred guards above still apply.
        if (_itinDayRowIds !== null) return _itinDayRowIds.has(String(s.rowid));
        if (checkedCitiesStateArray.length > 0 && !checkedCitiesStateArray.includes(s.city)) return false;
        if (checkedFilterStateArray.length > 0) {
            if (!s.category) return false;
            const spotCats = s.category.split(',').map(item => item.trim().toLowerCase());
            if (!checkedFilterStateArray.some(checkedCat => spotCats.includes(checkedCat.toLowerCase()))) return false;
        }
        // Custom Smart Search filter — AND-gated with city + category above.
        // getActiveCustomFilterRowIds() returns a Set<string> or null.
        if (typeof getActiveCustomFilterRowIds === 'function') {
            const _cfRowIds = getActiveCustomFilterRowIds();
            if (_cfRowIds !== null && !_cfRowIds.has(String(s.rowid))) return false;
        }
        return true;
    }).sort((a, b) => {
        const aDone = (a.status || "").toLowerCase().trim() === "done" ? 1 : 0;
        const bDone = (b.status || "").toLowerCase().trim() === "done" ? 1 : 0;
        if (aDone !== bDone) return aDone - bDone;

        const aStarred = ['high','🔥','must do','starred'].includes((a.priority || "").toLowerCase()) ? 1 : 0;
        const bStarred = ['high','🔥','must do','starred'].includes((b.priority || "").toLowerCase()) ? 1 : 0;
        if (aStarred !== bStarred) return bStarred - aStarred; 

        if (a.distZone !== b.distZone) return a.distZone - b.distZone;

        // Within the same zone sort by exact distance (nearest first).
        // Spots without coordinates all land at distRaw=99999 so they cluster
        // together at the bottom of their group; rowId is the tiebreaker there.
        if (a.distRaw !== b.distRaw) return a.distRaw - b.distRaw;

        const aRowId = parseInt(a.rowid) || 0;
        const bRowId = parseInt(b.rowid) || 0;
        return aRowId - bRowId;
    });
}

function updateLiveDistancesUI() {
    if (activeTabID !== 'list') return; 
    const processed = getFilteredDatasetRows();
    
    processed.forEach(spot => {
        const distHUD = document.getElementById(`dist-badge-${spot.rowid}`);
        if (distHUD) {
            distHUD.innerHTML = spot.distStr;
            const latVal = spot.latitude ? String(spot.latitude).trim() : "";
            const hasCoordinates = latVal !== "" && latVal !== "0";
            const _baseDistClass = "text-xs font-mono font-bold px-2 py-1 rounded-lg h-fit max-w-[5rem] truncate whitespace-nowrap";
            if (!hasCoordinates) {
                distHUD.className = `${_baseDistClass} bg-amber-500/10 text-amber-400 border border-amber-500/20`;
            } else {
                distHUD.className = `${_baseDistClass} bg-pink-500/10 text-pink-400`;
            }
        }
    });
}

function handleManualInlineCardFlipExecution(event, nodeWrapperId, operationDirection) {
    if(event) {
        event.preventDefault();
        event.stopPropagation();
    }
    const targetElement = document.getElementById(nodeWrapperId);
    if(!targetElement) return;

    if(operationDirection === 'forward') {
        targetElement.classList.add('flipped');
    } else {
        targetElement.classList.remove('flipped');
    }
}

function handleAdaptiveDirectionClick(buttonElement, event) {
    if (event) event.stopPropagation();
    const rowId = buttonElement.getAttribute('data-row-id');
    const targetSpot = travelSpots.find(s => String(s.rowid) === String(rowId));
    if (!targetSpot) return;

    const mapsUrl = targetSpot.maps_url ? String(targetSpot.maps_url).trim() : "";
    const lat = targetSpot.latitude ? String(targetSpot.latitude).trim() : "";
    const lng = targetSpot.longitude ? String(targetSpot.longitude).trim() : "";
    
    // UX-E-28 (batch 57, 24 Dec 2026): after the redeploy every spot arrives with its Maps link (the script used to drop
    // it). Only http(s) links are opened; anything else falls back to the coordinates, then to the "no location" bubble.
    if (mapsUrl !== "" && mapsUrl !== "N/A" && /^https?:\/\//i.test(mapsUrl)) {
        window.open(mapsUrl, '_blank', 'noopener');
    } else if (lat !== "" && lat !== "0" && lng !== "" && lng !== "0") {
        window.open(`https://maps.google.com/?q=${lat},${lng}`, '_blank');
    } else {
        triggerCuteSpeechBubbleHUD("This spot has no map location yet", buttonElement, event);
    }
}

/**
 * Animated wrapper around renderList() — uses the FLIP technique so existing
 * cards glide to their new sorted positions instead of teleporting.
 *
 * Two special cases are handled:
 *  a) "Mark Done" with hideCompletedSpotsStateBool = true → card slides out
 *     and collapses before the list is rebuilt (card disappears from view).
 *  b) All other reorders → snapshot old positions, rebuild, then FLIP-animate
 *     each card from its snapshot position to its new position.
 *
 * A contextual flash animation runs on the card that triggered the action:
 *   • Mark Done  → slate ripple (card-flash-done)
 *   • Undo Done  → pink ripple  (card-flash-undo)
 *   • Star       → amber glow   (card-flash-star)
 *   • Unstar     → no flash (motion alone is sufficient feedback)
 *
 * @param {number|string} triggeredRowId  rowid of the spot that changed
 * @param {string}        action          'update_status' | 'toggle_priority'
 * @param {string}        value           new value passed to updateCloudAction
 */
function renderListAnimated(triggeredRowId, action, value) {
    const strId = String(triggeredRowId);
    // UX-F-18 (batch 44, 24 Dec 2026): under Reduce Motion skip the slide-out, the star/done flash and the FLIP
    // reorder and re-render in place (the new order and the button state carry the meaning). Before: the JS still
    // set transforms and waited ~440 ms / animationend before rebuilding.
    if (typeof window.s2gReduceMotion === 'function' && window.s2gReduceMotion()) { renderList(); return; }

    // ── Case A: done card disappears (hide-completed mode) ───────────────────
    // Animate the card out first, THEN rebuild — avoids a jarring instant vanish.
    if (action === 'update_status' && value === 'Done' && hideCompletedSpotsStateBool) {
        const cardEl = document.querySelector(`.dynamic-card-node[data-rowid="${strId}"]`);
        if (cardEl) {
            const cardH = cardEl.offsetHeight;
            // Phase 1: slide right + fade out
            cardEl.style.transition = 'transform 0.26s ease-in, opacity 0.22s ease-in';
            cardEl.style.transform  = 'translateX(48px)';
            cardEl.style.opacity    = '0';
            cardEl.style.overflow   = 'hidden';
            // Phase 2: collapse height so the gap closes smoothly
            setTimeout(() => {
                cardEl.style.transition += ', max-height 0.22s ease-in, margin-bottom 0.22s ease-in, padding 0.22s ease-in';
                cardEl.style.maxHeight    = cardH + 'px';
                void cardEl.offsetHeight; // flush
                cardEl.style.maxHeight    = '0px';
                cardEl.style.marginBottom = '0px';
            }, 200);
            // Phase 3: rebuild after animation completes
            setTimeout(() => renderList(), 440);
            return;
        }
    }

    // ── Inner helper: FLIP snapshot → rebuild → slide animation ──────────────
    // skipFlash=true when the burst was already played in-place (star action)
    // so it doesn't fire a second time once the card arrives at its new position.
    function _doFlipReorder(skipFlash) {
        // 1. Snapshot every card's current Y position, keyed by rowid
        const snapBefore = new Map();
        document.querySelectorAll('.dynamic-card-node[data-rowid]').forEach(el => {
            snapBefore.set(el.dataset.rowid, el.getBoundingClientRect().top);
        });

        // 2. Rebuild the list DOM (synchronous)
        renderList();

        // 3. Animate — two rAF frames: first sets displaced initial state (no paint),
        //    second applies the transition so the browser animates from there to 0.
        requestAnimationFrame(() => {
            const allCards = [...document.querySelectorAll('.dynamic-card-node[data-rowid]')];

            // Batch reads first (avoid layout thrashing)
            const entries = allCards.map(el => ({
                el,
                rowid:  el.dataset.rowid,
                newTop: el.getBoundingClientRect().top,
            }));

            // Batch writes — set each card at its old visual position instantly
            entries.forEach(({ el, rowid, newTop }) => {
                const oldTop = snapBefore.get(rowid);
                if (oldTop !== undefined) {
                    const deltaY = oldTop - newTop;
                    if (Math.abs(deltaY) > 1) {
                        el.style.transition = 'none';
                        el.style.transform  = `translateY(${deltaY}px)`;
                        el.dataset.animMove = '1';
                    }
                } else {
                    // Card is newly visible (e.g. undo on a hidden done card)
                    el.style.opacity    = '0';
                    el.dataset.animFade = '1';
                }
            });

            // Force a synchronous layout pass so the browser registers the displaced
            // transforms before we apply the transition in the next frame
            void allCards[0]?.offsetHeight;

            requestAnimationFrame(() => {
                const EASE = 'cubic-bezier(0.25, 0.46, 0.45, 0.94)';

                entries.forEach(({ el }) => {
                    if (el.dataset.animMove) {
                        el.style.transition = `transform 0.42s ${EASE}`;
                        el.style.transform  = 'translateY(0)';
                        delete el.dataset.animMove;
                    } else if (el.dataset.animFade) {
                        el.style.transition = 'opacity 0.32s ease';
                        el.style.opacity    = '1';
                        delete el.dataset.animFade;
                    }
                });

                if (!skipFlash) {
                    // Contextual flash on the card that triggered the action
                    const tEl = document.querySelector(`.dynamic-card-node[data-rowid="${strId}"]`);
                    if (tEl) {
                        let flashClass = null;
                        if (action === 'update_status') {
                            flashClass = value === 'Done' ? 'card-flash-done' : 'card-flash-undo';
                        } else if (action === 'toggle_priority' && value === 'Starred') {
                            flashClass = 'card-flash-star';
                        }
                        if (flashClass) {
                            tEl.classList.add(flashClass);
                            // animationend fires on the child that holds the keyframe
                            const frontFace = tEl.querySelector('.flip-card-front-face');
                            (frontFace || tEl).addEventListener(
                                'animationend',
                                () => tEl.classList.remove(flashClass),
                                { once: true }
                            );
                        }
                    }
                }
            });
        });
    }

    // ── Case B-star: flash in-place first, THEN reorder ──────────────────────
    // Without this, the card jumps to the top and the amber burst fires there,
    // making the glow imperceptible at the position the user tapped.
    // Sequence: burst at current position → animationend → FLIP slide to top.
    if (action === 'toggle_priority' && value === 'Starred') {
        const cardEl = document.querySelector(`.dynamic-card-node[data-rowid="${strId}"]`);
        if (cardEl) {
            // ── Instant visual update ─────────────────────────────────────────
            // The list won't be rebuilt until animationend (~0.52 s later).
            // Without this, the "Star" button stays frozen during the whole flash,
            // making the tap feel sluggish.  We update the label and onclick NOW
            // so the user sees "Unstar" the moment they tap.
            const _starBtn = [...cardEl.querySelectorAll('button')].find(
                b => b.textContent.includes('Star')
            );
            if (_starBtn) {
                _starBtn.innerHTML = '<i class="fa-solid fa-star-half-stroke mr-1"></i> Unstar';
                // Update onclick so a second tap correctly unstarrs
                _starBtn.setAttribute('onclick',
                    `updateCloudAction(${strId}, 'toggle_priority', 'Normal')`);
            }
            // Add starred-gold-glow to card faces immediately
            cardEl.querySelectorAll('.flip-card-front-face, .flip-card-back-face')
                  .forEach(f => f.classList.add('starred-gold-glow'));

            cardEl.classList.add('card-flash-star');
            const frontFace = cardEl.querySelector('.flip-card-front-face');
            (frontFace || cardEl).addEventListener('animationend', () => {
                cardEl.classList.remove('card-flash-star');
                _doFlipReorder(true); // skipFlash — burst already played in-place
            }, { once: true });
            return; // reorder deferred until after the flash
        }
        // Card not found in DOM — fall through to normal reorder below
    }

    // ── Case B: FLIP reorder for all other actions ────────────────────────────
    _doFlipReorder(false);
}

function renderList() {
    const scrollContainerFrame = document.getElementById('gesture-touch-container');
    const counterHUD = document.getElementById('vaultDensityHUDLabelCounter');
    if(!scrollContainerFrame) return;

    const dynamicOldCards = scrollContainerFrame.querySelectorAll('.dynamic-card-node, .dynamic-tailpiece-node, .dynamic-empty-node, .dynamic-spacer-node');
    dynamicOldCards.forEach(el => el.remove());

    const processed = getFilteredDatasetRows();
    if (counterHUD) counterHUD.innerText = `Showing ${processed.length} / ${travelSpots.length} Spots`;
    
    if (processed.length === 0) {
        const emptyDiv = document.createElement('div');
        emptyDiv.className = "dynamic-empty-node w-full block shrink-0";
        if (showStarredOnly) {
            // Starred filter active but no starred spots — match the itinerary master empty state
            emptyDiv.innerHTML = `
                <div class="flex flex-col items-center justify-center py-16 text-center px-6">
                    <i class="fa-regular fa-star text-3xl text-slate-700 mb-4"></i>
                    <p class="text-xs font-black text-slate-400 uppercase tracking-widest mb-1">No Starred Spots</p>
                    <p class="text-[11px] text-slate-600 font-medium">Star a spot to save it here</p>
                    <button onclick="setPriorityFilterState(false)"
                            class="mt-5 px-5 py-2 bg-slate-900 border border-slate-800 rounded-xl text-[10px] font-black text-slate-400 active:bg-slate-800 transition-colors">
                        Show All
                    </button>
                </div>`;
        } else {
            // Generic empty state (city filter, search, etc.)
            emptyDiv.innerHTML = `
                <div class="text-center text-slate-600 py-12 text-xs">
                    No results found
                </div>`;
        }
        scrollContainerFrame.appendChild(emptyDiv);
        return;
    }

    processed.forEach((spot, idx) => {
        const isDone = (spot.status || "").toLowerCase().trim() === "done";
        const isHigh = ['high','🔥','must do','starred'].includes((spot.priority || "").toLowerCase());
        const ticketLink = spot.ticket_url || "";
        
        const directMapsUrl = spot.maps_url ? String(spot.maps_url).trim() : "";
        const latVal = spot.latitude ? String(spot.latitude).trim() : "";
        const lngVal = spot.longitude ? String(spot.longitude).trim() : "";
        const hasCoordinates = latVal !== "" && latVal !== "0" && lngVal !== "" && lngVal !== "0";
        const hasValidMapDestination = (/^https?:\/\//i.test(directMapsUrl))   /* UX-E-28 (batch 57): only a real http(s) link counts */  || hasCoordinates;

        const uniqueCardContainerId = `list-flip-wrapper-node-${idx}`;

        let hoursHTMLTokens = '';
        if(spot.opening_hours && spot.opening_hours !== "N/A" && spot.opening_hours.trim() !== "") {
            spot.opening_hours.split(/[\n;]+/).forEach(t => {
                if(t.trim()) hoursHTMLTokens += `<div class="flex justify-between border-b border-slate-950 last:border-0 py-0.5"><span>${t.trim()}</span></div>`;
            });
        } else {
            hoursHTMLTokens = `<div class="text-slate-600 italic text-[10px]">No schedule</div>`;
        }

        const cardWrapper = document.createElement('div');
        cardWrapper.id = uniqueCardContainerId;
        cardWrapper.dataset.rowid = String(spot.rowid); // used by renderListAnimated FLIP engine
        cardWrapper.className = "dynamic-card-node w-full min-h-[260px] h-auto flip-perspective-container transform transition-transform duration-200 shrink-0 block overflow-hidden";

        // Category icon class for the badge (icon · category · city)
        const catIconClass = getCategoryIconClass(spot.category);

        // Weather badge — disabled placeholder when coordinates are missing;
        // refreshAllWeatherBadges() will fill in real data after render.
        // No-coords: visible grey box, same min-width as the live weather badge
        // so both states stay horizontally consistent regardless of content.
        const weatherBadgeClass = !hasCoordinates
            ? 'bg-slate-700/40 text-slate-500'
            : 'bg-sky-500/10 text-sky-300';
        const weatherBadgeInitHTML = !hasCoordinates
            ? `<i class="fa-solid fa-cloud text-[10px]" style="opacity:0.35"></i><i class="fa-solid fa-slash text-[7px]" style="margin-left:-0.55em;opacity:0.35"></i>`
            : `<i class="fa-solid fa-cloud text-[10px] opacity-40"></i>`;

        cardWrapper.innerHTML = `
            <div class="flip-card-inner-rotator w-full h-full">

                <div class="flip-card-front-face w-full h-full p-4 rounded-2xl border flex flex-col justify-between ${isDone ? 'itin-done-card' : 'bg-slate-900 ' + (isHigh ? 'starred-gold-glow' : 'border-slate-800')}">
                    <div>
                        <div class="flex justify-between items-start gap-2 overflow-hidden">
                            <div class="min-w-0 flex-1">
                                <span class="inline-flex items-center gap-1.5 text-[9px] px-2 py-1 rounded-lg bg-slate-950 text-slate-400 font-bold border border-slate-800 max-w-full overflow-hidden ${isDone ? 'opacity-40' : ''}"><i class="fa-solid ${catIconClass} text-[8px] shrink-0"></i><span class="uppercase tracking-wider truncate">${spot.category || 'General'}</span><span class="text-slate-700 font-normal shrink-0">•</span><span class="uppercase tracking-wider text-slate-500 truncate">${spot.city || 'Global'}</span></span>
                                <h3 class="text-base font-bold ${isDone ? 'text-slate-500 line-through' : 'text-slate-200'} mt-1.5 truncate">${spot.spot_name}</h3>
                            </div>
                            <div class="flex items-stretch gap-1.5 shrink-0 max-w-[44%] overflow-hidden">
                                <span id="weather-badge-${spot.rowid}" class="inline-flex items-center justify-center gap-1 text-xs font-mono font-bold px-2 py-1 rounded-lg min-w-[3.25rem] shrink-0 ${weatherBadgeClass} ${isDone ? 'opacity-30' : ''}">${weatherBadgeInitHTML}</span>
                                <span id="dist-badge-${spot.rowid}" class="text-xs font-mono font-bold px-2 py-1 rounded-lg h-fit max-w-[5rem] truncate whitespace-nowrap ${isDone ? 'bg-slate-800/20 text-slate-600 opacity-40' : (!hasCoordinates ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' : 'bg-pink-500/10 text-pink-400')}">${spot.distStr}</span>
                            </div>
                        </div>
                        <div class="mt-3 bg-slate-950/40 p-2.5 rounded-xl border border-slate-900/60 min-h-[90px] overflow-hidden">
                            <p class="text-xs ${isDone ? 'text-slate-500 line-through' : 'text-slate-400'} leading-relaxed max-h-16 overflow-hidden pr-1" style="touch-action: pan-y;" ontouchstart="handleNoteTouchStartEvent(event, this.innerText)" ontouchmove="handleNoteTouchMoveEvent(event)" ontouchend="handleNoteTouchEndEvent(event)" onmousedown="handleNoteMouseDownEvent(event, this.innerText)" onmousemove="handleNoteMouseMoveEvent(event)" onmouseup="handleNoteMouseUpEvent(event)">${spot.notes || 'No custom notes'}</p>
                        </div>
                    </div>
                    <div class="flex flex-col gap-2 mt-3">
                        <div class="flex gap-2">
                            <a href="${spot.instagram_url || '#'}" target="_blank" class="flex-1 text-center text-xs font-bold py-3 rounded-xl flex items-center justify-center ${isDone ? 'bg-slate-800/40 border border-slate-700/30 text-slate-600 opacity-40 pointer-events-none' : 'bg-gradient-to-r from-pink-600 to-purple-600 text-white shadow-lg'}">Open Reference</a>
                            <button data-row-id="${spot.rowid}" onclick="handleAdaptiveDirectionClick(this, event)" class="px-4 flex items-center justify-center rounded-xl text-xs font-bold whitespace-nowrap h-12 ${isDone ? 'bg-slate-800/30 border border-slate-700/20 text-slate-600 flex-1 opacity-40 pointer-events-none' : (!hasValidMapDestination ? 'bg-slate-950 border border-slate-800 text-amber-400 text-sm font-black w-14 shrink-0' : 'bg-slate-950 border border-slate-800 text-slate-300 flex-1')}">
                                ${isDone ? '<i class="fa-solid fa-map mr-1.5 text-sm"></i> Open in Maps' : (!hasValidMapDestination ? '<i class="fa-solid fa-triangle-exclamation"></i>' : '<i class="fa-solid fa-map mr-1.5 text-sm"></i> Open in Maps')}
                            </button>
                        </div>
                        ${ticketLink.trim() !== "" && !isDone ? `<a href="${ticketLink}" target="_blank" class="w-full mt-1 bg-emerald-600 text-center text-xs font-bold py-2.5 rounded-xl text-white block">View Ticket Details</a>` : ''}
                        <div class="flex gap-2 mt-1 justify-end items-center">
                            <button onclick="handleManualInlineCardFlipExecution(event, '${uniqueCardContainerId}', 'forward')" class="px-2.5 py-1.5 rounded-lg text-[11px] font-black tracking-wide mr-auto ${isDone ? 'text-slate-600 bg-slate-950/50 border border-slate-800/30 opacity-40 pointer-events-none' : 'text-sky-400 bg-sky-500/10 border border-sky-500/20 active:bg-sky-500/20'}">
                                <i class="fa-solid fa-circle-info mr-1"></i> Details
                            </button>
                            <button onclick="updateCloudAction(${spot.rowid}, 'update_status', '${isDone ? 'Pending' : 'Done'}')" class="text-xs px-3 py-1.5 font-bold rounded-lg ${isDone ? 'bg-pink-600/10 border border-pink-600/20 text-pink-400 active:bg-pink-600/20' : 'bg-slate-950 border border-slate-800 text-slate-400 active:bg-slate-855'}">${isDone ? '<i class="fa-solid fa-arrow-rotate-left mr-1"></i> Undo' : '<i class="fa-solid fa-check mr-1"></i> Mark Done'}</button>
                            <button onclick="updateCloudAction(${spot.rowid}, 'toggle_priority', '${isHigh ? 'Normal' : 'Starred'}')" class="text-xs px-2 py-1.5 rounded-lg ${isDone ? 'bg-slate-950/50 border border-slate-800/30 text-slate-600 opacity-40 pointer-events-none' : 'bg-slate-950 border border-slate-800 text-amber-400'}">${isHigh ? '<i class="fa-solid fa-star-half-stroke mr-1"></i> Unstar' : '<i class="fa-solid fa-star mr-1"></i> Star'}</button>
                        </div>
                    </div>
                </div>
                <div class="flip-card-back-face w-full h-full p-4 rounded-2xl border bg-slate-900 ${isHigh ? 'starred-gold-glow' : 'border-slate-800'} flex flex-col justify-between overflow-hidden">
                    <div class="flex border-b border-slate-800/60 pb-1.5 shrink-0 items-center justify-between">
                        <span class="text-[10px] font-black uppercase text-slate-400 tracking-wider">Details</span>
                        <span class="text-[8px] text-slate-600 font-mono">ID: #${spot.rowid}</span>
                    </div>
                    <div class="flex-1 overflow-y-auto subtle-scrollbar my-2 pr-0.5 space-y-3 text-[11px]">
                        <p class="text-slate-300 leading-relaxed font-medium bg-slate-950/50 border border-slate-950 p-2.5 rounded-xl">${(spot.long_description && spot.long_description !== "N/A") ? spot.long_description : 'No background summary recorded'}</p>
                        
                        <div>
                            <span class="text-[8px] font-black uppercase tracking-widest text-slate-500 block mb-0.5">Schedule</span>
                            <div class="bg-slate-950/50 border border-slate-950 p-2.5 rounded-xl font-mono text-[10px] text-slate-400 space-y-0.5">${hoursHTMLTokens}</div>
                        </div>
                        ${(spot.booking_requirement && spot.booking_requirement !== "N/A" && spot.booking_requirement.toLowerCase() !== "none") ? `
                        <div class="p-2.5 bg-amber-500/5 border border-amber-500/20 rounded-xl">
                            <span class="text-[8px] font-black uppercase tracking-widest text-amber-400 block">Alert</span>
                            <span class="text-slate-300 leading-relaxed block mt-0.5">${spot.booking_requirement}</span>
                        </div>` : ''}
                    </div>
                    <div class="flex gap-2 justify-end pt-2 border-t border-slate-950 shrink-0 items-center">
                        <button onclick="handleManualInlineCardFlipExecution(event, '${uniqueCardContainerId}', 'backward')" class="text-slate-400 bg-slate-950 border border-slate-800/80 px-2.5 py-1.5 rounded-lg text-[11px] font-black tracking-wide mr-auto active:bg-sky-500/20">
                            <i class="fa-solid fa-arrow-left mr-1"></i> Back
                        </button>
                    </div>
                </div>
            </div>
        `;
        scrollContainerFrame.appendChild(cardWrapper);
    });

    const tailEndLabelDeckNode = document.createElement('div');
    tailEndLabelDeckNode.className = "dynamic-tailpiece-node w-full py-4 flex items-center justify-center gap-4 shrink-0 block px-4";
    tailEndLabelDeckNode.innerHTML = `
        <div class="flex-grow border-t border-slate-900 max-w-[40px]"></div>
        <span class="text-[9px] font-bold tracking-[0.15em] uppercase text-slate-600 whitespace-nowrap">End Of Filtered List</span>
        <div class="flex-grow border-t border-slate-900 max-w-[40px]"></div>
    `;
    scrollContainerFrame.appendChild(tailEndLabelDeckNode);

    const physicalScrollSpacer = document.createElement('div');
    physicalScrollSpacer.className = "dynamic-spacer-node h-16 shrink-0 block w-full";
    scrollContainerFrame.appendChild(physicalScrollSpacer);

    // Kick off async weather fetches — runs after the DOM is painted
    setTimeout(refreshAllWeatherBadges, 0);
}

function toggleSettingsMenu(show) {
    const drawer = document.getElementById('settingsDrawer');
    if (drawer) drawer.classList.toggle('hidden', !show);
    // When opening settings, force-close all other right-side drawers
    if (show) {
        document.getElementById('profileDrawer')?.classList.add('hidden');
        document.getElementById('tasksDrawer')?.classList.add('hidden');
    }
}

// ═══════════════════════════════════════════════════════════════════════════
//  ROUTE PLANNER — settings panel wiring
//  All rendering logic lives in map.js (sgActivateRoute / sgClearRoute).
//  This section owns only the settings UI state and user input parsing.
// ═══════════════════════════════════════════════════════════════════════════

let _rteInputTab = 'link';  // 'link' | 'coords'
let _rteMode     = 'car';   // 'car'  | 'foot' — default is Car

/** Switch between Google Maps Link input and manual Coordinates input. */
function rteSetInputTab(tab) {
    _rteInputTab = tab;
    const linkWrap   = document.getElementById('rteLinkInputWrap');
    const coordsWrap = document.getElementById('rteCoordsInputWrap');
    const linkBtn    = document.getElementById('rteLinkTabBtn');
    const coordsBtn  = document.getElementById('rteCoordsTabBtn');
    const isLink     = tab === 'link';

    linkWrap?.classList.toggle('hidden', !isLink);
    coordsWrap?.classList.toggle('hidden', isLink);

    // Active tab = blue-600/80 + white text; inactive = slate-900 + slate-400
    linkBtn?.classList.toggle('bg-blue-600/80', isLink);
    linkBtn?.classList.toggle('text-white',      isLink);
    linkBtn?.classList.toggle('bg-slate-900',    !isLink);
    linkBtn?.classList.toggle('text-slate-400',  !isLink);
    coordsBtn?.classList.toggle('bg-blue-600/80', !isLink);
    coordsBtn?.classList.toggle('text-white',      !isLink);
    coordsBtn?.classList.toggle('bg-slate-900',    isLink);
    coordsBtn?.classList.toggle('text-slate-400',  isLink);

    rteOnInputChange();
}

/** Toggle Car / On Foot travel mode. */
function rteSelectMode(mode) {
    _rteMode = mode;
    const carBtn  = document.getElementById('rteModeCarBtn');
    const footBtn = document.getElementById('rteModeFootBtn');

    const applyActive = (el, active) => {
        if (!el) return;
        el.classList.toggle('bg-blue-600',      active);
        el.classList.toggle('text-white',        active);
        el.classList.toggle('border-blue-500/50', active);
        el.classList.toggle('bg-slate-900',      !active);
        el.classList.toggle('text-slate-400',    !active);
        el.classList.toggle('border-slate-700',  !active);
    };
    applyActive(carBtn,  mode === 'car');
    applyActive(footBtn, mode === 'foot');
}

/** Enable/disable the Show Route button based on whether input is present. */
function rteOnInputChange() {
    const showBtn = document.getElementById('rteShowBtn');
    if (!showBtn) return;

    let hasInput = false;
    if (_rteInputTab === 'link') {
        hasInput = (document.getElementById('rteLinkInput')?.value?.trim().length || 0) > 10;
    } else {
        const s = (document.getElementById('rteStartInput')?.value?.trim().length || 0);
        const e = (document.getElementById('rteEndInput')?.value?.trim().length   || 0);
        hasInput = s > 2 && e > 2;
    }

    // UX-B-31 (batch 16, 21 Dec 2026): routes need the network. Before: offline, Show route stayed enabled and
    // failed after the tap with a raw error. Now: disabled with the reason under it; re-checked on online/offline.
    const offline = navigator.onLine === false;
    let note = document.getElementById('rteNetNote');
    if (!note) {
        // UX-0-15 (batch 59, 24 Dec 2026): the reason is the one inline banner (s2gBanner, was a .v6-rte-netnote line);
        // still the button's aria-describedby and still shown only offline.
        note = document.createElement('div'); note.id = 'rteNetNote'; note.className = 'v6-rte-nethost hidden';
        if (typeof window.s2gBanner === 'function') window.s2gBanner(note, { tone: 'info', icon: 'fa-cloud', text: 'Routes need a connection. Saved routes still show on the map.' });
        else note.textContent = 'Routes need a connection. Saved routes still show on the map.';
        showBtn.insertAdjacentElement('afterend', note);
    }
    note.classList.toggle('hidden', !offline);
    if (offline) showBtn.setAttribute('aria-describedby', 'rteNetNote'); else showBtn.removeAttribute('aria-describedby');
    hasInput = hasInput && !offline;

    showBtn.disabled = !hasInput;
    // Enabled = bright blue; disabled = dim blue/grey
    showBtn.classList.toggle('bg-blue-600/80',   hasInput);
    showBtn.classList.toggle('text-white',         hasInput);
    showBtn.classList.toggle('border-blue-500/40', hasInput);
    showBtn.classList.toggle('bg-blue-600/30',    !hasInput);
    showBtn.classList.toggle('text-slate-500',    !hasInput);
    showBtn.classList.toggle('border-blue-500/20', !hasInput);
}

/** Clear all Route Planner input fields and reset status. */
function rteClearInputs() {
    const linkEl   = document.getElementById('rteLinkInput');
    const startEl  = document.getElementById('rteStartInput');
    const endEl    = document.getElementById('rteEndInput');
    const statusEl = document.getElementById('rteStatus');
    if (linkEl)   linkEl.value  = '';
    if (startEl)  startEl.value = '';
    if (endEl)    endEl.value   = '';
    if (statusEl) { statusEl.textContent = ''; statusEl.classList.add('hidden'); }
    rteOnInputChange();  // disables Show Route button since inputs are now empty
    const pick = document.getElementById('rteSpotSelect'); if (pick) pick.value = '';
}

// ── UX-B-05 (batch 15, 21 Dec 2026): "From my location" / "To a saved spot" pickers ──────────────
// Before: a route needed a pasted Google Maps link or two typed coordinates. Now the common case
// (here → a saved spot) is two picks. Both fill the Coordinates fields, so rteShowRoute is unchanged.
function _rteStatus(msg, tone, act) {
    const el = document.getElementById('rteStatus'); if (!el) return;
    const icon = tone === 'is-error' ? 'fa-triangle-exclamation' : tone === 'is-busy' ? 'fa-circle-notch fa-spin' : tone === 'is-ok' ? 'fa-check' : 'fa-circle-info';
    el.className = `v6-rte-status ${tone || ''}`;
    el.innerHTML = msg ? `<i class="fa-solid ${icon}" aria-hidden="true"></i><span></span>` : '';
    if (msg) el.querySelector('span').textContent = msg;
    // UX-A-27 (batch 60): optional action on the feature's own line ("Location off · Turn on")
    if (msg && act && act.label) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'v6-btn v6-btn-ghost v6-rte-status-btn'; b.textContent = act.label;
        b.addEventListener('click', act.fn); el.appendChild(b);
    }
    el.classList.toggle('hidden', !msg);
}
// UX-A-27 (batch 60, 24 Dec 2026): "From my location" says "Location off · Turn on" instead of only failing.
// Before: blocked / off → "Location is off or not allowed. Type the start as coordinates…" with nothing to tap.
// Now: the same coordinates hint plus a Turn on button (ask / platform steps); once a fix arrives the start is
// filled in automatically (polls for up to 30 s while the route sheet is open).
function _rteLocOff() {
    const LO = window.s2gLocOff;
    const lead = LO ? LO.label() : 'Location off';
    const can = !LO || LO.canTurnOn();
    _rteStatus(`${lead} · type the start as coordinates, e.g. 48.8584, 2.2945, or turn location on.`, 'is-error', can ? { label: 'Turn on', fn: () => {
        if (LO) LO.turnOn();
        let n = 0; clearInterval(_rteLocOff._t);
        _rteLocOff._t = setInterval(() => {
            n++;
            const ok = typeof _s2gHasRealFix !== 'undefined' && _s2gHasRealFix && userLat && userLon;
            if (ok) { clearInterval(_rteLocOff._t); _rteFillCoords('start', userLat, userLon, 'My location'); _rteStatus('Start set to your location.', 'is-ok'); }
            else if (n > 30) clearInterval(_rteLocOff._t);
        }, 1000);
    } } : null);
}
// UX-B-29 (batch 16, 21 Dec 2026): remember what each picker filled in, so the route HUD can say
// "My location → Louvre" (kept only while the field still holds the value the picker wrote).
const _rteNames = { start: null, end: null };
function _rteFillCoords(which, lat, lon, label) {
    if (_rteInputTab !== 'coords') rteSetInputTab('coords');
    const el = document.getElementById(which === 'start' ? 'rteStartInput' : 'rteEndInput');
    if (el) el.value = `${(+lat).toFixed(6)}, ${(+lon).toFixed(6)}`;
    _rteNames[which] = label && el ? { label: String(label).slice(0, 60), value: el.value } : null;
    rteOnInputChange();
}
function _rteNameFor(which) {
    const n = _rteNames[which];
    const el = document.getElementById(which === 'start' ? 'rteStartInput' : 'rteEndInput');
    return n && el && el.value.trim() === n.value ? n.label : null;
}
/** Place name from one /maps/dir/ segment of a Google Maps link, or null if it is only coordinates. */
function _rteLinkNames(raw) {
    try {
        const m = new URL(raw.trim()).pathname.match(/\/maps\/dir\/([^/]+)\/([^/]+)/);
        if (!m) return { start: null, end: null };
        const nm = seg => {
            const t = decodeURIComponent(seg.replace(/\+/g, ' ')).trim();
            if (!t || _rteParseLatLon(t)) return null;
            return t.split(',')[0].trim().slice(0, 60) || null;
        };
        return { start: nm(m[1]), end: nm(m[2]) };
    } catch (_) { return { start: null, end: null }; }
}
/** Fill the start with the phone's position. GPS is asked for only when this is tapped (IOS-76). */
function rteUseMyLocation() {
    // UX-A-02 (batch 38): first use on a phone that was never asked → one-line why first
    if (window.s2gLocationNeedsAsk && window.s2gLocationNeedsAsk()) { window.s2gLocationGate(rteUseMyLocation); return; }
    if (typeof _s2gHasRealFix !== 'undefined' && _s2gHasRealFix && userLat && userLon) {
        _rteFillCoords('start', userLat, userLon, 'My location');
        _rteStatus('Start set to your location.', 'is-ok');
        return;
    }
    if (!navigator.geolocation) { _rteStatus("This phone can't share its location. Type the start as coordinates, e.g. 48.8584, 2.2945.", 'is-error'); return; }
    if (window.s2gLocationState && window.s2gLocationState() === 'blocked') { if (_rteInputTab !== 'coords') rteSetInputTab('coords'); _rteLocOff(); return; }   // UX-A-27 (batch 60)
    _rteStatus('Finding your location…', 'is-busy');
    navigator.geolocation.getCurrentPosition(pos => {
        _rteFillCoords('start', pos.coords.latitude, pos.coords.longitude, 'My location');
        _rteStatus('Start set to your location.', 'is-ok');
    }, () => {
        if (_rteInputTab !== 'coords') rteSetInputTab('coords');
        _rteLocOff();   // UX-A-27 (batch 60): was "Location is off or not allowed. Type the start as coordinates…" (no action)
    }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
}
/** List saved spots that have their own coordinates, cities you're viewing first. */
function rteFillSpotPicker() {
    const sel = document.getElementById('rteSpotSelect'); if (!sel) return;
    const rows = (Array.isArray(travelSpots) ? travelSpots : []).filter(s =>
        (typeof _s2gHasRealCoords === 'function' ? _s2gHasRealCoords(s) : (parseFloat(s.latitude) && parseFloat(s.longitude))));
    const key = rows.length + ':' + (rows[0] && rows[0].rowid);
    if (sel.dataset.key === key) return;            // already filled for this library
    sel.dataset.key = key;
    const active = (typeof checkedCitiesStateArray !== 'undefined' && Array.isArray(checkedCitiesStateArray)) ? checkedCitiesStateArray : [];
    const byCity = new Map();
    rows.forEach(s => { const c = String(s.city || '').trim() || 'Other'; if (!byCity.has(c)) byCity.set(c, []); byCity.get(c).push(s); });
    const cities = [...byCity.keys()].sort((a, b) => (active.includes(b) - active.includes(a)) || a.localeCompare(b));
    const esc = t => String(t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
    sel.innerHTML = `<option value="">${rows.length ? 'To a saved spot…' : 'No saved spots with a map location'}</option>` +
        cities.map(c => `<optgroup label="${esc(c)}">` + byCity.get(c)
            .sort((a, b) => String(a.spot_name || '').localeCompare(String(b.spot_name || '')))
            .map(s => `<option value="${esc(s.rowid)}">${esc(s.spot_name || 'Unnamed spot')}${String(s.status || '').toLowerCase().trim() === 'done' ? ' (done)' : ''}</option>`).join('') + '</optgroup>').join('');
}
function rteUseSavedSpot(sel) {
    const s = (travelSpots || []).find(r => String(r.rowid) === String(sel.value));
    if (!s) return;
    const c = (typeof _resolveSpotCoords === 'function') ? _resolveSpotCoords(s) : { lat: parseFloat(s.latitude), lon: parseFloat(s.longitude) };
    if (!c) return;
    _rteFillCoords('end', c.lat, c.lon, s.spot_name || null);
    const startEmpty = !(document.getElementById('rteStartInput')?.value || '').trim();
    _rteStatus(startEmpty ? `End set to ${s.spot_name || 'this spot'}. Now pick a start.` : `End set to ${s.spot_name || 'this spot'}.`, 'is-ok');
}

/**
 * Called by the "Show Route" button.
 * Parses the user's input, resolves coordinates, then delegates to
 * sgActivateRoute() in map.js which calls OSRM and draws the polylines.
 */
async function rteShowRoute() {
    const showBtn  = document.getElementById('rteShowBtn');
    const statusEl = document.getElementById('rteStatus');

    // UX-B-06 (18 Dec 2026): 13 px status with an icon (not colour alone), announced politely,
    // and errors that say how to fix them. Before: 9 px coloured text, no live region, raw
    // messages such as "OSRM error 400: …".
    const setStatus = (msg, cls = 'text-slate-400') => {
        if (!statusEl) return;
        const tone = /red/.test(cls) ? 'is-error' : /emerald|green/.test(cls) ? 'is-ok' : /blue/.test(cls) ? 'is-busy' : '';
        const icon = tone === 'is-error' ? 'fa-triangle-exclamation' : tone === 'is-ok' ? 'fa-check' : tone === 'is-busy' ? 'fa-circle-notch fa-spin' : 'fa-circle-info';
        statusEl.className = `v6-rte-status ${tone}`;
        statusEl.innerHTML = msg ? `<i class="fa-solid ${icon}" aria-hidden="true"></i><span></span>` : '';
        if (msg) statusEl.querySelector('span').textContent = msg;
        statusEl.classList.toggle('hidden', !msg);
    };
    const friendly = (m) => {
        const t = String(m || '');
        if (/OSRM|HTTP \d|status \d|failed to fetch|network/i.test(t)) { console.warn('[Route] ', t); return navigator.onLine === false ? "Can't plan a route offline. Try again when you're connected." : "We couldn't plan that route. Check your connection and that both places are on a road, then try again."; }   // UX-B-31 (batch 16)
        return t;
    };

    setStatus('Finding route…', 'text-blue-400');
    if (showBtn) showBtn.disabled = true;

    let start = null;
    let end   = null;
    let names = { start: null, end: null };

    try {
        if (_rteInputTab === 'link') {
            const raw = document.getElementById('rteLinkInput')?.value?.trim() || '';
            if (!raw) throw new Error('Paste a Google Maps directions link first.');

            // Shortened links can't be parsed client-side
            if (raw.includes('goo.gl') || raw.includes('maps.app')) {
                throw new Error("That's a short link. Open it in Google Maps, then copy the full address from the browser bar.");
            }

            setStatus('Parsing link…', 'text-blue-400');
            const parsed = await _rteParseGoogleMapsUrl(raw);
            if (!parsed) {
                throw new Error("That link has no start and end we can read. Use a Google Maps directions link, or the Coordinates tab.");
            }
            start = parsed.start;
            end   = parsed.end;
            names = _rteLinkNames(raw);   // UX-B-29 (batch 16)

        } else {
            const sv = document.getElementById('rteStartInput')?.value?.trim() || '';
            const ev = document.getElementById('rteEndInput')?.value?.trim()   || '';
            start = _rteParseLatLon(sv);
            end   = _rteParseLatLon(ev);
            if (!start) throw new Error('Check the start: use "48.8584, 2.2945" or 48°51\'30"N 2°17\'40"E.');
            if (!end)   throw new Error('Check the end: use "48.8584, 2.2945" or 48°51\'30"N 2°17\'40"E.');
            names = { start: _rteNameFor('start'), end: _rteNameFor('end') };   // UX-B-29 (batch 16)
        }

        setStatus('Fetching routes…', 'text-blue-400');
        const result = await sgActivateRoute({ start, end, mode: _rteMode, fromName: names.start, toName: names.end });

        if (result.ok) {
            // Batch 6: say what was planned — mode, distance, time — and flag an estimated time.
            const modeLabel = result.mode === 'foot' ? 'Walking' : 'Driving';
            const dist = (typeof _rteFormatDistance === 'function') ? _rteFormatDistance(result.distance) : '';
            const dur  = (typeof _rteFormatDuration === 'function') ? _rteFormatDuration(result.duration) : '';
            const altNote   = result.routeCount > 1
                ? ` · ${result.routeCount - 1} other route${result.routeCount > 2 ? 's' : ''} shown`
                : '';
            const est = result.estimated ? ' · time estimated at walking pace' : '';
            setStatus(`${modeLabel} · ${dist} · about ${dur}${est}${altNote}`, 'text-emerald-400');
        } else if (result.reason === 'foot_unavailable') {
            const km = (typeof _rteFormatDistance === 'function') ? _rteFormatDistance(result.straight) : '';
            throw new Error(navigator.onLine === false
                ? "Can't plan a route offline. Try again when you're connected."
                : `Walking route unavailable right now. Straight-line distance: ${km}. Try again in a minute.`);
        } else {
            throw new Error(result.reason || 'No route found');
        }

    } catch (err) {
        setStatus(friendly(err && err.message) || "We couldn't plan that route. Try again.", 'text-red-400');
        if (showBtn) showBtn.disabled = false;
        rteOnInputChange();  // re-evaluate enabled state
    }
}

/** Open/close the profile drawer (greeting capsule → person icon tap). */
function toggleProfileDrawer(show) {
    const drawer = document.getElementById('profileDrawer');
    if (drawer) drawer.classList.toggle('hidden', !show);

    if (show) {
        // When opening profile drawer, force-close settings (mutually exclusive)
        const sd = document.getElementById('settingsDrawer');
        if (sd) sd.classList.add('hidden');

        const switchUserBox    = document.getElementById('settingsSwitchUserDropdown');
        const mainSelectionBox = document.getElementById('user-dropdown-select');
        if (switchUserBox && mainSelectionBox) {
            if (switchUserBox.options.length <= 1 && mainSelectionBox.options.length > 1) {
                switchUserBox.innerHTML = mainSelectionBox.innerHTML;
            }
            if (currentUser) switchUserBox.value = currentUser;
        }
        // Reset rename input and validation state each time the drawer opens
        resetProfileRenameValidationUI();
    }
}

function setupNetworkListeners() { 
    window.addEventListener('online', updateNetworkStatusHUD); 
    window.addEventListener('offline', updateNetworkStatusHUD); 
}
// UX-B-31 (batch 16): the route sheet's Show route button follows the connection without a reload
window.addEventListener('online',  () => { if (typeof rteOnInputChange === 'function') rteOnInputChange(); });
window.addEventListener('offline', () => { if (typeof rteOnInputChange === 'function') rteOnInputChange(); });

function updateNetworkStatusHUD() {
    const indicator = document.getElementById('networkIndicator');
    const syncText = document.getElementById('syncText');
    if(!indicator || !syncText) return;
    if (navigator.onLine) {
        indicator.className = "w-1.5 h-1.5 rounded-full bg-emerald-500";
        syncText.className = "text-[9px] font-mono text-slate-500";
        syncText.innerText = "Up to date";   // UX-A-14 (batch 24): was "Synced Live Data"
    } else {
        indicator.className = "w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse";
        syncText.className = "text-[9px] font-mono text-amber-400 font-black tracking-wide";
        syncText.innerText = "Offline";
    }
}

/* ── User Greeting Capsule ────────────────────────────────────────────────────
   Shows "Hey! <currentUser>" in the HUD capsule next to the refresh button.
   If the text overflows the viewport, it enables a seamless marquee using the
   same doubled-copy translateX(-50%) technique as the weather ticker.
   Status dot: emerald = online, red + breathing pulse = offline.
────────────────────────────────────────────────────────────────────────────── */
function _updateUserStatusDot() {
    const dot = document.getElementById('userOnlineStatusDot');
    if (!dot) return;
    const online = navigator.onLine;
    dot.style.background = online ? '#10b981' : '#ef4444'; // emerald-500 / red-500
    dot.classList.toggle('user-dot-offline-pulse', !online);
}

function updateUserGreetingCapsule() {
    const name  = (currentUser || 'Guest').trim();
    // One repeating unit: "Hey! Name  •  " (bullet separator)
    const copy  = 'Hey! ' + name + '   •   ';

    const ticker = document.getElementById('userGreetingTicker');
    if (!ticker) return;

    // Always run as a continuous bus-sign marquee.
    // Two identical copies sit side-by-side; translateX(-50%) scrolls
    // exactly one copy-width, then the loop restarts invisibly.
    ticker.style.cssText = 'display:flex;width:max-content;will-change:transform;';
    ticker.innerHTML =
        '<span>' + copy + '</span>' +
        '<span aria-hidden="true">' + copy + '</span>';

    // Derive duration from rendered width so speed stays ~20 px/s.
    // Minimum 7 s keeps very short names feeling leisurely.
    requestAnimationFrame(() => requestAnimationFrame(() => {
        const oneW = ticker.scrollWidth / 2;
        const dur  = Math.max(7, (oneW / 20)).toFixed(2);
        ticker.style.animation = 'userGreetingScroll ' + dur + 's linear infinite';
        _updateUserStatusDot();
    }));
}
// Keep status dot live when connectivity changes
window.addEventListener('online',  _updateUserStatusDot);
window.addEventListener('offline', _updateUserStatusDot);

// ═══════════════════════════════════════════════════════════════════════════
// ── HUD CYCLE CONTROLLER ────────────────────────────────────────────────────
//
// The slot below the app title cycles between two rows:
//   Row 0 — Synced Live Data (networkIndicator + syncText)
//   Row 1 — GPS Status      (compact gpsBadgeButton)
//
// A soft vertical translateY transition (defined in style.css on #hudCycleInner)
// gives the slot-machine / jackpot roll feel.
//
// Priority rules:
//   • GPS NOT active (syncing / off / error)  → GPS row persistent, no cycling
//   • Manual sync in-flight                   → Sync row locked, no cycling
//   • GPS badge recently tapped               → GPS row locked until modal closes
//   • Normal (GPS active, no locks)           → 4 s per row, looping
//
// Zero changes to GPS logic, sync logic, or button handlers.
// The hooks below are called by syncData() and map.js via typeof guards.
// ═══════════════════════════════════════════════════════════════════════════

let _hudCycleTimer      = null;   // setInterval handle
let _hudCycleIndex      = 0;      // 0 = sync row, 1 = GPS row
let _hudCycleSyncLocked = false;  // true while a manual sync is in-flight
let _hudCycleGpsPaused  = false;  // true while GPS badge interaction is active
const _HUD_ROW_H        = 16;     // px — must match each row's height in the HTML
const _HUD_CYCLE_MS     = 4000;   // ms each item stays visible before cycling

/**
 * Translate the #hudCycleInner wrapper to show the given row.
 * @param {0|1} index
 * @param {boolean} [instant]  if true, bypass the CSS transition for immediate snaps
 */
function _hudShowSlot(index, instant) {
    const inner = document.getElementById('hudCycleInner');
    if (!inner) return;
    if (instant) {
        inner.style.transition = 'none';
        inner.style.transform  = `translateY(${-index * _HUD_ROW_H}px)`;
        void inner.offsetHeight; // force reflow before re-enabling transition
        inner.style.transition = '';
    } else {
        inner.style.transform = `translateY(${-index * _HUD_ROW_H}px)`;
    }
    _hudCycleIndex = index;
}

/**
 * Returns true only when cycling is permitted.
 * GPS must be in 'active' (emerald) state AND no sync/tap locks are active.
 */
function _hudCanCycle() {
    if (_hudCycleSyncLocked || _hudCycleGpsPaused) return false;
    const btn = document.getElementById('gpsBadgeButton');
    // updateGpsHudStatus() in map.js sets 'emerald' colour when GPS is active.
    return !!btn && btn.className.includes('emerald');
}

/** (Re)start the cycling setInterval. */
function _hudStartCycle() {
    _hudStopCycle();
    _hudCycleTimer = setInterval(() => {
        if (_hudCanCycle()) {
            _hudShowSlot((_hudCycleIndex + 1) % 2, false);
        } else if (_hudCycleIndex !== 1) {
            // GPS is not active — snap to GPS row and hold there
            _hudShowSlot(1, false);
        }
        // If already on GPS row and GPS is not active, nothing to do
    }, _HUD_CYCLE_MS);
}

function _hudStopCycle() {
    if (_hudCycleTimer) { clearInterval(_hudCycleTimer); _hudCycleTimer = null; }
}

// ── Public hooks ────────────────────────────────────────────────────────────

/**
 * Lock the HUD on the sync row while a manual sync is in-flight.
 * Called by syncData() when isManualForce === true.
 */
function hudCycleLockForSync() {
    _hudCycleSyncLocked = true;
    _hudStopCycle();
    _hudShowSlot(0, false); // show sync row ("Checking cloud...")
}

/**
 * Release the sync lock once the result has settled.
 * Shows the sync row for 2 s then resumes normal cycling.
 * Called by syncData() in its finally block.
 */
function hudCycleUnlockAfterSync() {
    _hudCycleSyncLocked = false;
    _hudShowSlot(0, true); // snap to sync row (timer restarts from row 0)
    setTimeout(() => {
        if (_hudCycleSyncLocked) return; // another sync began — leave it alone
        if (_hudCanCycle()) {
            _hudStartCycle();
        } else {
            // GPS is not active — go to GPS row persistently
            _hudShowSlot(1, false);
            _hudStartCycle(); // keep interval alive to react when GPS goes active
        }
    }, 2000);
}

/**
 * Pause cycling when the GPS badge is tapped.
 * Stays paused until the GPS error modal closes, or 4 s if no modal opens
 * (e.g. a plain recenter tap when GPS is already active).
 * Called by handleGpsBadgeClickAction() in map.js.
 */
function hudCyclePauseForGpsTap() {
    _hudCycleGpsPaused = true;
    _hudStopCycle();
    _hudShowSlot(1, false); // keep GPS row visible while the user is interacting

    const modal = document.getElementById('gpsInstructionsOverlayModal');
    if (!modal) {
        // No modal element found — just resume after 4 s
        setTimeout(() => { _hudCycleGpsPaused = false; if (!_hudCycleSyncLocked) _hudStartCycle(); }, 4000);
        return;
    }

    // Give the modal 200 ms to open (it opens synchronously, but this guards
    // any deferred show logic) then watch for it to close via MutationObserver.
    setTimeout(() => {
        if (!modal.classList.contains('hidden')) {
            // Modal is open — release the pause when it hides
            const obs = new MutationObserver(() => {
                if (modal.classList.contains('hidden')) {
                    obs.disconnect();
                    _hudCycleGpsPaused = false;
                    if (!_hudCycleSyncLocked) _hudStartCycle();
                }
            });
            obs.observe(modal, { attributes: true, attributeFilter: ['class'] });
        } else {
            // Modal did not open (recenter tap) — resume after 4 s
            setTimeout(() => { _hudCycleGpsPaused = false; if (!_hudCycleSyncLocked) _hudStartCycle(); }, 4000);
        }
    }, 200);
}

/**
 * Notification hook called by updateGpsHudStatus() in map.js after every
 * GPS state change.  Immediately snaps to the GPS row if GPS is not active,
 * or lets the running interval pick up the active state naturally.
 */
function onHudGpsStateChange() {
    if (!_hudCanCycle()) {
        // GPS is off / syncing — show GPS row persistently
        _hudStopCycle();
        _hudShowSlot(1, false);
        _hudStartCycle(); // keep running to react when GPS eventually goes active
    } else {
        // GPS just became active — ensure the interval is running
        if (!_hudCycleTimer) _hudStartCycle();
    }
}

// ═══════════════════════════════════════════════════════════════════════════
//  SETTINGS MODAL SYSTEM
//  Three themed modals replace all native alert/confirm/prompt calls that
//  originate from the settings drawer flow.
// ═══════════════════════════════════════════════════════════════════════════

let _sConfirmCb          = null;  // stored callback for executeSettingsConfirmAction
let _sConfirmShowLoading  = false; // when true, executeSettingsConfirmAction shows loading state
let _sConfirmLoadingLabel = '';    // text shown in the button during loading (no dots suffix)
let _sConfirmDotsInterval = null;  // setInterval handle for animated dots
let _sConfirmCancelCb    = null;  // optional — when set, X dismisses to its target instead of toggleSettingsMenu

/**
 * Open the reusable confirm modal.
 * @param {object} cfg - { faIcon, iconBg, iconColor, topBar, title, body,
 *                         btnLabel, btnClass, callback,
 *                         showLoading, loadingLabel }
 *   showLoading  {boolean} — when true the modal stays open after the button
 *                            is pressed, shows an animated loading state, and
 *                            only closes once the async callback resolves.
 *   loadingLabel {string}  — text shown in the button during loading
 *                            (dots are appended automatically). Defaults to
 *                            the btnLabel value.
 */
function openSettingsConfirmModal(cfg) {
    document.getElementById('sConfirmIconWrap').className =
        `w-12 h-12 rounded-2xl flex items-center justify-center text-xl ${cfg.iconBg || 'bg-red-500/10'}`;
    document.getElementById('sConfirmIconEl').className =
        `fa-solid ${cfg.faIcon} ${cfg.iconColor || 'text-red-400'}`;
    document.getElementById('sConfirmTopBar').className =
        `h-0.5 w-full ${cfg.topBar || 'bg-gradient-to-r from-pink-500 to-violet-500'}`;
    document.getElementById('sConfirmTitle').textContent = cfg.title;
    document.getElementById('sConfirmBody').textContent  = cfg.body;
    const btn = document.getElementById('sConfirmActionBtn');
    btn.disabled     = false; // always reset — loading state sets disabled=true and className reassignment doesn't clear DOM properties
    btn.textContent  = cfg.btnLabel;
    btn.className    = `w-full py-3 ${cfg.btnClass || 'bg-gradient-to-r from-red-600 to-rose-700'} font-black text-xs uppercase tracking-wider rounded-xl text-white active:scale-95 transition-transform shadow-lg`;
    _sConfirmCb          = cfg.callback || null;
    _sConfirmCancelCb    = cfg.cancelCallback || null;
    // UX-A-06: optional secondary action + custom cancel label
    const altBtn = document.getElementById('sConfirmAltBtn');
    _sConfirmAltCb = cfg.altCallback || null;
    if (altBtn) { altBtn.textContent = cfg.altLabel || ''; altBtn.classList.toggle('hidden', !cfg.altLabel); }
    const cancelBtn = document.getElementById('sConfirmCancelBtn');
    if (cancelBtn) cancelBtn.textContent = cfg.cancelLabel || 'Cancel';
    _sConfirmShowLoading  = !!cfg.showLoading;
    _sConfirmLoadingLabel = cfg.loadingLabel || cfg.btnLabel || 'Processing';
    document.getElementById('settingsConfirmModal').classList.remove('hidden');
}

let _sConfirmAltCb = null;
function executeSettingsConfirmAlt() {
    const cb = _sConfirmAltCb;
    closeSettingsConfirmModal();
    if (typeof cb === 'function') cb();
}

function closeSettingsConfirmModal() {
    // Always clean up loading state before hiding
    _exitConfirmModalLoadingState();
    document.getElementById('settingsConfirmModal').classList.add('hidden');
    _sConfirmCb          = null;
    _sConfirmCancelCb    = null;
    _sConfirmShowLoading  = false;
    _sConfirmLoadingLabel = '';
}

function cancelSettingsConfirmModal() {
    // X button dismiss — navigate back to whoever opened the modal.
    // Guard: do nothing if currently in a loading state (X is visually disabled
    // but belt-and-suspenders here in case it fires via keyboard or AT).
    if (_sConfirmDotsInterval !== null) return;
    // Save cancel callback before closeSettingsConfirmModal nulls it out.
    const cancelCb = _sConfirmCancelCb;
    closeSettingsConfirmModal();
    if (cancelCb) {
        cancelCb();
    } else {
        toggleSettingsMenu(true);
    }
}

async function executeSettingsConfirmAction() {
    const cb = _sConfirmCb;
    if (!cb) return;

    if (_sConfirmShowLoading) {
        // ── Async path: keep modal open, lock it down, await the callback ──
        _enterConfirmModalLoadingState();
        try {
            await cb();
        } catch (err) {
            console.error('Settings confirm action error:', err);
        } finally {
            // Clean up loading UI; the callback is responsible for opening the
            // result modal. We close the confirm modal last so it dissolves
            // cleanly behind whatever the callback already rendered.
            closeSettingsConfirmModal();
        }
    } else {
        // ── Synchronous path: original behaviour ────────────────────────────
        closeSettingsConfirmModal();
        cb();
    }
}

// ─── Confirm modal loading-state helpers ──────────────────────────────────────

function _enterConfirmModalLoadingState() {
    const modal = document.getElementById('settingsConfirmModal');
    if (!modal) return;

    // Lock the X button — user must wait for the operation to complete
    const xBtn = modal.querySelector('button[onclick="cancelSettingsConfirmModal()"]');
    if (xBtn) {
        xBtn.disabled = true;
        xBtn.classList.add('opacity-30', 'pointer-events-none');
    }

    // Switch action button to animated loading text
    const actionBtn = document.getElementById('sConfirmActionBtn');
    if (actionBtn) {
        actionBtn.disabled = true;
        actionBtn.classList.remove('active:scale-95');
        actionBtn.classList.add('opacity-70', 'cursor-not-allowed', 'pointer-events-none');
        const base = _sConfirmLoadingLabel;
        let dots = 0;
        actionBtn.textContent = base;
        _sConfirmDotsInterval = setInterval(() => {
            dots = (dots + 1) % 4;
            actionBtn.textContent = base + '.'.repeat(dots);
        }, 450);
    }
}

function _exitConfirmModalLoadingState() {
    // Stop animated dots
    if (_sConfirmDotsInterval !== null) {
        clearInterval(_sConfirmDotsInterval);
        _sConfirmDotsInterval = null;
    }
    const modal = document.getElementById('settingsConfirmModal');
    if (!modal) return;

    // Restore X button
    const xBtn = modal.querySelector('button[onclick="cancelSettingsConfirmModal()"]');
    if (xBtn) {
        xBtn.disabled = false;
        xBtn.classList.remove('opacity-30', 'pointer-events-none');
    }

    // Restore action button — className reassignment in openSettingsConfirmModal
    // clears visual classes but NOT the disabled DOM property, so we must reset
    // it here explicitly to ensure subsequent modal uses work correctly.
    const actionBtn = document.getElementById('sConfirmActionBtn');
    if (actionBtn) {
        actionBtn.disabled = false;
        actionBtn.classList.remove('opacity-70', 'cursor-not-allowed', 'pointer-events-none');
    }
}

/** Purge modal helpers */
function openSettingsPurgeModal() {
    const inp = document.getElementById('purgePasswordInput');
    const err = document.getElementById('purgePasswordError');
    if (inp) { inp.value = ''; inp.removeAttribute('aria-invalid'); }   // UX-A-13 (batch 54)
    if (err) err.classList.add('hidden');
    document.getElementById('settingsPurgeModal').classList.remove('hidden');
    if (inp) setTimeout(() => inp.focus(), 120);
}
function closeSettingsPurgeModal() {
    // Programmatic close (after action) — no settings reopen needed
    document.getElementById('settingsPurgeModal').classList.add('hidden');
    const inp = document.getElementById('purgePasswordInput');
    if (inp) { inp.value = ''; inp.removeAttribute('aria-invalid'); }   // UX-A-13 (batch 54)
    document.getElementById('purgePasswordError').classList.add('hidden');
}
function cancelSettingsPurgeModal() {
    // X button dismiss — navigate back to settings drawer
    closeSettingsPurgeModal();
    toggleSettingsMenu(true);
}

// UX-A-13 (batch 54, 24 Dec 2026): show an error inside the admin password dialog without closing it.
function _s2gPurgeInlineError(msg) {
    const inp = document.getElementById('purgePasswordInput');
    const err = document.getElementById('purgePasswordError');
    const errTxt = document.getElementById('purgePasswordErrorText');
    if (errTxt) errTxt.textContent = msg;
    if (err) err.classList.remove('hidden');
    if (inp) { inp.setAttribute('aria-invalid', 'true'); inp.focus(); try { inp.select(); } catch (_) {} }
}

/** Execute the purge request once user submits password */
async function executePurgeWithPassword() {
    const inp = document.getElementById('purgePasswordInput');
    const err = document.getElementById('purgePasswordError');
    const errTxt = document.getElementById('purgePasswordErrorText');
    const btn = document.getElementById('sPurgeActionBtn');

    const password = inp ? inp.value.trim() : '';
    if (!password) {
        _s2gPurgeInlineError('Enter the admin password.');   // UX-A-13 (batch 54): was "Password cannot be blank."
        return;
    }

    // Loading state
    const origHTML = btn.innerHTML;
    btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin mr-1.5"></i>Deleting…';
    btn.disabled = true;
    err.classList.add('hidden');

    try {
        const response = await fetch(BACKEND_URL, {
            method: 'POST',
            mode: 'cors',
            body: JSON.stringify({
                action: 'purge_server_history',
                user: currentUser || 'System Admin',
                confirm: 'PURGE',   // UX-A-13 (batch 57, 24 Dec 2026): the batch 57 script needs this as well as the password
                password
            })
        });
        const outcome = await response.json();

        // UX-A-13 (batch 54, 24 Dec 2026): a wrong password keeps the dialog (and Settings behind it) open.
        // Before: the dialog AND Settings closed, then a separate "Wrong password" modal appeared, so a typo meant
        // re-opening Settings, re-revealing the hidden admin row and retyping. Now: inline error under the field
        // (role="alert"), the field is marked invalid and selected for retyping, focus stays in the dialog.
        if (outcome.result === 'auth_failed') {
            _s2gPurgeInlineError('That password isn\u2019t right. Nothing was deleted. Check it and try again.');
            return;
        }

        closeSettingsPurgeModal();
        toggleSettingsMenu(false);

        if (outcome.result === 'success') {
            syncData(true);
            // UX-A-13 (batch 57): exact counts from the batch 57 script (profiles are kept); old script → old wording
            const body = typeof outcome.history_rows_deleted === 'number'
                ? `${outcome.history_rows_deleted} history ${outcome.history_rows_deleted === 1 ? 'row' : 'rows'} deleted. Profiles kept: ${outcome.users_kept}. Spots and trips weren\u2019t touched.`
                : 'Server records and logs have been cleared.';
            openSettingsResultModal('success', 'Online history deleted', body);
        } else {
            openSettingsResultModal('error', 'Couldn\u2019t delete', outcome.error || 'The server gave an unexpected answer. Nothing was confirmed as deleted.');
        }
    } catch (err) {
        console.error('Purge failure:', err);
        // UX-A-13 (batch 54): no connection is also fixable in place — keep the dialog open (was: closed + modal).
        _s2gPurgeInlineError('Couldn\u2019t reach the server. Nothing was deleted. Check your connection and try again.');
    } finally {
        btn.innerHTML = origHTML;
        btn.disabled = false;
    }
}

/**
 * Open the generic result / feedback modal.
 * @param {'success'|'error'|'info'} type
 */
function openSettingsResultModal(type, title, body) {
    const iconWrap = document.getElementById('sResultIconWrap');
    const iconEl   = document.getElementById('sResultIconEl');
    const topBar   = document.getElementById('sResultTopBar');

    if (type === 'success') {
        iconWrap.className = 'w-12 h-12 rounded-2xl flex items-center justify-center text-xl bg-emerald-500/10';
        iconEl.className   = 'fa-solid fa-circle-check text-emerald-400';
        topBar.className   = 'h-0.5 w-full bg-gradient-to-r from-emerald-500 to-teal-500';
    } else if (type === 'error') {
        iconWrap.className = 'w-12 h-12 rounded-2xl flex items-center justify-center text-xl bg-red-500/10';
        iconEl.className   = 'fa-solid fa-circle-xmark text-red-400';
        topBar.className   = 'h-0.5 w-full bg-gradient-to-r from-red-500 to-rose-500';
    } else {
        iconWrap.className = 'w-12 h-12 rounded-2xl flex items-center justify-center text-xl bg-slate-700/40';
        iconEl.className   = 'fa-solid fa-circle-info text-slate-400';
        topBar.className   = 'h-0.5 w-full bg-gradient-to-r from-pink-500 to-violet-500';
    }

    document.getElementById('sResultTitle').textContent = title;
    document.getElementById('sResultBody').textContent  = body;
    document.getElementById('settingsResultModal').classList.remove('hidden');
}
function closeSettingsResultModal() {
    document.getElementById('settingsResultModal').classList.add('hidden');
}

// ─── Missing settings action functions ───────────────────────────────────────

/** Clear all saved itinerary data — replaces native confirm/alert */
function triggerClearItineraryData() {
    openSettingsConfirmModal({
        faIcon: 'fa-trash-can', iconBg: 'bg-red-500/10', iconColor: 'text-red-400',
        topBar: 'h-0.5 w-full bg-gradient-to-r from-red-500 to-rose-500',
        // UX-A-13 (batch 24, 23 Dec 2026): say what really happens. Before: "Clear all itineraries? Every saved
        // itinerary and day plan will be deleted. This can't be undone." — but only this phone's copy of the
        // current profile's trips is removed and the account copies come back on the next sync.
        title: 'Remove trips from this phone?',
        body:  `${currentUser ? currentUser + '\u2019s' : 'Your'} trips are removed from this phone only. They stay in your account and come back next time you sync.`,
        btnLabel: 'Remove trips',
        btnClass: 'bg-gradient-to-r from-red-600 to-rose-700',
        callback: () => {
            // Reset the in-memory itinerary cache
            if (typeof itineraryItems !== 'undefined') {
                itineraryItems = { '1': [], '2': [], '3': [] };
                localStorage.setItem('compass_itinerary_cache', JSON.stringify(itineraryItems));
            }
            // Also wipe saved itineraries list (both per-user and legacy flat key)
            if (typeof savedItineraries !== 'undefined') {
                savedItineraries = [];
            }
            localStorage.removeItem('compass_saved_itineraries');
            // Remove the per-user namespaced key so re-sync starts clean
            if (currentUser) {
                const _wipeSlug = currentUser.trim().toLowerCase().replace(/\s+/g, '_');
                localStorage.removeItem(`compass_itins_${_wipeSlug}`);
                // Mark sync state as done (not pending/syncing) so create UI shows immediately
                localStorage.setItem(`compass_itin_sync_${_wipeSlug}`, JSON.stringify({ status: 'done', ts: Date.now() }));
            }
            toggleSettingsMenu(false);
            if (typeof renderItineraryMasterDashboardWorkspace === 'function') {
                renderItineraryMasterDashboardWorkspace();
            }
            // UX-A-29 (batch 39, 23 Dec 2026): reversible result → tier-3 toast (was a result modal)
            if (typeof v6Notify === 'function') v6Notify('confirm', 'Trips removed from this phone. They come back next time you sync.', { ms: 5000 }); else openSettingsResultModal('success', 'Trips removed from this phone', 'They come back next time you sync.');
        }
    });
}

/**
 * UX-A-23 (batch 25, 23 Dec 2026): one-tap profile switch with Undo.
 * Swaps currentUser, shows the new profile's cached trips (or the loading state) at once, keeps the previous
 * profile's open trip and day in memory so Undo puts them back, and says in the snackbar whose unsynced
 * trip changes stay waiting on this phone (UX-A-28).
 */
function _s2gSwitchProfileNow(user, restore) {
    if (!user || user === currentUser) return;
    s2gRememberDeviceProfile(user);   // UX-A-07 (batch 55): this phone now knows this profile
    const prev = {
        user: currentUser,
        itinId: (typeof activeItineraryId !== 'undefined') ? activeItineraryId : null,
        day: (typeof activeItineraryDayTracker !== 'undefined') ? activeItineraryDayTracker : 0,
        inTrip: !!(document.getElementById('itineraryDetailView') && !document.getElementById('itineraryDetailView').classList.contains('hidden')),
    };
    let waiting = 0;
    try { waiting = _s2gUnsyncedTripChanges().mine || 0; } catch (_) {}
    // Decision A (batch 34, 23 Dec 2026): per-profile filters. Save the outgoing profile's filters under
    // s2g_filters_<user> (and keep them in prev so Undo puts back exactly these).
    const _fSlug = u => String(u || '').trim().toLowerCase().replace(/\s+/g, '_');
    try { if (prev.user && typeof window.v6FilterStateGet === 'function') {
        prev.filters = window.v6FilterStateGet();
        localStorage.setItem('s2g_filters_' + _fSlug(prev.user), JSON.stringify(prev.filters));
    } } catch (_) {}

    localStorage.setItem('compass_user', user);
    currentUser = user;
    updateUserGreetingCapsule();
    if (typeof savedItineraries !== 'undefined') {
        // The previous profile's trips are never shown to the new one, not even for a frame.
        const _newKey = `compass_itins_${user.trim().toLowerCase().replace(/\s+/g, '_')}`;
        savedItineraries = JSON.parse(localStorage.getItem(_newKey) || '[]');
        if (typeof activeItineraryId !== 'undefined') activeItineraryId = restore ? restore.itinId : null;
        if (typeof activeItineraryDayTracker !== 'undefined') activeItineraryDayTracker = restore ? restore.day : 0;
    }
    // Decision A (batch 34): load the incoming profile's filters (Undo: the exact state saved a moment ago;
    // first visit: defaults — all cities, no categories, Starred off, done hidden, no searches on, AI mode).
    try { if (typeof window.v6FilterStateApply === 'function') {
        let st = restore && restore.filters ? restore.filters : null;
        if (!st) { try { st = JSON.parse(localStorage.getItem('s2g_filters_' + _fSlug(user)) || 'null'); } catch (_) { st = null; } }
        window.v6FilterStateApply(st);
    } } catch (_) {}
    // The open trip belongs to the previous profile: go back to the trips list (Undo reopens it on the same day).
    if (prev.inTrip && typeof closeItineraryDetailView === 'function') closeItineraryDetailView();
    else if (typeof renderItineraryMasterDashboardWorkspace === 'function') renderItineraryMasterDashboardWorkspace();
    if (restore && restore.inTrip && restore.itinId && savedItineraries.some(i => i && i.id === restore.itinId) && typeof window.v6OpenTripDay === 'function') {
        window.v6OpenTripDay(restore.itinId, restore.day || 0);
    }
    if (typeof toggleProfileDrawer === 'function') toggleProfileDrawer(false);
    if (typeof window.v6RefreshAvatar === 'function') window.v6RefreshAvatar();

    const msg = restore ? `Back to ${user}`
        : `Switched to ${user}` + (waiting ? `. ${prev.user}\u2019s ${waiting === 1 ? '1 change waits' : waiting + ' changes wait'} on this phone` : '');
    if (typeof window.v6Notify === 'function') {
        // UX-A-23 (batch 52, 24 Dec 2026): the snackbar shows the new profile's initials (two letters when names share a first letter)
        const ava = typeof window.s2gInitials === 'function' ? window.s2gInitials(user) : '';
        window.v6Notify('action', msg, { label: restore ? null : 'Undo', fn: restore ? null : () => _s2gSwitchProfileNow(prev.user, prev), ms: restore ? 3000 : 8000, ...{ ava } });
    }
    if (typeof loadUserItineraries === 'function') loadUserItineraries();   // background, itineraries only
}

/** Switch to the user selected in the settings dropdown */
function switchUserSessionViaSettings() {
    const switchBox = document.getElementById('settingsSwitchUserDropdown');
    if (!switchBox || !switchBox.value) return;
    const selectedUser = switchBox.value;

    // UX-A-23 (batch 25, 23 Dec 2026): switching is undoable, so it happens on the first tap with one snackbar
    // "Switched to Maya · Undo" (8 s). Before: confirm "Switch to Maya?" → result modal "Switched to Maya" (two modals).
    // Same profile is a no-op (no message). The old confirm path below stays reachable only with _s2gSwitchConfirm = true.
    if (selectedUser === currentUser) return;
    if (!window._s2gSwitchConfirm) { _s2gSwitchProfileNow(selectedUser); return; }

    openSettingsConfirmModal({
        faIcon: 'fa-user-gear', iconBg: 'bg-violet-500/10', iconColor: 'text-violet-400',
        topBar: 'h-0.5 w-full bg-gradient-to-r from-violet-500 to-pink-500',
        title: `Switch to ${selectedUser}?`,
        // UX-A-28 (batch 14): say whose changes are still waiting, so nobody switches believing they were sent.
        body:  `You'll see ${selectedUser}'s trips. Saved spots stay the same.` + (() => {
            const mine = _s2gUnsyncedTripChanges().mine;
            if (!mine) return '';
            const off = navigator.onLine === false;
            return ` ${currentUser} has ${mine === 1 ? '1 trip change' : mine + ' trip changes'} saved on this phone that ${off ? 'will sync when online' : 'haven\u2019t synced yet'}. ${mine === 1 ? 'It stays here and syncs' : 'They stay here and sync'} when you pick ${currentUser} again.`;
        })(),
        btnLabel: 'Switch profile',
        btnClass: 'bg-gradient-to-r from-violet-600 to-pink-600',
        cancelCallback: () => toggleProfileDrawer(true),
        callback: () => {
            localStorage.setItem('compass_user', selectedUser);
            currentUser = selectedUser;
            updateUserGreetingCapsule(); // update greeting + status dot for new user

            // ── Immediately show the new user's cached itineraries (if any) ──
            // This ensures the previous user's data is never visible to the
            // incoming user, even for a single render frame.
            if (typeof savedItineraries !== 'undefined') {
                const _newKey = `compass_itins_${selectedUser.trim().toLowerCase().replace(/\s+/g, '_')}`;
                savedItineraries = JSON.parse(localStorage.getItem(_newKey) || '[]');
                // Reset active itinerary selection — it belongs to the old user
                if (typeof activeItineraryId !== 'undefined') activeItineraryId = null;
                if (typeof activeItineraryDayTracker !== 'undefined') activeItineraryDayTracker = 0;
            }

            // Re-render the itinerary view with the new user's cached data
            // (or with loading state if they've never been synced on this device).
            if (typeof renderItineraryMasterDashboardWorkspace === 'function') {
                renderItineraryMasterDashboardWorkspace();
            }

            toggleProfileDrawer(false);
            (typeof v6Notify === 'function' ? v6Notify('confirm', `Switched to ${selectedUser}. Loading your trips…`, { ms: 4000 }) : openSettingsResultModal('success', `Switched to ${selectedUser}`, 'Loading your trips…'))   // UX-A-29 (batch 39): reversible → toast, was a result modal;   // UX-A-14 (batch 24): was "Session Switched";

            // ── Background itinerary-only sync ────────────────────────────────
            // travelSpots are shared across users (no need to re-fetch them).
            // Only the itinerary data is user-specific, so we sync just that.
            if (typeof loadUserItineraries === 'function') {
                loadUserItineraries();
            }
        }
    });
}

// ─────────────────────────────────────────────────────────────────────────────

function validateProfileRenameInput() {
    const input = document.getElementById('settingsRenameField');
    const minCharWarn = document.getElementById('profileRenameMinCharWarning');
    const nameTakenWarn = document.getElementById('profileRenameNameTakenWarning');
    const submitBtn = document.getElementById('profileRenameSubmitBtn');
    if (!input || !minCharWarn || !nameTakenWarn || !submitBtn) return;

    const val = input.value.trim();

    if (val.length === 0) {
        minCharWarn.classList.add('hidden');
        nameTakenWarn.classList.add('hidden');
        submitBtn.disabled = true;
        submitBtn.classList.add('opacity-40', 'cursor-not-allowed');
        return;
    }

    if (s2gNameLength(val) < S2G_MIN_NAME) {   // UX-A-21 (batch 23): same 2-character rule as new profiles (was 3)
        minCharWarn.classList.remove('hidden');
        nameTakenWarn.classList.add('hidden');
        submitBtn.disabled = true;
        submitBtn.classList.add('opacity-40', 'cursor-not-allowed');
        return;
    }

    // 3+ chars — hide min-char warning, check for duplicate name
    minCharWarn.classList.add('hidden');
    // UX-A-30 (batch 55, 24 Dec 2026): a capitalisation fix ("raj" → "Raj") is allowed; only the exact same name is
    // "already your name". Before: any case-only change was refused. Save re-checks the server list (get_users).
    const isSelf = !!(currentUser && val === currentUser);
    const nameTaken = isSelf || registeredUsersList.some(u => u.toLowerCase() === val.toLowerCase() && !(currentUser && u.toLowerCase() === currentUser.toLowerCase()));
    if (nameTaken) {
        // Say *why*: your own current name vs. someone else's
        const msgEl = nameTakenWarn.querySelector('span');
        if (msgEl) msgEl.textContent = isSelf ? "That's already your name" : 'Name already taken by another profile';
        nameTakenWarn.classList.remove('hidden');
        submitBtn.disabled = true;
        submitBtn.classList.add('opacity-40', 'cursor-not-allowed');
    } else {
        nameTakenWarn.classList.add('hidden');
        submitBtn.disabled = false;
        submitBtn.classList.remove('opacity-40', 'cursor-not-allowed');
    }
}

function resetProfileRenameValidationUI() {
    const input = document.getElementById('settingsRenameField');
    const minCharWarn = document.getElementById('profileRenameMinCharWarning');
    const nameTakenWarn = document.getElementById('profileRenameNameTakenWarning');
    const submitBtn = document.getElementById('profileRenameSubmitBtn');
    if (input) input.value = '';
    if (minCharWarn) minCharWarn.classList.add('hidden');
    if (nameTakenWarn) nameTakenWarn.classList.add('hidden');
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.classList.add('opacity-40', 'cursor-not-allowed');
    }
}

// UX-A-30 (batch 55, 24 Dec 2026): Rename profile, honest and safe.
// What the server's rename_user really does (google_sheet_appscript.gs.txt): it overwrites the name in the
// RegisteredUsers row (or appends the new name if the old one isn't found) and logs it. It does NOT move
// ItineraryVault rows (trips are stored per exact user name) and does not check that the new name is free.
// So the client now: (1) needs a connection (renames are never queued); (2) waits for unsynced trip changes and a
// profile still waiting to go online; (3) checks the new name with get_users; (4) shows what changes and what doesn't,
// and asks for the new name typed; (5) sends rename_user as a readable cors request (text/plain body, like batch 33)
// and treats only { result: "success" } as done; (6) on failure keeps the old name, says so, and offers Retry;
// (7) after success moves this phone's per-profile data and re-saves this phone's trips online under the new name
// (sync_itinerary), because the server leaves them under the old one. Case-only renames ("raj" → "Raj") are allowed.
// Before: the confirm said the name changes "on every device", the POST result was ignored (no-cors-style catch that
// only logged) and the local rename went ahead even when the request failed; trips stayed under the old name online.
function _s2gRenameSay(msg) {
    const f = document.getElementById('settingsRenameField');
    if (!(window.s2gInlineError && s2gInlineError(f, msg))) { if (typeof v6Notify === 'function') v6Notify('warn', msg, { ms: 6000 }); }
}
let _s2gRenameBusy = false;
async function commitProfileRename() {
    const renameField = document.getElementById('settingsRenameField');
    if (!renameField || !renameField.value.trim() || _s2gRenameBusy) return; // button disabled state guards this
    const btn = document.getElementById('profileRenameSubmitBtn');
    const oldName = currentUser || '';
    const newName = renameField.value.trim().replace(/\s+/g, ' ');
    if (!oldName) return;
    if (oldName === newName) { _s2gRenameSay('That\u2019s already your profile name.'); return; }
    if (s2gNameLength(newName) < S2G_MIN_NAME) { _s2gRenameSay('Use at least 2 characters.'); return; }
    if (navigator.onLine === false) { _s2gRenameSay(`Renaming needs a connection. Your name is still ${oldName}. Try again when you\u2019re online.`); return; }
    if (window.s2gProfileWaiting && s2gProfileWaiting(oldName)) { _s2gRenameSay('Your profile isn\u2019t online yet. Rename it after it syncs.'); return; }
    const mine = (_s2gUnsyncedTripChanges() || {}).mine || 0;
    if (mine) { _s2gRenameSay(`Sync your ${mine === 1 ? 'trip change' : mine + ' trip changes'} first (Settings › Sync now), then rename.`); return; }
    // availability check against the server list (never only the cached one)
    _s2gRenameBusy = true;
    if (window.s2gBusy) s2gBusy(btn, true);
    let look;
    try { look = await s2gLookupProfile(newName); } finally { if (window.s2gBusy) s2gBusy(btn, false); _s2gRenameBusy = false; }
    if (look.state === 'offline') { _s2gRenameSay(`Renaming needs a connection. Your name is still ${oldName}.`); return; }
    if (look.state === 'error') { _s2gRenameSay('Couldn\u2019t check if that name is free. Check your connection and try again.'); return; }
    if (look.state === 'found' && look.name.toLowerCase() !== oldName.toLowerCase()) { _s2gRenameSay(`“${newName}” is already a profile. Pick another name.`); return; }
    _s2gRenameConfirm(oldName, newName);
}
function _s2gRenameConfirm(oldName, newName) {
    if (typeof window.s2gSheet !== 'function') return;
    const esc = t => String(t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
    let trips = 0; try { trips = (savedItineraries || []).length; } catch (_) {}
    const tripsLine = trips ? `Your ${trips === 1 ? 'trip' : trips + ' trips'} on this phone move to “${esc(newName)}” and are saved online again under that name.` : 'You have no trips on this phone to move.';
    s2gSheet('s2gRenameSheet', 'Rename profile',
        `<p class="v6-b38-lead">Rename “${esc(oldName)}” to “${esc(newName)}”?</p>` +
        '<h3 class="v6-privacy-h">What changes</h3><ul class="v6-rn-list">' +
        `<li>Your name in the profile list becomes “${esc(newName)}”.</li><li>${tripsLine}</li></ul>` +
        '<h3 class="v6-privacy-h">What stays the same</h3><ul class="v6-rn-list">' +
        '<li>Saved spots aren\u2019t tied to a profile, so they don\u2019t change.</li>' +
        // UX-A-30 (batch 57, 24 Dec 2026): the batch 57 script moves the online trips too; say so only when it is running
        (window.s2gServerV() >= 57
            ? `<li>Trips saved online under “${esc(oldName)}” move to “${esc(newName)}”. Another phone signed in as “${esc(oldName)}” should switch to “${esc(newName)}” to keep seeing them.</li></ul>`
            : `<li>Trips already saved online under “${esc(oldName)}” stay there as a copy. Another phone signed in as “${esc(oldName)}” keeps seeing them until you pick “${esc(newName)}” there.</li></ul>`) +
        `<label for="s2gRnConfirm" class="v6-row-sub">Type ${esc(newName)} to confirm</label>` +
        '<input type="text" id="s2gRnConfirm" class="v6-input" maxlength="30" autocomplete="off" aria-describedby="s2gRnStatus">' +
        '<p id="s2gRnStatus" class="v6-b38-status" role="status" aria-live="polite"></p>' +
        '<div class="v6-btn-row"><button type="button" class="v6-btn v6-btn-ghost" data-rn="cancel">Cancel</button>' +
        '<button type="button" class="v6-btn v6-btn-primary" data-rn="go" disabled>Rename</button></div>',
        sh => {
            const inp = sh.querySelector('#s2gRnConfirm'), go = sh.querySelector('[data-rn="go"]'), st = sh.querySelector('#s2gRnStatus');
            const ok = () => inp.value.trim().replace(/\s+/g, ' ') === newName;
            inp.addEventListener('input', () => { go.disabled = !ok(); });
            inp.addEventListener('keydown', e => { if (e.key === 'Enter' && ok()) { e.preventDefault(); go.click(); } });
            sh.querySelector('[data-rn="cancel"]').onclick = () => s2gCloseSheet('s2gRenameSheet');
            go.onclick = () => _s2gRenameSend(oldName, newName, sh, go, st);
            setTimeout(() => { try { inp.focus(); } catch (_) {} }, 120);
        });
}
async function _s2gRenameSend(oldName, newName, sh, go, st) {
    if (_s2gRenameBusy) return;
    if (navigator.onLine === false) { st.textContent = `You\u2019re offline. Your name is still ${oldName}. Connect, then try again.`; return; }
    _s2gRenameBusy = true;
    if (window.s2gBusy) s2gBusy(go, true);
    const close = sh.querySelector('.v6-sheet-close'); if (close) close.disabled = true;
    st.textContent = `Renaming to ${newName}…`;
    let ok = false, reply = null;
    try {
        const ctl = typeof AbortController === 'function' ? new AbortController() : null;
        const t = ctl ? setTimeout(() => ctl.abort(), 15000) : null;
        // text/plain body (no custom header) keeps this a simple CORS request so the reply can be read
        const r = await fetch(BACKEND_URL, { method: 'POST', mode: 'cors', body: JSON.stringify({ action: 'rename_user', old_name: oldName, new_name: newName }), signal: ctl ? ctl.signal : undefined });
        if (t) clearTimeout(t);
        let j = null; try { j = await r.json(); } catch (_) {}
        reply = window.s2gNoteServer(j);
        ok = !!(r.ok && j && j.result === 'success');
    } catch (e) { console.warn('[rename] failed', e); ok = false; }
    // UX-A-30 (batch 57, 24 Dec 2026): the batch 57 script refuses a taken name and an unknown old name (code)
    if (!ok && reply && (reply.code === 'name_taken' || reply.code === 'not_found')) {
        _s2gRenameBusy = false;
        if (window.s2gBusy) s2gBusy(go, false);
        if (close) close.disabled = false;
        st.textContent = reply.code === 'name_taken'
            ? `“${newName}” is already a profile. Nothing changed; your name is still ${oldName}. Cancel and pick another name.`
            : `The Sheet has no profile called “${oldName}”, so nothing changed. Check Settings › Sync, then try again.`;
        return;
    }
    _s2gRenameBusy = false;
    if (window.s2gBusy) s2gBusy(go, false);
    if (close) close.disabled = false;
    if (!ok) {
        if (window.s2gMetrics) s2gMetrics.count('profile_rename_fail');
        st.textContent = '';
        go.textContent = 'Try again';
        if (typeof window.v6Notify === 'function') v6Notify('error', `Couldn\u2019t rename. Your name is still ${oldName}.`, { retry: () => _s2gRenameSend(oldName, newName, sh, go, st) });
        else st.textContent = `Couldn\u2019t rename. Your name is still ${oldName}. Try again.`;
        return;
    }
    // ── confirmed by the server: update this phone ──
    if (window.s2gMetrics) s2gMetrics.count('profile_rename_ok');
    const slug = n => String(n || '').trim().toLowerCase().replace(/\s+/g, '_');
    const os = slug(oldName), ns = slug(newName);
    let tripIds = []; try { tripIds = (savedItineraries || []).map(i => i && i.id).filter(Boolean); } catch (_) {}
    if (os !== ns) {   // case-only renames keep the same keys (moving a key onto itself would delete it)
        // trips, their queue, per-profile filters and the smart-search keys (register A-17: these were left behind)
        ['compass_itins_', 'v6_itin_pending_', 's2g_filters_', 'compass_custom_filters_', 'compass_active_custom_filter_', 'compass_search_cache_v2_', 'compass_search_dropped_'].forEach(pre => {
            const v = localStorage.getItem(pre + os);
            if (v != null) { try { localStorage.setItem(pre + ns, v); localStorage.removeItem(pre + os); } catch (_) {} }
        });
        try { localStorage.removeItem('compass_itin_sync_' + os); } catch (_) {}
        if (window.s2gMetrics) s2gMetrics.move(oldName, newName);
    }
    localStorage.setItem('compass_user', newName);
    currentUser = newName;
    s2gRememberDeviceProfile(newName, oldName);
    const idx = registeredUsersList.findIndex(u => String(u).toLowerCase() === oldName.toLowerCase());
    if (idx !== -1) registeredUsersList[idx] = newName; else registeredUsersList.push(newName);
    try { localStorage.setItem('compass_registered_users', JSON.stringify(registeredUsersList)); } catch (_) {}
    _fillUserDropdowns(registeredUsersList);
    // re-save this phone's trips online under the new name (the server leaves the old rows under the old name)
    if (tripIds.length) {
        let q = {}; try { q = JSON.parse(localStorage.getItem('v6_itin_pending_' + ns) || '{}') || {}; } catch (_) {}
        tripIds.forEach(id => { if (q[id] !== 'delete') q[id] = 'save'; });
        try { localStorage.setItem('v6_itin_pending_' + ns, JSON.stringify(q)); } catch (_) {}
    }
    try { localStorage.setItem('compass_itin_sync_' + ns, JSON.stringify({ status: 'done', ts: Date.now() })); } catch (_) {}
    s2gCloseSheet('s2gRenameSheet');
    resetProfileRenameValidationUI();
    toggleProfileDrawer(false);
    if (typeof updateUserGreetingCapsule === 'function') { try { updateUserGreetingCapsule(); } catch (_) {} }
    if (typeof window.v6RefreshAvatar === 'function') { try { window.v6RefreshAvatar(); } catch (_) {} }
    if (typeof window.v6FlushItinSync === 'function') { try { await window.v6FlushItinSync(); } catch (_) {} }
    const n = tripIds.length;
    // UX-A-30 (batch 57): "Renamed · N trips moved" when the script reports how many online trips it moved
    const moved = reply && typeof reply.trips_moved === 'number' ? reply.trips_moved : null;
    const msg = moved !== null ? `Renamed to ${newName} · ${moved === 1 ? '1 trip' : moved + ' trips'} moved`
        : `Renamed to ${newName}.` + (n ? ` ${n === 1 ? '1 trip' : n + ' trips'} saved online under the new name.` : '');
    if (typeof window.v6Notify === 'function') v6Notify('confirm', msg);
}

// ── UX-0-22 (batch 58, 24 Dec 2026): Delete my profile (Settings › Privacy and data) ─────────────────────────────
// Before: a profile could only be removed from this phone ("Remove data from this phone"); its trips and its name
// stayed in the Sheet for good. Now: explain what is deleted (this profile's trips online and on this phone, the
// profile name) and what stays (shared spots) → offer Export my data first → type the profile name → one readable
// cors request (delete_my_profile, batch 57 script) → only on { result: "success" } this phone's data for THIS profile
// is cleared and the landing opens. Failure keeps everything (Try again is safe: a repeat deletes nothing more);
// offline says it needs a connection; the old script ("Invalid Action Key", no api) → "Not available yet — the
// Sheet needs an update" and nothing changes. Other profiles on this phone and shared spot queues are not touched.
let _s2gDelBusy = false;
const _s2gDelEsc = t => String(t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
function s2gOpenDeleteProfile() {
    const name = String(currentUser || '').trim();
    if (!name) { if (typeof v6Notify === 'function') v6Notify('info', 'Pick a profile first. There is no profile signed in on this phone.'); return; }
    if (typeof window.s2gSheet !== 'function') return;
    const e = _s2gDelEsc;
    let trips = 0; try { trips = (savedItineraries || []).length; } catch (_) {}
    s2gSheet('s2gDelProfile', 'Delete my profile',
        `<p class="v6-b38-lead">Delete the profile “${e(name)}” for good?</p>` +
        '<h3 class="v6-privacy-h">What is deleted</h3><ul class="v6-rn-list">' +
        `<li>${trips ? `This profile’s ${trips === 1 ? 'trip' : trips + ' trips'}` : 'This profile’s trips'}, online and on this phone (Recently deleted too).</li>` +
        `<li>The profile name “${e(name)}”. Anyone can pick that name afterwards.</li>` +
        '<li>This profile’s filters, saved searches, trip drafts, trip choices and usage counts on this phone.</li></ul>' +
        '<h3 class="v6-privacy-h">What stays</h3><ul class="v6-rn-list">' +
        '<li>Saved spots, including the ones you added. They are shared with everyone who uses this Sheet.</li>' +
        '<li>Other profiles on this phone.</li></ul>' +
        '<p class="v6-b38-note">This can’t be undone. Export your data first if you might want these trips later.</p>' +
        '<div class="v6-b38-actions"><button type="button" class="v6-btn v6-btn-ghost" data-dp="export"><i class="fa-solid fa-file-arrow-down" aria-hidden="true"></i> Export my data</button>' +
        '<button type="button" class="v6-btn v6-btn-primary" data-dp="next">Continue</button></div>',
        sh => {
            sh.querySelector('[data-dp="export"]').onclick = () => { if (typeof window.s2gOpenExport === 'function') window.s2gOpenExport(); };
            sh.querySelector('[data-dp="next"]').onclick = () => _s2gDelStep2(name, sh);
        });
}
window.s2gOpenDeleteProfile = s2gOpenDeleteProfile;
function _s2gDelStep2(name, sh) {
    const e = _s2gDelEsc, body = sh.querySelector('.v6-b38-body'); if (!body) return;
    body.innerHTML =
        `<p class="v6-b38-lead">Type ${e(name)} to delete this profile, its trips online and everything it keeps on this phone.</p>` +
        `<label for="s2gDpConfirm" class="v6-row-sub">Profile name</label>` +
        '<input type="text" id="s2gDpConfirm" class="v6-input" maxlength="30" autocomplete="off" autocapitalize="off" spellcheck="false" aria-describedby="s2gDpStatus">' +
        '<p id="s2gDpStatus" class="v6-b38-status" role="status" aria-live="polite"></p>' +
        '<div class="v6-btn-row"><button type="button" class="v6-btn v6-btn-ghost" data-dp="cancel">Cancel</button>' +
        '<button type="button" class="v6-btn v6-btn-primary v6-danger-fill" data-dp="go" disabled>Delete profile</button></div>';
    const inp = body.querySelector('#s2gDpConfirm'), go = body.querySelector('[data-dp="go"]'), st = body.querySelector('#s2gDpStatus');
    const norm = t => String(t || '').trim().replace(/\s+/g, ' ').toLowerCase();
    const ok = () => norm(inp.value) === norm(name);
    inp.addEventListener('input', () => { go.disabled = !ok(); });
    inp.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ok()) { ev.preventDefault(); go.click(); } });
    body.querySelector('[data-dp="cancel"]').onclick = () => s2gCloseSheet('s2gDelProfile');
    go.onclick = () => _s2gDelSend(name, inp.value.trim(), sh, go, st);
    setTimeout(() => { try { inp.focus(); } catch (_) {} }, 80);
}
async function _s2gDelSend(name, typed, sh, go, st) {
    if (_s2gDelBusy) return;
    if (navigator.onLine === false) { st.textContent = 'Needs a connection. Nothing was deleted. Connect, then try again.'; return; }
    _s2gDelBusy = true;
    if (window.s2gBusy) s2gBusy(go, true);
    const close = sh.querySelector('.v6-sheet-close'); if (close) close.disabled = true;
    st.textContent = `Deleting ${name}…`;
    let j = null, netFail = false;
    try {
        const ctl = typeof AbortController === 'function' ? new AbortController() : null;
        const t = ctl ? setTimeout(() => ctl.abort(), 20000) : null;
        // text/plain body (no custom header) keeps this a simple CORS request so the reply can be read (like rename)
        const r = await fetch(BACKEND_URL, { method: 'POST', mode: 'cors', body: JSON.stringify({ action: 'delete_my_profile', user: name, confirm_name: typed }), signal: ctl ? ctl.signal : undefined });
        if (t) clearTimeout(t);
        try { j = await r.json(); } catch (_) { j = null; }
        window.s2gNoteServer(j);
    } catch (err) { console.warn('[delete profile] failed', err); netFail = true; }
    _s2gDelBusy = false;
    if (window.s2gBusy) s2gBusy(go, false);
    if (close) close.disabled = false;
    const ok = !!(j && j.result === 'success' && typeof j.trips_deleted === 'number');
    const oldScript = !ok && j && typeof j === 'object' && (Array.isArray(j) || (j.result === 'error' && !j.code && !('api' in j)));
    if (oldScript) {
        if (window.s2gMetrics) s2gMetrics.count('profile_delete_old_script');
        st.textContent = 'Not available yet — the Sheet needs an update. Nothing was deleted.';
        go.disabled = true;
        return;
    }
    if (!ok) {
        if (window.s2gMetrics) s2gMetrics.count('profile_delete_fail');
        st.textContent = j && j.code === 'confirm_mismatch' ? 'The name you typed doesn’t match. Nothing was deleted.'
            : (navigator.onLine === false || netFail) ? 'Couldn’t reach the Sheet. Nothing on this phone was deleted. Check your connection and try again.'
            : 'The Sheet couldn’t delete your profile. Nothing on this phone was deleted. Try again.';
        go.textContent = 'Try again';
        return;
    }
    if (window.s2gMetrics) s2gMetrics.count('profile_delete_ok');
    const n = j.trips_deleted;
    s2gClearProfileLocal(name);
    s2gCloseSheet('s2gDelProfile');
    try { sessionStorage.setItem('s2g_profile_deleted_msg', `Deleted ${name} · ${n === 1 ? '1 trip' : n + ' trips'} removed online. Saved spots stay.`); } catch (_) {}
    (window.__s2gReload || (() => window.location.reload()))();   // back to the landing (no profile signed in)
}
/** Clears everything this phone keeps for ONE profile (other profiles and shared spot data stay). Returns removed keys. */
function s2gClearProfileLocal(name) {
    const low = s => String(s || '').trim().toLowerCase();
    const slug = s => low(s).replace(/\s+/g, '_');
    const sl = slug(name), removed = [];
    const rm = k => { try { if (localStorage.getItem(k) != null) { localStorage.removeItem(k); removed.push(k); } } catch (_) {} };
    const edit = (k, fn) => { try { const raw = localStorage.getItem(k); if (raw == null) return; const v = fn(JSON.parse(raw)); const empty = v == null || (Array.isArray(v) ? !v.length : (typeof v === 'object' && !Object.keys(v).length)); if (empty) { localStorage.removeItem(k); removed.push(k); } else { localStorage.setItem(k, JSON.stringify(v)); removed.push(k + ' (entries)'); } } catch (_) {} };
    window.__s2gWiping = true;   // UX-F-29 (batch 59): the trip form must not re-save its draft on pagehide (it would land under _guest)
    try { currentUser = null; } catch (_) {}   // nothing saves this profile's state again before the reload
    try { savedItineraries = []; } catch (_) {}
    // per-profile keys (…_<slug>): trips, queue, sync state, filters, saved searches, drafts, trip choices, metrics
    ['compass_itins_', 'v6_itin_pending_', 'compass_itin_sync_', 's2g_filters_', 'compass_custom_filters_', 'compass_active_custom_filter_',
     'compass_search_cache_v2_', 'compass_search_dropped_', 's2g_trip_draft_', 's2g_trip_prefs_', 's2g_metrics_'].forEach(p => rm(p + sl));
    // shared keys with entries for this profile
    edit('s2g_trip_trash_v1', a => Array.isArray(a) ? a.filter(e => low(e && e.user) !== low(name)) : a);
    ['s2g_trip_backups_v1', 's2g_trip_remote_note_v1', 's2g_trip_tomb_conflict_v1'].forEach(k => edit(k, o => { Object.keys(o || {}).forEach(x => { if (x.indexOf(sl + '|') === 0) delete o[x]; }); return o; }));
    edit('s2g_firstrun_v1', o => { Object.keys(o || {}).forEach(x => { if (low(x) === low(name)) delete o[x]; }); return o; });
    edit('s2g_resume_v1', o => (o && low(o.user) === low(name)) ? null : o);
    edit('s2g_pending_profile', o => (o && low(o.name) === low(name)) ? null : o);
    edit(S2G_DEVICE_PROFILES_KEY, a => Array.isArray(a) ? a.filter(e => e && low(e.name) !== low(name)) : a);
    edit('compass_registered_users', a => Array.isArray(a) ? a.filter(x => low(x) !== low(name)) : a);
    try { registeredUsersList = (registeredUsersList || []).filter(x => low(x) !== low(name)); } catch (_) {}
    if (low(localStorage.getItem('compass_user')) === low(name)) { rm('compass_user'); rm('compass_itinerary_filter'); }
    return removed;
}
window.s2gClearProfileLocal = s2gClearProfileLocal;
// After the reload the landing says what happened (once)
setTimeout(() => {
    let m = null; try { m = sessionStorage.getItem('s2g_profile_deleted_msg'); sessionStorage.removeItem('s2g_profile_deleted_msg'); } catch (_) {}
    if (m && typeof v6Notify === 'function') v6Notify('confirm', m, { ms: 6000 });
}, 1500);

// UX-A-13 (batch 24, 23 Dec 2026): the admin purge is not in the consumer Settings any more.
// It shows (Settings › "Admin" group) only after a deliberate 1.5 s press on the About row, or when the
// page is opened with ?admin=1. Revealing it does nothing by itself: the row still opens the admin
// password dialog (openSettingsPurgeModal) and nothing is deleted without that password.
function s2gRevealAdmin() {
    const box = document.getElementById('v6SetAdmin');
    if (!box || !box.hidden) return;
    box.hidden = false;
    if (typeof v6Notify === 'function') v6Notify('info', 'Admin options shown', { ms: 2500 });
}
function s2gInitAdminReveal() {
    try { if (/(?:^|[?&])admin=1(?:&|$)/.test(location.search.slice(1))) s2gRevealAdmin(); } catch (_) {}
    const row = document.getElementById('v6SetAbout');
    if (!row || row._s2gAdmin) return;
    row._s2gAdmin = true;
    let t = null;
    const stop = () => { clearTimeout(t); t = null; };
    row.addEventListener('pointerdown', () => { stop(); t = setTimeout(() => { t = null; s2gRevealAdmin(); }, 1500); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => row.addEventListener(ev, stop));
    row.addEventListener('contextmenu', e => { if (t) e.preventDefault(); });
}
window.s2gRevealAdmin = s2gRevealAdmin;

function triggerSecureServerHistoryPurgeVault() {
    // Opens the themed password modal; all async logic lives in executePurgeWithPassword()
    openSettingsPurgeModal();
}

// UX-A-06 (17 Dec 2026): Log out warns before it deletes unsynced trip changes.
// Before: one dialog for everyone, "Offline data on this device will be cleared. Your spots stay
// safe in the cloud." — while localStorage.clear() also deleted queued, never-synced trip edits
// (v6_itin_pending_<profile>) for every profile on the phone, with no count and no way to sync first.
function _s2gUnsyncedTripChanges() {
    const me = 'v6_itin_pending_' + String(currentUser || '').trim().toLowerCase().replace(/\s+/g, '_');
    let mine = 0, others = 0;
    try {
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (!k || k.indexOf('v6_itin_pending_') !== 0) continue;
            let n = 0; try { n = Object.keys(JSON.parse(localStorage.getItem(k) || '{}')).length; } catch (_) {}
            if (k === me) mine += n; else others += n;
        }
    } catch (_) {}
    return { mine, others, total: mine + others };
}

// UX-A-28 (batch 14, 21 Dec 2026): queued trip changes per profile on this phone, with the profile's
// display name (queue keys are v6_itin_pending_<lower_snake_name>). Derived each time, never stored.
// Returns [{ name, n, mine }] for profiles with at least one waiting change, current profile first.
function _s2gPendingByProfile() {
    const norm = n => String(n || '').trim().toLowerCase().replace(/\s+/g, '_');
    const meKey = norm(currentUser);
    let names = []; try { names = (registeredUsersList || []).slice(); } catch (_) {}
    try { names = names.concat(JSON.parse(localStorage.getItem('compass_registered_users') || '[]')); } catch (_) {}
    const out = [];
    try {
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (!k || k.indexOf('v6_itin_pending_') !== 0) continue;
            let n = 0; try { n = Object.keys(JSON.parse(localStorage.getItem(k) || '{}')).length; } catch (_) {}
            if (!n) continue;
            const key = k.slice('v6_itin_pending_'.length);
            const mine = key === meKey;
            const hit = mine ? String(currentUser) : names.find(x => typeof x === 'string' && norm(x) === key);
            out.push({ name: hit || key.replace(/_/g, ' ').replace(/(^|\s)\S/g, c => c.toUpperCase()), n, mine });
        }
    } catch (_) {}
    return out.sort((a, b) => (b.mine - a.mine) || b.n - a.n);
}
window._s2gPendingByProfile = _s2gPendingByProfile;

function _s2gLogoutNow() {
    // Preserve the registered-users list across logout so the login
    // dropdown can be painted from cache instantly on the next load,
    // without waiting for a fresh server fetch. The list is not
    // sensitive — it contains only display names.
    const preservedUsersCache = localStorage.getItem('compass_registered_users');
    // UX-F-29 (batch 59, 24 Dec 2026): "Remove data from this phone" also drops every unfinished trip draft
    // (s2g_trip_draft_<user>). Before: clear() removed it, but an open/closed New trip form re-saved it on pagehide
    // during the reload. Now: the wipe flag stops that save, and the draft keys are removed explicitly. Plain Log out
    // (_s2gLogoutProfileOnly) still keeps the draft (per-profile key).
    window.__s2gWiping = true;
    try { Object.keys(localStorage).filter(k => k.indexOf('s2g_trip_draft_') === 0).forEach(k => localStorage.removeItem(k)); } catch (_) {}
    localStorage.clear();
    if (preservedUsersCache) {
        localStorage.setItem('compass_registered_users', preservedUsersCache);
    }
    window.location.reload();
}

// UX-A-06 follow-up (17 Dec 2026): "Log out" only forgets which profile is signed in.
// Before: Log out wiped localStorage (unsynced trip edits, caches, settings) after a warning.
// After: Log out keeps everything on the phone, so nothing can be lost and queued trip changes
// sync the next time that profile is picked. Wiping is a separate, clearly named Settings action:
// "Remove data from this phone" (removeDataFromThisDevice below, with the unsynced-changes warning).
function _s2gLogoutProfileOnly() {
    try {
        localStorage.removeItem('compass_user');
        // The map's itinerary-day filter points at one of this profile's trips
        localStorage.removeItem('compass_itinerary_filter');
    } catch (_) {}
    window.location.reload();
}

function clearDeviceSessionAndLogout() {
    const c = _s2gUnsyncedTripChanges();
    const name = String(currentUser || 'this profile');
    const mine = c.mine;
    openSettingsConfirmModal({
        faIcon: 'fa-right-from-bracket', iconBg: 'bg-violet-500/10', iconColor: 'text-violet-400',
        topBar: 'h-0.5 w-full bg-gradient-to-r from-violet-500 to-violet-700',
        title: `Log out of ${name}?`,
        body: mine
            ? `Your ${mine === 1 ? 'unsynced trip change stays' : mine + ' unsynced trip changes stay'} on this phone and will sync when you pick ${name} again. Nothing is deleted.`
            : `Nothing is deleted. Your trips stay on this phone and in the cloud. Pick ${name} again to continue.`,
        btnLabel: 'Log out',
        btnClass: 'bg-gradient-to-r from-violet-600 to-violet-700',
        callback: _s2gLogoutProfileOnly
    });
}

function removeDataFromThisDevice() {
    const c = _s2gUnsyncedTripChanges();
    let draft = ''; try { draft = (localStorage.getItem('ai_assist_notepad_draft') || '').trim(); } catch (_) {}
    // UX-0-22 (batch 38, 23 Dec 2026): honest reversal: point to a copy before removing. Before: no way to keep one.
    const draftNote = (draft ? ' Your unsent AI Assist note will be removed too.' : '') + ' To keep your own copy first, use Export my data in Settings.';
    const red = 'bg-gradient-to-r from-red-600 to-rose-700';

    if (!c.total) {
        openSettingsConfirmModal({
            faIcon: 'fa-right-from-bracket', iconBg: 'bg-red-500/10', iconColor: 'text-red-400',
            topBar: 'h-0.5 w-full bg-gradient-to-r from-red-500 to-rose-500',
            title: 'Remove data from this phone?',
            body:  'This signs you out and deletes everything Save2Go keeps on this phone: cached spots, trips, saved searches and settings, for every profile. Your spots and trips in the cloud are not affected.' + draftNote,
            btnLabel: 'Remove data',
            btnClass: red,
            callback: _s2gLogoutNow
        });
        return;
    }

    const n = c.total;
    const what = n === 1 ? '1 trip change hasn\u2019t' : n + ' trip changes haven\u2019t';
    // UX-A-28 (batch 14): name whose changes they are ("2 from Maya") instead of "another profile"
    const whose = _s2gPendingByProfile().filter(x => !x.mine).map(x => `${x.n} from ${x.name}`).join(', ');
    const othersNote = c.others ? (c.mine ? ` (${c.mine} yours, ${whose})` : ` (${whose})`) : '';
    const canSync = navigator.onLine !== false && c.mine > 0 && typeof window.v6FlushItinSync === 'function';
    const base = {
        faIcon: 'fa-cloud-arrow-up', iconBg: 'bg-amber-500/10', iconColor: 'text-amber-400',
        topBar: 'h-0.5 w-full bg-gradient-to-r from-amber-400 to-red-500',
        title: 'Remove data with unsynced changes?',
        cancelLabel: 'Keep data',
    };

    if (canSync) {
        openSettingsConfirmModal(Object.assign({}, base, {
            body: `${what} synced yet${othersNote} and will be lost if you remove data now.` + draftNote,
            btnLabel: 'Sync, then remove',
            btnClass: 'bg-gradient-to-r from-violet-600 to-violet-700',
            showLoading: true,
            loadingLabel: 'Syncing',
            callback: async () => {
                try { await window.v6FlushItinSync(); } catch (e) { console.warn('[logout] sync failed', e); }
                const left = _s2gUnsyncedTripChanges();
                if (!left.total) { _s2gLogoutNow(); return; }
                openSettingsResultModal('error', 'Not everything synced',
                    left.mine
                        ? `${left.mine === 1 ? '1 change' : left.mine + ' changes'} couldn\u2019t be sent, so nothing was removed. Try again when your connection is better.`
                        : `${left.others === 1 ? '1 change belongs' : left.others + ' changes belong'} to another profile on this phone, so nothing was removed. Switch to that profile to sync, or choose Remove anyway.`);
            },
            altLabel: 'Remove anyway',
            altCallback: _s2gLogoutNow,
        }));
    } else {
        const one = n === 1;
        const why = navigator.onLine === false
            ? `You\u2019re offline, so ${one ? 'it' : 'they'} can\u2019t sync now.`
            : `${one ? 'It belongs' : 'They belong'} to another profile, so ${one ? 'it' : 'they'} can only sync from that profile.`;
        openSettingsConfirmModal(Object.assign({}, base, {
            body: `${what} synced yet${othersNote}. ${why} Removing data deletes ${one ? 'it' : 'them'}.` + draftNote,
            btnLabel: 'Remove anyway',
            btnClass: red,
            callback: _s2gLogoutNow,
        }));
    }
}

// ----------------- APP INITIALIZATION (MASTER BOOTLOADER) -----------------
window.onload = function() {
    // NOTE: Do NOT write any default zoom/lat/lng here — doing so would wipe the
    // user's last active view on every reload. The priority resolver in map.js
    // reads and validates those values independently.

    // ── Kick off the user-list fetch as the very first async operation ────────
    // populateUserDropdown() has two phases:
    //   1. Synchronous: paint dropdown instantly from localStorage cache
    //   2. Async: refresh the list from the server in the background
    // By starting it before initLeafletMapEngineCanvas() we give the network
    // request the maximum possible head-start. The calibration canvas takes
    // 1-3 s to dismiss (tile load), so the fetch almost always completes before
    // the user ever sees the login screen — making the dropdown immediately ready.
    populateUserDropdown();
    // Migrate: clear any FX rate cache written by the old frankfurter.app integration.
    // Those entries used the reversed direction (localCur→homeCur) and a different API
    // shape, so they must never be replayed.  One-time guard key prevents re-clearing.
    if (!localStorage.getItem('compass_fx_cache_v2')) {
        localStorage.removeItem(_FX_CACHE_LS_KEY);
        _fxRateCache = {};
        localStorage.setItem('compass_fx_cache_v2', '1');
    }
    initHomeCurrency();
    _applyCurrencyCapsuleVisibility();
    initSettingsCurrencyToggle();
    _applyWeatherCapsuleVisibility();
    initSettingsWeatherToggle();
    _wdStartBgRefresh(); // keep localStorage weather cache warm every 30 min

    cachedHardwareString = parseReadableDeviceHardware();
    // UX-A-13 (batch 24, 23 Dec 2026): About shows one version line; device id and the UA guess live only in
    // "Copy support info". Before: "Version: v6.0.0 · Device ID: DEV-… Model: Unknown OS".
    document.getElementById('meta-id').innerText = deviceId;
    document.getElementById('meta-hardware').innerText = cachedHardwareString;
    document.getElementById('meta-version').innerText = `Save2Go ${String(APP_VERSION).replace(/^v/i, '')} · What’s new and credits`;   // UX-0-18 (batch 38): was "Version 6.0.0"
    if (typeof s2gInitAdminReveal === 'function') s2gInitAdminReveal();
    
    // UX-A-03 / UX-A-35 (batch 13, 21 Dec 2026): a map that fails to start shows the loader's error
    // state (Try again / Continue anyway) instead of stopping the rest of start-up.
    if (typeof initLeafletMapEngineCanvas === 'function') {
        try { initLeafletMapEngineCanvas(); }
        catch (e) {
            console.error('[launch] map failed to start', e);
            if (typeof window.s2gReportError === 'function') window.s2gReportError(e, 'map start');
            if (typeof window.s2gLaunchFail === 'function') window.s2gLaunchFail();
        }
    }

    // Always attempt GPS on load — shows "GPS Syncing…" immediately and resolves to
    // GPS Active or GPS Off once the browser responds. On first visit this triggers
    // the browser's native location request; on repeat visits (already granted) it
    // starts silently. monitorNativeGpsPermissions() handles mid-session revocation.
    // Camera is pre-locked so the first successful fix centres the map viewport.
    // UX-A-02 (batch 38, 23 Dec 2026): Before: GPS always started here, so a first visit showed the browser's
    // location prompt at launch. Now: it starts only when that can't prompt (already allowed / blocked, or an
    // earlier fix on a browser without permissions.query); otherwise the first location tap asks (map.js).
    if (typeof startLiveHardwareGPSTracking === 'function') {
        const _go = () => {
            isCameraLocked = true;
            if (typeof syncCameraLockVisualUIState === 'function') syncCameraLockVisualUIState();
            startLiveHardwareGPSTracking();
        };
        if (typeof window.s2gLocationShouldAutoStart !== 'function') _go();
        else window.s2gLocationShouldAutoStart().then(ok => {
            if (ok) _go();
            else { try { updateGpsHudStatus('off', 'GPS off'); } catch (_) {} if (typeof window.v6RefreshAvatar === 'function') try { window.v6RefreshAvatar(); } catch (_) {} }
        });
    }

    // Safety net: if the tile-load event never fires (offline / map init error),
    // force-dismiss the calibration screen after 10 s so the app is never locked.
    setTimeout(() => {
        if (typeof window.s2gLaunchHide === 'function') { window.s2gLaunchHide('timeout'); return; }   // UX-A-03 (batch 13): never hides the error state
        const loader = document.getElementById('mapCanvasWarmupLoader');
        if (loader && loader.style.display !== 'none') {
            loader.style.pointerEvents = 'none';
            loader.style.touchAction   = 'auto';
            loader.style.transition    = 'opacity 0.45s ease';
            loader.style.opacity       = '0';
            setTimeout(() => { loader.style.display = 'none'; }, 500);
        }
    }, 10000);

    // ── Minimize / Maximize (Page Visibility) handler ────────────────────────
    // window.onload does NOT re-fire on background → foreground transitions, so
    // the calibration curtain is never re-shown. This handler silently refreshes
    // map geometry and ensures the GPS stream is still running after a resume.
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible') return;

        // Dismiss loader immediately if it somehow survived into the background
        const loader = document.getElementById('mapCanvasWarmupLoader');
        if (loader && loader.style.display !== 'none' && !loader.classList.contains('is-failed')) {   // UX-A-03 (batch 13): keep the error state
            if (typeof window.s2gLaunchHide === 'function') window.s2gLaunchHide('resume');
            loader.style.display       = 'none';
            loader.style.pointerEvents = 'none';
        }

        // Re-fit map to its container (browser may have resized it while hidden)
        if (leafletMapInstance) {
            window.requestAnimationFrame(() => leafletMapInstance.invalidateSize({ animate: false }));
        }

        // Resume GPS stream if it was running before and has since stalled
        if (gpsStatusCachedBool && liveGpsWatchId === null && typeof startLiveHardwareGPSTracking === 'function') {
            startLiveHardwareGPSTracking();
        }
    });
    syncPriorityFilterViewModeUI();
    setupNativePullToRefreshGestures();

    document.getElementById('trayFlipToBackBtn').addEventListener('click', (e) => { 
        e.stopPropagation(); 
        document.getElementById('mapDetailTrayHUD').classList.add('flipped'); 
        if (typeof assembleTrayInlineAssignorRow === 'function') assembleTrayInlineAssignorRow(); 
    });
    document.getElementById('trayFlipToFrontBtn').addEventListener('click', (e) => { 
        e.stopPropagation(); 
        document.getElementById('mapDetailTrayHUD').classList.remove('flipped'); 
    });
    
    const trayNode = document.getElementById('mapDetailTrayHUD');
    if(trayNode && typeof L !== 'undefined') {
        L.DomEvent.disableClickPropagation(trayNode);
        L.DomEvent.on(trayNode, 'contextmenu', L.DomEvent.stopPropagation);
    }
    
    document.getElementById('dropdownBlurBackdrop').addEventListener('click', () => {
        closeAllActiveHUDDropdownOverlays();
        toggleSettingsMenu(false);
        if(typeof dismissMapDetailTrayHUDCard === 'function') dismissMapDetailTrayHUDCard();
        if(typeof toggleItineraryCreationDrawerForm === 'function') toggleItineraryCreationDrawerForm(false);
    });

    // Tapping the tray-specific backdrop (outside the tray card) dismisses the tray
    const trayBackdropEl = document.getElementById('trayBlurBackdrop');
    if (trayBackdropEl) {
        trayBackdropEl.addEventListener('click', () => {
            if (typeof dismissMapDetailTrayHUDCard === 'function') dismissMapDetailTrayHUDCard();
        });
    }

    if (travelSpots.length > 0) {
        calculateSmartCityDefaultFilters();
        renderList();
        initTasksBadge();

        // NOTE: intentionally NOT calling triggerOptimalLandingViewportRecalculation here.
        // The map was already positioned correctly by initLeafletMapEngineCanvas using the
        // same resolveInitialMapViewState() logic. A second setView({ reset: true }) here
        // causes a visible black-screen flicker with no benefit.
        if (typeof plotDynamicMarkersOnCanvasMap === 'function') {
            plotDynamicMarkersOnCanvasMap();
        }
        if (typeof buildItinerarySubMenuChecklist === 'function') {
            buildItinerarySubMenuChecklist();
        }
        
        const masterListViewInit = document.getElementById('itineraryMasterListView');
        if (masterListViewInit) masterListViewInit.classList.remove('hidden');
        
        if (typeof renderItineraryMasterDashboardWorkspace === 'function') renderItineraryMasterDashboardWorkspace();
    }
    
    if (!currentUser) {
        document.getElementById('userModal').classList.remove('hidden');
        resetUserModalForm(); // ensure clean form state on every show
    } else {
        initializeSessionDashboard();
    }
    document.addEventListener('click', (event) => {
         if (event.target.closest('button[onclick*="nukeAllSavedData"]') || event.target.closest('#itineraryCreationDrawerModal')) {
             return;
         }
         // UX-A-18 (batch 25, 23 Dec 2026): a tap whose button was re-rendered away (task check / bell) or a tap on the
         // snackbar / toast ("Marked booked · Undo") is not an "outside" tap. Before: ticking a task closed the Tasks sheet.
         if (!event.target.isConnected || event.target.closest('.v6-snack, #v6Toast')) return;

         if (!event.target.closest('#cityHUDDropdownPopupBox') &&
             !event.target.closest('#filterCategoryDropdownPopupBox') &&
             !event.target.closest('#cityFilterHUDTriggerBtn') &&
             !event.target.closest('#filterMenuTriggerBtn') &&
             !event.target.closest('#filterUnifiedCapsuleBtn') &&
             !event.target.closest('#unifiedFilterSheet')) {
             closeAllActiveHUDDropdownOverlays();
         }
         
         if (!event.target.closest('#mapLayerStyleDropdownDeck') && !event.target.closest('button[onclick*="mapLayerStyleDropdownDeck"]')) {
             const deck = document.getElementById('mapLayerStyleDropdownDeck');
             if (deck) deck.classList.add('hidden');
         }
         
         const settingsMenu = document.getElementById('settingsDrawer');
         if (settingsMenu && !settingsMenu.classList.contains('hidden')) {
             // Don't close settings while a settings sub-modal is open — those modals
             // sit above the drawer and their X button handles the back-navigation.
             const subModalOpen = document.getElementById('settingsConfirmModal')?.classList.contains('hidden') === false
                               || document.getElementById('settingsPurgeModal')?.classList.contains('hidden') === false
                               || document.getElementById('settingsResultModal')?.classList.contains('hidden') === false;
             // Also guard against clicks that originated inside a sub-modal container.
             // Without this, the cancel* functions hide the sub-modal and re-open settings,
             // but the click then bubbles here — subModalOpen is already false by then —
             // and the handler incorrectly closes settings again.
             if (!subModalOpen
                 && !event.target.closest('#settingsDrawerContentBody')
                 && !event.target.closest('#settingsConfirmModal')
                 && !event.target.closest('#settingsPurgeModal')
                 && !event.target.closest('#settingsResultModal')
                 && !event.target.closest('#v6PrivacySheet') && !event.target.closest('#v6PrivacyOverlay')   // UX-A-37 (batch 14): Privacy sheet sits on Settings
                 && !event.target.closest('button[onclick="toggleSettingsMenu(true)"]')) {
                 toggleSettingsMenu(false);
             }
         }

         // Close the profile drawer when clicking outside it (same guard pattern)
         const profileMenu = document.getElementById('profileDrawer');
         if (profileMenu && !profileMenu.classList.contains('hidden')) {
             const subModalOpen = document.getElementById('settingsConfirmModal')?.classList.contains('hidden') === false
                               || document.getElementById('settingsResultModal')?.classList.contains('hidden') === false;
             if (!subModalOpen
                 && !event.target.closest('#profileDrawerContentBody')
                 && !event.target.closest('#settingsConfirmModal')
                 && !event.target.closest('#settingsResultModal')
                 && !event.target.closest('#userGreetingCapsule')) {
                 toggleProfileDrawer(false);
             }
         }

         // Close the tasks drawer when clicking outside it
         const tasksDrawerEl = document.getElementById('tasksDrawer');
         if (tasksDrawerEl && !tasksDrawerEl.classList.contains('hidden')) {
             if (!event.target.closest('#tasksDrawerBody')
                 && !event.target.closest('button[onclick*="toggleTasksDrawer"]')) {
                 toggleTasksDrawer(false);
             }
         }
     });
};

// ═══════════════════════════════════════════════════════════════════════════
// PUBLIC HOLIDAY NOTIFIER
// Uses Nager.Date free API — no auth, CORS-supported
// GET https://date.nager.at/api/v3/PublicHolidays/{year}/{countryCode}
// ═══════════════════════════════════════════════════════════════════════════

// City name (lowercase) → ISO 3166-1 alpha-2 country code
// Covers the most common international travel destinations.
// Add more entries here as new cities are added to the database.
const _CITY_COUNTRY_MAP = {
    // Europe
    'amsterdam': 'NL', 'rotterdam': 'NL', 'the hague': 'NL', 'utrecht': 'NL',
    'paris': 'FR', 'lyon': 'FR', 'marseille': 'FR', 'nice': 'FR', 'bordeaux': 'FR', 'toulouse': 'FR',
    'london': 'GB', 'manchester': 'GB', 'birmingham': 'GB', 'edinburgh': 'GB', 'glasgow': 'GB', 'bristol': 'GB', 'liverpool': 'GB',
    'berlin': 'DE', 'munich': 'DE', 'hamburg': 'DE', 'frankfurt': 'DE', 'cologne': 'DE', 'düsseldorf': 'DE', 'dusseldorf': 'DE', 'stuttgart': 'DE',
    'madrid': 'ES', 'barcelona': 'ES', 'seville': 'ES', 'valencia': 'ES', 'bilbao': 'ES', 'malaga': 'ES',
    'rome': 'IT', 'milan': 'IT', 'florence': 'IT', 'venice': 'IT', 'naples': 'IT', 'turin': 'IT', 'bologna': 'IT',
    'lisbon': 'PT', 'porto': 'PT', 'faro': 'PT',
    'athens': 'GR', 'thessaloniki': 'GR', 'santorini': 'GR', 'mykonos': 'GR',
    'vienna': 'AT', 'salzburg': 'AT', 'innsbruck': 'AT',
    'zurich': 'CH', 'geneva': 'CH', 'bern': 'CH', 'lausanne': 'CH', 'basel': 'CH',
    'brussels': 'BE', 'bruges': 'BE', 'ghent': 'BE', 'antwerp': 'BE',
    'stockholm': 'SE', 'gothenburg': 'SE', 'malmo': 'SE',
    'oslo': 'NO', 'bergen': 'NO', 'trondheim': 'NO',
    'copenhagen': 'DK', 'aarhus': 'DK',
    'helsinki': 'FI', 'tampere': 'FI',
    'reykjavik': 'IS',
    'dublin': 'IE', 'cork': 'IE', 'galway': 'IE',
    'warsaw': 'PL', 'krakow': 'PL', 'wroclaw': 'PL', 'gdansk': 'PL',
    'prague': 'CZ', 'brno': 'CZ',
    'budapest': 'HU',
    'bucharest': 'RO', 'cluj-napoca': 'RO',
    'sofia': 'BG',
    'zagreb': 'HR', 'dubrovnik': 'HR', 'split': 'HR',
    'sarajevo': 'BA',
    'belgrade': 'RS',
    'ljubljana': 'SI',
    'bratislava': 'SK',
    'tallinn': 'EE',
    'riga': 'LV',
    'vilnius': 'LT',
    'moscow': 'RU', 'saint petersburg': 'RU', 'st. petersburg': 'RU',
    'kyiv': 'UA', 'lviv': 'UA', 'odesa': 'UA',
    'valletta': 'MT',
    'nicosia': 'CY', 'limassol': 'CY',
    'luxembourg': 'LU',
    'monaco': 'MC',
    'andorra': 'AD',
    // Americas
    'new york': 'US', 'los angeles': 'US', 'chicago': 'US', 'houston': 'US', 'miami': 'US',
    'san francisco': 'US', 'seattle': 'US', 'boston': 'US', 'washington dc': 'US', 'washington d.c.': 'US',
    'las vegas': 'US', 'new orleans': 'US', 'nashville': 'US', 'austin': 'US', 'denver': 'US',
    'portland': 'US', 'san diego': 'US', 'phoenix': 'US', 'atlanta': 'US', 'minneapolis': 'US',
    'toronto': 'CA', 'vancouver': 'CA', 'montreal': 'CA', 'calgary': 'CA', 'ottawa': 'CA', 'quebec': 'CA',
    'mexico city': 'MX', 'cancun': 'MX', 'guadalajara': 'MX', 'monterrey': 'MX', 'oaxaca': 'MX', 'tulum': 'MX',
    'buenos aires': 'AR', 'cordoba': 'AR', 'mendoza': 'AR', 'bariloche': 'AR',
    'são paulo': 'BR', 'sao paulo': 'BR', 'rio de janeiro': 'BR', 'brasilia': 'BR', 'salvador': 'BR', 'recife': 'BR',
    'santiago': 'CL', 'valparaiso': 'CL',
    'lima': 'PE', 'cusco': 'PE',
    'bogota': 'CO', 'medellín': 'CO', 'medellin': 'CO', 'cartagena': 'CO',
    'quito': 'EC', 'galapagos': 'EC',
    'montevideo': 'UY',
    'asuncion': 'PY',
    'la paz': 'BO',
    'caracas': 'VE',
    'havana': 'CU',
    'san jose': 'CR',
    'panama city': 'PA',
    'guatemala city': 'GT',
    'santo domingo': 'DO',
    'san juan': 'PR',
    // Asia
    'tokyo': 'JP', 'osaka': 'JP', 'kyoto': 'JP', 'hiroshima': 'JP', 'sapporo': 'JP', 'fukuoka': 'JP', 'nagoya': 'JP',
    'beijing': 'CN', 'shanghai': 'CN', 'guangzhou': 'CN', 'shenzhen': 'CN', 'chengdu': 'CN', 'xian': 'CN', "xi'an": 'CN',
    'hong kong': 'HK',
    'macau': 'MO',
    'taipei': 'TW', 'kaohsiung': 'TW',
    'seoul': 'KR', 'busan': 'KR', 'jeju': 'KR',
    'singapore': 'SG',
    'bangkok': 'TH', 'chiang mai': 'TH', 'phuket': 'TH', 'pattaya': 'TH', 'koh samui': 'TH',
    'kuala lumpur': 'MY', 'penang': 'MY', 'langkawi': 'MY', 'kota kinabalu': 'MY',
    'jakarta': 'ID', 'bali': 'ID', 'yogyakarta': 'ID', 'surabaya': 'ID', 'medan': 'ID', 'lombok': 'ID',
    'manila': 'PH', 'cebu': 'PH', 'davao': 'PH',
    'hanoi': 'VN', 'ho chi minh city': 'VN', 'hoi an': 'VN', 'da nang': 'VN', 'nha trang': 'VN',
    'phnom penh': 'KH', 'siem reap': 'KH',
    'vientiane': 'LA', 'luang prabang': 'LA',
    'yangon': 'MM', 'mandalay': 'MM',
    'colombo': 'LK',
    'dhaka': 'BD',
    'kathmandu': 'NP',
    'mumbai': 'IN', 'delhi': 'IN', 'new delhi': 'IN', 'bangalore': 'IN', 'bengaluru': 'IN',
    'kolkata': 'IN', 'chennai': 'IN', 'hyderabad': 'IN', 'jaipur': 'IN', 'goa': 'IN', 'agra': 'IN',
    'karachi': 'PK', 'lahore': 'PK', 'islamabad': 'PK',
    'kabul': 'AF',
    'tehran': 'IR',
    'baghdad': 'IQ',
    'dubai': 'AE', 'abu dhabi': 'AE', 'sharjah': 'AE',
    'doha': 'QA',
    'kuwait city': 'KW',
    'manama': 'BH',
    'muscat': 'OM',
    'riyadh': 'SA', 'jeddah': 'SA', 'mecca': 'SA', 'medina': 'SA',
    'amman': 'JO',
    'beirut': 'LB',
    'damascus': 'SY',
    'jerusalem': 'IL', 'tel aviv': 'IL', 'haifa': 'IL',
    'ankara': 'TR', 'istanbul': 'TR', 'izmir': 'TR', 'antalya': 'TR', 'cappadocia': 'TR',
    'baku': 'AZ',
    'yerevan': 'AM',
    'tbilisi': 'GE',
    'tashkent': 'UZ', 'samarkand': 'UZ',
    'almaty': 'KZ',
    'ulaanbaatar': 'MN',
    // Africa
    'cairo': 'EG', 'luxor': 'EG', 'alexandria': 'EG', 'aswan': 'EG',
    'casablanca': 'MA', 'marrakech': 'MA', 'fez': 'MA', 'rabat': 'MA', 'tangier': 'MA',
    'tunis': 'TN',
    'algiers': 'DZ',
    'tripoli': 'LY',
    'nairobi': 'KE', 'mombasa': 'KE',
    'dar es salaam': 'TZ', 'zanzibar': 'TZ', 'arusha': 'TZ',
    'kampala': 'UG',
    'addis ababa': 'ET',
    'accra': 'GH',
    'lagos': 'NG', 'abuja': 'NG',
    'dakar': 'SN',
    'cape town': 'ZA', 'johannesburg': 'ZA', 'durban': 'ZA', 'pretoria': 'ZA',
    'harare': 'ZW',
    'lusaka': 'ZM',
    'maputo': 'MZ',
    'antananarivo': 'MG',
    'luanda': 'AO',
    'kinshasa': 'CD',
    'kigali': 'RW',
    // Oceania
    'sydney': 'AU', 'melbourne': 'AU', 'brisbane': 'AU', 'perth': 'AU', 'adelaide': 'AU',
    'gold coast': 'AU', 'cairns': 'AU', 'darwin': 'AU', 'canberra': 'AU',
    'auckland': 'NZ', 'wellington': 'NZ', 'christchurch': 'NZ', 'queenstown': 'NZ',
    'suva': 'FJ',
    'nuku\'alofa': 'TO',
    'apia': 'WS',
    'port moresby': 'PG',
    // Caribbean
    'bridgetown': 'BB',
    'kingston': 'JM',
    'port of spain': 'TT',
    'nassau': 'BS',
    'george town': 'KY',
};

/**
 * Fetch public holidays for a country+year from Nager.Date API.
 * Results are cached in _holidayCache by "CC-YYYY" key.
 * Returns an array of date strings "YYYY-MM-DD", or [] on error.
 */
async function _fetchPublicHolidays(countryCode, year) {
    // UX-D-35 (batch 50, 24 Dec 2026): one fetch and one cache. Before: this kept its own copy of the same request,
    // and a failure was cached as "no holidays" for the whole session. Now: dates come from the rich list below.
    const rich = await _fetchPublicHolidaysRich(countryCode, year);
    const dates = rich.map(h => h.date);
    _holidayCache[`${countryCode}-${year}`] = dates;
    return dates;
}

// ── UX-D-35 (batch 50, 24 Dec 2026): where a holiday applies ────────────────────────────────────────────────
// Nager.Date marks each holiday `global` (whole country) or lists `counties` (ISO 3166-2 regions, e.g. "DE-BY").
// Before: both fields were dropped, so Bavaria-only Epiphany showed as a holiday in Berlin. Now: the region of
// each covered city (where the country has regional holidays) decides — national → "National holiday in Germany";
// listed region → "Regional holiday (Bavaria)"; other region → not shown; region unknown → "may not apply here".
const _CITY_REGION_MAP = {
    'munich': 'DE-BY', 'berlin': 'DE-BE', 'hamburg': 'DE-HH', 'frankfurt': 'DE-HE', 'cologne': 'DE-NW', 'düsseldorf': 'DE-NW', 'dusseldorf': 'DE-NW', 'stuttgart': 'DE-BW',
    'madrid': 'ES-MD', 'barcelona': 'ES-CT', 'seville': 'ES-AN', 'valencia': 'ES-VC', 'bilbao': 'ES-PV', 'malaga': 'ES-AN',
    'london': 'GB-ENG', 'manchester': 'GB-ENG', 'birmingham': 'GB-ENG', 'bristol': 'GB-ENG', 'liverpool': 'GB-ENG', 'edinburgh': 'GB-SCT', 'glasgow': 'GB-SCT',
    'zurich': 'CH-ZH', 'geneva': 'CH-GE', 'bern': 'CH-BE', 'lausanne': 'CH-VD', 'basel': 'CH-BS',
    'vienna': 'AT-9', 'salzburg': 'AT-5', 'innsbruck': 'AT-7',
    'new york': 'US-NY', 'los angeles': 'US-CA', 'san francisco': 'US-CA', 'san diego': 'US-CA', 'chicago': 'US-IL', 'houston': 'US-TX', 'austin': 'US-TX',
    'miami': 'US-FL', 'seattle': 'US-WA', 'boston': 'US-MA', 'washington dc': 'US-DC', 'washington d.c.': 'US-DC', 'las vegas': 'US-NV',
    'new orleans': 'US-LA', 'nashville': 'US-TN', 'denver': 'US-CO', 'portland': 'US-OR', 'phoenix': 'US-AZ', 'atlanta': 'US-GA', 'minneapolis': 'US-MN',
    'toronto': 'CA-ON', 'ottawa': 'CA-ON', 'vancouver': 'CA-BC', 'montreal': 'CA-QC', 'quebec': 'CA-QC', 'calgary': 'CA-AB',
    'sydney': 'AU-NSW', 'melbourne': 'AU-VIC', 'brisbane': 'AU-QLD', 'gold coast': 'AU-QLD', 'cairns': 'AU-QLD', 'perth': 'AU-WA', 'adelaide': 'AU-SA', 'darwin': 'AU-NT', 'canberra': 'AU-ACT',
};
const _REGION_NAMES = {
    'DE-BW': 'Baden-Württemberg', 'DE-BY': 'Bavaria', 'DE-BE': 'Berlin', 'DE-BB': 'Brandenburg', 'DE-HB': 'Bremen', 'DE-HH': 'Hamburg', 'DE-HE': 'Hesse',
    'DE-MV': 'Mecklenburg-Vorpommern', 'DE-NI': 'Lower Saxony', 'DE-NW': 'North Rhine-Westphalia', 'DE-RP': 'Rhineland-Palatinate', 'DE-SL': 'Saarland',
    'DE-SN': 'Saxony', 'DE-ST': 'Saxony-Anhalt', 'DE-SH': 'Schleswig-Holstein', 'DE-TH': 'Thuringia',
    'ES-AN': 'Andalusia', 'ES-AR': 'Aragon', 'ES-AS': 'Asturias', 'ES-CN': 'Canary Islands', 'ES-CB': 'Cantabria', 'ES-CL': 'Castile and León', 'ES-CM': 'Castilla-La Mancha',
    'ES-CT': 'Catalonia', 'ES-EX': 'Extremadura', 'ES-GA': 'Galicia', 'ES-IB': 'Balearic Islands', 'ES-RI': 'La Rioja', 'ES-MD': 'Madrid', 'ES-MC': 'Murcia',
    'ES-NC': 'Navarre', 'ES-PV': 'Basque Country', 'ES-VC': 'Valencia', 'ES-CE': 'Ceuta', 'ES-ML': 'Melilla',
    'GB-ENG': 'England', 'GB-NIR': 'Northern Ireland', 'GB-SCT': 'Scotland', 'GB-WLS': 'Wales',
    'CH-ZH': 'Zurich', 'CH-GE': 'Geneva', 'CH-BE': 'Bern', 'CH-VD': 'Vaud', 'CH-BS': 'Basel-Stadt', 'CH-LU': 'Lucerne', 'CH-TI': 'Ticino',
    'AT-1': 'Burgenland', 'AT-2': 'Carinthia', 'AT-3': 'Lower Austria', 'AT-4': 'Upper Austria', 'AT-5': 'Salzburg', 'AT-6': 'Styria', 'AT-7': 'Tyrol', 'AT-8': 'Vorarlberg', 'AT-9': 'Vienna',
    'US-NY': 'New York', 'US-CA': 'California', 'US-IL': 'Illinois', 'US-TX': 'Texas', 'US-FL': 'Florida', 'US-WA': 'Washington', 'US-MA': 'Massachusetts', 'US-DC': 'District of Columbia',
    'US-NV': 'Nevada', 'US-LA': 'Louisiana', 'US-TN': 'Tennessee', 'US-CO': 'Colorado', 'US-OR': 'Oregon', 'US-AZ': 'Arizona', 'US-GA': 'Georgia', 'US-MN': 'Minnesota',
    'CA-ON': 'Ontario', 'CA-BC': 'British Columbia', 'CA-QC': 'Quebec', 'CA-AB': 'Alberta',
    'AU-NSW': 'New South Wales', 'AU-VIC': 'Victoria', 'AU-QLD': 'Queensland', 'AU-WA': 'Western Australia', 'AU-SA': 'South Australia', 'AU-NT': 'Northern Territory', 'AU-ACT': 'Australian Capital Territory', 'AU-TAS': 'Tasmania',
};
function _holidayCountryName(cc) {
    try { return new Intl.DisplayNames([typeof s2gUiLocale === 'function' ? s2gUiLocale() : 'en'], { type: 'region' }).of(cc) || cc; } catch (_) { return cc; }
}
function _holidayRegionName(code) { return _REGION_NAMES[code] || String(code || '').replace(/^[A-Z]{2}-/, ''); }
function _holidayList(names, max) {
    const n = names.slice(0, max);
    return names.length > max ? `${n.join(', ')} and ${names.length - max} more` : n.join(', ');
}
/**
 * Where a Nager holiday applies for a city.
 * → { applies: true | false | 'maybe', kind: 'national' | 'regional' | 'regional-unknown' | 'regional-elsewhere', text }
 */
function s2gHolidayScope(h, cityName) {
    const key = String(cityName || '').toLowerCase().trim();
    const cc = _CITY_COUNTRY_MAP[key] || '';
    const country = cc ? _holidayCountryName(cc) : 'this country';
    const counties = Array.isArray(h && h.counties) ? h.counties.filter(Boolean) : [];
    if ((h && h.global !== false) || !counties.length) return { applies: true, kind: 'national', text: `National holiday in ${country}` };
    const names = counties.map(_holidayRegionName);
    const region = _CITY_REGION_MAP[key];
    if (region && counties.includes(region)) return { applies: true, kind: 'regional', text: `Regional holiday in ${_holidayRegionName(region)}, not nationwide` };
    if (region) return { applies: false, kind: 'regional-elsewhere', text: `Regional holiday (${_holidayList(names, 3)}), not in ${cityName}` };
    return { applies: 'maybe', kind: 'regional-unknown', text: `Regional holiday (${_holidayList(names, 3)}) · may not apply in ${cityName}` };
}
window.s2gHolidayScope = s2gHolidayScope;
/** Trips with a day on this date in a city where the holiday applies: ["Test_1 (Paris)", …]. */
function _holidayTripCities(h, countryCode) {
    let trips = [];
    try { trips = Array.isArray(savedItineraries) ? savedItineraries : []; } catch (_) {}
    const out = [];
    trips.forEach(t => {
        const city = String((t && t.city) || '').trim();
        if (!city || _CITY_COUNTRY_MAP[city.toLowerCase()] !== countryCode) return;
        if (!(t.days || []).some(d => d && d.date === h.date)) return;
        if (s2gHolidayScope(h, city).applies === false) return;
        const label = `${t.title || 'Trip'} (${city})`;
        if (!out.includes(label)) out.push(label);
    });
    return out;
}

/**
 * Fetch full public holiday objects for a country+year from Nager.Date.
 * Shares the same API endpoint as _fetchPublicHolidays but stores rich objects.
 * Returns an array of { date: "YYYY-MM-DD", name: string, localName: string }.
 */
const _holidayFailAt = {};   // UX-D-35 (batch 50): "CC-YYYY" → time of the last failed fetch (retried after 5 min)
async function _fetchPublicHolidaysRich(countryCode, year) {
    const cacheKey = `${countryCode}-${year}`;
    if (_holidayRichCache[cacheKey] !== undefined) return _holidayRichCache[cacheKey];
    // UX-D-35 (batch 50, 24 Dec 2026): a failure is remembered for 5 min only (was: "no holidays" for the session)
    if (_holidayFailAt[cacheKey] && Date.now() - _holidayFailAt[cacheKey] < 5 * 60000) return [];
    try {
        const res = await fetch(
            `https://date.nager.at/api/v3/PublicHolidays/${year}/${countryCode}`,
            { signal: AbortSignal.timeout(6000) }
        );
        if (!res.ok) { _holidayFailAt[cacheKey] = Date.now(); return []; }
        const data = await res.json();
        // UX-D-35 (batch 50): keep `global` and `counties` (were dropped, so regional days looked national)
        const rich = Array.isArray(data)
            ? data.map(h => ({ date: h.date, name: h.name, localName: h.localName, global: h.global !== false, counties: Array.isArray(h.counties) ? h.counties : null }))
            : [];
        _holidayRichCache[cacheKey] = rich;
        delete _holidayFailAt[cacheKey];
        return rich;
    } catch (e) {
        _holidayFailAt[cacheKey] = Date.now();
        return [];
    }
}

/**
 * Returns the public holiday object { date, name, localName } for a given city
 * and date string "YYYY-MM-DD", or null if the day is not a public holiday.
 * Called by the itinerary timeline banner renderer.
 */
async function getPublicHolidayForDate(cityName, dateYMD) {
    if (!cityName || !dateYMD) return null;
    const countryCode = _CITY_COUNTRY_MAP[cityName.toLowerCase().trim()];
    if (!countryCode) return null;
    const year = parseInt(dateYMD.slice(0, 4), 10);
    const holidays = await _fetchPublicHolidaysRich(countryCode, year);
    // UX-D-35 (batch 50): skip regional days of other regions; national first; the result carries its scope
    const list = holidays.filter(h => h.date === dateYMD).map(h => Object.assign({}, h, { scope: s2gHolidayScope(h, cityName) })).filter(h => h.scope.applies !== false);
    list.sort((a, b) => (a.scope.applies === true ? 0 : 1) - (b.scope.applies === true ? 0 : 1));
    return list[0] || null;
}

/**
 * Returns true if today is a public holiday in the given city.
 * Returns false if the city is not in the lookup map, or on any error.
 */
async function _isTodayPublicHoliday(cityName) {
    if (!cityName) return false;
    const countryCode = _CITY_COUNTRY_MAP[cityName.toLowerCase().trim()];
    if (!countryCode) return false;

    const today = new Date();
    const year  = today.getFullYear();
    const todayStr = `${year}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    return !!(await getPublicHolidayForDate(cityName, todayStr));   // UX-D-35 (batch 50): regional days of other regions don't count
}

/**
 * Show or hide #holidayNotifierWrapper based on:
 *  - user is on the map tab
 *  - exactly one city is selected
 *  - that city has a public holiday today
 */
async function updateHolidayNotifierVisibility() {
    const wrapper = document.getElementById('holidayNotifierWrapper');
    if (!wrapper) return;

    // Must be on the map tab
    if (typeof activeTabID !== 'undefined' && activeTabID !== 'map') {
        wrapper.classList.add('hidden');
        return;
    }

    // Must have exactly one city selected
    if (!Array.isArray(checkedCitiesStateArray) || checkedCitiesStateArray.length !== 1) {
        wrapper.classList.add('hidden');
        return;
    }

    // UX-D-22 (batch 10, 18 Dec 2026): name the holiday and pulse only the first time each day per city.
    // Before: generic "Public holiday reminder", red, shaking forever (2.8 s infinite) on every filter change.
    const city = checkedCitiesStateArray[0];
    const info = await _todayHolidayInfo(city);
    if (info) {
        _holidayNow = info;
        const btn = document.getElementById('holidayNotifierBtn');
        if (btn) {
            btn.setAttribute('aria-label', `Public holiday today in ${info.city}: ${info.name}${info.more ? ` and ${info.more} more` : ''}. ${info.scope ? info.scope.text : ''}`);   // UX-D-35 (batch 50): scope in the name
            const seenKey = `${info.city}|${info.date}`;
            let seen = [];
            try { seen = JSON.parse(localStorage.getItem('s2g_holiday_seen') || '[]'); } catch (_) {}
            const wasHidden = wrapper.classList.contains('hidden');
            if (!seen.includes(seenKey)) {
                btn.classList.add('holiday-notifier-shake');          // 3 cycles (~8 s), none with reduced motion
                seen.unshift(seenKey);
                try { localStorage.setItem('s2g_holiday_seen', JSON.stringify(seen.slice(0, 10))); } catch (_) {}
            } else if (wasHidden) {
                btn.classList.remove('holiday-notifier-shake');       // seen today: static badge
            }
        }
        wrapper.classList.remove('hidden');
    } else {
        _holidayNow = null;
        wrapper.classList.add('hidden');
    }
}
let _holidayNow = null;
/** { city, name, date, more } for today's public holiday in a city, or null (UX-D-22). */
async function _todayHolidayInfo(cityName) {
    if (!cityName) return null;
    const countryCode = _CITY_COUNTRY_MAP[String(cityName).toLowerCase().trim()];
    if (!countryCode) return null;
    const t = new Date();
    const ymd = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
    // UX-D-35 (batch 50, 24 Dec 2026): only holidays that apply in this city (or may: region unknown), national first,
    // with their scope and the user's trips that have a day on this date in a covered city of the same country.
    const list = (await _fetchPublicHolidaysRich(countryCode, t.getFullYear()))
        .filter(h => h.date === ymd)
        .map(h => Object.assign({}, h, { scope: s2gHolidayScope(h, cityName) }))
        .filter(h => h.scope.applies !== false)
        .sort((a, b) => (a.scope.applies === true ? 0 : 1) - (b.scope.applies === true ? 0 : 1));
    if (!list.length) return null;
    // de-duplicate (some countries list the same day once per region)
    const names = [...new Set(list.map(h => h.name || h.localName).filter(Boolean))];
    return { city: cityName, name: names[0] || 'a public holiday', date: ymd, more: Math.max(0, names.length - 1),
             scope: list[0].scope, trips: _holidayTripCities(list[0], countryCode) };
}

/**
 * Tap handler for the holiday notifier button.
 * Shows a two-line persistent speech bubble using the shared HUD,
 * auto-dismisses after 2.6 s (same as other bubbles) or on any tap.
 */
function handleHolidayNotifierTap(event) {
    if (window.s2gMetrics) s2gMetrics.count('open_holiday');   // UX-0-26 review (batch 61, 24 Dec 2026): which tools people open
    if (event) event.stopPropagation();

    const hud       = document.getElementById('globalToastSpeechBubbleHUD');
    const textNode  = document.getElementById('speechBubbleTextContainer');
    const pointer   = document.getElementById('bubblePointerNode');
    if (!hud || !textNode) return;

    // Dismiss any live bubble first
    if (typeof killLiveSpeechBubbleHUDState === 'function') killLiveSpeechBubbleHUDState();

    // UX-D-22 (batch 10): the bubble carries the information. Before: "Public holiday reminder!
    // Check the calendar of the selected city." (no name, 2.6 s). Now: "Today is Christmas Day in
    // London." for 6 s; textContent because the name comes from an API.
    const h = _holidayNow;
    // UX-D-35 (batch 50, 24 Dec 2026): + where it applies and which of your trips it touches.
    // Before: "Today is Epiphany in Munich." for every holiday, regional or not. Now: "Today is Epiphany in Munich.
    // Regional holiday in Bavaria, not nationwide. Your trips that day: Alps (Munich). Source: Nager.Date."
    textNode.textContent = h
        ? `Today is ${h.name} in ${h.city}${h.more ? ` (and ${h.more} more holiday${h.more > 1 ? 's' : ''})` : ''}. `
          + (h.scope ? `${h.scope.text}. ` : '')
          + (h.trips && h.trips.length ? `Your trips that day: ${_holidayList(h.trips, 3)}. ` : '')
          + 'Source: Nager.Date.'   // UX-D-26 (batch 19)
        : 'Today is a public holiday here.';
    const _hb = document.getElementById('holidayNotifierBtn');
    if (_hb) _hb.classList.remove('holiday-notifier-shake');   // tapped: stop any remaining pulse

    // Position bubble above the notifier button
    const btn = document.getElementById('holidayNotifierBtn');
    if (btn) {
        const rect          = btn.getBoundingClientRect();
        const anchorCenterX = rect.left + rect.width / 2;
        const bubbleWidth   = 240;
        const margin        = 8;
        const leftPos = Math.max(margin,
            Math.min(window.innerWidth - bubbleWidth - margin,
                anchorCenterX - bubbleWidth / 2));

        hud.style.left = leftPos + 'px';
        hud.style.top  = rect.top  + 'px';

        if (pointer) {
            const pLeft = Math.max(8, Math.min(bubbleWidth - 20,
                Math.round(anchorCenterX - leftPos - 6)));
            pointer.style.left  = pLeft + 'px';
            pointer.style.right = 'auto';
        }
    }

    // Show with pop animation
    hud.classList.remove('hidden');
    hud.classList.remove('bubble-popup-anim');
    void hud.offsetWidth; // force reflow
    hud.classList.add('bubble-popup-anim');

    // Auto-dismiss after 6 s (UX-D-22: was 2.6 s, shorter than reading time) or on any tap
    // UX-D-35 (batch 50): longer text (scope + trips) gets more time: 6 s + 50 ms per character over 80, max 12 s
    const _hLen = (textNode.textContent || '').length;
    speechBubbleHideTimer = setTimeout(() => {
        if (typeof killLiveSpeechBubbleHUDState === 'function') killLiveSpeechBubbleHUDState();
    }, Math.min(12000, 6000 + Math.max(0, _hLen - 80) * 50));
}

// ═══════════════════════════════════════════════════════════════════════════
// TASKS DRAWER
// Smart booking/reservation reminder list derived from saved spots and
// future itinerary entries.
//
// • Action labels are computed locally by a multi-field scoring engine —
//   no API call needed.  Fields scanned: booking_requirement (highest weight),
//   category, spot_name, notes, long_description, opening_hours.
// • State (done, muted) is stored in localStorage and survives reloads.
// • Entry point: fa-clipboard-check button in the top HUD, between sync and settings.
// ═══════════════════════════════════════════════════════════════════════════

const _TASKS_LS_DONE  = 'save2go_tasks_done_v1';
const _TASKS_LS_MUTED = 'save2go_tasks_muted_v1';

let _tasksTab    = 'saved'; // 'saved' | 'itin'
let _tasksFilter = 'all';   // 'all' | 'muted'

// ── State helpers ─────────────────────────────────────────────────────────
function _tasksGetDone()      { try { return new Set(JSON.parse(localStorage.getItem(_TASKS_LS_DONE)  || '[]')); } catch { return new Set(); } }
function _tasksGetMuted()     { try { return new Set(JSON.parse(localStorage.getItem(_TASKS_LS_MUTED) || '[]')); } catch { return new Set(); } }
function _tasksSaveDone(s)    { localStorage.setItem(_TASKS_LS_DONE,  JSON.stringify([...s])); }
function _tasksSaveMuted(s)   { localStorage.setItem(_TASKS_LS_MUTED, JSON.stringify([...s])); }

// ── Action scoring engine ─────────────────────────────────────────────────
/**
 * Scans all available fields on a spot and returns
 * { label: string, urgency: 1|2|3 } or null if the spot needs no action.
 *
 * urgency 3 = required (red)   · 2 = recommended (amber)   · 1 = optional (sky)
 */
function _tasksComputeAction(spot) {
    const lc = t => (t || '').toLowerCase();
    const bookingReq = lc(spot.booking_requirement);
    const cat        = lc(spot.category);
    const allText    = [spot.spot_name, spot.notes, spot.long_description, spot.opening_hours].join(' ').toLowerCase();

    // ── Phrases that explicitly signal NO user action is needed ───────────
    // If any of these appear in booking_requirement or the full text, the
    // spot is not actionable and must be excluded from the task menu.
    const NON_ACTIONABLE = [
        'no booking', 'no reservation', 'no reserv', 'no advance',
        'not required', 'not needed', 'none required', 'not applicable',
        'walk-in', 'walk in', 'free entry', 'free admission',
        'open to all', 'open to public', 'always open',
        'no need to book', 'without reservation', 'just turn up',
        'drop in', 'drop-in',
    ];

    // ── Tier 1: explicit booking_requirement field ─────────────────────────
    // The field is free text ("No entry tickets are needed…", "Paid tickets are
    // required…; the courtyard is free"), so read it sentence by sentence:
    // a clause only creates a task if it asks for booking/tickets AND doesn't
    // negate it. Optional bookings and transit passes never create tasks.
    if (bookingReq && bookingReq !== 'n/a' && bookingReq !== 'none'
        && bookingReq !== '-' && bookingReq !== 'no' && bookingReq.length > 2) {

        for (const phrase of NON_ACTIONABLE) {
            if (bookingReq.startsWith(phrase)) return null;
        }
        if (/(booking|reservations?|registration)[^.;!]{0,25}\boptional\b/.test(bookingReq)) return null;

        const NEG   = /\bno\b[^.;]{0,30}(book|ticket|fee|entry|admission|reserv|registration|advance|pass)|\bnot (required|needed|necessary)\b|\b(isn't|aren't) (required|needed|necessary)\b|\bwithout (a |any )?(booking|ticket|reserv)|\bfree (entry|admission|access|of charge|to (the )?public)|\bcompletely free\b|\b100% free\b|\b(is|are) free\b|metro|navigo|transit|bus ticket|city pass|travel pass/;
        const WHAT  = /book|reserv|ticket|timed|time slot|slot|admission|registration/;
        const NEED  = /required|mandatory|must|essential|strict|recommend|advised|advance|ahead|sell out|sold out|only/;
        const STRONG = /required|mandatory|must|essential|strict|sell out|sold out|\bonly\b/;

        let urgency = 0;
        for (const clause of bookingReq.split(/[.;!]+|,?\s+but\s+/)) {
            const c = clause.trim();
            if (!c || NEG.test(c) || !WHAT.test(c) || !NEED.test(c)) continue;
            urgency = Math.max(urgency, STRONG.test(c) ? 3 : 2);
        }
        if (!urgency) return null;

        const raw = (spot.booking_requirement || '').trim();
        const label = raw.length <= 48 ? raw : (urgency >= 3 ? 'Booking required' : 'Booking recommended');
        return { label, urgency, source: 'from booking info' };   // UX-A-33 (batch 12): every task says where it came from
    }

    // ── Before Tiers 2+3: bail out if any non-actionable phrase appears
    // anywhere in the spot's text (notes, description, opening hours, name)
    for (const phrase of NON_ACTIONABLE) {
        if (allText.includes(phrase)) return null;
    }

    let score = 0;
    let label = null;
    let urgency = 1;

    // ── Tier 2: category signals (boost only — not sufficient alone) ───────
    // Category contributes +1 toward the threshold; it cannot trigger an
    // entry on its own — at least one concrete keyword (Tier 3) is required.
    if (/food|restaurant|dining|cafe|café|eatery|bistro|brasserie/.test(cat)) {
        score += 1; label = 'Reservation recommended';
    } else if (/activity|tour|excursion|experience|adventure|sport/.test(cat)) {
        score += 1; label = 'Pre-booking recommended';
    } else if (/nightlife|bar|drink|club|cocktail|lounge/.test(cat)) {
        score += 1; label = 'Reservation recommended';
    } else if (/culture|museum|gallery|exhibit|theatre|theater/.test(cat)) {
        score += 1; label = 'Tickets recommended';
    }
    // Photo, Viewpoint, Nature, Shopping, Landmark → no inherent booking need

    // ── Tier 3: keyword scan across all text fields ────────────────────────
    // Intentionally excludes vague signals like 'popular', 'queue', 'famous',
    // 'iconic' — these do not indicate a real booking obligation.
    const BOOK_KW = [
        'book', 'reserv', 'ticket', 'advance booking', 'advance purchase',
        'limited seat', 'limited space', 'capacity', 'sell out', 'sold out',
        'waiting list', 'pre-book', 'must book', 'booking required',
        'reservation required', 'pre-register',
    ];
    const BOOST_KW = ['michelin', 'exclusive', 'world-class'];

    let kwHits = 0;
    for (const kw of BOOK_KW)  { if (allText.includes(kw) && ++kwHits >= 3) break; }
    for (const kw of BOOST_KW) { if (allText.includes(kw)) { urgency = Math.min(urgency + 1, 3); break; } }

    score += kwHits;

    if (score >= 4) urgency = 3;
    else if (score >= 2) urgency = Math.max(urgency, 2);

    // Gate: category alone (score = 1, kwHits = 0) is not enough.
    // A spot must have at least one concrete booking keyword to appear.
    if (kwHits === 0) return null;
    if (score < 2)    return null;
    if (!label)       label = 'Check availability';

    // UX-A-33 (batch 12): name the field the keyword came from. Heuristic is English-only phrase matching.
    const inNotes = BOOK_KW.some(kw => String(spot.notes || '').toLowerCase().includes(kw));
    return { label, urgency, source: inNotes ? 'from your note' : 'from the spot details' };
}

// ── Drawer open/close ─────────────────────────────────────────────────────
function toggleTasksDrawer(show) {
    const drawer = document.getElementById('tasksDrawer');
    if (!drawer) return;
    drawer.classList.toggle('hidden', !show);
    if (show) {
        // Mutual exclusion with other right-side drawers
        document.getElementById('settingsDrawer')?.classList.add('hidden');
        document.getElementById('profileDrawer')?.classList.add('hidden');
        // Always start with the spot panel closed
        document.getElementById('tasksSpotPanel')?.classList.add('hidden');
        _tasksFilter = 'all';
        _tasksTab    = 'saved';
        _syncTasksTabUI();
        _syncTasksFilterUI();
        _renderTasksList();
        _tasksPaintCaption();
    } else {
        // Ensure the spot panel is hidden when the drawer closes
        document.getElementById('tasksSpotPanel')?.classList.add('hidden');
    }
}

// ── Tab and filter UI sync ────────────────────────────────────────────────
function _syncTasksTabUI() {
    const savedBtn = document.getElementById('tasksTabBtnSaved');
    const itinBtn  = document.getElementById('tasksTabBtnItin');
    savedBtn?.classList.toggle('is-on', _tasksTab === 'saved');
    itinBtn?.classList.toggle('is-on',  _tasksTab === 'itin');
    savedBtn?.setAttribute('aria-selected', String(_tasksTab === 'saved'));
    itinBtn?.setAttribute('aria-selected',  String(_tasksTab === 'itin'));
}

function _syncTasksFilterUI() {
    // Single "Muted" link toggles between the to-do list and muted items
    const mutedBtn = document.getElementById('tasksToggleBtnMuted');
    // UX-A-33 (batch 12): "Muted" → "Not needed" (a wrong guess is dismissed for good)
    if (mutedBtn) mutedBtn.textContent = _tasksFilter === 'muted' ? 'Back to tasks' : 'Not needed';
}

function switchTasksTab(tab) {
    _tasksTab = tab;
    _syncTasksTabUI();
    _renderTasksList();
}

function setTasksFilter(filter) {
    _tasksFilter = filter;
    _syncTasksFilterUI();
    _renderTasksList();
}

// ── Badge + pending notch helpers ─────────────────────────────────────────
function _tasksUpdateBadge(count) {
    [document.getElementById('tasksHudBadge'),
     document.getElementById('tasksHeaderBadge')].forEach(el => {
        if (!el) return;
        el.classList.toggle('hidden', count < 1);
        el.textContent = count > 99 ? '99+' : String(count);
    });
    // UX-A-33 (batch 12): hub row says the count in words. Before: always "Open tasks for your spots".
    const hs = document.getElementById('v6HubTasksSub');
    // UX-A-18 (batch 25): say the scope of the number (the badge counts saved-spot tasks only, not trip tasks).
    if (hs) hs.textContent = count > 0 ? `${count} saved-spot ${count === 1 ? 'task' : 'tasks'} to do` : 'Booking reminders from your spots';
}

/** Updates the "X/Y Pending" notch below the drawer header. */
function _tasksUpdatePendingNotch(pending, total) {
    const pEl = document.getElementById('tasksPendingCount');
    const tEl = document.getElementById('tasksTotalCount');
    if (pEl) pEl.textContent = String(pending);
    if (tEl) tEl.textContent = String(total);
}

/**
 * Saved-spot tasks are scoped to what the user is planning right now:
 *  • only the selected city (when one is selected), and
 *  • never spots already marked Done (visited — booking no longer relevant).
 * Without this the list mixed every city (300+ items) and the badge was always 99+.
 */
function _tasksScopedRows() {
    const rows = Array.isArray(travelSpots) ? travelSpots : [];
    const city = (typeof checkedCitiesStateArray !== 'undefined' && checkedCitiesStateArray.length)
        ? String(checkedCitiesStateArray[0]).trim() : null;
    return rows.filter(r =>
        (!city || String(r.city || '').trim() === city) &&
        String(r.status || '').toLowerCase().trim() !== 'done');
}

function _tasksUpdateScopeLabel() {
    const el = document.getElementById('tasksScopeLabel');
    if (!el) return;
    const city = (typeof checkedCitiesStateArray !== 'undefined' && checkedCitiesStateArray.length)
        ? checkedCitiesStateArray[0] : null;
    el.textContent = (_tasksTab === 'saved') ? (city ? ' · ' + city : ' · All cities') : '';
}

/** Called after data loads — pre-computes the pending count for the HUD badge. */
function initTasksBadge() {
    const rows  = _tasksScopedRows();
    const done  = _tasksGetDone();
    const muted = _tasksGetMuted();
    let count = 0;
    for (const row of rows) {
        if (!_tasksComputeAction(row)) continue;
        const key = String(row.rowid);
        if (!done.has(key) && !muted.has(key)) count++;
    }
    _tasksUpdateBadge(count);
}

// ── Urgency pill style ────────────────────────────────────────────────────
function _tasksUrgencyPill(urgency) {
    if (urgency >= 3) return 'text-red-400 bg-red-500/10 border border-red-500/20';
    if (urgency >= 2) return 'text-amber-400 bg-amber-500/10 border border-amber-500/20';
    return 'text-sky-400 bg-sky-500/10 border border-sky-500/20';
}

// ── Row builder ───────────────────────────────────────────────────────────
function _tasksBuildRow(spot, taskKey, action, isDone, isMuted) {
    const _esc    = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    const safeKey = _esc(taskKey);
    const rowid   = _esc(String(spot.rowid || ''));
    // UX-A-33 (batch 12): the meta line carries the reason ("Booking required · from booking info"); the label
    // clamps to one line and the short source never gets cut off
    const label   = isDone ? 'Booked' : action.label;
    const srcHtml = !isDone && action.source ? `<span class="v6-task-src">· ${_esc(action.source)}</span>` : '';
    const dotCls  = action.urgency >= 3 ? 'is-urgent' : 'is-normal';

    // UX-A-18 (batch 25, 23 Dec 2026): the row is a plain list item; check, name and bell are three sibling
    // buttons (no button inside role=button). Check and bell hit areas 44×44 (26 px circle stays visual).
    // Before: role=button row wrapping a 26×26 check and a 36×36 bell 12 px apart.
    const row = document.createElement('div');
    row.className = 'v6-task-row' + (isDone ? ' is-done' : '');
    const nm = _esc(spot.spot_name);
    row.innerHTML = `
        <button type="button" class="v6-task-check${isDone ? ' is-on' : ''}" onclick="tasksToggleDone('${safeKey}')"
                aria-label="${isDone ? 'Mark ' + nm + ' as not booked' : 'Mark ' + nm + ' as booked'}" aria-pressed="${isDone}">
            <span class="v6-task-circle" aria-hidden="true"><i class="fa-solid fa-check"></i></span>
        </button>
        <button type="button" class="v6-task-main" aria-label="Open details for ${nm}">
            <div class="v6-task-name">${nm}</div>
            <div class="v6-task-meta">${isDone ? '' : `<span class="v6-task-dot ${dotCls}"></span>`}<span class="v6-task-lbl">${_esc(label)}</span>${srcHtml}</div>
        </button>
        <button type="button" class="v6-task-mute" onclick="tasksToggleMute('${safeKey}')"
                aria-label="${isMuted ? 'Needed after all' : 'Not needed'}: ${nm}" title="${isMuted ? 'Needed after all' : 'Not needed'}">
            <i class="fa-solid ${isMuted ? 'fa-bell' : 'fa-bell-slash'}" aria-hidden="true"></i>
        </button>`;
    row.querySelector('.v6-task-main').onclick = () => tasksOpenTray(String(spot.rowid || ''));
    return row;
}

/** Small section heading inside the tasks list */
function _tasksGroupHeader(container, text, count) {
    const h = document.createElement('div');
    h.className = 'v6-task-group';
    h.innerHTML = `<span>${String(text).replace(/</g, '&lt;')}</span>${count != null ? `<span class="v6-muted-txt">${count}</span>` : ''}`;
    container.appendChild(h);
}

// ── Empty-state helper ────────────────────────────────────────────────────
// UX-A-33 (batch 12, 18 Dec 2026): each empty case has its own icon, message and (where useful) action;
// only "all done" uses the check icon. Before: every empty state was a 50%-opacity check, so "no data" looked like "done".
function _tasksEmptyState(container, msg, opt) {
    const o = opt || {};
    const el = document.createElement('div');
    el.className = 'v6-empty v6-task-empty' + (o.kind === 'done' ? ' is-done' : '');
    el.setAttribute('role', 'status');
    const ico = o.icon || (o.kind === 'done' ? 'fa-circle-check' : 'fa-clipboard-list');
    el.innerHTML = `<i class="fa-solid ${ico}" aria-hidden="true"></i><div class="v6-task-empty-title">${msg}</div>`
        + (o.sub ? `<div class="v6-task-empty-sub">${o.sub}</div>` : '')
        + (o.btn ? `<button class="v6-btn v6-btn-primary" type="button">${o.btn}</button>` : '');
    if (o.btn && o.onBtn) el.querySelector('button').onclick = o.onBtn;
    container.appendChild(el);
}
function _tasksGoNewTrip() {
    toggleTasksDrawer(false);
    if (typeof switchMasterMenuDashboardTab === 'function') switchMasterMenuDashboardTab('itinerary');
    setTimeout(() => { if (typeof openItineraryCreationDrawerForm === 'function') openItineraryCreationDrawerForm(); }, 300);
}
function _tasksGoSaveSpots() {
    toggleTasksDrawer(false);
    if (typeof v6GoSaveFirstSpots === 'function') v6GoSaveFirstSpots();
}
// One-time caption under the title: where tasks come from (shown on the first open only).
function _tasksPaintCaption() {
    const head = document.querySelector('#tasksDrawer .v6-tasks-head'); if (!head) return;
    let cap = document.getElementById('tasksCaption');
    const KEY = 's2g_tasks_caption_seen';
    let seen = false; try { seen = localStorage.getItem(KEY) === '1'; } catch (_) {}
    if (seen) { if (cap) cap.remove(); return; }
    if (!cap) {
        cap = document.createElement('p'); cap.id = 'tasksCaption'; cap.className = 'v6-tasks-caption';
        cap.textContent = "Suggested from your spots' notes and booking info. Tick when booked, or mark Not needed.";
        const sh = head.querySelector('.v6-sh-head'); if (sh) sh.insertAdjacentElement('afterend', cap); else head.prepend(cap);
    }
    try { localStorage.setItem(KEY, '1'); } catch (_) {}
}

// ── Main render ───────────────────────────────────────────────────────────
function _renderTasksList() {
    const container = document.getElementById('tasksListContent');
    if (!container) return;
    container.innerHTML = '';
    _tasksUpdateScopeLabel();
    if (_tasksTab === 'saved') _tasksRenderSavedTab(container);
    else                       _tasksRenderItinTab(container);
}

// ── Saved Spots tab ───────────────────────────────────────────────────────
function _tasksRenderSavedTab(container) {
    const rows = _tasksScopedRows();
    if (!rows.length) {
        _tasksUpdateBadge(0); _tasksUpdatePendingNotch(0, 0);   // UX-A-33 / A-24: reset counts on empty
        const anySpots = Array.isArray(travelSpots) && travelSpots.length > 0;
        if (anySpots) _tasksEmptyState(container, 'No open spots in this city', { icon: 'fa-location-dot', sub: 'Pick another city, or save more places here.' });
        else _tasksEmptyState(container, 'Save a spot to get booking reminders', { icon: 'fa-bookmark', sub: 'Tasks are suggested from the notes and booking info of the places you save.', btn: 'Save your first spots', onBtn: _tasksGoSaveSpots });
        return;
    }

    const done  = _tasksGetDone();
    const muted = _tasksGetMuted();

    // Score every row
    const all = [];
    for (const row of rows) {
        const action = _tasksComputeAction(row);
        if (!action) continue;
        const key = String(row.rowid);
        all.push({ row, action, key, isDone: done.has(key), isMuted: muted.has(key) });
    }

    if (!all.length) { _tasksUpdateBadge(0); _tasksUpdatePendingNotch(0, 0); _tasksEmptyState(container, 'Nothing to book', { icon: 'fa-clipboard-list', sub: "None of your spots' notes or booking info mention tickets or reservations." }); return; }

    // Update HUD badge and pending notch with live counts
    const pendingCount = all.filter(i => !i.isDone && !i.isMuted).length;
    _tasksUpdateBadge(pendingCount);
    _tasksUpdatePendingNotch(pendingCount, all.length);

    // Apply filter: 'muted' shows only muted; 'all' shows non-muted
    const visible = _tasksFilter === 'muted' ? all.filter(i => i.isMuted)
                                              : all.filter(i => !i.isMuted);
    if (!visible.length) {
        if (_tasksFilter === 'muted') _tasksEmptyState(container, 'Nothing marked Not needed', { icon: 'fa-bell-slash' });
        else _tasksEmptyState(container, 'All caught up', { kind: 'done', sub: 'Everything here is booked.' });
        return;
    }

    // Sort: pending first sorted by urgency desc, done items last
    visible.sort((a, b) => {
        if (a.isDone !== b.isDone) return a.isDone ? 1 : -1;
        return b.action.urgency - a.action.urgency;
    });

    if (_tasksFilter === 'muted') {
        _tasksGroupHeader(container, 'Not needed', visible.length);
        visible.forEach(i => container.appendChild(_tasksBuildRow(i.row, i.key, i.action, i.isDone, i.isMuted)));
        return;
    }
    if (!pendingCount) _tasksEmptyState(container, 'All caught up', { kind: 'done', sub: 'Everything here is booked.' });   // UX-A-33
    const groups = [
        ['Book now',    visible.filter(i => !i.isDone && i.action.urgency >= 3)],
        ['Recommended', visible.filter(i => !i.isDone && i.action.urgency <  3)],
        ['Booked',      visible.filter(i =>  i.isDone)],
    ];
    for (const [title, items] of groups) {
        if (!items.length) continue;
        _tasksGroupHeader(container, title, items.length);
        items.forEach(i => container.appendChild(_tasksBuildRow(i.row, i.key, i.action, i.isDone, i.isMuted)));
    }
}

// ── Itinerary tab ─────────────────────────────────────────────────────────
function _tasksRenderItinTab(container) {
    const itins = Array.isArray(savedItineraries) ? savedItineraries : [];
    if (!itins.length) { _tasksUpdatePendingNotch(0, 0); _tasksEmptyState(container, 'Plan a trip to see tasks by day', { icon: 'fa-route', sub: 'Bookings for the stops in your upcoming trips show up here.', btn: 'New trip', onBtn: _tasksGoNewTrip }); return; }

    const today = new Date().toISOString().slice(0, 10);
    const done  = _tasksGetDone();
    const muted = _tasksGetMuted();
    const rows  = Array.isArray(travelSpots) ? travelSpots : [];

    const all = [];
    for (const itin of itins) {
        if (!Array.isArray(itin.days)) continue;
        const futureDays = itin.days.filter(d => d.date && d.date >= today && !d.isSuggested);
        if (!futureDays.length) continue;

        for (const day of futureDays) {
            for (const spot of (day.timeline || [])) {
                // Enrich with full row data for richer field scanning
                const full = rows.find(r => r.rowid != null && String(r.rowid) === String(spot.rowid))
                          || rows.find(r => r.spot_name === spot.spot_name);
                const spotData = full ? { ...spot, ...full } : spot;

                const action = _tasksComputeAction(spotData);
                if (!action) continue;

                const key = `itin:${itin.id}:${spot.rowid || spot.spot_name}`;
                all.push({
                    row: spotData, action, key,
                    isDone:  done.has(key),
                    isMuted: muted.has(key),
                    itinTitle: itin.title || 'Itinerary',
                    date: day.date,
                });
            }
        }
    }

    if (!all.length) { _tasksUpdatePendingNotch(0, 0); _tasksEmptyState(container, 'Nothing to book in your upcoming trips', { icon: 'fa-calendar-day', sub: 'Past days and stops without booking info are left out.' }); return; }

    // Update pending notch
    _tasksUpdatePendingNotch(all.filter(i => !i.isDone && !i.isMuted).length, all.length);

    const visible = _tasksFilter === 'muted' ? all.filter(i => i.isMuted)
                                              : all.filter(i => !i.isMuted);
    if (!visible.length) {
        if (_tasksFilter === 'muted') _tasksEmptyState(container, 'Nothing marked Not needed', { icon: 'fa-bell-slash' });
        else _tasksEmptyState(container, 'All caught up', { kind: 'done', sub: 'Every stop that needs booking is booked.' });
        return;
    }

    // Sort: pending first → earliest date → urgency desc, done last
    visible.sort((a, b) => {
        if (a.isDone !== b.isDone) return a.isDone ? 1 : -1;
        if (a.date   !== b.date)   return a.date < b.date ? -1 : 1;
        return b.action.urgency - a.action.urgency;
    });

    if (_tasksFilter !== 'muted' && !visible.some(i => !i.isDone)) _tasksEmptyState(container, 'All caught up', { kind: 'done', sub: 'Every stop that needs booking is booked.' });   // UX-A-33
    // Render grouped by itinerary name
    let lastTitle = null;
    for (const item of visible) {
        if (item.itinTitle !== lastTitle) {
            _tasksGroupHeader(container, item.itinTitle);
            lastTitle = item.itinTitle;
        }
        container.appendChild(_tasksBuildRow(item.row, item.key, item.action, item.isDone, item.isMuted));
    }
}

// ── Action handlers ───────────────────────────────────────────────────────
// UX-A-18 (batch 25, 23 Dec 2026): both toggles are reversible, so no confirm but an Undo snackbar
// ("Marked booked · Undo", "Marked not needed · Undo"). Before: silent toggle, the row jumped away.
function tasksToggleDone(taskKey, _noUndo) {
    const done = _tasksGetDone();
    const was = done.has(taskKey);
    if (was) done.delete(taskKey); else done.add(taskKey);
    _tasksSaveDone(done);
    _renderTasksList();
    if (!_noUndo && typeof window.v6Notify === 'function')
        window.v6Notify('undo', was ? 'Marked not booked' : 'Marked booked', { undo: () => tasksToggleDone(taskKey, true), ms: 8000 });
}

function tasksToggleMute(taskKey, _noUndo) {
    const muted = _tasksGetMuted();
    const was = muted.has(taskKey);
    if (was) muted.delete(taskKey); else muted.add(taskKey);
    _tasksSaveMuted(muted);
    _renderTasksList();
    if (!_noUndo && typeof window.v6Notify === 'function')
        window.v6Notify('undo', was ? 'Marked needed again' : 'Marked not needed', { undo: () => tasksToggleMute(taskKey, true), ms: 8000 });
}

// ── Tasks spot panel state ────────────────────────────────────────────────
let _tspCurrentRow    = null;  // full spot object currently shown in the panel
let _tspCurrentTaskKey = null; // task key for done-toggle from panel

/**
 * Open the self-contained spot detail panel inside #tasksDrawerBody.
 * Exact replica of revealMapItemDetailTrayHUD — same logic, tsp* element IDs.
 */
function tasksOpenTray(rowid) {
    const rows = Array.isArray(travelSpots) ? travelSpots : [];
    const row  = rows.find(r => String(r.rowid) === String(rowid));
    if (!row) return;

    _tspCurrentRow     = row;
    _tspCurrentTaskKey = String(row.rowid);

    const panel = document.getElementById('tasksSpotPanel');
    if (!panel) return;

    const isDone    = (row.status || '').toLowerCase().trim() === 'done';
    const isStarred = !!(
        row.priority === 'high' || row.isHigh ||
        (row.priority || '').toLowerCase() === 'starred'
    );
    const ticketLink = (row.ticket_url || '').trim();

    // ── Reset flip to front face ──────────────────────────────────────────
    const flipContainer = document.getElementById('tspFlipContainer');
    if (flipContainer) flipContainer.classList.remove('flipped');

    // ── Distance badge — computed on-the-fly ─────────────────────────────
    // travelSpots objects never carry distStr (that's only on the enriched
    // copies returned by getFilteredDatasetRows). Mirror the same logic.
    const distBadge = document.getElementById('tspDistanceBadge');
    if (distBadge) {
        const _dLat = row.latitude  ? String(row.latitude).trim()  : '';
        const _dLng = row.longitude ? String(row.longitude).trim() : '';
        const _hasLatLon = _dLat !== '' && _dLat !== '0' && _dLng !== '' && _dLng !== '0';
        let _distLabel, _distWarn = false;
        if (!_hasLatLon) {
            _distLabel = "<i class='fa-solid fa-triangle-exclamation'></i>";
            _distWarn  = true;
        } else if (!gpsStatusCachedBool) {
            _distLabel = "<i class='fa-solid fa-location-dot'></i>";
        } else {
            const _d = calculateDistance(userLat, userLon, parseFloat(_dLat), parseFloat(_dLng));
            _distLabel = s2gFmtDistance(_d * 1000);   // UX-B-37 (batch 16): one formatter
        }
        distBadge.innerHTML   = _distLabel;
        distBadge.className   = _distWarn
            ? 'text-xs font-mono font-bold bg-amber-500/10 text-amber-400 px-2 py-1 rounded-lg border border-amber-500/20 shrink-0 h-fit'
            : 'text-xs font-mono font-bold px-2 py-1 rounded-lg shrink-0 h-fit bg-pink-500/10 text-pink-400';
    }

    // ── Weather badge ─────────────────────────────────────────────────────
    const weatherBadge = document.getElementById('tspWeatherBadge');
    if (weatherBadge) {
        const wLat = row.latitude  ? String(row.latitude).trim()  : '';
        const wLng = row.longitude ? String(row.longitude).trim() : '';
        const hasCoords = wLat !== '' && wLat !== '0' && wLng !== '' && wLng !== '0';
        if (!hasCoords) {
            weatherBadge.className = 'inline-flex items-center gap-1 text-xs font-mono font-bold px-2 py-1 rounded-lg shrink-0 h-fit bg-slate-900/50 text-slate-600';
            weatherBadge.innerHTML = '<i class="fa-solid fa-cloud text-[10px]" style="opacity:0.35"></i>' +
                                     '<i class="fa-solid fa-slash text-[7px]" style="margin-left:-0.55em;opacity:0.35"></i>';
        } else {
            weatherBadge.className = 'inline-flex items-center gap-1 text-xs font-mono font-bold px-2 py-1 rounded-lg shrink-0 h-fit bg-sky-500/10 text-sky-300';
            weatherBadge.innerHTML = '<i class="fa-solid fa-cloud text-[10px] opacity-40"></i>';
            if (typeof fetchWeatherForCoords === 'function') {
                fetchWeatherForCoords(parseFloat(wLat), parseFloat(wLng)).then(w => {
                    const badge = document.getElementById('tspWeatherBadge');
                    if (w && badge) {
                        badge.innerHTML = `<i class="fa-solid ${w.iconClass} text-[10px]"></i><span>${s2gTempVal(w.temp)}°</span>`;
                    }
                });
            }
        }
    }

    // ── City / category badge ─────────────────────────────────────────────
    const iconCls = (typeof getCategoryIconClass === 'function')
        ? getCategoryIconClass(row.category) : 'fa-location-dot text-slate-400';
    const cat  = row.category || 'General';
    const city = row.city     || 'Global';
    const cityBadge = document.getElementById('tspCityBadge');
    if (cityBadge) cityBadge.innerHTML =
        `<i class="fa-solid ${iconCls} text-[8px] shrink-0"></i>` +
        `<span class="uppercase tracking-wider">${cat}</span>` +
        `<span class="text-slate-700 font-normal">•</span>` +
        `<span class="uppercase tracking-wider text-slate-500">${city}</span>`;

    // ── Booked badge ──────────────────────────────────────────────────────
    const bookedBadge = document.getElementById('tspBookedBadge');
    if (bookedBadge) bookedBadge.classList.toggle(
        'hidden', (row.status || '').toLowerCase().trim() !== 'booked');

    // ── Spot title ────────────────────────────────────────────────────────
    const titleEl = document.getElementById('tspSpotTitle');
    if (titleEl) {
        titleEl.innerText = row.spot_name || 'Unnamed spot';
        titleEl.className = isDone
            ? 'text-base font-black text-slate-500 line-through mt-2 truncate'
            : 'text-base font-black text-slate-200 mt-2 truncate';
    }

    // ── Notes ─────────────────────────────────────────────────────────────
    const notesEl = document.getElementById('tspSpotNotes');
    if (notesEl) {
        notesEl.innerText = row.notes || 'No notes yet.';
        notesEl.className = isDone
            ? 'text-xs text-slate-500 leading-relaxed overflow-y-auto subtle-scrollbar max-h-[220px] line-through pr-1 select-none'
            : 'text-xs text-slate-400 leading-relaxed overflow-y-auto subtle-scrollbar max-h-[220px] pr-1 select-none';
    }

    // ── Reference button ──────────────────────────────────────────────────
    const refBtn = document.getElementById('tspOpenReferenceBtn');
    const refUrl = (row.instagram_url || '').trim();
    if (refBtn) refBtn.href = refUrl || '#';

    // ── Action button (Map view / no-location warning) ────────────────────
    const actionBtn     = document.getElementById('tspActionBtn');
    const directMapsUrl = (row.maps_url  ? String(row.maps_url)  : '').trim();
    const rawLat        = (row.latitude  ? String(row.latitude)  : '').trim();
    const rawLng        = (row.longitude ? String(row.longitude) : '').trim();
    const hasValidMapDest = (directMapsUrl !== '' && directMapsUrl !== 'N/A') ||
                            (rawLat !== '' && rawLat !== '0' && rawLng !== '' && rawLng !== '0');
    if (actionBtn) {
        // UX-B-26 (batch 15, 21 Dec 2026): the button says what it does. Before: HTML said "Directions" (it only opens
        // the map card) and a spot with no location still jumped to an empty map. Now: "Show on map" with a pin icon;
        // no location → disabled "No location saved" (DET-43).
        if (!hasValidMapDest) {
            actionBtn.innerHTML = "<i class='fa-solid fa-location-pin-lock' aria-hidden='true'></i> No location saved";
            actionBtn.disabled = true;
            actionBtn.className = "px-6 bg-slate-950 border border-slate-800 text-amber-400 flex items-center justify-center rounded-xl text-sm font-black h-12 whitespace-nowrap";
        } else {
            actionBtn.disabled = false;
            actionBtn.innerHTML = "<i class='fa-solid fa-location-dot' aria-hidden='true'></i> Show on map";
            actionBtn.className = "px-4 bg-slate-950 border border-slate-800 text-slate-300 flex items-center justify-center rounded-xl text-xs font-bold h-12 whitespace-nowrap";
        }
    }

    // ── Ticket row ────────────────────────────────────────────────────────
    const ticketRow = document.getElementById('tspTicketRow');
    const ticketBtn = document.getElementById('tspTicketBtn');
    if (ticketRow) ticketRow.classList.toggle('hidden', !ticketLink);
    if (ticketBtn && ticketLink) ticketBtn.href = ticketLink;

    // ── Star glow on both faces ───────────────────────────────────────────
    const tspFaces = document.querySelectorAll(
        '#tspFlipContainer .flip-card-front-face, #tspFlipContainer .flip-card-back-face');
    tspFaces.forEach(face => {
        if (isStarred) face.classList.add('starred-gold-glow');
        else           face.classList.remove('starred-gold-glow');
    });

    // ── Done button ───────────────────────────────────────────────────────
    const doneBtn = document.getElementById('tspDoneToggleBtn');
    if (doneBtn) doneBtn.innerHTML = isDone
        ? '<i class="fa-solid fa-arrow-rotate-left"></i> Not visited'
        : '<i class="fa-solid fa-check"></i> Mark visited';

    // ── Star button ───────────────────────────────────────────────────────
    const starBtn = document.getElementById('tspStarToggleBtn');
    if (starBtn) starBtn.innerHTML = isStarred
        ? '<i class="fa-solid fa-star-half-stroke mr-1"></i> Unstar'
        : '<i class="fa-solid fa-star mr-1"></i> Star';

    // ── Back face: long description ───────────────────────────────────────
    const backDesc = document.getElementById('tspBackLongDescription');
    if (backDesc) backDesc.innerText = (row.long_description && row.long_description !== 'N/A')
        ? row.long_description : 'No description added yet.';

    // ── Back face: opening hours grid ────────────────────────────────────
    const hoursGrid = document.getElementById('tspBackHoursGrid');
    if (hoursGrid) {
        hoursGrid.innerHTML = '';
        const hoursRaw = (row.opening_hours || '').trim();
        if (hoursRaw && hoursRaw !== 'N/A') {
            hoursRaw.split(/[\n;]+/).forEach(tok => {
                if (!tok.trim()) return;
                const d = document.createElement('div');
                d.className = 'flex justify-between items-center py-0.5 border-b border-slate-900/40 last:border-0';
                d.innerHTML = `<span>${tok.trim()}</span>`;
                hoursGrid.appendChild(d);
            });
        } else {
            hoursGrid.innerHTML = '<div class="v6-hours-empty">Opening hours not added yet.</div>';
        }
    }

    // ── Back face: booking warning card ──────────────────────────────────
    const warningCard = document.getElementById('tspBackBookingWarningCard');
    const warningText = document.getElementById('tspBackBookingValueText');
    const bookingStr  = (row.booking_requirement || '').trim();
    const hasBooking  = bookingStr && bookingStr !== 'N/A' && bookingStr.toLowerCase() !== 'none';
    if (warningText) warningText.innerText = bookingStr;
    if (warningCard) warningCard.classList.toggle('hidden', !hasBooking);

    // ── Done-state dimming (mirrors map tray exactly) ─────────────────────
    // Each interactive element is dimmed individually — no parent filter,
    // so the Undo / close buttons remain fully active.
    const _frontFace = flipContainer ? flipContainer.querySelector('.flip-card-front-face') : null;
    const flipBtn    = document.getElementById('tspFlipToBackBtn');

    if (isDone) {
        // Card background — subtle grey wash
        if (_frontFace) {
            _frontFace.style.backgroundColor = 'rgba(15,23,42,0.60)';
            _frontFace.style.borderColor     = 'rgba(100,116,139,0.18)';
        }
        // Badges — wash out
        if (cityBadge)    cityBadge.style.opacity    = '0.35';
        if (bookedBadge)  bookedBadge.style.opacity   = '0.35';
        if (weatherBadge) weatherBadge.style.opacity  = '0.30';
        if (distBadge)    distBadge.className =
            'text-xs font-mono font-bold px-2 py-1 rounded-lg shrink-0 h-fit bg-slate-800/20 text-slate-600 opacity-40';
        // Open Reference — strip gradient, grey + no-click
        if (refBtn) refBtn.className =
            'flex-1 bg-slate-800/40 border border-slate-700/30 text-slate-600 text-center text-xs font-bold py-3.5 rounded-xl flex items-center justify-center opacity-40 pointer-events-none';
        // Directions / Map — grey + no-click
        if (actionBtn) actionBtn.className =
            'px-4 bg-slate-800/30 border border-slate-700/20 text-slate-600 flex items-center justify-center rounded-xl text-xs font-bold h-12 whitespace-nowrap opacity-40 pointer-events-none';
        // Ticket row — hide when done
        if (ticketRow) ticketRow.classList.add('hidden');
        // Details flip button — grey + no-click (UX-B-12, batch 8: legacy "Extra Info" label renamed)
        if (flipBtn) flipBtn.className =
            'text-slate-600 bg-slate-950/50 border border-slate-800/30 px-2.5 py-1.5 rounded-lg text-[11px] font-black tracking-wide mr-auto opacity-40 pointer-events-none';
        // Star toggle — grey + no-click
        if (starBtn) starBtn.className =
            'text-xs px-3 py-2 font-black rounded-lg bg-slate-950/50 border border-slate-800/30 text-slate-600 opacity-40 pointer-events-none';
        // Undo — muted pink, fully active
        if (doneBtn) doneBtn.className =
            'text-xs px-3 py-2 font-bold rounded-lg bg-pink-600/10 border border-pink-600/20 text-pink-400 active:bg-pink-600/20';
    } else {
        // Restore all default styles
        if (_frontFace) {
            _frontFace.style.backgroundColor = '';
            _frontFace.style.borderColor     = '';
        }
        if (cityBadge)    cityBadge.style.opacity    = '';
        if (bookedBadge)  bookedBadge.style.opacity   = '';
        if (weatherBadge) weatherBadge.style.opacity  = '';
        // distBadge class already set correctly in the distance block above
        if (refBtn) refBtn.className =
            'flex-1 bg-gradient-to-r from-pink-600 to-purple-600 text-center text-xs font-bold py-3.5 rounded-xl text-white flex items-center justify-center shadow-lg';
        // actionBtn class already set correctly in the has/no-destination branch above
        if (flipBtn) flipBtn.className =
            'text-sky-400 bg-sky-500/10 border border-sky-500/20 px-2.5 py-1.5 rounded-lg text-[11px] font-black tracking-wide mr-auto active:bg-sky-500/20';
        if (starBtn) starBtn.className =
            'text-xs px-3 py-2 font-black rounded-lg bg-slate-950 border border-slate-800 text-amber-400 active:bg-slate-800';
        if (doneBtn) doneBtn.className =
            'text-xs px-3 py-2 font-bold rounded-lg bg-slate-950 border border-slate-800 text-slate-300 active:bg-slate-800';
    }

    // ── Show panel ────────────────────────────────────────────────────────
    panel.classList.remove('hidden');

    // ── Opening spring animation on the card (flip container) ────────────
    if (flipContainer) {
        flipContainer.classList.remove('tray-spring-in');
        void flipContainer.offsetWidth;  // force reflow
        flipContainer.classList.add('tray-spring-in');
        flipContainer.addEventListener('animationend',
            () => flipContainer.classList.remove('tray-spring-in'), { once: true });
    }
}

function tasksCloseSpotPanel() {
    // Clear state immediately — no interaction possible during the 240 ms animation
    _tspCurrentRow     = null;
    _tspCurrentTaskKey = null;

    const panel         = document.getElementById('tasksSpotPanel');
    const flipContainer = document.getElementById('tspFlipContainer');

    // ── Closing spring-out animation ──────────────────────────────────────
    if (flipContainer) {
        flipContainer.classList.remove('tray-spring-in');
        flipContainer.classList.add('tray-spring-out');
        flipContainer.addEventListener('animationend', () => {
            flipContainer.classList.remove('tray-spring-out');
            // UX-B-26 (batch 15, 21 Dec 2026): if the panel was closed while hidden (no animation ran), this listener
            // fired on the next open's spring-in and hid the reopened panel ("Back to tasks"). Only hide if still closed.
            if (panel && !_tspCurrentRow) panel.classList.add('hidden');
        }, { once: true });
    } else {
        if (panel) panel.classList.add('hidden');
    }
}

/** Done toggle from the spot panel — mirrors map tray done handler. */
function tasksSpotPanelToggleDone() {
    if (!_tspCurrentRow || !_tspCurrentTaskKey) return;
    const isDoneNow = (_tspCurrentRow.status || '').toLowerCase().trim() === 'done';
    // Toggle status on the shared row object (same reference held by travelSpots)
    _tspCurrentRow.status = isDoneNow ? 'Pending' : 'done';
    if (typeof updateCloudAction === 'function' && _tspCurrentRow.rowid) {
        updateCloudAction(_tspCurrentRow.rowid, 'update_status', isDoneNow ? 'Pending' : 'Done');
    }
    // Re-render task list badges in the background
    _renderTasksList();
    // Re-populate the panel so done-state styling updates (stays on front face)
    tasksOpenTray(_tspCurrentRow.rowid);
}

/** Star toggle from the spot panel — mirrors map tray star handler. */
function tasksSpotPanelToggleStar() {
    if (!_tspCurrentRow) return;
    const isStarredNow = !!(
        _tspCurrentRow.priority === 'high' || _tspCurrentRow.isHigh ||
        (_tspCurrentRow.priority || '').toLowerCase() === 'starred'
    );
    const newVal = isStarredNow ? 'Normal' : 'Starred';
    _tspCurrentRow.priority = newVal;
    if (typeof updateCloudAction === 'function' && _tspCurrentRow.rowid) {
        updateCloudAction(_tspCurrentRow.rowid, 'toggle_priority', newVal);
    }
    _renderTasksList();
    tasksOpenTray(_tspCurrentRow.rowid);
}

/** Close the drawer and navigate to the map tab showing the spot. */
function tasksSpotPanelViewOnMap() {
    if (!_tspCurrentRow) return;
    const spotRef = _tspCurrentRow;
    // UX-B-26 (batch 15, 21 Dec 2026): remember where the user was so "Back to tasks" can return to the same row.
    const back = { rowid: spotRef.rowid, tab: _tasksTab, filter: _tasksFilter };
    tasksCloseSpotPanel();
    toggleTasksDrawer(false);
    if (typeof switchMasterMenuDashboardTab === 'function') {
        switchMasterMenuDashboardTab('map');
    }
    setTimeout(() => {
        if (typeof revealMapItemDetailTrayHUD === 'function') {
            const starred = !!(
                spotRef.priority === 'high' || spotRef.isHigh ||
                (spotRef.priority || '').toLowerCase() === 'starred'
            );
            revealMapItemDetailTrayHUD(spotRef, starred);
            // Focus the card title so a screen reader lands on the spot, not at the top of the page.
            const t = document.getElementById('traySpotTitle');
            if (t) { t.setAttribute('tabindex', '-1'); try { t.focus({ preventScroll: true }); } catch (_) {} }
        }
        // UX-B-26: a way back. Before: no route back to the Tasks list after the jump.
        if (typeof window.v6Notify === 'function') window.v6Notify('action', 'Showing on map', { label: 'Back to tasks', fn: () => tasksReturnFromMap(back), ms: 8000, ...{ top: true } });
    }, 300);
}
/** UX-B-26 (batch 15): reopen the Tasks list on the tab and row the user left from. */
function tasksReturnFromMap(back) {
    if (typeof dismissMapDetailTrayHUDCard === 'function') { try { dismissMapDetailTrayHUDCard(); } catch (_) {} }
    // Open after the tap has finished bubbling: the document "tap outside closes Tasks" handler would close it at once.
    setTimeout(() => _tasksReopenAt(back), 0);
}
function _tasksReopenAt(back) {
    toggleTasksDrawer(true);                       // resets to Saved/All, so restore what the user had
    if (back) {
        _tasksTab = back.tab || 'saved'; _tasksFilter = back.filter || 'all';
        _syncTasksTabUI(); _syncTasksFilterUI(); _renderTasksList();
        if (typeof _tasksPaintCaption === 'function') _tasksPaintCaption();
        if (back.rowid != null) setTimeout(() => tasksOpenTray(back.rowid), 60);
    }
}


// ================================================================
//  STARGAZING HEATMAP TOGGLE  (wires index.html UI → map.js engine)
// ================================================================

let _sgHeatmapOn = false;

function sgToggleHeatmap() {
    if (window.s2gMetrics) s2gMetrics.count('toggle_sky_overlay');   // UX-0-26 review (batch 61, 24 Dec 2026): which tools people open
    _sgHeatmapOn = !_sgHeatmapOn;

    const btn    = document.getElementById('sgHeatmapToggle');
    const thumb  = document.getElementById('sgHeatmapThumb');
    const radRow = document.getElementById('sgHeatmapRadiusRow');
    const status = document.getElementById('sgHeatmapStatus');

    if (_sgHeatmapOn) {
        // Style toggle ON
        if (btn)   { btn.style.background = 'rgba(124,58,237,0.35)'; btn.style.borderColor = 'rgba(139,92,246,0.6)'; }
        if (thumb) { thumb.style.transform = 'translateX(18px)'; thumb.style.background = '#a78bfa'; thumb.style.boxShadow = '0 0 8px rgba(167,139,250,0.7)'; }
        if (radRow) radRow.classList.remove('hidden');
        if (status) { status.classList.remove('hidden'); }

        _sgSyncRadiusUI(true);   // UX-D-08 (batch 31): the last radius comes back (s2g_sky_radius)
        const km = parseInt(document.getElementById('sgHeatmapRadiusSlider')?.value || '150', 10);
        // UX-D-08 (batch 31): the Colours choice persists like Score labels
        _sgLayerVisible = localStorage.getItem('s2g_sky_colours') !== '0';
        if (typeof sgSetColoursVisible === 'function') sgSetColoursVisible(_sgLayerVisible);
        _sgSyncLayerToggle();

        // Close the weather drawer so the overlay is actually visible
        // (the old code looked for a non-existent #weatherDrawer, so it never closed)
        const wdOverlay = document.getElementById('weatherDrawerOverlay');
        if (wdOverlay && !wdOverlay.classList.contains('hidden') && typeof closeWeatherDrawer === 'function') {
            closeWeatherDrawer();
        }

        // Activate overlay via map.js
        if (typeof sgActivateOverlay === 'function') {
            sgActivateOverlay(km);
        }

        // Show legend pill
        const pill = document.getElementById('sgHeatLegendPill');
        if (pill) pill.classList.remove('hidden');

        // UX-D-09 (batch 19, 21 Dec 2026): score labels are the non-colour channel, so they stay on by default,
        // but the user's choice now persists (s2g_sky_labels). Before: forced back on at every activation.
        _sgLabelsOn = localStorage.getItem('s2g_sky_labels') !== '0';
        if (!_sgLabelsOn && !_sgLayerVisible) { _sgLayerVisible = true; if (typeof sgSetColoursVisible === 'function') sgSetColoursVisible(true); _sgSyncLayerToggle(); }   // UX-D-08 (batch 31)
        _sgSyncLabelsToggle();
        if (typeof sgSetShowLabels === 'function') sgSetShowLabels(_sgLabelsOn);
        _sgRenderLegends();

        // UX-D-11 (batch 31, 23 Dec 2026): the status row follows the real fetch (sgPaintOverlayStatus).
        // Before: hidden by a fixed 4 s timer whatever the fetch was doing.

    } else {
        // Style toggle OFF
        if (btn)   { btn.style.background = '#1e1b2e'; btn.style.borderColor = 'rgba(139,92,246,0.25)'; }
        if (thumb) { thumb.style.transform = 'translateX(0)'; thumb.style.background = '#4c1d95'; thumb.style.boxShadow = '0 0 0 1px rgba(139,92,246,0.4)'; }
        if (radRow) radRow.classList.add('hidden');
        if (status) status.classList.add('hidden');

        // Hide legend pill + close drawer if open
        const pill = document.getElementById('sgHeatLegendPill');
        if (pill) pill.classList.add('hidden');
        sgCloseHeatmapControls();

        // UX-D-09 (batch 19): the labels choice is kept (read again from storage on the next activation)

        if (typeof sgDeactivateOverlay === 'function') {
            sgDeactivateOverlay();
        }
    }
}

// UX-D-08 (batch 31, 23 Dec 2026): one radius, two sliders (Tonight's sky row + the overlay sheet), kept in step.
// Before: the only slider was in Tonight's sky, which closes when the overlay turns on, and `input` refetched the
// 13–49-call grid on every 25 km step. Now: the label and "Checks N areas" line update on `input`; the grid is
// fetched once on `change` (release); the value persists (s2g_sky_radius).
function _sgRadiusKm() {
    const v = parseInt(localStorage.getItem('s2g_sky_radius') || '', 10);
    return v >= 25 && v <= 600 ? v : 150;
}
function _sgSyncRadiusUI(fromStore, km) {
    if (km == null) km = fromStore ? _sgRadiusKm() : parseInt(document.getElementById('sgOverlayRadiusSlider')?.value || document.getElementById('sgHeatmapRadiusSlider')?.value || '150', 10);
    const txt = (typeof s2gFmtDistance === 'function') ? s2gFmtDistance(km * 1000) : km + ' km';
    ['sgHeatmapRadiusSlider', 'sgOverlayRadiusSlider'].forEach(id => { const el = document.getElementById(id); if (el && String(el.value) !== String(km)) el.value = km; });
    ['sgHeatmapRadiusLabel', 'sgOverlayRadiusLabel'].forEach(id => { const el = document.getElementById(id); if (el) el.textContent = txt; });
    const n = (typeof _sgGridCount === 'function') ? _sgGridCount(km) : null;
    const hint = document.getElementById('sgOverlayRadiusHint');
    const off = navigator.onLine === false;
    const sl = document.getElementById('sgOverlayRadiusSlider');
    if (sl) { sl.disabled = off; sl.setAttribute('aria-valuetext', txt); }
    if (hint) hint.textContent = off ? 'Offline. Changing the radius needs a connection.'
        : n ? `Checks ${n} areas within ${txt}${n >= 37 ? ' · uses more mobile data' : ''}` : '';
}

function sgOnRadiusInput(val) {
    _sgSyncRadiusUI(false, parseInt(val, 10));   // label only; no fetch while dragging
}

function sgOnRadiusChange(val) {
    const km = parseInt(val, 10);
    _sgSyncRadiusUI(false, km);
    try { localStorage.setItem('s2g_sky_radius', String(km)); } catch (_) {}
    if (_sgHeatmapOn && typeof sgUpdateOverlayRadius === 'function') sgUpdateOverlayRadius(km);
}

// ── UX-D-11 (batch 31, 23 Dec 2026): overlay status in the sky bar, the overlay sheet and Tonight's sky ──
// Tier 1 (nothing loaded / offline): role=alert in the bar + Retry (a snackbar only if the bar is not on screen). Tier 2 (partial): status text with
// "Retry missing". Tier 3 (all loaded): the bar shows nothing; the sheet says when it was updated.
let _sgLastFailSnack = 0;
function sgPaintOverlayStatus(g) {
    g = g || {};
    const bar = document.getElementById('sgOverlayStatusBar');
    const sh  = document.getElementById('sgOverlayStatusSheet');
    const ws  = document.getElementById('sgHeatmapStatus'), wsT = document.getElementById('sgHeatmapStatusText');
    let text = '', action = '', alert = false, sheetText = '';
    const time = g.at ? g.at.toLocaleTimeString(s2gUiLocale(), s2gTimeOpts()) : '';
    if (g.phase === 'loading') {
        text = `Loading sky data · ${Math.min(g.done, g.total)} of ${g.total}`;
    } else if (g.phase === 'partial') {
        text = `Sky data for ${g.ok} of ${g.total} areas`;
        sheetText = text + (g.busy ? '. The weather service is busy; areas without data are left blank, not guessed.' : '. Areas without data are left blank, not guessed.');
        action = 'Retry missing';
    } else if (g.phase === 'failed') {
        text = g.busy ? 'The weather service is busy. Try again in a minute.' : "Couldn't load sky data. Check your connection.";
        action = 'Retry'; alert = true;
    } else if (g.phase === 'offline') {
        text = 'Offline. The sky overlay needs a connection.'; alert = true;
    } else if (g.phase === 'done') {
        // UX-D-34 (batch 32, 23 Dec 2026): shared as-of wording (was "updated 7:40 PM"); repainted each time the sheet opens
        sheetText = `Sky data for all ${g.total} areas · ${g.at ? s2gAsOf(g.at.getTime()) : 'Updated just now'}`;
    }
    if (!sheetText) sheetText = text;
    const fill = (el, t, a, isBar) => {
        if (!el) return;
        el.hidden = !t;
        el.classList.toggle('is-alert', alert);
        el.classList.toggle('is-loading', g.phase === 'loading');
        el.setAttribute('role', alert ? 'alert' : 'status');
        el.innerHTML = t ? `<span class="sg-ovl-msg">${g.phase === 'loading' ? '<span class="v6-dot-pulse" aria-hidden="true"></span>' : alert ? '<i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> ' : ''}${t}</span>` +
            (a ? `<button type="button" class="sg-ovl-retry" onclick="event.stopPropagation();sgRetryMissingSky()">${a}</button>` : '') : '';
    };
    fill(bar, text, action, true);
    fill(sh, sheetText, action, false);
    if (ws && wsT) { ws.classList.toggle('hidden', g.phase !== 'loading'); wsT.textContent = text || ''; }
    // Tier 1 also gets one snackbar per failure, but only when the sky bar (which already has the alert + Retry) is
    // not on screen; on the map the snackbar sat on top of the bar's own Retry.
    const barShown = bar && bar.offsetParent !== null;
    if (g.phase === 'failed' && !barShown && Date.now() - _sgLastFailSnack > 20000 && typeof window.v6Notify === 'function') {
        _sgLastFailSnack = Date.now();
        window.v6Notify('action', "Couldn't load sky data", { label: 'Retry', fn: () => { if (typeof sgRetryMissingSky === 'function') sgRetryMissingSky(); }, ms: 8000 });
    }
}

// ── Sky overlay controls sheet ─────────────────────────────────────────────
// UX-D-07 (batch 31, 23 Dec 2026): a real V6 bottom sheet (.v6-sheet, role=dialog, aria-modal) closed by the
// backdrop, the 44 px close button, Escape and phone Back (back_v6 handles every .v6-sheet.is-open).
// Before: a legacy side drawer with 40×20 toggles that had no switch semantics, no dialog role and no Escape.

function sgOpenHeatmapControls() {
    const backdrop = document.getElementById('sgHeatControlsBackdrop');
    const drawer   = document.getElementById('sgHeatControlsDrawer');
    if (!drawer) return;
    if (typeof sgHideSpotDetail === 'function') sgHideSpotDetail();   // one overlay at a time (IOS-18)
    _sgRenderLegends();   // UX-D-09 (batch 19)
    _sgSyncLayerToggle(); _sgSyncLabelsToggle(); _sgSyncRadiusUI();
    if (typeof _sgGrid !== 'undefined') sgPaintOverlayStatus(_sgGrid);
    backdrop?.classList.remove('hidden');
    drawer.removeAttribute('aria-hidden');
    drawer._ret = document.activeElement;
    requestAnimationFrame(() => {
        drawer.classList.add('is-open');
        const c = drawer.querySelector('.v6-sheet-close');
        setTimeout(() => { if (!drawer.contains(document.activeElement)) try { c?.focus({ preventScroll: true }); } catch (_) {} }, 60);
    });
}

function sgCloseHeatmapControls() {
    const backdrop = document.getElementById('sgHeatControlsBackdrop');
    const drawer   = document.getElementById('sgHeatControlsDrawer');
    if (!drawer) return;
    const wasOpen = drawer.classList.contains('is-open');
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    backdrop?.classList.add('hidden');
    if (wasOpen && drawer.contains(document.activeElement)) {
        const back = drawer._ret && document.body.contains(drawer._ret) && drawer._ret.offsetParent !== null ? drawer._ret : (document.querySelector('#sgHeatLegendPill .v6-skybar-open') || document.getElementById('sgHeatLegendPill'));   // UX-B-17 (batch 50): the pill is a group now; focus its settings button
        try { back?.focus({ preventScroll: true }); } catch (_) {}
    }
}

let _sgLayerVisible = true;   // colours (blobs + light-pollution tiles) visible

// UX-D-07 (batch 31): same switch component as the filter sheet (batch 28): role=switch + aria-checked, ✓ knob
function _sgSyncLayerToggle() {
    const btn = document.getElementById('sgLayerVisBtn');
    if (btn) btn.setAttribute('aria-checked', _sgLayerVisible ? 'true' : 'false');
}
function _sgSwitchNote(msg) {
    const n = document.getElementById('sgSwitchNote');
    if (n) { n.textContent = msg || ''; n.hidden = !msg; }
}

// UX-D-08 (batch 31, 23 Dec 2026): "Colours" hides only the colour; score labels stay. Before: "Colour layer"
// switched the whole overlay off. At least one of Colours / Score labels stays on (the other turns back on).
function sgToggleHeatmapLayerVisibility() {
    _sgLayerVisible = !_sgLayerVisible;
    let note = '';
    if (!_sgLayerVisible && !_sgLabelsOn) {
        _sgLabelsOn = true;
        try { localStorage.setItem('s2g_sky_labels', '1'); } catch (_) {}
        if (typeof sgSetShowLabels === 'function') sgSetShowLabels(true);
        note = 'Score labels turned on so the map still shows the sky.';
    }
    try { localStorage.setItem('s2g_sky_colours', _sgLayerVisible ? '1' : '0'); } catch (_) {}
    if (typeof sgSetColoursVisible === 'function') sgSetColoursVisible(_sgLayerVisible);
    _sgSyncLayerToggle(); _sgSyncLabelsToggle(); _sgSwitchNote(note);
}

let _sgLabelsOn = false;

function _sgSyncLabelsToggle() {
    const btn = document.getElementById('sgLabelsBtn');
    if (btn) btn.setAttribute('aria-checked', _sgLabelsOn ? 'true' : 'false');
}

function sgToggleHeatmapScoreLabels() {
    _sgLabelsOn = !_sgLabelsOn;
    let note = '';
    if (!_sgLabelsOn && !_sgLayerVisible) {   // UX-D-08 (batch 31): never both off
        _sgLayerVisible = true;
        try { localStorage.setItem('s2g_sky_colours', '1'); } catch (_) {}
        if (typeof sgSetColoursVisible === 'function') sgSetColoursVisible(true);
        note = 'Colours turned on so the map still shows the sky.';
    }
    try { localStorage.setItem('s2g_sky_labels', _sgLabelsOn ? '1' : '0'); } catch (_) {}   // UX-D-09 (batch 19)
    _sgSyncLabelsToggle(); _sgSyncLayerToggle(); _sgSwitchNote(note);
    // Tell map.js to redraw with/without labels
    if (typeof sgSetShowLabels === 'function') sgSetShowLabels(_sgLabelsOn);
}

function sgTurnOffHeatmap() {
    sgCloseHeatmapControls();
    // Dismiss spot detail HUD if open
    if (typeof sgHideSpotDetail === 'function') sgHideSpotDetail();
    // If heatmap is on, toggle it off
    if (_sgHeatmapOn) {
        sgToggleHeatmap();
    }
}
