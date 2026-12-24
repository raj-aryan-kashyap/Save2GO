// UX-0-20 (batch 37, 23 Dec 2026): dates and times here use s2gUiLocale() / s2gTimeOpts() (aap.js), so they follow the phone's
// locale and 12/24 h. Before: [] / undefined (browser default) or forced 'en-US'.
// map.js — production build, no mock/debug overrides

// UX-B-22 (batch 16, 21 Dec 2026): camera moves honour Reduce Motion everywhere (map.js, ui_v6.js, itin_map_v6.js…).
// Before: flyTo / panTo / fitBounds / setView animated regardless of the OS setting (only 3 call sites checked it).
// Now: while `prefers-reduced-motion: reduce` matches, every programmatic camera move jumps (animate:false), and
// flyTo becomes setView. Read live, so turning the setting on/off applies without a reload. Gestures are untouched.
const S2G_REDUCE_MQ = (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)')) || { matches: false };
function s2gReduceMotion() { return !!S2G_REDUCE_MQ.matches; }
// UX-0-10 (batch 35, 23 Dec 2026): the one shared, live Reduce Motion check for every file (TD-36).
window.s2gReduceMotion = s2gReduceMotion;

// UX-B-23 (batch 27, 23 Dec 2026): one small haptic helper, used consistently.
// Before: navigator.vibrate(12) only on the "You're here" pulse (and a note long-press).
// Now: s2gHaptic('light' | 'medium' | 'error') on Star, Mark visited, recenter, route shown / route choice and
// route failed. Always an extra on top of visible feedback; silent where navigator.vibrate does not exist
// (e.g. iPhone Safari / installed iOS app), skipped under Reduce Motion, and debounced (120 ms) so double taps
// don't buzz twice. Returns true only when a vibration was actually requested.
const _S2G_HAPTIC = { light: 10, medium: 20, error: [16, 60, 16] };
let _s2gHapticAt = 0;
function s2gHaptic(type) {
    try {
        if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return false;
        if (s2gReduceMotion()) return false;
        const now = Date.now();
        if (now - _s2gHapticAt < 120) return false;
        _s2gHapticAt = now;
        return !!navigator.vibrate(_S2G_HAPTIC[type] || _S2G_HAPTIC.light);
    } catch (_) { return false; }
}
window.s2gHaptic = s2gHaptic;
(function patchLeafletForReducedMotion() {
    if (typeof L === 'undefined' || !L.Map || L.Map.prototype._s2gReducePatched) return;
    const P = L.Map.prototype;
    P._s2gReducePatched = true;
    const still = o => Object.assign({}, o || {}, { animate: false, duration: 0 });
    const wrap = (name, idx) => {
        const orig = P[name]; if (typeof orig !== 'function') return;
        P[name] = function () {
            if (!s2gReduceMotion()) return orig.apply(this, arguments);
            const args = Array.prototype.slice.call(arguments);
            args[idx] = still(args[idx]);
            return orig.apply(this, args);
        };
    };
    wrap('setView', 2); wrap('panTo', 1); wrap('fitBounds', 1); wrap('setZoom', 1); wrap('panBy', 1);
    const fly = P.flyTo, flyB = P.flyToBounds;
    P.flyTo = function (c, z, o) { return s2gReduceMotion() ? this.setView(c, z, o) : fly.apply(this, arguments); };
    P.flyToBounds = function (b, o) { return s2gReduceMotion() ? this.fitBounds(b, o) : flyB.apply(this, arguments); };
})();

function setupV4TwoFingerRotationListeners() {
    if (!ENABLE_MAP_ROTATION) return;
    const targetElement = document.getElementById('map-render-element');
    if (!targetElement) return;

    let initialTouchAngle = 0;
    let baseBearingAngleOnTouchStart = 0;
    let processingRotationActive = false;

    targetElement.addEventListener('touchstart', (e) => {
        if (e.touches.length === 2) {
            processingRotationActive = true;
            baseBearingAngleOnTouchStart = currentMapBearingAngle;
            initialTouchAngle = Math.atan2(
                e.touches[1].pageY - e.touches[0].pageY,
                e.touches[1].pageX - e.touches[0].pageX
            ) * 180 / Math.PI;
        }
    }, { passive: true });

    targetElement.addEventListener('touchmove', (e) => {
        if (processingRotationActive && e.touches.length === 2) {
            const currentTouchAngle = Math.atan2(
                e.touches[1].pageY - e.touches[0].pageY,
                e.touches[1].pageX - e.touches[0].pageX
            ) * 180 / Math.PI;
            
            const angleDelta = currentTouchAngle - initialTouchAngle;
            currentMapBearingAngle = (baseBearingAngleOnTouchStart + angleDelta) % 360;
            
            const pane = document.querySelector('.leaflet-map-pane');
            if (pane) {
                pane.style.transform = `rotate(${currentMapBearingAngle}deg)`;
            }

            const innerCompassIcon = document.getElementById('innerCompassEmojiSpinnerSpan');
            if (innerCompassIcon) {
                innerCompassIcon.style.transform = `rotate(${-currentMapBearingAngle}deg)`;
            }
        }
    }, { passive: true });

    targetElement.addEventListener('touchend', (e) => {
        if (e.touches.length < 2) {
            processingRotationActive = false;
        }
    }, { passive: true });
}

// ── City-centre geocode fallback ─────────────────────────────────────────────
// Spots with missing lat/lon are placed at their city centre so they still
// appear on the map and are included in bounds-fitting.  The spot's own data
// is never mutated — the fallback coord lives only in this cache.
//
// API: OpenStreetMap Nominatim — free, no key required, 1 req/s rate limit.
// Cache is persisted to localStorage so offline sessions never re-fetch.
// ─────────────────────────────────────────────────────────────────────────────

const cityCenterCache = new Map(
    Object.entries(JSON.parse(localStorage.getItem('compass_city_centers') || '{}'))
);

// Hardcoded city-centre coordinates for common travel destinations.
// These seed the cache synchronously at parse time so spots with missing
// coordinates in these cities resolve immediately on the first render —
// no network request required.  Nominatim still handles cities not listed here.
const _CITY_CENTER_DEFAULTS = {
    'paris':           { lat:  48.8566, lon:   2.3522 },
    'london':          { lat:  51.5074, lon:  -0.1278 },
    'new york':        { lat:  40.7128, lon: -74.0060 },
    'new york city':   { lat:  40.7128, lon: -74.0060 },
    'nyc':             { lat:  40.7128, lon: -74.0060 },
    'los angeles':     { lat:  34.0522, lon:-118.2437 },
    'chicago':         { lat:  41.8781, lon: -87.6298 },
    'san francisco':   { lat:  37.7749, lon:-122.4194 },
    'miami':           { lat:  25.7617, lon: -80.1918 },
    'las vegas':       { lat:  36.1699, lon:-115.1398 },
    'boston':          { lat:  42.3601, lon: -71.0589 },
    'seattle':         { lat:  47.6062, lon:-122.3321 },
    'washington':      { lat:  38.9072, lon: -77.0369 },
    'washington dc':   { lat:  38.9072, lon: -77.0369 },
    'toronto':         { lat:  43.6532, lon: -79.3832 },
    'vancouver':       { lat:  49.2827, lon:-123.1207 },
    'montreal':        { lat:  45.5017, lon: -73.5673 },
    'mexico city':     { lat:  19.4326, lon: -99.1332 },
    'buenos aires':    { lat: -34.6037, lon: -58.3816 },
    'rio de janeiro':  { lat: -22.9068, lon: -43.1729 },
    'sao paulo':       { lat: -23.5505, lon: -46.6333 },
    'lima':            { lat: -12.0464, lon: -77.0428 },
    'bogota':          { lat:   4.7110, lon: -74.0721 },
    'rome':            { lat:  41.9028, lon:  12.4964 },
    'milan':           { lat:  45.4654, lon:   9.1859 },
    'florence':        { lat:  43.7696, lon:  11.2558 },
    'venice':          { lat:  45.4408, lon:  12.3155 },
    'naples':          { lat:  40.8518, lon:  14.2681 },
    'barcelona':       { lat:  41.3851, lon:   2.1734 },
    'madrid':          { lat:  40.4168, lon:  -3.7038 },
    'seville':         { lat:  37.3891, lon:  -5.9845 },
    'berlin':          { lat:  52.5200, lon:  13.4050 },
    'munich':          { lat:  48.1351, lon:  11.5820 },
    'hamburg':         { lat:  53.5753, lon:   9.9954 },
    'amsterdam':       { lat:  52.3676, lon:   4.9041 },
    'brussels':        { lat:  50.8503, lon:   4.3517 },
    'zurich':          { lat:  47.3769, lon:   8.5417 },
    'geneva':          { lat:  46.2044, lon:   6.1432 },
    'vienna':          { lat:  48.2082, lon:  16.3738 },
    'prague':          { lat:  50.0755, lon:  14.4378 },
    'budapest':        { lat:  47.4979, lon:  19.0402 },
    'warsaw':          { lat:  52.2297, lon:  21.0122 },
    'lisbon':          { lat:  38.7223, lon:  -9.1393 },
    'porto':           { lat:  41.1579, lon:  -8.6291 },
    'athens':          { lat:  37.9838, lon:  23.7275 },
    'stockholm':       { lat:  59.3293, lon:  18.0686 },
    'oslo':            { lat:  59.9139, lon:  10.7522 },
    'copenhagen':      { lat:  55.6761, lon:  12.5683 },
    'helsinki':        { lat:  60.1699, lon:  24.9384 },
    'reykjavik':       { lat:  64.1466, lon: -21.9426 },
    'moscow':          { lat:  55.7558, lon:  37.6173 },
    'istanbul':        { lat:  41.0082, lon:  28.9784 },
    'dubai':           { lat:  25.2048, lon:  55.2708 },
    'abu dhabi':       { lat:  24.4539, lon:  54.3773 },
    'doha':            { lat:  25.2854, lon:  51.5310 },
    'riyadh':          { lat:  24.7136, lon:  46.6753 },
    'tel aviv':        { lat:  32.0853, lon:  34.7818 },
    'jerusalem':       { lat:  31.7683, lon:  35.2137 },
    'cairo':           { lat:  30.0444, lon:  31.2357 },
    'marrakech':       { lat:  31.6295, lon:  -7.9811 },
    'casablanca':      { lat:  33.5731, lon:  -7.5898 },
    'nairobi':         { lat:  -1.2921, lon:  36.8219 },
    'cape town':       { lat: -33.9249, lon:  18.4241 },
    'johannesburg':    { lat: -26.2041, lon:  28.0473 },
    'mumbai':          { lat:  19.0760, lon:  72.8777 },
    'delhi':           { lat:  28.7041, lon:  77.1025 },
    'new delhi':       { lat:  28.6139, lon:  77.2090 },
    'bangalore':       { lat:  12.9716, lon:  77.5946 },
    'kolkata':         { lat:  22.5726, lon:  88.3639 },
    'chennai':         { lat:  13.0827, lon:  80.2707 },
    'beijing':         { lat:  39.9042, lon: 116.4074 },
    'shanghai':        { lat:  31.2304, lon: 121.4737 },
    'hong kong':       { lat:  22.3193, lon: 114.1694 },
    'tokyo':           { lat:  35.6762, lon: 139.6503 },
    'osaka':           { lat:  34.6937, lon: 135.5023 },
    'kyoto':           { lat:  35.0116, lon: 135.7681 },
    'seoul':           { lat:  37.5665, lon: 126.9780 },
    'taipei':          { lat:  25.0330, lon: 121.5654 },
    'singapore':       { lat:   1.3521, lon: 103.8198 },
    'kuala lumpur':    { lat:   3.1390, lon: 101.6869 },
    'bangkok':         { lat:  13.7563, lon: 100.5018 },
    'bali':            { lat:  -8.4095, lon: 115.1889 },
    'jakarta':         { lat:  -6.2088, lon: 106.8456 },
    'ho chi minh':     { lat:  10.8231, lon: 106.6297 },
    'ho chi minh city':{ lat:  10.8231, lon: 106.6297 },
    'hanoi':           { lat:  21.0285, lon: 105.8542 },
    'phnom penh':      { lat:  11.5564, lon: 104.9282 },
    'yangon':          { lat:  16.8661, lon:  96.1951 },
    'colombo':         { lat:   6.9271, lon:  79.8612 },
    'kathmandu':       { lat:  27.7172, lon:  85.3240 },
    'sydney':          { lat: -33.8688, lon: 151.2093 },
    'melbourne':       { lat: -37.8136, lon: 144.9631 },
    'brisbane':        { lat: -27.4698, lon: 153.0251 },
    'auckland':        { lat: -36.8509, lon: 174.7645 },
};
// Pre-seed the cache from defaults so common cities resolve synchronously
// on the very first render — entries already in localStorage take priority
// (they may have been refined by a prior Nominatim fetch).
Object.entries(_CITY_CENTER_DEFAULTS).forEach(([key, coords]) => {
    if (!cityCenterCache.has(key)) cityCenterCache.set(key, coords);
});

/**
 * Returns { lat, lon } for a spot using real coordinates if valid,
 * or the cached city-centre if not.  Returns null if neither is available.
 * The spot object is never mutated.
 */
// UX batch 6 (18 Dec 2026): locations added in the app ("Add location" in the
// no-exact-location sheet). Kept on this device so the pin appears at once and survives a
// refresh; also sent to the Sheet (`update_location`, needs the updated Apps Script).
const _S2G_LOC_KEY = 's2g_loc_override_v1';
let _s2gLocCache = null;
function _s2gLocOverrides() {
    if (_s2gLocCache) return _s2gLocCache;
    try { _s2gLocCache = JSON.parse(localStorage.getItem(_S2G_LOC_KEY) || '{}') || {}; } catch (_) { _s2gLocCache = {}; }
    return _s2gLocCache;
}
function _s2gLocOverride(spot) {
    if (!spot || spot.rowid == null) return null;
    const o = _s2gLocOverrides()[String(spot.rowid)];
    return (o && isFinite(o.lat) && isFinite(o.lon)) ? o : null;
}
function _s2gSetLocOverride(rowid, val) {
    const all = { ..._s2gLocOverrides() };
    if (val) all[String(rowid)] = val; else delete all[String(rowid)];
    _s2gLocCache = all;
    try { localStorage.setItem(_S2G_LOC_KEY, JSON.stringify(all)); } catch (_) {}
}
/** Coordinates from a full Google Maps link: place pin (!3d…!4d…) first, then @lat,lng, then ?q=lat,lng. */
function _s2gCoordsFromMapsUrl(url) {
    let t = String(url || '').trim(); if (!t) return null;
    try { t = decodeURIComponent(t); } catch (_) {}
    const m = t.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || t.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/)
           || t.match(/[?&](?:q|query|ll|destination)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/);
    if (!m) return null;
    const lat = parseFloat(m[1]), lon = parseFloat(m[2]);
    if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180 || (lat === 0 && lon === 0)) return null;
    return { lat, lon };
}
function _s2gSheetHasCoords(spot) {
    const rawLat = String((spot && spot.latitude)  || '').trim();
    const rawLon = String((spot && spot.longitude) || '').trim();
    const lat = parseFloat(rawLat), lon = parseFloat(rawLon);
    return rawLat !== '' && rawLat !== '0' && !isNaN(lat) && !isNaN(lon) && !(lat === 0 && lon === 0);
}
function _s2gHasRealCoords(spot) { return _s2gSheetHasCoords(spot) || !!_s2gLocOverride(spot); }
function _resolveSpotCoords(spot) {
    const rawLat = String(spot.latitude  || '').trim();
    const rawLon = String(spot.longitude || '').trim();
    const lat    = parseFloat(rawLat);
    const lon    = parseFloat(rawLon);
    const isReal = rawLat !== '' && rawLat !== '0' &&
                   !isNaN(lat) && !isNaN(lon) && !(lat === 0 && lon === 0);
    if (isReal) return { lat, lon };
    const _ov = _s2gLocOverride(spot);          // batch 6: location added in the app
    if (_ov) return { lat: _ov.lat, lon: _ov.lon };

    // Fallback: city-centre from cache
    if (spot.city && spot.city.trim()) {
        const cc = cityCenterCache.get(spot.city.trim().toLowerCase());
        if (cc) return { lat: cc.lat, lon: cc.lon };
    }
    return null;
}

/**
 * Fetch the geographic centre of a city via Nominatim and cache the result.
 * Safe to call concurrently — duplicate in-flight requests for the same city
 * are deduplicated by checking the cache before and after the await.
 */
async function fetchAndCacheCityCenter(city) {
    if (!city || !city.trim()) return null;
    const key = city.trim().toLowerCase();
    if (cityCenterCache.has(key)) return cityCenterCache.get(key);
    try {
        const url  = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(city)}&format=json&limit=1`;
        const resp = await fetch(url, { headers: { 'User-Agent': 'Save2Go/5.0 travel-app (outsidekashyap@gmail.com)' } });
        if (!resp.ok) return null;
        const data = await resp.json();
        if (!data.length) return null;
        const coords = { lat: parseFloat(data[0].lat), lon: parseFloat(data[0].lon) };
        if (isNaN(coords.lat) || isNaN(coords.lon)) return null;
        cityCenterCache.set(key, coords);
        // Persist so the next session skips the network call.
        const stored = {};
        cityCenterCache.forEach((v, k) => { stored[k] = v; });
        localStorage.setItem('compass_city_centers', JSON.stringify(stored));
        return coords;
    } catch (_) { return null; }
}

/**
 * Collect every city that has at least one spot with missing coordinates
 * and whose centre isn't cached yet, then fetch them one-by-one respecting
 * Nominatim's 1-request-per-second policy.
 * Re-renders map markers once all fetches are done (only if anything was fetched).
 */
let _prefetchRunning = false;
// True while the map detail tray is open — suppresses all programmatic
// viewport changes (fitBounds / setView) so the user's zoom level is preserved.
let _mapDetailTrayVisible = false;
// Snapshot of { center: LatLng, zoom: number } taken when the tray opens.
// Restored exactly on dismiss so async callbacks can never shift the viewport.
let _savedMapViewForTray = null;
async function prefetchMissingCityCenters() {
    if (_prefetchRunning) return;
    if (typeof travelSpots === 'undefined') return;

    const needsGeocode = new Set();
    travelSpots.forEach(spot => {
        // Use the same validity test as _resolveSpotCoords so the two are always in sync.
        const rawLat = String(spot.latitude  || '').trim();
        const rawLon = String(spot.longitude || '').trim();
        const lat    = parseFloat(rawLat);
        const lon    = parseFloat(rawLon);
        const isReal = rawLat !== '' && rawLat !== '0' &&
                       !isNaN(lat) && !isNaN(lon) && !(lat === 0 && lon === 0);
        if (!isReal && spot.city && spot.city.trim()) {
            const key = spot.city.trim().toLowerCase();
            if (!cityCenterCache.has(key)) needsGeocode.add(spot.city.trim());
        }
    });
    if (needsGeocode.size === 0) return;

    _prefetchRunning = true;
    const _cityList = [...needsGeocode];
    for (let _i = 0; _i < _cityList.length; _i++) {
        await fetchAndCacheCityCenter(_cityList[_i]);
        // Respect Nominatim's 1 req/s limit — but skip the wait after the last request
        // so the re-render fires immediately once all cities are resolved.
        if (_i < _cityList.length - 1) {
            await new Promise(r => setTimeout(r, 1100));
        }
    }
    _prefetchRunning = false;

    // Re-render markers with the newly cached city-centre coordinates.
    if (typeof plotDynamicMarkersOnCanvasMap === 'function') plotDynamicMarkersOnCanvasMap();

    // If the user is already on the map tab with a city filter active, re-fit the
    // viewport so the fallback-coord pins are actually visible on screen.
    // Skip if the detail tray is open — a programmatic zoom while the tray is
    // visible would jar the user and lose their hand-chosen zoom level.
    if (!_mapDetailTrayVisible &&
        typeof activeTabID !== 'undefined' && activeTabID === 'map' &&
        typeof checkedCitiesStateArray !== 'undefined' && checkedCitiesStateArray.length > 0 &&
        typeof snapMapViewportToSelectedCityBounds === 'function') {
        snapMapViewportToSelectedCityBounds(null);
    }
}

function calculateDefaultMapCenterCity() {
    if (!travelSpots || travelSpots.length === 0) return null;

    let cityDensityCounterMap = {};
    let highestFrequencyFound = 0;
    let candidatePoolList = [];

    travelSpots.forEach(spot => {
        if (!spot.city || !spot.latitude || String(spot.latitude).trim() === "0") return;
        const nameKey = spot.city.trim();
        cityDensityCounterMap[nameKey] = (cityDensityCounterMap[nameKey] || 0) + 1;
        
        if (cityDensityCounterMap[nameKey] > highestFrequencyFound) {
            highestFrequencyFound = cityDensityCounterMap[nameKey];
        }
    });

    for (let cityName in cityDensityCounterMap) {
        if (cityDensityCounterMap[cityName] === highestFrequencyFound) {
            candidatePoolList.push(cityName);
        }
    }

    if (candidatePoolList.length === 0) return null;
    
    const pickedCityName = candidatePoolList[Math.floor(Math.random() * candidatePoolList.length)];
    // Return the first spot of the chosen city that has valid non-zero coordinates.
    // travelSpots.find (without this guard) would return the first row for the city,
    // which may have latitude/longitude "0" (Google Sheets default) — that resolves
    // to Null Island [0, 0] in the Gulf of Guinea and corrupts the initial viewport.
    return travelSpots.find(s =>
        s.city === pickedCityName &&
        s.latitude  && String(s.latitude).trim()  !== "0" &&
        s.longitude && String(s.longitude).trim() !== "0"
    );
}

// ── Map Viewport Priority Resolver ───────────────────────────────────────────
// Priority 1: Last active saved view (localStorage)
// Priority 2: Most-frequent city in the database
// Priority 3: Lisbon city-centre cold-boot fallback
function resolveInitialMapViewState() {
    const rawLat  = localStorage.getItem('compass_map_state_lat');
    const rawLng  = localStorage.getItem('compass_map_state_lng');
    const rawZoom = localStorage.getItem('compass_map_state_zoom');

    if (rawLat && rawLng && rawZoom) {
        const lat = parseFloat(rawLat), lng = parseFloat(rawLng), zoom = parseInt(rawZoom, 10);
        // Also reject [0, 0] — Null Island can be written to localStorage if a spot
        // with missing coordinates was previously used as the default view.
        const isNullIsland = (lat === 0 && lng === 0);
        if (!isNaN(lat) && !isNaN(lng) && !isNaN(zoom) && zoom >= 1 && zoom <= 20 && !isNullIsland) {
            return { lat, lng, zoom };
        }
    }

    const cityRecord = calculateDefaultMapCenterCity();
    if (cityRecord) {
        const lat = parseFloat(cityRecord.latitude), lng = parseFloat(cityRecord.longitude);
        // Guard: calculateDefaultMapCenterCity now guarantees non-zero coords on the
        // returned spot, but validate here as a belt-and-suspenders check.
        if (!isNaN(lat) && !isNaN(lng) && !(lat === 0 && lng === 0)) {
            return { lat, lng, zoom: 12 };
        }
    }

    // Global fallback: Lisbon city centre
    return { lat: 38.7223, lng: -9.1393, zoom: 12 };
}

function triggerOptimalLandingViewportRecalculation() {
    if (!leafletMapInstance) return;
    const view = resolveInitialMapViewState();
    leafletMapInstance.setView([view.lat, view.lng], view.zoom, { reset: true });
}

function initLeafletMapEngineCanvas() {
    if (leafletMapInstance) return;

    // Resolve correct starting view BEFORE creating the map so tiles load at
    // the right location immediately — no viewport flash or wasted tile fetches
    const initialView = resolveInitialMapViewState();

    leafletMapInstance = L.map('map-render-element', {
        zoomControl: false,
        attributionControl: false,
        touchRotate: true,
        rotate: true,
        bounceAtZoomLimits: false,
        fadeAnimation: false,
        // UX-0-10 (batch 35, 23 Dec 2026): Leaflet's own zoom animations off under Reduce Motion (edge case in the item).
        // Before: pinch / wheel / double-tap zoom always animated 250 ms. Now: jumps when Reduce Motion is on at launch.
        zoomAnimation: !s2gReduceMotion(),
        markerZoomAnimation: !s2gReduceMotion()
    }).setView([initialView.lat, initialView.lng], initialView.zoom);

    // Tile credit line — required by Stadia / CARTO / Esri free-tier terms.
    // UX-D-26 (batch 19, 21 Dec 2026): the 8 px credit sat at the bottom-right, under the tab bar, so no
    // tile credit was visible anywhere. Now a 28 px "©" button (44 px hit area) under the weather pill opens
    // the live Leaflet credit text at 12 px (it follows the base layer and the sky overlay's layer).
    _s2gAttrCtrl = L.control.attribution({ position: 'topleft', prefix: false }).addTo(leafletMapInstance);
    _s2gBuildCreditToggle(_s2gAttrCtrl);

    setMapBaseLayerProviderSource(currentMapStyleKey);
    mapMarkersLayerGroup = L.layerGroup().addTo(leafletMapInstance);

    // Ensure the map fills its container from the first rendered frame
    window.requestAnimationFrame(() => leafletMapInstance.invalidateSize({ animate: false }));

    leafletMapInstance.on('movestart zoomstart dragstart', () => {
        document.getElementById('mapLayerStyleDropdownDeck')?.classList.add('hidden');
    });

    // Break camera-follow lock the moment the user starts a manual drag.
    // Uses dragstart (not movestart) so programmatic setView/panTo calls — which
    // also fire movestart — never accidentally unlock the camera.
    leafletMapInstance.on('dragstart', () => {
        if (isCameraLocked) {
            isCameraLocked = false;
            syncCameraLockVisualUIState();
        }
    });

    leafletMapInstance.on('moveend zoomend viewreset animationend', () => {
        if (!leafletMapInstance) return;
        const zoom   = leafletMapInstance.getZoom();
        const center = leafletMapInstance.getCenter();
        const debugNode = document.getElementById('mapZoomDebugHUD');
        if (debugNode) debugNode.innerText = `Zoom: ${zoom}`;

        // Continuously persist the active view so the next launch resumes here
        localStorage.setItem('compass_map_state_lat',  center.lat);
        localStorage.setItem('compass_map_state_lng',  center.lng);
        localStorage.setItem('compass_map_state_zoom', String(zoom));

        if (travelSpots.length > 0) {
            window.requestAnimationFrame(() => plotDynamicMarkersOnCanvasMap());
        }

        if (mapTileCleanupTimerId) clearTimeout(mapTileCleanupTimerId);
        mapTileCleanupTimerId = setTimeout(() => {
            if (activeBaseTileLayer?._pruneTiles) activeBaseTileLayer._pruneTiles();
        }, 10000);

    });

    // Initial weather fetch — resolves GPS / localStorage / fallback
    // Width sync runs slightly after so the style button has fully rendered
    setTimeout(() => { _syncWeatherWidgetWidth(); refreshMapWeatherWidget(); }, 600);

    // Restore any route that was active before the last page refresh.
    // Uses a short delay so Leaflet panes and layers are fully initialized.
    setTimeout(_rteRestoreFromStorage, 900);

    // ── Calibration canvas dismiss ────────────────────────────────────────────
    // Waits for the tile layer's load event (all current-viewport tiles ready),
    // then holds a 350 ms settle buffer so the user sees a fully-rendered map
    // when the curtain lifts — not a half-loaded canvas.
    // Hard maximum: 3 s in case tiles are slow or the device is offline.
    let calibrationDismissed = false;
    const dismissCalibrationScreen = () => {
        if (calibrationDismissed) return;
        calibrationDismissed = true;

        // 350 ms tile-settle buffer
        setTimeout(() => {
            // UX-A-03 (batch 13, 21 Dec 2026): hide through the launch controller (logs the time, stops its timers)
            if (typeof window.s2gLaunchHide === 'function') { window.s2gLaunchHide('ready'); return; }
            const el = document.getElementById('mapCanvasWarmupLoader');
            if (!el || el.style.display === 'none') return;
            el.style.pointerEvents = 'none';
            el.style.touchAction   = 'auto';
            el.style.transition    = 'opacity 0.5s ease';
            el.style.opacity       = '0';
            setTimeout(() => {
                el.style.display       = 'none';
                el.style.pointerEvents = 'none';
            }, 550);
        }, 350);
    };

    if (activeBaseTileLayer) activeBaseTileLayer.once('load', dismissCalibrationScreen);
    setTimeout(dismissCalibrationScreen, 3000); // hard max safety net

    const debugNode = document.getElementById('mapZoomDebugHUD');
    if (debugNode) debugNode.innerText = `Zoom: ${leafletMapInstance.getZoom()}`;
}

// ════════════════════════════════════════════════════════════════
//  MAP TILE PROVIDERS
//  ─────────────────
//  DEFAULT_TILE_PROVIDER  → used when the user hasn't picked one in Settings.
//  CARTO_API_KEY          → paste the free key CARTO emails you. Leave '' to
//                           disable CARTO (the app silently falls back to Stadia).
//                           CARTO keys are domain-restricted, so it's safe to ship.
//  Stadia needs no key: localhost works as-is, and production works once the
//  GitHub Pages domain is added in the Stadia dashboard (domain auth).
//  Satellite always uses Esri World Imagery regardless of provider.
// ════════════════════════════════════════════════════════════════
const DEFAULT_TILE_PROVIDER = 'stadia';   // 'stadia' | 'carto'
const CARTO_API_KEY         = 'cb1_5ikr_1_9c44152a26f92e3f3bdeb932'; // restricted to raj-aryan-kashyap.github.io (won't work on localhost)
const TILE_PROVIDER_LS_KEY  = 'save2go_tile_provider';

const _OSM_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>';
const TILE_PROVIDERS = {
    stadia: {
        label: 'Stadia',
        attribution: '&copy; <a href="https://stadiamaps.com/" target="_blank">Stadia Maps</a> &copy; <a href="https://openmaptiles.org/" target="_blank">OpenMapTiles</a> ' + _OSM_ATTR,
        urls: {
            dark:    'https://tiles.stadiamaps.com/tiles/alidade_smooth_dark/{z}/{x}/{y}{r}.png',
            light:   'https://tiles.stadiamaps.com/tiles/alidade_smooth/{z}/{x}/{y}{r}.png',
            terrain: 'https://tiles.stadiamaps.com/tiles/outdoors/{z}/{x}/{y}{r}.png',
        },
        bg: { dark: '#1a1a2e', light: '#f5f3f0', terrain: '#e8e0d4' },
        extra: {},
    },
    carto: {
        label: 'CARTO',
        attribution: _OSM_ATTR + ' &copy; <a href="https://carto.com/attribution/" target="_blank">CARTO</a>',
        urls: {
            dark:    'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png?key={cartoKey}',
            light:   'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png?key={cartoKey}',
            terrain: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png?key={cartoKey}',
        },
        bg: { dark: '#0e0e0e', light: '#f2f2f0', terrain: '#e0d7c7' },
        extra: { subdomains: 'abcd', cartoKey: CARTO_API_KEY },
    },
};
const _ESRI_SAT = {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Imagery &copy; <a href="https://www.esri.com/" target="_blank">Esri</a>, Maxar, Earthstar Geographics',
};

// Which provider is actually usable right now (CARTO needs a key)
function getActiveTileProvider() {
    let p = DEFAULT_TILE_PROVIDER;
    try { p = localStorage.getItem(TILE_PROVIDER_LS_KEY) || DEFAULT_TILE_PROVIDER; } catch (_) {}
    if (!TILE_PROVIDERS[p]) p = 'stadia';
    if (p === 'carto' && !CARTO_API_KEY) p = 'stadia';
    return p;
}

// Settings toggle handler
function setMapTileProvider(provider) {
    const hint = document.getElementById('tileProvHint');
    if (provider === 'carto' && !CARTO_API_KEY) {
        if (hint) {
            hint.textContent = 'CARTO needs an API key in map.js (CARTO_API_KEY). Using Stadia.';
            hint.className = 'v6-row-sub v6-warn';
        }
        provider = 'stadia';
    } else if (hint) {
        hint.textContent = 'Dark, Light and Terrain styles. Satellite always uses Esri.';
        hint.className = 'v6-row-sub';
    }
    try { localStorage.setItem(TILE_PROVIDER_LS_KEY, provider); } catch (_) {}
    _syncTileProviderButtons();
    setMapBaseLayerProviderSource(currentMapStyleKey || 'dark');
}

function _syncTileProviderButtons() {
    const active = getActiveTileProvider();
    Object.keys(TILE_PROVIDERS).forEach(k => {
        const btn = document.getElementById(`tileProvBtn-${k}`);
        if (!btn) return;
        btn.classList.toggle('is-on', k === active);
        btn.setAttribute('aria-pressed', String(k === active));
    });
}

function setMapBaseLayerProviderSource(styleKey) {
    if(!leafletMapInstance) return;
    if(activeBaseTileLayer) leafletMapInstance.removeLayer(activeBaseTileLayer);

    if (!['dark', 'light', 'terrain', 'satellite'].includes(styleKey)) styleKey = 'dark';
    const prov = TILE_PROVIDERS[getActiveTileProvider()];

    let attributionMeta = {
        maxZoom: 20,
        preload: true,
        keepBuffer: 4,
        updateWhenIdle: false,
        updateWhenZooming: false,
    };
    let providerUrl, bgColour;
    const visibleLabel = { dark: 'Style: dark', light: 'Style: light', terrain: 'Style: terrain', satellite: 'Style: satellite' }   // UX-0-12 (batch 54): sentence case[styleKey];

    if (styleKey === 'satellite') {
        providerUrl = _ESRI_SAT.url;
        attributionMeta.maxZoom = 18;
        attributionMeta.attribution = _ESRI_SAT.attribution;
        bgColour = '#000000';
    } else {
        providerUrl = prov.urls[styleKey];
        Object.assign(attributionMeta, prov.extra);
        attributionMeta.attribution = prov.attribution;
        bgColour = prov.bg[styleKey];
    }

    activeBaseTileLayer = L.tileLayer(providerUrl, attributionMeta).addTo(leafletMapInstance);
    _s2gWatchTiles(activeBaseTileLayer);   // UX-B-31 (batch 16)
    currentMapStyleKey = styleKey;
    localStorage.setItem('compass_map_style', styleKey);
    _syncTileProviderButtons();

    // Match the map container background to the incoming tile palette so that
    // any tiles still loading (including after recenter) show a colour-matched
    // placeholder rather than the default dark background — eliminating the
    // stark black-patch artefact that is most visible on the Light style.
    const mapEl = document.getElementById('map-render-element');
    if (mapEl) mapEl.style.backgroundColor = bgColour;

    const displayLabelNode = document.getElementById('activeLayerDisplayLabel');
    if(displayLabelNode) displayLabelNode.innerText = visibleLabel;

    // UX-B-15 (batch 8, 18 Dec 2026): selected style = accent border + check + aria-pressed (was a pink border only)
    ['dark', 'light', 'terrain', 'satellite'].forEach(k => {
        const card = document.getElementById(`styleCard-${k}`);
        if(card) {
            card.classList.toggle('is-on', k === styleKey);
            card.setAttribute('aria-pressed', k === styleKey ? 'true' : 'false');
        }
    });

    const deck = document.getElementById('mapLayerStyleDropdownDeck');
    if(deck) deck.classList.add('hidden');

    if (mapMarkersLayerGroup && travelSpots.length > 0) {
        plotDynamicMarkersOnCanvasMap();
    }

    // Re-sync weather widget width in case new label changed button width
    requestAnimationFrame(_syncWeatherWidgetWidth);
}

function updateGpsHudStatus(statusKey, labelText) {
    const btn       = document.getElementById('gpsBadgeButton');
    const iconFrame = document.getElementById('gpsIconFrame');
    const textFrame = document.getElementById('gpsBadgeText');
    if (!btn || !iconFrame || !textFrame) return;

    // Use the provided label; fall back to sensible defaults per state
    // UX-0-12 (batch 35, 23 Dec 2026): sentence case and a real ellipsis for every caller's label.
    // Before: "GPS Active" / "GPS Syncing..." / "GPS Off". Now: "GPS on" / "Finding you…" / "GPS off".
    const _gpsCopy = { 'GPS Active': 'GPS on', 'GPS Syncing...': 'Finding you…', 'GPS Off': 'GPS off' };
    textFrame.innerText = _gpsCopy[labelText] || labelText
        || (statusKey === 'active'  ? 'GPS on'
          : statusKey === 'syncing' ? 'Finding you…'
          :                           'GPS off');

    // ── Compact inline style (fits inside the 16 px HUD cycle slot) ──────────
    // Colours are applied on the button element so they inherit to both children.
    // The 'emerald' token is used by _hudCanCycle() in aap.js to detect
    // GPS-active state — do not remove it without updating that check.
    // Base chrome classes shared across all states (pill chip feel)
    const _btnBase = "flex items-center gap-1.5 cursor-pointer rounded px-1.5 py-px bg-slate-800/60 border transition-colors active:bg-slate-700/80";
    if (statusKey === 'active') {
        btn.className   = `${_btnBase} text-emerald-400 border-emerald-900/40`;
        iconFrame.innerHTML = '<i class="fa-solid fa-location-crosshairs text-[9px]"></i>';
    } else if (statusKey === 'syncing') {
        btn.className   = `${_btnBase} text-amber-400 border-amber-900/40`;
        iconFrame.innerHTML = '<i class="fa-solid fa-location-crosshairs text-[9px] subtle-gps-pulse"></i>';
    } else {
        btn.className   = `${_btnBase} text-red-400 border-red-900/40`;
        iconFrame.innerHTML = '<i class="fa-solid fa-location-crosshairs text-[9px]"></i>';
    }

    // Notify the HUD cycle controller so it can persist or resume cycling
    if (typeof onHudGpsStateChange === 'function') onHudGpsStateChange();
    // UX-B-09 (batch 8): the compass button mirrors every GPS state change (finding / live / off)
    if (typeof syncCameraLockVisualUIState === 'function') syncCameraLockVisualUIState();
    // UX-A-27 (batch 14): the hub / Settings location rows follow every state change, even when the label text is unchanged
    if (typeof _gpsNotifyState === 'function') setTimeout(_gpsNotifyState, 0);
}

/**
 * Populates and opens the GPS error modal with content appropriate for the
 * given error type:
 *   'permission_denied' — user blocked location; needs to change OS/browser settings
 *   'signal_timeout'    — GPS fix timed out; Retry button re-pings
 *   'unavailable'       — position unavailable (indoor, no satellite); Retry button
 */
// UX-A-01 (18 Dec 2026): only "location blocked" needs a blocking dialog — the user must act in
// settings. A weak signal or no fix is temporary, so it no longer opens a modal over the map.
// Before: every timeout/unavailable error opened a full-screen modal, sometimes repeatedly.
// Now: the HUD keeps saying "Searching for GPS…", we retry quietly (every 15 s, max 3 per session),
// and the user sees at most one non-blocking snack per session — or straight away when they tapped GPS.
let _gpsUserInitiated = false;
let _gpsQuietRetries = 0;
let _gpsQuietRetryTimer = null;
let _gpsSoftNoticeShown = false;
const _GPS_QUIET_RETRY_MAX = 3;
function _gpsSoftFail(errorType) {
    const userTapped = _gpsUserInitiated;
    _gpsUserInitiated = false;
    // UX-B-38 (batch 16): a compass press that is still waiting gets the fallback (map moves + "Try again") now
    let handled = false;
    if (_compassAwaitingFix && !cachedUserCoords) {
        _compassAwaitingFix = false; _cmpClearFallbackTimer(); _gpsSoftNoticeShown = true; handled = true;
        _s2gShowFallback(errorType === 'signal_timeout' ? 'Still no GPS.' : 'Can\u2019t find you yet.');
    }
    const msg = errorType === 'signal_timeout'
        ? 'Still no GPS. Try near a window or outdoors.'
        : "Can't find your location. Check location services are on.";
    if (!handled && (userTapped || !_gpsSoftNoticeShown)) {
        _gpsSoftNoticeShown = true;
        const retry = () => { _gpsQuietRetries = 0; _gpsUserInitiated = true; startLiveHardwareGPSTracking(); };
        if (typeof window.v6Notify === 'function') window.v6Notify('action', msg, { label: 'Try again', fn: retry, ms: 7000 });   // UX-0-15 (batch 59): via v6Notify
    }
    if (_gpsQuietRetries < _GPS_QUIET_RETRY_MAX) {
        _gpsQuietRetries++;
        updateGpsHudStatus('syncing', 'Searching for GPS…');
        clearTimeout(_gpsQuietRetryTimer);
        _gpsQuietRetryTimer = setTimeout(() => {
            _gpsQuietRetryTimer = null;
            if (!gpsStatusCachedBool) startLiveHardwareGPSTracking();
        }, 15000);
    } else {
        updateGpsHudStatus('off', 'GPS Off');
    }
}

// UX-B-31 (batch 16, 21 Dec 2026): notice when map tiles fail. Before: no tileerror handler at all, so on
// captive or failing Wi-Fi the map went grey with pins floating on it and nothing said why.
// Now: 6 tile errors within 5 s → window.s2gTilesFailing = true + 's2g-tiles' event (ui_v6.js shows the strip);
// a load cycle with no errors clears it; coming back online redraws the failed tiles.
window.s2gTilesFailing = false;
let _s2gTileErrTimes = [], _s2gTileCycleErrs = 0;
function _s2gSetTilesFailing(v) {
    if (window.s2gTilesFailing === v) return;
    window.s2gTilesFailing = v;
    try { window.dispatchEvent(new Event('s2g-tiles')); } catch (_) {}
}
function _s2gWatchTiles(layer) {
    if (!layer || layer._s2gWatched) return;
    layer._s2gWatched = true;
    _s2gTileCycleErrs = 0;   // a new layer starts its first load cycle before we attach
    layer.on('loading', () => { _s2gTileCycleErrs = 0; });
    layer.on('tileerror', () => {
        const now = Date.now();
        _s2gTileCycleErrs++;
        _s2gTileErrTimes = _s2gTileErrTimes.filter(t => now - t < 5000); _s2gTileErrTimes.push(now);
        if (_s2gTileErrTimes.length >= 6) _s2gSetTilesFailing(true);
    });
    layer.on('load', () => { if (_s2gTileCycleErrs === 0) { _s2gTileErrTimes = []; _s2gSetTilesFailing(false); } });
}
window.addEventListener('online', () => {
    if (window.s2gTilesFailing && activeBaseTileLayer && activeBaseTileLayer.redraw) { _s2gTileErrTimes = []; activeBaseTileLayer.redraw(); }
});

function _showGpsErrorModal(errorType) {
    if (errorType !== 'permission_denied') { _gpsSoftFail(errorType); return; }
    _gpsUserInitiated = false;
    const modal = document.getElementById('gpsInstructionsOverlayModal');
    if (!modal) return;

    const iconEl  = document.getElementById('gpsModalIcon');
    const titleEl = document.getElementById('gpsModalTitle');
    const msgEl   = document.getElementById('gpsModalMessage');
    const btnEl   = document.getElementById('gpsModalPrimaryBtn');

    // Graceful fallback: if injectable slots are missing just show the modal as-is
    if (!iconEl || !titleEl || !msgEl || !btnEl) {
        modal.classList.remove('hidden');
        return;
    }

    const stepsEl = document.getElementById('gpsModalSteps');
    const noteEl  = document.getElementById('gpsModalNote');
    if (stepsEl) { stepsEl.innerHTML = ''; stepsEl.classList.add('hidden'); }
    if (noteEl) noteEl.textContent = '';
    if (errorType === 'permission_denied') {
        // UX-A-27 (batch 14): blocked = numbered steps for this platform + Try again (re-checks without a reload).
        // Before: "Allow location for this site in your browser or phone settings, then try again." + OK.
        const ps = _gpsPlatformSteps();
        iconEl.className      = 'text-3xl text-red-500';
        iconEl.innerHTML      = '<i class="fa-solid fa-ban"></i>';
        titleEl.textContent   = 'Location is blocked';
        msgEl.textContent     = `Save2Go can't see where you are. To turn it on in ${ps.where}:`;
        if (stepsEl) {
            ps.steps.forEach(t => { const li = document.createElement('li'); li.textContent = t; stepsEl.appendChild(li); });
            stepsEl.classList.remove('hidden');
        } else msgEl.textContent += ' ' + ps.steps.join(' ');
        btnEl.textContent     = 'Try again';
        btnEl.onclick         = () => { if (noteEl) noteEl.textContent = 'Checking…'; _pollGpsForModalRecovery(); };
        // UX-B-38 (batch 16, 21 Dec 2026): the dialog offers a way to keep using the map without location.
        // Before: "Try again" / "Not now" only, and the map stayed wherever it was. Now the second button
        // shows the trip city ("Show Paris instead") when there is one; it stays "Not now" otherwise.
        _gpsBlockedModalShown = true;
        setTimeout(() => {
            const sec = document.getElementById('gpsModalSecondaryBtn'); if (!sec) return;
            const fb = _s2gFallbackTarget();
            sec.textContent = fb.city ? `Show ${fb.label} instead` : 'Not now';
            sec.onclick = () => { modal.classList.add('hidden'); if (fb.city) _s2gShowFallback('Location is off.', { action: 'how' }); };
        }, 0);
    } else if (errorType === 'signal_timeout') {
        iconEl.className      = 'text-3xl text-amber-400';
        iconEl.innerHTML      = '<i class="fa-solid fa-satellite-dish"></i>';
        titleEl.textContent   = 'No GPS signal';
        msgEl.textContent     = "We couldn't get a GPS fix. Move near a window or outside, then try again.";
        btnEl.textContent     = 'Try again';
        btnEl.onclick         = () => { modal.classList.add('hidden'); startLiveHardwareGPSTracking(); };
    } else {
        // 'unavailable' or any unknown type
        iconEl.className      = 'text-3xl text-red-500';
        iconEl.innerHTML      = '<i class="fa-solid fa-location-crosshairs"></i>';
        titleEl.textContent   = "Can't find your location";
        msgEl.textContent     = 'Check that location services are on, then try again.';
        btnEl.textContent     = 'Try again';
        btnEl.onclick         = () => { modal.classList.add('hidden'); startLiveHardwareGPSTracking(); };
    }

    modal.classList.remove('hidden');
}

