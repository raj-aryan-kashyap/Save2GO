// ================================================================
//  sw.js  —  Save2Go V5 Service Worker
//
//  CACHING STRATEGY
//  ─────────────────
//  • App shell (HTML/JS/CSS/icons) → Cache-first, refresh in background
//  • POST requests                 → Network-only (never cache mutations)
//  • External APIs (GAS, OWM,      → Network-only (never cache live data)
//    Gemini, googleapis, etc.)
//  • Static assets from CDNs       → Cache-first (Leaflet, FA, Tailwind)
// ================================================================

const CACHE_VERSION  = 'save2go-v5-r101';
const SHELL_CACHE    = CACHE_VERSION + '-shell';
const CDN_CACHE      = CACHE_VERSION + '-cdn';

// App-shell assets to pre-cache on install.
// Relative paths resolve against the SW's own URL
// (e.g. https://raj-aryan-kashyap.github.io/Save2GO/sw.js),
// so they correctly target the repo subdirectory (whatever its name)
// rather than the bare GitHub Pages root domain.
const SHELL_ASSETS = [
    './',
    './index.html',
    './aap.js',
    './map.js',
    './itinerary.js',
    './smart_search.js',
    // UX-A-22 (batch 55, 24 Dec 2026): './notification.js' removed — index.html never loads it, there is no push
    // subscription or 'push'/'notificationclick' handler here, so the app sends no notifications (file kept in the repo).
    // UX-E-26 (batch 54, 24 Dec 2026): './ai_assist.js' removed — index.html never loads it (the file stays in the repo).
    './ui_v6.js',
    './filter_v6.js',
    './itin_map_v6.js',
    './planner_v6.js',
    './itin_tab_v6.js',
    './spots_v6.js',
    './trip_form_v6.js',
    './back_v6.js',
    './manifest.json',
    './style.css',
    './tailwind.build.css',                  // UX-0-21 (batch 54): precompiled Tailwind, replaces the cdn.tailwindcss.com runtime
    './favicon.png',
    './save2go_app_icon_192x192.png',
    './save2go_app_icon_512x512.png',
    './save2go_app_icon_180x180.png',        // UX-A-31 (batch 48): iPhone home-screen icon
    './save2go_app_icon_maskable_512.png',   // UX-A-31 (batch 48): Android adaptive icon, mark inside the safe zone
];

// Hostname patterns that must ALWAYS go to the network (never cached)
const NETWORK_ONLY_HOSTS = [
    'script.google.com',        // GAS web-app endpoint
    'script.googleusercontent.com',
    'generativelanguage.googleapis.com',  // Gemini API
    'api.openweathermap.org',   // weather (preserved, not currently called)
    'openweathermap.org',
    'api.open-meteo.com',                 // Open-Meteo weather forecast
    'air-quality-api.open-meteo.com',     // Open-Meteo air quality
    'geocoding-api.open-meteo.com',       // Open-Meteo geocoding (planner search)
    'nominatim.openstreetmap.org',        // reverse-geocoding + route place-name geocoding
    'router.project-osrm.org',           // OSRM routing (Route Planner feature)
    '7timer.info',                        // 7Timer! ASTRO seeing/transparency calibration
    'latest.currency-api.pages.dev',      // FX rates — primary   (fawazahmed0, daily)
    'cdn.jsdelivr.net',                   // FX rates — CDN fallback (fawazahmed0, daily)
    // UX-A-37 (batch 14, 21 Dec 2026): hosts the app calls that were missing here (they already went to the
    // network through Rule 5, so behaviour is unchanged). Keep this list and Settings › Privacy and data
    // (index.html #v6PrivacySheet) in step. Map tiles (Stadia, CARTO, Esri) also pass through Rule 5.
    'routing.openstreetmap.de',           // FOSSGIS walking / car routes
    'date.nager.at',                      // public holidays (country code + year)
    'api.languagetool.org',               // spelling check for AI search text
];


