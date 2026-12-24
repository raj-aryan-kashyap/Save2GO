// UX-0-20 (batch 37, 23 Dec 2026): dates and times here use s2gUiLocale() / s2gTimeOpts() (aap.js), so they follow the phone's
// locale and 12/24 h. Before: [] / undefined (browser default) or forced 'en-US'.
// ================================================================
// UX-B-37 (batch 16, 21 Dec 2026): walk totals and nearby-spot distances use the app's one formatter s2gFmtDistance (aap.js).
// UX-B-37 (batch 23, 22 Dec 2026): the trip total "N km on foot" now uses it too, so it follows Distance units (was toFixed(1) + km).
//  itin_tab_v6.js  —  Save2Go V6 · itinerary tab
//
//  1. Trips list (Happening now / Upcoming / Past) + day agenda with travel
//     between stops, day summary and one action sheet per stop
//  2. Manual edits: drag to reorder, change a time, pin a time
//  3. Add a stop (search saved spots → best slot), also from the map card
//  4. Swap for 3 nearby, open, similar alternatives
//  5. Undo for done / skip / remove / move / swap / add / reorder / time
//  6. Open the day's route in Google Maps
//  7. Add trip or day to calendar (.ics with reminders)
//  8. Share: text, read-only link (plan packed in the URL), print / PDF
//  9. Tickets + notes per stop, booked time = fixed time
// 10. Day cost estimate from prices in the sheet's booking text
// 11. Slimmer cloud payload, "last updated" conflict handling, offline queue
//     and a visible saved / syncing / offline status
//
//  Reuses itinerary.js data (savedItineraries, activeItineraryId, …) and
//  planner_v6.js helpers (travel, opening hours, categories).
// ================================================================
(function () {
    'use strict';
    window.__v6ItinTab = true;

    const $ = id => document.getElementById(id);
    const has = n => typeof window[n] === 'function';
    const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const P = () => window.v6Planner;
    const itins = () => { try { return savedItineraries || []; } catch (_) { return []; } };
    const spots = () => { try { return travelSpots || []; } catch (_) { return []; } };
    const active = () => (has('getActiveItinerary') ? getActiveItinerary() : null);
    const dayIdx = () => { try { return activeItineraryDayTracker || 0; } catch (_) { return 0; } };
    const today = () => (has('_getLocalYMD') ? _getLocalYMD(0) : new Date().toISOString().slice(0, 10));
    const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
    const toast = (m, ms) => { if (has('v6Notify')) v6Notify('info', m, { ms: ms }); };
    const snack = (m, label, fn, ms) => { if (has('v6Notify')) v6Notify('action', m, { label: label, fn: fn, ms: ms || 6000 }); else toast(m); };
    const isStar = s => ['high', '🔥', 'must do', 'starred'].includes(String((s && s.priority) || '').toLowerCase());

    function fmtT(min) {
        if (min == null || isNaN(min)) return '';
        const d = new Date(2000, 0, 1, 0, Math.round(min));
        return d.toLocaleTimeString(s2gUiLocale(), s2gTimeOpts());
    }
    function dateObj(ds) { const [y, m, d] = String(ds).split('-').map(Number); return new Date(y, m - 1, d); }
    const fmtD = (ds, o) => ds ? dateObj(ds).toLocaleDateString(s2gUiLocale(), o || { weekday: 'short', day: 'numeric', month: 'short' }) : '';
    function fmtRange(a, b) {
        if (!a) return 'No dates';
        if (!b || a === b) return fmtD(a, { day: 'numeric', month: 'short' });
        const A = dateObj(a), B = dateObj(b);
        if (A.getMonth() === B.getMonth()) return `${A.getDate()}–${B.toLocaleDateString(s2gUiLocale(), { day: 'numeric', month: 'short' })}`;
        return `${fmtD(a, { day: 'numeric', month: 'short' })} – ${fmtD(b, { day: 'numeric', month: 'short' })}`;
    }
    const daysBetween = (a, b) => Math.round((dateObj(b) - dateObj(a)) / 864e5);
    function durTxt(m) { m = Math.round(m); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}`; }

    // ── data helpers ─────────────────────────────────────────────────────────
    const DESC = ['spot_name', 'category', 'notes', 'long_description', 'opening_hours', 'booking_requirement', 'instagram_url', 'ticket_url', 'maps_url', 'latitude', 'longitude', 'city', 'status'];
    function live(item) { return item ? spots().find(s => String(s.rowid) === String(item.rowid)) : null; }
    function hydrate(item) {
        const l = live(item); if (!l) return item;
        const out = Object.assign({}, item);
        DESC.forEach(k => { if (l[k] != null && l[k] !== '') out[k] = l[k]; });
        return out;
    }
    function hydrateAll() {
        if (!spots().length) return;
        itins().forEach(it => (it.days || []).forEach(d => (d.timeline || []).forEach(item => {
            const l = live(item); if (!l) return;
            DESC.forEach(k => { if ((item[k] == null || item[k] === '') && l[k] != null) item[k] = l[k]; });
        })));
    }
    function coords(o) { const c = o && P() ? (function () { const la = parseFloat(o.latitude ?? o._lat), lo = parseFloat(o.longitude ?? o._lng); return (!isNaN(la) && !isNaN(lo) && !(la === 0 && lo === 0)) ? { lat: la, lon: lo } : null; })() : null; return c; }
    function realDays(it) { return (it.days || []).filter(d => d && !d.isSuggested && d.date); }
    function saveAndSync(it) { if (has('syncItineraryToCloud')) syncItineraryToCloud(it, 'save'); else if (has('_saveItineraries')) _saveItineraries(); }
    const snap = it => JSON.stringify(it.days);
    function restore(it, json, msg) { it.days = JSON.parse(json); saveAndSync(it); render(); if (msg) toast(msg); }
    // UX-F-23 (batch 46, 24 Dec 2026): focus survives re-renders and sheet closes. Before: render() rebuilt the strip and
    // the agenda, so the focused day tab / stop button was destroyed and focus fell to <body>; closing a sheet after an
    // edit returned focus to a node that no longer existed. Now: the focused element is described (stop rowid + action,
    // day key, action name or id) and the same control is focused again in the new DOM (the stop's main button if the
    // exact control is gone, e.g. a Fix that no longer applies).
    function focusLoc(el) {
        if (!el || el === document.body || !el.isConnected || !el.closest) return null;
        const li = el.closest('.v6-stop'), act = (el.dataset && el.dataset.act) || '';
        if (li) return { rowid: li.dataset.rowid, i: +li.dataset.i, act: act || (el.classList.contains('v6-stop-main') ? 'open' : '') };
        if (el.closest('#v6DayStrip')) { const b = el.closest('[data-day]'); return b ? { day: b.dataset.day } : null; }
        if (act) return { act };
        if (el.id) return { id: el.id };
        return null;
    }
    function focusFromLoc(loc) {
        if (!loc) return false;
        const box = $('itineraryTimelineScrollContainer'); let el = null;
        const q = (root, s) => { try { return root && root.querySelector(s); } catch (_) { return null; } };
        if (loc.rowid != null) {
            // the stop itself, else (moved to another day / removed) the stop now in its place, else the last one (RUI-80)
            let li = q(box, `.v6-stop[data-rowid="${CSS.escape(String(loc.rowid))}"]`); const same = !!li;
            if (!li && box) { const all = box.querySelectorAll('.v6-stop'); li = all[Math.min(loc.i || 0, all.length - 1)] || null; }
            el = li && ((same && loc.act && q(li, `[data-act="${loc.act}"]`)) || q(li, '.v6-stop-main'));
            if (!el) el = q(box, '[data-act="add"]');
        }
        else if (loc.day != null) { const s = $('v6DayStrip'); el = q(s, `[data-day="${loc.day}"]`) || q(s, '[aria-selected="true"]'); }
        else if (loc.act) el = q(box, `[data-act="${loc.act}"]`);
        else if (loc.id) el = $(loc.id);
        if (!el || el.disabled) return false;
        try { el.focus({ preventScroll: true }); } catch (_) { el.focus(); }
        return document.activeElement === el;
    }

    // ── trip status ──────────────────────────────────────────────────────────
    function tripInfo(it) {
        const rd = realDays(it).slice().sort((a, b) => (a.date < b.date ? -1 : 1));
        const first = rd[0] && rd[0].date, last = rd.length ? rd[rd.length - 1].date : null;
        const t = today();
        // UX-F-31 (batch 47, 24 Dec 2026): skipped stops leave the "x of y done" count. Before: a 12-stop trip with
        // 2 skipped and 10 visited read "10 of 12 done" and never reached 100 %. Now: "10 of 10 done · 2 skipped".
        const every = rd.flatMap(d => d.timeline || []);
        const all = every.filter(s => !s.isSkipped), skipped = every.length - all.length;
        const done = all.filter(s => s.isDone).length;
        let status = !first ? 'upcoming' : t < first ? 'upcoming' : t > last ? 'past' : 'now';
        let next = null, nextDay = null;
        if (status === 'now') {
            const td = rd.find(d => d.date === t);
            // UX-F-31 (batch 22, 21 Dec 2026): a skipped stop is never "Up next". Before: only !isDone was checked.
            const open = s => !s.isDone && !s.isSkipped;
            if (td) next = (td.timeline || []).find(s => open(s) && (s.sch_end || 0) > nowMin()) || null, nextDay = td;
            if (!next) { const fd = rd.find(d => d.date > t && (d.timeline || []).some(open)); if (fd) { nextDay = fd; next = fd.timeline.find(open); } }
        }
        const dayNo = status === 'now' ? rd.findIndex(d => d.date >= t) + 1 : 0;
        // UX-F-31 (batch 22): today falls between two trip days (a gap). Before: the badge borrowed the next day's
        // number ("Day 3 of 5"). Now: the card says "Between days · next is Day 3".
        const gap = status === 'now' && !rd.some(d => d.date === t);
        return { rd, first, last, status, total: all.length, done, skipped, next, nextDay, dayNo, gap, days: rd.length };
    }

    // ════════════════════════════════════════════════════════════════════
    //  11. SYNC — slim payload, updatedAt, offline queue, status
    // ════════════════════════════════════════════════════════════════════
    const HEAVY = ['notes', 'long_description', 'opening_hours', 'booking_requirement', 'search_keywords', 'parsed_query', 'instagram_url', 'ticket_url', 'maps_url', 'reference_link', 'distStr'];
    function slimItem(x) { const o = {}; Object.keys(x || {}).forEach(k => { if (!HEAVY.includes(k) && x[k] !== undefined) o[k] = x[k]; }); return o; }
    function slimDays(days) { return Array.isArray(days) ? days.map(d => Object.assign({}, d, { timeline: (d.timeline || []).map(slimItem) })) : days; }
    function slim(it) {
        const o = Object.assign({}, it);
        o.days = slimDays(it.days);
        ['_preRecalcSnapshot', '_recalcBaseSnapshot', '_pendingSuggestedDays'].forEach(k => { if (o[k]) o[k] = slimDays(o[k]); });
        return o;
    }
    window.v6SlimItinerary = slim;
    const userKey = () => { try { return String(currentUser || '').trim().toLowerCase().replace(/\s+/g, '_'); } catch (_) { return ''; } };
    const pendKey = () => `v6_itin_pending_${userKey()}`;
    // UX-F-27 (batch 40, 23 Dec 2026): "Recently deleted" — a copy of each deleted trip, on this phone only, 7 days,
    // per profile. Storage-full is reported, never silent. delWindow = trips still inside their Undo window.
    const TRASH_KEY = 's2g_trip_trash_v1', TRASH_MS = 7 * 86400000;
    const delWindow = new Set(), delTimers = new Map(), delSent = new Set();
    const trashUser = () => { try { return String(currentUser || ''); } catch (_) { return ''; } };
    function trashAll() { try { const a = JSON.parse(localStorage.getItem(TRASH_KEY) || '[]'); return Array.isArray(a) ? a.filter(e => e && e.it && Date.now() - e.at < TRASH_MS) : []; } catch (_) { return []; } }
    function trashSave(a) { try { if (a.length) localStorage.setItem(TRASH_KEY, JSON.stringify(a)); else localStorage.removeItem(TRASH_KEY); } catch (_) { if (typeof window.v6Notify === 'function') window.v6Notify('warn', "Couldn't keep a copy in Recently deleted: phone storage is full. Undo still works for a few seconds.", { ms: 6000 }); } }
    const trashList = () => trashAll().filter(e => e.user === trashUser());
    function trashAdd(it, idx, extra) { const a = trashAll().filter(e => !(e.it.id === it.id && e.user === trashUser())); a.push(Object.assign({ user: trashUser(), at: Date.now(), idx, it }, extra || {})); trashSave(a); }   // extra: { remote, deletedAt } (batch 58)
    function trashRemove(id) { trashSave(trashAll().filter(e => !(e.it.id === id && e.user === trashUser()))); }
    const pending = () => { try { return JSON.parse(localStorage.getItem(pendKey()) || '{}'); } catch (_) { return {}; } };
    // UX-A-28 (batch 14, 21 Dec 2026): a full phone storage no longer fails silently (before: the error was swallowed)
    const setPending = p => { try { localStorage.setItem(pendKey(), JSON.stringify(p)); } catch (_) { if (typeof window.v6Notify === 'function') window.v6Notify('error', "Couldn't save this change on the phone: storage is full. Stay online so it can sync.", { ms: 0 }); } };
    // UX-F-15 (batch 12, 18 Dec 2026): honest sync wording. The trip POST is no-cors, so its reply can't be read and
    // nothing confirms the Sheet stored it. Before: green check + "Saved" as soon as the fetch resolved.
    // Now: "Saved on this phone · syncing" → "Saved on this phone · sent 14:05" (neutral, no green check);
    // offline "Will sync when online" (screen readers also hear "saved on this phone"). Changes are read out through a polite live region.
    const syncState = {};   // id → 'syncing' | 'saved' (= sent, unconfirmed) | 'offline'
    const sentAt = {};
    const hm = t => new Date(t).toLocaleTimeString(s2gUiLocale(), s2gTimeOpts());
    function syncLive(id) {
        let el = $('v6TripSyncLive');
        if (!el) { el = document.createElement('div'); el.id = 'v6TripSyncLive'; el.className = 'sr-only'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); document.body.appendChild(el); }
        const a = active(); if (!a || a.id !== id) return;
        const tmp = document.createElement('div'); tmp.innerHTML = syncLabel(id); el.textContent = tmp.textContent.trim();
    }
    function setSync(id, st) { syncState[id] = st; if (st === 'saved') sentAt[id] = Date.now(); paintSync(); syncLive(id); }
    function paintSync() {
        const it = active();
        const sub = $('v6ItdSub');
        if (sub && it) sub.innerHTML = subLine(it);
        const p = Object.keys(pending()).length;
        const head = $('v6TripsSync');
        if (head) head.innerHTML = p ? `<i class="fa-solid fa-cloud-arrow-up"></i> ${p} ${p === 1 ? 'change' : 'changes'} waiting to sync` : '';
        // UX-F-14 (batch 22): the "Not synced yet" tag on trip cards follows the queue without a full re-render
        const pq = pending();
        document.querySelectorAll('.v6-trip[data-id]').forEach(c => {
            const tag = c.querySelector('.v6-trip-unsynced');
            if (!pq[c.dataset.id] && tag) tag.remove();
            else if (pq[c.dataset.id] && !tag) { const sub = c.querySelector('.v6-trip-sub'); if (sub) sub.insertAdjacentHTML('afterend', '<div class="v6-trip-unsynced"><i class="fa-solid fa-cloud-arrow-up" aria-hidden="true"></i> Not synced yet · saved on this phone</div>'); }
        });
        // UX-A-28 (batch 14): the hub, avatar name and offline strip show the same count outside this tab
        if (typeof window.v6RefreshAvatar === 'function') { try { window.v6RefreshAvatar(); } catch (_) {} }
    }
    function syncLabel(id) {
        const p = pending()[id];
        const st = syncState[id];
        if (st === 'syncing') return '<span class="v6-sync is-busy"><i class="fa-solid fa-arrows-rotate" aria-hidden="true"></i> Saved on this phone · syncing</span>';
        if (p || st === 'offline') return `<span class="v6-sync is-warn"><i class="fa-solid fa-cloud-arrow-up" aria-hidden="true"></i> ${navigator.onLine === false ? 'Will sync when online' : 'Will retry sync'}<span class="sr-only">, saved on this phone</span></span>`;
        if (st === 'saved') return `<span class="v6-sync is-busy"><i class="fa-solid fa-cloud-arrow-up" aria-hidden="true"></i> Saved on this phone · sent ${hm(sentAt[id] || Date.now())}</span>`;
        return '';
    }
    const origSync = window.syncItineraryToCloud;
    async function syncV6(itin, action) {
        const del = action === 'delete';
        const real = itin && itin.id ? itins().find(i => i.id === itin.id) : null;
        if (!del && real) real.updatedAt = Math.max(Date.now(), (real.updatedAt || 0) + 1);   // UX-F-35 (batch 56): never older than the copy it replaces (a fast clock elsewhere)
        if (has('_saveItineraries')) _saveItineraries();
        if (!itin || !itin.id) return;
        let user = null; try { user = currentUser || null; } catch (_) {}
        if (!user) return;
        let backend = null; try { backend = (typeof BACKEND_URL !== 'undefined') ? BACKEND_URL : (typeof API_URL !== 'undefined' ? API_URL : null); } catch (_) {}
        if (!backend) return;
        const p = pending(); p[itin.id] = del ? 'delete' : 'save'; setPending(p);
        if (typeof window.s2gUndoNoteSync === 'function') window.s2gUndoNoteSync();   // UX-0-07 (batch 52): "Undone · will sync when online"
        if (!navigator.onLine) { setSync(itin.id, 'offline'); return; }
        // UX-A-21 (batch 23, 22 Dec 2026): a profile made offline isn't on the sheet yet (or its name was taken
        // meanwhile): its trip changes wait in the queue and are sent after "Profile synced" (aap.js).
        if (typeof window.s2gProfileWaiting === 'function' && window.s2gProfileWaiting(user)) { setSync(itin.id, 'offline'); return; }
        setSync(itin.id, 'syncing');
        const payload = { action: 'sync_itinerary', user, itin_id: itin.id, method: del ? 'delete' : 'save', data: del ? undefined : slim(real || itin) };
        try {
            await fetch(backend, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
            const q = pending(); delete q[itin.id]; setPending(q);
            setSync(itin.id, 'saved');
        } catch (err) {
            console.warn('[Itinerary V6] sync failed, queued', err);
            setSync(itin.id, 'offline');
        }
    }
    async function flushPending() {
        const p = pending();
        for (const id of Object.keys(p)) {
            if (p[id] === 'delete') { if (delWindow.has(id)) continue; delSent.add(id); await syncV6({ id }, 'delete'); }   // UX-F-27: not during the Undo window
            else if (tombConflict(id)) continue;   // UX-F-27 (batch 58): deleted on another device — waits for Keep it / Remove
            else { const it = itins().find(i => i.id === id); if (it) await syncV6(it, 'save'); else { const q = pending(); delete q[id]; setPending(q); } }
        }
        paintSync();
    }
    window.v6FlushItinSync = flushPending;

    // ── UX-F-35 (batch 56, 24 Dec 2026): when another device's version replaces yours ──────────────────────────
    // Before: a newer cloud copy silently replaced the trip; only if this phone had an unsent save did a 4.5 s toast say
    // "was changed on another device", and the phone's edits (done ticks, notes, moved stops) were gone for good.
    // Now: newer still wins, but this phone's version is kept as a backup (per profile + trip, last 3, 7 days, each
    // ≤ 150 KB and all ≤ 400 KB, oldest dropped first), and the trip shows a note until read: "Updated from another
    // device · 2 stops moved, 1 added" with both times (so clock skew is visible), View changes (a list) and Keep mine
    // (puts this phone's version back as the newest and syncs it; Undo returns the other device's version).
    const BK_KEY = 's2g_trip_backups_v1', RN_KEY = 's2g_trip_remote_note_v1', BK_MAX = 3, BK_MS = 7 * 86400000, BK_ONE = 150000, BK_ALL = 400000;
    const bkUser = () => userKey();
    function bkAll() { try { const o = JSON.parse(localStorage.getItem(BK_KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (_) { return {}; } }
    function rnAll() { try { const o = JSON.parse(localStorage.getItem(RN_KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (_) { return {}; } }
    function rnSave(o) { try { if (Object.keys(o).length) localStorage.setItem(RN_KEY, JSON.stringify(o)); else localStorage.removeItem(RN_KEY); } catch (_) {} }
    function bkSave(o) {
        // drop expired, then oldest, until under the cap
        const flat = []; Object.keys(o).forEach(k => { o[k] = (o[k] || []).filter(b => Date.now() - b.at < BK_MS); o[k].forEach(b => flat.push([k, b])); if (!o[k].length) delete o[k]; });
        let size = JSON.stringify(o).length;
        flat.sort((a, b) => a[1].at - b[1].at);
        while (size > BK_ALL && flat.length) { const [k, b] = flat.shift(); o[k] = (o[k] || []).filter(x => x !== b); if (!o[k].length) delete o[k]; size = JSON.stringify(o).length; }
        try { if (Object.keys(o).length) localStorage.setItem(BK_KEY, JSON.stringify(o)); else localStorage.removeItem(BK_KEY); return true; }
        catch (_) { toast('Couldn’t keep this phone’s version: storage is full.', 5000, 'warn'); return false; }
    }
    const tripSig = it => JSON.stringify([it.title, (it.days || []).map(d => [d.date, ((d && d.timeline) || []).map(x => [String(x.rowid), x.sch_start, x.sch_end, !!x.isDone, !!x.isSkipped, x._note || '', x._ticketCode || '', x._bookedTime != null ? x._bookedTime : ''])])]);
    function tripDiff(L, C) {
        const pos = it => { const m = new Map(); (it.days || []).forEach((d, di) => ((d && d.timeline) || []).forEach((x, i) => { const k = String(x.rowid); if (!m.has(k)) m.set(k, { di, t: x.sch_start, done: !!x.isDone, note: x._note || '', name: (hydrate(Object.assign({}, x)).spot_name) || x.spot_name || 'A stop' }); })); return m; };
        const a = pos(L), b = pos(C), moved = [], added = [], removed = [], other = [];
        b.forEach((v, k) => { const u = a.get(k); if (!u) added.push(v); else if (u.di !== v.di || u.t !== v.t) moved.push({ name: v.name, from: u, to: v }); else if (u.done !== v.done || u.note !== v.note) other.push({ name: v.name, from: u, to: v }); });
        a.forEach((u, k) => { if (!b.has(k)) removed.push(u); });
        return { moved, added, removed, other, renamed: L.title !== C.title ? [L.title, C.title] : null };
    }
    function diffWords(df) {
        const w = [];
        if (df.moved.length) w.push(`${df.moved.length} ${df.moved.length === 1 ? 'stop' : 'stops'} moved`);
        if (df.added.length) w.push(`${df.added.length} added`);
        if (df.removed.length) w.push(`${df.removed.length} removed`);
        if (df.other.length) w.push(`${df.other.length} ${df.other.length === 1 ? 'stop' : 'stops'} changed`);
        if (df.renamed) w.push('renamed');
        return w.join(', ') || 'small changes';
    }
    function remoteReplaced(L, C, hadEdits) {
        const key = bkUser() + '|' + L.id, o = bkAll();
        const copy = JSON.parse(JSON.stringify(slim(L)));
        if (JSON.stringify(copy).length <= BK_ONE) { o[key] = (o[key] || []).concat([{ at: Date.now(), localAt: L.updatedAt || 0, it: copy }]).slice(-BK_MAX); bkSave(o); }
        const df = tripDiff(L, C);
        const n = rnAll(); n[key] = { at: Date.now(), cloudAt: C.updatedAt || 0, localAt: L.updatedAt || 0, hadEdits, words: diffWords(df) }; rnSave(n);
        const open = active() && active().id === C.id && !$('itineraryDetailView').classList.contains('hidden');
        if (open && has('v6Notify')) v6Notify('action', `“${C.title}” updated from another device · ${diffWords(df)}`, { label: 'View changes', fn: () => showRemoteChanges(C.id), ms: 8000 });
    }
    function remoteNoteFor(id) { const n = rnAll()[bkUser() + '|' + id]; return n && Date.now() - n.at < BK_MS ? n : null; }
    function latestBackup(id) { const a = bkAll()[bkUser() + '|' + id] || []; return a.length ? a[a.length - 1] : null; }
    function clearRemoteNote(id) { const n = rnAll(); delete n[bkUser() + '|' + id]; rnSave(n); }
    function paintRemoteNote(it, host) {
        const n = remoteNoteFor(it.id), bk = latestBackup(it.id);
        if (!n || !bk || !has('s2gBanner')) return;
        const hm2 = t => t ? new Date(t).toLocaleString(s2gUiLocale(), Object.assign({ day: 'numeric', month: 'short' }, s2gTimeOpts())) : 'unknown time';
        const el = s2gBanner(host, { tone: 'info', icon: 'fa-clock-rotate-left', title: `Updated from another device · ${n.words}`,
            text: `${n.hadEdits ? 'Your unsynced changes on this phone were replaced. ' : ''}Other device: ${hm2(n.cloudAt)} · this phone: ${hm2(n.localAt)}.`,
            action: { label: 'Keep mine', fn: () => keepMine(it.id) }, onDismiss: () => clearRemoteNote(it.id), replace: false });
        if (!el) return;
        el.classList.add('v6-remote-note');
        const v = document.createElement('button'); v.type = 'button'; v.className = 'v6-btn v6-btn-ghost v6-inline-act'; v.textContent = 'View changes';
        v.addEventListener('click', () => showRemoteChanges(it.id));
        const acts = document.createElement('div'); acts.className = 'v6-remote-acts';
        const keep = el.querySelector('.v6-inline-act'); acts.append(v, keep);
        el.appendChild(acts);   // own row under the text (two buttons beside the text squeezed it to one word per line)
    }
    function showRemoteChanges(id) {
        const it = itins().find(x => x.id === id), bk = latestBackup(id); if (!it || !bk) return;
        const df = tripDiff(bk.it, it);
        const when = u => `Day ${u.di + 1}${u.t != null ? ' ' + fmtT(u.t) : ''}`;
        const li = (cls, txt) => `<div class="v6-row" role="listitem"><span class="v6-row-main"><span class="v6-row-title">${txt}</span><span class="v6-row-sub">${cls}</span></span></div>`;
        const rows = [].concat(
            df.moved.map(m => li('Moved', `${esc(m.name)} · ${when(m.from)} → ${when(m.to)}`)),
            df.added.map(a => li('Added on the other device', `${esc(a.name)} · ${when(a)}`)),
            df.removed.map(r => li('Removed on the other device', `${esc(r.name)} · was ${when(r)}`)),
            df.other.map(c => li(c.from.done !== c.to.done ? (c.to.done ? 'Marked done there' : 'Marked not done there') : 'Note changed', esc(c.name))),
            df.renamed ? [li('Trip renamed', `${esc(df.renamed[0])} → ${esc(df.renamed[1])}`)] : []);
        openSheet('Changes from another device',
            `<p class="v6-row-sub" style="margin:0 0 8px">What the other device's version changed compared with this phone's. Keep mine puts this phone's version back and syncs it.</p>` +
            (rows.length ? `<div class="v6-grp" role="list">${rows.join('')}</div>` : '<p class="v6-row-sub">No stop changes (times or details only).</p>') +
            `<div class="v6-ffoot"><button class="v6-btn v6-btn-ghost" data-rn="close">Keep this version</button><button class="v6-btn v6-btn-primary" data-rn="mine">Keep mine</button></div>`,
            body => body.addEventListener('click', e => { const b = e.target.closest('[data-rn]'); if (!b) return; closeSheet(); if (b.dataset.rn === 'mine') keepMine(id); else { clearRemoteNote(id); render(); } }));
    }
    function keepMine(id) {
        const i = savedItineraries.findIndex(x => x.id === id), bk = latestBackup(id); if (i < 0 || !bk) return;
        const theirs = JSON.parse(JSON.stringify(savedItineraries[i]));
        const mine = JSON.parse(JSON.stringify(bk.it)); mine.id = id;
        mine.updatedAt = Math.max(theirs.updatedAt || 0, Date.now());   // syncV6 makes it newer than the other device's copy
        savedItineraries[i] = mine;
        clearRemoteNote(id);
        try { hydrateAll(); } catch (_) {}
        syncV6(mine, 'save');   // becomes the newest (updatedAt = now) and goes to the Sheet
        if (!$('itineraryDetailView').classList.contains('hidden')) render(); else if (has('renderItineraryMasterDashboardWorkspace')) renderItineraryMasterDashboardWorkspace();
        const undo = () => { const j = savedItineraries.findIndex(x => x.id === id); if (j < 0) return; savedItineraries[j] = theirs; try { hydrateAll(); } catch (_) {} syncV6(theirs, 'save'); if (!$('itineraryDetailView').classList.contains('hidden')) render(); };
        if (window.s2gUndo) window.s2gUndo.push({ label: `Restored this phone's version of “${mine.title}”`, undo, ttl: 10000 });
        else toast(`Restored this phone's version of “${mine.title}”`, 4000);
    }
    window.v6KeepMine = keepMine; window.v6ShowRemoteChanges = showRemoteChanges;
    window.v6MergeAfterLoad = b => mergeAfterLoad(b);   // QA hook (batch 56)

    // ── UX-F-27 / UX-F-35 (batch 58, 24 Dec 2026): trips deleted on another device stay deleted ──────────────────
    // Before: a trip deleted on phone A came back from phone B, which still held it and saved it again (the old script
    // deleted the row and kept no record). The batch 57 script keeps a tombstone (deleted_at) and get_itineraries
    // &tombstones=1 lists them (window.s2gTripTombstones, set by itinerary.js; null with the old script = no change).
    // Now, after each trip load: a trip whose last edit on this phone (updatedAt) is older than its tombstone is taken
    // off this phone and put in Recently deleted ("Deleted on another device", Restore for 7 days). A trip edited here
    // AFTER the other device deleted it is kept and asks: "Deleted on another device · Keep it / Remove" (card + trip
    // banner); its queued save waits for the answer so it doesn't silently bring the trip back online.
    const TC_KEY = 's2g_trip_tomb_conflict_v1';
    function tcAll() { try { const o = JSON.parse(localStorage.getItem(TC_KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (_) { return {}; } }
    function tcSave(o) { try { if (Object.keys(o).length) localStorage.setItem(TC_KEY, JSON.stringify(o)); else localStorage.removeItem(TC_KEY); } catch (_) {} }
    function tombConflict(id) { return tcAll()[bkUser() + '|' + id] || null; }
    const tombDate = t => new Date(t).toLocaleString(s2gUiLocale(), Object.assign({ day: 'numeric', month: 'short' }, s2gTimeOpts()));
    function applyTombstones() {
        const tombs = window.s2gTripTombstones;
        if (!tombs || typeof tombs !== 'object') return false;   // old script / failed load: current behaviour
        const u = bkUser(), tc = tcAll(), dropped = [];
        Object.keys(tc).forEach(k => { if (k.indexOf(u + '|') === 0 && !tombs[k.slice(u.length + 1)]) delete tc[k]; });   // restored elsewhere → no question
        Object.keys(tombs).forEach(id => {
            const at = Date.parse(tombs[id]); if (!isFinite(at)) return;
            const i = savedItineraries.findIndex(x => x.id === id);
            if (i < 0) { delete tc[u + '|' + id]; return; }
            const it = savedItineraries[i], lu = it.updatedAt || 0;
            if (lu > at) { tc[u + '|' + id] = { deletedAt: at, localAt: lu, at: (tc[u + '|' + id] || {}).at || Date.now() }; return; }
            savedItineraries.splice(i, 1);
            trashAdd(JSON.parse(JSON.stringify(it)), i, { remote: true, deletedAt: at });
            const q = pending(); if (q[id]) { delete q[id]; setPending(q); }   // an older queued save would bring it back
            delete tc[u + '|' + id];
            try { if (activeItineraryId === id) activeItineraryId = null; } catch (_) {}
            dropped.push(it.title || 'Untitled trip');
        });
        tcSave(tc);
        if (dropped.length) {
            const msg = dropped.length === 1 ? `“${dropped[0]}” was deleted on another device · it's in Recently deleted` : `${dropped.length} trips were deleted on another device · they're in Recently deleted`;
            if (has('v6Notify')) v6Notify('action', msg, { label: 'Show', fn: () => window.v6OpenRecentlyDeleted && window.v6OpenRecentlyDeleted(), ms: 8000 });
            try { if (!$('itineraryDetailView').classList.contains('hidden') && !active()) closeItineraryDetailView(); } catch (_) {}
        }
        return dropped.length > 0;
    }
    function tombKeep(id) {
        const tc = tcAll(); delete tc[bkUser() + '|' + id]; tcSave(tc);
        const it = itins().find(x => x.id === id); if (!it) return;
        syncV6(it, 'save');   // saving clears deleted_at on the Sheet, so the other devices get it back too
        if (!$('itineraryDetailView').classList.contains('hidden')) render(); else if (has('renderItineraryMasterDashboardWorkspace')) renderItineraryMasterDashboardWorkspace();
        toast(`Kept “${it.title}” · syncing it to your other devices`, 3500);
    }
    function tombRemove(id) {
        const tc = tcAll(); delete tc[bkUser() + '|' + id]; tcSave(tc);
        const q = pending(); if (q[id] === 'save') { delete q[id]; setPending(q); }
        if (has('v6DeleteTripSoft')) v6DeleteTripSoft(id);   // same path as Delete trip: Undo + Recently deleted
    }
    window.v6TombKeep = tombKeep; window.v6TombRemove = tombRemove; window.v6ApplyTombstones = applyTombstones;   // QA hooks
    function tombLine(it, k) {
        const c = tombConflict(it.id); if (!c) return '';
        return `<div class="v6-trip-tomb" id="${k}-d" role="group" aria-label="Deleted on another device"><span><i class="fa-solid fa-trash-can" aria-hidden="true"></i> Deleted on another device</span>` +
            `<button type="button" class="v6-btn v6-btn-ghost" data-act="tkeep" data-id="${esc(it.id)}" aria-label="Keep ${esc(it.title)}">Keep it</button>` +
            `<button type="button" class="v6-btn v6-btn-ghost" data-act="tremove" data-id="${esc(it.id)}" aria-label="Remove ${esc(it.title)}">Remove</button></div>`;
    }
    function paintTombNote(it, host) {
        const c = tombConflict(it.id); if (!c || !has('s2gBanner')) return;
        const el = s2gBanner(host, { tone: 'warn', icon: 'fa-trash-can', title: 'Deleted on another device',
            text: `Deleted there ${tombDate(c.deletedAt)}. You changed it on this phone later (${tombDate(c.localAt)}), so it's still here.`,
            action: { label: 'Keep it', fn: () => tombKeep(it.id) }, replace: false });
        if (!el) return;
        el.classList.add('v6-remote-note', 'v6-tomb-note');
        const rm = document.createElement('button'); rm.type = 'button'; rm.className = 'v6-btn v6-btn-ghost v6-inline-act'; rm.textContent = 'Remove';
        rm.addEventListener('click', () => tombRemove(it.id));
        const acts = document.createElement('div'); acts.className = 'v6-remote-acts';
        const keep = el.querySelector('.v6-inline-act'); acts.append(keep, rm);
        el.appendChild(acts);
    }

    // Merge after a cloud load: newer local edits win; deletes made offline stay deleted
    async function mergeAfterLoad(localBefore) {
        const p = pending();
        let changed = false;
        Object.keys(p).forEach(id => { if (p[id] === 'delete') { const i = savedItineraries.findIndex(x => x.id === id); if (i > -1) { savedItineraries.splice(i, 1); changed = true; } } });
        localBefore.forEach(L => {
            const i = savedItineraries.findIndex(x => x.id === L.id);
            if (i < 0) return;
            const C = savedItineraries[i];
            const lu = L.updatedAt || 0, cu = C.updatedAt || 0;
            if (lu > cu) { savedItineraries[i] = L; changed = true; }
            else if (cu > lu) {
                // UX-F-35 (batch 56): newer wins as before, but this phone's version is kept and the change is named
                const hadEdits = p[L.id] === 'save';
                if (hadEdits) { const q = pending(); delete q[L.id]; setPending(q); }
                if (tripSig(L) !== tripSig(C)) remoteReplaced(L, C, hadEdits);
            }
        });
        if (applyTombstones()) changed = true;   // UX-F-27 / UX-F-35 (batch 58)
        hydrateAll();
        if (changed && has('_saveItineraries')) _saveItineraries();
        if (Object.keys(pending()).length && navigator.onLine) await flushPending();
        paintSync();
    }

    // ════════════════════════════════════════════════════════════════════
    //  9 + 10. Tickets, notes, prices
    // ════════════════════════════════════════════════════════════════════
    const CUR = { '€': 'EUR', '$': 'USD', '£': 'GBP', '₹': 'INR', '¥': 'JPY', 'EUR': 'EUR', 'USD': 'USD', 'GBP': 'GBP', 'INR': 'INR', 'CHF': 'CHF', 'JPY': 'JPY' };
    const SYM = { EUR: '€', USD: '$', GBP: '£', INR: '₹', JPY: '¥', CHF: 'CHF ' };
    function price(item) {
        if (item._price != null && item._price !== '') return { amt: Number(item._price), cur: item._priceCur || 'EUR', own: true };
        const t = String(item.booking_requirement || '') + ' ' + String(item._note || '');
        const re = /(€|\$|£|₹|¥|\b(?:EUR|USD|GBP|INR|CHF|JPY)\b)\s?(\d+(?:[.,]\d{1,2})?)(?:\s?(?:–|-|to)\s?(?:€|\$|£|₹|¥|EUR|USD|GBP|INR|CHF|JPY)?\s?(\d+(?:[.,]\d{1,2})?))?|(\d+(?:[.,]\d{1,2})?)\s?(€|\b(?:EUR|USD|GBP|INR|CHF|JPY)\b)/i;
        const m = t.match(re);
        if (m) {
            if (m[1]) { const a = parseFloat(m[2].replace(',', '.')), b = m[3] ? parseFloat(m[3].replace(',', '.')) : a; return { amt: (a + b) / 2, cur: CUR[m[1].toUpperCase()] || CUR[m[1]] || 'EUR', range: !!m[3] }; }
            return { amt: parseFloat(m[4].replace(',', '.')), cur: CUR[m[5].toUpperCase()] || 'EUR' };
        }
        if (/\bfree\b/i.test(t) && !/not free/i.test(t)) return { amt: 0, cur: null, free: true };
        return null;
    }
    const money = (a, cur) => `${SYM[cur] || (cur ? cur + ' ' : '')}${a >= 100 ? Math.round(a).toLocaleString() : Math.round(a)}`;
    function dayCost(day) {
        const by = {}; let unknown = 0, counted = 0;
        (day.timeline || []).filter(x => !x.isSkipped).forEach(x => {
            const h = hydrate(x);
            if (x._meal || /food|restaurant/i.test(h.category || '')) return;
            const p = price(h);
            if (!p) { unknown++; return; }
            counted++;
            if (p.cur) by[p.cur] = (by[p.cur] || 0) + p.amt;
        });
        const cur = Object.keys(by).sort((a, b) => by[b] - by[a])[0];
        return { cur, amt: cur ? by[cur] : 0, unknown, counted, by };   // UX-F-32 (batch 47): every currency, not just the main one
    }
    // UX-F-32 (batch 47, 24 Dec 2026): the trip total names every currency or says it is partial.
    // Before: renderOverview summed per currency and showed only Object.keys(costs)[0], so a trip with €90 and £40 of
    // entry fees read "≈ €90 entry fees" with no note; meals were left out silently. Now: 1–2 currencies are listed
    // ("≈ €90 + £40"); with more, every amount is converted (shared _fetchFXRate cache, 24 h, offline = last rate) to
    // one display currency: the home currency set in the Currency sheet, else the trip's biggest currency, and
    // labelled "converted". A currency with no rate stays listed and the line says "partial: CHF 30 not converted".
    // A caption says what is excluded: meals, stops without a price.
    const fmtMoney = (a, cur) => (typeof window._cdFmtMoney === 'function' ? window._cdFmtMoney(a, cur, { whole: true }) : money(a, cur));
    function displayCurrency(by) {
        let home = null; try { home = localStorage.getItem('compass_home_currency') ? _homeCurrency : null; } catch (_) {}
        return home || Object.keys(by).sort((a, b) => by[b] - by[a])[0] || null;
    }
    async function convertTotal(by, to) {
        const out = { total: 0, missing: [], stale: false };
        for (const c of Object.keys(by)) {
            if (c === to) { out.total += by[c]; continue; }
            let r = null; try { r = has('_fetchFXRate') ? await _fetchFXRate(c, to) : null; } catch (_) {}
            if (r == null || !isFinite(r)) out.missing.push(c); else out.total += by[c] * r;
            try { if (_fxStaleKeys[`${c}→${to}`]) out.stale = true; } catch (_) {}
        }
        return out;
    }

    // ════════════════════════════════════════════════════════════════════
    //  2. Retime after manual changes
    // ════════════════════════════════════════════════════════════════════
    const isFixed = x => !!(x._pinned || x._bookedTime != null);
    function retime(it, day, startAt) {
        const T = day.timeline || [];
        const date = day.date;
        const dayEnd = (it.config && it.config.end) ?? 1260;
        const base = it.config && it.config.base;
        let prevEnd = null, prevPos = base && base.lat != null ? { lat: base.lat, lon: base.lon } : null;
        T.forEach((x, i) => {
            if (x.isSkipped) { x._warn = undefined; return; }
            const h = hydrate(x);
            const pos = coords(h);
            const dur = Math.max(10, (x.sch_end - x.sch_start) || x.logicDur || 60);
            let warn = '';
            const tr = prevPos && pos && P() ? P().travel(prevPos, pos) : null;
            if (tr) { x._travelMin = tr.min; x._travelMode = tr.mode; }
            if (x.isDone) { /* keep done times */ }
            else if (isFixed(x)) {
                if (prevEnd != null && tr && prevEnd + tr.min > x.sch_start) warn = `Not enough time to get here (${prevEnd + tr.min - x.sch_start} min short)`;
                else if (prevEnd != null && prevEnd > x.sch_start) warn = 'Overlaps the stop before';
            } else {
                let start = prevEnd == null ? (startAt != null ? startAt : x.sch_start) : prevEnd + (tr ? tr.min : 10) + 5;
                start = Math.ceil(start / 5) * 5;
                if (P()) {
                    const info = P().catInfo(h.category);
                    const hr = P().hoursFor(h, info, date);
                    let ok = false;
                    for (const r of hr.ranges) { const s0 = Math.max(start, r[0]); if (s0 + dur <= r[1] && s0 - start <= 60) { start = s0; ok = true; break; } }
                    if (!ok && hr.real) warn = hr.ranges.length ? `Closes at ${fmtT(Math.min(...hr.ranges.map(r => r[1])) % 1440)} — before you'd finish` : `Closed on ${fmtD(date, { weekday: 'long' })}s`;
                }
                x.sch_start = start; x.sch_end = start + dur;
            }
            if (!warn && x._meal && !x.isDone) {
                const W = { breakfast: [420, 630, 'breakfast'], lunch: [690, 870, 'lunch'], dinner: [1080, 1290, 'dinner'] }[x._meal];
                if (W && (x.sch_start < W[0] || x.sch_start > W[1])) warn = `${fmtT(x.sch_start)} is ${x.sch_start < W[0] ? 'early' : 'late'} for ${W[2]}`;
            }
            if (!warn && x.sch_end > dayEnd + 120) warn = `Ends after your day (${fmtT(dayEnd)})`;
            x._warn = warn || undefined;
            prevEnd = x.sch_end; if (pos) prevPos = pos;
        });
        return T.filter(x => x._warn).length;
    }
    function firstStart(day, it) {
        const t = (day.timeline || []).filter(x => !x.isDone).map(x => x.sch_start).filter(n => n != null);
        return t.length ? Math.min(...t) : ((it.config && it.config.start) ?? 540);
    }

    // ════════════════════════════════════════════════════════════════════
    //  1. TRIPS LIST
    // ════════════════════════════════════════════════════════════════════
    // UX-C-27 (batch 18, 21 Dec 2026): the header search works on the Itinerary tab (backlog Option A). Before:
    // a query typed here was saved as a spot search with no visible effect, and an AI question opened
    // "Filter itineraries" with no search field while AI ran behind it. Now: on this tab the header searches
    // trips by name, city, "staying at" and stop names/categories (no AI, works offline); the list shows
    // "2 of 7 trips match “louvre”", matching cards say which stop matched, the chip row shows the query,
    // and 0 matches offers "Search spots instead". Session only (not stored).
    let itinQuery = '';
    const fold = s => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    function queryHit(it, q) {
        const words = fold(q).split(/\s+/).filter(Boolean); if (!words.length) return { ok: true };
        const head = fold([it.title, it.city, it.config && it.config.base && it.config.base.label].join(' '));
        const stops = [];
        (it.days || []).forEach(d => (d && d.timeline || []).forEach(x => { const l = live(x) || {}; stops.push({ name: l.spot_name || x.spot_name || '', text: fold([x.spot_name, l.spot_name, x.category || l.category, l.city].join(' ')) }); }));
        const all = head + ' ' + stops.map(s => s.text).join(' ');
        if (!words.every(w => all.includes(w))) return { ok: false };
        if (words.every(w => head.includes(w))) return { ok: true };
        const st = stops.find(s => words.every(w => s.text.includes(w))) || stops.find(s => words.some(w => s.text.includes(w)));
        return { ok: true, stop: st && st.name };
    }
    window.v6ItinQuery = () => itinQuery;
    window.v6ItinQueryMatch = it => !itinQuery || queryHit(it, itinQuery).ok;
    window.v6ItinSearch = function (q) {
        itinQuery = String(q || '').trim();
        const dv = $('itineraryDetailView');
        if (itinQuery && dv && !dv.classList.contains('hidden') && has('closeItineraryDetailView')) closeItineraryDetailView();
        else if (has('renderItineraryMasterDashboardWorkspace')) renderItineraryMasterDashboardWorkspace();
        const list = itins(), n = list.filter(it => queryHit(it, itinQuery).ok).length;
        if (has('v6RenderChips')) v6RenderChips();
        const sc = $('itineraryMasterListScroll'); if (sc) sc.scrollTop = 0;
        return { total: list.length, count: n };
    };

    const origRenderMaster = window.renderItineraryMasterDashboardWorkspace;
    const CITY_OVR_KEY = 's2g_trips_allcities';   // UX-F-20 (batch 44): list-only "trips in all cities" override
    let pastOpen = false;
    function renderMaster() {
        const list = $('itineraryMasterListScroll');
        if (!list || !itins().length) {
            const dv = $('itineraryDetailView'); if (dv && !dv.classList.contains('hidden') && itins().length) return;
            const r = origRenderMaster.apply(this, arguments);
            // UX-F-27 (batch 40): with no trips left, the empty screen still leads to Recently deleted
            const land = $('itineraryEmptyStateLanding'), tn = trashList().length; let tb = $('v6TrashFromEmpty');
            if (land && tn) { if (!tb) { tb = document.createElement('button'); tb.id = 'v6TrashFromEmpty'; tb.type = 'button'; tb.className = 'v6-trips-more v6-trips-trash'; tb.onclick = () => setTimeout(() => window.v6OpenRecentlyDeleted && window.v6OpenRecentlyDeleted(), 0); land.appendChild(tb); } tb.innerHTML = `<i class="fa-solid fa-trash-arrow-up" aria-hidden="true"></i> Recently deleted · ${tn}`; }
            else if (tb) tb.remove();
            return r;
        }
        // Don't yank the user out of an open trip when something else (a star
        // or status change elsewhere) asks the list to refresh
        const detailOpen = !$('itineraryDetailView').classList.contains('hidden');
        if (!detailOpen) $('itineraryMasterListView').classList.remove('hidden');
        $('itineraryMasterListHeader').classList.remove('hidden');
        $('itineraryEmptyStateLanding').classList.add('hidden');
        Array.from(list.children).forEach(el => { if (el.id !== 'itineraryEmptyStateLanding') el.remove(); });
        hydrateAll();
        let starOnly = false, cities = [];
        try { starOnly = !!itinShowStarredOnly; cities = checkedCitiesStateArray || []; } catch (_) {}
        // UX-F-20 (batch 44, 24 Dec 2026): "Show all" no longer clears the global city filter. Before: it emptied
        // checkedCitiesStateArray + compass_active_cities, silently changing the Map and Spots tabs. Now: a list-only
        // override (sessionStorage, tied to the exact city filter, so it resets when that filter changes).
        const ovr = cityOverride(cities);
        if (!ovr) try { sessionStorage.removeItem(CITY_OVR_KEY); } catch (_) {}
        const listCities = ovr ? [] : cities;
        const byFilter = itins().filter(it => (!starOnly || it.starred) && (!listCities.length || listCities.includes(it.city)));
        const hits = new Map();   // UX-C-27 (batch 18): text search on top of city / Starred
        const vis = byFilter.filter(it => { const h = queryHit(it, itinQuery); if (h.ok) hits.set(it.id, h.stop || ''); return h.ok; });
        const groups = { now: [], upcoming: [], past: [] };
        vis.forEach(it => { const ti = tripInfo(it); groups[ti.status].push({ it, ti, stop: hits.get(it.id) }); });
        const byStar = (a, b) => (b.it.starred ? 1 : 0) - (a.it.starred ? 1 : 0);
        groups.now.sort((a, b) => byStar(a, b) || (a.ti.first < b.ti.first ? -1 : 1));
        groups.upcoming.sort((a, b) => byStar(a, b) || ((a.ti.first || '9') < (b.ti.first || '9') ? -1 : 1));
        groups.past.sort((a, b) => byStar(a, b) || (a.ti.last > b.ti.last ? -1 : 1));
        const wrap = document.createElement('div');
        wrap.className = 'v6-trips';
        let html = '';
        const qq = itinQuery ? `“${esc(itinQuery)}”` : '';
        if (itinQuery && !vis.length) {
            html = `<div class="v6-empty-card"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><div class="v6-row-title">No trips match ${qq}</div>` +
                `<div class="v6-row-sub">${byFilter.length < itins().length ? `Searched ${byFilter.length} of ${itins().length} trips (filters are on). ` : ''}Trip names, cities and stops are searched.</div>` +
                `<div class="v6-empty-acts"><button class="v6-btn v6-btn-ghost" data-act="clearq">Clear search</button><button class="v6-btn v6-btn-ghost" data-act="spotsq">Search spots instead</button></div></div>`;
        } else if (itinQuery) {
            // UX-0-15 (batch 59, 24 Dec 2026): Trips list notes are the one inline banner (s2gBannerHTML → .v6-inline). Before: .v6-trips-note rows.
            html = s2gBannerHTML({ icon: 'fa-magnifying-glass', html: `${vis.length} of ${byFilter.length} ${byFilter.length === 1 ? 'trip matches' : 'trips match'} ${qq}`, act: { label: 'Clear search', attrs: 'data-act="clearq"' }, cls: 'v6-trips-inline' });
        }
        // UX-F-20: the action says what it changes; with both filters on, one tap shows every trip and the note says so
        const byCity = listCities.length > 0, both = starOnly && byCity;
        const showAct = both ? 'allboth' : starOnly ? 'allstars' : 'allcities';
        const showLbl = starOnly ? 'Show all trips' : 'Show trips in all cities';
        if (!vis.length && !itinQuery) {
            html = `<div class="v6-empty-card"><i class="fa-regular fa-star" aria-hidden="true"></i><div class="v6-row-title">${starOnly ? 'No starred trips' : 'No trips in this city'}</div><div class="v6-row-sub">${starOnly ? 'Star a trip to keep it here.' : 'Only this list changes · the map keeps its city filter.'}</div>
                <button class="v6-btn v6-btn-ghost" data-act="${showAct}">${showLbl}</button></div>`;
        }
        const hidden = itins().length - byFilter.length;
        const by = both ? 'Starred and the city filter' : starOnly ? 'the Starred filter' : `the city filter (${esc(cities.join(', '))})`;
        if (hidden && byFilter.length && (vis.length || !itinQuery)) html += s2gBannerHTML({ icon: 'fa-filter', html: `${hidden} trip${hidden !== 1 ? 's' : ''} hidden by ${by}`, act: { label: showLbl, attrs: `data-act="${showAct}"` }, cls: 'v6-trips-inline' });
        else if (ovr && !itinQuery) html += s2gBannerHTML({ icon: 'fa-earth-europe', html: `Showing trips in all cities · the map still shows ${esc(cities.join(', '))} only`, act: { label: 'Filter by city again', attrs: 'data-act="cityagain"' }, cls: 'v6-trips-inline' });
        // UX-F-14 (batch 22, 21 Dec 2026): a failed load with trips already on the phone shows them plus one inline row.
        // Before: nothing said the list might be out of date. Now: "Couldn't refresh your trips · Try again".
        let lst = ''; try { lst = has('_getItinSyncState') ? _getItinSyncState().status : ''; } catch (_) {}
        // UX-F-14 (batch 47, 24 Dec 2026): the note says how old the phone's copy is ("· last updated 3 h ago").
        let lok = ''; try { lok = has('_itinLastOkText') ? _itinLastOkText() : ''; } catch (_) {}
        if (lst === 'error') html = s2gBannerHTML({ tone: 'warn', icon: navigator.onLine === false ? 'fa-cloud' : 'fa-triangle-exclamation', html: `${navigator.onLine === false ? "You're offline · showing trips saved on this phone" : "Couldn't refresh your trips · showing the copy on this phone"}${lok ? ' · ' + lok.replace(/^L/, 'l') : ''}`, act: { label: 'Try again', attrs: 'data-act="retryload"' }, cls: 'v6-trips-inline' }) + html;
        const sec = (title, arr, cls) => arr.length ? `<div class="v6-trips-sec ${cls || ''}">${title}</div>` + arr.map(card).join('') : '';
        html += sec('Happening now', groups.now) + sec('Upcoming', groups.upcoming);
        if (groups.past.length) {
            const shown = (pastOpen || itinQuery) ? groups.past : groups.past.slice(0, 2);   // UX-C-27: a search shows every match
            html += `<div class="v6-trips-sec">Past · ${groups.past.length}</div>` + shown.map(card).join('');
            if (groups.past.length > 2 && !itinQuery) html += `<button class="v6-trips-more" data-act="past">${pastOpen ? 'Show fewer' : `Show ${groups.past.length - 2} more`}</button>`;
        }
        // UX-F-27 (batch 40): way back to deleted trips (7 days, this phone)
        const tn = trashList().length;
        if (tn && !itinQuery) html += `<button class="v6-trips-more v6-trips-trash" data-act="trash"><i class="fa-solid fa-trash-arrow-up" aria-hidden="true"></i> Recently deleted · ${tn}</button>`;
        wrap.innerHTML = html;
        list.appendChild(wrap);
        wrap.onclick = e => {
            const b = e.target.closest('[data-act]');
            if (b) {
                e.stopPropagation();
                if (b.dataset.act === 'star') return toggleItineraryStar(b.dataset.id);
                if (b.dataset.act === 'tkeep') return tombKeep(b.dataset.id);       // UX-F-27 (batch 58)
                if (b.dataset.act === 'tremove') return tombRemove(b.dataset.id);
                if (b.dataset.act === 'past') { pastOpen = !pastOpen; return renderMaster(); }
                if (b.dataset.act === 'clearq') { window.v6ItinSearch(''); const si = $('v6SearchInput'); if (si) si.focus(); return; }   // UX-C-27
                if (b.dataset.act === 'spotsq') { const q = itinQuery; window.v6ItinSearch(''); if (has('v6SearchSpotsFrom')) v6SearchSpotsFrom(q); return; }
                if (b.dataset.act === 'allstars') return setItinFilterState(false);
                // UX-F-20 (batch 44): list-only override; the global city filter (map, spots) is untouched
                if (b.dataset.act === 'allcities' || b.dataset.act === 'allboth') { setCityOverride(); if (b.dataset.act === 'allboth') return setItinFilterState(false); return renderMaster(); }
                if (b.dataset.act === 'cityagain') { try { sessionStorage.removeItem(CITY_OVR_KEY); } catch (_) {} return renderMaster(); }
                if (b.dataset.act === 'again') { if (has('v6TripPlanAgain')) v6TripPlanAgain(b.dataset.id); return; }
                if (b.dataset.act === 'trash') { setTimeout(() => window.v6OpenRecentlyDeleted && window.v6OpenRecentlyDeleted(), 0); return; }   // UX-F-27 (batch 40): after this tap's outside-click handlers
                if (b.dataset.act === 'retryload') { if (has('retryItinerarySync')) retryItinerarySync(); return; }   // UX-F-14 (batch 22)
            }
            const c = e.target.closest('.v6-trip'); if (c) openItineraryDetailView(c.dataset.id);
        };
        // UX-F-19 (batch 44): the card's open action is a real <button>, so Enter/Space work natively (no keydown shim)
        paintSync();
        tripWeather(groups.now.concat(groups.upcoming));
    }
    // UX-F-20 (batch 44): helpers for the list-only "trips in all cities" view
    function cityKey() { let c = []; try { c = checkedCitiesStateArray || []; } catch (_) {} return JSON.stringify([...c].sort()); }
    function cityOverride(cities) { try { return !!cities.length && sessionStorage.getItem(CITY_OVR_KEY) === JSON.stringify([...cities].sort()); } catch (_) { return false; } }
    function setCityOverride() { try { sessionStorage.setItem(CITY_OVR_KEY, cityKey()); } catch (_) {} }
    // UX-F-19 (batch 44, 24 Dec 2026): the trip card is a plain container. Before: the whole card was role="button"
    // with aria-label="Title, Day 2 of 5" and held two real buttons (Star, Copy to new dates), so screen readers got
    // nested controls and never heard the city, dates, up next or progress. Now: the title is the open <button>
    // (stretched over the card with ::after so the whole card still opens the trip); its name is the visible title
    // and aria-describedby reads the badge, city · dates, up next and "3 of 12 done". Star and Copy to new dates are
    // sibling buttons above the stretched area (44 px hit areas from batch 35).
    function card({ it, ti, stop }) {
        const pct = ti.total ? Math.round(ti.done / ti.total * 100) : 0;
        const t = today();
        const badge = ti.status === 'now' ? (ti.gap ? `Between days · next is Day ${ti.dayNo}` : `Day ${ti.dayNo} of ${ti.days}`)
            : ti.status === 'upcoming' ? (ti.first ? (daysBetween(t, ti.first) === 1 ? 'Tomorrow' : `in ${daysBetween(t, ti.first)} days`) : 'No dates')
            : `Ended ${fmtD(ti.last, { day: 'numeric', month: 'short' })}`;
        const base = it.config && it.config.base && it.config.base.source !== 'centre' ? ` · from ${esc(it.config.base.label)}` : '';
        let mid = '';
        if (ti.status === 'now' && ti.next) {
            const when = ti.nextDay && ti.nextDay.date !== t ? fmtD(ti.nextDay.date, { weekday: 'short' }) + ' ' : '';
            mid = `<div class="v6-trip-next">Up next · <b>${esc(ti.next.spot_name)}</b> · ${when}${fmtT(ti.next.sch_start)}</div>`;
        } else if (ti.status === 'now') mid = `<div class="v6-trip-next">All of today's stops are visited</div>`;
        const k = 'v6t-' + String(it.id).replace(/[^\w-]/g, '_');
        const desc = [k + '-b', k + '-s', tombConflict(it.id) ? k + '-d' : '', pending()[it.id] ? k + '-u' : '', mid ? k + '-n' : '', stop ? k + '-h' : '', k + '-f'].filter(Boolean).join(' ');
        if (mid) mid = mid.replace('<div class="v6-trip-next">', `<div class="v6-trip-next" id="${k}-n">`);
        return `<div class="v6-trip is-${ti.status}${it.starred ? ' is-starred' : ''}" id="itin-master-card-${esc(it.id)}" data-id="${esc(it.id)}">
            <div class="v6-trip-top"><button type="button" class="v6-trip-title v6-trip-open" id="${k}-t" aria-describedby="${desc}">${esc(it.title)}</button>
              <button type="button" class="v6-trip-star" data-act="star" data-id="${esc(it.id)}" aria-label="Star ${esc(it.title)}" aria-pressed="${!!it.starred}"><i class="fa-${it.starred ? 'solid' : 'regular'} fa-star" aria-hidden="true"></i></button>
              <span class="v6-trip-badge" id="${k}-b">${badge}</span></div>
            <div class="v6-trip-sub" id="${k}-s">${esc(it.city || '')} · ${fmtRange(ti.first, ti.last)} · ${ti.days} day${ti.days !== 1 ? 's' : ''}${base}</div>
            ${tombLine(it, k)}
            ${pending()[it.id] ? `<div class="v6-trip-unsynced" id="${k}-u"><i class="fa-solid fa-cloud-arrow-up" aria-hidden="true"></i> Not synced yet · saved on this phone</div>` : ''}
            ${mid}
            ${stop ? `<div class="v6-trip-hit" id="${k}-h"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i> Stop: ${esc(stop)}</div>` : ''}
            ${ti.total ? `<div class="v6-bar" aria-hidden="true"><span style="width:${pct}%"></span></div>` : ''}
            <div class="v6-trip-foot"><span id="${k}-f">${ti.total ? `${ti.done} of ${ti.total} done${ti.skipped ? ` · ${ti.skipped} skipped` : ''}` : ti.skipped ? `${ti.skipped} skipped` : 'No stops yet'}</span>${ti.status === 'past' ? `<button type="button" class="v6-trip-again" data-act="again" data-id="${esc(it.id)}" aria-describedby="${k}-t">Copy to new dates</button>` : `<span class="v6-trip-wx" data-wx="${esc(it.id)}"></span>`}</div>
          </div>`;
    }
    async function tripWeather(arr) {
        for (const { it, ti } of arr) {
            if (!ti.first || daysBetween(today(), ti.first) > 6 || !has('fetchItineraryForecast') || !has('_getItinLatLon')) continue;
            try {
                const [lat, lon] = _getItinLatLon(it.days);
                const fc = await fetchItineraryForecast(lat, lon, it.city);
                const ds = (fc && fc.days || []).filter(d => d.date >= ti.first && d.date <= ti.last);
                if (!ds.length) continue;
                const hi = Math.max(...ds.map(d => d.tempMax ?? d.temp)), lo = Math.min(...ds.map(d => d.tempMin ?? d.temp));
                const rain = ds.some(d => { const c = +d.wmoCode; return (c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95; });
                const el = document.querySelector(`[data-wx="${CSS.escape(it.id)}"]`);
                if (el) el.innerHTML = `<i class="fa-solid ${rain ? 'fa-cloud-rain' : 'fa-cloud-sun'}"></i> ${has('s2gTempVal') ? s2gTempVal(lo) : lo}–${has('s2gTempVal') ? s2gTempVal(hi) : hi}°${rain ? ' · rain' : ''}`;   // UX-0-20 (batch 37): °C/°F
            } catch (_) {}
        }
    }

    // ════════════════════════════════════════════════════════════════════
    //  1. DAY VIEW
    // ════════════════════════════════════════════════════════════════════
    function subLine(it) {
        const ti = tripInfo(it);
        // UX-F-15 (batch 12): the sync state gets its own line so the longer honest wording is never cut off by the ellipsis
        const sl = syncLabel(it.id);
        return `${esc(it.city || '')} · ${fmtRange(ti.first, ti.last)}${sl ? '<br>' + sl : ''}`;
    }
    const stripReason = r => String(r || '').split(' · ').filter(p => !/(walk|transit|train or car)( from .*)?$/.test(p)).join(' · ');
    function stopState(x, day, i, T) {
        if (x.isSkipped) return 'skipped';
        if (x.isDone) return 'done';
        if (day.date !== today()) return day.date < today() ? 'missed' : '';
        const n = nowMin();
        if (n >= x.sch_start && n < x.sch_end) return 'now';
        if (n >= x.sch_end) return 'overdue';
        const firstOpen = T.findIndex(y => !y.isDone && !y.isSkipped && y.sch_end > n);
        return firstOpen === i ? 'next' : '';
    }
    let lastRenderedKey = null;
    function render() {
        const it = active();
        const box = $('itineraryTimelineScrollContainer');
        if (!it || !box) return;
        hydrateAll();
        let di = dayIdx();
        if (di >= it.days.length) { di = Math.max(0, it.days.length - 1); activeItineraryDayTracker = di; }
        const day = it.days[di];
        // UX-F-23 (batch 46): remember what had focus inside the agenda or the day strip, and put it back after the rebuild
        const ae = document.activeElement, stripEl = $('v6DayStrip');
        const fl = ae && (box.contains(ae) || (stripEl && stripEl.contains(ae))) ? focusLoc(ae) : null;
        try { return render0(it, box, di, day); } finally { if (fl) focusFromLoc(fl); }
    }
    function render0(it, box, di, day) {
        $('detailItineraryTitle').textContent = it.title || 'Trip';
        $('v6ItdSub').innerHTML = subLine(it);
        if (has('_syncDetailViewStarBtn')) _syncDetailViewStarBtn(it);
        if (has('_updateBurgerMenuUndoBtn')) _updateBurgerMenuUndoBtn();
        renderStrip(it, di);
        // UX-F-23 (batch 46): the agenda is the tab panel of the selected day tab
        box.setAttribute('role', 'tabpanel');
        box.setAttribute('aria-labelledby', overviewFor === it.id ? 'v6DayTab-ov' : 'v6DayTab-' + di);
        if (overviewFor === it.id) { if ($('v6NowPill')) $('v6NowPill').hidden = true; renderOverview(it, box); return; }
        const key = `${it.id}:${di}`;
        const keepScroll = key === lastRenderedKey ? box.scrollTop : null;
        lastRenderedKey = key;
        box.innerHTML = '';
        if (!day) { if ($('v6NowPill')) $('v6NowPill').hidden = true; box.innerHTML = '<div class="v6-empty-card"><div class="v6-row-title">This trip has no days</div></div>'; return; }
        const T = day.timeline || [];
        retimeWarnOnly(it, day);

        // banners from the recalculate engine (kept as they are)
        const top = document.createElement('div'); top.className = 'v6-ag-top';
        box.appendChild(top);
        try {
            if (it._recalcMoveGuidance && !day.isSuggested && has('_createRecalcMoveGuidanceBanner')) top.appendChild(_createRecalcMoveGuidanceBanner(it, !!(it._recalcMoveGuidance.liftedByDayIdx || {})[di]));
            if (it._suggestedBanner && it._suggestedBanner.active && !day.isSuggested && has('_createSuggestedTimelineBanner')) top.appendChild(_createSuggestedTimelineBanner(it));
        } catch (e) { console.warn(e); }
        // UX-F-02 (batch 43, 23 Dec 2026): Undo sits on the day that changed, not only in ⋯ › Trip actions.
        if ((it._recalcBaseSnapshot || it._preRecalcSnapshot) && Array.isArray(it._recalcChangedDates) && it._recalcChangedDates.includes(day.date) && has('s2gUndoMoveStops') && !top.querySelector('.v6-sugg-undo')) {   // not twice: the older banners carry their own "Undo moved stops"
            top.insertAdjacentHTML('afterbegin', `<div class="v6-moved-here"><i class="fa-solid fa-arrows-turn-right" aria-hidden="true"></i><span>Unfinished stops were moved here or re-timed</span><button type="button" class="v6-btn v6-btn-ghost" onclick="s2gUndoMoveStops(event)" aria-label="Undo moving unfinished stops">Undo</button></div>`);
        }
        if (has('_injectItinHolidayBanner') && day.date) { try { _injectItinHolidayBanner(top, it, day.date); } catch (_) {} }
        sentenceCase(top);
        try { paintRemoteNote(it, top); } catch (e) { console.warn('[UX-F-35]', e); }
        try { paintTombNote(it, top); } catch (e) { console.warn('[UX-F-27]', e); }   // UX-F-27 (batch 58): Keep it / Remove   // UX-F-35 (batch 56): after sentenceCase so names keep their case

        // day summary
        const walkKm = T.reduce((a, x, i) => a + (i && x._travelMode === 'walk' && P() ? (P().travel(coords(hydrate(T[i - 1])), coords(hydrate(x))).km || 0) : 0), 0);
        const cost = dayCost(day);
        const sum = document.createElement('div');
        sum.className = 'v6-ag-sum';
        const done = T.filter(x => x.isDone).length;
        // UX-F-21 (batch 45, 24 Dec 2026): facts look like text, controls look like controls. Before: stops, time span,
        // walking, cost and weather were five identical 28 px pills, and only the cost pill did anything. Now: the facts
        // are one plain line with dot separators; the cost pill is the only pill, with an info icon, a 44 px hit area,
        // and it opens an explanation line under the header (aria-expanded) instead of a 5 s toast.
        // The day note is a button with a chevron and a 2-line clamp (full text in Day options).
        const nStops = T.filter(x => !x.isSkipped).length;
        sum.innerHTML = `<div class="v6-ag-chips">
              <span class="v6-ag-facts"><span class="v6-ag-fact">${nStops} stop${nStops !== 1 ? 's' : ''}${done ? ` · ${done} done` : ''}</span>${(() => { const A = T.filter(x => !x.isSkipped); return A.length ? `<span class="v6-ag-fact">${fmtT(A[0].sch_start)}–${fmtT(A[A.length - 1].sch_end)}</span>` : ''; })()}${walkKm >= 0.3 ? `<span class="v6-ag-fact"><i class="fa-solid fa-person-walking" aria-hidden="true"></i> ${s2gFmtDistance(walkKm * 1000)} on foot</span>` : ''}<span class="v6-ag-fact" id="detailDayWeatherBadge"></span></span>
              ${cost.cur ? `<button class="v6-chip v6-chip-act" id="v6CostChip" data-act="cost" data-unknown="${cost.unknown}" aria-expanded="false" aria-controls="v6CostNote" aria-label="Estimated cost for this day: ≈ ${money(cost.amt, cost.cur)}${cost.unknown ? ' or more' : ''}. How it's estimated"><span class="v6-cost-amt">≈ ${money(cost.amt, cost.cur)}${cost.unknown ? '+' : ''}</span><i class="fa-solid fa-circle-info" aria-hidden="true"></i></button>` : ''}
            </div>
            ${cost.cur ? `<p class="v6-cost-note" id="v6CostNote" hidden>Entry prices per person, from your notes${cost.unknown ? ` · ${cost.unknown} stop${cost.unknown !== 1 ? 's have' : ' has'} no price — add one in the stop's details` : ''}. Meals not included.</p>` : ''}
            ${day.note ? `<button class="v6-day-note" data-act="daynote" aria-label="Day note: ${esc(day.note)}. Open day options"><i class="fa-regular fa-note-sticky" aria-hidden="true"></i><span>${esc(day.note)}</span><i class="fa-solid fa-chevron-right v6-day-note-go" aria-hidden="true"></i></button>` : ''}
            <div class="v6-ag-actions">
              <button class="v6-btn v6-btn-ghost" data-act="map"${T.some(x => coords(hydrate(x))) ? '' : ' disabled'}><i class="fa-solid fa-map-location-dot"></i> Map</button>
              <button class="v6-btn v6-btn-ghost" data-act="route"${T.some(x => !x.isDone && !x.isSkipped) ? '' : ' disabled'}><i class="fa-solid fa-route"></i> Route</button>
              <button class="v6-btn v6-btn-ghost" data-act="add"><i class="fa-solid fa-plus"></i> Add</button>
              <button class="v6-btn v6-btn-ghost v6-ag-more" data-act="dayopts" aria-label="Day options"><i class="fa-solid fa-ellipsis"></i></button>
            </div>`;
        box.appendChild(sum);
        if (has('_fetchAndRenderDetailDayWeather') && day.date) _fetchAndRenderDetailDayWeather(it.city, day.date, di, it.days);
        convertCost(cost);
        const notes = has('v6PlanNotesEl') ? v6PlanNotesEl(it, day) : null;
        if (notes) box.appendChild(notes);

        if (!T.length) {
            const em = document.createElement('div'); em.className = 'v6-empty-card';
            em.innerHTML = `<i class="fa-regular fa-calendar"></i><div class="v6-row-title">${day.isSuggested ? 'Nothing fits this extra day' : 'No stops planned'}</div><div class="v6-row-sub">Add spots from Saved spots to make stops.</div><button class="v6-btn v6-btn-primary" data-act="add"><i class="fa-solid fa-plus"></i> Add a stop</button>`;
            box.appendChild(em);
        } else {
            // UX-F-24 (batch 45): 3+ stops without a map position (e.g. a shared copy) → one banner, not a "Fix" on every leg
            const noLoc = T.filter(x => !x.isSkipped && !coords(hydrate(x))).map(hydrate);
            const manyNoLoc = noLoc.length >= 3;
            if (manyNoLoc) {
                // UX-0-15 (batch 59, 24 Dec 2026): the one inline banner (was .v6-noloc-banner); same text and "Add locations" (delegated data-act).
                const bn = document.createElement('div'); bn.className = 'v6-noloc-host';
                bn.innerHTML = s2gBannerHTML({ icon: 'fa-circle-question', html: `${noLoc.length} stops have no location, so travel times to them are guesses (~)`,
                    act: has('s2gOpenApproxSheet') ? { label: 'Add locations', attrs: 'data-act="fixloc" data-stop="all"' } : null });
                box.appendChild(bn);
            }
            const list = document.createElement('ol'); list.className = 'v6-ag'; list.setAttribute('aria-label', 'Stops');
            let html = '';
            T.forEach((x, i) => {
                const h = hydrate(x);
                if ((i > 0 || x._travelMin) && !x.isSkipped) {
                    const mode = x._travelMode || 'walk';
                    let pi = i - 1; while (pi >= 0 && T[pi].isSkipped) pi--;
                    const gap = pi >= 0 ? x.sch_start - T[pi].sch_end - (x._travelMin || 0) : 0;
                    const short = pi >= 0 && x._travelMin != null && x.sch_start - T[pi].sch_end < x._travelMin;
                    // UX-F-24 (batch 45, 24 Dec 2026): a leg to or from a stop without a map position is a guess, so it
                    // reads like one. Before: "15 min by train or car" (the planner's fallback, shown as a real estimate).
                    // Now: "~15 min · no location" in the warning colour with a dashed question icon (not colour alone)
                    // and a "Fix" button that opens "Add location"; with 3+ such stops one banner replaces the per-leg Fix.
                    const unk = mode === 'unknown' || !coords(h) || (pi >= 0 && !coords(hydrate(T[pi])));
                    if (unk) {
                        const miss = !coords(h) ? h : hydrate(T[pi]);
                        html += `<li class="v6-leg is-guess" aria-hidden="${i === 0}"><i class="fa-solid fa-circle-question" aria-hidden="true"></i>
                        <span>~${durTxt(x._travelMin != null ? x._travelMin : 15)}${manyNoLoc ? '' : ' · no location'}</span>${!manyNoLoc && has('s2gOpenApproxSheet') ? `<button type="button" class="v6-leg-fix" data-act="fixloc" data-stop="${!coords(h) ? i : pi}" aria-label="Add a location for ${esc(miss.spot_name || 'this stop')}">Fix</button>` : ''}</li>`;
                    } else
                    html += `<li class="v6-leg${short ? ' is-warn' : ''}" aria-hidden="${i === 0}"><i class="fa-solid ${mode === 'walk' ? 'fa-person-walking' : mode === 'transit' ? 'fa-train-subway' : 'fa-car-side'}"></i>
                        ${x._travelMin != null ? durTxt(x._travelMin) + (mode === 'walk' ? ' walk' : mode === 'transit' ? ' by transit' : ' by train or car') : ''}${i === 0 ? ' from your base' : ''}${gap >= 25 ? ` · ${durTxt(gap)} free` : ''}${short ? ' · tight' : ''}</li>`;
                }
                const st = stopState(x, day, i, T);
                const why = x._warn ? `<div class="v6-stop-warn"><i class="fa-solid fa-triangle-exclamation"></i>${esc(x._warn)}</div>`
                    : stripReason(x._reason) ? `<div class="v6-stop-why">${esc(stripReason(x._reason))}</div>` : '';
                const p = price(h);
                const tags = [
                    st === 'skipped' ? '<span class="v6-tag">Skipped</span>' : st === 'now' ? '<span class="v6-tag is-now">Now</span>' : st === 'next' ? '<span class="v6-tag is-next">Up next</span>' : st === 'overdue' ? '<span class="v6-tag is-warn">Overdue</span>' : '',
                    isFixed(x) ? `<span class="v6-tag"><i class="fa-solid fa-lock"></i> ${x._bookedTime != null ? 'Booked' : 'Fixed'}</span>` : '',
                    x._ticketCode || x._ticketUrl ? '<span class="v6-tag"><i class="fa-solid fa-ticket"></i> Ticket</span>' : '',
                    x._note ? '<span class="v6-tag"><i class="fa-regular fa-note-sticky"></i> Note</span>' : '',
                    p && !x._meal ? `<span class="v6-tag">${p.free ? 'Free' : '≈ ' + money(p.amt, p.cur)}</span>` : '',
                    isStar(h) ? '<span class="v6-tag is-star"><i class="fa-solid fa-star"></i></span>' : '',
                ].join('');
                // UX-F-25 (batch 46): a warning comes with its one-tap fix (computed and checked on a copy of the day)
                const fx = x._warn ? fixFor(it, di, i) : null;
                html += `<li class="v6-stop is-${st || 'plain'}${x._meal ? ' is-meal' : ''}${fx ? ' has-fix' : ''}" data-i="${i}" data-rowid="${esc(String(x.rowid))}" id="itin-timeline-card-${di}-${i}">
                    <div class="v6-stop-time"><span>${fmtT(x.sch_start)}</span><small>${durTxt(x.sch_end - x.sch_start)}</small></div>
                    <button class="v6-stop-check" data-act="done" aria-label="${x.isDone ? 'Mark not visited' : 'Mark visited'}: ${esc(h.spot_name)}" aria-pressed="${!!x.isDone}"><i class="fa-solid fa-check"></i></button>
                    <div class="v6-stop-main" data-act="open" role="button" tabindex="0">
                      <div class="v6-stop-name">${x._meal ? '<i class="fa-solid fa-utensils"></i> ' : ''}${esc(h.spot_name)}</div>
                      <div class="v6-stop-sub">${esc(String(h.category || '').split(',')[0])}</div>
                      ${why}
                      ${tags ? `<div class="v6-stop-tags">${tags}</div>` : ''}
                    </div>
                    ${fx ? `<button type="button" class="v6-stop-fix" data-act="fix" aria-label="${esc(fx.aria)}"><i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i>${esc(fx.label)}</button>` : ''}
                    ${x.isDone || T.length < 2 ? '' : `<button class="v6-stop-grip" data-act="grip" aria-label="Reorder ${esc(h.spot_name)}: drag, or use the Up and Down arrow keys"><i class="fa-solid fa-grip-vertical"></i></button>`}
                  </li>`;
            });
            list.innerHTML = html;
            box.appendChild(list);
            const foot = document.createElement('div'); foot.className = 'v6-ag-foot';
            foot.innerHTML = `<button class="v6-btn v6-btn-ghost" data-act="add"><i class="fa-solid fa-plus"></i> Add a stop</button>`;
            box.appendChild(foot);
        }
        box.onclick = onAgendaClick;
        box.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset.act === 'open') { e.preventDefault(); openStop(+e.target.closest('.v6-stop').dataset.i); } };
        bindDrag(box);
        // scroll: keep position on re-render, else land on now / next / first undone
        requestAnimationFrame(() => {
            if (keepScroll != null) { box.scrollTop = keepScroll; return; }
            const target = box.querySelector('.v6-stop.is-now') || box.querySelector('.v6-stop.is-next') || box.querySelector('.v6-stop.is-overdue') || (T.some(x => x.isDone) ? box.querySelector('.v6-stop:not(.is-done)') : null);
            box.scrollTop = target ? Math.max(0, target.offsetTop - 120) : 0;
        });
        nowPill(box, day);   // UX-F-36 (batch 45)
    }
    // Old banners use Title Case — bring their copy in line with V6
    function sentenceCase(root) {
        const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        const fix = t => t.replace(/Suggested Extra (Days?)/g, (m, d) => 'suggested extra ' + d.toLowerCase()).replace(/Add (This Day|These Days) to My Trip/g, (m, d) => 'Add ' + d.toLowerCase() + ' to my trip').replace(/Activities Redistributed/g, 'Stops moved').replace(/— Redistributed Activities/g, '· moved stops').replace(/\bView Day\b/g, 'View day');
        let n; while ((n = w.nextNode())) { const v = fix(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; }
    }
    // warnings are recomputed on render without moving anything
    function retimeWarnOnly(it, day) {
        const copy = JSON.parse(JSON.stringify(day.timeline || []));
        copy.forEach(x => { x._pinnedTmp = true; });
        const T = day.timeline || [];
        // compute travel + warnings with everything treated as fixed
        const tmp = { date: day.date, timeline: copy.map(x => Object.assign({}, x, { _pinned: true })) };
        retime(it, tmp);
        T.forEach((x, i) => {
            x._travelMin = tmp.timeline[i]._travelMin; x._travelMode = tmp.timeline[i]._travelMode;
            if (!x.isDone && !x.isSkipped) {
                let w = tmp.timeline[i]._warn;
                if (!w && P()) {
                    const h = hydrate(x), hr = P().hoursFor(h, P().catInfo(h.category), day.date);
                    if (hr.real && !hr.ranges.some(r => x.sch_start >= r[0] && x.sch_end <= r[1]))
                        w = hr.ranges.length ? `Open ${hr.ranges.map(r => fmtT(r[0]) + '–' + fmtT(r[1] % 1440)).join(', ')} — outside this time` : `Closed on ${fmtD(day.date, { weekday: 'long' })}s`;
                }
                x._warn = w || undefined;
            }
        });
    }
    // UX-F-25 (batch 46, 24 Dec 2026): every stop warning gets a one-tap fix where one exists. Before: "Closed on
    // Mondays", "Open 10:00–18:00 — outside this time", "Not enough time to get here (6 min short)" and "Overlaps the
    // stop before" were plain text in the row and the sheet; the fixes lived elsewhere in the sheet and the user had to
    // work out which one helped. Now: each candidate fix is tried on a COPY of the day (retime + the same warning check
    // the agenda uses) and the first one that really clears this stop's warning is offered as a 44 px button in the row
    // and under the warning in the stop sheet: let the times flow ("Start at 2:10 pm", unfixed stops), a new start
    // inside the opening hours / after the stop before (non-booked stops; pins like any start edit), "Swap with the stop
    // before / next", "Move to Day 3 · Tue" (first other day where the spot is open and the warning is gone; reuses
    // bestSlot), booked stops → "Edit booking time", ends after the day → "Skip this stop". All run through the existing
    // mutate / moveToDay paths, so the snackbar has Undo (batch 37 s2gUndo). No candidate → the sheet says "No quick fix".
    function fixFor(it, di, i) {
        const day = it && it.days && it.days[di]; const x = day && day.timeline && day.timeline[i];
        if (!x || !x._warn || x.isDone || x.isSkipped) return null;
        const id = String(x.rowid), name = hydrate(x).spot_name || 'this stop', w = String(x._warn), booked = x._bookedTime != null;
        const T = day.timeline, dur = x.sch_end - x.sch_start;
        const cur = () => { const d = active().days[dayIdx()]; const k = d.timeline.findIndex(y => String(y.rowid) === id); return { d, k, x: d.timeline[k] }; };
        const clone = () => ({ date: day.date, timeline: JSON.parse(JSON.stringify(T)) });
        const find = c => c.timeline.find(z => String(z.rowid) === id);
        const clears = c => { retimeWarnOnly(it, c); const y = find(c); return !!y && !y._warn; };
        const start0 = firstStart(day, it);
        const c5 = m => Math.ceil(m / 5) * 5;
        // 1. an unfixed stop whose stored time is stale: re-time the day the way any edit would
        if (!isFixed(x)) {
            const c = clone(); retime(it, c, start0); const y = find(c);
            if (y && y.sch_start !== x.sch_start && clears(c))
                return { label: `Start at ${fmtT(y.sch_start)}`, aria: `Fix: start ${name} at ${fmtT(y.sch_start)}, later stops move too`,
                    run: () => mutate(() => `${name} · ${fmtT((cur().x || {}).sch_start)} · times updated`, () => {}) };
        }
        // 2. a new start time (opening hours, after the stop before, meal window) — not for booked stops
        if (!booked) {
            const S = [];
            const m = w.match(/\((\d+) min short\)/); if (m) S.push(c5(x.sch_start + +m[1]));
            let pi = i - 1; while (pi >= 0 && T[pi].isSkipped) pi--;
            if (/^Overlaps/.test(w) && pi >= 0) S.push(c5(T[pi].sch_end + (x._travelMin || 0)));
            if (P()) { const h = hydrate(x); const hr = P().hoursFor(h, P().catInfo(h.category), day.date);
                (hr.ranges || []).forEach(r => { if (r[1] - r[0] < dur) return; let s0 = Math.min(Math.max(x.sch_start, r[0]), r[1] - dur); s0 = c5(s0); if (s0 + dur > r[1]) s0 -= 5; S.push(s0); }); }
            const MW = { breakfast: [420, 630], lunch: [690, 870], dinner: [1080, 1290] }[x._meal];
            if (MW && /for (breakfast|lunch|dinner)/.test(w)) S.push(x.sch_start < MW[0] ? MW[0] : MW[1] - 30);
            const cand = [...new Set(S)].filter(v => v !== x.sch_start && v >= 0 && v < 1560).sort((a, b) => Math.abs(a - x.sch_start) - Math.abs(b - x.sch_start));
            for (const st of cand) {
                const c = clone(); const k = c.timeline.findIndex(z => String(z.rowid) === id); const [y] = c.timeline.splice(k, 1);
                y.sch_start = st; y.sch_end = st + dur; y._pinned = true; y.isAnchored = true;
                let at = c.timeline.findIndex(z => z.sch_start > st); if (at < 0) at = c.timeline.length; c.timeline.splice(at, 0, y);
                retime(it, c, start0);
                if (clears(c)) return { label: `Start at ${fmtT(st)}`, aria: `Fix: start ${name} at ${fmtT(st)} and keep that time`, run: () => setTime(cur, st, null) };
            }
        }
        // 3. swap with a neighbour
        for (const [j, lbl] of [[i - 1, 'the stop before'], [i + 1, 'the next stop']]) {
            if (j < 0 || j >= T.length || T[j].isDone || T[j].isSkipped) continue;
            const c = clone(); const [y] = c.timeline.splice(i, 1); c.timeline.splice(j, 0, y); retime(it, c, start0);
            if (clears(c)) return { label: `Swap with ${lbl}`, aria: `Fix: swap ${name} with ${hydrate(T[j]).spot_name || lbl}`, run: () => moveStop(i, j) };
        }
        // 4. another day where it is open and fits (not for booked stops)
        if (!booked && !day.isSuggested) {
            const t = day.date < today() ? '' : today();   // a future day never moves into the past (a past trip may)
            const days = it.days.map((d, k) => ({ d, k })).filter(o => o.k !== di && !o.d.isSuggested && o.d.date && o.d.date >= t)
                .sort((a, b) => Math.abs(a.k - di) - Math.abs(b.k - di) || a.k - b.k);
            for (const o of days) {
                const tc = { date: o.d.date, timeline: JSON.parse(JSON.stringify(o.d.timeline || [])) };
                const y = JSON.parse(JSON.stringify(x)); y._pinned = false; y.isAnchored = false; delete y._warn;
                const sB = firstStart(tc, it), pos = bestSlot(it, tc, y);
                tc.timeline.splice(pos, 0, y); retime(it, tc, sB);
                if (clears(tc)) { const wd = fmtD(o.d.date, { weekday: 'short' });
                    return { label: `Move to Day ${o.k + 1} · ${wd}`, aria: `Fix: move ${name} to Day ${o.k + 1}, ${fmtD(o.d.date, { weekday: 'long', day: 'numeric', month: 'long' })}`, run: () => moveToDay(cur, o.k) }; }
            }
        }
        // 5. booked: the time is the user's, so only offer to edit it
        if (booked) return { label: 'Edit booking time', aria: `Fix: edit the booking time of ${name}`, run: () => {
            const sh = $('v6ItSheet'); if (!(sh && sh.classList.contains('is-open'))) openStop(cur().k);
            setTimeout(() => { const body = $('v6ItBody'); toggleSec(body, 'book', true); const f = body && body.querySelector('[data-f="booked"]'); if (f) f.focus(); }, 320); } };
        // 6. ends after your day and nothing else helps: skip it (stays on the list, reversible)
        if (/^Ends after/.test(w)) return { label: 'Skip this stop', aria: `Fix: skip ${name}`, run: () => { closeSheet(); mutate(`Skipped ${name}`, (it2, d) => { const k = d.timeline.findIndex(z => String(z.rowid) === id); if (k >= 0) d.timeline[k].isSkipped = true; }); } };
        return null;
    }
    function warnBlock(x, di, k) {
        const fx = x._warn ? fixFor(active(), di, k) : null, h = hydrate(x);
        // "Advance booking recommended", "An advance online reservation is mandatory" → yes; "No booking required" → no
        const br = String(h.booking_requirement || ''), brNeed = /(book|reserv)/i.test(br) && /(recommend|required|mandatory|must|essential|advis)/i.test(br) && !/^\s*no\b|not (required|needed)|\bno (entry|admission|booking)/i.test(br);
        const needsBook = !x.isDone && !x.isSkipped && x._bookedTime == null && !x._ticketCode && brNeed;
        const tu = String(x._ticketUrl || h.ticket_url || '');
        return (x._warn ? `<div class="v6-fmsg is-warn"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><span>${esc(x._warn)}</span></div>`
            + (fx ? `<button type="button" class="v6-btn v6-btn-ghost v6-st-fix" data-a="fix" aria-label="${esc(fx.aria)}"><i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i> ${esc(fx.label)}</button>`
                : `<p class="v6-st-nofix">No quick fix for this one.${x._bookedTime == null ? ' Try “Swap for something similar” under Change.' : ''}</p>`) : '')
            + (needsBook ? `<div class="v6-st-book"><span><i class="fa-solid fa-ticket" aria-hidden="true"></i> ${/recommend|advis/i.test(br) ? 'Booking recommended' : 'Needs booking'}</span>${/^https?:\/\//i.test(tu) ? `<a class="v6-btn v6-btn-ghost" href="${esc(tu)}" target="_blank" rel="noopener noreferrer">Book now <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i></a>` : ''}<button type="button" class="v6-btn v6-btn-ghost" data-a="addbook">Add booking</button></div>` : '');
    }
    async function convertCost(cost) {
        let home = null; try { home = _homeCurrency; } catch (_) {}
        if (!cost.cur || !home || home === cost.cur || !has('_fetchFXRate')) return;
        const r = await _fetchFXRate(cost.cur, home);
        const chip = $('v6CostChip');
        const amt = chip && (chip.querySelector('.v6-cost-amt') || chip);   // UX-F-21 (batch 45): keep the info icon
        if (r && amt) amt.textContent = `≈ ${money(cost.amt, cost.cur)} · ${money(cost.amt * r, home)}${cost.unknown ? '+' : ''}`;
    }
    function renderStrip(it, di) {
        const strip = $('v6DayStrip'); if (!strip) return;
        const t = today();
        const ov = overviewFor === it.id;
        // UX-F-23 (batch 46, 24 Dec 2026): a real tablist. Before: 11 tab stops on a 10-day trip (every chip tabindex 0),
        // no arrow keys, no tab panel, "+ Day" inside the tablist as if it were a day, and a tap rebuilt the strip so
        // focus fell to <body>. Now: the day tabs sit in an inner role="tablist" (display: contents, same layout), only
        // the selected tab is in the Tab order (roving tabindex), Left/Right/Home/End move and select, the agenda is
        // role="tabpanel" labelled by the selected tab, "+ Day" is a plain button after the list, and focus is restored
        // onto the new selected tab after the re-render (render() → focusFromLoc).
        strip.removeAttribute('role'); strip.removeAttribute('aria-label');
        const tabAttr = (on, key) => `role="tab" id="v6DayTab-${key}" aria-selected="${on}" aria-controls="itineraryTimelineScrollContainer" tabindex="${on ? 0 : -1}"`;
        // UX-F-02 (batch 47, 24 Dec 2026): "2 moved" on the chips of days that received stops from "Move unfinished
        // stops". A day's badge clears once that day is viewed; Undo clears all.
        const mb = window.__s2gMovedBadges && window.__s2gMovedBadges.itinId === it.id ? window.__s2gMovedBadges.counts : null;
        if (mb && !ov && it.days[di]) delete mb[it.days[di].date];
        strip.innerHTML = `<div class="v6-dtabs" role="tablist" aria-label="Days"><button ${tabAttr(ov, 'ov')} class="v6-dchip v6-dchip-ov${ov ? ' is-on' : ''}" data-day="ov"><span><i class="fa-solid fa-table-list"></i></span><small>All days</small></button>` + it.days.map((d, i) => {
            const isT = d.date === t;
            const lbl = d.isSuggested ? 'Extra' : `Day ${i + 1}`;
            const done = (d.timeline || []).length && d.timeline.every(x => x.isDone || x.isSkipped);
            return `<button ${tabAttr(!ov && i === di, i)} class="v6-dchip${!ov && i === di ? ' is-on' : ''}${isT ? ' is-today' : ''}${d.isSuggested ? ' is-extra' : ''}${d.isDayTrip ? ' is-trip' : ''}" data-day="${i}" title="${esc(d.name || '')}" aria-label="${lbl}, ${d.name ? esc(d.name) + ', ' : ''}${fmtD(d.date, { weekday: 'long', day: 'numeric', month: 'long' })}${isT ? ', today' : ''}${done ? ', all done' : ''}${mb && mb[d.date] ? `, ${mb[d.date]} stop${mb[d.date] !== 1 ? 's' : ''} moved here` : ''}">
                <span>${lbl}${done ? ' <i class="fa-solid fa-check"></i>' : ''}</span><small>${d.name ? esc(String(d.name).slice(0, 14)) : isT ? 'Today' : fmtD(d.date, { weekday: 'short', day: 'numeric' })}</small>${mb && mb[d.date] ? `<b class="v6-dchip-moved" aria-hidden="true"><i class="fa-solid fa-arrow-turn-down"></i> ${mb[d.date]} moved</b>` : ''}</button>`;
        }).join('') + `</div><button type="button" class="v6-dchip v6-dchip-add" data-day="add" aria-label="Add a day"><span><i class="fa-solid fa-plus"></i></span><small>Day</small></button>`;
        strip.onclick = e => {
            const b = e.target.closest('[data-day]'); if (!b) return;
            if (b.dataset.day === 'ov') { overviewFor = it.id; return render(); }
            if (b.dataset.day === 'add') return addDaySheet();
            overviewFor = null; activeItineraryDayTracker = +b.dataset.day; render();
        };
        strip.onkeydown = e => {   // UX-F-23 (batch 46): arrows / Home / End move between days and select (automatic activation)
            const b = e.target.closest && e.target.closest('[role="tab"]'); if (!b) return;
            const tabs = [...strip.querySelectorAll('[role="tab"]')], i = tabs.indexOf(b);
            const n = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: tabs.length - 1 }[e.key]; if (n == null) return;
            e.preventDefault();
            const t = tabs[(n + tabs.length) % tabs.length];
            try { t.focus({ preventScroll: true }); } catch (_) { t.focus(); }
            t.click();
        };
        const on = strip.querySelector('.is-on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
        // UX-F-36 (batch 45, 24 Dec 2026): a 16 px fade on whichever side has more days. Before: no scrollbar and no edge
        // cue, so on a 360 px phone Day 4+ of a 7-day trip were off-screen with nothing saying so. The full day name is
        // now in each chip's aria-label (the visible sub-label is still cut to 14 characters).
        const fade = () => { const m = strip.scrollWidth - strip.clientWidth; strip.classList.toggle('is-fade-l', strip.scrollLeft > 4); strip.classList.toggle('is-fade-r', m > 4 && strip.scrollLeft < m - 4); };
        strip.onscroll = fade; fade(); requestAnimationFrame(fade);
        if (!strip.__fadeRO && window.ResizeObserver) { strip.__fadeRO = new ResizeObserver(() => fade()); strip.__fadeRO.observe(strip); }
    }
    // UX-F-36 (batch 45, 24 Dec 2026): "Jump to now" pill. Before: the agenda scrolled to the now / next stop only on open;
    // after scrolling away there was no way back but scrolling. Now: on today's day, when the Now / Up next / first
    // Overdue stop is out of view, a 44 px pill "Up next · Louvre 14:30 ↓" sits at the bottom of the agenda; one tap
    // scrolls to that stop (instant with Reduce Motion) and flashes it for 600 ms. Hidden while a snackbar shows.
    function nowPill(box, day) {
        const wrap = box.parentElement; if (!wrap) return;
        let pill = $('v6NowPill');
        if (!pill) { pill = document.createElement('button'); pill.type = 'button'; pill.id = 'v6NowPill'; pill.className = 'v6-now-pill'; pill.hidden = true; wrap.appendChild(pill); }
        const target = day && day.date === today() ? (box.querySelector('.v6-stop.is-now') || box.querySelector('.v6-stop.is-overdue') || box.querySelector('.v6-stop.is-next')) : null;
        const upd = () => {
            if (!target || !target.isConnected) { pill.hidden = true; return; }
            const b = box.getBoundingClientRect(), r = target.getBoundingClientRect();
            const above = r.bottom < b.top + 8, below = r.top > b.bottom - 60;
            pill.hidden = !(above || below);
            if (pill.hidden) return;
            const kind = target.classList.contains('is-now') ? 'Now' : target.classList.contains('is-overdue') ? 'Overdue' : 'Up next';
            const name = (target.querySelector('.v6-stop-name') || {}).textContent || '';
            const time = (target.querySelector('.v6-stop-time span') || {}).textContent || '';
            const arrow = above ? 'up' : 'down';
            pill.innerHTML = `<span>${esc(kind)} · <b>${esc(name.trim())}</b> ${esc(time)}</span><i class="fa-solid fa-arrow-${arrow}" aria-hidden="true"></i>`;
            pill.setAttribute('aria-label', `Jump to ${kind.toLowerCase()}: ${name.trim()}, ${time}`);
        };
        pill.onclick = () => {
            if (!target || !target.isConnected) return;
            const rm = typeof window.s2gReduceMotion === 'function' ? window.s2gReduceMotion() : matchMedia('(prefers-reduced-motion: reduce)').matches;
            box.scrollTo({ top: Math.max(0, target.offsetTop - 120), behavior: rm ? 'auto' : 'smooth' });
            target.classList.remove('is-flash'); void target.offsetWidth; target.classList.add('is-flash');
            setTimeout(() => target.classList.remove('is-flash'), 600);
            const f = target.querySelector('.v6-stop-main'); if (f) try { f.focus({ preventScroll: true }); } catch (_) {}
            setTimeout(upd, rm ? 0 : 400);
        };
        box.onscroll = upd;
        requestAnimationFrame(() => requestAnimationFrame(upd));
    }

    // ════════════════════════════════════════════════════════════════════
    //  Round 2 — overview, day tools, map link
    // ════════════════════════════════════════════════════════════════════
    let overviewFor = null;
    function dayStats(it, d) {
        const T = (d.timeline || []).filter(x => !x.isSkipped);
        let walk = 0;
        T.forEach((x, i) => { if (i && P()) { const tr = P().travel(coords(hydrate(T[i - 1])), coords(hydrate(x))); if (tr.mode === 'walk' && tr.km) walk += tr.km; } });
        return { n: T.length, done: T.filter(x => x.isDone).length, walk, cost: dayCost(d), from: T.length ? T[0].sch_start : null, to: T.length ? T[T.length - 1].sch_end : null };
    }
    function renderOverview(it, box) {
        box.innerHTML = '';
        const rd = it.days.map((d, i) => ({ d, i })).filter(o => !o.d.isSuggested);
        const st = rd.map(o => Object.assign({ o }, dayStats(it, o.d)));
        const tot = st.reduce((a, x) => ({ n: a.n + x.n, done: a.done + x.done, walk: a.walk + x.walk }), { n: 0, done: 0, walk: 0 });
        // UX-F-32 (batch 47): every currency of every day (was: each day's main currency, then only the first)
        const costs = {}; let unpriced = 0, priced = 0;
        st.forEach(x => { unpriced += x.cost.unknown; priced += x.cost.counted; Object.keys(x.cost.by || {}).forEach(c => { costs[c] = (costs[c] || 0) + x.cost.by[c]; }); });
        const curs = Object.keys(costs).filter(c => costs[c] > 0).sort((a, b) => costs[b] - costs[a]);
        const dispCur = curs.length ? displayCurrency(costs) : null;
        const listTxt = curs.map(c => fmtMoney(costs[c], c)).join(' + ');
        const capParts = ['Entry fees only, meals not included'];
        if (unpriced) capParts.push(`${unpriced} stop${unpriced !== 1 ? 's' : ''} without a price`);
        const t = today();
        const wrap = document.createElement('div'); wrap.className = 'v6-ov';
        wrap.innerHTML = `
          <div class="v6-ov-tot">
            <div><b>${rd.length}</b><span>day${rd.length !== 1 ? 's' : ''}</span></div>
            <div><b>${tot.n}</b><span>stops</span></div>
            <div><b>${tot.done}</b><span>done</span></div>
            <div><b>${(() => { const f = s2gFmtDistance(tot.walk * 1000).split('\u00a0'); return f[0] + '</b><span>' + (f[1] || 'km') + ' on foot'; })()}</span></div>
            ${curs.length ? `<div class="v6-ov-cost"><b id="v6OvCost">≈ ${esc(listTxt)}</b><span id="v6OvCostLbl">entry fees</span></div>` : ''}
          </div>
          ${curs.length ? `<p class="v6-ov-cap" id="v6OvCap" role="status">${esc(capParts.join(' · '))}</p>` : ''}
          ${it.config && it.config.base && it.config.base.source !== 'centre' ? `<div class="v6-row-sub" style="margin:2px 4px 0">Staying at ${esc(it.config.base.label)}</div>` : ''}
          <div class="v6-grp v6-ov-days">${st.map(x => `
            <button class="v6-row" data-act="ovday" data-day="${x.o.i}">
              <span class="v6-ov-date${x.o.d.date === t ? ' is-today' : ''}"><b>${fmtD(x.o.d.date, { day: 'numeric' })}</b><small>${fmtD(x.o.d.date, { weekday: 'short' })}</small></span>
              <span class="v6-row-main"><span class="v6-row-title">Day ${x.o.i + 1}${x.o.d.name ? ' · ' + esc(x.o.d.name) : ''}${x.o.d.isDayTrip ? ' · day trip' : ''}</span>
                <span class="v6-row-sub">${x.n ? `${x.n} stop${x.n !== 1 ? 's' : ''} · ${fmtT(x.from)}–${fmtT(x.to)}${x.walk >= 0.3 ? ` · ${s2gFmtDistance(x.walk * 1000)}` : ''}${x.cost.cur ? ` · ≈ ${money(x.cost.amt, x.cost.cur)}` : ''}` : 'No stops yet'}${x.done ? ` · ${x.done} done` : ''}</span>
                ${x.o.d.note ? `<span class="v6-row-sub v6-ov-note">${esc(x.o.d.note)}</span>` : ''}</span>
              <i class="fa-solid fa-chevron-right v6-row-ico"></i></button>`).join('')}
          </div>`;
        box.appendChild(wrap);
        if (curs.length > 1 && dispCur) {   // UX-F-32 (batch 47): convert after paint; the unconverted list stays if FX fails
            convertTotal(costs, dispCur).then(r => {
                const b = $('v6OvCost'), l = $('v6OvCostLbl'), cap = $('v6OvCap'); if (!b || !b.isConnected) return;
                const ok = curs.filter(c => !r.missing.includes(c));
                const conv = fmtMoney(r.total, dispCur);
                if (curs.length > 2) {
                    if (!r.missing.length) { b.textContent = `≈ ${conv}`; l.textContent = 'entry fees, converted'; }
                    else if (ok.length) { b.textContent = `≈ ${conv} + ${r.missing.map(c => fmtMoney(costs[c], c)).join(' + ')}`; l.textContent = 'entry fees, partly converted'; }
                    else { b.textContent = `≈ ${listTxt}`; }
                }
                const extra = [];
                if (!r.missing.length) extra.push(`≈ ${conv} in total, converted to ${dispCur}${r.stale ? ' at an older offline rate' : " at today's rate"}`);
                else extra.push(`Partial: ${r.missing.map(c => fmtMoney(costs[c], c)).join(', ')} not converted (no rate${navigator.onLine === false ? ' offline' : ''})`);
                if (cap) cap.textContent = extra.concat(capParts).join(' · ');
            });
        }
        const trip = (it._planNotes && it._planNotes.trip) || [];
        if (trip.length || (it._planNotes && (it._planNotes.dayTrips || []).length)) {
            const n = has('v6PlanNotesEl') ? v6PlanNotesEl(it, { date: '__none__' }) : null;
            if (n) { n.querySelector('.v6-pn-head span').textContent = 'How this trip was planned'; box.appendChild(n); }
        }
        box.onclick = onAgendaClick;
        box.scrollTop = 0;
    }
    function viewDayOnMap() {
        const it = active(); if (!it) return;
        const di = dayIdx();
        if (has('applyItineraryDayFilter')) applyItineraryDayFilter(it.id, di);
        if (has('switchMasterMenuDashboardTab')) switchMasterMenuDashboardTab('map');
        setTimeout(() => { if (has('autoFitMapToItineraryDaySpots')) autoFitMapToItineraryDaySpots(); }, 450);
    }
    window.v6OpenTripDay = function (itinId, dayIndex) {
        if (has('switchMasterMenuDashboardTab')) switchMasterMenuDashboardTab('itinerary');
        overviewFor = null;
        openItineraryDetailView(itinId);
        activeItineraryDayTracker = dayIndex; render();
    };
    // add a day: after the last day, before the first, or a chosen date
    function addDaySheet() {
        const it = active(); if (!it) return;
        const rd = realDays(it).map(d => d.date).sort();
        const addD = (ds, n) => { const o = dateObj(ds); o.setDate(o.getDate() + n); return `${o.getFullYear()}-${String(o.getMonth() + 1).padStart(2, '0')}-${String(o.getDate()).padStart(2, '0')}`; };
        const after = rd.length ? addD(rd[rd.length - 1], 1) : today();
        const before = rd.length ? addD(rd[0], -1) : null;
        const opts = [after].concat(before && before >= today() ? [before] : []);
        openSheet('Add a day', `
          <div class="v6-grp">${opts.map(ds => `<button class="v6-row" data-add="${ds}"><i class="fa-regular fa-calendar-plus v6-row-ico"></i><span class="v6-row-main"><span class="v6-row-title">${fmtD(ds, { weekday: 'long', day: 'numeric', month: 'long' })}</span><span class="v6-row-sub">${ds === after ? 'After your last day' : 'Before your first day'}</span></span></button>`).join('')}</div>
          <label class="v6-row v6-row-stack" style="background:var(--v6-surface-solid);border:1px solid var(--v6-line);border-radius:14px"><span class="v6-row-title">Another date</span><input type="date" class="v6-input" id="v6AddDayDate" min="${today()}"></label>
          <div class="v6-fhint">The new day starts empty. Add stops yourself or use “Plan this day” from its options.</div>`, body => {
            body.querySelectorAll('[data-add]').forEach(b => b.onclick = () => addDay(b.dataset.add));
            $('v6AddDayDate').onchange = e => { if (e.target.value) addDay(e.target.value); };
        });
    }
    function addDay(ds) {
        const it = active(); if (!it) return;
        if (it.days.some(d => d.date === ds && !d.isSuggested)) { toast('That date is already in this trip'); return; }
        closeSheet();
        const before = snap(it), cfgDates = it.config && it.config.dates ? it.config.dates.slice() : null;
        it.days.push({ date: ds, timeline: [] });
        it.days.sort((a, b) => (a.isSuggested - b.isSuggested) || (a.date < b.date ? -1 : 1));
        if (it.config) it.config.dates = realDays(it).map(d => d.date);
        overviewFor = null; activeItineraryDayTracker = it.days.findIndex(d => d.date === ds);
        saveAndSync(it); render();
        snack(`${fmtD(ds)} added`, 'Undo', () => { if (it.config && cfgDates) it.config.dates = cfgDates; restore(it, before, 'Undone'); });
    }
    function openDayOptions(focusNote) {
        const it = active(); const di = dayIdx(); const day = it && it.days[di]; if (!day) return;
        const n = (day.timeline || []).length, done = (day.timeline || []).filter(x => x.isDone).length;
        const was = { name: day.name || '', note: day.note || '', date: day.date };   // UX-F-17 (batch 46)
        openSheet(`Day ${di + 1} · ${fmtD(day.date)}`, `
          <div class="v6-grp">
            <label class="v6-row v6-row-stack"><span class="v6-row-title">Name</span><input class="v6-input" id="v6DayName" maxlength="40" value="${esc(day.name || '')}" placeholder="Versailles day"></label>
            <label class="v6-row v6-row-stack"><span class="v6-row-title">Note</span><textarea class="v6-input" id="v6DayNote" rows="2" maxlength="300" placeholder="Pick up museum pass at 9">${esc(day.note || '')}</textarea></label>
            <p class="v6-st-saved" id="v6DaySaved" role="status" aria-live="polite"></p>
          </div>
          <div class="v6-grp">
            <button class="v6-row" data-d="plan"><i class="fa-solid fa-wand-magic-sparkles v6-row-ico"></i><span class="v6-row-main"><span class="v6-row-title">Plan this day again</span><span class="v6-row-sub">Keeps visited, booked and pinned stops</span></span></button>
            <button class="v6-row" data-d="share"><i class="fa-solid fa-arrow-up-from-bracket v6-row-ico"></i><span class="v6-row-main"><span class="v6-row-title">Share or export to calendar</span></span></button>
            <button class="v6-row v6-danger" data-d="remove"><i class="fa-solid fa-trash v6-row-ico"></i><span class="v6-row-main"><span class="v6-row-title">Remove this day</span><span class="v6-row-sub">${n ? `${n} stop${n !== 1 ? 's' : ''}${done ? `, ${done} done` : ''} will be removed` : 'It has no stops'}</span></span></button>
          </div>`, body => {
            // UX-F-17 (batch 46, 24 Dec 2026): one Undo per edit session. Before: every blur toasted "Saved on this phone"
            // with no Undo. Now: the sheet's own status line says "Saved on this phone" (polite live region, no toast) and
            // when the sheet closes with a changed name or note, one snackbar "Day 2 name changed" offers Undo, which
            // puts back both values (found by date, so it still works after another Undo replaced the day objects).
            const save = () => { const nm = $('v6DayName').value.trim(), nt = $('v6DayNote').value.trim(); if ((day.name || '') === nm && (day.note || '') === nt) return; if (nm) day.name = nm; else delete day.name; if (nt) day.note = nt; else delete day.note; saveAndSync(it); const s = $('v6DaySaved'); if (s) s.textContent = 'Saved on this phone'; };
            $('v6DayName').onchange = () => { save(); render(); };
            $('v6DayNote').onchange = () => { save(); render(); };
            if (focusNote) setTimeout(() => $('v6DayNote').focus(), 320);
            body.querySelectorAll('[data-d]').forEach(b => b.onclick = () => {
                save();
                const a = b.dataset.d;
                if (a === 'share') { closeSheet(); return setTimeout(openShare, 250); }
                if (a === 'plan') { closeSheet(); if (has('v6PlanDayAgain')) v6PlanDayAgain(it.id, di); return; }
                if (a === 'remove') return removeDay(di);
            });
        }, () => {
            const nm = day.name || '', nt = day.note || '';
            if (nm === was.name && nt === was.note) return;
            const what = nm !== was.name && nt !== was.note ? 'name and note' : nm !== was.name ? 'name' : 'note';
            snack(`Day ${di + 1} ${what} changed`, 'Undo', () => {
                const d = it.days.find(x => x.date === was.date && !x.isSuggested) || day;
                if (was.name) d.name = was.name; else delete d.name; if (was.note) d.note = was.note; else delete d.note;
                saveAndSync(it); render(); toast('Undone');
            }, 9000);
        });
    }
    function removeDay(di) {
        const it = active(); if (!it) return;
        if (realDays(it).length <= 1) { toast('A trip needs at least one day — delete the trip instead'); return; }
        closeSheet();
        const before = snap(it), cfgDates = it.config && it.config.dates ? it.config.dates.slice() : null;
        const [d] = it.days.splice(di, 1);
        if (it.config) it.config.dates = realDays(it).map(x => x.date);
        activeItineraryDayTracker = Math.max(0, Math.min(di, it.days.length - 1));
        saveAndSync(it); render();
        snack(`${fmtD(d.date)} removed`, 'Undo', () => { if (it.config && cfgDates) it.config.dates = cfgDates; activeItineraryDayTracker = di; restore(it, before, 'Undone'); });
    }

    function onAgendaClick(e) {
        const b = e.target.closest('[data-act]'); if (!b) return;
        const li = b.closest('.v6-stop'); const i = li ? +li.dataset.i : null;
        const a = b.dataset.act;
        if (a === 'done') return toggleDone(i);
        if (a === 'open') return openStop(i);
        if (a === 'fix') { const fx = fixFor(active(), dayIdx(), i); if (fx) fx.run(); return; }   // UX-F-25 (batch 46)
        if (a === 'route') return routeInMaps();
        if (a === 'add') return openAddStop();
        if (a === 'share') return openShare();
        if (a === 'map') return viewDayOnMap();
        if (a === 'dayopts' || a === 'daynote') return openDayOptions(a === 'daynote');
        if (a === 'ovday') { overviewFor = null; activeItineraryDayTracker = +b.dataset.day; return render(); }
        // UX-F-21 (batch 45): the cost pill opens / closes an explanation line (was a 5 s toast)
        if (a === 'cost') { const n = $('v6CostNote'); if (n) { n.hidden = !n.hidden; b.setAttribute('aria-expanded', String(!n.hidden)); } return; }
        if (a === 'fixloc') {   // UX-F-24 (batch 45): open "Add location" for the stop(s) without a map position
            const it = active(), T = (it && it.days[dayIdx()] || {}).timeline || [];
            const sp = (b.dataset.stop === 'all' ? T.filter(x => !x.isSkipped) : [T[+b.dataset.stop]]).filter(Boolean).map(hydrate).filter(h => !coords(h));
            if (sp.length && has('s2gOpenApproxSheet')) return s2gOpenApproxSheet(it.city, sp);
            return;
        }
    }

    // ── 5. undoable mutations ────────────────────────────────────────────────
    function mutate(label, fn, { retimeDay = true, undo = true } = {}) {
        const it = active(); if (!it) return;
        const day = it.days[dayIdx()];
        const before = snap(it);
        const start = day ? firstStart(day, it) : null;
        const res = fn(it, day);
        if (res === false) return;
        if (retimeDay && day) retime(it, day, start);
        saveAndSync(it);
        render();
        if (undo) snack(typeof label === 'function' ? label(res) : label, 'Undo', () => restore(it, before, 'Undone'));
        return res;
    }
    function toggleDone(i) {
        const it = active(); const x = it && it.days[dayIdx()].timeline[i]; if (!x) return;
        const name = hydrate(x).spot_name;
        mutate(x.isDone ? `${name} marked not done` : `${name} done`, (it2, d) => { d.timeline[i].isDone = !d.timeline[i].isDone; }, { retimeDay: false });
    }

    // ── 2. drag to reorder ───────────────────────────────────────────────────
    // UX-F-06 (batch 43, 23 Dec 2026): reorder without dragging + a scroll-aware drag.
    // Before: hit-testing used row rectangles measured once at pick-up, so after the list auto-scrolled the stop
    // landed rows away from where the finger was; edge scrolling ran only while the finger moved (holding still at
    // the edge did nothing); pointercancel (a call, a notification) still committed the move; Arrow keys re-rendered
    // and dropped focus; there was no Move up / Move down anywhere for VoiceOver or switch users.
    // Now: positions are compared in content coordinates (start rects + scroll delta) every frame, edge scrolling runs
    // from requestAnimationFrame with speed proportional to depth into the 60 px zone, cancel snaps back, the grip
    // keeps focus after an Arrow-key move, every move announces "Moved to position 3 of 6" through the snackbar's
    // live region, and the stop sheet has "Move up", "Move down" and "Move to day…" (44 px rows).
    function bindDrag(box) {
        box.querySelectorAll('[data-act="grip"]').forEach(g => {
            g.onpointerdown = ev => startDrag(ev, g.closest('.v6-stop'), box);
            g.onkeydown = ev => {   // keyboard: arrow up/down moves the stop
                if (ev.key !== 'ArrowUp' && ev.key !== 'ArrowDown') return;
                ev.preventDefault();
                const i = +g.closest('.v6-stop').dataset.i, j = i + (ev.key === 'ArrowUp' ? -1 : 1);
                moveStop(i, j, { focusGrip: true });
            };
        });
        // UX-F-06 (batch 47, 24 Dec 2026): long-press anywhere on a movable stop starts the drag on touch.
        // Before: only the 32–44 px grip could start a drag, so a finger on the stop's name just scrolled.
        // Now: hold 450 ms without moving (> 8 px cancels: that is a scroll) → a haptic tick and the row lifts; drag
        // as with the grip (same scroll-aware engine, cancel snaps back). The tap that ends a long-press does not open
        // the stop sheet. Move up / Move down / Move to day in the stop sheet and the grip stay as alternatives.
        box.querySelectorAll('.v6-stop').forEach(li => {
            if (!li.querySelector('[data-act="grip"]')) return;   // same rule as the grip: not visited, day has 2+ stops
            li.addEventListener('pointerdown', ev => {
                if (ev.pointerType !== 'touch' || ev.target.closest('[data-act="grip"]') || ev.target.closest('a, input, textarea')) return;
                const x0 = ev.clientX, y0 = ev.clientY, pid = ev.pointerId; let lastY = y0, timer = 0;
                const off = () => { clearTimeout(timer); li.removeEventListener('pointermove', mv); li.removeEventListener('pointerup', off); li.removeEventListener('pointercancel', off); };
                const mv = e => { lastY = e.clientY; if (Math.abs(e.clientX - x0) > 8 || Math.abs(e.clientY - y0) > 8) off(); };
                li.addEventListener('pointermove', mv); li.addEventListener('pointerup', off); li.addEventListener('pointercancel', off);
                timer = setTimeout(() => {
                    off();
                    if (!li.isConnected) return;
                    if (has('s2gHaptic')) s2gHaptic('medium');
                    box.__lpDrag = true;
                    // the release must not count as a tap on the row
                    const eat = e => { e.stopPropagation(); e.preventDefault(); };
                    document.addEventListener('click', eat, { capture: true, once: true });
                    startDrag({ clientY: lastY, pointerId: pid, button: 0, preventDefault() {}, onEnd: () => { box.__lpDrag = false; setTimeout(() => document.removeEventListener('click', eat, { capture: true }), 350); } }, li, box);
                }, 450);
            });
            li.addEventListener('contextmenu', e => { if (box.__lpDrag) e.preventDefault(); });
        });
        // while a long-press drag runs, the finger must not scroll the list (the engine scrolls at the edges)
        if (!box.__lpTouch) { box.__lpTouch = true; box.addEventListener('touchmove', e => { if (box.__lpDrag) e.preventDefault(); }, { passive: false }); }
    }
    function startDrag(ev, li, box) {
        if (ev.button != null && ev.button > 0) return;
        ev.preventDefault();
        const items = [...box.querySelectorAll('.v6-stop')];
        const from = +li.dataset.i;
        const rects = items.map(el => el.getBoundingClientRect());
        const startY = ev.clientY, s0 = box.scrollTop, gapH = rects[from].height + 8;
        let to = from, lastY = startY, raf = 0, ended = false;
        li.classList.add('is-drag');
        try { li.setPointerCapture && li.setPointerCapture(ev.pointerId); } catch (_) {}
        const update = () => {
            const ds = box.scrollTop - s0, dy = lastY - startY;
            li.style.transform = `translateY(${dy + ds}px)`;
            const cy = rects[from].top + rects[from].height / 2 + dy + ds;     // content coordinates
            to = from;
            rects.forEach((r, k) => { if (k !== from && cy > r.top && cy < r.bottom) to = k; });
            if (cy > rects[rects.length - 1].bottom) to = rects.length - 1;
            if (cy < rects[0].top) to = 0;
            items.forEach((el, k) => {
                if (k === from) return;
                const shift = (from < to && k > from && k <= to) ? -gapH : (from > to && k < from && k >= to) ? gapH : 0;
                el.style.transform = shift ? `translateY(${shift}px)` : '';
            });
        };
        const tick = () => {                                   // edge auto-scroll, also while the finger is still
            if (ended) return;
            const br = box.getBoundingClientRect(), Z = 60;
            const depth = lastY < br.top + Z ? -(br.top + Z - lastY) : lastY > br.bottom - Z ? (lastY - (br.bottom - Z)) : 0;
            if (depth) { const before = box.scrollTop; box.scrollTop += Math.max(-14, Math.min(14, Math.round(depth / 4) || Math.sign(depth))); if (box.scrollTop !== before) update(); }
            raf = requestAnimationFrame(tick);
        };
        const move = e => { lastY = e.clientY; update(); };
        const finish = e => {
            ended = true; cancelAnimationFrame(raf);
            document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', finish); document.removeEventListener('pointercancel', finish);
            items.forEach(el => { el.style.transform = ''; }); li.classList.remove('is-drag');
            if (ev.onEnd) ev.onEnd();                              // UX-F-06 (batch 47): long-press drag ended
            if (e.type === 'pointercancel') return;                // DET-60: interrupted → snap back, nothing moves
            if (to !== from) moveStop(from, to);
        };
        document.addEventListener('pointermove', move); document.addEventListener('pointerup', finish); document.addEventListener('pointercancel', finish);
        raf = requestAnimationFrame(tick);
    }
    function moveStop(from, to, opts) {
        const it = active(); const day = it && it.days[dayIdx()];
        if (!day || to < 0 || to >= day.timeline.length || from === to) return false;
        if (day.timeline[to].isDone && to < from) { toast('Stops can’t move before ones you’ve already visited'); return false; }
        const id = String(day.timeline[from].rowid);
        const name = hydrate(day.timeline[from]).spot_name;
        mutate(() => {
            const d = active().days[dayIdx()];
            const w = d.timeline.filter(x => x._warn).length;
            const vis = d.timeline.filter(x => !x.isSkipped), pos = vis.findIndex(x => String(x.rowid) === id);
            return `${name} moved to position ${pos + 1} of ${vis.length} · times updated${w ? ` · ${w} warning${w > 1 ? 's' : ''}` : ''}`;
        }, (it2, d) => { const [x] = d.timeline.splice(from, 1); d.timeline.splice(to, 0, x); });
        if (opts && opts.focusGrip) {
            // the list can re-render again right after (sync status), so focus is restored now and once more later
            const refocus = () => {
                const k = active().days[dayIdx()].timeline.findIndex(x => String(x.rowid) === id);
                const g = document.querySelector(`#itineraryTimelineScrollContainer .v6-stop[data-i="${k}"] [data-act="grip"]`);
                if (g && document.activeElement !== g) try { g.focus({ preventScroll: false }); } catch (_) { g.focus(); }
            };
            refocus(); setTimeout(refocus, 60); setTimeout(refocus, 400);
        }
        return true;
    }

    // ════════════════════════════════════════════════════════════════════
    //  Generic V6 sheet
    // ════════════════════════════════════════════════════════════════════
    let sheetOnClose = null, sheetOpener = null;
    function openSheet(title, html, onBind, onClose) {
        // UX-F-23 (batch 46): remember the opener by what it is, not by node (the agenda may re-render while the sheet is open)
        if (!$('v6ItSheet').classList.contains('is-open')) sheetOpener = focusLoc(document.activeElement);
        $('v6ItTitle').textContent = title;
        $('v6ItBody').innerHTML = html;
        $('v6ItOverlay').classList.remove('hidden');
        requestAnimationFrame(() => $('v6ItSheet').classList.add('is-open'));
        if (has('_setFabsVisible')) _setFabsVisible(false);
        sheetOnClose = onClose || null;
        if (onBind) onBind($('v6ItBody'));
        setTimeout(() => { const f = $('v6ItBody').querySelector('[autofocus]'); if (f) f.focus(); }, 300);
    }
    function closeSheet() {
        $('v6ItSheet').classList.remove('is-open');
        $('v6ItOverlay').classList.add('hidden');
        const inItin = (function () { try { return activeTabID === 'itinerary'; } catch (_) { return true; } })();
        if (has('_setFabsVisible') && !inItin) setTimeout(() => _setFabsVisible(true), 200);
        if (sheetOnClose) { const f = sheetOnClose; sheetOnClose = null; f(); }
        // UX-F-23 (batch 46): back_v6.js returns focus to the opener node; if that node was replaced by a re-render
        // (Done, Move, a time edit…), focus the same control in the new agenda instead of leaving it on <body>.
        const loc = sheetOpener; sheetOpener = null;
        if (loc) setTimeout(() => { const a = document.activeElement; if ($('v6ItSheet').classList.contains('is-open')) return; if (!a || a === document.body || !a.isConnected || $('v6ItSheet').contains(a)) focusFromLoc(loc); }, 140);
    }

    // ════════════════════════════════════════════════════════════════════
    //  Stop sheet (all actions for one stop) — 2, 4, 9
    // ════════════════════════════════════════════════════════════════════
    const toHHMM = m => m == null ? '' : `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.round(m) % 60).padStart(2, '0')}`;
    const fromHHMM = v => { const m = String(v || '').match(/^(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : null; };
    function openStop(i) {
        const it = active(); const di = dayIdx(); const day = it && it.days[di]; const x = day && day.timeline[i]; if (!x) return;
        const h = hydrate(x);
        const p = price(h);
        const otherDays = it.days.map((d, k) => ({ d, k })).filter(o => o.k !== di && !o.d.isSuggested);
        const dur = x.sch_end - x.sch_start;
        const durOpts = [15, 20, 30, 45, 60, 75, 90, 105, 120, 150, 180, 240, 300].concat(dur).filter((v, k, a) => a.indexOf(v) === k).sort((a, b) => a - b);
        // UX-F-07 (batch 43, 23 Dec 2026): the stop sheet opens short. Before: ~18 rows (4 quick actions, 3 time rows,
        // 6 booking/note/price rows, up to 5 "Change" rows) in an 88vh sheet. Now: the 4 quick actions, then one-line
        // disclosure rows "Time", "Booking and notes" and "Change" with a summary each, a "Move up / Move down /
        // Move to day…" row (UX-F-06) and "Remove from trip" last, separated — 7 rows when it opens. Booked stops open
        // "Booking and notes"; visited stops have no Time row (nothing to change). Sections stay as you left them.
        const T = day.timeline, n = T.length;
        const canUp = !x.isDone && i > 0 && !T[i - 1].isDone, canDown = !x.isDone && i < n - 1;
        const bookSum = bookSumOf(x);
        const openSec = k => stopSecOpen[k] != null ? stopSecOpen[k] : (k === 'book' && x._bookedTime != null);
        const disc = (k, ico, title, sum, body) => `<div class="v6-st-sec" data-sec="${k}">
            <button type="button" class="v6-row v6-st-disc" aria-expanded="${openSec(k)}" aria-controls="v6StSec-${k}"><i class="fa-solid ${ico} v6-row-ico" aria-hidden="true"></i><span class="v6-row-main"><span class="v6-row-title">${title}</span><span class="v6-row-sub" data-sum="${k}">${sum}</span></span><i class="fa-solid fa-chevron-down v6-row-ico v6-st-chev" aria-hidden="true"></i></button>
            <div class="v6-st-panel" id="v6StSec-${k}"${openSec(k) ? '' : ' hidden'}>${body}</div></div>`;
        const html = `
          <div data-warn>${warnBlock(x, di, i)}</div>
          <div class="v6-st-head"><div class="v6-row-sub" data-headsub>${esc(String(h.category || '').split(',')[0])} · Day ${di + 1} · ${fmtT(x.sch_start)}–${fmtT(x.sch_end)}</div>
            ${stripReason(x._reason) ? `<div class="v6-stop-why">${esc(stripReason(x._reason))}</div>` : ''}</div>
          <div class="v6-st-quick">
            <button data-a="dir"><i class="fa-solid fa-diamond-turn-right" aria-hidden="true"></i><span>Open in Maps</span></button><!-- UX-B-05 (batch 15, 21 Dec 2026): was "Directions"; opens Google Maps like the map card -->

            <button data-a="done"><i class="fa-solid ${x.isDone ? 'fa-rotate-left' : 'fa-check'}"></i><span>${x.isDone ? 'Not visited' : 'Visited'}</span></button>
            <button data-a="star" aria-pressed="${isStar(h)}"><i class="fa-${isStar(h) ? 'solid' : 'regular'} fa-star"></i><span>${isStar(h) ? 'Starred' : 'Star'}</span></button>
            <button data-a="details"><i class="fa-solid fa-circle-info"></i><span>Details</span></button>
          </div>
          <div class="v6-grp">
          ${x.isDone ? '' : disc('time', 'fa-clock', 'Time', timeSum(x), `
            <label class="v6-row"><span class="v6-row-main"><span class="v6-row-title">Starts</span><span class="v6-row-sub" data-kept role="status">${isFixed(x) ? 'Time is kept' : ''}</span></span><input type="time" class="v6-input v6-input-time" data-f="start" value="${toHHMM(x.sch_start)}" step="300"></label>
            <label class="v6-row"><span class="v6-row-main"><span class="v6-row-title">Time there</span></span><select class="v6-input" data-f="dur">${durOpts.map(v => `<option value="${v}"${v === dur ? ' selected' : ''}>${durTxt(v)}</option>`).join('')}</select></label>
            <div class="v6-row"><span class="v6-row-main"><span class="v6-row-title">Keep this time</span><span class="v6-row-sub">Reordering and moving unfinished stops won't change it</span></span>
              <button class="v6-switch" data-f="pin" aria-pressed="${isFixed(x)}" aria-label="Keep this time" ${x._bookedTime != null ? 'disabled' : ''}><span></span></button></div>`)}
          ${disc('book', 'fa-ticket', 'Booking and notes', esc(bookSum), `
            <label class="v6-row"><span class="v6-row-main"><span class="v6-row-title">Booked for</span><span class="v6-row-sub">Sets a fixed time</span></span><input type="time" class="v6-input v6-input-time" data-f="booked" value="${toHHMM(x._bookedTime)}" step="300"></label>
            <label class="v6-row v6-row-stack"><span class="v6-row-title">Confirmation code</span><input class="v6-input" data-f="code" maxlength="60" value="${esc(x._ticketCode || '')}" placeholder="Optional" autocomplete="off"></label>
            <label class="v6-row v6-row-stack"><span class="v6-row-title">Ticket link</span><input class="v6-input" data-f="url" type="url" maxlength="500" value="${esc(x._ticketUrl || '')}" placeholder="https://…"></label>
            ${x._ticketUrl ? `<a class="v6-row" href="${esc(x._ticketUrl)}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-ticket v6-row-ico"></i><span class="v6-row-main"><span class="v6-row-title">Open ticket</span></span><i class="fa-solid fa-arrow-up-right-from-square v6-row-ico"></i></a>` : ''}
            <label class="v6-row v6-row-stack"><span class="v6-row-title">Note</span><textarea class="v6-input" data-f="note" rows="2" maxlength="500" placeholder="Optional">${esc(x._note || '')}</textarea></label>
            <label class="v6-row"><span class="v6-row-main"><span class="v6-row-title">Price per person</span><span class="v6-row-sub">${p && !p.own ? (p.free ? 'Free according to your notes' : `≈ ${money(p.amt, p.cur)} from your notes`) : 'Used for the day estimate'}</span></span><input class="v6-input v6-input-num" data-f="price" inputmode="decimal" value="${x._price != null ? x._price : ''}" placeholder="${p && !p.own ? Math.round(p.amt) : '0'}"></label>`)}
          ${x.isDone ? '' : `<div class="v6-row v6-st-order" role="group" aria-label="Order"><span class="v6-row-sub" data-pos>Stop ${i + 1} of ${n}</span>
              <button type="button" class="v6-btn v6-btn-ghost" data-a="up"${canUp ? '' : ' disabled'}><i class="fa-solid fa-arrow-up" aria-hidden="true"></i> Move up</button>
              <button type="button" class="v6-btn v6-btn-ghost" data-a="down"${canDown ? '' : ' disabled'}><i class="fa-solid fa-arrow-down" aria-hidden="true"></i> Move down</button>
              ${otherDays.length ? '<button type="button" class="v6-btn v6-btn-ghost" data-a="today">Move to day…</button>' : ''}</div>`}
          ${x.isDone ? '' : disc('change', 'fa-shuffle', 'Change', ['Swap', otherDays.length ? 'move to another day' : '', x.isSkipped ? 'put back' : 'skip'].filter(Boolean).join(', '), `
            <button class="v6-row" data-a="swap"><i class="fa-solid fa-shuffle v6-row-ico"></i><span class="v6-row-main"><span class="v6-row-title">Swap for something similar</span><span class="v6-row-sub">Nearby, open at this time</span></span><i class="fa-solid fa-chevron-right v6-row-ico"></i></button>
            <div id="v6SwapList"></div>
            ${otherDays.length ? `<div class="v6-row v6-row-stack"><span class="v6-row-title" id="v6StMoveLbl">Move to another day</span><div class="v6-fchips" role="group" aria-labelledby="v6StMoveLbl">${otherDays.map(o => `<button class="v6-fchip" data-move="${o.k}">Day ${o.k + 1} · ${fmtD(o.d.date, { weekday: 'short', day: 'numeric' })}</button>`).join('')}</div></div>` : ''}
            ${x.isSkipped ? `<button class="v6-row" data-a="skip"><i class="fa-solid fa-rotate-left v6-row-ico"></i><span class="v6-row-main"><span class="v6-row-title">Put back in the plan</span></span></button>` : `<button class="v6-row" data-a="skip"><i class="fa-solid fa-forward v6-row-ico"></i><span class="v6-row-main"><span class="v6-row-title">Skip</span><span class="v6-row-sub">Stays on the list, greyed out. It won't be moved to another day.</span></span></button>`}`)}
          </div>
          <div class="v6-grp v6-st-danger"><button class="v6-row v6-danger" data-a="remove"><i class="fa-solid fa-trash v6-row-ico"></i><span class="v6-row-main"><span class="v6-row-title">Remove from trip</span></span></button></div>`;
        const id = String(x.rowid);
        const cur = () => { const d = active().days[dayIdx()]; const k = d.timeline.findIndex(y => String(y.rowid) === id); return { d, k, x: d.timeline[k] }; };
        openSheet(h.spot_name, html, body => {
            body.querySelectorAll('[data-a]').forEach(b => { if (!b.closest('[data-warn]')) b.onclick = () => stopAction(b.dataset.a, cur); });
            // UX-F-25 (batch 46): the warning block is re-drawn in place, so its Fix / Add booking buttons are delegated
            body.querySelector('[data-warn]').onclick = e => { const b = e.target.closest('button[data-a]'); if (b) stopAction(b.dataset.a, cur); };
            body.querySelectorAll('.v6-st-disc').forEach(b => b.onclick = () => { const k = b.closest('[data-sec]').dataset.sec; toggleSec(body, k); });
            body.querySelectorAll('[data-move]').forEach(b => b.onclick = () => moveToDay(cur, +b.dataset.move));
            const f = n => body.querySelector(`[data-f="${n}"]`);
            if (f('start')) f('start').onchange = e => { const v = fromHHMM(e.target.value); if (v == null) return; setTime(cur, v, null); };
            if (f('dur')) f('dur').onchange = e => setTime(cur, null, +e.target.value);
            if (f('pin')) f('pin').onclick = e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', String(on)); setPin(cur, on); };
            if (f('booked')) f('booked').onchange = e => setBooked(cur, fromHHMM(e.target.value));
            const saveField = (k, conv) => e => { const c = cur(); if (!c.x) return; const v = conv ? conv(e.target.value) : e.target.value.trim(); if (v === '' || v == null) delete c.x[k]; else c.x[k] = v; saveAndSync(active()); render(); updateStopSheet(cur); toast('Saved on this phone'); };   // UX-F-15 (batch 12): was "Saved"
            f('code').onchange = saveField('_ticketCode');
            f('url').onchange = e => { const v = e.target.value.trim(); if (v && !/^https?:\/\//i.test(v)) { e.target.value = 'https://' + v; } saveField('_ticketUrl')(e); };
            f('note').onchange = saveField('_note');
            f('price').onchange = e => {
                const c = cur(); if (!c.x) return;
                const fromText = price(Object.assign({}, hydrate(c.x), { _price: null }));
                let home = null; try { home = _homeCurrency; } catch (_) {}
                c.x._priceCur = (fromText && fromText.cur) || dayCost(c.d).cur || home || 'EUR';
                saveField('_price', v => { const n = parseFloat(String(v).replace(',', '.')); return isNaN(n) ? null : Math.max(0, n); })(e);
            };
        });
    }
    function stopAction(a, cur) {
        const c = cur(); if (!c.x) return closeSheet();
        const h = hydrate(c.x);
        if (a === 'dir') {
            const btn = document.createElement('button'); btn.setAttribute('data-row-id', c.x.rowid);
            if (has('handleAdaptiveDirectionClick')) handleAdaptiveDirectionClick(btn, { stopPropagation() {}, preventDefault() {} });
            return;
        }
        if (a === 'details') { closeSheet(); if (has('openSpotTrayFromItinerary')) openSpotTrayFromItinerary(h); return; }
        if (a === 'done') { closeSheet(); return toggleDone(c.k); }
        if (a === 'star') { closeSheet(); if (has('toggleItinerarySpotStar')) toggleItinerarySpotStar(dayIdx(), c.k); toast(isStar(h) ? 'Unstarred' : 'Starred'); return; }
        if (a === 'swap') return showSwaps(cur);
        if (a === 'fix') { const fx = fixFor(active(), dayIdx(), c.k); if (fx) fx.run(); return; }   // UX-F-25 (batch 46)
        if (a === 'addbook') { const body = $('v6ItBody'); toggleSec(body, 'book', true); const f = body.querySelector('[data-f="booked"]'); if (f) { f.scrollIntoView({ block: 'nearest' }); f.focus(); } return; }
        // UX-F-06 (batch 43): non-drag reorder from the sheet; the sheet stays open and updates in place
        if (a === 'up' || a === 'down') { if (moveStop(c.k, c.k + (a === 'up' ? -1 : 1))) updateStopSheet(cur, a); return; }
        if (a === 'today') { const body = $('v6ItBody'); toggleSec(body, 'change', true); const chip = body.querySelector('[data-move]'); if (chip) { chip.scrollIntoView({ block: 'nearest' }); chip.focus(); } return; }
        if (a === 'skip') { closeSheet(); const was = !!c.x.isSkipped; return mutate(was ? `${h.spot_name} back in the plan` : `Skipped ${h.spot_name}`, (it, d) => { d.timeline[c.k].isSkipped = !was; }); }
        if (a === 'remove') { closeSheet(); return mutate(`Removed ${h.spot_name}`, (it, d) => { d.timeline.splice(c.k, 1); }); }
    }
    function setTime(cur, start, dur) {
        const c = cur(); if (!c.x) return;
        const name = hydrate(c.x).spot_name;
        mutate(() => `${name} · ${fmtT(c.x.sch_start)}–${fmtT(c.x.sch_end)}${c.x._warn ? ' · ' + c.x._warn : ''}`, (it, d) => {
            const x = d.timeline[c.k];
            const len = dur != null ? dur : x.sch_end - x.sch_start;
            if (start != null) { x.sch_start = start; x._pinned = true; x.isAnchored = true; }
            x.sch_end = x.sch_start + len; x.logicDur = len;
            // keep the list in time order for fixed stops
            if (start != null) { d.timeline.splice(c.k, 1); let k = d.timeline.findIndex(y => y.sch_start > x.sch_start); if (k < 0) k = d.timeline.length; d.timeline.splice(k, 0, x); }
        });
        refreshSheet(cur);
    }
    function setPin(cur, on) {
        const c = cur(); if (!c.x) return;
        // UX-F-17 (batch 46, 24 Dec 2026): pin goes through the shared undo service. Before: a plain toast "Time kept
        // at 10:30" with no way back but finding the switch again. Now: the in-sheet "Time is kept" status (role=status)
        // still changes at once, and the snackbar "Louvre: time kept at 10:30" has Undo (9 s, also in Recent changes).
        const it = active(), before = snap(it), name = hydrate(c.x).spot_name, at = fmtT(c.x.sch_start);
        c.x._pinned = on; c.x.isAnchored = on || c.x._bookedTime != null;
        saveAndSync(it); render(); updateStopSheet(cur);
        snack(on ? `${name}: time kept at ${at}` : `${name}: time can move again`, 'Undo', () => { restore(it, before, 'Undone'); updateStopSheet(cur); }, 9000);
    }
    function setBooked(cur, t) {
        const c = cur(); if (!c.x) return;
        // UX-F-17 (batch 46): clearing a booked time also drops the pin and the anchor; Undo brings back all three.
        // Before: toast "Booking time cleared", no Undo.
        if (t == null) { const it = active(), before = snap(it), name = hydrate(c.x).spot_name; delete c.x._bookedTime; c.x._pinned = false; c.x.isAnchored = false; saveAndSync(it); render(); refreshSheet(cur);
            snack(`Booking time cleared · ${name}`, 'Undo', () => { restore(it, before, 'Undone'); updateStopSheet(cur); }, 9000); return; }
        c.x._bookedTime = t;
        setTime(cur, t, null);
    }
    // UX-F-07 (batch 43, 23 Dec 2026): a time / booking / order edit updates the open sheet IN PLACE.
    // Before: every Starts / Time there / Booked change ran openStop() again, rebuilding the whole body, so the
    // field lost focus and the scroll position reset. Now: only the changed text is patched (header times, the Time
    // summary, the "Time is kept" note, the pin switch, the warning, the position and Move up/down), focus and
    // scroll stay where they were. "Time is kept" is said beside Starts when a new start time pins the stop.
    let stopSecOpen = {};
    function bookSumOf(x) { return [x._bookedTime != null ? `Booked ${fmtT(x._bookedTime)}` : '', x._ticketCode ? 'code saved' : '', x._ticketUrl ? 'ticket link' : '', x._note ? 'note' : '', x._price != null ? 'price' : ''].filter(Boolean).join(' · ') || 'Add a booking time, code, ticket, note or price'; }
    function timeSum(x) { return `${fmtT(x.sch_start)}–${fmtT(x.sch_end)} · ${durTxt(x.sch_end - x.sch_start)}${isFixed(x) ? ' · time kept' : ''}`; }
    function toggleSec(body, k, force) {
        const sec = body && body.querySelector(`[data-sec="${k}"]`); if (!sec) return;
        const b = sec.querySelector('.v6-st-disc'), pnl = sec.querySelector('.v6-st-panel');
        const on = force != null ? force : b.getAttribute('aria-expanded') !== 'true';
        b.setAttribute('aria-expanded', String(on)); pnl.hidden = !on; stopSecOpen[k] = on;
    }
    function updateStopSheet(cur) {
        const sh = $('v6ItSheet'), body = $('v6ItBody'); if (!sh || !sh.classList.contains('is-open') || !body) return;
        const c = cur(); if (!c.x) return closeSheet();
        const x = c.x, T = c.d.timeline, n = T.length, h = hydrate(x);
        const q = sel => body.querySelector(sel);
        const hs = q('[data-headsub]'); if (hs) hs.textContent = `${String(h.category || '').split(',')[0]} · Day ${dayIdx() + 1} · ${fmtT(x.sch_start)}–${fmtT(x.sch_end)}`;
        const ts = q('[data-sum="time"]'); if (ts) ts.textContent = timeSum(x);
        const bs = q('[data-sum="book"]'); if (bs) bs.textContent = bookSumOf(x);
        const kept = q('[data-kept]'); if (kept) kept.textContent = isFixed(x) ? 'Time is kept' : '';
        const pin = q('[data-f="pin"]'); if (pin) { pin.setAttribute('aria-pressed', String(isFixed(x))); pin.disabled = x._bookedTime != null; }
        const st = q('[data-f="start"]'); if (st && document.activeElement !== st) st.value = toHHMM(x.sch_start);
        const bk = q('[data-f="booked"]'); if (bk && document.activeElement !== bk) bk.value = toHHMM(x._bookedTime);
        const w = q('[data-warn]');
        if (w) { const hadF = w.contains(document.activeElement); w.innerHTML = warnBlock(x, dayIdx(), c.k);   // UX-F-25 (batch 46)
            if (hadF) { const nf = w.querySelector('button, a') || hs; if (nf) { if (nf === hs) hs.setAttribute('tabindex', '-1'); try { nf.focus({ preventScroll: true }); } catch (_) {} } } }
        const ps = q('[data-pos]'); if (ps) ps.textContent = `Stop ${c.k + 1} of ${n}`;
        const up = q('[data-a="up"]'), dn = q('[data-a="down"]');
        const wasFocus = document.activeElement;
        if (up) up.disabled = !(c.k > 0 && !T[c.k - 1].isDone);
        if (dn) dn.disabled = !(c.k < n - 1);
        // focus never falls out of the sheet when a Move button becomes disabled at the top/bottom
        if (wasFocus && wasFocus.disabled) { const other = wasFocus === up ? dn : up; const tgt = other && !other.disabled ? other : sh.querySelector('.v6-sheet-close'); if (tgt) tgt.focus(); }
    }
    function refreshSheet(cur) { updateStopSheet(cur); }
    function moveToDay(cur, k) {
        const c = cur(); if (!c.x) return;
        const it = active(); const target = it.days[k]; const name = hydrate(c.x).spot_name;
        closeSheet();
        const before = snap(it);
        const startA = firstStart(c.d, it), startB = firstStart(target, it);
        const [x] = c.d.timeline.splice(c.k, 1);
        x._pinned = false; x.isAnchored = x._bookedTime != null;
        const pos = bestSlot(it, target, x);
        target.timeline.splice(pos, 0, x);
        retime(it, c.d, startA); retime(it, target, startB);
        saveAndSync(it); render();
        snack(`${name} moved to Day ${k + 1} · ${fmtT(x.sch_start)}`, 'Undo', () => restore(it, before, 'Undone'));
    }

    // ── 3. best insertion slot (fewest extra minutes, fewest warnings) ──────
    function bestSlot(it, day, x) {
        const T = day.timeline;
        const firstOpen = Math.max(0, T.reduce((a, y, i) => (y.isDone ? i + 1 : a), 0));
        const start = firstStart(day, it);
        let best = T.length, bestSc = Infinity;
        for (let k = firstOpen; k <= T.length; k++) {
            const trial = { date: day.date, timeline: JSON.parse(JSON.stringify(T)) };
            trial.timeline.splice(k, 0, JSON.parse(JSON.stringify(x)));
            retime(it, trial, start);
            const w = trial.timeline.filter(y => y._warn).length;
            const end = trial.timeline.length ? trial.timeline[trial.timeline.length - 1].sch_end : 0;
            const travel = trial.timeline.reduce((a, y) => a + (y._travelMin || 0), 0);
            const sc = w * 1000 + travel * 2 + end * 0.2;
            if (sc < bestSc) { bestSc = sc; best = k; }
        }
        return best;
    }
    function newItemFrom(s, it) {
        const info = P() ? P().catInfo(s.category) : { dur: [60, 90] };
        const relaxed = it.config && it.config.pacing === 'relaxed';
        const dur = (info.dur && info.dur[relaxed ? 1 : 0]) || 60;
        const c = coords(s);
        return Object.assign({}, s, { sch_start: (it.config && it.config.start) ?? 540, sch_end: ((it.config && it.config.start) ?? 540) + dur, logicDur: dur,
            isDone: false, isAnchored: false, _lat: c && c.lat, _lng: c && c.lon, _reason: 'Added by you', _planner: 'v6' });
    }

    // ════════════════════════════════════════════════════════════════════
    //  3. Add a stop
    // ════════════════════════════════════════════════════════════════════
    function usedMap(it) { const m = new Map(); it.days.forEach((d, k) => (d.timeline || []).forEach(x => m.set(String(x.rowid), k))); return m; }
    function dayCentre(it, day) {
        const pts = (day.timeline || []).map(x => coords(hydrate(x))).filter(Boolean);
        if (pts.length) return { lat: pts.reduce((a, p) => a + p.lat, 0) / pts.length, lon: pts.reduce((a, p) => a + p.lon, 0) / pts.length };
        const b = it.config && it.config.base; return b && b.lat != null ? { lat: b.lat, lon: b.lon } : null;
    }
    function openAddStop(target) {
        const it = target ? target.it : active(); if (!it) return;
        const di = target ? target.di : dayIdx();
        const day = it.days[di];
        const used = usedMap(it);
        const centre = dayCentre(it, day);
        const pool = spots().filter(s => s.city === it.city).map(s => {
            const c = coords(s);
            const d = centre && c && P() ? P().km(centre, c) : null;
            let open = '';
            if (P()) { const hr = P().hoursFor(s, P().catInfo(s.category), day.date); if (hr.real) open = hr.ranges.length ? `Open ${hr.ranges.map(r => fmtT(r[0]) + '–' + fmtT(r[1] % 1440)).join(', ')}` : `Closed ${fmtD(day.date, { weekday: 'long' })}`; }
            return { s, d, open, closed: /^Closed/.test(open), inDay: used.has(String(s.rowid)) ? used.get(String(s.rowid)) : null };
        }).sort((a, b) => (a.inDay != null) - (b.inDay != null) || (a.d ?? 9999) - (b.d ?? 9999));
        const rows = arr => arr.slice(0, 60).map(o => `<button class="v6-row v6-add-row${o.inDay != null ? ' is-disabled' : ''}" data-id="${esc(o.s.rowid)}" ${o.inDay != null ? 'aria-disabled="true"' : ''}>
              <span class="v6-row-main"><span class="v6-row-title">${esc(o.s.spot_name)}</span>
              <span class="v6-row-sub">${esc(String(o.s.category || '').split(',')[0])}${o.d != null ? ' · ' + s2gFmtDistance(o.d * 1000) : ''}${o.inDay != null ? ` · already on Day ${o.inDay + 1}` : o.open ? ' · ' + esc(o.open) : ''}</span></span>
              ${o.inDay != null ? '' : `<i class="fa-solid ${o.closed ? 'fa-moon v6-row-ico' : 'fa-plus v6-row-ico v6-add-plus'}"></i>`}</button>`).join('') || '<div class="v6-empty">No saved spots match.</div>';
        openSheet(`Add to Day ${di + 1} · ${fmtD(day.date, { weekday: 'short', day: 'numeric' })}`, `
            <div class="v6-fsearch"><i class="fa-solid fa-magnifying-glass"></i><input class="v6-input" id="v6AddQ" type="search" placeholder="Search your saved spots" autocomplete="off" autofocus aria-label="Search your saved spots"></div>
            <div class="v6-fhint">Sorted by distance from this day's stops. It goes where it fits best — you can move it after.</div>
            <div class="v6-grp v6-add-list" id="v6AddList">${rows(pool)}</div>`, body => {
            const q = $('v6AddQ');
            q.oninput = () => {
                const t = q.value.trim().toLowerCase();
                $('v6AddList').innerHTML = rows(t ? pool.filter(o => (o.s.spot_name + ' ' + o.s.category + ' ' + (o.s.search_keywords || '')).toLowerCase().includes(t)) : pool);
            };
            body.addEventListener('click', e => {
                const r = e.target.closest('.v6-add-row'); if (!r || r.classList.contains('is-disabled')) return;
                const s = spots().find(y => String(y.rowid) === r.dataset.id); if (!s) return;
                addToDay(it, di, s);
            });
        });
    }
    function addToDay(it, di, s, fromMap) {
        const day = it.days[di];
        const before = snap(it);
        const start = firstStart(day, it);
        const x = newItemFrom(s, it);
        const k = bestSlot(it, day, x);
        day.timeline.splice(k, 0, x);
        retime(it, day, start);
        saveAndSync(it);
        closeSheet();
        if (!fromMap) { activeItineraryDayTracker = di; render(); }
        snack(`${s.spot_name} added to Day ${di + 1} at ${fmtT(x.sch_start)}${x._warn ? ' · ' + x._warn : ''}`, 'Undo', () => {
            it.days = JSON.parse(before); saveAndSync(it); if (!fromMap) render(); toast('Undone');
        });
    }

    // From the map card: pick a trip + day
    function addFromMap() {
        const rowid = $('trayActionBtn') && $('trayActionBtn').getAttribute('data-row-id');
        const s = spots().find(y => String(y.rowid) === String(rowid)); if (!s) return;
        const list = itins().map(it => ({ it, ti: tripInfo(it) })).filter(o => o.ti.status !== 'past' && o.it.city === s.city);
        // UX-F-34 (batch 22, 21 Dec 2026): no dead end. Before: v6Alert "No trip for this city yet / Create a trip for
        // Paris in the Itinerary tab first." Now: "New trip in Paris" opens the trip form with the city set, and after
        // building it offers to add this spot if the plan left it out.
        if (!list.length) {
            const go = () => {
                if (has('dismissMapDetailTrayHUDCard')) dismissMapDetailTrayHUDCard();
                if (has('openItineraryCreationDrawerForm')) openItineraryCreationDrawerForm({ city: s.city, keepSpot: String(s.rowid) });
            };
            if (has('v6Confirm')) v6Confirm({ title: `No trip for ${s.city} yet`, body: `Start a trip for ${s.city} and plan ${s.spot_name} into it.`, action: `New trip in ${s.city}`, cancel: 'Not now' }).then(ok => { if (ok) go(); });
            else go();
            return;
        }
        if (has('dismissMapDetailTrayHUDCard')) dismissMapDetailTrayHUDCard();
        const t0 = today();
        openSheet(`Add ${s.spot_name}`, list.map(({ it, ti }) => {
            const u = usedMap(it).get(String(s.rowid));
            // UX-F-34: a spot already in the trip gets one status line instead of a wall of disabled day chips,
            // and a running trip offers only today and later days.
            if (u != null) return `<div class="v6-gl">${esc(it.title)} · ${fmtRange(ti.first, ti.last)}</div><div class="v6-fhint" role="status"><i class="fa-solid fa-check" aria-hidden="true"></i> Already on Day ${u + 1} · ${fmtD(it.days[u].date, { weekday: 'short', day: 'numeric' })}</div>`;
            const chips = it.days.map((d, k) => d.isSuggested || (d.date && d.date < t0) ? '' :
                `<button class="v6-fchip" data-it="${esc(it.id)}" data-d="${k}">Day ${k + 1} · ${fmtD(d.date, { weekday: 'short', day: 'numeric' })}</button>`).join('');
            return `<div class="v6-gl">${esc(it.title)} · ${fmtRange(ti.first, ti.last)}</div><div class="v6-fchips">${chips || '<span class="v6-fhint">No days left in this trip.</span>'}</div>`;
        }).join(''), body => body.addEventListener('click', e => {
            const b = e.target.closest('[data-it]'); if (!b || b.disabled) return;
            const it = itins().find(i => i.id === b.dataset.it);
            addToDay(it, +b.dataset.d, s, true);
        }));
    }

    // UX-F-34 (batch 22): after "New trip in <city>" from the map, offer the spot if the planner left it out.
    window.v6ItinOfferSpot = function (itId, rowid) {
        const it = itins().find(i => i.id === itId); const s = spots().find(y => String(y.rowid) === String(rowid));
        if (!it || !s || s.city !== it.city || usedMap(it).has(String(rowid))) return;   // city changed in the form → no offer
        const di = it.days.findIndex(d => !d.isSuggested && (!d.date || d.date >= today()));
        if (di < 0) return;
        setTimeout(() => snack(`${s.spot_name} isn't in the plan yet`, `Add to Day ${di + 1}`, () => addToDay(it, di, s, false), 9000), 3800);
    };

    // ════════════════════════════════════════════════════════════════════
    //  4. Swap
    // ════════════════════════════════════════════════════════════════════
    const normName = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\b(the|le|la|les|l|de|des|du|eglise|church|avenue|rue|place)\b|[^a-z0-9]/g, '');
    const sameName = (a, b) => { const x = normName(a), y = normName(b); return x.length > 3 && y.length > 3 && (x.includes(y) || y.includes(x)); };
    function showSwaps(cur) {
        const c = cur(); if (!c.x) return;
        const it = active(); const h = hydrate(c.x);
        const me = coords(h); const used = usedMap(it);
        const info = P().catInfo(h.category);
        const myCats = String(h.category || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
        const dur = c.x.sch_end - c.x.sch_start;
        const opts = spots().filter(s => s.city === it.city && !used.has(String(s.rowid)) && String(s.rowid) !== String(c.x.rowid)).map(s => {
            const sc = coords(s); const d = me && sc ? P().km(me, sc) : null;
            const ci = P().catInfo(s.category);
            const cats = String(s.category || '').toLowerCase().split(',').map(t => t.trim());
            const similar = ci.key === info.key || cats.some(t => myCats.includes(t)) || (!!ci.meal === !!info.meal && info.meal);
            const hr = P().hoursFor(s, ci, c.d.date);
            const open = hr.ranges.some(r => c.x.sch_start >= r[0] && c.x.sch_start + dur <= r[1]);
            return { s, d, similar, open, real: hr.real };
        }).filter(o => o.similar && o.open && o.d != null && o.d <= 3 && !(o.d < 0.25 && sameName(o.s.spot_name, h.spot_name)))
          .sort((a, b) => a.d - b.d)
          .filter((o, k, arr) => arr.findIndex(q => sameName(q.s.spot_name, o.s.spot_name) && Math.abs(q.d - o.d) < 0.25) === k)
          .slice(0, 3);
        const box = $('v6SwapList'); if (!box) return;
        box.innerHTML = opts.length ? opts.map(o => `<button class="v6-row v6-swap-row" data-sw="${esc(o.s.rowid)}"><span class="v6-row-main"><span class="v6-row-title">${esc(o.s.spot_name)}</span>
            <span class="v6-row-sub">${esc(String(o.s.category || '').split(',')[0])} · ${s2gFmtDistance(o.d * 1000)} away · ${o.real ? 'open then' : 'hours not confirmed'}</span></span><span class="v6-swap-go">Swap</span></button>`).join('')
            : `<div class="v6-row"><span class="v6-row-sub">Nothing similar and open within 3 km. Try "Add a stop" to pick anything.</span></div>`;
        box.onclick = e => {
            const b = e.target.closest('[data-sw]'); if (!b) return;
            const s = spots().find(y => String(y.rowid) === b.dataset.sw);
            closeSheet();
            mutate(`Swapped for ${s.spot_name}`, (it2, d) => {
                const old = d.timeline[c.k];
                const n = newItemFrom(s, it2);
                n.sch_start = old.sch_start; n.sch_end = old.sch_end; n.logicDur = old.sch_end - old.sch_start; n._reason = `Swapped in for ${hydrate(old).spot_name}`; n._meal = old._meal;
                d.timeline[c.k] = n;
            });
        };
    }

    // ════════════════════════════════════════════════════════════════════
    //  6. Route in Google Maps
    // ════════════════════════════════════════════════════════════════════
    function routeInMaps() {
        const it = active(); const day = it && it.days[dayIdx()]; if (!day) return;
        const isToday = day.date === today();
        // today: what's left from now on (missed / overdue stops are left out)
        let stops = day.timeline.filter(x => !x.isDone && !x.isSkipped && (!isToday || x.sch_end > nowMin())).map(x => ({ x, c: coords(hydrate(x)) })).filter(o => o.c);
        if (!stops.length) { toast(isToday ? 'No stops left for the rest of today' : 'No stops with a location on this day'); return; }
        let origin = null;
        try { if (day.date === today() && gpsStatusCachedBool && userLat && userLon) origin = `${userLat},${userLon}`; } catch (_) {}
        const max = origin ? 10 : 11;
        const cut = stops.length > max;
        stops = stops.slice(0, max);
        const ll = o => `${o.c.lat.toFixed(6)},${o.c.lon.toFixed(6)}`;
        if (!origin) origin = ll(stops.shift());
        const dest = stops.length ? ll(stops.pop()) : origin;
        const way = stops.map(ll).join('|');
        const all = [origin].concat(stops.map(ll), dest);
        const walk = stops.length < 12 && day.timeline.every(x => x.isDone || x.isSkipped || !x._travelMode || x._travelMode === 'walk' || (x._travelMin || 0) <= 25);
        const url = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(dest)}${way ? '&waypoints=' + encodeURIComponent(way) : ''}${walk ? '&travelmode=walking' : ''}`;
        window.open(url, '_blank', 'noopener');
        if (cut) toast(`Opened the next ${max} stops — Maps allows up to ${max}`);
    }

    // ════════════════════════════════════════════════════════════════════
    //  7. Calendar (.ics)
    // ════════════════════════════════════════════════════════════════════
    // UX-F-26/UX-F-38 (batch 22, 21 Dec 2026): what goes into shared text and calendar files.
    // opts.codes  → include booking codes and ticket links (default off; Print always includes them).
    // opts.alarms → 'key' (default: booked/fixed stops 30 min before + first stop of each day 60 min before),
    //               'all' (old behaviour: every open stop 30 min before) or 'none'.
    const hasCodes = it => realDays(it).some(d => (d.timeline || []).some(x => !x.isSkipped && (x._ticketCode || x._ticketUrl)));
    let shareCodesFor = null;     // trip id whose "Include booking codes" switch is on (this session only, never stored)
    let calAlarms = 'key';        // remembered for the session
    function icsText(it, only, opts) {
        opts = opts || {};
        const mode = opts.alarms || 'key';
        const e = s => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
        const dt = (ds, m) => `${ds.replace(/-/g, '')}T${String(Math.floor(m / 60) % 24).padStart(2, '0')}${String(m % 60).padStart(2, '0')}00`;
        const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
        const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Save2Go//Itinerary//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${e(it.title)}`];
        it.days.forEach(d => {
            if (d.isSuggested || !d.date || (only && d !== only)) return;
            const firstOpen = (d.timeline || []).find(x => !x.isSkipped && !x.isDone);
            (d.timeline || []).filter(x => !x.isSkipped).forEach(x => {
                const h = hydrate(x); const c = coords(h);
                const endDate = x.sch_end >= 1440 ? (function () { const o = dateObj(d.date); o.setDate(o.getDate() + 1); return `${o.getFullYear()}-${String(o.getMonth() + 1).padStart(2, '0')}-${String(o.getDate()).padStart(2, '0')}`; })() : d.date;
                const desc = [stripReason(x._reason), x._note, opts.codes && x._ticketCode ? 'Confirmation: ' + x._ticketCode : '', opts.codes ? x._ticketUrl : '', c ? `https://www.google.com/maps/search/?api=1&query=${c.lat},${c.lon}` : ''].filter(Boolean).join('\n');
                L.push('BEGIN:VEVENT', `UID:${it.id}-${d.date}-${x.rowid}@save2go`, `DTSTAMP:${stamp}`, `DTSTART:${dt(d.date, x.sch_start)}`, `DTEND:${dt(endDate, x.sch_end % 1440)}`,
                    `SUMMARY:${e(h.spot_name)}`, `LOCATION:${e(h.spot_name + (it.city ? ', ' + it.city : ''))}`);
                if (c) L.push(`GEO:${c.lat.toFixed(6)};${c.lon.toFixed(6)}`);
                if (desc) L.push(`DESCRIPTION:${e(desc)}`);
                // UX-F-38: before, every open stop got a 30 min alarm (9 stops = 9 notifications)
                const trig = x.isDone || mode === 'none' ? null : mode === 'all' ? '-PT30M'
                    : x === firstOpen ? '-PT60M' : (isFixed(x) || x._ticketCode) ? '-PT30M' : null;
                if (trig) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${e(h.spot_name)}`, `TRIGGER:${trig}`, 'END:VALARM');
                L.push('END:VEVENT');
            });
        });
        L.push('END:VCALENDAR');
        // fold long lines (RFC 5545: 75 octets)
        return L.map(l => { let o = ''; while (l.length > 73) { o += l.slice(0, 73) + '\r\n '; l = l.slice(73); } return o + l; }).join('\r\n');
    }
    const slug = s => String(s || 'trip').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'trip';
    function download(name, text, type) {
        const blob = new Blob([text], { type });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
        document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    }
    function addToCalendar(scope) {
        const it = active(); if (!it) return;
        const day = scope === 'day' ? it.days[dayIdx()] : null;
        const n = (day ? [day] : realDays(it)).reduce((a, d) => a + (d.timeline || []).length, 0);
        if (!n) { toast('Nothing to add yet'); return; }
        const ics = icsText(it, day, { codes: shareCodesFor === it.id, alarms: calAlarms });
        const r = (ics.match(/BEGIN:VALARM/g) || []).length;
        download(`${slug(it.title)}${day ? '-day-' + (dayIdx() + 1) : ''}.ics`, ics, 'text/calendar');
        // UX-F-38 (batch 22): the toast says how many reminders the file holds
        toast(`Calendar file with ${n} stop${n !== 1 ? 's' : ''} · ${r ? r + ' reminder' + (r !== 1 ? 's' : '') : 'no reminders'} — open it in your calendar app`, 4000);
    }

    // ════════════════════════════════════════════════════════════════════
    //  8. Share — text, read-only link, print
    // ════════════════════════════════════════════════════════════════════
    // UX-F-26 (batch 22, 21 Dec 2026): booking codes only when opts.codes is set. Before: always appended "(booking CODE)".
    function textSummary(it, opts) {
        opts = opts || {};
        const ti = tripInfo(it);
        let s = `${it.title} · ${it.city || ''} · ${fmtRange(ti.first, ti.last)}\n`;
        realDays(it).forEach(d => {
            s += `\n${fmtD(d.date, { weekday: 'long', day: 'numeric', month: 'long' })}\n`;
            (d.timeline || []).filter(x => !x.isSkipped).forEach(x => { s += `${fmtT(x.sch_start)}  ${hydrate(x).spot_name}${opts.codes && x._ticketCode ? ' (booking ' + x._ticketCode + ')' : ''}\n`; });
        });
        return s.trim();
    }
    const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
    async function packTrip(it) {
        const o = { v: 1, t: it.title, c: it.city, s: (it.config && it.config.start) ?? 540, e: (it.config && it.config.end) ?? 1260,
            d: realDays(it).map(d => [d.date, (d.timeline || []).filter(x => !x.isSkipped).map(x => { const h = hydrate(x), c = coords(h); return [String(x.rowid), h.spot_name, x.sch_start, x.sch_end, c ? +c.lat.toFixed(5) : null, c ? +c.lon.toFixed(5) : null, String(h.category || '').split(',')[0]]; })]) };
        const json = new TextEncoder().encode(JSON.stringify(o));
        if (window.CompressionStream) {
            const cs = new Blob([json]).stream().pipeThrough(new CompressionStream('deflate-raw'));
            return 'z' + b64u(await new Response(cs).arrayBuffer());
        }
        return 'j' + b64u(json);
    }
    async function unpackTrip(code) {
        const bytes = unb64u(code.slice(1));
        let txt;
        if (code[0] === 'z') { const ds = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')); txt = await new Response(ds).text(); }
        else txt = new TextDecoder().decode(bytes);
        const o = JSON.parse(txt);
        if (!o || o.v !== 1 || !Array.isArray(o.d)) throw new Error('bad trip');
        return o;
    }
    async function shareLink(it) {
        const code = await packTrip(it);
        return `${location.origin}${location.pathname}#trip=${code}`;
    }
    // UX-F-12 (batch 44, 24 Dec 2026): one tap from the trip header to the system share sheet. Before: ⋯ → "Share trip"
    // → custom sheet → a row → system sheet (three taps), and the custom sheet mixed sending with exporting.
    // Now: the header Share button builds the read-only link and calls navigator.share({title, text, url}) at once;
    // cancelling the system sheet is silent (AbortError); without Web Share the link is copied with a toast that says
    // what it includes. A trip with no stops says why there is nothing to share.
    async function shareNow() {
        const it = active(); if (!it) return;
        if (!realDays(it).some(d => (d.timeline || []).length)) { toast('Add a stop first · there is nothing to share yet'); return; }
        const ti = tripInfo(it);
        const url = await shareLink(it);
        const text = `${it.title} · ${it.city || ''} · ${fmtRange(ti.first, ti.last)}`;
        if (navigator.share) {
            try { await navigator.share({ title: it.title, text, url }); return; }
            catch (e) { if (e && e.name === 'AbortError') return; }   // cancelled → nothing to report
        }
        await copy(url);
        if (url.length > 6000) return longLinkSnack(it);   // UX-F-24 (batch 45)
        toast('Read-only link copied · times and places only, not your notes or booking codes', 4000);
    }
    // UX-F-24 (batch 45, 24 Dec 2026): a very long link gets a way out, not just a warning. Before: "Link copied — it's
    // long, so some apps may shorten it" (toast, no alternative). Now: an 8 s snackbar with "Send as text" (the same
    // times-and-places summary, no booking codes), so nothing depends on the chat app keeping a 6000+ character link.
    function longLinkSnack(it) {
        snack('Link copied. It\'s long, so some apps may cut it off.', 'Send as text', async () => {
            const t = textSummary(it, { codes: false });
            if (navigator.share) { try { await navigator.share({ title: it.title, text: t }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
            await copy(t); toast('Trip copied as text · paste it anywhere');
        }, 8000);
    }
    function openShare() {
        const it = active(); if (!it) return;
        // UX-F-26 (batch 22, 21 Dec 2026): each row says what leaves the phone; booking codes are out unless the
        // "Include booking codes" switch is on (shown only when the trip has codes; this trip, this session only).
        // Before: one footer hint, and "Send as text" and the calendar file always carried confirmation codes.
        // UX-F-38 (batch 22): a Reminders choice (default "Booked stops and first stop of each day").
        const withCodes = hasCodes(it);
        if (shareCodesFor && shareCodesFor !== it.id) shareCodesFor = null;
        const subs = () => {
            const on = shareCodesFor === it.id;
            return { text: on ? 'Times, places and booking codes' : 'Times and places only',
                cal: on ? 'Times, places, your notes and booking codes' : 'Times, places and your notes' };
        };
        const remRow = () => `<div class="v6-row v6-row-stack v6-share-rem"><span class="v6-row-title" id="v6ShareRemLbl">Calendar reminders</span>
              <div class="v6-seg" role="radiogroup" aria-labelledby="v6ShareRemLbl">${[['key', 'Booked + first'], ['all', 'Every stop'], ['none', 'None']].map(([v, l]) =>
                `<button class="v6-seg-btn${calAlarms === v ? ' is-on' : ''}" role="radio" aria-checked="${calAlarms === v}" data-rem="${v}">${l}</button>`).join('')}</div>
              <span class="v6-row-sub" id="v6ShareRemSub">${calAlarms === 'key' ? 'Booked stops 30 min before, first stop of each day 1 hour before' : calAlarms === 'all' ? 'Every stop, 30 min before' : 'No reminders'} · your calendar app shows them, not Save2Go</span></div>`;
        const s0 = subs();
        // UX-F-12 (batch 44): this is now the "Share and export" sheet (from ⋯). Sending (text, link) and exporting
        // (calendar file, print / PDF) are separate groups. "Print or save as PDF" stays: it is the only way to get a
        // PDF with notes and booking codes (a shared link or text carries neither). "Add trip to calendar" lives here
        // only (removed from Trip actions, so it appears once).
        // UX-F-16 (batch 59, 24 Dec 2026): Before: "Add trip to calendar" / "Add this day to calendar" / "Share or add to
        // calendar". Now: "Export to calendar" / "Export this day to calendar" / "Share or export to calendar" — "Add" is
        // kept for adding stops only (distinct verbs).
        openSheet('Share and export', `
          ${withCodes ? `<div class="v6-grp"><div class="v6-row"><span class="v6-row-main"><span class="v6-row-title" id="v6ShareCodesLbl">Include booking codes</span><span class="v6-row-sub">In the text and calendar file. Off by default so codes don't end up in group chats.</span></span>
              <button class="v6-switch" data-codes aria-pressed="${shareCodesFor === it.id}" aria-labelledby="v6ShareCodesLbl"><span></span></button></div></div>` : ''}
          <div class="v6-sheet-cap" id="v6ShareCap">Send</div>
          <div class="v6-grp">
            <button class="v6-row" data-s="text"><i class="fa-regular fa-message v6-row-ico"></i><span class="v6-row-main"><span class="v6-row-title">Send as text</span><span class="v6-row-sub" data-sub="text">${s0.text}</span></span></button>
            <button class="v6-row" data-s="link"><i class="fa-solid fa-link v6-row-ico"></i><span class="v6-row-main"><span class="v6-row-title">Share read-only link</span><span class="v6-row-sub">Times and places only · opens in Save2Go, no account needed</span></span></button>
          </div>
          <div class="v6-sheet-cap">Export</div>
          <div class="v6-grp">
            <button class="v6-row" data-s="print"><i class="fa-solid fa-print v6-row-ico"></i><span class="v6-row-main"><span class="v6-row-title">Print or save as PDF</span><span class="v6-row-sub">Everything, including notes and booking codes</span></span></button>
            <button class="v6-row" data-s="cal-trip"><i class="fa-regular fa-calendar-plus v6-row-ico"></i><span class="v6-row-main"><span class="v6-row-title">Export to calendar</span><span class="v6-row-sub" data-sub="cal">${s0.cal}</span></span></button>
            <button class="v6-row" data-s="cal-day"><i class="fa-regular fa-calendar v6-row-ico"></i><span class="v6-row-main"><span class="v6-row-title">Export this day to calendar</span></span></button>
            ${remRow()}
          </div>`, body => body.addEventListener('click', async e => {
            const sw = e.target.closest('[data-codes]');
            if (sw) {
                shareCodesFor = shareCodesFor === it.id ? null : it.id;
                sw.setAttribute('aria-pressed', String(shareCodesFor === it.id));
                const s1 = subs(); body.querySelectorAll('[data-sub]').forEach(el => { el.textContent = s1[el.dataset.sub]; });
                return;
            }
            const rb = e.target.closest('[data-rem]');
            if (rb) { calAlarms = rb.dataset.rem; const old = body.querySelector('.v6-share-rem'); if (old) { old.outerHTML = remRow(); const nb = body.querySelector(`[data-rem="${calAlarms}"]`); if (nb) nb.focus(); } return; }
            const b = e.target.closest('[data-s]'); if (!b) return;
            const k = b.dataset.s;
            if (k === 'text') { const t = textSummary(it, { codes: shareCodesFor === it.id }); closeSheet(); if (navigator.share) { try { await navigator.share({ title: it.title, text: t }); } catch (_) {} } else { await copy(t); toast('Trip copied — paste it anywhere'); } }
            if (k === 'link') {
                const url = await shareLink(it); closeSheet();
                if (navigator.share) { try { await navigator.share({ title: it.title, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }   // UX-F-12: cancel is silent
                await copy(url); if (url.length > 6000) longLinkSnack(it); else toast('Read-only link copied');   // UX-F-24 (batch 45)
            }
            if (k === 'print') { closeSheet(); printTrip(it); }
            if (k === 'cal-trip') { closeSheet(); addToCalendar('trip'); }
            if (k === 'cal-day') { closeSheet(); addToCalendar('day'); }
        }));
    }
    async function copy(t) { try { await navigator.clipboard.writeText(t); } catch (_) { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (_) {} ta.remove(); } }
    function printTrip(it) {
        const ti = tripInfo(it);
        const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(it.title)}</title><style>
            body{font:13px/1.45 -apple-system,Segoe UI,Roboto,sans-serif;color:#111;margin:28px}h1{font-size:20px;margin:0 0 4px}.sub{color:#555;margin-bottom:18px}
            h2{font-size:15px;margin:20px 0 6px;border-bottom:1px solid #ddd;padding-bottom:4px}table{width:100%;border-collapse:collapse}td{padding:5px 6px;vertical-align:top;border-bottom:1px solid #eee}
            td.t{width:90px;white-space:nowrap;color:#333;font-variant-numeric:tabular-nums}.n{font-weight:600}.m{color:#666;font-size:12px}@page{margin:14mm}</style></head><body>
            <h1>${esc(it.title)}</h1><div class="sub">${esc(it.city || '')} · ${fmtRange(ti.first, ti.last)}${it.config && it.config.base && it.config.base.source !== 'centre' ? ' · staying at ' + esc(it.config.base.label) : ''}</div>
            ${realDays(it).map((d, k) => `<h2>Day ${k + 1} · ${fmtD(d.date, { weekday: 'long', day: 'numeric', month: 'long' })}</h2><table>${(d.timeline || []).map(x => { const h = hydrate(x); return `<tr><td class="t">${fmtT(x.sch_start)}–${fmtT(x.sch_end)}</td><td><div class="n">${esc(h.spot_name)}</div><div class="m">${esc([String(h.category || '').split(',')[0], stripReason(x._reason), x._ticketCode ? 'Booking ' + x._ticketCode : '', x._note].filter(Boolean).join(' · '))}</div></td></tr>`; }).join('') || '<tr><td>No stops</td></tr>'}</table>`).join('')}
            </body></html>`;
        const f = document.createElement('iframe');
        f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
        document.body.appendChild(f);
        f.contentDocument.open(); f.contentDocument.write(html); f.contentDocument.close();
        setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (_) { toast('Printing isn’t available here'); } setTimeout(() => f.remove(), 60000); }, 300);
    }

    // Read-only viewer for #trip= links
    // UX-F-13 (batch 56, 24 Dec 2026): the link works for someone with no profile on this phone.
    // Before: the viewer sat on top of the profile screen; "Save a copy to my trips" said "Pick your profile first,
    // then open the link again" (a dead end: leave, pick, find the link again); no map, no read-only label; a browser
    // without DecompressionStream got "This link looks incomplete". Now: days, stops and a small map show at once,
    // labelled "Read-only · shared by link"; Save a copy asks only then "Choose who this copy is for" inline (this
    // phone's profiles or a new name; names already used by someone else are refused, so no other profile's trips can
    // be opened), then saves and opens the copy. The decoded trip stays in memory; the link isn't needed again.
    // Close with no profile goes to the profile screen as before. Two error messages: incomplete link / old browser.
    let sharedTrip = null, sharedMap = null;
    // UX-F-13 (batch 60): iPhone/iPad Safari in a normal tab (not the home-screen app, not Chrome/Firefox/Edge/in-app browsers)
    function isIosSafariTab() {
        const nav = window.navigator, ua = nav.userAgent || '';
        const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && nav.maxTouchPoints > 1);
        if (!ios || !/Safari\//.test(ua) || /CriOS|FxiOS|EdgiOS|OPiOS|GSA\/|Instagram|FBAN|FBAV|Line\//.test(ua)) return false;
        const standalone = nav.standalone === true || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
        return !standalone;
    }
    function sharedError(kind) {
        const box = $('v6SharedTrip');
        const msg = kind === 'browser' ? 'This browser can’t open shared trips. Open the link in Safari or Chrome (an up-to-date version).' : 'This link looks incomplete. Ask for it to be sent again.';
        box.classList.remove('hidden');
        box.innerHTML = `<div class="v6-shared-in"><div class="v6-shared-head"><span class="v6-sheet-title">Shared trip</span><button class="v6-sheet-close" data-x aria-label="Close"><i class="fa-solid fa-xmark"></i></button></div><div class="v6-empty" role="alert">${msg}</div><div class="v6-ffoot">${kind === 'browser' ? '<button class="v6-btn v6-btn-ghost" data-copy>Copy link</button>' : ''}<button class="v6-btn v6-btn-primary" data-x>Close</button></div></div>`;
        box.querySelectorAll('[data-x]').forEach(b => b.onclick = closeShared);
        const cp = box.querySelector('[data-copy]'); if (cp) cp.onclick = () => { try { navigator.clipboard.writeText(location.href).then(() => toast('Link copied'), () => toast('Couldn’t copy. Long-press the address bar to copy it.')); } catch (_) { toast('Couldn’t copy. Long-press the address bar to copy it.'); } };
    }
    async function maybeShowShared() {
        const m = location.hash.match(/^#trip=([A-Za-z0-9_-]+)/);
        const box = $('v6SharedTrip'); if (!box) return;
        if (!m) { box.classList.add('hidden'); return; }
        if (m[1][0] === 'z' && typeof DecompressionStream === 'undefined') return sharedError('browser');
        let o;
        try { o = await unpackTrip(m[1]); } catch (_) { return sharedError('link'); }
        sharedTrip = o;
        const first = o.d[0] && o.d[0][0], last = o.d.length ? o.d[o.d.length - 1][0] : null;
        const pts = []; o.d.forEach(([, stops]) => stops.forEach(st => { if (st[4] != null && st[5] != null) pts.push([+st[4], +st[5], st[1]]); }));
        let n = 0;
        // UX-0-17 (batch 60, 24 Dec 2026): "Shared by <name> · read-only" when the link carries the sharer's name
        // (field `by` / `u`). Links made by this app don't include a name, and none is added (no new personal data in
        // links), so today's links keep "Read-only · shared by link".
        const by = String(o.by || o.u || '').trim().slice(0, 40);
        const roTag = by ? `Shared by ${esc(by)} · read-only` : 'Read-only · shared by link';
        // UX-F-13 (batch 60, 24 Dec 2026): on iPhone a link tapped in Messages opens Safari, not the installed app, so a
        // copy saved here lands in Safari's storage. Say so, with Copy link to paste in the app. Before: no hint.
        const linkHref = location.href;
        const safariNote = isIosSafariTab() ? `<div class="v6-shared-safari" role="note"><i class="fa-solid fa-compass" aria-hidden="true"></i><span>Opened in Safari — your copy will be saved in Safari. To save it in the Save2Go app, open the app and paste this link.</span><button type="button" class="v6-btn v6-btn-ghost" data-copylink>Copy link</button></div>` : '';
        box.innerHTML = `<div class="v6-shared-in">
            <div class="v6-shared-head"><div><div class="v6-sheet-title" id="v6SharedTitle">${esc(o.t)}</div><div class="v6-row-sub">${esc(o.c || '')} · ${fmtRange(first, last)}</div>
              <div class="v6-shared-ro"><span class="v6-shared-tag"><i class="fa-solid fa-eye" aria-hidden="true"></i> ${roTag}</span> <span class="v6-row-sub">Notes and booking codes aren’t included.</span></div>${safariNote}</div>
              <button class="v6-sheet-close" data-x aria-label="Close"><i class="fa-solid fa-xmark"></i></button></div>
            <div class="v6-shared-body">${pts.length && window.L ? '<div id="v6SharedMap" class="v6-shared-map" role="img" aria-label="Map of ' + pts.length + ' stops"></div>' : ''}${o.d.map(([ds, stops], k) => `<div class="v6-gl">Day ${k + 1} · ${fmtD(ds, { weekday: 'long', day: 'numeric', month: 'short' })}</div><div class="v6-grp">${stops.map(s => { const no = s[4] != null ? ++n : 0; return `<div class="v6-row"><span class="v6-shared-t">${fmtT(s[2])}</span><span class="v6-row-main"><span class="v6-row-title">${no ? `<b class="v6-shared-no" aria-hidden="true">${no}</b> ` : ''}${esc(s[1])}</span><span class="v6-row-sub">${esc(s[6] || '')}</span></span>${s[4] != null ? `<a class="v6-x" href="https://www.google.com/maps/search/?api=1&query=${s[4]},${s[5]}" target="_blank" rel="noopener noreferrer" aria-label="Open ${esc(s[1])} in Maps"><i class="fa-solid fa-location-dot"></i></a>` : ''}</div>`; }).join('') || '<div class="v6-row"><span class="v6-row-sub">No stops</span></div>'}</div>`).join('')}
              <div id="v6SharedWho" class="v6-shared-who" hidden></div></div>
            <div class="v6-ffoot"><button class="v6-btn v6-btn-ghost" data-x>Close</button><button class="v6-btn v6-btn-primary" data-save>Save a copy to my trips</button></div></div>`;
        box.classList.remove('hidden');
        box.setAttribute('aria-labelledby', 'v6SharedTitle');
        box.querySelectorAll('[data-x]').forEach(b => b.onclick = closeShared);
        const cpl = box.querySelector('[data-copylink]');   // UX-F-13 (batch 60)
        if (cpl) cpl.onclick = async () => { await copy(linkHref); toast('Link copied · open Save2Go and paste it'); };
        // a small map of the stops (same tiles as the app), numbered like the list
        try {
            if (sharedMap) { sharedMap.remove(); sharedMap = null; }
            const el = $('v6SharedMap');
            if (el) {
                sharedMap = L.map(el, { zoomControl: false, attributionControl: true, dragging: true, scrollWheelZoom: false });
                let url = 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', opt = { attribution: '© OpenStreetMap © CARTO', maxZoom: 19 };
                try { if (typeof activeBaseTileLayer !== 'undefined' && activeBaseTileLayer && activeBaseTileLayer._url) { url = activeBaseTileLayer._url; opt = Object.assign({}, activeBaseTileLayer.options); } } catch (_) {}
                L.tileLayer(url, opt).addTo(sharedMap);
                pts.forEach((p, i) => L.marker([p[0], p[1]], { icon: L.divIcon({ className: 'v6-shared-pin', html: String(i + 1), iconSize: [24, 24] }), title: p[2], keyboard: false }).addTo(sharedMap));
                if (pts.length > 1) L.polyline(pts.map(p => [p[0], p[1]]), { color: '#8b7cf6', weight: 3, opacity: 0.8 }).addTo(sharedMap);
                const fit = () => { sharedMap.invalidateSize(); if (pts.length === 1) sharedMap.setView([pts[0][0], pts[0][1]], 15); else sharedMap.fitBounds(pts.map(p => [p[0], p[1]]), { padding: [24, 24], maxZoom: 16 }); };
                fit(); setTimeout(fit, 250);
            }
        } catch (_) {}
        box.querySelector('[data-save]').onclick = () => {
            let user = null; try { user = currentUser; } catch (_) {}
            if (user) return saveSharedCopy(user);
            askWho();
        };
    }
    function askWho() {
        const who = $('v6SharedWho'); if (!who) return;
        const mine = has('s2gShareProfiles') ? s2gShareProfiles() : [];
        who.hidden = false;
        who.innerHTML = `<h3 class="v6-gl" id="v6WhoTitle">Choose who this copy is for</h3>
            <p class="v6-row-sub">It is saved on this phone under that name and syncs to your other devices.</p>
            ${mine.length ? `<div class="v6-shared-whos" role="group" aria-labelledby="v6WhoTitle">${mine.map(nm => `<button type="button" class="v6-btn v6-btn-ghost" data-who="${esc(nm)}">${esc(nm)}</button>`).join('')}</div><p class="v6-row-sub">Or a new name:</p>` : ''}
            <label class="v6-qa-label" for="v6WhoName">Your name</label>
            <div class="v6-shared-whorow"><input id="v6WhoName" class="v6-qa-input" autocomplete="given-name" autocapitalize="words" enterkeyhint="done" placeholder="e.g. Sam" aria-describedby="v6WhoErr"><button type="button" class="v6-btn v6-btn-primary" data-whonew>Save copy</button></div>
            <p id="v6WhoErr" class="v6-qa-err" role="alert" hidden></p>`;
        const inp = $('v6WhoName'), err = $('v6WhoErr');
        const go = async (name, isNew) => {
            err.hidden = true;
            const r = has('s2gProfileFromShare') ? await s2gProfileFromShare(name, isNew) : { ok: false, why: 'failed' };
            if (!r.ok) {
                err.textContent = r.why === 'short' ? 'Add a name of at least 2 letters.' : r.why === 'taken' ? 'That name is already used by someone. Choose another name.' : 'Couldn’t set up the profile. Check your connection and try again.';
                err.hidden = false; inp.setAttribute('aria-invalid', 'true'); try { inp.focus(); } catch (_) {} return;
            }
            setTimeout(() => saveSharedCopy(r.user), 400);   // after the app has opened for that profile
        };
        who.onclick = e => { const b = e.target.closest('[data-who]'); if (b) return go(b.dataset.who, false); if (e.target.closest('[data-whonew]')) go(inp.value, true); };
        inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(inp.value, true); } };
        const save = $('v6SharedTrip').querySelector('[data-save]'); if (save) save.hidden = true;
        try { who.scrollIntoView({ block: 'nearest' }); } catch (_) {}
        setTimeout(() => { const f = who.querySelector('[data-who]') || inp; try { f.focus({ preventScroll: true }); } catch (_) {} }, 60);
    }
    function saveSharedCopy(user) {
        const o = sharedTrip; if (!o) return;
        const id = Date.now().toString();
        const mine = new Set(spots().map(s => String(s.rowid) + '|' + String(s.spot_name).toLowerCase()));
        const days = o.d.map(([ds, stops]) => ({ date: ds, timeline: stops.map((s, i) => ({
            rowid: mine.has(s[0] + '|' + String(s[1]).toLowerCase()) ? s[0] : `shared-${id}-${ds}-${i}`, spot_name: s[1], category: s[6] || '', city: o.c,
            latitude: s[4] != null ? String(s[4]) : '', longitude: s[5] != null ? String(s[5]) : '', sch_start: s[2], sch_end: s[3], logicDur: s[3] - s[2],
            isDone: false, isAnchored: false, _reason: 'From a shared trip' })) }));
        const it = { id, title: `${o.t} (shared)`, city: o.c, user, days, config: { dates: days.map(d => d.date), categories: [], pacing: 'max', start: o.s, end: o.e, engine: 'v6' } };
        savedItineraries.push(it);
        saveAndSync(it);
        closeShared();
        sharedTrip = null;
        if (has('switchMasterMenuDashboardTab')) switchMasterMenuDashboardTab('itinerary');
        openItineraryDetailView(id);
        toast(`Saved to ${user}’s trips`);
    }
    function closeShared() {
        $('v6SharedTrip').classList.add('hidden');
        try { if (sharedMap) { sharedMap.remove(); sharedMap = null; } } catch (_) {}   // UX-F-13 (batch 56)
        history.replaceState(null, '', location.pathname + location.search);
    }

    // ════════════════════════════════════════════════════════════════════
    //  1. Creation form + calendar — V6 look (labels in sentence case)
    // ════════════════════════════════════════════════════════════════════
    function restyleForm() {
        const m = $('itineraryCreationDrawerModal'); if (!m || m.__v6) return;
        m.__v6 = true; m.classList.add('v6-itform');
        const map = { 'Name': 'Trip name', 'Pacing': 'Pace', 'Schedule': 'Dates', 'City': 'City', 'Daily Time Window': 'Day starts and ends', 'Category Order': 'What to include (tap in order)', 'Selected Categories': 'Your list' };
        m.querySelectorAll('label').forEach(l => { const t = l.childNodes[0] && l.childNodes[0].nodeType === 3 ? l.childNodes[0].textContent.trim() : l.textContent.trim(); if (map[t]) { if (l.childNodes[0] && l.childNodes[0].nodeType === 3) l.childNodes[0].textContent = map[t] + ' '; else l.textContent = map[t]; } });
        const nm = $('itin-new-name'); if (nm) nm.placeholder = 'Paris weekend';
        const cal = $('itinCalendarModal'); if (cal) cal.classList.add('v6-itcal');
        const ld = $('buildingItineraryLoaderPopup'); if (ld) ld.classList.add('v6-itload');
    }

    // ════════════════════════════════════════════════════════════════════
    //  HOOKS
    // ════════════════════════════════════════════════════════════════════
    function hook() {
        window.renderItineraryMasterDashboardWorkspace = renderMaster;
        window.renderDetailViewTimeline = render;
        window.syncItineraryToCloud = syncV6;
        // UX-0-07 (batch 52, 24 Dec 2026): the done-card toggle on another day also gets the shared Undo (was a silent flip).
        window.toggleActivityDoneState = function (d, i) {
            if (d === dayIdx()) return toggleDone(i);
            const it = active(); const x = it && it.days[d] && it.days[d].timeline[i]; if (!x) return;
            const before = snap(it), name = hydrate(x).spot_name;
            x.isDone = !x.isDone; saveAndSync(it); render();
            snack(x.isDone ? `${name} done` : `${name} marked not done`, 'Undo', () => restore(it, before, 'Undone'));
        };
        window.removeActivityWithAnimation = window.removeActivityFromTimeline = function (d, i) { const it = active(); if (!it) return; mutate('Removed', (it2, day) => { it2.days[d].timeline.splice(i, 1); }); };
        window.openInlineUnscheduledSpotDrawer = () => openAddStop();
        window.swapActivityInTimeline = (d, i) => { activeItineraryDayTracker = d; openStop(i); setTimeout(() => stopAction('swap', () => { const day = active().days[d]; return { d: day, k: i, x: day.timeline[i] }; }), 350); };
        window.v6ItinAddStop = () => openAddStop();
        window.v6It = { textSummary, icsText, openShare, addFromMap, render, renderMaster, openSheet, closeSheet, retime, bestSlot, firstStart, hydrate, coords, tripInfo, saveAndSync, snap, fmtD, fmtT, fmtRange, esc, toast, snack, realDays, today, isFixed, newItemFrom, dateObj,
            setOverview: id => { overviewFor = id; } };
        // Trip focus mode: inside a trip the search bar, map chips and + button step aside
        const focusSync = () => {
            let tab = ''; try { tab = activeTabID; } catch (_) {}
            const on = tab === 'itinerary' && !$('itineraryDetailView').classList.contains('hidden');
            document.body.classList.toggle('v6-trip-focus', on);
        };
        ['openItineraryDetailView', 'closeItineraryDetailView', 'switchMasterMenuDashboardTab'].forEach(n => {
            const o = window[n]; if (typeof o !== 'function') return;
            window[n] = function () { if (n === 'openItineraryDetailView') overviewFor = null; const r = o.apply(this, arguments); focusSync(); return r; };
        });
        focusSync();
        window.v6ItinRoute = routeInMaps;
        window.v6ItinShare = openShare;
        window.v6ItinShareNow = shareNow;   // UX-F-12 (batch 44): header Share button
        window.v6ItinCalendar = addToCalendar;
        window.v6ItinAddFromMap = addFromMap;
        // Recalculate / undo results in a V6 sheet instead of the old speech bubble
        window.showRecalcResultBubble = function (msgs, title, icon) {
            const ico = m => /extra day|suggested/i.test(m) ? 'fa-calendar-plus' : /couldn|no longer fit|too late/i.test(m) ? 'fa-triangle-exclamation' : /undo|restored/i.test(m) ? 'fa-arrow-rotate-left' : /nothing|already/i.test(m) ? 'fa-circle-check' : 'fa-rotate';
            const t = title && !/recalculate results/i.test(title) ? (/undo successful/i.test(title) ? 'Undone' : title.charAt(0) + title.slice(1).toLowerCase()) : 'Plan updated';
            openSheet(t,
                `<div class="v6-grp">${(msgs || []).map(m => `<div class="v6-row"><i class="fa-solid ${ico(m)} v6-row-ico${/couldn|no longer|too late/i.test(m) ? ' is-warn' : ''}"></i><span class="v6-row-main"><span class="v6-row-sub" style="color:var(--v6-text);font-size:14px">${esc(m)}</span></span></div>`).join('')}</div>
                 <button class="v6-btn v6-btn-primary v6-btn-block" data-ok>Done</button>`,
                body => { body.querySelector('[data-ok]').onclick = closeSheet; });
        };
        window.closeRecalcResultBubble = closeSheet;
        // UX-F-27 (batch 40, 23 Dec 2026): Delete trip is reversible and says what really happens.
        // Before: a confirm that said "This can't be undone" (not true either way: no tombstones, so another device
        // could bring it back), then the trip was spliced out, the cloud delete sent at once and "Deleted “X”" shown
        // with no Undo. Now: trips with no booked stops are deleted without a dialog; trips with booked stops, codes or
        // tickets ask first with honest copy. Either way: "Deleted “X”" with Undo (10 s, the batch 37 s2gUndo service,
        // also in Account › Recent changes), the cloud delete waits until the Undo window ends (sent at the next start
        // if the app closes first), and a copy stays in "Recently deleted" on this phone for 7 days (Trips tab).
        // Undo / Restore put the trip back here and, if the delete had already reached the cloud, upload it again.
        window.promptDeleteItinerary = async function () {
            const it = active(); if (!it) return;
            const stops = (it.days || []).flatMap(d => (d && d.timeline) || []);
            const n = stops.length;
            const booked = stops.filter(x => x && (x._bookedTime != null || x._ticketCode || x._ticketUrl)).length;
            if (booked) {
                const ok = has('v6Confirm') ? await v6Confirm({ title: `Delete “${it.title}”?`,
                    body: `It has ${booked} booked stop${booked !== 1 ? 's' : ''} (times, codes or tickets). It leaves this phone now and your other devices when it syncs. You can undo right after, or restore it from Recently deleted in Trips for 7 days.`,
                    action: 'Delete trip', danger: true }) : confirm('Delete this trip?');
                if (!ok) return;
            }
            deleteTripSoft(it, n);
        };
        window.v6DeleteTripSoft = (id) => { const it = itins().find(x => x.id === id); if (it) deleteTripSoft(it); };   // QA hook
        function deleteTripSoft(it) {
            const id = it.id, title = it.title;
            const i = savedItineraries.findIndex(x => x.id === id); if (i < 0) return;
            const copy = JSON.parse(JSON.stringify(savedItineraries[i]));
            savedItineraries.splice(i, 1);
            trashAdd(copy, i);
            // the cloud delete waits for the Undo window (queued now, so it still happens after a reload)
            const p = pending(); p[id] = 'delete'; setPending(p);
            delWindow.add(id);
            if (has('_saveItineraries')) _saveItineraries();
            const t = setTimeout(() => { delWindow.delete(id); delTimers.delete(id); if (pending()[id] === 'delete') { delSent.add(id); syncV6({ id }, 'delete'); } }, 10500);
            delTimers.set(id, t);
            try { if (typeof activeItineraryFilter !== 'undefined' && activeItineraryFilter && activeItineraryFilter.itineraryId === id) { if (has('v6ClearItineraryDay')) v6ClearItineraryDay(); else if (has('clearItineraryFilter')) clearItineraryFilter(); } } catch (_) {}
            try { if (activeItineraryId === id) activeItineraryId = null; } catch (_) {}
            if (!$('itineraryDetailView').classList.contains('hidden')) closeItineraryDetailView(); else if (has('renderItineraryMasterDashboardWorkspace')) renderItineraryMasterDashboardWorkspace();
            const undo = () => restoreTrip(id, true);
            if (window.s2gUndo) window.s2gUndo.push({ label: `Deleted “${title}”`, undo, ttl: 10000 });
            else snack(`Deleted “${title}”`, 'Undo', undo, 10000);
        }
        function restoreTrip(id, viaUndo) {
            const list = trashList(); const e = list.find(x => x.it && x.it.id === id);
            if (!e) { toast('That trip is no longer in Recently deleted.', 3500); return false; }
            if (itins().some(x => x.id === id)) { trashRemove(id); return true; }
            clearTimeout(delTimers.get(id)); delTimers.delete(id); delWindow.delete(id);
            const it = e.it;
            savedItineraries.splice(Math.min(e.idx != null ? e.idx : savedItineraries.length, savedItineraries.length), 0, it);
            trashRemove(id);
            const p = pending(); const wasQueued = p[id] === 'delete';
            if (wasQueued) { delete p[id]; setPending(p); }
            try { hydrateAll(); } catch (_) {}
            // not sent yet → the cloud still has it, only this phone changes; already sent → upload it again
            const wasSent = delSent.has(id) || !wasQueued;
            if (wasSent) { delSent.delete(id); syncV6(it, 'save'); }
            else if (has('_saveItineraries')) _saveItineraries();
            if (has('renderItineraryMasterDashboardWorkspace')) renderItineraryMasterDashboardWorkspace();
            if (!viaUndo) toast(wasSent ? `Restored “${it.title}” · syncing it to your other devices` : `Restored “${it.title}”`, 3500);
            return true;
        }
        window.v6RestoreTrip = id => restoreTrip(id, false);
        window.v6OpenRecentlyDeleted = openTrash;
        // UX-F-27 (batch 58): rows taken off this phone because another device deleted the trip say so (e.remote)
        function openTrash() {
            const list = trashList();
            const row = e => {
                const d = e.it.days || [], n = d.reduce((a, x) => a + ((x && x.timeline) || []).length, 0);
                const left = Math.max(1, Math.ceil((e.at + TRASH_MS - Date.now()) / 86400000));
                return `<div class="v6-row" role="listitem"><span class="v6-row-main"><span class="v6-row-title">${esc(e.it.title || 'Untitled trip')}</span>
                    <span class="v6-row-sub">${d.length} day${d.length !== 1 ? 's' : ''} · ${n} stop${n !== 1 ? 's' : ''} · ${e.remote ? 'deleted on another device' : 'deleted'} ${fmtD(new Date(e.remote && e.deletedAt ? e.deletedAt : e.at).toISOString().slice(0, 10), { day: 'numeric', month: 'short' })} · kept ${left} more day${left !== 1 ? 's' : ''}</span></span>
                    <button type="button" class="v6-btn v6-btn-ghost" data-restore="${esc(e.it.id)}" aria-label="Restore ${esc(e.it.title || 'trip')}">Restore</button></div>`;
            };
            openSheet('Recently deleted',
                `<p class="v6-row-sub" style="margin:0 0 8px">Trips you deleted, here or on another device, stay here on this phone for 7 days. Restore puts a trip back and syncs it to your other devices again.</p>` +
                (list.length ? `<div class="v6-grp" role="list">${list.slice().reverse().map(row).join('')}</div>` : '<p class="v6-row-sub">Nothing here.</p>'),
                body => body.addEventListener('click', ev => {
                    const b = ev.target.closest('[data-restore]'); if (!b) return;
                    if (restoreTrip(b.dataset.restore, false)) { closeSheet(); }
                }));
        }
        const openNew = window.openItineraryCreationDrawerForm;
        if (typeof openNew === 'function' && !openNew.__v6t) {
            window.openItineraryCreationDrawerForm = function () {
                const r = openNew.apply(this, arguments);
                restyleForm();
                if ($('itinDrawerTitle')) $('itinDrawerTitle').textContent = 'New trip';   // UX-F-16 (batch 12)
                if ($('itinDrawerTitleIcon')) $('itinDrawerTitleIcon').className = 'fa-solid fa-route';
                if ($('itinDrawerSubmitLabel')) $('itinDrawerSubmitLabel').textContent = 'Build trip';
                return r;
            };
            window.openItineraryCreationDrawerForm.__v6t = true;
        }
        const origLoad = window.loadUserItineraries;
        if (typeof origLoad === 'function') {
            window.loadUserItineraries = async function () {
                let before = [];
                try { before = JSON.parse(localStorage.getItem(_itinStorageKey()) || '[]'); } catch (_) {}
                const r = await origLoad.apply(this, arguments);
                try { await mergeAfterLoad(before); } catch (e) { console.warn('[Itinerary V6] merge', e); }
                if (!$('itineraryMasterListView').classList.contains('hidden')) renderMaster();
                return r;
            };
        }
        // "Add to trip" on the map spot card
        const bar = document.querySelector('#mapDetailTrayHUD .v6-spot-bar');
        if (bar && !$('trayAddTripBtn')) {
            const b = document.createElement('button');
            b.id = 'trayAddTripBtn'; b.className = 'v6-spot-tool'; b.innerHTML = '<i class="fa-regular fa-calendar-plus"></i> Add to trip';
            b.onclick = e => { e.stopPropagation(); addFromMap(); };
            bar.insertBefore(b, bar.lastElementChild);
        }
        $('v6ItOverlay').onclick = closeSheet;
        $('v6ItClose').onclick = closeSheet;
        document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('v6ItSheet').classList.contains('is-open')) closeSheet(); });
        window.addEventListener('online', () => { flushPending(); });
        window.addEventListener('offline', paintSync);
        window.addEventListener('hashchange', maybeShowShared);
        restyleForm();
        maybeShowShared();
        setTimeout(() => { hydrateAll(); if (navigator.onLine && Object.keys(pending()).length) flushPending(); }, 4000);
        // keep "now / up next" fresh while the day is open
        setInterval(() => {
            try { if (activeTabID === 'itinerary' && !$('itineraryDetailView').classList.contains('hidden') && !$('v6ItSheet').classList.contains('is-open') && !document.querySelector('.v6-stop.is-drag')) render(); } catch (_) {}
        }, 60000);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hook); else hook();
})();