function handleGpsBadgeClickAction(event) {
    if (event) event.stopPropagation();
    // UX-A-02 (batch 38): first use on a phone that was never asked → one-line why first
    if (window.s2gLocationNeedsAsk && window.s2gLocationNeedsAsk()) { window.s2gLocationGate(() => handleGpsBadgeClickAction()); return; }

    const deck = document.getElementById('mapLayerStyleDropdownDeck');
    if (deck) deck.classList.add('hidden');

    // Debounce: ignore taps while a GPS request is already in-flight
    if (_gpsSyncingInProgress) return;

    // Pause the HUD cycle on tap — resumes when the GPS modal closes (or after 4 s)
    if (typeof hudCyclePauseForGpsTap === 'function') hudCyclePauseForGpsTap();

    _gpsUserInitiated = true;   // UX-A-01: a tap gets immediate feedback if it fails
    _gpsQuietRetries = 0;
    clearTimeout(_gpsQuietRetryTimer); _gpsQuietRetryTimer = null;
    startLiveHardwareGPSTracking();
}

// UX-A-27 (batch 14, 21 Dec 2026): one answer to "what is location doing right now?", used by the hub
// row, the Settings row and the hub tap. Before: the hub showed the HUD label ("GPS Off") plus
// "· Tap to turn on" for every non-live case, so blocked, not asked, no signal and "off" read the same,
// and monitorNativeGpsPermissions() was defined but never called.
// States: on · searching · blocked · unavailable (position unavailable) · nosignal (timed out) ·
//         not_asked (permission "prompt") · off · unsupported (no Geolocation API).
let _gpsPermState = 'unknown';   // permissions.query result where supported (Firefox/Safari may not support it)
let _gpsLastErr   = 0;           // last geolocation error code: 1 denied, 2 unavailable, 3 timeout; 0 after a fix
function _gpsNotifyState() { if (typeof window.v6RefreshAvatar === 'function') { try { window.v6RefreshAvatar(); } catch (_) {} } }
window.s2gLocationState = function () {
    if (!navigator.geolocation) return 'unsupported';
    if (gpsStatusCachedBool) return 'on';
    if (_gpsSyncingInProgress || _gpsQuietRetryTimer) return 'searching';
    // a dismissed prompt also reports PERMISSION_DENIED but leaves the permission at "prompt": that is "not asked", not blocked
    if (_gpsPermState === 'denied' || (gpsLastKnownDenied && _gpsPermState === 'unknown')) return 'blocked';
    if (_gpsPermState === 'prompt') return 'not_asked';
    if (_gpsLastErr === 2) return 'unavailable';
    if (_gpsLastErr === 3) return 'nosignal';
    return 'off';
};
// UX-A-27 (batch 60, 24 Dec 2026): one "Location off · Turn on" line for features that need your position
// (Near you sort / distances in Saved spots, "From my location" in Routes, recenter). Before: each feature failed in
// its own words ("Location is off or not allowed…", "Turn on location to sort…") and two had nothing to tap.
// Now: the same short label by state, and "Turn on" goes through the hub's location action: never asked → the
// batch 38 "Show my location?" ask; blocked → the batch 14 platform steps; off / no signal → a new request.
window.s2gLocOff = {
    is() { const s = window.s2gLocationState(); return s !== 'on' && s !== 'searching'; },
    label() {
        const s = window.s2gLocationState();
        return s === 'nosignal' ? 'No GPS signal' : s === 'unavailable' ? 'Can\u2019t get a position' : s === 'unsupported' ? 'Location not available in this browser' : 'Location off';
    },
    canTurnOn() { return window.s2gLocationState() !== 'unsupported'; },
    turnOn() {
        if (typeof window.v6LocationAction === 'function') return window.v6LocationAction('feature');
        if (typeof handleGpsBadgeClickAction === 'function') handleGpsBadgeClickAction();
    }
};
function monitorNativeGpsPermissions() {
    if (navigator.permissions && navigator.permissions.query) {
        // feature-detect: some browsers reject "geolocation" here, so a failure just leaves the state unknown
        navigator.permissions.query({ name: 'geolocation' }).then(status => {
            const checkState = () => {
                const was = _gpsPermState;
                _gpsPermState = status.state;
                if (status.state === 'denied') { 
                    gpsStatusCachedBool = false; 
                    updateGpsHudStatus('off', "GPS Off"); 
                } else if (status.state === 'granted' && was === 'denied') {
                    // fixed in system/browser settings and came back: clear the block and try again quietly
                    gpsLastKnownDenied = false; _gpsLastErr = 0;
                    const modal = document.getElementById('gpsInstructionsOverlayModal');
                    if (modal && !modal.classList.contains('hidden')) _pollGpsForModalRecovery();
                    else if (!gpsStatusCachedBool && !_gpsSyncingInProgress) startLiveHardwareGPSTracking();
                }
                _gpsNotifyState();
            };
            status.onchange = checkState; checkState();
        }).catch(() => {});
    }
}
// re-read when the app comes back to the foreground (people fix permissions in system settings)
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') monitorNativeGpsPermissions(); });
setTimeout(monitorNativeGpsPermissions, 0);

// UX-A-02 (batch 38, 23 Dec 2026): never ask for location at launch. Before: every boot called
// startLiveHardwareGPSTracking(), so a first-time user met the browser's location prompt over the loader or the
// landing, before signing in and before any explanation. Now: launch starts GPS silently only when the browser
// already allows it (permission "granted", or "denied" so no prompt can appear and the batch 5/14 blocked handling
// still runs), or when permissions.query isn't available and this phone has had a fix before. Otherwise the first
// tap on a location feature (recenter, GPS pill, hub/Settings Location row, "From my location") shows a one-line
// why with "Show my location" / "Not now"; only "Show my location" calls the browser API, so "Not now" leaves the
// permission at "prompt" (IOS-76, IOS-77).
const _S2G_LOC_ASKED = 's2g_loc_asked_v1';
function _s2gLocKnownOk() {
    try { return _gpsPermState === 'granted' || localStorage.getItem(_S2G_LOC_ASKED) === 'yes' || !!localStorage.getItem('compass_user_live_lat'); }
    catch (_) { return false; }
}
window.s2gLocationNeedsAsk = function () {
    if (!navigator.geolocation) return false;
    if (_gpsPermState === 'denied' || _gpsPermState === 'granted') return false;
    return !_s2gLocKnownOk();
};
/** Run go() now, or after the in-app "Show my location?" sheet when this phone has never been asked. */
window.s2gLocationGate = function (go) {
    if (!window.s2gLocationNeedsAsk() || typeof window.s2gLocationAsk !== 'function') { go(); return true; }
    window.s2gLocationAsk(() => { try { localStorage.setItem(_S2G_LOC_ASKED, 'yes'); } catch (_) {} go(); });
    return false;
};
/** Launch decision: resolves true only when starting GPS cannot show a browser prompt (see above). */
window.s2gLocationShouldAutoStart = function () {
    if (!navigator.geolocation) return Promise.resolve(true);   // start() shows "Unsupported"
    const decide = st => {
        if (st === 'granted' || st === 'denied') return true;
        if (st === 'prompt') return false;
        return _s2gLocKnownOk();          // no permissions API (older iOS): trust an earlier fix
    };
    if (!(navigator.permissions && navigator.permissions.query)) return Promise.resolve(decide('unknown'));
    return navigator.permissions.query({ name: 'geolocation' })
        .then(st => { _gpsPermState = st.state; return decide(st.state); })
        .catch(() => decide('unknown'));
};

// UX-A-27 (batch 14): numbered steps for the platform we are running on. These follow the current
// iOS 17-18 / Android Chrome menus and still need checking on real devices (iOS home-screen app,
// Safari tab, Android Chrome tab, Android installed app).
function _gpsPlatformSteps() {
    const ua = navigator.userAgent || '';
    const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
    const android = /Android/i.test(ua);
    const standalone = navigator.standalone === true || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
    if (ios && standalone) return { where: 'iPhone home-screen app', steps: [
        'Open the Settings app, then Privacy & Security › Location Services, and make sure it is on.',
        'In the same list, tap Safari Websites and choose “While Using the App”. Home-screen apps use this setting.',
        'Come back to Save2Go and tap Try again.'] };
    if (ios) return { where: 'Safari on iPhone', steps: [
        'Tap “aA” (or the page menu) in the address bar, then Website Settings.',
        'Set Location to Ask or Allow. If it is greyed out, turn on Settings › Privacy & Security › Location Services › Safari Websites.',
        'Come back here and tap Try again.'] };
    if (android && standalone) return { where: 'Android app', steps: [
        'Touch and hold the Save2Go icon, then tap App info (ⓘ).',
        'Tap Permissions › Location and choose Allow. Also check that Location is on in your quick settings.',
        'Come back to Save2Go and tap Try again.'] };
    if (android) return { where: 'Chrome on Android', steps: [
        'Tap the icon to the left of the address bar, then Permissions (or Site settings).',
        'Turn Location on. Also check that Location is on in your quick settings.',
        'Tap Try again.'] };
    return { where: 'this browser', steps: [
        'Click the icon to the left of the address bar.',
        'Set Location to Allow for this site.',
        'Tap Try again. If nothing changes, reload the page.'] };
}
window.s2gLocationSteps = _gpsPlatformSteps;

function startLiveHardwareGPSTracking() {
    if (!navigator.geolocation) {
        gpsStatusCachedBool = false;
        updateGpsHudStatus('off', 'Unsupported');
        return;
    }

    // ── Debounce: ignore calls while a GPS request is already in-flight ────────
    // Prevents duplicate pings from rapid taps on the GPS badge or recenter button.
    if (_gpsSyncingInProgress) return;
    _gpsSyncingInProgress = true;

    // Clear any previous watch before starting a fresh one
    if (liveGpsWatchId !== null) {
        navigator.geolocation.clearWatch(liveGpsWatchId);
        liveGpsWatchId = null;
    }

    // Clear any previous hard-timeout
    if (_gpsSyncTimeoutId !== null) {
        clearTimeout(_gpsSyncTimeoutId);
        _gpsSyncTimeoutId = null;
    }

    updateGpsHudStatus('syncing', 'GPS Syncing...');

    // ── Hard timeout: resolve to GPS Off if no callback arrives within 20 s ────
    // Prevents the HUD from being permanently stuck on "Syncing…" in edge cases
    // where the Geolocation API hangs without calling success or error.
    _gpsSyncTimeoutId = setTimeout(() => {
        _gpsSyncTimeoutId = null;
        if (!gpsStatusCachedBool) {
            _gpsSyncingInProgress = false;
            if (liveGpsWatchId !== null) {
                navigator.geolocation.clearWatch(liveGpsWatchId);
                liveGpsWatchId = null;
            }
            gpsStatusCachedBool = false;
            isCameraLocked      = false;
            _gpsLastErr = 3;   // UX-A-27 (batch 14)
            syncCameraLockVisualUIState();
            updateGpsHudStatus('off', 'GPS Off');
            _showGpsErrorModal('signal_timeout');
        }
    }, 20000);

    liveGpsWatchId = navigator.geolocation.watchPosition(
        // ── Success: GPS fix received ─────────────────────────────────────────
        (pos) => {
            // Clear the hard timeout — a fix arrived, no need to force GPS Off
            if (_gpsSyncTimeoutId !== null) { clearTimeout(_gpsSyncTimeoutId); _gpsSyncTimeoutId = null; }
            _gpsSyncingInProgress = false;
            _gpsLastErr = 0;   // UX-A-27 (batch 14)

            gpsStatusCachedBool  = true;
            gpsLastKnownDenied   = false;
            _gpsQuietRetries = 0; _gpsUserInitiated = false;   // UX-A-01
            lastGpsSuccessTime   = Date.now();
            userLat              = pos.coords.latitude;
            userLon              = pos.coords.longitude;
            cachedUserCoords     = { lat: userLat, lon: userLon };

            // Persist live telemetry so next launch has fresh cached coords
            localStorage.setItem('compass_user_live_lat', userLat);
            localStorage.setItem('compass_user_live_lng', userLon);
            localStorage.setItem('compass_user_live_ts',  Date.now());

            if (typeof checkForNearbyHiddenSpots === 'function') checkForNearbyHiddenSpots();
            updateProximityRippleState();
            refreshMapWeatherWidget();
            // Notify the proximity-sort engine — triggers a background re-sort if
            // the user has moved ≥200 m since the last sort and isn't on the list tab.
            if (typeof notifyGpsPositionForListSort === 'function') {
                notifyGpsPositionForListSort(userLat, userLon);
            }

            updateGpsHudStatus('active', 'GPS Active');
            // NOTE: do NOT forcefully set isCameraLocked = true here.
            // Camera lock is an intentional user action (recenter tap / auto-start).
            // If the user navigated away manually the lock is false — honour that.
            syncCameraLockVisualUIState();

            if (leafletMapInstance) {
                if (userPositionPulseCircle) {
                    userPositionPulseCircle.setLatLng([userLat, userLon]);
                } else {
                    userPositionPulseCircle = L.circleMarker([userLat, userLon], {
                        radius: 8, fillColor: '#3b82f6', fillOpacity: 0.8, color: '#ffffff', weight: 2
                    }).addTo(leafletMapInstance);
                }

                const accuracy = pos.coords.accuracy || 0;
                if (userAccuracyRadiusCircle) {
                    userAccuracyRadiusCircle.setLatLng([userLat, userLon]).setRadius(accuracy);
                } else {
                    userAccuracyRadiusCircle = L.circle([userLat, userLon], {
                        radius: accuracy, fillColor: '#3b82f6', fillOpacity: 0.12,
                        stroke: false, pointerEvents: 'none'
                    }).addTo(leafletMapInstance);
                }
                _s2gNoteAccuracy(accuracy);   // UX-B-09 (batch 53): approximate state + visible circle

                if (isCameraLocked) {
                    leafletMapInstance.setView([userLat, userLon], leafletMapInstance.getZoom());
                    if (_compassAwaitingFix) {
                        _compassAwaitingFix = false; _compassAnnounce(_s2gCenteredMsg());   // UX-B-09 (+ batch 53 approximate)
                        s2gHaptic('light');                                                 // UX-B-23 (batch 27)
                        _cmpClearFallbackTimer();                                           // UX-B-38 (batch 16)
                        if (typeof window.v6Notify === 'function') window.v6Notify('info', _s2gCenteredMsg(), { ms: 2500 });
                    }
                }
            }
        },
        // ── Error: GPS could not get a fix ────────────────────────────────────
        (err) => {
            // Clear hard timeout — error callback resolves the state definitively
            if (_gpsSyncTimeoutId !== null) { clearTimeout(_gpsSyncTimeoutId); _gpsSyncTimeoutId = null; }
            _gpsSyncingInProgress = false;

            _gpsLastErr = err.code || 0;   // UX-A-27 (batch 14)
            if (err.code === err.PERMISSION_DENIED) {
                // User explicitly denied location — cannot recover without OS/browser settings change
                gpsLastKnownDenied  = true;
                gpsStatusCachedBool = false;
                isCameraLocked      = false;
                syncCameraLockVisualUIState();
                updateGpsHudStatus('off', 'GPS Off');
                _showGpsErrorModal('permission_denied');
                if (liveGpsWatchId !== null) {
                    navigator.geolocation.clearWatch(liveGpsWatchId);
                    liveGpsWatchId = null;
                }
            } else if (err.code === err.TIMEOUT) {
                // Fix timed out — signal weak or absent; clear stream, show retry popup
                gpsStatusCachedBool = false;
                isCameraLocked      = false;
                syncCameraLockVisualUIState();
                if (liveGpsWatchId !== null) {
                    navigator.geolocation.clearWatch(liveGpsWatchId);
                    liveGpsWatchId = null;
                }
                updateGpsHudStatus('off', 'GPS Off');
                _showGpsErrorModal('signal_timeout');
            } else {
                // POSITION_UNAVAILABLE or unknown — device cannot determine position
                gpsStatusCachedBool = false;
                isCameraLocked      = false;
                syncCameraLockVisualUIState();
                if (liveGpsWatchId !== null) {
                    navigator.geolocation.clearWatch(liveGpsWatchId);
                    liveGpsWatchId = null;
                }
                updateGpsHudStatus('off', 'GPS Off');
                _showGpsErrorModal('unavailable');
            }
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
}

// ── Recenter: instant snap to cached coords + silent background micro-adjust ──
function _executeInstantRecenterSnap() {
    if (!cachedUserCoords || !leafletMapInstance) return;

    const snapLat = cachedUserCoords.lat;
    const snapLon = cachedUserCoords.lon;

    // Instant viewport snap — zero hardware latency, user sees their location
    // the same millisecond they tap the button
    leafletMapInstance.setView([snapLat, snapLon], 18);
    isCameraLocked = true;
    syncCameraLockVisualUIState();

    // Place / update the user position marker at the cached location immediately
    if (userPositionPulseCircle) {
        userPositionPulseCircle.setLatLng([snapLat, snapLon]);
    } else {
        userPositionPulseCircle = L.circleMarker([snapLat, snapLon], {
            radius: 8, fillColor: '#3b82f6', fillOpacity: 0.8, color: '#ffffff', weight: 2
        }).addTo(leafletMapInstance);
    }

    // Silent background micro-adjustment — only when the live stream is already
    // running (otherwise starting the stream handles the authoritative position)
    if (liveGpsWatchId !== null && navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                const freshLat = pos.coords.latitude;
                const freshLon = pos.coords.longitude;

                // Update global telemetry cache
                userLat          = freshLat;
                userLon          = freshLon;
                cachedUserCoords = { lat: freshLat, lon: freshLon };
                gpsStatusCachedBool = true;
                lastGpsSuccessTime  = Date.now();
                localStorage.setItem('compass_user_live_lat', freshLat);
                localStorage.setItem('compass_user_live_lng', freshLon);
                localStorage.setItem('compass_user_live_ts',  Date.now());

                // Only pan if the user has physically moved more than ~5 metres
                // (0.00005° ≈ 5.5 m) — filters GPS noise, prevents jarring micro-snaps
                const moved = Math.abs(freshLat - snapLat) > 0.00005 ||
                              Math.abs(freshLon - snapLon) > 0.00005;

                if (moved) {
                    if (userPositionPulseCircle) userPositionPulseCircle.setLatLng([freshLat, freshLon]);
                    if (userAccuracyRadiusCircle) {
                        userAccuracyRadiusCircle.setLatLng([freshLat, freshLon])
                                                .setRadius(pos.coords.accuracy || 0);
                    }
                    _s2gNoteAccuracy(pos.coords.accuracy || 0);   // UX-B-09 (batch 53)
                    if (leafletMapInstance && isCameraLocked) {
                        leafletMapInstance.panTo([freshLat, freshLon], { animate: true, duration: 0.5 });
                    }
                }
            },
            () => { /* silent — cached snap coordinates are still valid */ },
            { enableHighAccuracy: true, timeout: 8000, maximumAge: 10000 }
        );
    }

    // If the live stream isn't running, start it — it will take over continuous tracking
    if (liveGpsWatchId === null) {
        startLiveHardwareGPSTracking();
    }
}