// ──────────────────────────────────────────────────────────────
//  INSTALL  — pre-cache app shell
// ──────────────────────────────────────────────────────────────
self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(SHELL_CACHE)
            // cache:'reload' bypasses the browser HTTP cache so a new SW version
            // never pre-caches a stale index.html / JS from the previous deploy.
            .then(cache => cache.addAll(SHELL_ASSETS.map(u => new Request(u, { cache: 'reload' }))))
            .catch(() => {
                // Non-fatal: shell pre-cache failure should not block SW install.
                // Assets will be cached on first use instead.
            })
            // UX-A-12 (batch 48, 24 Dec 2026): the update moment is announced, not silent.
            // Before: every new worker called skipWaiting() at once, so the page reloaded the moment it took over
            // (index.html controllerchange), discarding anything typed. Now: the very first install still activates
            // at once (nothing to replace); an update waits until the page shows "Update ready · Reload" and the
            // user taps Reload (or the app is closed / hidden with nothing open, see index.html s2gWireUpdates),
            // which posts { type: 'SKIP_WAITING' } below. Offline keeps working: the old worker and caches stay in
            // charge until the new one activates.
            .then(() => { if (!self.registration.active) return self.skipWaiting(); })
    );
});

// UX-A-12 (batch 48): the page asks the waiting worker to take over (user tapped Reload, or it was safe to apply).
self.addEventListener('message', event => {
    if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});


// ──────────────────────────────────────────────────────────────
//  ACTIVATE  — delete stale caches from previous SW versions
// ──────────────────────────────────────────────────────────────
self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(keys =>
            Promise.all(
                keys
                    .filter(key => key !== SHELL_CACHE && key !== CDN_CACHE)
                    .map(key => {
                        console.log('[SW] Deleting stale cache:', key);
                        return caches.delete(key);
                    })
            )
        ).then(() => self.clients.claim())  // take control of all open tabs immediately
    );
});


// ──────────────────────────────────────────────────────────────
//  FETCH  — route every request through the right strategy
// ──────────────────────────────────────────────────────────────
self.addEventListener('fetch', event => {
    const req = event.request;
    const url = new URL(req.url);

    // ── Rule 1: POST / non-GET → always network, never cache ──────────────────
    // This covers ALL GAS mutations (update_status, ai_assist_process,
    // smart_search_process, sync_itinerary, etc.).
    if (req.method !== 'GET') {
        event.respondWith(fetch(req));
        return;
    }

    // ── Rule 2: Network-only hosts → live data, no cache ──────────────────────
    if (NETWORK_ONLY_HOSTS.some(host => url.hostname.includes(host))) {
        event.respondWith(fetch(req));
        return;
    }

    // ── Rule 3: CDN assets (Leaflet, FontAwesome, Tailwind) → cache-first ─────
    if (url.hostname === 'cdn.tailwindcss.com'
     || url.hostname === 'unpkg.com'
     || url.hostname === 'cdnjs.cloudflare.com'
     || url.hostname === 'djlorenz.github.io') {     // LP tile layer
        event.respondWith(
            caches.open(CDN_CACHE).then(cache =>
                cache.match(req).then(cached => {
                    if (cached) return cached;
                    return fetch(req).then(resp => {
                        if (resp.ok) cache.put(req, resp.clone());
                        return resp;
                    });
                })
            )
        );
        return;
    }

    // ── Rule 4: App-shell assets (same origin) → cache-first + background refresh
    if (url.origin === self.location.origin) {
        event.respondWith(
            caches.open(SHELL_CACHE).then(cache =>
                // UX-E-33 (batch 42, 23 Dec 2026): the share target opens ./?share=1&url=…; serve the cached app shell for
                // it (ignoreSearch) and don't store one copy per shared link.
                cache.match(req, (req.mode === 'navigate' && url.search) ? { ignoreSearch: true } : undefined).then(cached => {
                    // Always kick off a network fetch to refresh the cache
                    const networkFetch = fetch(req).then(resp => {
                        if (resp.ok && !(req.mode === 'navigate' && url.search)) cache.put(req, resp.clone());
                        return resp;
                    }).catch(() => null);

                    // Return cached version immediately if available;
                    // otherwise wait for network (first visit / cold start)
                    return cached || networkFetch;
                })
            )
        );
        return;
    }

    // ── Rule 5: Everything else → plain network pass-through ──────────────────
    event.respondWith(fetch(req));
});