// ── Recovery poll: verify hardware state when GPS modal is already open ────────
// Fires a single getCurrentPosition to check if the user re-enabled GPS in Settings.
// Success: dismiss modal, lock camera, snap to confirmed position, start stream.
// Failure: keep modal open, keep HUD red, map stays exactly as-is.
function _pollGpsForModalRecovery() {
    if (!navigator.geolocation) return;

    // Debounce: ignore if already polling
    if (_gpsSyncingInProgress) return;
    _gpsSyncingInProgress = true;

    updateGpsHudStatus('syncing', 'GPS Syncing...');

    // Hard timeout — if the poll hangs, reset to GPS Off and keep modal visible
    const recoveryTimeoutId = setTimeout(() => {
        if (!gpsStatusCachedBool) {
            _gpsSyncingInProgress = false;
            gpsStatusCachedBool   = false;
            updateGpsHudStatus('off', 'GPS Off');
            // Keep modal open — user still needs to fix their settings
        }
    }, 12000);

    navigator.geolocation.getCurrentPosition(
        (pos) => {
            clearTimeout(recoveryTimeoutId);
            _gpsSyncingInProgress = false;

            gpsLastKnownDenied  = false;
            gpsStatusCachedBool = true;
            lastGpsSuccessTime  = Date.now();
            userLat             = pos.coords.latitude;
            userLon             = pos.coords.longitude;
            cachedUserCoords    = { lat: userLat, lon: userLon };

            localStorage.setItem('compass_user_live_lat', userLat);
            localStorage.setItem('compass_user_live_lng', userLon);
            localStorage.setItem('compass_user_live_ts',  Date.now());

            // Dismiss the error modal
            const modal = document.getElementById('gpsInstructionsOverlayModal');
            if (modal) modal.classList.add('hidden');

            updateGpsHudStatus('active', 'GPS Active');
            isCameraLocked = true;
            syncCameraLockVisualUIState();

            if (leafletMapInstance) {
                leafletMapInstance.setView([userLat, userLon], 18);
                if (userPositionPulseCircle) {
                    userPositionPulseCircle.setLatLng([userLat, userLon]);
                } else {
                    userPositionPulseCircle = L.circleMarker([userLat, userLon], {
                        radius: 8, fillColor: '#3b82f6', fillOpacity: 0.8, color: '#ffffff', weight: 2
                    }).addTo(leafletMapInstance);
                }
            }

            // Start continuous stream now that permission is confirmed
            startLiveHardwareGPSTracking();
        },
        (err) => {
            clearTimeout(recoveryTimeoutId);
            _gpsSyncingInProgress = false;

            if (err.code === err.PERMISSION_DENIED) gpsLastKnownDenied = true;
            _gpsLastErr = err.code || 0;
            gpsStatusCachedBool = false;
            updateGpsHudStatus('off', 'GPS Off');
            // Modal stays visible — user still needs to change their settings
            // UX-A-27 (batch 14): say that the check ran, so Try again never looks like it did nothing
            const note = document.getElementById('gpsModalNote');
            if (note) note.textContent = err.code === err.PERMISSION_DENIED ? 'Still blocked. Follow the steps above, then try again.' : "Location is allowed now, but there's no position yet. Try again in a moment.";
            _gpsNotifyState();
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
}

// ── Main recenter entry-point ─────────────────────────────────────────────────
// Design contract:
//   1. Button animation   — always fires, zero delay, every tap.
//   2. Instant map snap   — always fires when cached coords exist, NO debounce.
//      cachedUserCoords is seeded from localStorage on startup so this works
//      even before the GPS stream delivers its first fix this session.
//   3. Background refresh — micro-adjust if stream is running; start stream only
//      if it is stopped AND not already syncing (_gpsSyncingInProgress).
// The debounce only gates the stream-start call — never the snap.
/** True when the map is already centred on the user (within ~40 px), at any zoom. */
function _isMapAlreadyOnUser() {
    if (!leafletMapInstance || !cachedUserCoords || !userPositionPulseCircle) return false;
    try {
        const size = leafletMapInstance.getSize();
        const centre = L.point(size.x / 2, size.y / 2);
        const me = leafletMapInstance.latLngToContainerPoint([cachedUserCoords.lat, cachedUserCoords.lon]);
        return me.distanceTo(centre) <= 40;
    } catch (_) { return false; }
}

/** Soft rings that grow out of the user pin and fade — "you're already here". */
function _playYouAreHerePulse() {
    if (!leafletMapInstance || !cachedUserCoords) return;
    if (window._youAreHereMarker) { leafletMapInstance.removeLayer(window._youAreHereMarker); window._youAreHereMarker = null; }
    clearTimeout(window._youAreHereTimer);
    const icon = L.divIcon({
        className: 'v6-here-wrap', iconSize: [0, 0], iconAnchor: [0, 0],
        html: '<div class="v6-here" aria-hidden="true"><span class="v6-here-ring"></span><span class="v6-here-ring"></span><span class="v6-here-ring"></span><span class="v6-here-dot"></span><span class="v6-here-label">You\'re here</span></div>'
    });
    window._youAreHereMarker = L.marker([cachedUserCoords.lat, cachedUserCoords.lon], { icon, interactive: false, keyboard: false, zIndexOffset: 5000 }).addTo(leafletMapInstance);
    // screen readers get the same message
    let live = document.getElementById('v6HereLive');
    if (!live) { live = document.createElement('div'); live.id = 'v6HereLive'; live.className = 'sr-only'; live.setAttribute('aria-live', 'polite'); document.body.appendChild(live); }
    live.textContent = ''; setTimeout(() => { live.textContent = "You're already at your location"; }, 50);
    s2gHaptic('light');   // UX-B-23 (batch 27): via the shared helper (was a bare navigator.vibrate(12))
    window._youAreHereTimer = setTimeout(() => {
        if (window._youAreHereMarker) { leafletMapInstance.removeLayer(window._youAreHereMarker); window._youAreHereMarker = null; }
    }, 2200);
}

// UX-B-38 (batch 16, 21 Dec 2026): when we can't centre on the user, still move the map somewhere useful and
// say so. Target: the cities you're viewing (fit their pins), else stay on your last view.
let _gpsBlockedModalShown = false;
let _cmpFallbackTimer = null;
function _s2gFallbackTarget() {
    const cities = (typeof checkedCitiesStateArray !== 'undefined' && Array.isArray(checkedCitiesStateArray)) ? checkedCitiesStateArray : [];
    const pts = [];
    if (cities.length && Array.isArray(travelSpots) && typeof _resolveSpotCoords === 'function') {
        travelSpots.forEach(sp => { if (cities.includes(sp.city)) { const c = _resolveSpotCoords(sp); if (c) pts.push([c.lat, c.lon]); } });
    }
    if (!pts.length) return { city: null, label: 'your last view', pts };
    return { city: cities[0], label: cities.length === 1 ? cities[0] : `${cities[0]} and ${cities.length - 1} more`, pts };
}
function _s2gShowFallback(lead, opts) {
    // We stop waiting once we've moved the map for the user: a late fix must not yank the view away again.
    _compassAwaitingFix = false; _cmpClearFallbackTimer(); _gpsSoftNoticeShown = true;
    const fb = _s2gFallbackTarget();
    if (fb.pts.length && leafletMapInstance) {
        isCameraLocked = false;
        // Median of the city's pins (same rule as getPlaceTarget), so a few far-away day trips don't zoom out to a country
        const med = a => { const v = a.slice().sort((x, y) => x - y); return v[Math.floor(v.length / 2)]; };
        try { leafletMapInstance.setView([med(fb.pts.map(p => p[0])), med(fb.pts.map(p => p[1]))], 13); } catch (_) {}
    }
    syncCameraLockVisualUIState();
    const msg = `${lead} Showing ${fb.label}.`;
    _compassAnnounce(msg);
    if (typeof window.v6Notify !== 'function') return;
    if (opts && opts.action === 'how') window.v6Notify('action', msg, { label: 'Turn on', fn: () => _showGpsErrorModal('permission_denied'), ms: 8000 });   // UX-A-27 (batch 60): was "How to turn it on"
    else window.v6Notify('action', msg, { label: 'Try again', fn: () => { _gpsQuietRetries = 0; _gpsUserInitiated = true; triggerRecenterToGpsHardwareAction(); }, ms: 8000 });
}
function _cmpClearFallbackTimer() { if (_cmpFallbackTimer) { clearTimeout(_cmpFallbackTimer); _cmpFallbackTimer = null; } }

function triggerRecenterToGpsHardwareAction(event) {
    if (event) event.stopPropagation();
    // UX-A-02 (batch 38): first use on a phone that was never asked → one-line why first
    if (window.s2gLocationNeedsAsk && window.s2gLocationNeedsAsk()) { window.s2gLocationGate(() => triggerRecenterToGpsHardwareAction()); return; }

    const compassBtn  = document.getElementById('hardwareCompassRecenterButtonNode');
    const compassIcon = document.getElementById('innerCompassEmojiSpinnerSpan');
    const modal       = document.getElementById('gpsInstructionsOverlayModal');
    const isModalOpen = modal && !modal.classList.contains('hidden');

    // ── 1. Button press animation (always, every tap) ─────────────────────────
    if (compassBtn) {
        compassBtn.classList.remove('recenter-button-press');
        void compassBtn.offsetWidth;
        compassBtn.classList.add('recenter-button-press');
        setTimeout(() => compassBtn.classList.remove('recenter-button-press'), 420);
    }

    // ── State D: Error modal is open — attempt recovery poll ─────────────────
    if (isModalOpen) {
        _pollGpsForModalRecovery();
        return;
    }

    // ── State C: GPS known denied — show correct modal, no map changes ────────
    // UX-B-38 (batch 16): the dialog opens once per session; after that a press moves the map to the trip city
    // and a snackbar offers "How to turn it on" (re-opens the steps). Before: the same dialog on every press.
    if (!navigator.geolocation || gpsLastKnownDenied) {
        updateGpsHudStatus('off', 'GPS Off');
        if (_gpsBlockedModalShown) { _s2gShowFallback('Location off ·', { action: 'how' }); return; }   // UX-A-27 (batch 60): was "Location is off."
        _showGpsErrorModal('permission_denied');
        syncCameraLockVisualUIState();
        _compassAnnounce('Location is off. Allow it in your browser settings.');   // UX-B-09
        return;
    }

    // Snapshot lock state BEFORE the snap mutates isCameraLocked below
    const wasAlreadyCentered = isCameraLocked;

    // ── 2. Already looking at yourself? Don't move the map — just say "you're here".
    const alreadyHere = _isMapAlreadyOnUser();
    if (alreadyHere) {
        isCameraLocked = true;
        syncCameraLockVisualUIState();
        _playYouAreHerePulse();
    }

    // ── 2b. Instant snap to cached coords (synchronous, zero hardware latency) ──
    // No GPS wait, no debounce — this block always runs when coords are available.
    if (!alreadyHere && cachedUserCoords && leafletMapInstance) {
        leafletMapInstance.setView([cachedUserCoords.lat, cachedUserCoords.lon], 18);
        isCameraLocked = true;
        syncCameraLockVisualUIState();

        if (userPositionPulseCircle) {
            userPositionPulseCircle.setLatLng([cachedUserCoords.lat, cachedUserCoords.lon]);
        } else {
            userPositionPulseCircle = L.circleMarker([cachedUserCoords.lat, cachedUserCoords.lon], {
                radius: 8, fillColor: '#3b82f6', fillOpacity: 0.8, color: '#ffffff', weight: 2
            }).addTo(leafletMapInstance);
        }
    }

    // UX-B-09 (batch 8): the 360° spin on every press is gone (it also played when nothing moved, against
    // the "You're here" pulse). The press scale above stays; the state change itself is the feedback.
    if (!alreadyHere && cachedUserCoords && leafletMapInstance) {
        _compassAnnounce(_s2gCenteredMsg());
        // UX-B-09 (batch 53): a rough fix says so on screen, not only to VoiceOver
        if (_s2gIsApprox() && typeof window.v6Notify === 'function') window.v6Notify('info', _s2gCenteredMsg(), { ms: 3500 });
        s2gHaptic('light');   // UX-B-23 (batch 27): light tick on recenter (extra to the live text + camera move)
    } else if (!cachedUserCoords) {
        // No fix yet: lock the camera so the first fix centres the map, and say we are looking.
        isCameraLocked = true;
        _compassAwaitingFix = true;
        _compassAnnounce('Finding your location…');
        // UX-B-38 (batch 16, 21 Dec 2026): say it on screen too (was screen-reader only), and if no fix arrives in
        // 15 s show the trip city instead of leaving the map where it was ("Try again" asks once more).
        if (typeof window.v6Notify === 'function') window.v6Notify('info', 'Finding your location…', { ms: 15000 });
        _cmpClearFallbackTimer();
        _cmpFallbackTimer = setTimeout(() => {
            _cmpFallbackTimer = null;
            if (_compassAwaitingFix && !cachedUserCoords) _s2gShowFallback('Can\u2019t find you yet.');
        }, 15000);
    }

    // ── 3. Background GPS refresh ─────────────────────────────────────────────
    if (liveGpsWatchId !== null && navigator.geolocation) {
        // Stream is running — fire a silent getCurrentPosition to fine-tune.
        // Only pans the map if the user has physically moved more than ~5 m
        // (0.00005° ≈ 5.5 m) to filter GPS noise and prevent jarring micro-snaps.
        const snapLat = cachedUserCoords ? cachedUserCoords.lat : null;
        const snapLon = cachedUserCoords ? cachedUserCoords.lon : null;
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                const freshLat = pos.coords.latitude;
                const freshLon = pos.coords.longitude;

                userLat             = freshLat;
                userLon             = freshLon;
                cachedUserCoords    = { lat: freshLat, lon: freshLon };
                gpsStatusCachedBool = true;
                lastGpsSuccessTime  = Date.now();
                localStorage.setItem('compass_user_live_lat', freshLat);
                localStorage.setItem('compass_user_live_lng', freshLon);
                localStorage.setItem('compass_user_live_ts',  Date.now());

                const moved = snapLat !== null && (
                    Math.abs(freshLat - snapLat) > 0.00005 ||
                    Math.abs(freshLon - snapLon) > 0.00005
                );
                if (moved) {
                    if (userPositionPulseCircle) userPositionPulseCircle.setLatLng([freshLat, freshLon]);
                    if (userAccuracyRadiusCircle) {
                        userAccuracyRadiusCircle.setLatLng([freshLat, freshLon])
                                                .setRadius(pos.coords.accuracy || 0);
                    }
                    _s2gNoteAccuracy(pos.coords.accuracy || 0);   // UX-B-09 (batch 53)
                    if (leafletMapInstance && isCameraLocked) {
                        leafletMapInstance.panTo([freshLat, freshLon], { animate: true, duration: 0.5 });
                    }
                }
            },
            () => { /* silent — cached snap coords are still valid */ },
            { enableHighAccuracy: true, timeout: 8000, maximumAge: 10000 }
        );
    } else if (!_gpsSyncingInProgress) {
        // Stream is not running and nothing is syncing — start it.
        // Debounce only applies here: the snap above always ran regardless.
        startLiveHardwareGPSTracking();
    }
    syncCameraLockVisualUIState();   // UX-B-09: show "finding" ring / following state at once
    // If _gpsSyncingInProgress: a stream is already starting (e.g. from app load
    // or GPS badge tap). Its success callback will update the marker shortly.
    // The cached snap already gave the user zero-latency visual feedback.
}

// UX-B-09 (batch 8, 18 Dec 2026): three states, three shapes, plus name / pressed / busy for screen readers.
// Before: "following" and "GPS off" had identical classes; only free-explore added a pink pulse; no aria-pressed.
// Now:  following = filled violet arrow on a tinted button (aria-pressed=true)
//       free      = outline arrow (GPS live, map moved away)
//       off       = arrow with a slash (blocked, unsupported, or no location yet)
//       + a spinning ring while we are waiting for a fix ("Finding your location…").
const _CMP_BASE = "w-12 h-12 bg-slate-900/95 border border-slate-800 rounded-full shadow-2xl flex items-center justify-center text-slate-300 active:bg-slate-800 transition-all duration-300 select-none overflow-hidden relative text-[19px] v6-cmp";
function _compassState() {
    const blocked = !navigator.geolocation || gpsLastKnownDenied;
    const finding = !blocked && !gpsStatusCachedBool &&
        (_gpsSyncingInProgress || (typeof _gpsQuietRetryTimer !== 'undefined' && _gpsQuietRetryTimer !== null));
    let mode;
    if (blocked) mode = 'off';
    else if (isCameraLocked && (cachedUserCoords || finding)) mode = 'following';
    else if (liveGpsWatchId !== null && gpsStatusCachedBool) mode = 'free';
    else mode = 'off';
    const approx = !blocked && !finding && mode !== 'off' && _s2gIsApprox();   // UX-B-09 (batch 53)
    return { mode, finding, blocked, approx };
}

// ═══ UX-B-09 (batch 53, 24 Dec 2026): "approximate" location state ═══════════════════════════════
// Before: a 5 km Wi-Fi / IP fix showed the same "following" arrow as a 5 m GPS fix, and the accuracy circle was
// a faint fill with no edge. Now: accuracy > 500 m → the compass gets a dotted ring + "≈" badge (shape, not
// colour), its name and every press say "Approximate location (± 1.2 km)", and the accuracy circle gets a
// dashed edge so the area is visible on the map.
let _s2gLocAccuracy = 0;
const _S2G_APPROX_M = 500;
function _s2gIsApprox() { return !!cachedUserCoords && _s2gLocAccuracy > _S2G_APPROX_M; }
function _s2gApproxText() { return `Approximate location (± ${s2gFmtDistance(_s2gLocAccuracy).replace(/\u00a0/g, ' ')})`; }
function _s2gCenteredMsg() { return _s2gIsApprox() ? _s2gApproxText() : 'Centered on you'; }
function _s2gNoteAccuracy(acc) {
    _s2gLocAccuracy = Number(acc) || 0;
    const ap = _s2gLocAccuracy > _S2G_APPROX_M;
    try {
        if (userAccuracyRadiusCircle) userAccuracyRadiusCircle.setStyle(ap
            ? { stroke: true, color: '#93c5fd', weight: 1.5, opacity: 0.9, dashArray: '5 5', fillOpacity: 0.16 }
            : { stroke: false, fillOpacity: 0.12 });
    } catch (_) {}
    syncCameraLockVisualUIState();
}
window._s2gNoteAccuracy = _s2gNoteAccuracy;   // for tests / other modules

function syncCameraLockVisualUIState() {
    const compassBtn = document.getElementById('hardwareCompassRecenterButtonNode');
    if (!compassBtn) return;

    // Snapshot animation classes that are mid-flight so className reset doesn't
    // cancel or restart them — they expire on their own via setTimeout cleanup
    const liveAnimClasses = ['thematic-pink-glow', 'recenter-button-press']
        .filter(cls => compassBtn.classList.contains(cls));

    const st = _compassState();
    compassBtn.className = _CMP_BASE + ' is-' + st.mode + (st.finding ? ' is-finding' : '') + (st.approx ? ' is-approx' : '');
    if (st.mode === 'free') compassBtn.classList.add('compass-explore-glow');
    compassBtn.dataset.state = st.mode;
    compassBtn.setAttribute('aria-pressed', st.mode === 'following' ? 'true' : 'false');
    compassBtn.setAttribute('aria-busy', st.finding ? 'true' : 'false');
    compassBtn.setAttribute('aria-label',
        st.blocked                 ? 'Location is off. Center on my location'
      : st.finding                 ? 'Finding your location'
      : st.approx                  ? _s2gApproxText() + (st.mode === 'following' ? '. Following' : '. Center on my location')   // UX-B-09 (batch 53)
      : st.mode === 'following'    ? 'Following your location'
      :                              'Center on my location');
    if (st.approx) compassBtn.title = _s2gApproxText(); else compassBtn.removeAttribute('title');

    // Restore mid-flight animation classes
    liveAnimClasses.forEach(cls => compassBtn.classList.add(cls));
}

// UX-B-09: every compass press answers in words (polite live region, shared with "You're already at your location").
function _compassAnnounce(msg) {
    let live = document.getElementById('v6HereLive');
    if (!live) { live = document.createElement('div'); live.id = 'v6HereLive'; live.className = 'sr-only'; live.setAttribute('aria-live', 'polite'); document.body.appendChild(live); }
    live.textContent = ''; setTimeout(() => { live.textContent = msg; }, 50);
}
let _compassAwaitingFix = false;

function snapMapViewportToSelectedCityBounds(event) {
    if(event) event.stopPropagation();
    if(typeof killLiveSpeechBubbleHUDState === 'function') killLiveSpeechBubbleHUDState();
    
    const deck = document.getElementById('mapLayerStyleDropdownDeck');
    if (deck) deck.classList.add('hidden');

    const magnifyingButton = document.getElementById('shortcutMagnifyingButton');

    if (!leafletMapInstance || travelSpots.length === 0) return;

    // ── Itinerary day filter active → zoom to day pins at level 15 ───────────
    // Takes priority over the normal city-fit path so the button always focuses
    // on what the user is actually looking at when a day filter is applied.
    if (typeof activeItineraryFilter !== 'undefined' && activeItineraryFilter) {
        if (magnifyingButton) {
            magnifyingButton.classList.remove('thematic-pink-glow', 'lens-zoom-animation');
            void magnifyingButton.offsetWidth;
            magnifyingButton.classList.add('lens-zoom-animation');
        }
        const _itin = (typeof savedItineraries !== 'undefined')
            ? savedItineraries.find(i => i.id === activeItineraryFilter.itineraryId) : null;
        const _day  = _itin ? _itin.days[activeItineraryFilter.dayIndex] : null;
        if (_day?.timeline?.length) {
            const _rowIds     = new Set(_day.timeline.map(s => String(s.rowid)));
            const _itinSpots  = travelSpots.filter(s =>
                _rowIds.has(String(s.rowid)) && _resolveSpotCoords(s) !== null
            );
            if (_itinSpots.length > 0) {
                isCameraLocked = false;
                syncCameraLockVisualUIState();
                if (_itinSpots.length === 1) {
                    const _c = _resolveSpotCoords(_itinSpots[0]);
                    leafletMapInstance.setView([_c.lat, _c.lon], 15, { animate: true });
                } else {
                    const _b = L.latLngBounds();
                    _itinSpots.forEach(s => { const _c = _resolveSpotCoords(s); if (_c) _b.extend([_c.lat, _c.lon]); });
                    leafletMapInstance.fitBounds(_b, { padding: [50, 50], maxZoom: 15, animate: true, duration: 0.6 });
                }
                return;
            }
        }
        // Day exists but has no mappable spots — surface a helpful bubble
        if (typeof triggerCuteSpeechBubbleHUD === 'function')
            triggerCuteSpeechBubbleHUD('No spots on the map for this day', magnifyingButton, event);
        return;
    }

    if (checkedCitiesStateArray.length === 0) {
        if(magnifyingButton) {
            magnifyingButton.classList.remove('thematic-pink-glow');
            void magnifyingButton.offsetWidth; 
            magnifyingButton.classList.add('thematic-pink-glow');
        }
        if(typeof triggerCuteSpeechBubbleHUD === 'function') triggerCuteSpeechBubbleHUD("Pick a city first", magnifyingButton, event);
        return;
    }

    // Include spots that have real coords OR a cached city-centre fallback.
    let activeCityPins = travelSpots.filter(spot =>
        checkedCitiesStateArray.includes(spot.city) && _resolveSpotCoords(spot) !== null
    );

    if (activeCityPins.length === 0) {
        if(magnifyingButton) {
            magnifyingButton.classList.remove('thematic-pink-glow');
            void magnifyingButton.offsetWidth;
            magnifyingButton.classList.add('thematic-pink-glow');
        }
        if(typeof triggerCuteSpeechBubbleHUD === 'function') triggerCuteSpeechBubbleHUD("No spots on the map for this city", magnifyingButton, event);
        return;
    }

    // If the starred filter is active, the map only renders starred pins.
    // Fitting bounds to all city pins would be misleading — snap only to
    // the visible starred subset.  If none exist in the selected city,
    // show a contextual bubble instead of silently doing nothing.
    const _starredPriorities = ['high', '🔥', 'must do', 'starred'];
    const _isStarredFilterOn = typeof showStarredOnly !== 'undefined' && showStarredOnly;
    if (_isStarredFilterOn) {
        const starredCityPins = activeCityPins.filter(s =>
            _starredPriorities.includes((s.priority || '').toLowerCase())
        );
        if (starredCityPins.length === 0) {
            if (magnifyingButton) {
                magnifyingButton.classList.remove('thematic-pink-glow');
                void magnifyingButton.offsetWidth;
                magnifyingButton.classList.add('thematic-pink-glow');
            }
            if (typeof triggerCuteSpeechBubbleHUD === 'function') {
                const _cityName = checkedCitiesStateArray.length === 1
                    ? checkedCitiesStateArray[0]
                    : 'this city';
                triggerCuteSpeechBubbleHUD(
                    `No starred spots in ${_cityName}. Turn off Starred to see all.`,
                    magnifyingButton, event
                );
            }
            return;
        }
        // Replace the pin set so bounds-fitting only covers what's visible on map.
        activeCityPins = starredCityPins;
    }

    let targetBounds = L.latLngBounds();
    activeCityPins.forEach(spot => {
        const _c = _resolveSpotCoords(spot);
        if (_c) targetBounds.extend([_c.lat, _c.lon]);
    });

    // ── Already-fitted check ──────────────────────────────────────────────────
    // Detect "user tapped again while already at the city view" so we can pulse
    // pink instead of silently re-running fitBounds with no visible change.
    //
    // Strategy: compare current zoom to the zoom fitBounds would choose for the
    // same target.  An area-ratio check fails for tightly-clustered pins because
    // padding dominates and the viewport can be 8–10× wider than the cluster —
    // the ratio is always "too big" and wasAlreadyFitted is never set.
    //
    // A ±1.5 zoom tolerance handles Leaflet's integer snap, device-pixel-ratio
    // rounding, and slight user pan/zoom without re-triggering after a city-
    // filter change (which would leave the map at a much lower zoom).
    let wasAlreadyFitted = false;
    const _tbIsPoint = (targetBounds.getNorth() === targetBounds.getSouth() &&
                        targetBounds.getEast()  === targetBounds.getWest());

    if (leafletMapInstance.getBounds().contains(targetBounds)) {
        if (activeCityPins.length === 1 || _tbIsPoint) {
            // Single location: fitted = zoomed in ≥ 16 and centre within ~250 m
            const _c0 = _resolveSpotCoords(activeCityPins[0]);
            if (_c0) {
                const _dist = leafletMapInstance.distance(
                    leafletMapInstance.getCenter(), L.latLng(_c0.lat, _c0.lon)
                );
                wasAlreadyFitted = leafletMapInstance.getZoom() >= 16 && _dist < 250;
            }
        } else {
            // Multiple locations: compare current zoom to the zoom fitBounds
            // would use.  fitBounds passes paddingTL+paddingBR = [100,100] to
            // getBoundsZoom internally, so we mirror that here.
            const _expectedZoom = leafletMapInstance.getBoundsZoom(
                targetBounds, false, L.point(100, 100)
            );
            wasAlreadyFitted = Math.abs(leafletMapInstance.getZoom() - _expectedZoom) <= 1.5;
        }
    }

    if (wasAlreadyFitted) {
        // Already at the city view — pulse pink to signal "you're already here"
        if (magnifyingButton) {
            magnifyingButton.classList.remove('thematic-pink-glow', 'lens-zoom-animation');
            void magnifyingButton.offsetWidth;
            magnifyingButton.classList.add('thematic-pink-glow');
        }
        return;
    }

    // Not yet fitted — zoom/fit to the pins
    if (magnifyingButton) {
        magnifyingButton.classList.remove('thematic-pink-glow', 'lens-zoom-animation');
        void magnifyingButton.offsetWidth;
        magnifyingButton.classList.add('lens-zoom-animation');
    }

    isCameraLocked = false;
    syncCameraLockVisualUIState();

    if (activeCityPins.length === 1) {
        const _c0 = _resolveSpotCoords(activeCityPins[0]);
        leafletMapInstance.setView([_c0.lat, _c0.lon], 18, { animate: true });
    } else {
        leafletMapInstance.fitBounds(targetBounds, {
            padding: [50, 50],
            animate: true,
            duration: 0.6
        });
    }
}

/**
 * Auto-pan and zoom the map to the spots belonging to the currently active
 * itinerary day filter.  Called automatically after applyItineraryDayFilter
 * and after the Type Filter dropdown is closed while a day filter is active.
 *
 * Behaviour mirrors the city magnifying-glass focus function:
 *  - Single spot → setView at zoom 16
 *  - Multiple spots → fitBounds with 50 px padding
 *  - Spots without coordinates are skipped silently
 *  - If zero valid spots exist, the function exits without touching the camera
 */
function autoFitMapToItineraryDaySpots() {
    if (!leafletMapInstance) return;
    // Don't auto-pan/zoom while the detail tray is open — it would reset the
    // user's zoom and create visible jitter behind the open tray.
    if (_mapDetailTrayVisible) return;
    if (typeof activeItineraryFilter === 'undefined' || !activeItineraryFilter) return;
    if (typeof savedItineraries === 'undefined') return;

    const itin = savedItineraries.find(i => i.id === activeItineraryFilter.itineraryId);
    if (!itin) return;
    const day = itin.days[activeItineraryFilter.dayIndex];
    if (!day?.timeline?.length) return;

    const dayRowIds = new Set(day.timeline.map(s => String(s.rowid)));
    const validSpots = (typeof travelSpots !== 'undefined' ? travelSpots : []).filter(spot => {
        if (!dayRowIds.has(String(spot.rowid))) return false;
        return _resolveSpotCoords(spot) !== null;
    });

    if (validSpots.length === 0) return;

    isCameraLocked = false;
    syncCameraLockVisualUIState();

    if (validSpots.length === 1) {
        const _c = _resolveSpotCoords(validSpots[0]);
        leafletMapInstance.setView([_c.lat, _c.lon], 16, { animate: true });
    } else {
        const bounds = L.latLngBounds();
        validSpots.forEach(s => {
            const _c = _resolveSpotCoords(s);
            if (_c) bounds.extend([_c.lat, _c.lon]);
        });
        leafletMapInstance.fitBounds(bounds, { padding: [50, 50], animate: true, duration: 0.6 });
    }
}

/**
 * Nearest-neighbour TSP heuristic for the itinerary path line.
 * Starts from the first timeline entry and greedily visits the closest
 * unvisited pin each step.  Works well for the small pin counts (~5-15)
 * typical of a single itinerary day.
 *
 * @param  {{ lat:number, lng:number }[]} pts  — ordered timeline coordinates
 * @returns {{ lat:number, lng:number }[]}      — reordered for shortest route
 */
function _itinNearestNeighborPath(pts) {
    if (pts.length <= 2) return pts;
    const visited = new Array(pts.length).fill(false);
    const result  = [pts[0]];
    visited[0]    = true;
    for (let step = 1; step < pts.length; step++) {
        const last = result[result.length - 1];
        let bestIdx = -1, bestD2 = Infinity;
        for (let j = 0; j < pts.length; j++) {
            if (visited[j]) continue;
            const dlat = pts[j].lat - last.lat;
            const dlng = pts[j].lng - last.lng;
            const d2   = dlat * dlat + dlng * dlng;
            if (d2 < bestD2) { bestD2 = d2; bestIdx = j; }
        }
        result.push(pts[bestIdx]);
        visited[bestIdx] = true;
    }
    return result;
}

function plotDynamicMarkersOnCanvasMap() {
    if(!mapMarkersLayerGroup || !leafletMapInstance) return;
    // UX-B-10 (batch 53, 24 Dec 2026): keep keyboard focus on the same pin across a re-render.
    // Before: every pan/zoom (incl. Leaflet's own autoPanOnFocus when Tab reaches an edge pin) rebuilt the markers
    // and focus fell to <body>. Now: remember the focused pin's row id and re-focus that pin after the rebuild.
    let _s2gFocusRow = null;
    try {
        const ae = document.activeElement;
        if (ae && ae.classList && ae.classList.contains('v6-pin'))
            for (const [rid, mk] of _s2gMarkerByRow) { if (mk.getElement && mk.getElement() === ae) { _s2gFocusRow = rid; break; } }
    } catch (_) {}
    mapMarkersLayerGroup.clearLayers();
    _s2gMarkerByRow.clear();
    if (_s2gFocusRow != null) setTimeout(() => {
        const mk = _s2gMarkerByRow.get(_s2gFocusRow), el = mk && mk.getElement && mk.getElement();
        if (el && document.activeElement !== el) { try { el.focus({ preventScroll: true }); } catch (_) {} }
    }, 0);
    if (typeof v6RefreshSpotsPill === 'function') v6RefreshSpotsPill();   // batch 7: empty-filter pill (debounced)

    if(typeof getFilteredDatasetRows !== 'function') return;
    const dataset = getFilteredDatasetRows();
    const currentZoom = leafletMapInstance.getZoom();

    // Fire-and-forget: geocode cities for spots with missing coords.
    // Re-renders automatically when fetches complete.
    prefetchMissingCityCenters();

    let overlapPixelRadiusThreshold = 28;
    if (currentZoom >= 14 && currentZoom <= 15) {
        overlapPixelRadiusThreshold = 14;
    } else if (currentZoom >= 16) {
        overlapPixelRadiusThreshold = 6;
    }

    let structuredClustersArray = [];
    // UX batch 6: spots without their own coordinates are not drawn as pins at the city centre
    // (22 of them stacked on one point looked like a real cluster). One labelled bubble per city
    // instead; tapping it opens the list with "Add location".
    const _approxGroups = new Map();   // city key → { lat, lon, city, spots[] }

    dataset.forEach(spot => {
        const _coords = _resolveSpotCoords(spot);
        if (!_coords) return;
        if (!_s2gHasRealCoords(spot)) {
            const key = (spot.city || '').trim().toLowerCase() || '?';
            if (!_approxGroups.has(key)) _approxGroups.set(key, { lat: _coords.lat, lon: _coords.lon, city: (spot.city || '').trim(), spots: [] });
            _approxGroups.get(key).spots.push(spot);
            return;
        }

        const latLngObj = L.latLng(_coords.lat, _coords.lon);
        const screenPoint = leafletMapInstance.latLngToLayerPoint(latLngObj);
        
        let assignedToCluster = false;
        
        for (let i = 0; i < structuredClustersArray.length; i++) {
            let cluster = structuredClustersArray[i];
            const isCoordinatesExactMatch = (cluster.leadLatLng.lat === latLngObj.lat && cluster.leadLatLng.lng === latLngObj.lng);
            
            let dx = screenPoint.x - cluster.centerPx.x;
            let dy = screenPoint.y - cluster.centerPx.y;
            let pixelDistance = Math.sqrt(dx * dx + dy * dy);
            
            if (isCoordinatesExactMatch || (pixelDistance <= overlapPixelRadiusThreshold)) {
                cluster.spots.push(spot);
                assignedToCluster = true;
                break;
            }
        }
        
        if (!assignedToCluster) {
            structuredClustersArray.push({
                centerPx: screenPoint,
                leadLatLng: latLngObj,
                spots: [spot]
            });
        }
    });

    // ── Itinerary day overlay — badge map ────────────────────────────────────
    // _itinBadgeMap: rowid → { num, isDone }  (used by renderSingleMarkerElement)
    // _itinPathPts:  rowid → [lat, lng] | null (filled during cluster rendering
    //                so the path anchors to the EXACT position each marker renders
    //                at, including fan-out offsets and cluster-centre fallbacks)
    // _itinTimeline: ordered timeline array kept for drawing the path afterwards
    const _itinBadgeMap = new Map();
    const _itinPathPts  = new Map(); // rowid → [lat, lng] once rendered
    let   _itinTimeline = [];

    if (typeof activeItineraryFilter !== 'undefined' && activeItineraryFilter) {
        const _itins = (typeof savedItineraries !== 'undefined') ? savedItineraries : [];
        const _itin  = _itins.find(i => i.id === activeItineraryFilter.itineraryId);
        const _day   = _itin?.days?.[activeItineraryFilter.dayIndex];
        _itinTimeline = _day?.timeline || [];

        // Build badge map — check both itinerary isDone flag AND travelSpots.status
        // so a "Mark Done" tap on the tray is reflected without a full itin re-save.
        const _tsr = (typeof travelSpots !== 'undefined') ? travelSpots : [];
        _itinTimeline.forEach((s, idx) => {
            const _ts   = _tsr.find(ts => String(ts.rowid) === String(s.rowid));
            const _done = !!s.isDone || ((_ts?.status || '').toLowerCase().trim() === 'done');
            _itinBadgeMap.set(String(s.rowid), { num: idx + 1, isDone: _done });
            _itinPathPts.set(String(s.rowid), null); // placeholder; filled below
        });
    }
    // ── End badge map setup ───────────────────────────────────────────────────

    _s2gPinList = [];   // UX-B-34 (batch 27): pins drawn in this pass, for the name labels
    structuredClustersArray.forEach(cluster => {
        const clusterSize = cluster.spots.length;

        if (clusterSize === 1) {
            const _spot = cluster.spots[0];
            renderSingleMarkerElement(_spot, 0, 0,
                _itinBadgeMap.get(String(_spot.rowid)) || null);
            // Record the exact rendered position for the path
            if (_itinPathPts.has(String(_spot.rowid))) {
                const _c = _resolveSpotCoords(_spot);
                if (_c) _itinPathPts.set(String(_spot.rowid), [_c.lat, _c.lon]);
            }
        } else {
            if (currentZoom >= 15) {
                // UX-B-10 (batch 27, 23 Dec 2026): fan-out in screen pixels. Before: fixed 0.00018°/0.00022° offsets
                // = 4–10 px at zoom 15–16, so 30 px pins still sat on top of each other. Now: a ring whose radius
                // keeps ≥ 44 px between neighbouring pin centres at any zoom (r = 22 / sin(π/n), min 30 px), with a
                // thin leader line from the shared point to each pin so the group reads as one place.
                const _ringR = Math.max(30, 22 / Math.sin(Math.PI / clusterSize)) + 1;
                const _ctr   = cluster.centerPx;
                const _lead  = cluster.leadLatLng;
                cluster.spots.forEach((spot, index) => {
                    const angle     = (index / clusterSize) * Math.PI * 2 - Math.PI / 2;
                    const _base     = _resolveSpotCoords(spot);
                    const _to       = leafletMapInstance.layerPointToLatLng(L.point(_ctr.x + Math.cos(angle) * _ringR, _ctr.y + Math.sin(angle) * _ringR));
                    const latOffset = _base ? _to.lat - _base.lat : 0;
                    const lonOffset = _base ? _to.lng - _base.lon : 0;
                    L.polyline([[_lead.lat, _lead.lng], [_to.lat, _to.lng]], { color: '#94a3b8', weight: 1.5, opacity: 0.75, interactive: false }).addTo(mapMarkersLayerGroup);
                    renderSingleMarkerElement(spot, latOffset, lonOffset,
                        _itinBadgeMap.get(String(spot.rowid)) || null);
                    // Record the fanned-out position so the path ends where the pin is
                    if (_itinPathPts.has(String(spot.rowid))) {
                        const _c = _resolveSpotCoords(spot);
                        if (_c) _itinPathPts.set(String(spot.rowid), [_c.lat + latOffset, _c.lon + lonOffset]);
                    }
                });
            } else {
                // Spots collapsed into a cluster marker — use cluster centre for path
                cluster.spots.forEach(spot => {
                    if (_itinPathPts.has(String(spot.rowid))) {
                        _itinPathPts.set(String(spot.rowid),
                            [cluster.leadLatLng.lat, cluster.leadLatLng.lng]);
                    }
                });
                // UX-B-10 (batch 27): 44 px box (was 40) around the 36 px disc; number 12 → 14 px (style.css)
                const clusterHTML = `<div class="cluster-map-cube">${clusterSize}</div>`;
                const clusterIcon = L.divIcon({ html: clusterHTML, className: '', iconSize: [44, 44], iconAnchor: [22, 22] });
                const clusterMarker = L.marker([cluster.leadLatLng.lat, cluster.leadLatLng.lng], { icon: clusterIcon });
                // UX-B-27 (batch 15, 21 Dec 2026): a cluster tap shows its members.
                // Before: setView(lead point, zoom + 2) — it zoomed to one member, not all, and spots sharing one
                // address never separated. Now: members spread over more than ~15 m → fit them all on screen
                // (max zoom 17, where pins fan out); members on one spot, or the map already at max zoom →
                // open the spots list with just those members ("3 spots here").
                const _members = cluster.spots.map(s => _resolveSpotCoords(s)).filter(Boolean);
                const _mBounds = L.latLngBounds(_members.map(c => [c.lat, c.lon]));
                const _spanM   = leafletMapInstance.distance(_mBounds.getSouthWest(), _mBounds.getNorthEast());
                const _oneSpot = _spanM < 15;
                clusterMarker.on('click', (e) => {
                    L.DomEvent.stopPropagation(e);
                    const map = leafletMapInstance;
                    const atMax = map.getZoom() >= map.getMaxZoom();
                    if ((_oneSpot || atMax) && typeof window.v6OpenSpotsList === 'function') {
                        window.v6OpenSpotsList(cluster.spots, `${clusterSize} spots here`);
                        return;
                    }
                    map.stop();   // a rapid second tap cancels the first camera move (MI-61)
                    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                    try { isCameraLocked = false; if (typeof syncCameraLockVisualUIState === 'function') syncCameraLockVisualUIState(); } catch (_) {}
                    map.fitBounds(_mBounds, { paddingTopLeft: [64, 150], paddingBottomRight: [64, 170], maxZoom: 17, animate: !reduce });
                });
                mapMarkersLayerGroup.addLayer(clusterMarker);
                const _cEl = clusterMarker.getElement && clusterMarker.getElement();
                if (_cEl) _cEl.setAttribute('aria-label', _oneSpot
                    ? `${clusterSize} spots at the same place. Opens a list`
                    : `${clusterSize} spots. Zooms in to show them`);
            }
        }
    });

    // ── Batch 6: one "no exact location" bubble per city ─────────────────────
    _approxGroups.forEach(g => {
        const n = g.spots.length;
        const cityTxt = g.city || 'Unknown city';
        const html = `<div class="v6-approx-bubble"><span class="v6-approx-bubble-n">${n}</span>` +
                     `<span class="v6-approx-bubble-t">${n === 1 ? 'spot' : 'spots'} · no exact location</span></div>`;
        const icon = L.divIcon({ html, className: 'v6-approx-bubble-wrap', iconSize: null, iconAnchor: [0, 0] });
        const mk = L.marker([g.lat, g.lon], { icon, zIndexOffset: 500, keyboard: true,
            title: `${n} ${n === 1 ? 'spot' : 'spots'} in ${cityTxt} without an exact location` });
        mk.on('click', (e) => { L.DomEvent.stopPropagation(e); s2gOpenApproxSheet(g.city, g.spots); });
        mk.on('add', () => { const el = mk.getElement(); if (el) { el.setAttribute('role', 'button'); el.setAttribute('aria-label', mk.options.title + '. Open list'); } });
        mapMarkersLayerGroup.addLayer(mk);
    });

    _s2gLabelPins(currentZoom);   // UX-B-34 (batch 27)

    // ── Draw itinerary path (after markers so coord collection is complete) ───
    // Single polyline in timeline order → one continuous dash rhythm, no
    // inter-segment gaps.  Anchored to actual rendered positions (incl. fan-out).
    if (_itinTimeline.length >= 2) {
        const _pathCoords = [];
        _itinTimeline.forEach(s => {
            const pt = _itinPathPts.get(String(s.rowid));
            if (pt) _pathCoords.push(pt);
        });
        if (_pathCoords.length >= 2) {
            L.polyline(_pathCoords, {
                color:     '#8b7cf6',   // UX-B-24 (batch 49): itinerary = violet accent (was fuchsia #c026d3, pink→violet midpoint)
                weight:    2.5,
                opacity:   0.75,
                dashArray: '6, 8',
                lineCap:   'round',
                lineJoin:  'round'
            }).addTo(mapMarkersLayerGroup);
        }
    }
    // ── End itinerary path ────────────────────────────────────────────────────
}

function renderSingleMarkerElement(spot, latOffset, lonOffset, itinBadge = null) {
    const isStarred = ['high', '🔥', 'must do', 'starred'].includes((spot.priority || "").toLowerCase());
    const isDone = (spot.status || "").toLowerCase().trim() === 'done';

    let categoryIconClass = "fa-location-dot text-slate-400";
    const catStr = (spot.category || "").toLowerCase();
    if(catStr.includes("photo")) categoryIconClass = "fa-camera-retro text-pink-500";
    else if(catStr.includes("food")) categoryIconClass = "fa-utensils text-orange-500";
    else if(catStr.includes("viewpoint")) categoryIconClass = "fa-binoculars text-sky-500";
    else if(catStr.includes("landmark")) categoryIconClass = "fa-landmark text-yellow-500";
    else if(catStr.includes("nature")) categoryIconClass = "fa-leaf text-emerald-500";
    else if(catStr.includes("culture")) categoryIconClass = "fa-landmark text-violet-500";
    else if(catStr.includes("shopping") || catStr.includes("shop")) categoryIconClass = "fa-bag-shopping text-rose-500";
    else if(catStr.includes("activity")) categoryIconClass = "fa-person-running text-amber-500";
    else if(catStr.includes("relax")) categoryIconClass = "fa-spa text-teal-500";
    else if(catStr.includes("nightlife") || catStr.includes("bar") || catStr.includes("drink")) categoryIconClass = "fa-martini-glass text-indigo-500";

    let baseThemeClasses = "";
    if (currentMapStyleKey === 'dark') {
        baseThemeClasses = "bg-slate-900 border-slate-700 shadow-lg shadow-black/60";
    } else if (currentMapStyleKey === 'light') {
        baseThemeClasses = "bg-white border-slate-200 shadow-lg shadow-slate-300/60";
    } else if (currentMapStyleKey === 'terrain') {
        baseThemeClasses = "bg-slate-50 border-slate-300 shadow-md shadow-slate-400/50";
    } else if (currentMapStyleKey === 'satellite') {
        baseThemeClasses = "bg-slate-950/70 border-white/20 shadow-lg shadow-black/80 backdrop-blur-md";
    }

    let stateClasses = "";
    if (isStarred) {
        if (currentMapStyleKey === 'light' || currentMapStyleKey === 'terrain') {
            stateClasses = "!border-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.5)] ring-2 ring-amber-400/30";
        } else {
            stateClasses = "!border-amber-500 shadow-[0_0_12px_rgba(245,158,11,0.7)]";
        }
    }
    // UX-B-14 (batch 26, 23 Dec 2026): Before: a visited pin was 40 % opacity + grayscale (hard to find).
    // Now: 70 % opacity in full colour plus a green ✓ badge (shape cue, not colour alone).
    if (isDone) {
        stateClasses += " is-visited";
    }

    // Build optional itinerary order badge (number or green check for done spots)
    let _badgeHTML = '';
    if (itinBadge) {
        if (itinBadge.isDone) {
            _badgeHTML = `<div class="itin-map-badge itin-map-badge-done"><i class="fa-solid fa-check" style="font-size:6px;"></i></div>`;
        } else {
            _badgeHTML = `<div class="itin-map-badge">${itinBadge.num}</div>`;
        }
    }
    // UX-B-11 (18 Dec 2026): spots placed at their city centre (no coordinates saved) look different —
    // dashed hollow pin + "~" badge — instead of looking exactly located.
    const _approx = !_s2gHasRealCoords(spot);
    // UX-B-10 (batch 27, 23 Dec 2026): Before: 30 px cube in a 36 px box, no role or spoken name beyond `title`.
    // Now: 32 px cube centred in a 44 px hit box; role="button", keyboard focus (Enter opens the card) and an
    // aria-label "Name, category, starred, visited". The title (tooltip) stays the name.
    const iconHTML = `<div class="v6-pin-box"><div class="v6-pin-in">` +
        `<div class="custom-map-cube ${baseThemeClasses} ${stateClasses}${_approx ? ' is-approx' : ''}"><i class="fa-solid ${categoryIconClass}"></i></div>` +
        (_approx ? `<div class="v6-approx-badge" aria-hidden="true">~</div>` : '') +
        (isDone && !itinBadge && !_approx ? `<div class="v6-visited-badge" aria-hidden="true"><i class="fa-solid fa-check"></i></div>` : '') +
        `${_badgeHTML}</div></div>`;
    const customMarkerIcon = L.divIcon({ html: iconHTML, className: 'v6-pin', iconSize: [44, 44], iconAnchor: [22, 22] });
    
    // Use _resolveSpotCoords so spots with missing database coordinates fall back
    // to the cached city-centre.  parseFloat(spot.latitude) would produce NaN for
    // missing coords, causing Leaflet to silently drop the marker.
    const _base = _resolveSpotCoords(spot);
    if (!_base) return;
    const finalLat = _base.lat + latOffset;
    const finalLon = _base.lon + lonOffset;
    // Starred pins get a large zIndexOffset so they always render on top of
    // non-starred pins when spots overlap or are fanned out from a cluster.
    const leafMarker = L.marker([finalLat, finalLon], { icon: customMarkerIcon, zIndexOffset: isStarred ? 1000 : 0,
        title: (_approx ? `${spot.spot_name || 'Spot'} (approximate: ${spot.city || 'city'} centre)` : (spot.spot_name || '')) + (isDone ? ' (visited)' : '') });

    leafMarker.on('click', (event) => {
        L.DomEvent.stopPropagation(event);
        revealMapItemDetailTrayHUD(spot, isStarred);
    });
    if (spot.rowid != null) _s2gMarkerByRow.set(String(spot.rowid), leafMarker);
    mapMarkersLayerGroup.addLayer(leafMarker);
    const _el = leafMarker.getElement && leafMarker.getElement();
    if (_el) {
        const _bits = [spot.spot_name || 'Unnamed spot', String(spot.category || '').trim(), isStarred ? 'starred' : '', isDone ? 'visited' : '', _approx ? 'approximate location' : ''].filter(Boolean);
        _el.setAttribute('role', 'button');
        _el.setAttribute('aria-label', _bits.join(', '));
        // Enter / Space open the card (keydown, so it does not depend on the deprecated keypress keyCode).
        _el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); leafMarker.fire('click'); } });
    }
    _s2gPinList.push({ mk: leafMarker, spot, starred: isStarred, done: isDone });   // UX-B-34
}

// ═══ UX-B-34 (batch 27, 23 Dec 2026): names on pins when zoomed in ═══════════════════════════════
// Before: a pin was an icon only; telling the museum from the café meant opening each card.
// Now: at zoom ≥ 16 the pins in view get their name (12.5 px, one line, ≤ 18 characters + "…") to the right
// (or left if the right is taken), with a dark halo. Collision rule: labels are placed in priority order —
// selected, starred, then nearest the map centre — and any label that would overlap a pin or an earlier label
// is skipped; at most 12. Only pins inside the view are measured (cheap with ~680 spots: the pass is
// skipped below zoom 16, in sky mode and in day mode, which has its own labels). Labels are decoration
// (aria-hidden): the name is already the pin's accessible name. They fade in over 150 ms (none with Reduce Motion).
let _s2gPinList = [];
const _S2G_LBL_ZOOM = 16, _S2G_LBL_MAX = 12, _S2G_LBL_CHARS = 18;
let _s2gLblCtx = null;
function _s2gLblWidth(t) {
    try {
        if (!_s2gLblCtx) { _s2gLblCtx = document.createElement('canvas').getContext('2d'); }
        _s2gLblCtx.font = '600 12.5px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
        return Math.ceil(_s2gLblCtx.measureText(t).width) + 10;
    } catch (_) { return t.length * 7 + 10; }
}
function _s2gLabelPins(zoom) {
    const pins = _s2gPinList;
    if (!leafletMapInstance || !pins.length) return 0;
    if (zoom < _S2G_LBL_ZOOM || document.body.classList.contains('v6-sky-on') || document.body.classList.contains('v6-day-on')) return 0;
    const size = leafletMapInstance.getSize();
    const ctr = L.point(size.x / 2, size.y / 2);
    const selRow = (typeof _s2gSelSpot !== 'undefined' && _s2gSelSpot && _s2gSelSpot.rowid != null) ? String(_s2gSelSpot.rowid) : null;
    const inView = [];
    for (const p of pins) {
        const pt = leafletMapInstance.latLngToContainerPoint(p.mk.getLatLng());
        if (pt.x < -20 || pt.y < -20 || pt.x > size.x + 20 || pt.y > size.y + 20) continue;
        p.pt = pt; inView.push(p);
    }
    // Obstacles: every pin's 32 px visual (labels must not cover a pin).
    const boxes = inView.map(p => ({ x1: p.pt.x - 17, y1: p.pt.y - 17, x2: p.pt.x + 17, y2: p.pt.y + 17 }));
    const hits = (r) => boxes.some(b => r.x1 < b.x2 && r.x2 > b.x1 && r.y1 < b.y2 && r.y2 > b.y1);
    const rank = p => (selRow && String(p.spot.rowid) === selRow ? 0 : p.starred ? 1 : 2) * 1e6 + p.pt.distanceTo(ctr);
    inView.sort((a, b) => rank(a) - rank(b));
    const reduce = s2gReduceMotion();
    let n = 0;
    for (const p of inView) {
        if (n >= _S2G_LBL_MAX) break;
        let name = String(p.spot.spot_name || '').trim();
        if (!name) continue;
        if (name.length > _S2G_LBL_CHARS) name = name.slice(0, _S2G_LBL_CHARS - 1).trimEnd() + '\u2026';
        const w = _s2gLblWidth(name), h = 20;
        const right = { x1: p.pt.x + 19, y1: p.pt.y - h / 2, x2: p.pt.x + 19 + w, y2: p.pt.y + h / 2, side: 'r' };
        const left  = { x1: p.pt.x - 19 - w, y1: p.pt.y - h / 2, x2: p.pt.x - 19, y2: p.pt.y + h / 2, side: 'l' };
        // Keep labels in the open map: not under the search bar + chips (top 128 px), the right-hand control
        // rail (60 px wide, down to 340 px), or the FAB / "spots here" pill / tab bar (bottom 140 px).
        const fits = r => r.x1 >= 6 && r.x2 <= size.x - 6 && r.y1 >= 128 && r.y2 <= size.y - 140 &&
            !(r.y1 < 340 && r.x2 > size.x - 60) && !hits(r);
        const spot = fits(right) ? right : fits(left) ? left : null;
        if (!spot) continue;
        const el = p.mk.getElement && p.mk.getElement();
        if (!el) continue;
        const lbl = document.createElement('span');
        lbl.className = 'v6-pin-lbl v6-pin-lbl--' + spot.side + (p.done ? ' is-visited' : '') + (reduce ? '' : ' is-fading');
        lbl.setAttribute('aria-hidden', 'true');
        lbl.textContent = name;
        el.appendChild(lbl);
        boxes.push(spot); n++;
    }
    return n;
}
window._s2gLabelPins = _s2gLabelPins;

function revealMapItemDetailTrayHUD(spotObj, isStarredBool) {
    const _wasOpen = _mapDetailTrayVisible;
    _mapDetailTrayVisible = true;   // freeze programmatic viewport changes
    // UX-B-01: keep the tapped pin visible above the card and mark it as selected.
    setTimeout(() => _s2gShowSelectedPin(spotObj), 60);
    // Snapshot current viewport so dismiss can restore it exactly, regardless
    // of any async callbacks (geocode, autoFit) that fire while the tray is up.
    // (Batch 7: only on first open, so swapping cards doesn't save the panned view.)
    if (leafletMapInstance && !(_wasOpen && _savedMapViewForTray)) {
        _savedMapViewForTray = {
            center: leafletMapInstance.getCenter(),
            zoom:   leafletMapInstance.getZoom()
        };
    }
    const tray = document.getElementById('mapDetailTrayHUD');
    // Use the dedicated tray backdrop (z-488) so it sits below the bottom nav
    // (z-490) — nav tabs stay interactive — while blocking the map and top HUD.
    const blurBg = document.getElementById('trayBlurBackdrop');
    const plusBtn = document.getElementById('globalFloatingActionPlusButton');

    // Cancel a close that is still animating so it can't hide this new card
    if (tray._closeHandler) { tray.removeEventListener('animationend', tray._closeHandler); tray._closeHandler = null; }
    tray.classList.remove('flipped', 'tray-spring-out');

    const isDone = (spotObj.status || "").toLowerCase().trim() === 'done';
    const ticketLink = spotObj.ticket_url || "";

    if (plusBtn) plusBtn.classList.add('hidden');
    if (blurBg) blurBg.classList.remove('hidden');

    const titleWidget = document.getElementById('traySpotTitle');
    const notesWidget = document.getElementById('traySpotNotes');
    
    titleWidget.innerText = spotObj.spot_name || "Unnamed spot";
    // UX-B-33 (batch 27, 23 Dec 2026): long names can be read. Before: two lines, then cut off, no way to see the
    // rest. Now: the title wraps anywhere (no-space names too); when it is cut off, a tap (or Enter) on it shows
    // the whole name and a second tap folds it back; the full name is the card's accessible name and tooltip.
    titleWidget.title = spotObj.spot_name || '';
    titleWidget.classList.remove('is-expanded');
    if (tray) tray.setAttribute('aria-label', (spotObj.spot_name || 'Unnamed spot') + ', spot details');
    if (!titleWidget._s2gB33) {
        titleWidget._s2gB33 = true;
        const _toggle = () => {
            const clipped = titleWidget.scrollHeight > titleWidget.clientHeight + 1;
            if (!clipped && !titleWidget.classList.contains('is-expanded')) return;
            titleWidget.classList.toggle('is-expanded');
            if (_s2gSelSpot) setTimeout(() => _s2gShowSelectedPin(_s2gSelSpot), 160);   // card height changed: keep the pin above it
        };
        titleWidget.addEventListener('click', _toggle);
        titleWidget.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); _toggle(); } });
    }
    requestAnimationFrame(() => {   // only offer the tap when the name is actually cut off
        const clipped = titleWidget.scrollHeight > titleWidget.clientHeight + 1;
        titleWidget.classList.toggle('is-clipped', clipped);
        if (clipped) titleWidget.tabIndex = 0; else titleWidget.removeAttribute('tabindex');
    });
    notesWidget.innerText = spotObj.notes || "No notes yet.";
    // Badge: [icon] category • city  — uses the same icon helper as list cards and drawer rows
    const trayBadgeCatIcon = (typeof getCategoryIconClass === 'function')
        ? getCategoryIconClass(spotObj.category)
        : 'fa-location-dot text-slate-400';
    // UX-B-13 (batch 26, 23 Dec 2026): absent data stays absent. Before: an empty category/city showed as
    // "General • Global", as if real. Now: only the parts that exist; the dot only between two parts. Text is escaped.
    const _b13esc = v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const trayBadgeCat  = String(spotObj.category || '').trim();
    const trayBadgeCity = String(spotObj.city || '').trim();
    document.getElementById('trayCityBadge').innerHTML = (!trayBadgeCat && !trayBadgeCity) ? '' :
        `<i class="fa-solid ${trayBadgeCatIcon} text-[8px] shrink-0" aria-hidden="true"></i>` +
        // UX-B-33 (batch 27): each part is capped at 45 % of the row with "…"; the full text is its tooltip.
        (trayBadgeCat ? `<span class="v6-badge-part" title="${_s2gEsc(trayBadgeCat)}">${_b13esc(trayBadgeCat)}</span>` : '') +
        (trayBadgeCat && trayBadgeCity ? `<span class="text-slate-700 font-normal" aria-hidden="true">•</span>` : '') +
        (trayBadgeCity ? `<span class="v6-badge-part text-slate-500" title="${_s2gEsc(trayBadgeCity)}">${_b13esc(trayBadgeCity)}</span>` : '');
    // UX-B-14 (batch 26): a visited spot says so in words next to the category ("✓ Visited"), so the quieter card has a reason.
    let _visTag = document.getElementById('trayVisitedBadge');
    if (!_visTag) {
        _visTag = document.createElement('span'); _visTag.id = 'trayVisitedBadge'; _visTag.className = 'v6-tag-ok hidden';
        _visTag.innerHTML = '<i class="fa-solid fa-check" aria-hidden="true"></i> Visited';
        const _cb = document.getElementById('trayCityBadge'); if (_cb) _cb.after(_visTag);
    }
    _visTag.classList.toggle('hidden', !isDone);

    if (isDone) {
        titleWidget.className = "text-base font-black text-slate-500 line-through mt-2 v6-title-clamp";   // UX-B-33 (batch 27): was `truncate` (1 line)
        notesWidget.className = "text-xs text-slate-500 leading-relaxed overflow-y-auto subtle-scrollbar max-h-[220px] line-through pr-1 select-none";
    } else {
        titleWidget.className = "text-base font-black text-slate-200 mt-2 v6-title-clamp";   // UX-B-33 (batch 27): was `truncate` (1 line)
        notesWidget.className = "text-xs text-slate-400 leading-relaxed overflow-y-auto subtle-scrollbar max-h-[220px] pr-1 select-none";
    }
    
    const distHUD = document.getElementById('trayDistanceBadge');
    // UX-B-11: name the approximation instead of "Missing Location" / "No location"
    const _approxCard = !_s2gHasRealCoords(spotObj);
    if (_approxCard) {
        const _hasCentre = spotObj.city && cityCenterCache.has(String(spotObj.city).trim().toLowerCase());
        distHUD.textContent = _hasCentre ? 'Approximate: city centre' : 'No location';
        distHUD.title = _hasCentre ? `Shown at the centre of ${spotObj.city}. Add a full Maps link to place it exactly.` : 'No map position saved for this spot.';
        // Batch 6: the chip is the way to fix it — tap to add a location.
        distHUD.textContent = 'No exact location · Add';
        distHUD.setAttribute('role', 'button'); distHUD.tabIndex = 0;
        distHUD.setAttribute('aria-label', 'No exact location. Add location');
        distHUD.onclick = (e) => { e.stopPropagation(); if (typeof dismissMapDetailTrayHUDCard === 'function') dismissMapDetailTrayHUDCard(); s2gOpenApproxSheet(spotObj.city, [spotObj]); };
    } else {
        distHUD.innerHTML = spotObj.distStr || '';
        distHUD.removeAttribute('title');
        distHUD.removeAttribute('role'); distHUD.removeAttribute('aria-label'); distHUD.removeAttribute('tabindex'); distHUD.onclick = null;
    }
    
    // UX-B-13 (batch 26): one "no location" string (S2G_NO_LOCATION, aap.js); the amber check covers it and the old wording.
    if(_approxCard || /Missing Location|No location/i.test(String(spotObj.distStr || ''))) {
        distHUD.className = "text-xs font-mono font-bold bg-amber-500/10 text-amber-400 px-2 py-1 rounded-lg border border-amber-500/20 shrink-0 h-fit";
    } else {
        distHUD.className = "text-xs font-mono font-bold px-2 py-1 rounded-lg shrink-0 h-fit bg-pink-500/10 text-pink-400";
    }

    // ── Weather badge ─────────────────────────────────────────────────────────
    const trayWeatherBadge = document.getElementById('trayWeatherBadge');
    if (trayWeatherBadge) {
        const wLat = spotObj.latitude  ? String(spotObj.latitude).trim()  : '';
        const wLng = spotObj.longitude ? String(spotObj.longitude).trim() : '';
        const trayHasCoords = wLat !== '' && wLat !== '0' && wLng !== '' && wLng !== '0';
        if (!trayHasCoords) {
            // UX-B-13 (batch 26, 23 Dec 2026): Before: a crossed-out cloud glyph with no text. Now: the words "No weather".
            trayWeatherBadge.className = 'inline-flex items-center gap-1 text-xs font-mono font-bold px-2 py-1 rounded-lg shrink-0 h-fit bg-slate-900/50 text-slate-600';
            trayWeatherBadge.innerHTML = '<i class="fa-solid fa-cloud text-[10px]" aria-hidden="true"></i><span>No weather</span>';
            trayWeatherBadge.title = 'Weather needs an exact location';
        } else {
            // Has coordinates — show loading placeholder, then update async
            trayWeatherBadge.removeAttribute('title');
            trayWeatherBadge.className = 'inline-flex items-center gap-1 text-xs font-mono font-bold px-2 py-1 rounded-lg shrink-0 h-fit bg-sky-500/10 text-sky-300';
            trayWeatherBadge.innerHTML = '<i class="fa-solid fa-cloud text-[10px] opacity-40"></i>';
            if (typeof fetchWeatherForCoords === 'function') {
                fetchWeatherForCoords(parseFloat(wLat), parseFloat(wLng)).then(w => {
                    const badge = document.getElementById('trayWeatherBadge');
                    if (w && badge) {
                        badge.innerHTML = `<i class="fa-solid ${w.iconClass} text-[10px]"></i><span>${s2gTempVal(w.temp)}°</span>`;
                    }
                });
            }
        }
    }

    document.getElementById('trayOpenReferenceBtn').href = spotObj.instagram_url || "#";
    
    const actionBtn = document.getElementById('trayActionBtn');
    actionBtn.setAttribute('data-row-id', spotObj.rowid);
    
    const directMapsUrl = spotObj.maps_url ? String(spotObj.maps_url).trim() : "";
    const rawLat = spotObj.latitude ? String(spotObj.latitude).trim() : "";
    const rawLng = spotObj.longitude ? String(spotObj.longitude).trim() : "";
    const hasValidMapDestination = (/^https?:\/\//i.test(directMapsUrl))   /* UX-E-28 (batch 57): only a real http(s) link counts */  || (rawLat !== "" && rawLat !== "0" && rawLng !== "" && rawLng !== "0");

    if (!hasValidMapDestination) {
        // UX-B-05 (batch 15, 21 Dec 2026): the disabled state says why. Before: "No location". Now: "No map location saved".
        actionBtn.innerHTML = "<i class='fa-solid fa-location-pin-lock' aria-hidden='true'></i> No map location saved";
        actionBtn.setAttribute('aria-disabled', 'true');
        actionBtn.className = "px-6 bg-slate-950 border border-slate-800 text-amber-400 flex items-center justify-center rounded-xl text-sm font-black h-12 whitespace-nowrap";
    } else {
        // UX-B-05 (batch 15, 21 Dec 2026): "Directions" → "Open in Maps" + external-link glyph, because this hands
        // the spot to Google Maps. "Route on map" is the in-app route sheet; "Show on map" is the Tasks jump.
        actionBtn.removeAttribute('aria-disabled');
        actionBtn.innerHTML = "<i class='fa-solid fa-diamond-turn-right' aria-hidden='true'></i> Open in Maps <i class='fa-solid fa-arrow-up-right-from-square v6-ext-ico' aria-hidden='true'></i>";
        actionBtn.className = "px-4 bg-slate-950 border border-slate-800 text-slate-300 flex items-center justify-center rounded-xl text-xs font-bold h-12 whitespace-nowrap";
    }

    const ticketRow = document.getElementById('trayTicketRow');
    const ticketBtn = document.getElementById('trayTicketBtn');
    if (ticketLink.trim() !== "") {
        ticketRow.classList.remove('hidden'); ticketBtn.href = ticketLink;
    } else {
        ticketRow.classList.add('hidden');
    }

    // Apply / remove golden glow on both tray faces to match the list card treatment
    const trayFaces = document.querySelectorAll('#mapDetailTrayHUD .flip-card-front-face, #mapDetailTrayHUD .flip-card-back-face');
    trayFaces.forEach(face => {
        if (isStarredBool) face.classList.add('starred-gold-glow');
        else face.classList.remove('starred-gold-glow');
    });

    const doneBtn = document.getElementById('trayDoneToggleBtn');
    const starBtn = document.getElementById('trayStarToggleBtn');

    // UX-B-13 (batch 26, 23 Dec 2026): same words as the Saved list (batch 21): "Mark visited" / "Not visited". Before: "Mark done" / "Not done".
    doneBtn.innerHTML = isDone ? '<i class="fa-solid fa-arrow-rotate-left" aria-hidden="true"></i> Not visited' : '<i class="fa-solid fa-check" aria-hidden="true"></i> Mark visited';
    doneBtn.onclick = function() {
        s2gHaptic('medium');   // UX-B-23 (batch 27): medium tick for Mark visited / Not visited (visual: card closes, pin restyles)
        if(typeof updateCloudAction === 'function') updateCloudAction(spotObj.rowid, 'update_status', isDone ? 'Pending' : 'Done');
        dismissMapDetailTrayHUDCard();
    };

    starBtn.innerHTML = isStarredBool ? '<i class="fa-solid fa-star-half-stroke mr-1"></i> Unstar' : '<i class="fa-solid fa-star mr-1"></i> Star';
    starBtn.onclick = function() {
        const nowStarred  = !isStarredBool;
        const newPriority = nowStarred ? 'Starred' : 'Normal';
        isStarredBool     = nowStarred;  // keep closure in sync for repeated taps
        s2gHaptic('light');   // UX-B-23 (batch 27): light tick on Star / Unstar (visual: label + amber flash)

        // ── Phase 1 (sync): button label + glow — committed to DOM before
        // any compositing layer is created.  iOS will rasterise the GPU layer
        // for .flip-card-front-face with this already-updated content.
        starBtn.innerHTML = nowStarred
            ? '<i class="fa-solid fa-star-half-stroke mr-1"></i> Unstar'
            : '<i class="fa-solid fa-star mr-1"></i> Star';

        trayFaces.forEach(face => {
            if (nowStarred) face.classList.add('starred-gold-glow');
            else            face.classList.remove('starred-gold-glow');
        });

        // ── Phase 2 (rAF 1): start amber-burst animation AFTER the label
        // change is committed.  iOS composites .flip-card-front-face with the
        // updated "Unstar" label already baked in — no stale-texture freeze.
        requestAnimationFrame(() => {
            if (nowStarred) {
                const _trayEl = document.getElementById('mapDetailTrayHUD');
                if (_trayEl) {
                    _trayEl.classList.add('card-flash-star');
                    const _frontFace = _trayEl.querySelector('.flip-card-front-face');
                    (_frontFace || _trayEl).addEventListener('animationend',
                        () => _trayEl.classList.remove('card-flash-star'), { once: true });
                }
            }

            // ── Phase 3 (rAF 2): heavy data work — renderListAnimated,
            // plotMarkers, cloud POST.  Runs after animation frame 0 can paint,
            // so it never blocks the visual response.
            requestAnimationFrame(() => {
                if (typeof updateCloudAction === 'function') {
                    updateCloudAction(spotObj.rowid, 'toggle_priority', newPriority);
                }
            });
        });
    };

    const backDesc = document.getElementById('trayBackLongDescription');
    backDesc.innerText = (spotObj.long_description && spotObj.long_description !== "N/A") ? spotObj.long_description : "No description added yet.";

    const hoursGrid = document.getElementById('trayBackHoursGrid');
    hoursGrid.innerHTML = '';
    const staticHoursString = spotObj.opening_hours || "";
    if (staticHoursString.trim() !== "" && staticHoursString !== "N/A") {
        const daysTokens = staticHoursString.split(/[\n;]+/);
        daysTokens.forEach(token => {
            if(!token.trim()) return;
            const rowDiv = document.createElement('div');
            rowDiv.className = "flex justify-between items-center py-0.5 border-b border-slate-900/40 last:border-0";
            rowDiv.innerHTML = `<span>${token.trim()}</span>`;
            hoursGrid.appendChild(rowDiv);
        });
    } else {
        hoursGrid.innerHTML = `<div class="v6-hours-empty">Opening hours not added yet.</div>`;
    }

    const warningCard = document.getElementById('trayBackBookingWarningCard');
    const warningText = document.getElementById('trayBackBookingValueText');
    const bookingString = (spotObj.booking_requirement || "").trim();
    if (bookingString !== "" && bookingString !== "N/A" && bookingString.toLowerCase() !== "none") {
        warningText.innerText = bookingString;
        warningCard.classList.remove('hidden');
    } else {
        warningCard.classList.add('hidden');
    }

    // ── Done-state treatment ──────────────────────────────────────────────────
    // UX-B-14 (batch 26, 23 Dec 2026): Before: Details, Open in Maps, Open link and Star were 40 % opacity +
    // pointer-events:none (text ≈ 1.9–2.6:1 on the card, no reason given), badges 30–35 %. Now: every action
    // still works and keeps ≥ 4.5:1 text; only the visual weight drops (the primary turns into an outlined
    // button via #mapDetailTrayHUD.is-visited in style.css) and a "✓ Visited" tag says why the card looks quieter.
    const _frontFace = tray.querySelector('.flip-card-front-face');
    const _refBtn    = document.getElementById('trayOpenReferenceBtn');
    const _flipBtn   = document.getElementById('trayFlipToBackBtn');
    tray.classList.toggle('is-visited', isDone);

    if (isDone) {
        if (_frontFace) {
            _frontFace.style.backgroundColor = '';
            _frontFace.style.borderColor     = '';
        }
        ['trayCityBadge','trayStarredBadge','trayBookedBadge'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.style.opacity = '';
        });
        if (trayWeatherBadge) trayWeatherBadge.style.opacity = '';

        if (_refBtn) _refBtn.className = 'v6-spot-secondary';
        if (_flipBtn) _flipBtn.className = 'v6-spot-tool v6-spot-more';
        starBtn.className = 'v6-spot-tool';
        // "Not visited" — the undo of this state stays easy to find
        doneBtn.className = 'v6-spot-tool v6-spot-undo-visited';

    } else {
        // Normal state — restore all defaults
        if (_frontFace) {
            _frontFace.style.backgroundColor = '';
            _frontFace.style.borderColor     = '';
        }
        ['trayCityBadge','trayStarredBadge','trayBookedBadge'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.style.opacity = '';
        });
        if (trayWeatherBadge) trayWeatherBadge.style.opacity = '';

        // distBadge already set to its correct class (pink/amber) above

        if (_refBtn) _refBtn.className =
            'flex-1 bg-gradient-to-r from-pink-600 to-purple-600 text-center text-xs font-bold py-3.5 rounded-xl text-white flex items-center justify-center shadow-lg';

        // actionBtn class already set correctly above (Directions / warning branch)

        if (_flipBtn) _flipBtn.className =
            'text-sky-400 bg-sky-500/10 border border-sky-500/20 px-2.5 py-1.5 rounded-lg text-[11px] font-black tracking-wide mr-auto active:bg-sky-500/20';

        starBtn.className =
            'text-xs px-3 py-2 font-black rounded-lg bg-slate-950 border border-slate-800 text-amber-400 active:bg-slate-800';

        doneBtn.className =
            'text-xs px-3 py-2 font-bold rounded-lg bg-slate-950 border border-slate-800 text-slate-300 active:bg-slate-800';
    }

    tray.classList.remove('hidden');

    // ── Opening spring animation ──────────────────────────────────────────────
    // Remove then re-add so the animation re-fires on every open.
    // Cleaned up on animationend so transform-style:preserve-3d is unaffected.
    tray.classList.remove('tray-spring-in');
    void tray.offsetWidth;  // force reflow
    tray.classList.add('tray-spring-in');
    tray.addEventListener('animationend',
        () => tray.classList.remove('tray-spring-in'), { once: true });

    // ── Closed-today chip + bubble ────────────────────────────────────────────
    // UX-B-12 (batch 8, 18 Dec 2026): Before: a bubble said "tap Extra Info" (no such button; it is "Details")
    // and stayed until the next tap, even after the card closed. Now: an amber "Closed today" chip on the card
    // (durable), plus a 4 s bubble pointing at "Details" that is cancelled when the card closes.
    clearTimeout(window._s2gClosedBubbleTimer);
    var _closedCheck = _checkSpotClosedToday(spotObj.opening_hours || '');
    var _isClosedToday = !!(_closedCheck && _closedCheck.isClosed);
    var _closedChip = document.getElementById('trayClosedTodayChip');
    if (_closedChip) _closedChip.classList.toggle('hidden', !_isClosedToday);
    // The bubble only fires when the spot is not already marked Done (done = user has been there).
    if (!isDone && _isClosedToday) {
        var _detailsBtn = document.getElementById('trayFlipToBackBtn');
        if (_detailsBtn) {
            // Short delay so the tray finishes its slide-in before the bubble appears
            window._s2gClosedBubbleTimer = setTimeout(function() {
                if (!tray.classList.contains('hidden')) triggerTrayClosedStatusBubble(_detailsBtn);
            }, 480);
        }
    }
}

function dismissMapDetailTrayHUDCard() {
    // UX-B-12 (batch 8): a pending or visible "Closed today" bubble must not outlive the card
    clearTimeout(window._s2gClosedBubbleTimer);
    if (window._s2gClosedBubbleShown && typeof killLiveSpeechBubbleHUDState === 'function') { window._s2gClosedBubbleShown = false; killLiveSpeechBubbleHUDState(); }
    _mapDetailTrayVisible = false;  // unfreeze programmatic viewport changes immediately
    _s2gClearSelectedPin();

    // Restore the exact viewport the user had when they opened the tray.
    // Done immediately (non-visual) so map interactions resume at once.
    if (_savedMapViewForTray && leafletMapInstance) {
        leafletMapInstance.setView(
            [_savedMapViewForTray.center.lat, _savedMapViewForTray.center.lng],
            _savedMapViewForTray.zoom,
            { animate: false }
        );
        _savedMapViewForTray = null;
    }

    const mapDetailTray = document.getElementById('mapDetailTrayHUD');
    const trayBg        = document.getElementById('trayBlurBackdrop');
    const sharedBg      = document.getElementById('dropdownBlurBackdrop');
    const plusBtn       = document.getElementById('globalFloatingActionPlusButton');

    // ── Closing spring-out animation ──────────────────────────────────────
    // Visual teardown runs after the 240 ms animation; everything else
    // (viewport, _mapDetailTrayVisible) is already cleaned up above.
    if (mapDetailTray && !mapDetailTray.classList.contains('hidden')) {
        // Remember the close handler so a quick re-open can cancel it — otherwise a
        // stale 'animationend' from this close would hide the NEXT card on open.
        if (mapDetailTray._closeHandler) mapDetailTray.removeEventListener('animationend', mapDetailTray._closeHandler);
        mapDetailTray.classList.remove('tray-spring-in');
        mapDetailTray.classList.add('tray-spring-out');
        const _onClosed = (ev) => {
            if (ev && ev.target !== mapDetailTray) return;          // ignore child animations
            mapDetailTray.removeEventListener('animationend', _onClosed);
            mapDetailTray._closeHandler = null;
            mapDetailTray.classList.add('hidden');
            mapDetailTray.classList.remove('flipped', 'tray-spring-out');
            if (trayBg)   trayBg.classList.add('hidden');
            if (sharedBg) sharedBg.classList.add('hidden');
            if (plusBtn)  plusBtn.classList.remove('hidden');
        };
        mapDetailTray._closeHandler = _onClosed;
        mapDetailTray.addEventListener('animationend', _onClosed);
    } else if (mapDetailTray) {
        // Already hidden (e.g. tab switch) — clean up now, no animation to wait for
        mapDetailTray.classList.remove('flipped', 'tray-spring-out', 'tray-spring-in');
        if (trayBg)   trayBg.classList.add('hidden');
        if (sharedBg) sharedBg.classList.add('hidden');
        if (plusBtn)  plusBtn.classList.remove('hidden');
    } else {
        // Fallback if element is missing — clean up immediately
        if (trayBg)   trayBg.classList.add('hidden');
        if (sharedBg) sharedBg.classList.add('hidden');
        if (plusBtn)  plusBtn.classList.remove('hidden');
    }
}

// ── Closed-today detection + speech bubble ────────────────────────────────────
// Parses the opening_hours string for today's day entry and returns whether
// the spot is explicitly closed today.  Returns null when data is absent or
// the day cannot be found (so we never show a false-positive).
// ─────────────────────────────────────────────────────────────────────────────
function _checkSpotClosedToday(hoursString) {
    if (!hoursString || hoursString.trim() === '' || hoursString === 'N/A') return null;
    const dayNames = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
    const todayName = dayNames[new Date().getDay()];
    // Split on newlines or semicolons (covers both preferred and fallback formats)
    const tokens = hoursString.split(/[\n;]+/);
    for (var i = 0; i < tokens.length; i++) {
        var token = tokens[i].trim();
        if (!token) continue;
        if (token.toLowerCase().startsWith(todayName.toLowerCase())) {
            // UX-B-12 (batch 8): only a whole-day closure counts ("Monday: Closed"), not "9–12, closed 12–14"
            var rest = token.slice(todayName.length).replace(/^[\s:,\-\u2013\u2014]+/, '');
            return { isClosed: /^closed\b/i.test(rest), entry: token };
        }
    }
    return null; // Day not found — insufficient data, no bubble
}

// Shows the "closed today" speech bubble anchored to the "Details" button.
// UX-B-12 (batch 8): auto-dismisses after 4 s (or on any tap); the card keeps a "Closed today" chip.
function triggerTrayClosedStatusBubble(anchorElement) {
    var hud      = document.getElementById('globalToastSpeechBubbleHUD');
    var textNode = document.getElementById('speechBubbleTextContainer');
    var pointer  = document.getElementById('bubblePointerNode');
    if (!hud || !textNode) return;

    // Kill any bubble currently on screen (including pending auto-dismiss timer)
    if (typeof killLiveSpeechBubbleHUDState === 'function') killLiveSpeechBubbleHUDState();

    textNode.textContent = 'Closed today. See hours under Details.';

    if (anchorElement) {
        var rect         = anchorElement.getBoundingClientRect();
        var anchorCenterX = rect.left + rect.width / 2;
        var bubbleWidth  = 240;
        var margin       = 8;
        var leftPos      = anchorCenterX - bubbleWidth / 2;
        leftPos = Math.max(margin, Math.min(window.innerWidth - bubbleWidth - margin, leftPos));
        hud.style.left = leftPos + 'px';
        hud.style.top  = rect.top  + 'px';
        if (pointer) {
            var pLeft = Math.max(8, Math.min(bubbleWidth - 20, Math.round(anchorCenterX - leftPos - 6)));
            pointer.style.left  = pLeft + 'px';
            pointer.style.right = 'auto';
        }
    }

    hud.classList.remove('hidden');
    hud.classList.remove('bubble-popup-anim');
    void hud.offsetWidth;
    hud.classList.add('bubble-popup-anim');

    window._s2gClosedBubbleShown = true;
    // Auto-dismiss after 4 s (killLiveSpeechBubbleHUDState clears speechBubbleHideTimer), or on any tap
    if (typeof speechBubbleHideTimer !== 'undefined') {
        clearTimeout(speechBubbleHideTimer);
        speechBubbleHideTimer = setTimeout(function () {
            window._s2gClosedBubbleShown = false;
            if (typeof killLiveSpeechBubbleHUDState === 'function') killLiveSpeechBubbleHUDState();
        }, 4000);
    }
    document.addEventListener('click', function _closedBubbleDismiss() {
        window._s2gClosedBubbleShown = false;
        if (typeof killLiveSpeechBubbleHUDState === 'function') killLiveSpeechBubbleHUDState();
        document.removeEventListener('click', _closedBubbleDismiss, true);
    }, { capture: true, once: true });
}

// ── Proximity Ripple ─────────────────────────────────────────────────────────
// Pink ring halos on the user's GPS dot when within 100 m of any saved spot.
// Called from the watchPosition callback every time the GPS position updates.
// ─────────────────────────────────────────────────────────────────────────────

function updateProximityRippleState() {
    if (!gpsStatusCachedBool ||
        typeof userLat === 'undefined' || typeof userLon === 'undefined' ||
        typeof travelSpots === 'undefined' || !leafletMapInstance) {
        if (proximityRippleActive) {
            proximityRippleActive = false;
            removeProximityRippleMarker();
        }
        return;
    }

    const isNearNow = travelSpots.some(spot => {
        const lat = parseFloat(spot.latitude);
        const lon = parseFloat(spot.longitude);
        if (!lat || !lon) return false;
        return typeof calculateDistance === 'function' &&
               calculateDistance(userLat, userLon, lat, lon) <= 0.1; // 100 m
    });

    if (isNearNow && !proximityRippleActive) {
        // Just entered the 100 m proximity zone
        proximityRippleActive = true;
        placeProximityRippleMarker();
    } else if (!isNearNow && proximityRippleActive) {
        // Just left the 100 m proximity zone
        proximityRippleActive = false;
        removeProximityRippleMarker();
    } else if (isNearNow && proximityRippleMarker) {
        // Still nearby — keep the marker centred on the current position
        proximityRippleMarker.setLatLng([userLat, userLon]);
    }
}

function placeProximityRippleMarker() {
    const rippleIcon = L.divIcon({
        html: `<div class="proximity-ripple-container">
                   <div class="proximity-ripple-ring r1"></div>
                   <div class="proximity-ripple-ring r2"></div>
                   <div class="proximity-ripple-ring r3"></div>
               </div>`,
        className:  '',
        iconSize:   [100, 100],
        iconAnchor: [50, 50]   // centre of the 100×100 container sits on the LatLng
    });

    if (proximityRippleMarker) {
        // Reuse existing marker — just move it and refresh the icon
        proximityRippleMarker.setLatLng([userLat, userLon]);
        proximityRippleMarker.setIcon(rippleIcon);
    } else {
        proximityRippleMarker = L.marker([userLat, userLon], {
            icon:         rippleIcon,
            zIndexOffset: -1000,   // render behind map pins and the blue user dot
            interactive:  false
        }).addTo(leafletMapInstance);
    }
}

function removeProximityRippleMarker() {
    if (proximityRippleMarker && leafletMapInstance) {
        leafletMapInstance.removeLayer(proximityRippleMarker);
        proximityRippleMarker = null;
    }
}

// ── Weather widget width sync ────────────────────────────────────────────────
// Measures the rendered width of the Style Drawer toggle button and applies
// the same width to the weather widget so both components are visually aligned.
// Called after map init, after every style change, and after weather data loads.
function _syncWeatherWidgetWidth() {
    const widget    = document.getElementById('mapWeatherWidget');
    const currency  = document.getElementById('mapCurrencyWidget');
    if (!widget) return;
    const container = widget.parentElement;
    if (!container) return;
    const styleBtn = container.querySelector('button[onclick*="mapLayerStyleDropdownDeck"]');
    if (!styleBtn) return;
    const bw = styleBtn.getBoundingClientRect().width;
    if (bw > 0) {
        widget.style.width = Math.round(bw) + 'px';
        if (currency) currency.style.width = Math.round(bw) + 'px';
    }
}

// ── Map Weather Widget ───────────────────────────────────────────────────────
//
// Quota strategy (OWM free tier = 1,000 calls / day):
//   • Hard throttle: one real API call per 15 minutes at most  → ≤ 96 calls/day
//   • The shared weatherCache adds a 30-min layer on top, so cache hits cost 0
//   • GPS fires every few seconds but almost always hits the cache
//
// Coordinate resolution priority:
//   1. Live GPS   (gpsStatusCachedBool + userLat/userLon)
//   2. localStorage cache  (compass_user_live_lat / _lng written by watchPosition)
//   3. No data → animated three-icon fallback

const MAP_WEATHER_USER_MIN_INTERVAL = 10 * 60 * 1000; // 10 min between real API calls
let   _mapWeatherLastFetchTime  = 0;
let   _mapWeatherFallbackActive = false; // true while the animated fallback is showing

// ── DOM helpers ───────────────────────────────────────────────────────────────

function _setMapWeatherWidgetContent(html) {
    const w = document.getElementById('mapWeatherWidget');
    if (w) w.innerHTML = html;
}

// Shows the animated three-icon state when no location data is available.
// Icons are spread evenly across the full w-full widget width.
// UX-B-16 (batch 8): description from the icon class, for cached readings saved before the code was stored.
function _s2gDescFromIcon(cls) {
    const c = String(cls || '');
    if (/fa-cloud-bolt/.test(c)) return 'Thunderstorm';
    if (/fa-snowflake/.test(c)) return 'Snow';
    if (/fa-cloud-showers-heavy/.test(c)) return 'Showers';
    if (/fa-cloud-rain/.test(c)) return 'Rain';
    if (/fa-smog/.test(c)) return 'Foggy';
    if (/fa-cloud-sun|fa-cloud-moon/.test(c)) return 'Partly cloudy';
    if (/fa-sun|fa-moon/.test(c)) return 'Clear';
    if (/fa-cloud/.test(c)) return 'Cloudy';
    return '';
}

function _showMapWeatherAnimatedFallback() {
    const _ww = document.getElementById('mapWeatherWidget');
    if (_ww) { _ww.dataset.temp = ''; _ww.dataset.desc = ''; }   // UX-B-16: no reading
    if (_mapWeatherFallbackActive) return; // already showing
    _mapWeatherFallbackActive = true;
    _setMapWeatherWidgetContent(
        `<div class="flex items-center justify-around w-full">` +
            `<i class="fa-solid fa-sun        text-yellow-400 text-[12px] weather-wave-icon wave-1"></i>` +
            `<i class="fa-solid fa-cloud      text-slate-400  text-[12px] weather-wave-icon wave-2"></i>` +
            `<i class="fa-solid fa-cloud-rain text-blue-400   text-[12px] weather-wave-icon wave-3"></i>` +
        `</div>`
    );
}

// Renders real weather data: icon · temp · divider · scrolling feels-like ticker
function _applyMapWeatherData(w) {
    _mapWeatherFallbackActive = false;
    // UX-B-16 (batch 8): hand the numbers to the V6 info pill as data, so its label never depends on
    // parsing the widget's text ("°F", "-3°" or a markup change would break the regex).
    const _ww = document.getElementById('mapWeatherWidget');
    if (_ww) {
        _ww.dataset.temp = (w.temp != null && isFinite(w.temp)) ? String(w.temp) : '';
        _ww.dataset.desc = (w.code != null && typeof _wmoDescription === 'function') ? _wmoDescription(w.code)
                         : _s2gDescFromIcon(w.iconClass);
        _ww.dataset.at = String(w.fetchedAt || Date.now());   // UX-D-34 (batch 32, 23 Dec 2026): reading time for the pill's as-of
    }
    _setMapWeatherWidgetContent(
        `<i class="fa-solid ${w.iconClass} text-[12px] shrink-0"></i>` +
        `<span class="text-[10px] font-black uppercase tracking-wider text-slate-300 shrink-0 leading-none">${s2gFmtTemp(w.temp)}</span>` +
        `<div class="w-px h-3 bg-slate-700 shrink-0"></div>` +
        `<div class="flex-1 overflow-hidden relative" style="height:1.1em">` +
            `<div class="absolute weather-ticker-anim" style="top:0;left:0">` +
                `<span class="whitespace-nowrap text-[10px] font-bold uppercase tracking-wider text-slate-500" style="padding-right:2.5rem">Feels like: ${s2gFmtTemp(w.feelsLike ?? w.temp)}</span>` +
                `<span class="whitespace-nowrap text-[10px] font-bold uppercase tracking-wider text-slate-500" style="padding-right:2.5rem">Feels like: ${s2gFmtTemp(w.feelsLike ?? w.temp)}</span>` +
            `</div>` +
        `</div>`
    );
}

// ── Main entry point ──────────────────────────────────────────────────────────
// Called on:  map init · every GPS watchPosition success · map tab switch
function refreshMapWeatherWidget() {
    // Ensure width is synced first (no-op if already set)
    requestAnimationFrame(_syncWeatherWidgetWidth);
    if (typeof fetchWeatherForCoords !== 'function') return;

    // ── Step 1: resolve coordinates ──────────────────────────────────────────
    let lat = null, lon = null;
    const _pt = (typeof getPlaceTarget === 'function') ? getPlaceTarget() : null;

    if (_pt && _pt.source === 'trip') {
        // Trip city selected and you're not there → show that city's weather
        lat = _pt.lat; lon = _pt.lon;
    } else if (typeof gpsStatusCachedBool !== 'undefined' && gpsStatusCachedBool &&
        typeof userLat !== 'undefined' && userLat) {
        // Live GPS available
        lat = userLat; lon = userLon;
    } else {
        // Fall back to last-known coords written by watchPosition
        const cLat = localStorage.getItem('compass_user_live_lat');
        const cLon = localStorage.getItem('compass_user_live_lng');
        if (cLat && cLon && parseFloat(cLat) !== 0) {
            lat = parseFloat(cLat); lon = parseFloat(cLon);
        }
    }

    // ── Step 2: no coords at all → animated fallback ─────────────────────────
    if (lat === null || lon === null) {
        _showMapWeatherAnimatedFallback();
        return;
    }

    // ── Step 3: check weatherCache before hitting the network ─────────────────
    const key = (typeof _wxCellKey === 'function' ? _wxCellKey(lat, lon) : `${parseFloat(lat).toFixed(1)},${parseFloat(lon).toFixed(1)}`);
    if (typeof weatherCache !== 'undefined' && typeof WEATHER_CACHE_TTL !== 'undefined') {
        const hit = weatherCache.get(key);
        if (hit && (Date.now() - hit.fetchedAt) < WEATHER_CACHE_TTL) {
            _applyMapWeatherData(hit); // instant — no network call
            // Keep currency capsule in sync even on cache hits
            if (typeof notifyWeatherCountryForCurrency === 'function' && hit.country) {
                const cityLabel = hit.city ? `${hit.city}, ${hit.country}` : hit.country;
                notifyWeatherCountryForCurrency(hit.country, cityLabel);
            }
            return;
        }
    }

    // ── Step 4: throttle guard (15-min minimum between real API calls) ────────
    // Exception: if the fallback was active, fetch immediately so real data
    // replaces the animated placeholder the moment GPS comes back online.
    const now = Date.now();
    if (!_mapWeatherFallbackActive && (now - _mapWeatherLastFetchTime) < MAP_WEATHER_USER_MIN_INTERVAL) {
        return; // too soon — skip without showing fallback
    }

    // ── Step 5: fire the API call ─────────────────────────────────────────────
    _mapWeatherLastFetchTime = now;
    fetchWeatherForCoords(lat, lon).then(w => {
        if (!w) return;
        _applyMapWeatherData(w);
        // Notify currency system of the resolved country code
        if (typeof notifyWeatherCountryForCurrency === 'function' && w.country) {
            const cityLabel = w.city ? `${w.city}, ${w.country}` : w.country;
            notifyWeatherCountryForCurrency(w.country, cityLabel);
        }
    });
}



// ================================================================
//  STARGAZING HEATMAP OVERLAY
//  ─────────────────────────
//  • Light-pollution tile layer  (djlorenz.github.io, z-index 350)
//  • Cloud/seeing canvas overlay (z-index 400, mix-blend-mode:screen)
//  • Fibonacci spiral sampling   (adaptive point count by radius)
//  • Open-Meteo current weather  (1 fetch per grid point)
// ================================================================

// ── Globals ──────────────────────────────────────────────────────
let _sgOverlayEnabled   = false;
let _sgLpTileLayer      = null;   // Leaflet light-pollution tile layer
let _sgHeatCanvas       = null;   // <canvas> element over the map
let _sgHeatSamples      = [];     // [{ lat, lon, score }] last drawn set
let _sgOverlayRadiusKm  = 150;    // current radius (km)
let _sgFetchController  = null;   // AbortController for in-flight grid fetch
let _sgDrawPending      = false;  // rAF guard
let _sgShowLabels       = false;  // draw score % on each blob point
let _sgLabelHitboxes    = [];     // [{x,y,lat,lon,score,r}] for click-to-zoom
let _sgLpTileFetchMap    = new Map(); // session cache: tileUrl → Promise<ImageData>
let _sgCenterAodMod      = 1.0;  // aerosol optical depth modifier (1.0 = clean air)
let _sgCenter7TimerMod   = 1.0;  // 7Timer ASTRO cross-calibration modifier (0.7–1.0)
let _sgCenterSolarAlt    = -90;  // current solar altitude at grid centre (degrees)
let _sgCenterDarknessMod = 1.0;  // 0.05 (day) → 1.0 (astronomical night)
let _sgTonightIndices    = [];   // [{index, timeStr}] — tonight's astronomical night hours in the 48-h hourly forecast
let _sgSpotDetailData    = null; // last hitbox tapped for bottom HUD
// UX-D-08 (batch 31, 23 Dec 2026): "Colours" hides only the colour (blobs + light-pollution tiles); labels stay.
let _sgShowColours       = true;
// UX-D-11 (batch 31, 23 Dec 2026): honest grid status. Before: a fixed 4 s "Fetching grid data…" timer, failed
// points scored with default weather (cloud 50, humidity 70) and drawn like real ones, errors only in the console.
// Now: a counted state read by aap.js (sgPaintOverlayStatus): loading "12 of 27", partial "18 of 27 · Retry missing",
// total failure / busy (429) / offline with Retry; failed points are left out, never guessed.
let _sgGrid = { phase: 'idle', total: 0, done: 0, ok: 0, failed: [], busy: false, at: null, key: '' };
function _sgGridCount(radiusKm) {
    return radiusKm <= 50 ? 13 : radiusKm <= 100 ? 19 : radiusKm <= 200 ? 27 : radiusKm <= 400 ? 37 : 49;
}
function _sgNotifyGrid() { if (typeof sgPaintOverlayStatus === 'function') { try { sgPaintOverlayStatus(_sgGrid); } catch (e) { console.warn(e); } } }

// ── UX-D-26 (batch 19, 21 Dec 2026): collapsible map credit ─────────
var _s2gAttrCtrl = null;
function _s2gBuildCreditToggle(ctrl) {
    const box = ctrl && ctrl.getContainer && ctrl.getContainer();
    if (!box || box.dataset.s2g) return;
    box.dataset.s2g = '1';
    box.id = 's2gMapCreditText';
    const wrap = L.DomUtil.create('div', 's2g-map-credit leaflet-control');
    box.parentNode.insertBefore(wrap, box);
    const btn = L.DomUtil.create('button', 's2g-map-credit-btn', wrap);
    btn.type = 'button';
    btn.textContent = '©';
    btn.setAttribute('aria-label', 'Map and data credits');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', 's2gMapCreditText');
    wrap.appendChild(box);
    L.DomEvent.disableClickPropagation(wrap);
    L.DomEvent.disableScrollPropagation(wrap);
    const set = open => { wrap.classList.toggle('is-open', open); btn.setAttribute('aria-expanded', open ? 'true' : 'false'); };
    btn.addEventListener('click', () => set(!wrap.classList.contains('is-open')));
    wrap.addEventListener('keydown', e => { if (e.key === 'Escape' && wrap.classList.contains('is-open')) { e.stopPropagation(); set(false); btn.focus(); } });
    if (leafletMapInstance) leafletMapInstance.on('movestart', () => set(false));
}

// ── UX-D-12 (batch 19, 21 Dec 2026): overlay clock in the place's local time ─────────
// The grid is fetched with timezone=UTC (its hour indices are UTC-based), and the legend/HUD printed those
// UTC hours bare ("18:00–20:00" for a 7–9 PM window in Paris). The centre's IANA zone now comes free with the
// AOD request (timezone=auto); labels are formatted in that zone, 12-hour like the weather sheet, with the zone
// tag when it differs from the phone ("7 – 9 PM CET").
var _sgOverlayTz = null;   // { tz, abbr } for the overlay centre
function _sgOverlayZone() {
    if (_sgOverlayTz) return _sgOverlayTz;
    if (typeof _s2gPlaceTz !== 'undefined' && _s2gPlaceTz) return _s2gPlaceTz;
    return null;   // unknown → phone's clock, labelled as such
}
function _sgFmtUtcHour(timeStr) {
    if (!timeStr) return '--';
    const d = new Date(timeStr + ':00Z');
    const z = _sgOverlayZone();
    return (typeof _s2gFmtHourIn === 'function') ? _s2gFmtHourIn(d, z ? z.tz : undefined) : timeStr.slice(11, 16) + ' UTC';
}
function _sgZoneTag() {
    const z = _sgOverlayZone();
    if (!z) return '';
    return (typeof _s2gTzDiffers === 'function' && _s2gTzDiffers(z.tz)) ? ' ' + _s2gTzAbbr(z.tz, z.abbr) : '';
}
/** "7 – 9 PM CET" (shared AM/PM collapsed) */
function _sgFmtUtcRange(a, b) {
    let s = _sgFmtUtcHour(a), e = _sgFmtUtcHour(b);
    const ps = s.slice(-2), pe = e.slice(-2);
    if (ps === pe && /M$/.test(ps)) s = s.slice(0, -3);
    return `${s} – ${e}${_sgZoneTag()}`;
}

// ── Public: activate overlay ─────────────────────────────────────
function sgActivateOverlay(radiusKm) {
    if (!leafletMapInstance) return;
    radiusKm = radiusKm || _sgOverlayRadiusKm;
    _sgOverlayRadiusKm = radiusKm;
    _sgOverlayEnabled  = true;

    // 1. Light-pollution tile layer
    if (!_sgLpTileLayer) {
        _sgLpTileLayer = L.tileLayer(
            'https://djlorenz.github.io/astronomy/lp2022/overlay/tiles/{z}/{x}/{y}.png',
            {
                // UX-D-26 (batch 19): credit the atlas actually used (was "Falchi LP 2022")
                attribution: 'Light pollution © <a href="https://djlorenz.github.io/astronomy/lp2022/" target="_blank" rel="noopener">David J. Lorenz, atlas 2022</a>',
                opacity:  0.55,
                maxZoom:  12,
                minZoom:  3,
                zIndex:   350
            }
        );
    }
    if (_sgShowColours && !leafletMapInstance.hasLayer(_sgLpTileLayer)) {   // UX-D-08 (batch 31)
        _sgLpTileLayer.addTo(leafletMapInstance);
    }

    // 2. Canvas overlay
    _sgEnsureCanvas();

    // 3. Map event listeners for redraw
    leafletMapInstance.off('moveend zoomend', _sgOnMapMove);
    leafletMapInstance.on ('moveend zoomend', _sgOnMapMove);

    // 4. Initial fetch + draw
    _sgGrid.key = '';   // UX-D-11 (batch 31): always fetch on activation
    _sgRefresh();
}

// ── Public: deactivate overlay ───────────────────────────────────
function sgDeactivateOverlay() {
    _sgOverlayEnabled = false;

    // Abort any pending fetch
    if (_sgFetchController) {
        _sgFetchController.abort();
        _sgFetchController = null;
    }

    // Remove tile layer
    if (_sgLpTileLayer && leafletMapInstance && leafletMapInstance.hasLayer(_sgLpTileLayer)) {
        leafletMapInstance.removeLayer(_sgLpTileLayer);
    }

    // Remove event listener
    if (leafletMapInstance) {
        leafletMapInstance.off('moveend zoomend', _sgOnMapMove);
    }

    // Clear canvas
    if (_sgHeatCanvas) {
        const ctx = _sgHeatCanvas.getContext('2d');
        ctx.clearRect(0, 0, _sgHeatCanvas.width, _sgHeatCanvas.height);
        _sgHeatCanvas.style.display = 'none';
    }

    _sgHeatSamples = [];
    sgHideSpotDetail();
    _sgGrid = { phase: 'idle', total: 0, done: 0, ok: 0, failed: [], busy: false, at: null, key: '' };   // UX-D-11 (batch 31): closing mid-fetch clears the status
    _sgNotifyGrid();
}

// ── Public: update radius and refresh ────────────────────────────
function sgUpdateOverlayRadius(km) {
    if (km === _sgOverlayRadiusKm && _sgGrid.phase !== 'failed') return;   // UX-D-08 (batch 31): same radius → no refetch
    _sgOverlayRadiusKm = km;
    if (_sgOverlayEnabled) _sgRefresh();
}

// ── Internal: ensure canvas exists as a direct child of .leaflet-container
//
//  WHY NOT createPane():
//    createPane() adds the element inside .leaflet-map-pane which (a) has
//    no explicit CSS width/height so width:100% resolves to 0, and (b)
//    receives Leaflet's pan transform so the canvas scrolls with the tiles.
//
//  CORRECT APPROACH:
//    Append the canvas directly to .leaflet-container (position:relative,
//    overflow:hidden).  The canvas is position:absolute top/left 0 and its
//    drawing-surface size equals the container's pixel dimensions.
//    latLngToContainerPoint() already returns coords relative to this same
//    container so the mapping is exact, no transforms needed.
// ────────────────────────────────────────────────────────────────────────
function _sgEnsureCanvas() {
    if (!leafletMapInstance) return;
    const lc = leafletMapInstance.getContainer();  // .leaflet-container
    if (!lc) return;

    if (!_sgHeatCanvas) {
        _sgHeatCanvas = document.createElement('canvas');
        _sgHeatCanvas.id = 'sg-heat-canvas';
        // Positioned over the map; NO CSS width/height — the drawing
        // surface (set by .width/.height attrs) controls display size.
        _sgHeatCanvas.style.cssText =
            'position:absolute;top:0;left:0;z-index:450;' +
            'pointer-events:none;display:block;opacity:0.82;';
        lc.appendChild(_sgHeatCanvas);

        // UX-D-10 / register B-2 (18 Dec 2026): the canvas never takes pointer events. Label taps
        // are hit-tested from the MAP's click event instead, so pan, pinch and marker taps always
        // reach Leaflet. Before: with labels on, the full-size canvas switched to
        // pointer-events:auto and sat on top of the map.
        leafletMapInstance.on('click', (ev) => {
            if (!_sgOverlayEnabled || !_sgShowLabels || _sgLabelHitboxes.length === 0) return;
            if (!_sgHeatCanvas || _sgHeatCanvas.style.display === 'none') return;
            const cx = ev.containerPoint.x;
            const cy = ev.containerPoint.y;
            let closest = null, minDist = Infinity;
            _sgLabelHitboxes.forEach(h => {
                const d = Math.hypot(cx - h.x, cy - h.y);
                if (d < minDist && d <= h.r) { minDist = d; closest = h; }
            });
            if (closest && leafletMapInstance) {
                leafletMapInstance.setView(
                    L.latLng(closest.lat, closest.lon), 15, { animate: true }
                );
                // Show bottom HUD with tonight's detail for this spot
                sgShowSpotDetail(closest);
            }
        });
    }
    _sgHeatCanvas.style.display = 'block';
    _sgSyncCanvasSize();
}

// Set canvas drawing-surface dimensions to match the map container.
// Because there is no CSS width/height override, the canvas will
// visually display at exactly canvas.width × canvas.height pixels.
function _sgSyncCanvasSize() {
    if (!_sgHeatCanvas || !leafletMapInstance) return;
    const lc = leafletMapInstance.getContainer();
    if (!lc) return;
    const w = lc.offsetWidth  || lc.clientWidth  || 375;
    const h = lc.offsetHeight || lc.clientHeight || 600;
    // Only reset when size changed — resetting clears the drawing surface
    if (_sgHeatCanvas.width  !== w) _sgHeatCanvas.width  = w;
    if (_sgHeatCanvas.height !== h) _sgHeatCanvas.height = h;
}

// ── Internal: map move/zoom handler ──────────────────────────────
function _sgOnMapMove() {
    if (!_sgOverlayEnabled) return;
    // Redraw existing samples instantly on pan/zoom (screen coords change)
    if (_sgHeatSamples.length > 0) {
        _sgDrawHeatCanvas();
    } else {
        // Still fetching — redraw the loading ring at new screen position
        const { lat, lon } = _sgGetGpsCenter();
        _sgDrawLoadingRing(lat, lon);
    }
    // Debounced refresh only if user actually changes view significantly
    // UX-D-11 (batch 31, 23 Dec 2026): only when the centre or radius really changed. Before: every pan/zoom
    // refetched the whole grid (13–49 Open-Meteo calls) even though the centre is the GPS point.
    clearTimeout(_sgOnMapMove._t);
    _sgOnMapMove._t = setTimeout(() => { if (_sgGridKey() !== _sgGrid.key) _sgRefresh(); }, 800);
}

// ── Internal: resolve best-available coords (GPS > cache > map centre)
function _sgGetGpsCenter() {
    // Same place rule as the weather panel (trip city unless you're there)
    if (typeof getPlaceTarget === 'function') {
        const pt = getPlaceTarget();
        if (pt) return { lat: pt.lat, lon: pt.lon };
    }
    // userLat/userLon and cachedUserCoords are globals from aap.js
    if (typeof userLat !== 'undefined' && userLat && typeof userLon !== 'undefined' && userLon) {
        return { lat: userLat, lon: userLon };
    }
    if (typeof cachedUserCoords !== 'undefined' && cachedUserCoords &&
        cachedUserCoords.lat && cachedUserCoords.lon) {
        return { lat: cachedUserCoords.lat, lon: cachedUserCoords.lon };
    }
    const c = leafletMapInstance.getCenter();
    return { lat: c.lat, lon: c.lng };
}

// ═══════════════════════════════════════════════════════════════════
//  LIGHT POLLUTION TILE SAMPLING (Falchi 2022 via djlorenz.github.io)
//  ─────────────────────────────────────────────────────────────────
//  Reads the pixel colour at a lat/lon from the LP overlay tiles and
//  maps it to a Bortle-scale value (1–9).  Uses a session-scoped
//  ImageData cache (_sgLpTileFetchMap) so nearby points that fall on
//  the same tile share a single fetch.
//
//  CORS: GitHub Pages sends Access-Control-Allow-Origin:* for public
//  repos.  We use img.crossOrigin='anonymous' so the canvas stays
//  uncontaminated and getImageData() succeeds.
// ═══════════════════════════════════════════════════════════════════

// Slippy-map tile coordinates for a lat/lon at a given zoom
function _sgLatLonToTileXY(lat, lon, zoom) {
    const n  = Math.pow(2, zoom);
    const x  = Math.floor((lon + 180) / 360 * n);
    const lr = lat * Math.PI / 180;
    const y  = Math.floor((1 - Math.log(Math.tan(lr) + 1 / Math.cos(lr)) / Math.PI) / 2 * n);
    return { x, y };
}

// Pixel offset (0–255) within the 256×256 tile for a given lat/lon
function _sgLatLonToTilePixel(lat, lon, zoom) {
    const n              = Math.pow(2, zoom);
    const { x: tx, y: ty } = _sgLatLonToTileXY(lat, lon, zoom);
    const pixX  = Math.floor((lon + 180) / 360 * n * 256) - tx * 256;
    const lr    = lat * Math.PI / 180;
    const pixY  = Math.floor((1 - Math.log(Math.tan(lr) + 1 / Math.cos(lr)) / Math.PI) / 2 * n * 256) - ty * 256;
    return {
        tileX: tx, tileY: ty,
        pixX:  Math.max(0, Math.min(255, pixX)),
        pixY:  Math.max(0, Math.min(255, pixY))
    };
}

// Fetch a tile and cache the full ImageData for the session.
// Returns null on error (treat as Bortle 1 = pristine dark sky).
function _sgFetchLpTileImageData(tileX, tileY, zoom, signal) {
    const url = `https://djlorenz.github.io/astronomy/lp2022/overlay/tiles/${zoom}/${tileX}/${tileY}.png`;
    if (_sgLpTileFetchMap.has(url)) return _sgLpTileFetchMap.get(url);

    const promise = fetch(url, { signal })
        .then(r => r.ok ? r.blob() : null)
        .then(blob => {
            if (!blob) return null;
            // Use createImageBitmap so we never need a blob URL or crossOrigin attribute.
            // Blob URLs are same-origin by definition — setting crossOrigin on them
            // confuses the browser and can silently prevent getImageData from working.
            return createImageBitmap(blob).then(bitmap => {
                const c   = document.createElement('canvas');
                c.width   = c.height = 256;
                const ctx = c.getContext('2d');
                ctx.drawImage(bitmap, 0, 0);
                try { return ctx.getImageData(0, 0, 256, 256); }
                catch (_) { return null; }
            }).catch(() => null);
        })
        .catch(err => { if (err.name === 'AbortError') throw err; return null; });

    _sgLpTileFetchMap.set(url, promise);
    return promise;
}

// Sample one point → Bortle 1–9 (null on any failure)
// Tries zoom 11 (~78 m/px) first for best accuracy, falls back to 9 then 7
// in case the high-zoom tile doesn't exist for the requested location.
async function _sgSampleBortle(lat, lon, signal) {
    try {
        for (const zoom of [11, 9, 7]) {
            const { tileX, tileY, pixX, pixY } = _sgLatLonToTilePixel(lat, lon, zoom);
            const imageData = await _sgFetchLpTileImageData(tileX, tileY, zoom, signal);
            if (!imageData) continue;  // 404 or decode failure — try next zoom
            const i = (pixY * 256 + pixX) * 4;
            return _sgRgbToBortle(
                imageData.data[i], imageData.data[i+1],
                imageData.data[i+2], imageData.data[i+3]
            );
        }
        return null;  // all zoom levels failed — fall back to atmospheric score
    } catch (err) {
        if (err.name === 'AbortError') throw err;
        return null;
    }
}

// Map djlorenz Falchi 2022 tile pixel colour → Bortle scale 1–9.
// The overlay uses a hue-progression palette (empirically matched to
// the colorbar at djlorenz.github.io/astronomy/lp/colors.html):
//   near-transparent / black → 1 (pristine)
//   indigo / violet (260–300°) → 2
//   blue   (200–260°)          → 2–3
//   cyan   (160–200°)          → 3
//   green  (110–160°)          → 3–4
//   yellow-green (75–110°)     → 4
//   yellow (55–75°)            → 5
//   orange (40–55°)            → 6
//   orange-red (20–40°)        → 7
//   red    (0–20° / 340–360°)  → 8
//   bright white               → 9
function _sgRgbToBortle(r, g, b, a) {
    if (a < 20 || (r < 20 && g < 20 && b < 20)) return 1;   // transparent / black

    const rf = r / 255, gf = g / 255, bf = b / 255;
    const max = Math.max(rf, gf, bf);
    const min = Math.min(rf, gf, bf);
    const lum = rf * 0.299 + gf * 0.587 + bf * 0.114;       // perceived brightness

    if (lum > 0.80 && (max - min) < 0.25) return 9;         // near-white = city centre

    let hue = 0;
    if (max !== min) {
        const d = max - min;
        if      (max === rf) hue = 60 * (((gf - bf) / d) % 6);
        else if (max === gf) hue = 60 *  ((bf - rf) / d + 2);
        else                 hue = 60 *  ((rf - gf) / d + 4);
        if (hue < 0) hue += 360;
    }

    if (hue <  20 || hue >= 340) return 8;   // red
    if (hue <  40)               return 7;   // orange-red
    if (hue <  55)               return 6;   // orange
    if (hue <  75)               return 5;   // yellow
    if (hue < 110)               return 4;   // yellow-green
    if (hue < 160)               return 3;   // green → cyan
    if (hue < 260)               return 2;   // blue
    return 2;                                // indigo / violet
}

// Bortle 1–9 → quality score 0–100 (linear: 1=100, 9=0)
function _sgBortleToScore(bortle) {
    return Math.max(0, Math.min(100, (9 - bortle) / 8 * 100));
}

// ─────────────────────────────────────────────────────────────────
//  MOON ILLUMINATION  (simple synodic approximation, no deps)
//  Returns 0 (new moon) → 1 (full moon)
// ─────────────────────────────────────────────────────────────────
function _sgMoonIllumination() {
    // Known new moon: 2000-01-06T18:14:00Z
    const epoch   = 946_727_640_000;   // ms
    const synodic =  29.53058867 * 86_400_000;
    const phase   = ((Date.now() - epoch) % synodic + synodic) % synodic / synodic;
    return (1 - Math.cos(phase * 2 * Math.PI)) / 2;
}

// ─────────────────────────────────────────────────────────────────
//  AEROSOL OPTICAL DEPTH  (fetched once at grid centre)
//  air-quality-api.open-meteo.com — free, no key needed.
//  Updates _sgCenterAodMod (global multiplier 0.65–1.0).
// ─────────────────────────────────────────────────────────────────
async function _sgFetchCenterAod(lat, lon, signal) {
    try {
        const url  = `https://air-quality-api.open-meteo.com/v1/air-quality` +
                     `?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}` +
                     `&current=aerosol_optical_depth,dust&timezone=auto`;
        const resp = await fetch(url, { signal });
        if (!resp.ok) return;
        const json = await resp.json();
        // UX-D-12 (batch 19): the centre's zone (timezone=auto) for overlay time labels
        if (json && json.timezone) _sgOverlayTz = { tz: json.timezone, abbr: json.timezone_abbreviation || '' };
        const aod  = json?.current?.aerosol_optical_depth ?? 0.1;
        const dust = json?.current?.dust                  ?? 0;   // µg/m³

        // AOD penalty: 0.1=clean, 0.3=slight haze, 0.6=moderate, 1.0+=heavy smoke
        const aodMod = aod <= 0.10 ? 1.00
                     : aod <= 0.30 ? 1.00 - (aod - 0.10) * 0.50   // → 0.90
                     : aod <= 0.60 ? 0.90 - (aod - 0.30) * 0.33   // → 0.80
                     : aod <= 1.00 ? 0.80 - (aod - 0.60) * 0.375  // → 0.65
                     : 0.65;
        // Surface dust (Saharan events etc.)
        const dustMod = dust > 100 ? 0.80 : dust > 50 ? 0.90 : dust > 20 ? 0.95 : 1.00;
        _sgCenterAodMod = aodMod * dustMod;
        console.log(`[SG-Heatmap] AOD=${aod.toFixed(3)} dust=${dust} → aodMod=${_sgCenterAodMod.toFixed(3)}`);
    } catch (e) {
        if (e.name !== 'AbortError') _sgCenterAodMod = 1.0;   // assume clean on error
    }
}

// ═══════════════════════════════════════════════════════════════════
//  SOLAR ALTITUDE  (determines astronomical darkness, no API needed)
//  ─────────────────────────────────────────────────────────────────
//  Accurate to ±0.5° — sufficient for twilight classification.
//  Based on: Astronomical Algorithms, Jean Meeus (simplified).
// ═══════════════════════════════════════════════════════════════════
function _sgComputeSolarAltitude(lat, lon, dateObj) {
    const now  = (dateObj instanceof Date) ? dateObj : new Date();
    // Julian date
    const JD   = now.getTime() / 86400000 + 2440587.5;
    const n    = JD - 2451545.0;
    // Mean longitude and mean anomaly (degrees)
    const L    = ((280.460 + 0.9856474 * n) % 360 + 360) % 360;
    const g    = ((357.528 + 0.9856003 * n) % 360 + 360) % 360;
    const gr   = g * Math.PI / 180;
    // Ecliptic longitude (degrees → radians)
    const lam  = (L + 1.915 * Math.sin(gr) + 0.020 * Math.sin(2 * gr)) * Math.PI / 180;
    // Obliquity of ecliptic (radians)
    const eps  = (23.439 - 0.0000004 * n) * Math.PI / 180;
    // Declination
    const sinDec = Math.sin(eps) * Math.sin(lam);
    const dec    = Math.asin(sinDec);
    // Greenwich Mean Sidereal Time (degrees) then Local Hour Angle
    const GMST = ((6.697375 + 0.0657098242 * n) % 24 + 24) % 24;
    const LST  = ((GMST + now.getUTCHours() + now.getUTCMinutes() / 60 +
                   now.getUTCSeconds() / 3600) % 24 * 15 + lon + 360) % 360;
    const RA   = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)) * 180 / Math.PI;
    const HA   = ((LST - ((RA % 360) + 360) % 360 + 360) % 360) * Math.PI / 180;
    const latr = lat * Math.PI / 180;
    const sinAlt = Math.sin(dec) * Math.sin(latr) +
                   Math.cos(dec) * Math.cos(latr) * Math.cos(HA);
    return Math.asin(Math.max(-1, Math.min(1, sinAlt))) * 180 / Math.PI;
}

// Darkness fraction: 0.05 (midday) → 1.0 (true astronomical night)
function _sgDarknessModifier(altDeg) {
    if (altDeg >   0) return 0.05;   // daytime — sky completely washed out
    if (altDeg > - 6) return 0.25;   // civil twilight
    if (altDeg > -12) return 0.60;   // nautical twilight
    if (altDeg > -18) return 0.85;   // astronomical twilight
    return 1.0;                       // full astronomical night
}

// Human-readable darkness label + colour class — used to update the legend pill.
// lat/lon are optional; when provided the sun's direction (rising vs setting)
// is used to distinguish Sunrise from Sunset and Dawn from Dusk.
function _sgDarknessLabel(altDeg, lat, lon) {
    // Determine if sun is moving up (rising) or down (setting)
    let rising = false;
    if (lat !== undefined && lon !== undefined && altDeg > -18 && altDeg <= 0) {
        const prevAlt = _sgComputeSolarAltitude(lat, lon,
            new Date(Date.now() - 30 * 60000));   // 30 min ago
        rising = altDeg > prevAlt;
    }

    if (altDeg >   0) return { text: 'Daytime', cls: 'text-amber-400' };

    // Civil twilight  (0° → -6°)
    if (altDeg > -6) return rising
        ? { text: 'Sunrise', cls: 'text-orange-300' }
        : { text: 'Sunset',  cls: 'text-orange-400' };

    // Nautical + astronomical twilight  (-6° → -18°)
    if (altDeg > -18) return rising
        ? { text: 'Dawn', cls: 'text-violet-300' }
        : { text: 'Dusk', cls: 'text-violet-300' };

    // True astronomical night
    const hr = new Date().getHours();   // device local hour
    if (hr >= 23 || hr < 3) return { text: 'Midnight', cls: 'text-violet-200' };
    return                           { text: 'Night',    cls: 'text-violet-200' };
}

// ─────────────────────────────────────────────────────────────────
//  TONIGHT'S ASTRONOMICAL NIGHT WINDOW  (pure math, no API)
//  Finds which hourly-forecast indices (0-47, UTC midnight base)
//  correspond to solar altitude < -18° and are still in the future.
//  Returns [{index, timeStr}] used by _sgFetchGridScores.
// ─────────────────────────────────────────────────────────────────
function _sgComputeTonightHourIndices(lat, lon) {
    const now    = new Date();
    const base   = new Date(Date.UTC(
        now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()
    ));
    const result = [];
    for (let i = 0; i < 48; i++) {
        const t = new Date(base.getTime() + i * 3600000);
        if (t.getTime() <= now.getTime()) continue;   // skip past hours
        if (result.length >= 14) break;                // cap at 14 dark hours
        const alt = _sgComputeSolarAltitude(lat, lon, t);
        if (alt < -18) {
            const y  = t.getUTCFullYear();
            const mo = String(t.getUTCMonth() + 1).padStart(2, '0');
            const d  = String(t.getUTCDate()).padStart(2, '0');
            const h  = String(t.getUTCHours()).padStart(2, '0');
            result.push({ index: i, timeStr: `${y}-${mo}-${d}T${h}:00` });
        }
    }
    return result;
}

// "2026-06-25T23:00" → "23:00"
function _sgFormatHourStr(timeStr) {
    if (!timeStr) return '--';
    return timeStr.slice(11, 16);
}

// Returns the best consecutive 2-hour window from an hourlyScores array
function _sgComputeTonightBestWindow(hourlyScores) {
    if (!hourlyScores || hourlyScores.length === 0) return null;
    if (hourlyScores.length === 1) {
        return { start: hourlyScores[0].timeStr, end: hourlyScores[0].timeStr, startIdx: 0,
                 label: _sgFmtUtcHour(hourlyScores[0].timeStr) + _sgZoneTag() };   // UX-D-12 (batch 19)
    }
    let bestSum = -1, bestIdx = 0;
    for (let i = 0; i < hourlyScores.length - 1; i++) {
        const sum = (hourlyScores[i].score || 0) + (hourlyScores[i + 1]?.score || 0);
        if (sum > bestSum) { bestSum = sum; bestIdx = i; }
    }
    const endIdx = Math.min(bestIdx + 2, hourlyScores.length - 1);
    return {
        start:    hourlyScores[bestIdx].timeStr,
        end:      hourlyScores[endIdx].timeStr,
        startIdx: bestIdx,
        label:    _sgFmtUtcRange(hourlyScores[bestIdx].timeStr, hourlyScores[endIdx].timeStr)   // UX-D-12 (batch 19): was bare UTC "18:00–20:00"
    };
}

// Moon phase name + FA icon class + illumination %
function _sgMoonPhaseName() {
    const epoch   = 946_727_640_000;
    const synodic = 29.53058867 * 86_400_000;
    const phase   = ((Date.now() - epoch) % synodic + synodic) % synodic / synodic;
    const pct     = Math.round(_sgMoonIllumination() * 100);
    let name, faIcon;
    if      (phase < 0.03 || phase >= 0.97) { name = 'New Moon';      faIcon = 'fa-circle text-slate-600'; }
    else if (phase < 0.22)                   { name = 'Wax Crescent';  faIcon = 'fa-moon text-slate-300'; }
    else if (phase < 0.28)                   { name = '1st Quarter';   faIcon = 'fa-moon text-slate-200'; }
    else if (phase < 0.47)                   { name = 'Wax Gibbous';   faIcon = 'fa-moon text-yellow-200'; }
    else if (phase < 0.53)                   { name = 'Full Moon';     faIcon = 'fa-circle text-yellow-300'; }
    else if (phase < 0.72)                   { name = 'Wan Gibbous';   faIcon = 'fa-moon text-yellow-200'; }
    else if (phase < 0.78)                   { name = 'Last Quarter';  faIcon = 'fa-moon text-slate-200'; }
    else                                      { name = 'Wan Crescent'; faIcon = 'fa-moon text-slate-300'; }
    return { name, faIcon, pct };
}

// Update legend pill with moon phase + best window (called after grid fetch)
function _sgUpdateLegendPillInfo(centerHourlyScores) {
    const { faIcon, pct, name } = _sgMoonPhaseName();
    const moonEl = document.getElementById('sgMoonPhaseInfo');
    if (moonEl) {
        moonEl.innerHTML = `<i class="fa-solid ${faIcon.replace('text-','text-').split(' ').join(' ')} text-[8px]"></i>` +
                           `<span class="text-[8px] font-bold text-yellow-200">${pct}%</span>`;
        moonEl.title = name;
    }
    const win   = _sgComputeTonightBestWindow(centerHourlyScores);
    const winEl = document.getElementById('sgBestWindowInfo');
    if (winEl) winEl.textContent = win ? win.label : '--';
}

// ═══════════════════════════════════════════════════════════════════
//  7Timer! ASTRO CENTRE CALIBRATION
//  ─────────────────────────────────────────────────────────────────
//  Fetches 7Timer ASTRO for the grid centre (one request per refresh).
//  The seeing + transparency values cross-calibrate the Open-Meteo
//  atmospheric model against a purpose-built astronomical seeing model.
//  Result stored in _sgCenter7TimerMod (0.70–1.00).
// ═══════════════════════════════════════════════════════════════════
async function _sgFetch7TimerCalibration(lat, lon, signal) {
    try {
        const url  = `https://www.7timer.info/bin/astro.php` +
                     `?lon=${lon.toFixed(4)}&lat=${lat.toFixed(4)}` +
                     `&ac=0&lang=en&unit=metric&output=json&tzshift=0`;
        const resp = await fetch(url, { signal });
        if (!resp.ok) return;
        const json = await resp.json();
        if (!json?.dataseries?.length || !json.init) return;

        // Parse model init time and find the dataseries entry closest to now
        const init = String(json.init);
        const initDate = new Date(Date.UTC(
            parseInt(init.slice(0, 4)), parseInt(init.slice(4, 6)) - 1,
            parseInt(init.slice(6, 8)), parseInt(init.slice(8, 10))
        ));
        const hoursFromInit = (Date.now() - initDate.getTime()) / 3600000;
        const entry = json.dataseries.reduce((best, ds) =>
            Math.abs(ds.timepoint - hoursFromInit) < Math.abs(best.timepoint - hoursFromInit)
                ? ds : best
        );

        // seeing 1–7: 1=<0.5" (excellent) → 7=>2.5" (terrible) — lower is better
        const seeMods  = [1.0, 1.00, 0.95, 0.88, 0.78, 0.65, 0.50, 0.35];
        // transparency 1–7: 1=best → 7=worst
        const transMods = [1.0, 1.00, 0.95, 0.88, 0.78, 0.65, 0.50, 0.35];
        const seeM  = seeMods[ Math.max(1, Math.min(7, entry.seeing  ?? 4))] ?? 0.78;
        const traM  = transMods[Math.max(1, Math.min(7, entry.transparency ?? 4))] ?? 0.78;
        const calibMod = 0.5 * seeM + 0.5 * traM;

        // Blend: 7Timer contributes 30% of the calibration weight
        // (0.70 + 0.30 × calibMod) → range 0.805–1.00 for worst–best 7Timer conditions
        _sgCenter7TimerMod = 0.70 + 0.30 * calibMod;
        console.log(`[SG-Heatmap] 7Timer seeing=${entry.seeing} trans=${entry.transparency} → 7TimerMod=${_sgCenter7TimerMod.toFixed(3)}`);
    } catch (e) {
        if (e.name !== 'AbortError') _sgCenter7TimerMod = 1.0;  // neutral on error
    }
}

// ── Internal: full refresh (fetch + draw) ────────────────────────
function _sgGridKey() {
    const { lat, lon } = _sgGetGpsCenter();
    return `${(+lat).toFixed(3)},${(+lon).toFixed(3)},${_sgOverlayRadiusKm}`;
}
function _sgRefresh() {
    if (!_sgOverlayEnabled || !leafletMapInstance) return;

    const { lat, lon } = _sgGetGpsCenter();
    // UX-D-11 (batch 31): offline → say so instead of drawing nothing (refreshes itself on 'online')
    if (navigator.onLine === false) {
        if (_sgFetchController) _sgFetchController.abort();
        _sgHeatSamples = [];
        if (_sgHeatCanvas) _sgHeatCanvas.getContext('2d').clearRect(0, 0, _sgHeatCanvas.width, _sgHeatCanvas.height);
        _sgGrid = { phase: 'offline', total: 0, done: 0, ok: 0, failed: [], busy: false, at: null, key: '' };
        _sgNotifyGrid();
        return;
    }

    if (_sgFetchController) _sgFetchController.abort();
    _sgFetchController = new AbortController();
    const signal = _sgFetchController.signal;

    // ① Compute solar altitude synchronously (no network, no latency)
    _sgCenterSolarAlt    = _sgComputeSolarAltitude(lat, lon);
    _sgCenterDarknessMod = _sgDarknessModifier(_sgCenterSolarAlt);
    // Update the darkness status chip in the legend pill immediately
    const darknessEl = document.getElementById('sgDarknessStatus');
    if (darknessEl) {
        const { text, cls } = _sgDarknessLabel(_sgCenterSolarAlt, lat, lon);
        darknessEl.textContent = text;
        darknessEl.className   = `text-[8px] font-bold uppercase tracking-widest text-center mt-0.5 ${cls}`;
    }

    _sgOverlayTz = null;   // UX-D-12 (batch 19): re-read for the new centre (AOD response)
    // ② Compute tonight's astronomical night window (pure math, no API needed)
    _sgTonightIndices = _sgComputeTonightHourIndices(lat, lon);

    // ③ Clear session-scoped LP tile cache for fresh results
    _sgLpTileFetchMap.clear();

    const points = _sgSampleGrid(lat, lon, _sgOverlayRadiusKm);
    _sgSyncCanvasSize();
    _sgHeatSamples = [];   // UX-D-11 (batch 31): old blobs are not shown as the new place's data
    _sgDrawLoadingRing(lat, lon);
    const track = { total: points.length, done: 0, failed: [], busy: false, signal };
    _sgGrid = { phase: 'loading', total: points.length, done: 0, ok: 0, failed: [], busy: false, at: null, key: _sgGridKey() };
    _sgNotifyGrid();

    // ④ Run all three centre-calibration fetches in parallel with the grid:
    //    • AOD (aerosol optical depth)
    //    • 7Timer ASTRO seeing/transparency
    //    • Grid weather + LP tile scores
    // AOD and 7Timer write globals consumed by _sgPointScore.
    Promise.all([
        _sgFetchCenterAod(lat, lon, signal),
        _sgFetch7TimerCalibration(lat, lon, signal),
        _sgFetchGridScores(points, signal, track)
    ]).then(([,, samples]) => {
        if (!_sgOverlayEnabled || signal.aborted) return;
        _sgHeatSamples = samples;
        _sgFinishGrid(track, samples);
    }).catch(err => {
        if (err.name !== 'AbortError') {
            console.warn('[SG-Heatmap] fetch error:', err);
            if (!signal.aborted) { _sgHeatSamples = []; _sgFinishGrid({ total: points.length, failed: points.slice(), busy: false }, []); }
        }
    });
}

// UX-D-11 (batch 31): settle the grid state, update the legend from the centre (if it loaded) and draw
function _sgFinishGrid(track, samples) {
    const centre = samples.find(s => s.centre);
    _sgUpdateLegendPillInfo(centre && centre.hourlyScores?.length ? centre.hourlyScores : []);
    _sgGrid.total  = track.total;
    _sgGrid.done   = track.total;
    _sgGrid.ok     = samples.length;
    _sgGrid.failed = track.failed.slice();
    _sgGrid.busy   = !!track.busy;
    _sgGrid.at     = new Date();
    _sgGrid.phase  = !samples.length ? 'failed' : track.failed.length ? 'partial' : 'done';
    _sgDrawHeatCanvas();
    _sgNotifyGrid();
}

// UX-D-11 (batch 31): fetch only the areas that failed and merge them in (MI-39: retry the rest, not all 49)
function sgRetryMissingSky() {
    if (!_sgOverlayEnabled) return;
    if (_sgGrid.phase === 'failed' || _sgGrid.phase === 'offline' || !_sgGrid.failed.length) { _sgGrid.key = ''; _sgRefresh(); return; }
    if (_sgFetchController) _sgFetchController.abort();
    _sgFetchController = new AbortController();
    const signal = _sgFetchController.signal;
    const pts = _sgGrid.failed.slice();
    const total = _sgGrid.total, kept = _sgHeatSamples.slice();
    const track = { total: pts.length, done: 0, failed: [], busy: false, signal };
    _sgGrid.phase = 'loading'; _sgGrid.done = kept.length; _sgGrid.retry = true;
    _sgNotifyGrid();
    _sgFetchGridScores(pts, signal, track, kept.length).then(more => {
        if (!_sgOverlayEnabled || signal.aborted) return;
        _sgHeatSamples = kept.concat(more);
        _sgGrid.retry = false;
        _sgFinishGrid({ total, failed: track.failed, busy: track.busy }, _sgHeatSamples);
    }).catch(err => { if (err.name !== 'AbortError') console.warn('[SG-Heatmap] retry error:', err); });
}
window.addEventListener('online', () => { if (_sgOverlayEnabled && _sgGrid.phase === 'offline') { _sgGrid.key = ''; _sgRefresh(); } });

// ── Internal: instant loading ring before fetch completes ────────
function _sgDrawLoadingRing(lat, lon) {
    if (!_sgHeatCanvas || !leafletMapInstance) return;
    const ctx = _sgHeatCanvas.getContext('2d');
    ctx.clearRect(0, 0, _sgHeatCanvas.width, _sgHeatCanvas.height);
    const pt = leafletMapInstance.latLngToContainerPoint(L.latLng(lat, lon));
    const rPx = _sgKmToPixels(leafletMapInstance, lat, lon, _sgOverlayRadiusKm);
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, rPx, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(167,139,250,0.45)';
    ctx.lineWidth   = 2;
    ctx.setLineDash([8, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
}

// ── Internal: Fibonacci spiral sampling ──────────────────────────
// Returns array of { lat, lon } covering a circle of radiusKm
function _sgSampleGrid(centerLat, centerLon, radiusKm) {
    // Adaptive point count
    let n;
    if      (radiusKm <= 50)  n = 13;
    else if (radiusKm <= 100) n = 19;
    else if (radiusKm <= 200) n = 27;
    else if (radiusKm <= 400) n = 37;
    else                      n = 49;

    const golden = Math.PI * (3 - Math.sqrt(5)); // golden angle
    const R_EARTH = 6371;
    const points  = [];

    // Always include centre
    points.push({ lat: centerLat, lon: centerLon, centre: true });

    for (let i = 1; i < n; i++) {
        const r     = radiusKm * Math.sqrt(i / (n - 1));
        const theta = i * golden;

        // Convert polar (r, theta) on the sphere to lat/lon offset
        const dLat = (r / R_EARTH) * (180 / Math.PI) * Math.cos(theta);
        const dLon = (r / R_EARTH) * (180 / Math.PI) * Math.sin(theta)
                     / Math.cos(centerLat * Math.PI / 180);

        points.push({
            lat: Math.max(-85, Math.min(85, centerLat + dLat)),
            lon: ((centerLon + dLon + 540) % 360) - 180
        });
    }
    return points;
}

// ── Internal: extract one hour's weather object from hourly arrays ───────────
function _sgExtractHourlySlot(hourly, index) {
    if (!hourly) return null;
    const idx = Math.max(0, Math.min(index, (hourly.time?.length ?? 1) - 1));
    return {
        cloud_cover:          hourly.cloud_cover?.[idx]          ?? 50,
        precipitation:        hourly.precipitation?.[idx]        ?? 0,
        relative_humidity_2m: hourly.relative_humidity_2m?.[idx] ?? 70,
        temperature_2m:       hourly.temperature_2m?.[idx]       ?? 15,
        dew_point_2m:         hourly.dew_point_2m?.[idx]         ?? 10,
        wind_speed_10m:       hourly.wind_speed_10m?.[idx]       ?? 5,
        wind_speed_80m:       hourly.wind_speed_80m?.[idx]       ?? 10,
        wind_speed_180m:      hourly.wind_speed_180m?.[idx]      ?? 12,
        weather_code:         hourly.weather_code?.[idx]         ?? 0,
    };
}

// ── Internal: fetch tonight's hourly forecast for each grid point ─────────────
// Replaces current-conditions mode with a 48-h hourly forecast.
// If no tonight hours are available (polar summer / early morning), falls back
// to the current UTC hour in the hourly data.
async function _sgFetchGridScores(points, signal, track, doneOffset = 0) {
    const FIELDS = 'cloud_cover,precipitation,relative_humidity_2m,' +
                   'temperature_2m,dew_point_2m,' +
                   'wind_speed_10m,wind_speed_80m,wind_speed_180m,weather_code';

    const nightIndices = _sgTonightIndices;   // [{index, timeStr}] set in _sgRefresh
    const hasNight     = nightIndices.length > 0;

    // Fallback index when no astronomical night is found (polar summer / daytime)
    const now          = new Date();
    const base         = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const fallbackIdx  = Math.min(47, Math.floor((now.getTime() - base.getTime()) / 3600000));

    // Kick off ALL LP tile fetches immediately — they run in parallel
    const bortleJobs = points.map(pt =>
        _sgSampleBortle(pt.lat, pt.lon, signal).catch(() => null)
    );

    const results = [];
    const CHUNK   = 5;

    for (let i = 0; i < points.length; i += CHUNK) {
        const slice = points.slice(i, i + CHUNK);

        const [weatherBatch, bortleSlice] = await Promise.all([
            Promise.allSettled(
                slice.map(pt =>
                    fetch(
                        `https://api.open-meteo.com/v1/forecast` +
                        `?latitude=${pt.lat.toFixed(4)}&longitude=${pt.lon.toFixed(4)}` +
                        `&hourly=${FIELDS}&forecast_days=2&wind_speed_unit=ms&timezone=UTC`,
                        { signal }
                    )
                    .then(r => { if (r.status === 429 && track) track.busy = true; return r.ok ? r.json() : null; })
                    .then(j => (j && j.hourly && Array.isArray(j.hourly.time) && j.hourly.time.length) ? j : null)   // UX-D-11: empty = missing
                    .catch(() => null)
                )
            ),
            Promise.all(bortleJobs.slice(i, i + CHUNK))
        ]);

        if (signal && signal.aborted) throw new DOMException('Aborted', 'AbortError');
        slice.forEach((pt, j) => {
            const json   = weatherBatch[j].status === 'fulfilled' ? weatherBatch[j].value : null;
            const bortle = bortleSlice[j] ?? null;
            if (track) track.done++;
            // UX-D-11 (batch 31, 23 Dec 2026): no weather → this area is left out (and listed for "Retry missing").
            // Before: scored with default weather (cloud 50, humidity 70) and drawn like real data.
            if (!json) { if (track) track.failed.push(pt); return; }
            const elev   = json?.elevation ?? 0;
            const hourly = json?.hourly   || null;

            const hourlyScores = [];
            let score;

            if (hasNight && hourly) {
                // Score every tonight hour — darkness mod forced to 1.0 (it IS night)
                nightIndices.forEach(({ index: idx, timeStr }) => {
                    const h = _sgExtractHourlySlot(hourly, idx);
                    hourlyScores.push({
                        timeStr,
                        score:    _sgPointScore(h, bortle, elev, 1.0, (() => {   // batch 34: moon up at this point + hour?
                            if (typeof s2gMoonGlare !== 'function') return null;
                            const g = s2gMoonGlare(new Date(Date.parse(timeStr + ':00Z') + 30 * 60000), pt.lat, pt.lon, _sgMoonIllumination());
                            return g ? g.glare : null; })()),
                        cloud:    h?.cloud_cover          ?? null,
                        humidity: h?.relative_humidity_2m ?? null,
                    });
                });
                score = hourlyScores.reduce((a, b) => a + b.score, 0) / hourlyScores.length;
                // UX-D-09 follow-up (batch 23, 22 Dec 2026): the night's average cloud is a ceiling too, as in Tonight's sky
                const cl = hourlyScores.filter(x => x.cloud != null);
                if (cl.length && typeof _sgCloudCap === 'function') score = Math.min(score, _sgCloudCap(cl.reduce((a, x) => a + x.cloud, 0) / cl.length));
            } else {
                // Fallback: use current hour (daytime or polar summer)
                const h = hourly ? _sgExtractHourlySlot(hourly, fallbackIdx) : null;
                score = _sgPointScore(h, bortle, elev);
            }

            results.push({
                centre: !!pt.centre,   // UX-D-11 (batch 31): legend info comes from the centre only if it loaded
                lat:   pt.lat,
                lon:   pt.lon,
                score: Math.max(0, Math.min(100, score)),
                bortle,
                hourlyScores
            });
        });

        if (track && _sgGrid.phase === 'loading') { _sgGrid.done = doneOffset + track.done; _sgNotifyGrid(); }   // UX-D-11: "12 of 27"
        if (i + CHUNK < points.length) await new Promise(res => setTimeout(res, 80));
    }
    return results;
}

// ── Internal: full multi-modal point score ───────────────────────
//
//  DATA SOURCES (7 signals per point + 4 centre-calibration globals):
//    Per-point (Open-Meteo):  cloud, precip, humidity, dew point,
//                             wind @10m/80m/180m, weather code, elevation
//    Per-point (LP tile):     Bortle 1–9 from djlorenz Falchi 2022
//    Centre globals (shared): _sgCenterAodMod     – aerosol/smoke (Open-Meteo AQ)
//                             _sgCenter7TimerMod  – ASTRO seeing/transparency (7Timer)
//                             _sgCenterDarknessMod – solar altitude twilight gate
//                             _sgMoonIllumination() – synodic moon phase
//
//  SCORE FORMULA:
//    atmosphericScore = cloud(50%) + precip(20%) + hum(15%) + dewDep(15%) + elevBonus
//    atmosphericScore ×= (0.70 + 0.30 × _sgCenter7TimerMod)   ← 7Timer calibration
//    lpScore          = Bortle → 0–100
//    baseScore        = atmosphericScore × 0.60 + lpScore × 0.40
//    finalScore       = baseScore × seeingMod × wcPenalty × moonMod × aodMod × darknessMod
//
// forceDarkMod: optional — pass 1.0 when scoring tonight's hours (sun is below -18°)
function _sgPointScore(current, bortle, elev, forceDarkMod, moonGlare) {
    const cloud   = current?.cloud_cover          ?? 50;   // 0–100 %
    const precip  = current?.precipitation        ?? 0;    // mm/h
    const hum     = current?.relative_humidity_2m ?? 70;   // %
    const wind10  = current?.wind_speed_10m       ?? 5;    // m/s  surface
    const wind80  = current?.wind_speed_80m       ?? 10;   // m/s  upper boundary layer
    const wind180 = current?.wind_speed_180m      ?? 12;   // m/s  near jet-stream
    const wcode   = current?.weather_code         ?? 0;
    const temp    = current?.temperature_2m       ?? 15;   // °C
    const dew     = current?.dew_point_2m         ?? 10;   // °C
    const elevM   = elev                          ?? 0;    // metres ASL

    // ── Atmospheric transparency (per-point weather) ──────────────
    const cloudScore  = Math.max(0, 100 - cloud);

    const humScore    = hum <= 50 ? 100
                      : hum <= 70 ? 100 - (hum - 50) * 2.5
                      : hum <= 90 ? 50  - (hum - 70) * 2.0
                      : 10;

    const precipScore = precip === 0 ? 100
                      : precip < 0.1  ? 75
                      : precip < 0.5  ? 40
                      : 5;

    // Dew point depression: temp − dew < 3°C = fog / dew on optics imminent
    const dewDep   = temp - dew;
    const dewScore = dewDep >= 10 ? 100
                   : dewDep >=  5 ? 60 + (dewDep - 5)  * 8
                   : dewDep >=  3 ? 30 + (dewDep - 3) * 15
                   : 10;

    // Elevation: less atmosphere, drier air (max +6 pts at ≥1000 m)
    const elevBonus = Math.min(6, elevM / 167);

    let atmosphericScore = Math.min(100,
        cloudScore * 0.50 + precipScore * 0.20 + humScore * 0.15 + dewScore * 0.15 + elevBonus
    );

    // ── 7Timer ASTRO cross-calibration ───────────────────────────
    // Blends 30% of 7Timer's independent seeing/transparency model
    // into the atmospheric score.  Range: 0.70–1.00.
    atmosphericScore = atmosphericScore * (0.70 + 0.30 * _sgCenter7TimerMod);

    // ── Light pollution (per-point LP tile) ───────────────────────
    const lpScore   = (bortle !== null) ? _sgBortleToScore(bortle) : atmosphericScore;
    const baseScore = (bortle !== null)
        ? atmosphericScore * 0.60 + lpScore * 0.40
        : atmosphericScore;

    // ── Multipliers ───────────────────────────────────────────────
    // Seeing: worst of three wind levels wins.
    // 10m = surface shear, 80m = boundary layer, 180m = jet-stream proximity.
    const s10  = wind10  <=  3 ? 1.0 : wind10  <=  7 ? 1.0 - (wind10  -  3) * 0.040 : 0.84;
    const s80  = wind80  <= 10 ? 1.0 : wind80  <= 25 ? 1.0 - (wind80  - 10) * 0.012 : 0.82;
    const s180 = wind180 <= 20 ? 1.0 : wind180 <= 40 ? 1.0 - (wind180 - 20) * 0.010 : 0.80;
    const seeingMod = Math.min(s10, s80, s180);

    // Weather code hard penalties
    const wcPenalty = wcode >= 95 ? 0.30
                    : wcode >= 80 ? 0.60
                    : wcode >= 61 ? 0.75
                    : wcode >= 51 ? 0.88
                    : 1.0;

    // Moon: full moon reduces effective sky darkness by up to 30%
    // Decision C (batch 34, 23 Dec 2026): for tonight's hours the caller passes the moon's glare at this point and
    // hour (0 when the moon is below the horizon) — same rule as Tonight's sky (s2gMoonGlare, SG_MOON_MAX).
    // Before: 1 − illumination × 0.30 for every hour, moon up or not.
    const moonMod = moonGlare != null ? 1 - (typeof SG_MOON_MAX === 'number' ? SG_MOON_MAX : 0.5) * moonGlare
                                      : 1 - _sgMoonIllumination() * 0.30;

    // Aerosol modifier (wildfire smoke, Saharan dust — regional, set at centre)
    const aodMod = _sgCenterAodMod;

    // Darkness gate: use forced value when scoring known-night hours, otherwise current state
    const darkMod = (forceDarkMod !== undefined) ? forceDarkMod : _sgCenterDarknessMod;

    // UX-D-09 follow-up (batch 23, 22 Dec 2026): clouds are a ceiling, not a weight. Before: cloud was half of
    // the atmospheric part, so a 100% overcast point in a dark place could still score ~45 ("Fair").
    // Now: ≥ 95% cloud → at most 10 ("Hidden"), ≥ 80% → 20, ≥ 60% → 40 (same caps as Tonight's sky, _sgCloudCap).
    const cap = typeof _sgCloudCap === 'function' ? _sgCloudCap(cloud) : 100;
    return Math.max(0, Math.min(100, cap,
        baseScore * seeingMod * wcPenalty * moonMod * aodMod * darkMod
    ));
}

// ── Internal: draw gradient blobs on canvas ───────────────────────
function _sgDrawHeatCanvas() {
    if (!_sgHeatCanvas || !leafletMapInstance) return;
    if (_sgDrawPending) return;
    _sgDrawPending = true;
    requestAnimationFrame(() => {
        _sgDrawPending = false;
        _sgSyncCanvasSize();

        const ctx = _sgHeatCanvas.getContext('2d');
        const W   = _sgHeatCanvas.width;
        const H   = _sgHeatCanvas.height;
        ctx.clearRect(0, 0, W, H);

        if (_sgHeatSamples.length === 0) return;

        // Use GPS center for blob radius so scale is anchored to the user's location
        const { lat: gLat, lon: gLon } = _sgGetGpsCenter();
        const blobKm = _sgOverlayRadiusKm / Math.sqrt(_sgHeatSamples.length) * 2.2;
        const blobRadiusPx = Math.max(40, _sgKmToPixels(leafletMapInstance, gLat, gLon, blobKm));

        if (_sgShowColours) _sgHeatSamples.forEach(sample => {   // UX-D-08 (batch 31): "Colours" off keeps labels only
            const pt = leafletMapInstance.latLngToContainerPoint(
                L.latLng(sample.lat, sample.lon)
            );
            const { r, g, b } = _sgScoreToRgb(sample.score);
            const grad = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, blobRadiusPx);
            // Solid core fading out — no mix-blend-mode, pure alpha transparency
            grad.addColorStop(0,    `rgba(${r},${g},${b},0.82)`);
            grad.addColorStop(0.45, `rgba(${r},${g},${b},0.45)`);
            grad.addColorStop(1,    `rgba(${r},${g},${b},0.00)`);
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, blobRadiusPx, 0, Math.PI * 2);
            ctx.fillStyle = grad;
            ctx.fill();
        });

        // ── Score labels (only when _sgShowLabels is on) ─────────────────────
        _sgLabelHitboxes = [];
        if (_sgShowLabels) {
            const fontSize = Math.max(12, Math.min(15, blobRadiusPx / 4));   // UX-B-17 (batch 39, 23 Dec 2026): ≥ 12 px bold with halo (was 10–14 px)
            const hitR     = Math.max(fontSize * 2.5, 22);  // tap target radius (px)
            ctx.font = `bold ${fontSize}px system-ui,sans-serif`;
            ctx.textAlign    = 'center';
            ctx.textBaseline = 'middle';

            _sgHeatSamples.forEach(sample => {
                const pt = leafletMapInstance.latLngToContainerPoint(
                    L.latLng(sample.lat, sample.lon)
                );
                const { r, g, b } = _sgScoreTextRgb(sample.score);   // UX-D-09 follow-up (batch 23): text-safe tint
                const label = Math.round(sample.score) + '%';
                // Dark halo for legibility
                ctx.strokeStyle = 'rgba(0,0,0,0.75)';
                ctx.lineWidth   = fontSize * 0.35;
                ctx.lineJoin    = 'round';
                ctx.strokeText(label, pt.x, pt.y);
                // Coloured fill matching the blob
                ctx.fillStyle = `rgb(${r},${g},${b})`;
                ctx.fillText(label, pt.x, pt.y);
                // Store hitbox for click detection (also carries data for bottom HUD)
                _sgLabelHitboxes.push({
                    x: pt.x, y: pt.y,
                    lat: sample.lat, lon: sample.lon,
                    score:        sample.score,
                    bortle:       sample.bortle       ?? null,
                    hourlyScores: sample.hourlyScores ?? [],
                    r: hitR
                });
            });
            // UX-D-10: stays pointer-events:none; label taps arrive via the map's click event
            _sgHeatCanvas.style.pointerEvents = 'none';
        } else {
            _sgHeatCanvas.style.pointerEvents = 'none';
        }
    });
}

// ── Public: show/hide canvas (called from aap.js layer toggle) ───────────────
function sgSetCanvasVisible(visible) {
    if (_sgHeatCanvas) {
        _sgHeatCanvas.style.display = visible ? 'block' : 'none';
    }
    if (_sgLpTileLayer && leafletMapInstance) {
        if (visible) {
            if (!leafletMapInstance.hasLayer(_sgLpTileLayer)) {
                leafletMapInstance.addLayer(_sgLpTileLayer);
            }
        } else {
            leafletMapInstance.removeLayer(_sgLpTileLayer);
        }
    }
}

// ── UX-D-08 (batch 31, 23 Dec 2026): colours on/off without turning the overlay off ──────────
function sgSetColoursVisible(on) {
    _sgShowColours = !!on;
    if (_sgLpTileLayer && leafletMapInstance && _sgOverlayEnabled) {
        if (_sgShowColours && !leafletMapInstance.hasLayer(_sgLpTileLayer)) leafletMapInstance.addLayer(_sgLpTileLayer);
        if (!_sgShowColours && leafletMapInstance.hasLayer(_sgLpTileLayer)) leafletMapInstance.removeLayer(_sgLpTileLayer);
    }
    _sgDrawHeatCanvas();
}

// ── Public: toggle score labels (called from aap.js labels toggle) ──────────
function sgSetShowLabels(on) {
    _sgShowLabels = !!on;
    if (_sgHeatSamples.length > 0) _sgDrawHeatCanvas();
}

// ── Internal: score → RGB ─────────────────────────────────────────
// UX-D-09 follow-up (batch 23, 22 Dec 2026): colour-blind-safe single-hue ramp. Before: red → orange → amber →
// emerald → violet (red/green, unreadable for about 1 in 12 men). Now: one blue-violet family, dim (worst) →
// bright (best). Stops sit at each band's midpoint (SG_BANDS in aap.js), so legend, overlay blobs, gauge arc,
// planner cards and saved-place cards all use the same six colours. Every stop is ≥ 3:1 against the sheet
// (#161c28); adjacent stops differ by ~1.35:1 in brightness and also in saturation.
//   Hidden #5f6589 · Very poor #7277bf · Poor #8a8fdd · Fair #a6aaee · Good #c5c8f9 · Excellent #e6e9ff
const SG_RAMP = [
    { t: 5,  r: 0x5f, g: 0x65, b: 0x89 },   // Hidden     (0–10)
    { t: 15, r: 0x72, g: 0x77, b: 0xbf },   // Very poor  (11–19)
    { t: 30, r: 0x8a, g: 0x8f, b: 0xdd },   // Poor       (20–39)
    { t: 50, r: 0xa6, g: 0xaa, b: 0xee },   // Fair       (40–59)
    { t: 70, r: 0xc5, g: 0xc8, b: 0xf9 },   // Good       (60–79)
    { t: 90, r: 0xe6, g: 0xe9, b: 0xff },   // Excellent  (80–100)
];
function _sgScoreToRgb(score) {
    const stops = SG_RAMP;
    const s = Math.max(0, Math.min(100, Number(score) || 0));
    if (s <= stops[0].t) return { r: stops[0].r, g: stops[0].g, b: stops[0].b };
    const last = stops[stops.length - 1];
    if (s >= last.t) return { r: last.r, g: last.g, b: last.b };
    let lo = stops[0], hi = last;
    for (let i = 0; i < stops.length - 1; i++) {
        if (s >= stops[i].t && s <= stops[i + 1].t) { lo = stops[i]; hi = stops[i + 1]; break; }
    }
    const t = lo.t === hi.t ? 0 : (s - lo.t) / (hi.t - lo.t);
    return {
        r: Math.round(lo.r + (hi.r - lo.r) * t),
        g: Math.round(lo.g + (hi.g - lo.g) * t),
        b: Math.round(lo.b + (hi.b - lo.b) * t),
    };
}
// UX-D-09 follow-up (batch 23, 22 Dec 2026): the same colour, lightened only as far as needed for text to
// keep ≥ 4.5:1 on the dark sheet (#161c28). Used wherever the score colour is a text colour (gauge number,
// labels, hourly strips, map score labels); the two dimmest stops get lighter, the rest are unchanged.
function _sgLum(r, g, b) {
    const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function _sgScoreTextRgb(score) {
    let { r, g, b } = _sgScoreToRgb(score);
    const bg = _sgLum(0x16, 0x1c, 0x28);
    for (let i = 0; i < 20 && (_sgLum(r, g, b) + 0.05) / (bg + 0.05) < 4.5; i++) {
        r = Math.round(r + (255 - r) * 0.1); g = Math.round(g + (255 - g) * 0.1); b = Math.round(b + (255 - b) * 0.1);
    }
    return { r, g, b };
}
function _sgRgbHex(o) { return '#' + [o.r, o.g, o.b].map(v => v.toString(16).padStart(2, '0')).join(''); }

// ── Internal: Bortle class → plain-English label for the spot HUD ─
function _sgBortleLabel(bortle) {
    if (bortle === null || bortle === undefined)
        return { short: 'Unknown', icon: 'fa-question', color: '#64748b' };
    if (bortle <= 2) return { short: 'Dark Sky',  icon: 'fa-moon',     color: '#a78bfa' };
    if (bortle <= 4) return { short: 'Rural',     icon: 'fa-tree',     color: '#34d399' };
    if (bortle <= 5) return { short: 'Suburban',  icon: 'fa-house',    color: '#fbbf24' };
    if (bortle <= 7) return { short: 'Town',      icon: 'fa-building', color: '#f97316' };
                     return { short: 'City',      icon: 'fa-city',     color: '#f87171' };
}

// ── Public: show bottom HUD compact pill for a tapped score label ─
//  Only the compact bar is shown initially. Details expand on "More".
function sgShowSpotDetail(hitbox) {
    const hud = document.getElementById('sgSpotHUD');
    if (!hud) return;
    _sgSpotDetailData = hitbox;

    const sc = Math.round(hitbox.score || 0);
    const { r, g, b } = _sgScoreTextRgb(sc);   // UX-D-09 follow-up (batch 23): text-safe tint of the ramp colour

    // Score chip in compact bar
    const scoreNumEl = document.getElementById('sgSpotScoreNum');
    if (scoreNumEl) { scoreNumEl.textContent = sc + '%'; scoreNumEl.style.color = `rgb(${r},${g},${b})`; }
    const scoreBadgeEl = document.getElementById('sgSpotScoreBadge');
    if (scoreBadgeEl) {
        scoreBadgeEl.style.background  = `rgba(${r},${g},${b},0.15)`;
        scoreBadgeEl.style.borderColor = `rgba(${r},${g},${b},0.4)`;
    }

    // Best window label (compact bar)
    const hrs   = hitbox.hourlyScores || [];
    const win   = _sgComputeTonightBestWindow(hrs);
    const winEl = document.getElementById('sgSpotBestWindowLabel');
    if (winEl) winEl.textContent = win ? win.label : '--';

    // Pre-populate hidden details so they're ready when expanded
    const moonPct  = Math.round(_sgMoonIllumination() * 100);
    const moonEl   = document.getElementById('sgSpotMoon');
    if (moonEl) moonEl.textContent = moonPct + '%';

    const bortleEl   = document.getElementById('sgSpotBortle');
    const bortleIcon = document.getElementById('sgSpotBortleIcon');
    const bl = _sgBortleLabel(hitbox.bortle);
    if (bortleEl)   { bortleEl.textContent = bl.short; bortleEl.style.color = bl.color; }
    if (bortleIcon) { bortleIcon.className = `fa-solid ${bl.icon} text-[11px] block mb-1`; bortleIcon.style.color = bl.color; }

    const bestHour = win ? hrs[win.startIdx] : (hrs[0] || null);
    const cloudEl  = document.getElementById('sgSpotCloud');
    if (cloudEl) cloudEl.textContent = (bestHour?.cloud !== null && bestHour?.cloud !== undefined)
        ? Math.round(bestHour.cloud) + '%' : '--%';
    const humEl = document.getElementById('sgSpotHumidity');
    if (humEl) humEl.textContent = (bestHour?.humidity !== null && bestHour?.humidity !== undefined)
        ? Math.round(bestHour.humidity) + '%' : '--%';

    // Hourly strip
    const strip = document.getElementById('sgSpotHourlyStrip');
    if (strip) {
        if (hrs.length > 0) {
            const bestStartIdx = win ? win.startIdx : 0;
            strip.innerHTML = hrs.map((h, i) => {
                const { r: hr, g: hg, b: hb } = _sgScoreTextRgb(h.score);   // UX-D-09 follow-up (batch 23)
                const label  = h.timeStr ? _sgFmtUtcHour(h.timeStr) : ('H' + i);   // UX-D-12 (batch 19): was UTC "HH:MM"
                const isBest = (i === bestStartIdx || i === bestStartIdx + 1);
                const bg     = isBest ? 'rgba(124,58,237,0.28)' : 'rgba(30,27,46,0.9)';
                const border = isBest ? '1px solid rgba(139,92,246,0.55)' : '1px solid transparent';
                return `<div style="display:flex;flex-direction:column;align-items:center;` +
                       `min-width:58px;border-radius:10px;padding:6px 4px;background:${bg};border:${border};">` +
                       `<span style="font-size:12px;color:#a3abbb;line-height:1.2">${label}</span>`   /* UX-B-17 (batch 39): was 9 px #64748b (3.7:1) */ +
                       `<span style="font-size:13px;font-weight:900;color:rgb(${hr},${hg},${hb});line-height:1.3">${Math.round(h.score)}%</span>` +
                       `</div>`;
            }).join('');
        } else {
            strip.innerHTML = '<span style="font-size:13px;color:#a3abbb;padding:6px 0">No dark hours tonight in this forecast</span>';   // UX-B-17 (batch 39)
        }
    }

    // Ensure details panel is collapsed and chevron points up (ready for expand)
    const detailsPanel = document.getElementById('sgSpotDetailsPanel');
    const chevron      = document.getElementById('sgSpotMoreChevron');
    if (detailsPanel) detailsPanel.classList.add('hidden');
    if (chevron)      chevron.style.transform = 'rotate(0deg)';

    // Slide up (compact pill only)
    hud.classList.remove('hidden');
    hud.style.transform  = 'translateY(100%)';
    hud.style.transition = 'transform 0.22s cubic-bezier(0.4,0,0.2,1)';
    requestAnimationFrame(() => {
        requestAnimationFrame(() => { hud.style.transform = 'translateY(0)'; });
    });
}

// ── Public: toggle the expanded details panel ─────────────────────
//  Called by the "More / Less" button inside the compact pill bar.
function sgToggleSpotDetail() {
    const panel   = document.getElementById('sgSpotDetailsPanel');
    const chevron = document.getElementById('sgSpotMoreChevron');
    const btn     = document.getElementById('sgSpotMoreBtn');
    if (!panel) return;

    const isExpanded = !panel.classList.contains('hidden');

    if (isExpanded) {
        // Collapse
        panel.classList.add('hidden');
        if (chevron) chevron.style.transform = 'rotate(0deg)';
        if (btn)     btn.querySelector('span').textContent = 'More';
    } else {
        // Expand
        panel.classList.remove('hidden');
        if (chevron) chevron.style.transform = 'rotate(180deg)';
        if (btn)     btn.querySelector('span').textContent = 'Less';
    }
}

// ── Public: dismiss spot detail HUD completely ────────────────────
function sgHideSpotDetail() {
    const hud = document.getElementById('sgSpotHUD');
    if (!hud || hud.classList.contains('hidden')) return;
    hud.style.transition = 'transform 0.18s cubic-bezier(0.4,0,0.2,1)';
    hud.style.transform  = 'translateY(100%)';
    setTimeout(() => {
        hud.classList.add('hidden');
        hud.style.transform = '';
        // Reset expanded state for next open
        const panel   = document.getElementById('sgSpotDetailsPanel');
        const chevron = document.getElementById('sgSpotMoreChevron');
        const btn     = document.getElementById('sgSpotMoreBtn');
        if (panel)   panel.classList.add('hidden');
        if (chevron) chevron.style.transform = 'rotate(0deg)';
        if (btn)     { const sp = btn.querySelector('span'); if (sp) sp.textContent = 'More'; }
        _sgSpotDetailData = null;
    }, 200);
}

// ── Internal: convert km to pixels at given lat/lon ───────────────
function _sgKmToPixels(map, lat, lon, km) {
    if (!map || km <= 0) return 80;
    try {
        const p1 = map.latLngToContainerPoint(L.latLng(lat, lon));
        const p2 = map.latLngToContainerPoint(
            L.latLng(lat + (km / 111.32), lon)
        );
        return Math.max(20, Math.abs(p2.y - p1.y));
    } catch (_) { return 80; }
}


// ═══════════════════════════════════════════════════════════════════════════
//  ROUTE PLANNER — OSRM  (Open Source Routing Machine)
//
//  Car: FREE public OSRM demo server (router.project-osrm.org), FOSSGIS car as backup.
//  Foot: FOSSGIS walking server (routing.openstreetmap.de/routed-foot) — batch 6.
//  • No API key required
//  • Powered by OpenStreetMap data
//  • Supports driving and foot (walking) profiles
//  • Returns up to 3 alternative routes with full GeoJSON geometry
//
//  Public entry points (called from aap.js settings wiring):
//    sgActivateRoute({ start:[lat,lon], end:[lat,lon], mode:'car'|'foot' })
//    sgClearRoute()
// ═══════════════════════════════════════════════════════════════════════════

let _rteLayers = [];    // L.polyline instances currently on the map
let _rteAbort  = null;  // AbortController for the in-flight OSRM request

// ── Coordinate helpers ────────────────────────────────────────────────────

/**
 * Parse a "lat, lon" string → [lat, lon] number array, or null on failure.
 * Accepts both comma and whitespace as separator.
 */
/**
 * Parse a coordinate string → [lat, lon] or null.
 *
 * Accepts two formats:
 *  • Decimal:  "41.4863, 2.0351"
 *  • DMS:      "41°29'10.7"N 2°02'06.5"E"
 *              (degree/minute/second symbols + N/S/E/W hemisphere letter)
 */
function _rteParseLatLon(str) {
    if (!str) return null;
    const s = String(str).trim();

    // ── Format A: decimal "lat, lon" ──────────────────────────────────
    const decM = s.match(/^([-\d.]+)\s*[,\s]\s*([-\d.]+)$/);
    if (decM) {
        const lat = parseFloat(decM[1]);
        const lon = parseFloat(decM[2]);
        if (!isNaN(lat) && !isNaN(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180)
            return [lat, lon];
    }

    // ── Format B: DMS "41°29'10.7"N 2°02'06.5"E" ─────────────────────
    // Handles degree (°º), minute (' ′), second (" ″ or omitted), N/S/E/W
    const dmsRx = /(\d+)\s*[°º]\s*(\d+)\s*['′']\s*(\d+(?:\.\d+)?)\s*["″]?\s*([NSEWnsew])/g;
    const parts = [...s.matchAll(dmsRx)];
    if (parts.length >= 2) {
        const toDecimal = (d, m, sec, dir) => {
            const v = +d + +m / 60 + +sec / 3600;
            return (dir.toUpperCase() === 'S' || dir.toUpperCase() === 'W') ? -v : v;
        };
        let lat = null, lon = null;
        for (const p of parts) {
            const dir = p[4].toUpperCase();
            const val = toDecimal(p[1], p[2], p[3], dir);
            if (dir === 'N' || dir === 'S') lat = val;
            else lon = val;
        }
        if (lat !== null && lon !== null && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180)
            return [lat, lon];
    }

    return null;
}

/**
 * Try to extract start/end coords from a Google Maps direction URL.
 * Returns { start:[lat,lon], end:[lat,lon] } or null.
 *
 * Priority for resolving place-name waypoints:
 *  1. Coords already in the path segment (numeric)
 *  2. Coords encoded in Google's data blob (!1d{lon}!2d{lat} pairs)  ← new
 *  3. Nominatim geocoding as last-resort fallback
 *
 * Formats handled:
 *  A. /maps/dir/lat,lon/lat,lon/         → numeric coords in path
 *  B. /maps/dir/Place+Name/Other/        → resolved via blob then Nominatim
 *  C. ?saddr=lat,lon&daddr=lat,lon       → legacy query-param format
 */
async function _rteParseGoogleMapsUrl(url) {
    let parsed;
    try { parsed = new URL(url.trim()); } catch (_) { return null; }

    const path   = parsed.pathname;
    const params = parsed.searchParams;

    // ── Format C: legacy ?saddr / ?daddr ──────────────────────────────
    if (params.get('saddr') && params.get('daddr')) {
        const s = _rteParseLatLon(params.get('saddr'));
        const e = _rteParseLatLon(params.get('daddr'));
        if (s && e) return { start: s, end: e };
    }

    // ── Formats A & B: /maps/dir/{A}/{B}/... ──────────────────────────
    const dirMatch = path.match(/\/maps\/dir\/([^/]+)\/([^/]+)/);
    if (dirMatch) {
        const decode = raw => decodeURIComponent(raw.replace(/\+/g, ' ')).trim();
        const a = decode(dirMatch[1]);
        const b = decode(dirMatch[2]);

        const coordA = _rteParseLatLon(a);
        const coordB = _rteParseLatLon(b);

        // Both already numeric — done immediately, no network needed
        if (coordA && coordB) return { start: coordA, end: coordB };

        // Extract encoded waypoint coords from Google's embedded data blob.
        // Google stores !1d{lon}!2d{lat} in the data path segment for every
        // geocoded waypoint, in the same order as the /dir/ path segments.
        const blobCoords = [...path.matchAll(/!1d([-\d.]+)!2d([-\d.]+)/g)]
            .map(m => [parseFloat(m[2]), parseFloat(m[1])]);  // → [lat, lon]

        let blobIdx = 0;
        const fromBlob = coord => coord || (blobCoords[blobIdx++] ?? null);

        const resolvedA = fromBlob(coordA);
        const resolvedB = fromBlob(coordB);

        // Got both from blob (or original coords) — no Nominatim call needed
        if (resolvedA && resolvedB) return { start: resolvedA, end: resolvedB };

        // Last resort: Nominatim geocoding for any still-missing place name
        const geocodePlace = async name => {
            try {
                const r = await fetch(
                    `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(name)}&format=json&limit=1`,
                    { headers: { 'Accept-Language': 'en' } }
                );
                const j = await r.json();
                if (!j.length) return null;
                return [parseFloat(j[0].lat), parseFloat(j[0].lon)];
            } catch (_) { return null; }
        };

        const [finalA, finalB] = await Promise.all([
            resolvedA || geocodePlace(a),
            resolvedB || geocodePlace(b),
        ]);
        if (finalA && finalB) return { start: finalA, end: finalB };
    }

    return null;
}

// ── Formatting helpers ────────────────────────────────────────────────────

/** Format metres → "1.2 km" or "800 m". */
// UX-B-37 (batch 16, 21 Dec 2026): delegates to the one app formatter (aap.js s2gFmtDistance).
// Before: "1240.0 km" for long routes and "999 m" next to "1.0 km". Now: "1,240 km", locale decimals.
function _rteFormatDistance(m) { return s2gFmtDistance(m); }

/** Format seconds → "12 min" or "1 h 5 min". */
function _rteFormatDuration(s) {
    const h   = Math.floor(s / 3600);
    const min = Math.round((s % 3600) / 60);
    return h > 0 ? `${h} h ${min} min` : `${min} min`;
}

// ── OSRM fetch ────────────────────────────────────────────────────────────

// UX batch 6 (18 Dec 2026): real walking routes.
// Before: "On foot" asked router.project-osrm.org for profile "foot", but that demo server only
// has a car graph, so it silently returned driving routes (Eiffel Tower → Louvre: 4.3 km in
// 10.6 min ≈ 24 km/h). Now walking uses the FOSSGIS foot server, car uses the demo server with
// the FOSSGIS car server as backup, and a walking result is never replaced by a car route.
// FOSSGIS usage policy: max 1 request/second, attribution shown (route sheet credit line).
const _RTE_SERVERS = {
    foot: ['https://routing.openstreetmap.de/routed-foot/route/v1/driving/'],
    car:  ['https://router.project-osrm.org/route/v1/driving/',
           'https://routing.openstreetmap.de/routed-car/route/v1/driving/'],
};
const _RTE_WALK_KMH     = 4.8;   // pace used when a time has to be estimated
const _RTE_WALK_MAX_KMH = 7;     // anything faster is not a walking time
let _rteLastFossgisAt = 0;

/** Straight-line distance in metres between two [lat, lon] points (haversine). */
function _rteStraightLine(a, b) {
    const R = 6371000, r = Math.PI / 180;
    const dLat = (b[0] - a[0]) * r, dLon = (b[1] - a[1]) * r;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
}

/** Walking sanity check: a "walking" time faster than 7 km/h is re-estimated at 4.8 km/h. */
function _rteGuardWalking(routes) {
    let estimated = false;
    const out = routes.map(r => {
        const kmh = r.duration > 0 ? (r.distance / 1000) / (r.duration / 3600) : Infinity;
        if (kmh > _RTE_WALK_MAX_KMH) { estimated = true; return { ...r, duration: (r.distance / 1000) / _RTE_WALK_KMH * 3600, estimated: true }; }
        return r;
    });
    return { routes: out, estimated };
}

async function _rteFetchOne(base, coords, signal) {
    if (base.includes('openstreetmap.de')) {               // FOSSGIS: ≤ 1 request per second
        const wait = 1100 - (Date.now() - _rteLastFossgisAt);
        if (wait > 0) await new Promise(r => setTimeout(r, wait));
        _rteLastFossgisAt = Date.now();
    }
    // alternatives=3 is the safe maximum the public OSRM servers accept (4+ → HTTP 400).
    const url = `${base}${coords}?alternatives=3&overview=full&geometries=geojson`;
    const resp = await fetch(url, { signal });
    if (!resp.ok) {
        let detail = '';
        try { const errBody = await resp.clone().json(); detail = errBody.message || errBody.code || ''; } catch (_) {}
        throw new Error(`OSRM error ${resp.status}${detail ? ': ' + detail : ''}`);
    }
    const data = await resp.json();
    if (data.code !== 'Ok' || !data.routes?.length) {
        const e = new Error(data.message || 'No route found between those points');
        e.noRoute = true; throw e;
    }
    return data.routes.map(r => ({ geometry: r.geometry, distance: r.distance, duration: r.duration }));
}

/**
 * Fetch up to 3 routes for the given mode, trying each server for that mode in turn.
 * A walking request only ever uses walking servers.
 * @param {[number,number]} startLL  [lat, lon]
 * @param {[number,number]} endLL    [lat, lon]
 * @param {'car'|'foot'} mode
 */
async function _rteFetchOSRM(startLL, endLL, mode, signal) {
    const coords = `${startLL[1]},${startLL[0]};${endLL[1]},${endLL[0]}`;   // OSRM wants lon,lat
    const list = _RTE_SERVERS[mode === 'foot' ? 'foot' : 'car'];
    let lastErr = null;
    for (const base of list) {
        try { return await _rteFetchOne(base, coords, signal); }
        catch (err) {
            if (err.name === 'AbortError' || err.noRoute) throw err;   // no point asking the next server
            lastErr = err;
            console.warn('[Route] server failed, trying next:', base, err.message);
        }
    }
    throw lastErr || new Error('OSRM error: no server');
}

// ── Map drawing ───────────────────────────────────────────────────────────

// UX-B-24 (batch 49, 24 Dec 2026): the route has its own non-brand hue. Before: pink #ec4899 / #f472b6, close in hue
// to the violet itinerary legs (#8b7cf6) and a second "brand" colour. Now: cyan (--s2g-route in style.css), 6 px on
// a dark 10 px casing, so route vs 4 px violet leg differ by hue, lightness (greyscale) and width.
const _RTE_COLORS = {
    car:  '#22d3ee',   // cyan-400 = --s2g-route
    foot: '#67e8f9',   // cyan-300 = --s2g-route-foot
};

/**
 * Draw route polylines on the Leaflet map.
 * Uses a dedicated 'routePane' at z-350 so routes sit BELOW Leaflet's
 * overlayPane (z-400) and markerPane (z-600) — keeping all map pins visible.
 */
// UX-B-07 (batch 27, 23 Dec 2026): alternatives can be told apart and chosen.
// Before: every route (best + up to 2 alternatives) was the same 6 px pink line, non-interactive; the HUD
// only said "+2 alt", so the extra routes could not be used. Now: the chosen route is the thick pink line on
// top; the others are 4 px grey dashed lines at 60 % opacity underneath, each with an invisible 24 px hit line
// and an on-line label ("18 min · 6.2 km", a 44 px keyboard-reachable button). Tapping either chooses that
// route instantly (no animation, so Reduce Motion needs nothing extra); the HUD shows its distance/time and
// "Route 2 of 3"; the choice is saved with the route and survives a reload.
let _rteState = null;   // { routes, mode, sel }
const _RTE_ALT_STYLE = { color: '#94a3b8', weight: 4, opacity: 0.6, dashArray: '8 8' };
function _rteLatLngs(route) { return route.geometry.coordinates.map(([lon, lat]) => [lat, lon]); }
/** Point on `alt` farthest from the chosen route (where the two diverge) — the label goes there. */
function _rteDivergePoint(alt, best) {
    const a = alt.geometry.coordinates, b = best.geometry.coordinates;
    if (!a.length) return null;
    const stepA = Math.max(1, Math.floor(a.length / 40)), stepB = Math.max(1, Math.floor(b.length / 120));
    let bestPt = a[Math.floor(a.length / 2)], bestD = -1;
    for (let i = stepA; i < a.length - 1; i += stepA) {
        let dmin = Infinity;
        for (let j = 0; j < b.length; j += stepB) {
            const dx = a[i][0] - b[j][0], dy = a[i][1] - b[j][1], d = dx * dx + dy * dy;
            if (d < dmin) dmin = d;
        }
        if (dmin > bestD) { bestD = dmin; bestPt = a[i]; }
    }
    return [bestPt[1], bestPt[0]];
}
function _rteDraw(routes, mode, sel, opts) {
    if (!leafletMapInstance) return;
    _rteClearLayers();
    sel = Math.min(Math.max(0, Number(sel) || 0), routes.length - 1);
    _rteState = { routes, mode, sel };

    // Create a dedicated pane below overlayPane (z-400) so routes never
    // cover markers, canvas overlays, or any other map elements.
    // The pane stays pointer-events:none; only the alternative hit lines opt back in (leaflet-interactive).
    if (!leafletMapInstance.getPane('routePane')) {
        const pane = leafletMapInstance.createPane('routePane');
        pane.style.zIndex      = '350';
        pane.style.pointerEvents = 'none';
    }

    const color = _RTE_COLORS[mode] || _RTE_COLORS.car;
    const colourLines = [];

    // Alternatives first (underneath), then the chosen route on top.
    routes.forEach((route, i) => {
        if (i === sel) return;
        const latlngs = _rteLatLngs(route);
        const line = L.polyline(latlngs, Object.assign({ lineJoin: 'round', lineCap: 'round', interactive: false, pane: 'routePane' }, _RTE_ALT_STYLE)).addTo(leafletMapInstance);
        line._s2gAlt = true;
        _rteLayers.push(line); colourLines.push(line);
        // Invisible wide stroke: a 4 px line is not tappable, a 24 px band is.
        const hit = L.polyline(latlngs, { color: '#000', weight: 24, opacity: 0, interactive: true, bubblingMouseEvents: false, pane: 'routePane', className: 'v6-rte-hit' }).addTo(leafletMapInstance);
        hit.on('click', (e) => { if (e) L.DomEvent.stopPropagation(e); sgSelectRoute(i); });
        _rteLayers.push(hit);
        // On-line label: what you get if you take this one.
        const at = _rteDivergePoint(route, routes[sel]);
        if (at) {
            const txt = `${_rteFormatDuration(route.duration)} · ${_rteFormatDistance(route.distance)}`;
            const icon = L.divIcon({ className: 'v6-rte-alt-wrap', iconSize: null, iconAnchor: [0, 0],
                html: `<span class="v6-rte-alt-lbl"><i class="fa-solid fa-route" aria-hidden="true"></i>${_s2gEsc(txt)}</span>` });
            const mk = L.marker(at, { icon, keyboard: true, zIndexOffset: 700, title: `Use route ${i + 1} of ${routes.length}: ${txt}` });
            mk.on('click', (e) => { if (e) L.DomEvent.stopPropagation(e); sgSelectRoute(i); });
            mk.on('add', () => { const el = mk.getElement(); if (el) { el.setAttribute('role', 'button'); el.setAttribute('aria-label', mk.options.title);
                el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sgSelectRoute(i); } }); } });
            mk.addTo(leafletMapInstance);
            _rteLayers.push(mk);
        }
    });

    const latlngs = _rteLatLngs(routes[sel]);
    // Dark outline behind the chosen route for contrast against light map tiles
    _rteLayers.push(L.polyline(latlngs, {
        color: '#0b0f17', weight: 10, opacity: 0.55,   // UX-B-24 (batch 49): darker casing (was #1e1b2e at 0.32)
        lineJoin: 'round', lineCap: 'round',
        interactive: false, pane: 'routePane',
    }).addTo(leafletMapInstance));
    const main = L.polyline(latlngs, {
        color, weight: 6, opacity: 0.90,
        lineJoin: 'round', lineCap: 'round',
        interactive: false, pane: 'routePane',
    }).addTo(leafletMapInstance);
    _rteLayers.push(main); colourLines.push(main);

    // Fit the viewport to the full extent of all drawn routes (not when the user just picked another route)
    if (colourLines.length && !(opts && opts.keepView)) {
        try {
            const allBounds   = colourLines.map(l => l.getBounds());
            const combined    = allBounds.reduce((acc, b) => acc.extend(b), L.latLngBounds(allBounds[0].getSouthWest(), allBounds[0].getNorthEast()));
            leafletMapInstance.fitBounds(combined, { padding: [56, 56] });
        } catch (_) {}
    }
}

/** HUD numbers for route `sel` of `routes`. */
function _rteHudInfo(routes, sel, extra) {
    const r = routes[sel] || routes[0];
    return Object.assign({
        distance: _rteFormatDistance(r.distance),
        duration: _rteFormatDuration(r.duration),
        altCount: routes.length - 1, sel, total: routes.length,
    }, extra || {});
}

/** UX-B-07 (batch 27): make route `i` the chosen (thick cyan since batch 49) one; HUD, storage and screen readers follow. */
function sgSelectRoute(i) {
    if (!_rteState || !_rteState.routes[i] || i === _rteState.sel) return;
    const { routes, mode } = _rteState;
    _rteDraw(routes, mode, i, { keepView: true });
    let data = null;
    try { data = JSON.parse(localStorage.getItem('save2go_rte_v1') || 'null'); } catch (_) {}
    if (data && Array.isArray(data.routes) && data.routes.length === routes.length) {
        data.sel = i;
        try { localStorage.setItem('save2go_rte_v1', JSON.stringify(data)); } catch (_) {}
    }
    const hud = document.getElementById('rteInfoHUD');
    const prev = hud && hud._s2gInfo ? hud._s2gInfo : {};
    _rteSetHUD(true, _rteHudInfo(routes, i, { mode, estimated: !!routes[i].estimated || prev.estimated, fromName: prev.fromName, toName: prev.toName, age: prev.age }));
    s2gHaptic('light');
    let live = document.getElementById('v6RteLive');
    if (!live) { live = document.createElement('div'); live.id = 'v6RteLive'; live.className = 'sr-only'; live.setAttribute('role', 'status'); document.body.appendChild(live); }
    live.textContent = '';
    setTimeout(() => { live.textContent = `Route ${i + 1} of ${routes.length} chosen: ${_rteFormatDistance(routes[i].distance)}, about ${_rteFormatDuration(routes[i].duration)}`; }, 50);
}
window.sgSelectRoute = sgSelectRoute;
function sgCycleRoute() { if (_rteState && _rteState.routes.length > 1) sgSelectRoute((_rteState.sel + 1) % _rteState.routes.length); }
window.sgCycleRoute = sgCycleRoute;

/** Remove every route polyline from the map and clear the array. */
function _rteClearLayers() {
    if (!leafletMapInstance) return;
    _rteLayers.forEach(l => { try { leafletMapInstance.removeLayer(l); } catch (_) {} });
    _rteLayers = [];
    _rteState = null;   // UX-B-07 (batch 27)
}

// ── Public API ────────────────────────────────────────────────────────────

/**
 * Fetch routes from OSRM and render them on the map.
 * Called by aap.js rteShowRoute() after parsing the user's input.
 *
 * @param {{ start:[lat,lon], end:[lat,lon], mode:'car'|'foot' }} opts
 * @returns {{ ok:boolean, routeCount?:number, reason?:string }}
 */
async function sgActivateRoute(opts) {
    const { start, end, mode = 'car' } = opts;
    const fromName = opts.fromName || null, toName = opts.toName || null;   // UX-B-29 (batch 16)

    // Cancel any previous in-flight request
    if (_rteAbort) { _rteAbort.abort(); }
    _rteAbort = new AbortController();

    _rteClearLayers();
    _rteSetHUD(false);

    try {
        let routes = await _rteFetchOSRM(start, end, mode, _rteAbort.signal);
        let estimated = false;
        if (mode === 'foot') ({ routes, estimated } = _rteGuardWalking(routes));
        _rteDraw(routes, mode, 0);

        const best = routes[0];
        _rteSetHUD(true, _rteHudInfo(routes, 0, { mode, estimated, fromName, toName }));   // UX-B-07 (batch 27)
        s2gHaptic('light');   // UX-B-23 (batch 27)
        _rteHideRestoreChip();

        _rteToggleSettingsClearBtn(true);

        // Persist the active route so a normal page refresh restores it.
        // A hard refresh or explicit localStorage clear simply starts fresh.
        try {
            localStorage.setItem('save2go_rte_v1', JSON.stringify({
                start, end, mode,
                routes, sel: 0,                                              // UX-B-07 (batch 27): chosen route
                savedAt: Date.now(),
                fromName, toName,                                            // UX-B-29 (batch 16)
                user: (typeof currentUser !== 'undefined' && currentUser) || null,
            }));
        } catch (_) { /* quota exceeded or private-browsing — silently skip */ }

        return { ok: true, routeCount: routes.length, mode, estimated,
                 distance: best.distance, duration: best.duration };

    } catch (err) {
        if (err.name === 'AbortError') return { ok: false, reason: 'cancelled' };
        s2gHaptic('error');   // UX-B-23 (batch 27): double tick with the readable error the sheet shows
        // Walking server down: say so and give the straight-line distance — never a car route.
        if (mode === 'foot' && !err.noRoute) {
            console.warn('[Route] walking unavailable:', err.message);
            return { ok: false, reason: 'foot_unavailable', straight: _rteStraightLine(start, end) };
        }
        console.warn('[Route] OSRM error:', err.message);
        return { ok: false, reason: err.message };
    }
}

/**
 * Remove all route layers from the map and hide the route HUD.
 * Safe to call when no route is active.
 */
function sgClearRoute() {
    if (_rteAbort) { _rteAbort.abort(); _rteAbort = null; }
    _rteClearLayers();
    _rteSetHUD(false);
    _rteToggleSettingsClearBtn(false);
    _rteHideRestoreChip();   // UX-B-29 (batch 16)
    // Remove the persisted route so it does not restore on next page load
    try { localStorage.removeItem('save2go_rte_v1'); } catch (_) {}
}

// UX-B-08 (batch 8, 18 Dec 2026): the route HUD × is now a 44 px target, so an accidental clear must be
// undoable. Before: one tap removed the route for good. Now: "Route cleared" snackbar with Undo (6 s).
function sgClearRouteFromHud(fromChip) {
    let saved = null;
    try { saved = localStorage.getItem('save2go_rte_v1'); } catch (_) {}
    sgClearRoute();
    if (!saved || typeof window.v6Notify !== 'function') return;
    // UX-B-29 (batch 16, 21 Dec 2026): Undo window 6 s → 8 s, and Undo always redraws (even a route older than 24 h).
    window.v6Notify('undo', 'Route cleared', { undo: () => {
        try { localStorage.setItem('save2go_rte_v1', saved); } catch (_) { return; }
        _rteRestoreFromStorage({ force: fromChip !== true });   // from the saved-route chip, Undo brings the chip back
    }, ms: 8000 });
}

// ── Route persistence ─────────────────────────────────────────────────────

/**
 * On page load, check localStorage for a previously saved route and re-draw it.
 * The geometry is stored in full, so no network round-trip is needed.
 * Called once from initMap() after the Leaflet instance is ready.
 */
// UX-B-29 (batch 16, 21 Dec 2026): Before: every launch redrew the last route with only "Walking · 2.1 km /
// about 28 min" — no ends, no age — even a week later. Now: the HUD names both ends when known and says how
// old a restored route is ("saved 3 days ago"); a route older than 24 h is NOT drawn — a "Saved route" chip
// offers Show (draws it) or × (clears it, with Undo). A route saved by another profile on this phone is left alone.
const _RTE_STALE_MS = 24 * 60 * 60 * 1000;
function _rteAgeText(savedAt) {
    const ms = Date.now() - Number(savedAt || 0);
    if (!savedAt || !isFinite(ms) || ms < 60 * 60 * 1000) return '';
    const h = Math.floor(ms / 3600000), d = Math.floor(ms / 86400000);
    if (h < 24) return `saved ${h} h ago`;
    if (d === 1) return 'saved yesterday';
    if (d < 30) return `saved ${d} days ago`;
    try { return 'saved ' + new Date(Number(savedAt)).toLocaleDateString(s2gUiLocale(), { day: 'numeric', month: 'short' }); } catch (_) { return 'saved a while ago'; }
}
function _rteNamesText(from, to) {
    if (!from && !to) return '';
    return `${from || 'Dropped pin'} \u2192 ${to || 'Dropped pin'}`;
}
function _rteHideRestoreChip() { const c = document.getElementById('rteRestoreChip'); if (c) c.classList.add('hidden'); }
function _rteShowRestoreChip(data) {
    let c = document.getElementById('rteRestoreChip');
    if (!c) {
        c = document.createElement('div');
        c.id = 'rteRestoreChip'; c.className = 'v6-rte-restore hidden'; c.setAttribute('role', 'group'); c.setAttribute('aria-label', 'Saved route');
        c.innerHTML = '<i class="fa-solid fa-route" aria-hidden="true"></i><span class="v6-rte-restore-txt"><b>Saved route</b><span></span></span>' +
            '<button type="button" class="v6-rte-restore-go">Show</button>' +
            '<button type="button" class="v6-rte-restore-x" aria-label="Clear saved route"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>';
        document.body.appendChild(c);
        c.querySelector('.v6-rte-restore-go').addEventListener('click', () => { _rteHideRestoreChip(); _rteRestoreFromStorage({ force: true }); });
        c.querySelector('.v6-rte-restore-x').addEventListener('click', () => sgClearRouteFromHud(true));
    }
    const age = _rteAgeText(data.savedAt);
    const bits = [_rteNamesText(data.fromName, data.toName), (data.mode === 'foot' ? 'Walking' : 'Driving')].filter(Boolean);
    c.querySelector('.v6-rte-restore-txt b').textContent = 'Saved route' + (age ? ' \u00b7 ' + age.replace(/^saved /, '') : '');
    c.querySelector('.v6-rte-restore-txt > span').textContent = bits.join(' · ');
    if (age) bits.push(age);
    c.querySelector('.v6-rte-restore-go').setAttribute('aria-label', 'Show saved route, ' + bits.join(', '));
    c.classList.remove('hidden');
}

function _rteRestoreFromStorage(opts) {
    const force = !!(opts && opts.force);
    try {
        const raw = localStorage.getItem('save2go_rte_v1');
        if (!raw) return;
        const data = JSON.parse(raw);
        if (!data || !Array.isArray(data.routes) || !data.routes.length) return;
        if (!force && data.user && typeof currentUser !== 'undefined' && currentUser && data.user !== currentUser) return;
        if (!force && data.savedAt && (Date.now() - data.savedAt) > _RTE_STALE_MS) {
            _rteClearLayers(); _rteSetHUD(false); _rteShowRestoreChip(data);
            return;
        }
        _rteHideRestoreChip();

        // Walking routes saved before batch 6 came from the car-only server: re-check their times.
        let estimated = false;
        if (data.mode === 'foot') ({ routes: data.routes, estimated } = _rteGuardWalking(data.routes));
        // Re-draw the geometry immediately (no network call required)
        // UX-B-07 (batch 27): the chosen route (data.sel) comes back as the chosen one.
        const _sel = Math.min(Math.max(0, Number(data.sel) || 0), data.routes.length - 1);
        _rteDraw(data.routes, data.mode || 'car', _sel);

        _rteSetHUD(true, _rteHudInfo(data.routes, _sel, {
            mode: data.mode || 'car', estimated,
            fromName: data.fromName || null, toName: data.toName || null, age: _rteAgeText(data.savedAt),
        }));
        _rteToggleSettingsClearBtn(true);
        console.log('[Route] Restored from localStorage —', data.routes.length, 'route(s)');
    } catch (err) {
        // Corrupt or incompatible data — silently discard
        console.warn('[Route] Could not restore saved route:', err.message);
        try { localStorage.removeItem('save2go_rte_v1'); } catch (_) {}
    }
}

// ── HUD helpers ───────────────────────────────────────────────────────────

/** Show or hide the floating route info pill (top-left of the map). */
function _rteSetHUD(visible, info) {
    const hud = document.getElementById('rteInfoHUD');
    if (!hud) return;
    if (!visible) { hud.classList.add('hidden'); return; }

    const distEl = document.getElementById('rteHudDistance');
    const durEl  = document.getElementById('rteHudDuration');
    const altBdg = document.getElementById('rteHudAltBadge');
    const altCnt = document.getElementById('rteHudAltCount');

    // Batch 6: say which mode the numbers are for, and when the time is an estimate.
    const modeWord = info.mode === 'foot' ? 'Walking' : 'Driving';
    if (distEl) distEl.textContent = `${modeWord} · ${info.distance || '--'}`;
    if (durEl)  durEl.textContent  = (info.estimated ? `about ${info.duration || '--'} (estimate)` : `about ${info.duration || '--'}`) + (info.age ? ` · ${info.age}` : '');
    // UX-B-29 (batch 16): name both ends when known ("My location → Louvre"); unknown end = "Dropped pin"
    const namesEl = document.getElementById('rteHudNames');
    const names = _rteNamesText(info.fromName, info.toName);
    if (namesEl) { namesEl.textContent = names; namesEl.classList.toggle('hidden', !names); }
    const modeIcon = hud.querySelector('.fa-route, .fa-car, .fa-person-walking');
    if (modeIcon) modeIcon.className = modeIcon.className.replace(/fa-(route|car|person-walking)/, info.mode === 'foot' ? 'fa-person-walking' : 'fa-car');
    hud.setAttribute('aria-label', `${modeWord} route${names ? ', ' + names.replace(' \u2192 ', ' to ') : ''}, ${info.distance || ''}, about ${info.duration || ''}${info.estimated ? ', estimated' : ''}${info.age ? ', ' + info.age : ''}`);
    // UX-B-07 (batch 27): "+2 alt" → "Route 1 of 3" (12 px). The badge is a 44 px button that moves to the
    // next route, so the choice also works without touching the lines (keyboard, VoiceOver).
    hud._s2gInfo = info;
    const total = info.total || ((info.altCount || 0) + 1), selN = (info.sel || 0) + 1;
    if (altBdg && altCnt) {
        const hasAlt = total > 1;
        altBdg.classList.toggle('hidden', !hasAlt);
        if (hasAlt) {
            altCnt.textContent = `Route ${selN} of ${total}`;
            altBdg.setAttribute('aria-label', `Route ${selN} of ${total}. Show the next route`);
        }
    }
    if (total > 1) hud.setAttribute('aria-label', hud.getAttribute('aria-label') + `, route ${selN} of ${total}`);
    hud.classList.remove('hidden');
}

/**
 * Toggle "Clear Route" / "Show Route" button visibility in the settings drawer.
 * show=true  → route is active   → hide Show Route, reveal Clear Route
 * show=false → no active route   → reveal Show Route, hide Clear Route
 */
function _rteToggleSettingsClearBtn(show) {
    const clearBtn = document.getElementById('rteClearBtnSettings');
    const showBtn  = document.getElementById('rteShowBtn');
    if (clearBtn) clearBtn.classList.toggle('hidden', !show);
    if (showBtn)  showBtn.classList.toggle('hidden',   show);
    // Re-evaluate whether Show Route should be enabled (input might still be populated)
    if (!show && typeof rteOnInputChange === 'function') rteOnInputChange();
}

// ═══════════════════════════════════════════════════════════════════════════
//  UX batch 6 (18 Dec 2026): "No exact location" sheet
//  Opened from the per-city bubble. Lists spots saved without coordinates and lets the
//  user add a location by pasting a full Google Maps link ("Find in Google Maps" opens a
//  search for the spot so the link is one copy away). Saved on this device at once and
//  sent to the Sheet with action `update_location`.
// ═══════════════════════════════════════════════════════════════════════════
function _s2gEsc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

function _s2gEnsureApproxSheet() {
    let sh = document.getElementById('v6ApproxSheet');
    if (sh) return sh;
    const ov = document.createElement('div');
    ov.id = 'v6ApproxOverlay'; ov.className = 'v6-sheet-overlay hidden';
    sh = document.createElement('div');
    sh.id = 'v6ApproxSheet'; sh.className = 'v6-sheet'; sh.setAttribute('role', 'dialog');
    sh.setAttribute('aria-modal', 'true'); sh.setAttribute('aria-labelledby', 'v6ApproxTitle');
    sh.innerHTML =
        '<div class="v6-sheet-handle"></div>' +
        '<div class="v6-sheet-head"><span id="v6ApproxTitle" class="v6-sheet-title">No exact location</span>' +
        '<button id="v6ApproxClose" class="v6-sheet-close" aria-label="Close"><i class="fa-solid fa-xmark"></i></button></div>' +
        '<p id="v6ApproxIntro" class="v6-approx-intro"></p>' +
        '<div id="v6ApproxList" class="v6-sheet-list v6-approx-list"></div>' +
        '<p id="v6ApproxStatus" class="v6-approx-status" role="status" aria-live="polite"></p>';
    document.body.appendChild(ov); document.body.appendChild(sh);
    const close = () => s2gCloseApproxSheet();
    ov.addEventListener('click', close);
    sh.querySelector('#v6ApproxClose').addEventListener('click', close);
    return sh;
}

function s2gCloseApproxSheet() {
    const sh = document.getElementById('v6ApproxSheet'), ov = document.getElementById('v6ApproxOverlay');
    if (sh) sh.classList.remove('is-open');
    if (ov) ov.classList.add('hidden');
    if (typeof _setFabsVisible === 'function') _setFabsVisible(true);
}

function s2gOpenApproxSheet(city, spots) {
    const sh = _s2gEnsureApproxSheet();
    const ov = document.getElementById('v6ApproxOverlay');
    const list = sh.querySelector('#v6ApproxList');
    const cityTxt = city || 'this city';
    const render = () => {
        const left = spots.filter(sp => !_s2gHasRealCoords(sp));
        sh.querySelector('#v6ApproxTitle').textContent = `No exact location · ${city || 'Unknown city'}`;
        sh.querySelector('#v6ApproxIntro').textContent = left.length
            ? `${left.length} ${left.length === 1 ? 'spot is' : 'spots are'} saved without a map position, so ${left.length === 1 ? 'it isn’t' : 'they aren’t'} shown as pins. Add a location to put one on the map.`
            : 'All spots here now have a location.';
        list.innerHTML = left.map(sp => {
            const id = _s2gEsc(sp.rowid);
            const q = encodeURIComponent([sp.spot_name, sp.city].filter(Boolean).join(' '));
            return `<div class="v6-approx-row" data-rowid="${id}">` +
                `<div class="v6-approx-row-main"><div class="v6-approx-name">${_s2gEsc(sp.spot_name || 'Unnamed spot')}</div>` +
                `<div class="v6-approx-meta">${_s2gEsc(sp.category || 'General')}</div></div>` +
                `<button type="button" class="v6-btn v6-btn-ghost v6-approx-add" aria-expanded="false" aria-label="Add location for ${_s2gEsc(sp.spot_name || 'this spot')}">Add location</button>` +
                `<div class="v6-approx-edit hidden">` +
                  `<a class="v6-approx-find" href="https://www.google.com/maps/search/?api=1&query=${q}" target="_blank" rel="noopener"><i class="fa-solid fa-magnifying-glass-location" aria-hidden="true"></i> Find in Google Maps</a>` +
                  `<label class="v6-approx-label" for="v6ApproxUrl-${id}">Full Google Maps link</label>` +
                  `<input id="v6ApproxUrl-${id}" class="v6-approx-input" type="url" inputmode="url" autocomplete="off" placeholder="https://www.google.com/maps/…">` +
                  `<p class="v6-approx-hint" aria-live="polite">Open the place in Google Maps, then copy the link from the address bar.</p>` +
                  `<div class="v6-btn-row"><button type="button" class="v6-btn v6-btn-ghost v6-approx-cancel">Cancel</button>` +
                  `<button type="button" class="v6-btn v6-btn-primary v6-approx-save" disabled>Save location</button></div>` +
                `</div></div>`;
        }).join('');
        if (!left.length) setTimeout(s2gCloseApproxSheet, 1200);
    };
    render();
    sh.querySelector('#v6ApproxStatus').textContent = '';

    list.onclick = (e) => {
        const row = e.target.closest('.v6-approx-row'); if (!row) return;
        const edit = row.querySelector('.v6-approx-edit'), addBtn = row.querySelector('.v6-approx-add');
        if (e.target.closest('.v6-approx-add')) {
            list.querySelectorAll('.v6-approx-edit').forEach(x => { if (x !== edit) { x.classList.add('hidden'); x.parentElement.querySelector('.v6-approx-add').setAttribute('aria-expanded', 'false'); } });
            const open = edit.classList.toggle('hidden') === false;
            addBtn.setAttribute('aria-expanded', String(open));
            if (open) edit.querySelector('input').focus();
        } else if (e.target.closest('.v6-approx-cancel')) {
            edit.classList.add('hidden'); addBtn.setAttribute('aria-expanded', 'false'); addBtn.focus();
        } else if (e.target.closest('.v6-approx-save')) {
            const url = edit.querySelector('input').value.trim();
            const c = _s2gCoordsFromMapsUrl(url); if (!c) return;
            const spot = spots.find(sp => String(sp.rowid) === row.dataset.rowid);
            _s2gSetLocOverride(row.dataset.rowid, { lat: c.lat, lon: c.lon, url, at: Date.now() });
            try {
                fetch(API_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'update_location', rowId: row.dataset.rowid, latitude: c.lat, longitude: c.lon,
                        maps_url: url, spot: spot ? (spot.spot_name || '') : '', user: (typeof currentUser !== 'undefined' && currentUser) || 'Unknown Explorer',
                        deviceMeta: (typeof cachedHardwareString !== 'undefined') ? cachedHardwareString : '' }) }).catch(() => {});
            } catch (_) {}
            sh.querySelector('#v6ApproxStatus').textContent = `Location saved. ${spot ? (spot.spot_name || 'The spot') : 'The spot'} is now on the map.`;
            render();
            if (typeof plotDynamicMarkersOnCanvasMap === 'function') plotDynamicMarkersOnCanvasMap();
            if (typeof renderList === 'function') { try { renderList(); } catch (_) {} }
        }
    };
    list.oninput = (e) => {
        if (!e.target.classList.contains('v6-approx-input')) return;
        const edit = e.target.closest('.v6-approx-edit');
        const hint = edit.querySelector('.v6-approx-hint'), save = edit.querySelector('.v6-approx-save');
        const v = e.target.value.trim();
        const c = _s2gCoordsFromMapsUrl(v);
        save.disabled = !c;
        hint.classList.toggle('is-ok', !!c); hint.classList.toggle('is-warn', !c && !!v);
        if (!v) hint.textContent = 'Open the place in Google Maps, then copy the link from the address bar.';
        else if (c) hint.textContent = `✓ Location found (${c.lat.toFixed(4)}, ${c.lon.toFixed(4)}).`;
        else if (/(^|\/\/)(maps\.app\.goo\.gl|goo\.gl\/maps)/i.test(v)) hint.textContent = '⚠ Short links have no map position. Open it, then copy the full link from the address bar.';
        else hint.textContent = '⚠ No map position in this link. The full link contains @ and two numbers.';
    };

    ov.classList.remove('hidden');
    if (typeof _setFabsVisible === 'function') _setFabsVisible(false);
    requestAnimationFrame(() => sh.classList.add('is-open'));
}


// ═══════════════════════════════════════════════════════════════════════════
//  UX-B-01 (batch 7, 18 Dec 2026): selected pin stays visible above the spot card
//  Before: the card (≈300 px+) covered any pin tapped in the lower 40 % of the map and a
//  45 % scrim dimmed the rest, so nothing showed which pin was open. Now the map pans (in
//  parallel with the card, 250 ms) so the pin sits in the middle of the strip above the card,
//  and a bright copy of the pin with a ring is drawn above the scrim. Closing restores the view.
// ═══════════════════════════════════════════════════════════════════════════
const _s2gMarkerByRow = new Map();
let _s2gSelSpot = null;

function _s2gSelectedPinPlace() {
    const el = document.getElementById('v6SelPin');
    if (!el || !_s2gSelSpot || !leafletMapInstance) return;
    const c = _resolveSpotCoords(_s2gSelSpot);
    const mk = _s2gSelSpot.rowid != null ? _s2gMarkerByRow.get(String(_s2gSelSpot.rowid)) : null;
    const ll = mk ? mk.getLatLng() : (c ? L.latLng(c.lat, c.lon) : null);
    if (!ll) { el.hidden = true; return; }
    const pt = leafletMapInstance.latLngToContainerPoint(ll);
    const box = leafletMapInstance.getContainer().getBoundingClientRect();
    el.style.left = (box.left + pt.x) + 'px';
    el.style.top  = (box.top + pt.y) + 'px';
    el.hidden = false;
}

function _s2gShowSelectedPin(spot) {
    if (!leafletMapInstance || !spot) return;
    const tray = document.getElementById('mapDetailTrayHUD');
    if (!tray || tray.classList.contains('hidden')) return;
    if (!_s2gHasRealCoords(spot)) { _s2gClearSelectedPin(); return; }   // no exact place to point at
    _s2gSelSpot = spot;
    let el = document.getElementById('v6SelPin');
    if (!el) {
        el = document.createElement('div'); el.id = 'v6SelPin'; el.setAttribute('aria-hidden', 'true');
        document.body.appendChild(el);
        leafletMapInstance.on('move zoom', _s2gSelectedPinPlace);
        window.addEventListener('resize', _s2gSelectedPinPlace);
    }
    const mk = spot.rowid != null ? _s2gMarkerByRow.get(String(spot.rowid)) : null;
    const src = mk && mk.getElement() ? mk.getElement().querySelector('.custom-map-cube') : null;
    el.innerHTML = '<span class="v6-selpin-ring"></span>' + (src ? src.outerHTML : '<div class="custom-map-cube"><i class="fa-solid fa-location-dot"></i></div>');
    const cube = el.querySelector('.custom-map-cube'); if (cube) cube.classList.remove('opacity-40', 'grayscale', 'is-visited');   // batch 26: selected copy at full strength

    // Pan so the pin sits in the middle of the visible strip above the card.
    const c = _resolveSpotCoords(spot); if (!c) return;
    const ll = mk ? mk.getLatLng() : L.latLng(c.lat, c.lon);
    const size = leafletMapInstance.getSize();
    const box = leafletMapInstance.getContainer().getBoundingClientRect();
    const cardTop = window.innerHeight - tray.offsetHeight;   // layout height, unaffected by the slide-in transform
    const topLimit = 130;                                  // under the search bar + chip row
    const bottomLimit = Math.min(size.y, cardTop - box.top) - 24;
    const pt = leafletMapInstance.latLngToContainerPoint(ll);
    if (bottomLimit - topLimit < 40) { _s2gSelectedPinPlace(); return; }
    // UX-B-25 (batch 26): a ‹ › step in day mode always centres the stop in the strip (one move; itin_map_v6 stepStop).
    const _stepCentre = !!window._s2gSelPinCentre; window._s2gSelPinCentre = false;
    if (_stepCentre || pt.y < topLimit || pt.y > bottomLimit || pt.x < 24 || pt.x > size.x - 24) {
        const targetY = (topLimit + bottomLimit) / 2, targetX = size.x / 2;
        const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        leafletMapInstance.panBy([pt.x - targetX, pt.y - targetY], { animate: !reduce, duration: 0.25, easeLinearity: 0.5 });
    }
    _s2gSelectedPinPlace();
}

function _s2gClearSelectedPin() {
    _s2gSelSpot = null;
    const el = document.getElementById('v6SelPin'); if (el) { el.hidden = true; el.innerHTML = ''; }
}

// UX-B-15 (batch 8, 18 Dec 2026): the Layers button reports aria-expanded, and focus returns to it when the
// style menu closes while focus was inside (style picked, Escape via back_v6.js, or outside tap).
(function _s2gLayersMenuA11y() {
    function init() {
        const deck = document.getElementById('mapLayerStyleDropdownDeck');
        const btn  = document.getElementById('v6LayersBtn');
        if (!deck || !btn || deck._s2gObs) return;
        const sync = () => {
            const open = !deck.classList.contains('hidden');
            btn.setAttribute('aria-expanded', open ? 'true' : 'false');
            if (open) {
                const on = deck.querySelector('.v6-layer-opt.is-on') || deck.querySelector('.v6-layer-opt');
                if (on && btn === document.activeElement) setTimeout(() => on.focus({ preventScroll: true }), 0);
            } else if (deck.contains(document.activeElement)) {
                btn.focus({ preventScroll: true });
            }
        };
        deck._s2gObs = new MutationObserver(sync);
        deck._s2gObs.observe(deck, { attributes: true, attributeFilter: ['class'] });
        sync();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
