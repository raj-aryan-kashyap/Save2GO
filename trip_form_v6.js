// UX-0-20 (batch 37, 23 Dec 2026): dates and times here use s2gUiLocale() / s2gTimeOpts() (aap.js), so they follow the phone's
// locale and 12/24 h. Before: [] / undefined (browser default) or forced 'en-US'.
// ================================================================
//  trip_form_v6.js  —  Save2Go V6 · create / re-plan / edit trips
//
//  • 3-step trip form: Where & when → What to include → Preview
//    (range date picker, city + category counts, explicit meals, pace,
//    day window with presets and past-midnight end, live preview with
//    warnings) — replaces the old single long drawer
//  • Re-plan keeps progress: done / booked / pinned stops stay where they
//    are, notes / tickets / prices / day names carry over, stops you added
//    come back; a diff preview shows what changes; Undo afterwards
//  • Edit trip details (rename, where you stay) never re-plans
//  • Plan this day again · Duplicate trip · Plan again (past trips)
//  • Honest feedback: success = toast, problems = inline / dialog,
//    disabled Recalculate explains why
//  Needs planner_v6.js (v6PlanFromConfig) and itin_tab_v6.js (v6It).
// ================================================================
(function () {
    'use strict';
    const $ = id => document.getElementById(id);
    const has = n => typeof window[n] === 'function';
    const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const I = () => window.v6It;
    const spots = () => { try { return travelSpots || []; } catch (_) { return []; } };
    const itins = () => { try { return savedItineraries || []; } catch (_) { return []; } };
    const toast = (m, ms) => { if (has('v6Notify')) v6Notify('info', m, { ms: ms }); };
    const snack = (m, l, f, ms) => { if (has('v6Notify')) v6Notify('action', m, { label: l, fn: f, ms: ms || 7000 }); else toast(m); };
    const pad = n => String(n).padStart(2, '0');
    const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const dObj = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
    const todayY = () => ymd(new Date());
    const fmtD = (s, o) => dObj(s).toLocaleDateString(s2gUiLocale(), o || { weekday: 'short', day: 'numeric', month: 'short' });
    const fmtT = m => { const n = ((Math.round(m) % 1440) + 1440) % 1440; return new Date(2000, 0, 1, 0, n).toLocaleTimeString(s2gUiLocale(), s2gTimeOpts()); };
    const FOOD = /food|restaurant|caf[eé]|bakery|breakfast|brunch|dining|bistro|eat/i;
    const HOTEL = /hotel|hostel|stay|accommodation/i;
    const USER_FIELDS = ['_note', '_ticketCode', '_ticketUrl', '_price', '_priceCur', 'priority'];
    const MEAL_KEYS = ['breakfast', 'lunch', 'dinner'];

    // ── data for the form ────────────────────────────────────────────────────
    function cities() {
        const m = new Map(); spots().forEach(s => { if (s.city) m.set(s.city, (m.get(s.city) || 0) + 1); });
        return [...m.entries()].sort((a, b) => b[1] - a[1]);
    }
    function catsFor(city) {
        const m = new Map();
        spots().filter(s => s.city === city).forEach(s => String(s.category || '').split(',').map(t => t.trim()).filter(Boolean).forEach(t => {
            if (FOOD.test(t) || HOTEL.test(t)) return;
            const k = t.toLowerCase(); const o = m.get(k) || { label: t.charAt(0).toUpperCase() + t.slice(1), n: 0 }; o.n++; m.set(k, o);
        }));
        return [...m.values()].sort((a, b) => b.n - a.n);
    }
    const foodCount = city => spots().filter(s => s.city === city && FOOD.test(s.category || '')).length;

    // ── UX-F-28 (batch 46, 24 Dec 2026): "Build like last time" ──────────────
    // Before: freshState() hard-coded Full days, 09:00–21:00, lunch + dinner and every type, and nothing was remembered,
    // so the common case was open → dates (2) → Next → Next → wait → Build, with step 2 re-checked every time. Now: each
    // built trip stores its choices per profile (s2g_trip_prefs_<user>: city, pace, day times, meals, place types for
    // that city); a new trip starts from them, and step 1 shows them as one line ("Full days · 9:00 am–9:00 pm · lunch
    // and dinner · all 6 types") with "Build like last time" (first time: "Build with defaults") that goes straight to
    // the preview, and "Change" that opens step 2. City changed → pace and times kept, types and meals reset (by design).
    const prefsKey = () => { let u = ''; try { u = currentUser || ''; } catch (_) {} return 's2g_trip_prefs_' + (String(u).trim().toLowerCase().replace(/\s+/g, '_') || 'guest'); };
    function loadPrefs() { try { const p = JSON.parse(localStorage.getItem(prefsKey()) || 'null'); return p && p.v === 1 ? p : null; } catch (_) { return null; } }
    function savePrefs(cfg) {
        try { localStorage.setItem(prefsKey(), JSON.stringify({ v: 1, at: Date.now(), city: cfg.city, pacing: cfg.pacing, start: cfg.start, end: cfg.end,
            meals: MEAL_KEYS.filter(k => (cfg.meals || []).includes(k)), cats: (cfg.categories || []).map(c => String(c).toLowerCase()) })); } catch (_) {}
    }
    function quickSummary() {
        const total = catsFor(st.city).length, n = catsFor(st.city).filter(c => st.cats.has(c.label.toLowerCase())).length;
        const fc = foodCount(st.city) > 0, ms = MEAL_KEYS.filter(k => st.meals[k] && fc);
        const meals = !ms.length ? 'no meals' : ms.length === 1 ? ms[0] : ms.slice(0, -1).join(', ') + ' and ' + ms[ms.length - 1];
        return [st.pacing === 'relaxed' ? 'Relaxed' : 'Full days', `${fmtT(st.start)}–${fmtT(st.end)}`, meals, n === total ? `all ${total} type${total !== 1 ? 's' : ''}` : `${n} of ${total} types`].join(' · ');
    }

    // ── state ────────────────────────────────────────────────────────────────
    let st = null;
    function freshState(over) {
        const c = cities()[0];
        let city = c ? c[0] : '';
        const pf = loadPrefs();   // UX-F-28 (batch 46)
        if (pf && pf.city && cities().some(x => x[0] === pf.city)) city = pf.city;
        try { if (checkedCitiesStateArray && checkedCitiesStateArray.length === 1) city = checkedCitiesStateArray[0]; } catch (_) {}
        // UX-F-34 (batch 22, 21 Dec 2026): a preset city (from the map's "New trip in Paris") also drives categories and meals
        if (over && over.city && cities().some(x => x[0] === over.city)) city = over.city;
        const fc = foodCount(city);
        const all = catsFor(city).map(c => c.label.toLowerCase());
        const pc = pf && pf.city === city && Array.isArray(pf.cats) ? all.filter(k => pf.cats.includes(k)) : [];
        const meals = pf && pf.city === city && Array.isArray(pf.meals) ? { breakfast: fc > 0 && pf.meals.includes('breakfast'), lunch: fc > 0 && pf.meals.includes('lunch'), dinner: fc > 0 && pf.meals.includes('dinner') }
            : { breakfast: false, lunch: fc > 0, dinner: fc > 0 };
        return Object.assign({ mode: 'new', step: 1, title: '', city, dates: new Set(), anchor: null, open: false, cal: null, baseText: '',
            cats: new Set(pc.length ? pc : all), meals,
            pacing: pf && pf.pacing === 'relaxed' ? 'relaxed' : 'max', start: pf && pf.start != null ? pf.start : 540, end: pf && pf.end != null ? pf.end : 1260,
            _prefs: !!pf, errors: {}, preview: null }, over || {});
    }
    function fromItin(it, mode) {
        const cfg = it.config || {};
        const cs = (cfg.categories || []).filter(c => !FOOD.test(c) && !HOTEL.test(c)).map(c => String(c).toLowerCase());
        const fc = (cfg.categories || []).filter(c => FOOD.test(c)).length;
        const meals = Array.isArray(cfg.meals) ? { breakfast: cfg.meals.includes('breakfast'), lunch: cfg.meals.includes('lunch'), dinner: cfg.meals.includes('dinner') }
            : { breakfast: fc >= 3, lunch: fc >= 1, dinner: fc >= 2 };
        const b = cfg.base && cfg.base.source !== 'centre' ? (cfg.base.input || cfg.base.label || '') : '';
        return freshState({ mode, editId: mode === 'replan' ? it.id : null, title: mode === 'again' ? `${it.title} again`.slice(0, 60) : it.title, city: it.city,
            dates: mode === 'replan' ? new Set((it.days || []).filter(d => !d.isSuggested && d.date).map(d => d.date)) : new Set(),
            baseText: b, cats: new Set(cs.length ? cs : catsFor(it.city).map(c => c.label.toLowerCase())), meals,
            pacing: cfg.pacing || 'max', start: cfg.start ?? 540, end: cfg.end ?? 1260 });
    }

    // ── UX-F-29 (batch 45, 24 Dec 2026): a draft of the New trip form survives the app being suspended or closed ──
    // Before: the form lived only in memory, so iOS evicting the PWA (e.g. while checking an address in Maps), a
    // pull-to-refresh or an app update threw away the city, dates, places, meals and times. Now: steps 1–2 of a *new*
    // trip are written to localStorage per profile (s2g_trip_draft_<user>) on every change and when the page is hidden;
    // the next "New trip" restores it with a one-line "Draft restored · Clear". Past dates are dropped (with a note), a
    // draft for a city with no saved spots any more is ignored, drafts expire after 7 days, and the draft is deleted on
    // a successful build and when the form is closed through the batch-36/43 "Discard this trip?" guard (or closed
    // empty). Re-plan and "Copy to new dates" are not drafted (the trip itself is the source).
    const DRAFT_TTL = 7 * 864e5;
    const draftKey = () => { let u = ''; try { u = currentUser || ''; } catch (_) {} return 's2g_trip_draft_' + (String(u).trim().toLowerCase().replace(/\s+/g, '_') || 'guest'); };
    function clearDraft() { try { localStorage.removeItem(draftKey()); } catch (_) {} }
    function saveDraft() {
        if (!st || st.mode !== 'new') return;
        if (window.__s2gWiping) return;   // UX-F-29 (batch 59, 24 Dec 2026): Remove data / Delete my profile is reloading — don't write it back
        const worth = st.dates.size || (st.title || '').trim() || (st.baseText || '').trim() || st.step > 1;
        if (!worth) return clearDraft();
        try { localStorage.setItem(draftKey(), JSON.stringify({ v: 1, at: Date.now(), step: Math.min(st.step, 2), title: st.title, city: st.city, dates: [...st.dates].sort(),
            baseText: st.baseText, cats: [...st.cats], meals: st.meals, pacing: st.pacing, start: st.start, end: st.end, autoTitle: st._autoTitle || null })); } catch (_) {}
    }
    function loadDraft(over) {
        let d = null; try { d = JSON.parse(localStorage.getItem(draftKey()) || 'null'); } catch (_) {}
        if (!d || d.v !== 1) return null;
        if (!(Date.now() - d.at < DRAFT_TTL) || !cities().some(c => c[0] === d.city)) { clearDraft(); return null; }
        if (over && over.city && over.city !== d.city) return null;   // "New trip in Rome" from the map: keep the Paris draft for later
        const t = todayY(), dates = (d.dates || []).filter(x => x >= t);
        return freshState({ step: dates.length ? d.step || 1 : 1, title: d.title || '', city: d.city, dates: new Set(dates), baseText: d.baseText || '',
            cats: new Set(d.cats || []), meals: Object.assign({ breakfast: false, lunch: false, dinner: false }, d.meals || {}), pacing: d.pacing || 'max',
            start: d.start ?? 540, end: d.end ?? 1260, _autoTitle: d.autoTitle || null, keepSpot: over && over.keepSpot || null,
            _restored: { dropped: (d.dates || []).length - dates.length } });
    }
    const draftBanner = () => !st._restored ? '' : `<div class="v6-tf-draft" role="status"><i class="fa-solid fa-clock-rotate-left" aria-hidden="true"></i><span>Draft restored${st._restored.dropped ? ` · ${st._restored.dropped} past day${st._restored.dropped !== 1 ? 's' : ''} removed` : ''}</span><button type="button" data-draftclear>Clear</button></div>`;
    function clearDraftNow() {
        const prev = st; clearDraft();
        st = freshState(prev.keepSpot ? { keepSpot: prev.keepSpot } : null); st._snap = snapOf(st); paint(); focusStep();
        snack('Draft cleared', 'Undo', () => { if (!$('v6TfSheet').classList.contains('is-open')) return; st = prev; paint(); }, 7000);
    }
    const onHide = e => { if (e.type === 'pagehide' || document.visibilityState === 'hidden') saveDraft(); };
    document.addEventListener('visibilitychange', onHide); window.addEventListener('pagehide', onHide);

    // ════════════════════════════════════════════════════════════════════
    //  SHEET
    // ════════════════════════════════════════════════════════════════════
    function ensureSheet() {
        if ($('v6TfSheet')) return;
        const ov = document.createElement('div'); ov.id = 'v6TfOverlay'; ov.className = 'v6-sheet-overlay hidden';
        const sh = document.createElement('div'); sh.id = 'v6TfSheet'; sh.className = 'v6-sheet v6-tf'; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); sh.setAttribute('aria-labelledby', 'v6TfTitle v6TfStepTxt');
        // UX-F-10 (batch 12, 18 Dec 2026): the step text is in the accessibility tree and part of the dialog name.
        // Before: #v6TfSteps was aria-hidden, so "Step 2 of 3 · What to include" was never read. Now: only the bars are hidden.
        sh.innerHTML = `<div class="v6-sheet-handle"></div>
          <div class="v6-sheet-head"><div><span id="v6TfTitle" class="v6-sheet-title"></span><div id="v6TfSteps" class="v6-tf-steps"><span class="v6-tf-bars" aria-hidden="true"></span><span id="v6TfStepTxt" tabindex="-1"></span></div></div>
            <button id="v6TfClose" class="v6-sheet-close" aria-label="Close"><i class="fa-solid fa-xmark"></i></button></div>
          <div id="v6TfBody" class="v6-tf-body"></div>
          <div class="v6-ffoot"><button id="v6TfBack" class="v6-btn v6-btn-ghost">Back</button><button id="v6TfNext" class="v6-btn v6-btn-primary">Next</button></div>
          <div id="v6TfLive" class="sr-only" role="status" aria-live="polite"></div>`;   /* UX-F-09 (batch 44): calendar summary is announced */
        document.body.appendChild(ov); document.body.appendChild(sh);
        ov.onclick = tryClose; $('v6TfClose').onclick = tryClose;
        $('v6TfBack').onclick = () => { if (st.step > 1) { st._tok = (st._tok || 0) + 1; st.step--; paint(); focusStep(); } else tryClose(); };   // UX-F-22 (batch 46): Back also drops a plan still running
        $('v6TfNext').onclick = next;
        document.addEventListener('keydown', e => { if (e.key === 'Escape' && sh.classList.contains('is-open')) tryClose(); });
    }
    function openForm(state) {
        ensureSheet(); st = state; st._snap = snapOf(st); paint();
        $('v6TfOverlay').classList.remove('hidden');
        requestAnimationFrame(() => $('v6TfSheet').classList.add('is-open'));
        if (has('_setFabsVisible')) _setFabsVisible(false);
    }
    // UX-F-11 (batch 43, 23 Dec 2026): re-plan edits on steps 1–2 are protected. A snapshot of the prefilled values is
    // taken on open; changed-then-reverted values are not "dirty". Before: re-plan asked only on step 3, titled "Keep the
    // current plan?" / "Keep current plan" (read as the opposite of ✕), and an overlay tap / drag-down / Escape on steps
    // 1–2 silently threw away new dates, pace or meals. Now: steps 1–2 with changes → "Discard changes?" Discard /
    // Keep editing; step 3 → "Leave without re-planning?" Leave / Stay. ✕, overlay, Escape, Back and the batch-36
    // drag-to-close all route here.
    function snapOf(s) { return JSON.stringify([s.title, s.city, [...s.dates].sort(), s.baseText, [...s.cats].sort(), s.meals, s.pacing, s.start, s.end]); }
    async function tryClose() {
        const changed = !!st && !!st._snap && snapOf(st) !== st._snap;
        const dirty = st && st.mode !== 'replan' && (st.dates.size || (st.mode === 'new' && st.title)) || (st && st.mode === 'replan' && (st.step === 3 || changed));
        const ask = !st ? null : st.mode !== 'replan' ? { title: 'Discard this trip?', body: 'What you entered so far will be lost.', action: 'Discard', cancel: 'Keep editing', danger: true }
            : st.step === 3 ? { title: 'Leave without re-planning?', body: 'Your trip stays exactly as it is. You can change dates and places any time.', action: 'Leave', cancel: 'Stay' }
            : { title: 'Discard changes?', body: 'The dates and choices you changed here will be lost. Your trip stays as it is.', action: 'Discard', cancel: 'Keep editing', danger: true };
        if (dirty && has('v6Confirm') && !(await v6Confirm(ask))) return;
        if (st && st.mode === 'new') clearDraft();   // UX-F-29 (batch 45): "Discard" (or closing an empty form) deletes the draft
        $('v6TfSheet').classList.remove('is-open'); $('v6TfOverlay').classList.add('hidden'); st = null;
    }
    // UX-F-16 (batch 12, 18 Dec 2026): one name per action. Before: "Plan a trip" / "Plan again" / "Re-plan trip".
    // Now: "New trip" (same as the header and first-run button), "Copy to new dates", "Change dates and places".
    const TITLES = { new: 'New trip', again: 'Copy to new dates', replan: 'Change dates and places' };
    const STEP_NAMES = () => ['Where and when', 'What to include', st.mode === 'replan' ? 'What changes' : 'Preview'];
    // UX-F-10: after Next/Back, focus moves to the step label so a screen reader reads "Step 2 of 3 · What to include".
    function focusStep() { const el = $('v6TfStepTxt'); if (el) try { el.focus({ preventScroll: true }); } catch (_) { el.focus(); } }
    function paint() {
        $('v6TfTitle').textContent = TITLES[st.mode];
        $('v6TfSteps').querySelector('.v6-tf-bars').innerHTML = [1, 2, 3].map(n => `<i class="${n <= st.step ? 'on' : ''}"></i>`).join('');
        $('v6TfStepTxt').textContent = `Step ${st.step} of 3 · ${STEP_NAMES()[st.step - 1]}`;
        $('v6TfBack').textContent = st.step === 1 ? 'Cancel' : 'Back';
        $('v6TfNext').textContent = st.step < 3 ? 'Next' : st.mode === 'replan' ? 'Apply changes' : 'Build trip';
        $('v6TfNext').disabled = st.step === 3 && (!st.preview || st.preview.loading || st.preview.error);
        // UX-F-28 (batch 46): on step 1 of a new trip "Build like last time" is the primary; Next becomes the quieter path
        const quick = st.step === 1 && st.mode === 'new';
        $('v6TfNext').classList.toggle('v6-btn-primary', !quick); $('v6TfNext').classList.toggle('v6-btn-ghost', quick);
        const body = $('v6TfBody');
        body.innerHTML = st.step === 1 ? step1() : st.step === 2 ? step2() : step3();
        // UX-F-10: summary line for the multi-error case (DET-32)
        const nErr = Object.keys(st.errors || {}).length;
        if (nErr > 1) body.insertAdjacentHTML('afterbegin', `<div class="v6-tf-sum"><i class="fa-solid fa-circle-exclamation" aria-hidden="true"></i> ${nErr} things to fix below</div>`);
        if (st.step < 3) body.insertAdjacentHTML('afterbegin', draftBanner());   // UX-F-29 (batch 45)
        saveDraft();
        bind(body);
        body.scrollTop = 0;
    }

    // UX-F-10 (batch 12): inline errors are announced (role="alert"), carry an icon (not colour alone) and are linked
    // to their field with aria-describedby + aria-invalid. Before: a plain <em> nobody was told about.
    const errHtml = (k, msg) => msg ? `<em class="v6-tf-err" id="tfErr-${k}" role="alert"><i class="fa-solid fa-circle-exclamation" aria-hidden="true"></i> ${esc(msg)}</em>` : '';
    const errAttr = k => st.errors[k] ? ` aria-invalid="true" aria-describedby="tfErr-${k}"` : '';
    // ── step 1: where & when ─────────────────────────────────────────────────
    function step1() {
        const e = st.errors;
        return `
          <label class="v6-tf-field"><span>Trip name</span><input id="tfTitle" class="v6-input" maxlength="60"${errAttr('title')} value="${esc(st.title)}" placeholder="${esc(st.city ? st.city + ' in ' + new Date().toLocaleDateString(s2gUiLocale(), { month: 'long' }) : 'My trip')}" autocomplete="off">
            ${errHtml('title', e.title)}</label>
          ${st.mode === 'new' && st.city && (cities().find(c => c[0] === st.city) || [0, 0])[1] < 3 ? '<div class="v6-fhint">Trips work best with at least 3 saved spots in a city.</div>' : ''}
          <label class="v6-tf-field"><span>City</span><select id="tfCity" class="v6-input">${cities().map(([c, n]) => `<option value="${esc(c)}"${c === st.city ? ' selected' : ''}>${esc(c)} · ${n} spot${n !== 1 ? 's' : ''}</option>`).join('')}</select>
            ${st.mode === 'replan' ? '<em class="v6-tf-hint">Changing the city rebuilds every day with that city\'s spots.</em>' : ''}</label>
          <div class="v6-tf-field" role="group" aria-label="Dates"${errAttr('dates')}><span>Dates</span>${calendar()}${errHtml('dates', e.dates)}</div>
          <label class="v6-tf-field"><span>Staying at <i>(optional)</i></span><input id="tfBase" class="v6-input" list="tfBaseList" value="${esc(st.baseText)}" placeholder="Hotel, address or a saved spot" autocomplete="off">
            <datalist id="tfBaseList"><option value="My location"></option>${spots().filter(s => s.city === st.city && parseFloat(s.latitude)).sort((a, b) => HOTEL.test(b.category || '') - HOTEL.test(a.category || '')).slice(0, 150).map(s => `<option value="${esc(s.spot_name)}"></option>`).join('')}</datalist>
            <em class="v6-tf-hint">Each day starts here. Blank = city centre.</em></label>
          ${st.mode === 'new' ? `<div class="v6-tf-quick" role="group" aria-labelledby="tfQuickLbl"><div class="v6-tf-quick-sum"><span id="tfQuickLbl">${st._prefs ? 'Your last choices' : 'Defaults'}</span><span id="tfQuickSum">${esc(quickSummary())}</span></div>
            <div class="v6-tf-quick-acts"><button type="button" class="v6-btn v6-btn-primary" data-quick aria-describedby="tfQuickSum">${st._prefs ? 'Build like last time' : 'Build with defaults'}</button><button type="button" class="v6-btn v6-btn-ghost" data-quickedit aria-label="Change what's included">Change</button></div></div>` : ''}`;
    }
    // UX-F-09 (batch 44, 24 Dec 2026): a predictable range calendar. Before: one tap had five outcomes (anchor, fill,
    // remove, extend, or silently replace the whole selection), start/end looked like the middle, the week always
    // began on Sunday, and the only guide was "Tap a selected day to remove it". Now: first tap = start, second = end
    // (a tap before the start restarts the range); a tap away from a 2+ day selection asks "Start new dates?";
    // start and end have rounded caps (shape, not colour) and say "start"/"end" to screen readers; a 14 px summary
    // above the grid says "Pick the last day" / "6–8 Jan · 3 days"; "Clear dates" is a 44 px text button;
    // arrow keys move between days (Home/End = week start/end, PageUp/PageDown = month); the week starts on the
    // locale's first day (Intl weekInfo, fallback by region).
    function firstWeekday() {   // 0 = Sunday … 6 = Saturday
        try {
            const L = new Intl.Locale(s2gUiLocale()); const wi = (typeof L.getWeekInfo === 'function' ? L.getWeekInfo() : L.weekInfo);
            if (wi && wi.firstDay) return wi.firstDay % 7;
            const r = (L.maximize().region || '').toUpperCase();
            return /^(US|CA|MX|BR|JP|KR|TW|HK|IL|IN|PH|ZA|SA|PE|CO|VE|GT|DO|PR|AR)$/.test(r) ? 0 : 1;
        } catch (_) { return 1; }
    }
    function rangeSummary(sel) {
        if (!sel.length) return 'Tap your first day';
        if (sel.length === 1) return st.open ? `Start ${fmtD(sel[0])} · pick the last day` : `${fmtD(sel[0])} · 1 day`;
        // group into runs so gaps read "6–8 and 12 Jan", not "4 days · 6, 7, 8, 12"
        const runs = []; sel.forEach((ds, i) => { if (i && (dObj(ds) - dObj(sel[i - 1])) / 864e5 === 1) runs[runs.length - 1].push(ds); else runs.push([ds]); });
        const md = { day: 'numeric', month: 'short' };
        const part = r => r.length === 1 ? fmtD(r[0], md) : `${fmtD(r[0], md)} – ${fmtD(r[r.length - 1], md)}`;
        return `${runs.map(part).join(runs.length === 2 ? ' and ' : ', ')} · ${sel.length} days`;
    }
    function calendar() {
        if (!st.cal) { const f = [...st.dates].sort()[0]; const b = f ? dObj(f) : new Date(); st.cal = { y: b.getFullYear(), m: b.getMonth() }; }
        const { y, m } = st.cal;
        const first = new Date(y, m, 1), days = new Date(y, m + 1, 0).getDate();
        const fw = firstWeekday(), lead = (first.getDay() - fw + 7) % 7, t = todayY();
        const sel = [...st.dates].sort();
        // roving focus: one day is in the Tab order (the focused/anchor/first selected day, else today or the 1st)
        const inMonth = ds => ds && ds.slice(0, 7) === ymd(first).slice(0, 7);
        let focus = [st.calFocus, st.anchor, sel[0], t].find(inMonth) || ymd(first);
        if (focus < t) focus = inMonth(t) ? t : focus;
        let cells = '';
        for (let i = 0; i < lead; i++) cells += '<span aria-hidden="true"></span>';
        for (let d = 1; d <= days; d++) {
            const dt = new Date(y, m, d), ds = ymd(dt); const on = st.dates.has(ds); const past = ds < t && !on;
            const prev = new Date(dt); prev.setDate(d - 1); const nxt = new Date(dt); nxt.setDate(d + 1);
            const isStart = on && !st.dates.has(ymd(prev)), isEnd = on && !st.dates.has(ymd(nxt)) && !(st.open && ds === st.anchor);
            const role = on ? (isStart && isEnd ? ', selected' : isStart ? ', selected, start' : isEnd ? ', selected, end' : ', selected') : '';
            cells += `<button type="button" class="v6-cal-d${on ? ' is-on' : ''}${isStart ? ' is-start' : ''}${isEnd ? ' is-end' : ''}${ds === t ? ' is-today' : ''}${ds === st.anchor && st.open ? ' is-anchor' : ''}" data-cal="${ds}" tabindex="${ds === focus ? 0 : -1}" ${past ? 'disabled' : ''} aria-pressed="${on}" aria-label="${fmtD(ds, { weekday: 'long', day: 'numeric', month: 'long' })}${role}${past ? ', past' : ''}${ds === t ? ', today' : ''}">${d}</button>`;
        }
        const label = rangeSummary(sel);
        const prevOk = new Date(y, m, 1) > new Date(new Date().getFullYear(), new Date().getMonth(), 1);
        const gapTip = !st.open && sel.length >= 2 && !st.tipSeen;
        return `<div class="v6-cal">
            <div class="v6-cal-sum"><span id="v6CalSum">${esc(label)}</span>${sel.length ? '<button type="button" data-calclear>Clear dates</button>' : ''}</div>
            <div class="v6-cal-head"><button type="button" data-calnav="-1" class="v6-x" aria-label="Previous month" ${prevOk ? '' : 'disabled'}><i class="fa-solid fa-chevron-left" aria-hidden="true"></i></button>
              <b>${first.toLocaleDateString(s2gUiLocale(), { month: 'long', year: 'numeric' })}</b>
              <button type="button" data-calnav="1" class="v6-x" aria-label="Next month"><i class="fa-solid fa-chevron-right" aria-hidden="true"></i></button></div>
            <div class="v6-cal-wk" aria-hidden="true">${[0, 1, 2, 3, 4, 5, 6].map(i => `<span>${new Date(2023, 0, 1 + ((i + fw) % 7)).toLocaleDateString(s2gUiLocale(), { weekday: 'narrow' })}</span>`).join('')}</div>
            <div class="v6-cal-grid">${cells}</div>
            ${gapTip ? '<em class="v6-tf-hint">Need a gap? Tap a selected day to take it out.</em>' : ''}</div>`;
    }
    // returns a Promise only when it has to ask (so the caller can re-paint after the answer)
    function tapDay(ds) {
        const MAXMSG = 'Trips can be up to 21 days · pick a last day within 3 weeks of the start';
        st.calFocus = ds;
        if (st.open && st.anchor) {
            if (ds > st.anchor) { const a = dObj(st.anchor), b = dObj(ds); const n = (b - a) / 864e5; if (n > 20) { toast(MAXMSG); return; } for (let i = 1; i <= n; i++) { const x = new Date(a); x.setDate(a.getDate() + i); st.dates.add(ymd(x)); } st.open = false; return; }
            if (ds === st.anchor) { st.open = false; return; }   // same day twice = a 1-day trip
            st.dates = new Set([ds]); st.anchor = ds; return;     // before the start → this is the new start
        }
        if (st.dates.has(ds)) { st.dates.delete(ds); st.open = false; st.tipSeen = true; return; }
        if (st.dates.size && !st.open) {
            // next to the current selection → extend
            const sel = [...st.dates].sort(); const lo = dObj(sel[0]), hi = dObj(sel[sel.length - 1]), d = dObj(ds);
            if ((lo - d) / 864e5 === 1 || (d - hi) / 864e5 === 1) { if (st.dates.size >= 21) { toast(MAXMSG); return; } st.dates.add(ds); return; }
            // away from a multi-day selection → ask before replacing it (one day is replaced without asking)
            if (st.dates.size >= 2 && has('v6Confirm')) {
                const was = rangeSummary(sel);
                return v6Confirm({ title: 'Start new dates?', body: `Your dates (${was.replace(' · ', ', ')}) will be replaced. ${fmtD(ds)} becomes the first day.`, action: 'New dates', cancel: 'Keep' })
                    .then(ok => { if (ok && st) { st.dates = new Set([ds]); st.anchor = ds; st.open = true; } });
            }
        }
        st.dates = new Set([ds]); st.anchor = ds; st.open = true;
    }
    function focusDay(ds) {
        const el = ds && $('v6TfBody') && $('v6TfBody').querySelector(`[data-cal="${ds}"]`);
        if (el && !el.disabled) try { el.focus({ preventScroll: true }); } catch (_) { el.focus(); }
    }
    function calPaint(ds, wantFocus) {   // re-paint without jumping the form back to the top
        const body = $('v6TfBody'), top = body ? body.scrollTop : 0;
        paint(); if (body) body.scrollTop = top;
        const live = $('v6TfLive'); if (live) live.textContent = ($('v6CalSum') || {}).textContent || '';
        if (wantFocus) focusDay(ds);
    }
    // UX-F-37 (batch 45): re-paint step 2 without jumping to the top and keep focus on the control just used
    // (before: every switch / pace / preset tap re-rendered the body, scrolled to the top and dropped focus)
    function repaintKeep(sel) {
        const body = $('v6TfBody'), top = body ? body.scrollTop : 0;
        paint(); if (body) body.scrollTop = top;
        const el = body && body.querySelector(sel); if (el) try { el.focus({ preventScroll: true }); } catch (_) {}
    }
    function moveFocus(ds, delta, unit) {
        const d = dObj(ds);
        if (unit === 'm') d.setMonth(d.getMonth() + delta); else d.setDate(d.getDate() + delta);
        const t = todayY(); let n = ymd(d); if (n < t) n = t;
        st.calFocus = n;
        const nd = dObj(n);
        if (nd.getFullYear() !== st.cal.y || nd.getMonth() !== st.cal.m) st.cal = { y: nd.getFullYear(), m: nd.getMonth() };
        calPaint(n, true);
    }

    // ── step 2: what to include ──────────────────────────────────────────────
    const TIMES_S = []; for (let m = 300; m <= 840; m += 30) TIMES_S.push(m);
    const TIMES_E = []; for (let m = 720; m <= 1560; m += 30) TIMES_E.push(m);
    function step2() {
        const cats = catsFor(st.city), fc = foodCount(st.city), e = st.errors;
        const all = cats.length && cats.every(c => st.cats.has(c.label.toLowerCase()));
        return `
          <div class="v6-tf-field"><span><span id="tfCatsLbl">Places</span> <i>· ${st.cats.size} of ${cats.length} types</i> <button class="v6-linkbtn" data-allcats>${all ? 'Clear' : 'Select all'}</button></span>
            <div class="v6-fchips" role="group" aria-labelledby="tfCatsLbl"${errAttr('cats')}>${cats.map(c => { const k = c.label.toLowerCase(), on = st.cats.has(k); return `<button class="v6-fchip${on ? ' is-on' : ''}" data-cat="${esc(k)}" aria-pressed="${on}">${esc(c.label)} <b>${c.n}</b></button>`; }).join('') || '<em class="v6-tf-hint">No saved spots in this city yet.</em>'}</div>
            ${errHtml('cats', e.cats)}
            <em class="v6-tf-hint">The planner picks the best of these for each day — order doesn't matter.</em></div>
          <div class="v6-tf-field"><span><span id="tfMealsLbl">Meals</span> <i>· ${fc} saved food spot${fc !== 1 ? 's' : ''} in ${esc(st.city)}</i></span>
            <div class="v6-grp" role="group" aria-labelledby="tfMealsLbl">${MEAL_KEYS.map(k => `<div class="v6-row v6-row-switch${fc ? '' : ' is-disabled'}"><span class="v6-row-main"><span class="v6-row-title" id="tfMeal-${k}">${k.charAt(0).toUpperCase() + k.slice(1)}</span><span class="v6-row-sub" id="tfMealSub-${k}">${{ breakfast: 'Around 8:30', lunch: '11:30–14:00, near where you are', dinner: '18:30–21:00' }[k]}</span></span>
              <button type="button" class="v6-switch" data-meal="${k}" role="switch" aria-checked="${!!st.meals[k] && fc > 0}" aria-labelledby="tfMeal-${k}" aria-describedby="tfMealSub-${k}${fc ? '' : ' tfMealHint'}" ${fc ? '' : 'aria-disabled="true"'}><span></span></button></div>`).join('')}</div>
            ${fc ? '' : '<em class="v6-tf-hint" id="tfMealHint">Save some food spots in this city to plan meals.</em>'}</div>
          <div class="v6-tf-field"><span id="tfPaceLbl">Pace</span>
            <div class="v6-seg v6-tf-seg" role="radiogroup" aria-labelledby="tfPaceLbl">${[['max', 'Full days', 'Up to 9 places'], ['relaxed', 'Relaxed', 'Up to 5 + a break']].map(([v, l, sub]) => `<button type="button" data-pace="${v}" role="radio" aria-checked="${st.pacing === v}" tabindex="${st.pacing === v ? 0 : -1}" class="${st.pacing === v ? 'is-on' : ''}"><b>${l}</b><small>${sub}</small></button>`).join('')}</div></div>
          <div class="v6-tf-field"><span id="tfTimesLbl">Day starts and ends</span>
            ${(() => { const P = [['Early', 480, 1200], ['Standard', 540, 1260], ['Late', 660, 1440], ['Night owl', 720, 1560]]; const anyOn = P.some(([, a, b]) => st.start === a && st.end === b);
              return `<div class="v6-fchips" role="radiogroup" aria-labelledby="tfTimesLbl">${P.map(([l, a, b], i) => { const on = st.start === a && st.end === b; return `<button type="button" class="v6-fchip${on ? ' is-on' : ''}" data-preset="${a},${b}" role="radio" aria-checked="${on}" tabindex="${on || (!anyOn && i === 0) ? 0 : -1}">${l} <b>${fmtT(a)}–${fmtT(b)}</b></button>`; }).join('')}</div>`; })()}
            <div class="v6-tf-times"><label><small>Start</small><select id="tfStart" class="v6-input"${errAttr('time')}>${TIMES_S.map(m => `<option value="${m}"${m === st.start ? ' selected' : ''}>${fmtT(m)}</option>`).join('')}</select></label>
              <label><small>End</small><select id="tfEnd" class="v6-input"${errAttr('time')}>${TIMES_E.map(m => `<option value="${m}"${m === st.end ? ' selected' : ''}>${fmtT(m)}${m >= 1440 ? ' (next day)' : ''}</option>`).join('')}</select></label></div>
            ${errHtml('time', e.time)}</div>`;
    }

    // ── step 3: preview / what changes ───────────────────────────────────────
    function step3() {
        const p = st.preview;
        // UX-F-22 (batch 46): planning can be stopped. Cancel (and Back) ignore the late result and return to step 2 with
        // every choice intact; a re-plan changes nothing until "Apply changes", so the previous plan is kept.
        // UX-0-15 (batch 59, 24 Dec 2026): the planning card uses the shared busy ring (.s2g-spin, same as s2gBusy) — was fa-spinner.
        if (!p || p.loading) return `<div class="v6-empty-card" role="status"><span class="s2g-spin" aria-hidden="true"></span><div class="v6-row-sub">Planning ${st.dates.size} day${st.dates.size !== 1 ? 's' : ''}…</div><button type="button" class="v6-btn v6-btn-ghost" data-plancancel>Cancel</button></div>`;
        if (p.error) return `<div class="v6-empty-card"><i class="fa-solid fa-triangle-exclamation"></i><div class="v6-row-title">${esc(p.error)}</div><button class="v6-btn v6-btn-ghost" data-retry>Try again</button></div>`;
        const days = p.days, n = days.reduce((a, d) => a + d.timeline.length, 0);
        const warn = [];
        (p.notes.trip || []).forEach(t => { if (!/^Days start from/.test(t)) warn.push(t); });
        Object.entries(p.notes.days || {}).forEach(([ds, arr]) => arr.filter(t => !/^Sunset/.test(t)).forEach(t => warn.push(`${fmtD(ds)}: ${t}`)));
        const d = p.diff;
        // UX-F-22 (batch 46, 24 Dec 2026): the counts open into the stops they count. Before: "5 stops get a new time or
        // day", "3 new stops" and at most 4 dropped names ("…"), and "Good to know" silently cut at 8 notes. Now: each
        // count is a 44 px disclosure (aria-expanded) listing every stop with old → new day and time, the dropped list is
        // complete, and notes over 8 end with "Show 3 more". New trips get the summary line of their choices + Change.
        const ex = st.exp3 || (st.exp3 = {});
        const disc3 = (k, ico, title, list) => !list.length ? `<div class="v6-row"><i class="fa-solid ${ico} v6-row-ico" aria-hidden="true"></i><span class="v6-row-main"><span class="v6-row-title">${title}</span></span></div>`
            : `<button type="button" class="v6-row v6-tf-x3" data-x3="${k}" aria-expanded="${!!ex[k]}" aria-controls="tfX3-${k}"><i class="fa-solid ${ico} v6-row-ico" aria-hidden="true"></i><span class="v6-row-main"><span class="v6-row-title">${title}</span></span><i class="fa-solid fa-chevron-down v6-row-ico v6-st-chev" aria-hidden="true"></i></button>
              <ul class="v6-tf-x3list" id="tfX3-${k}"${ex[k] ? '' : ' hidden'}>${list.map(r => `<li><b>${esc(r.name)}</b><span>${esc(r.txt)}</span></li>`).join('')}</ul>`;
        const NOTE_CAP = 8, notesShown = st.notesAll ? warn : warn.slice(0, NOTE_CAP);
        return `
          ${st.mode !== 'replan' ? `<div class="v6-tf-quick v6-tf-quick-3"><div class="v6-tf-quick-sum"><span>Planned with</span><span>${esc(quickSummary())}</span></div><button type="button" class="v6-btn v6-btn-ghost" data-quickedit3 aria-label="Change what's included">Change</button></div>` : ''}
          <div class="v6-ov-tot"><div><b>${days.length}</b><span>day${days.length !== 1 ? 's' : ''}</span></div><div><b>${n}</b><span>stops</span></div><div><b>${esc(p.baseLabel)}</b><span>start point</span></div></div>
          ${d ? `<div class="v6-gl">What changes</div><div class="v6-grp">
              ${d.kept ? `<div class="v6-row"><i class="fa-solid fa-lock v6-row-ico is-ok"></i><span class="v6-row-main"><span class="v6-row-title">Kept as they are</span><span class="v6-row-sub">${esc(d.keptTxt)}</span></span></div>` : ''}
              ${d.carried ? `<div class="v6-row"><i class="fa-regular fa-note-sticky v6-row-ico is-ok"></i><span class="v6-row-main"><span class="v6-row-title">Notes and tickets carried over</span><span class="v6-row-sub">${d.carried} stop${d.carried !== 1 ? 's' : ''}</span></span></div>` : ''}
              ${disc3('moved', 'fa-arrows-rotate', `${d.moved} stop${d.moved !== 1 ? 's get' : ' gets'} a new time or day`, d.movedList || [])}
              ${disc3('added', 'fa-plus', `${d.added} new stop${d.added !== 1 ? 's' : ''}`, d.addedList || [])}
              ${disc3('removed', 'fa-minus', `${d.removed} stop${d.removed !== 1 ? 's' : ''} dropped`, d.removedList || [])}
              ${d.lostDays.length ? `<div class="v6-row"><i class="fa-solid fa-triangle-exclamation v6-row-ico is-warn"></i><span class="v6-row-main"><span class="v6-row-title">Removed day${d.lostDays.length !== 1 ? 's' : ''} had progress</span><span class="v6-row-sub">${esc(d.lostDays.join(' · '))}</span></span></div>` : ''}
            </div><div class="v6-fhint">You can undo this right after.</div>` : ''}
          <div class="v6-gl">Days</div>
          <div class="v6-grp">${days.map((x, i) => `<div class="v6-row"><span class="v6-ov-date"><b>${dObj(x.date).getDate()}</b><small>${fmtD(x.date, { weekday: 'short' })}</small></span>
              <span class="v6-row-main"><span class="v6-row-title">Day ${i + 1} · ${x.timeline.length} stop${x.timeline.length !== 1 ? 's' : ''}</span><span class="v6-row-sub">${x.timeline.length ? `${fmtT(x.timeline[0].sch_start)}–${fmtT(x.timeline[x.timeline.length - 1].sch_end)} · ${esc((x.timeline.filter(t => !t._meal).length ? x.timeline.filter(t => !t._meal) : x.timeline).slice(0, 3).map(t => t.spot_name).join(', '))}` : 'Nothing fits this day'}</span></span></div>`).join('')}</div>
          ${warn.length ? `<div class="v6-gl">Good to know</div><div class="v6-grp">${notesShown.map(t => `<div class="v6-row"><i class="fa-solid fa-circle-info v6-row-ico" aria-hidden="true"></i><span class="v6-row-sub" style="color:var(--v6-text-2)">${esc(t)}</span></div>`).join('')}${warn.length > notesShown.length ? `<button type="button" class="v6-row v6-tf-more" data-morenotes>Show ${warn.length - notesShown.length} more</button>` : ''}</div>` : ''}`;
    }

    function bind(body) {
        const on = (id, ev, fn) => { const el = $(id); if (el) el[ev] = fn; };
        on('tfTitle', 'oninput', e => { st.title = e.target.value; saveDraft(); if (st.errors.title) { delete st.errors.title; setTitleErr(''); } });
        // UX-F-10: check the name when the field loses focus (UXH-31), updating only the error so focus isn't lost
        on('tfTitle', 'onblur', () => { if (!st || st.step !== 1) return; const m = titleError(); if (m) st.errors.title = m; else delete st.errors.title; setTitleErr(m); });
        on('tfCity', 'onchange', e => { if (st._autoTitle && st.title === st._autoTitle) { st.title = ''; st._autoTitle = null; } st.city = e.target.value; st.cats = new Set(catsFor(st.city).map(c => c.label.toLowerCase())); const fc = foodCount(st.city); st.meals = { breakfast: false, lunch: fc > 0, dinner: fc > 0 }; paint(); });
        on('tfBase', 'oninput', e => { st.baseText = e.target.value; saveDraft(); });
        on('tfStart', 'onchange', e => { st.start = +e.target.value; delete st.errors.time; paint(); });
        on('tfEnd', 'onchange', e => { st.end = +e.target.value; delete st.errors.time; paint(); });
        // UX-F-09 (batch 44): arrow keys move between days (roving tabindex), Home/End = week, PageUp/PageDown = month
        body.onkeydown = e => {
            // UX-F-37 (batch 45): arrows / Home / End move the choice inside the Pace and Day-times radio groups
            const rd = e.target.closest && e.target.closest('[role="radio"]');
            if (rd && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) {
                const all = [...rd.parentElement.querySelectorAll('[role="radio"]')], i = all.indexOf(rd);
                const n = e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : (i + (e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1) + all.length) % all.length;
                e.preventDefault(); all[n].click(); return;
            }
            const b = e.target.closest && e.target.closest('[data-cal]'); if (!b) return;
            const K = { ArrowLeft: [-1, 'd'], ArrowRight: [1, 'd'], ArrowUp: [-7, 'd'], ArrowDown: [7, 'd'], PageUp: [-1, 'm'], PageDown: [1, 'm'] }[e.key];
            const ds = b.dataset.cal;
            if (K) { e.preventDefault(); return moveFocus(ds, K[0], K[1]); }
            if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); const col = (dObj(ds).getDay() - firstWeekday() + 7) % 7; return moveFocus(ds, e.key === 'Home' ? -col : 6 - col, 'd'); }
        };
        body.onclick = e => {
            // UX-F-37 (batch 45): a tap anywhere on a meal row toggles its switch (batch 28 switch rows)
            const sr = !e.target.closest('button') && e.target.closest('.v6-row-switch');
            if (sr) { const sw = sr.querySelector('.v6-switch'); if (sw) sw.click(); return; }
            const b = e.target.closest('button'); if (!b || b.disabled) return;
            if (b.getAttribute('aria-disabled') === 'true') { const h = $('tfMealHint'); if (h) { h.classList.remove('is-flash'); void h.offsetWidth; h.classList.add('is-flash'); } return; }
            // UX-F-09 (batch 44): keep the scroll position and keyboard focus on the day; ask before replacing a range
            if (b.dataset.cal) { const ds = b.dataset.cal, kb = document.activeElement === b; const r = tapDay(ds); delete st.errors.dates; if (r && r.then) return r.then(() => { if (st && st.step === 1) calPaint(ds, true); }); return calPaint(ds, kb); }
            if (b.dataset.calnav) { const n = +b.dataset.calnav; let m = st.cal.m + n, y = st.cal.y; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } st.cal = { y, m }; calPaint(); const nb = $('v6TfBody').querySelector(`[data-calnav="${n}"]`); if (nb && !nb.disabled) nb.focus({ preventScroll: true }); return; }
            if (b.hasAttribute('data-calclear')) { st.dates = new Set(); st.open = false; st.anchor = null; calPaint(); const f = $('v6TfBody').querySelector('.v6-cal-d[tabindex="0"]'); if (f) f.focus({ preventScroll: true }); return; }
            if (b.dataset.cat) { const k = b.dataset.cat; st.cats.has(k) ? st.cats.delete(k) : st.cats.add(k); delete st.errors.cats; return paint(); }
            if (b.hasAttribute('data-allcats')) { const cs = catsFor(st.city).map(c => c.label.toLowerCase()); st.cats = cs.every(k => st.cats.has(k)) ? new Set() : new Set(cs); return paint(); }
            if (b.dataset.meal) { st.meals[b.dataset.meal] = !st.meals[b.dataset.meal]; return repaintKeep(`[data-meal="${b.dataset.meal}"]`); }
            if (b.dataset.pace) { st.pacing = b.dataset.pace; return repaintKeep(`[data-pace="${st.pacing}"]`); }
            if (b.dataset.preset) { const [a, z] = b.dataset.preset.split(',').map(Number); st.start = a; st.end = z; return repaintKeep(`[data-preset="${a},${z}"]`); }
            if (b.hasAttribute('data-retry')) return runPreview();
            // UX-F-22 (batch 46): stop planning, expand a count, show capped notes
            if (b.hasAttribute('data-plancancel')) { st._tok = (st._tok || 0) + 1; st.preview = null; st.step = 2; paint(); focusStep(); const lv = $('v6TfLive'); if (lv) lv.textContent = 'Planning stopped. Your choices are kept.'; return; }
            if (b.dataset.x3) { const k = b.dataset.x3; st.exp3 = st.exp3 || {}; st.exp3[k] = !st.exp3[k]; const l = $('tfX3-' + k); if (l) l.hidden = !st.exp3[k]; b.setAttribute('aria-expanded', String(!!st.exp3[k])); return; }
            if (b.hasAttribute('data-morenotes')) { st.notesAll = true; const body2 = $('v6TfBody'), top = body2.scrollTop; paint(); body2.scrollTop = top; return; }
            // UX-F-28 (batch 46): build with the shown choices / change them
            if (b.hasAttribute('data-quick')) return quickBuild();
            if (b.hasAttribute('data-quickedit')) return next();
            if (b.hasAttribute('data-quickedit3')) { st._tok = (st._tok || 0) + 1; st.step = 2; paint(); focusStep(); return; }
            if (b.hasAttribute('data-draftclear')) return clearDraftNow();   // UX-F-29 (batch 45)
        };
    }

    // ── validation + navigation ──────────────────────────────────────────────
    function titleError() {
        const typed = (st.title || '').trim(), t = typed || ($('tfTitle') && $('tfTitle').placeholder) || '';
        if (t.length < 3) return 'Use at least 3 characters';
        if (itins().some(i => i.id !== st.editId && String(i.title || '').trim().toLowerCase() === t.toLowerCase()))
            return typed ? 'You already have a trip with this name. Add a month or a year.' : `You already have a trip called “${t}”. Type a different name, e.g. add a year.`;
        return '';
    }
    function setTitleErr(msg) {
        const inp = $('tfTitle'); if (!inp) return;
        const old = $('tfErr-title'); if (old) old.remove();
        if (msg) { inp.insertAdjacentHTML('afterend', errHtml('title', msg)); inp.setAttribute('aria-invalid', 'true'); inp.setAttribute('aria-describedby', 'tfErr-title'); }
        else { inp.removeAttribute('aria-invalid'); inp.removeAttribute('aria-describedby'); }
    }
    function validate(step) {
        const e = {};
        if (step === 1) {
            const t = (st.title || '').trim() || ($('tfTitle') && $('tfTitle').placeholder) || '';
            const te = titleError(); if (te) e.title = te;
            if (!st.dates.size) e.dates = 'Pick at least one day';
            // UX-F-34 (batch 22, 21 Dec 2026): remember an automatic name so changing the city later renames it.
            // Before: going back and switching Spain → Paris still built "Spain in December".
            if (!e.title) { if (!(st.title || '').trim()) st._autoTitle = t; st.title = t; }
        }
        if (step === 2) {
            if (!st.cats.size && !Object.values(st.meals).some(Boolean)) e.cats = 'Pick at least one type of place';
            if (st.end - st.start < 120) e.time = 'Leave at least 2 hours between start and end';
        }
        st.errors = e;
        return !Object.keys(e).length;
    }
    async function next() {
        if (st.step < 3) {
            if (!validate(st.step)) { paint(); const f = $('v6TfBody').querySelector('.v6-tf-err'); if (f) f.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
            st.step++; paint(); focusStep();
            if (st.step === 3) runPreview();
            return;
        }
        commit();
    }
    function quickBuild() {   // UX-F-28 (batch 46): step 1 → preview with the remembered choices (still checked)
        if (!validate(1)) { paint(); const f = $('v6TfBody').querySelector('.v6-tf-err'); if (f) f.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
        if (!validate(2)) { st.step = 2; paint(); focusStep(); return; }
        st.step = 3; paint(); focusStep(); runPreview();
    }
    function cfgFromState() {
        const catLabels = catsFor(st.city).filter(c => st.cats.has(c.label.toLowerCase())).map(c => c.label);
        return { city: st.city, dates: [...st.dates].sort(), categories: catLabels, meals: MEAL_KEYS.filter(k => st.meals[k] && foodCount(st.city) > 0),
            pacing: st.pacing, start: st.start, end: st.end, baseText: st.baseText.trim() };
    }

    // ════════════════════════════════════════════════════════════════════
    //  RE-PLAN THAT KEEPS PROGRESS
    // ════════════════════════════════════════════════════════════════════
    const fixed = x => x.isDone || x._pinned || x._bookedTime != null;
    const hasUserStuff = x => USER_FIELDS.slice(0, 5).some(k => x[k] != null && x[k] !== '') || /^Added by you|^From a shared trip/.test(x._reason || '');
    // locked (done / booked / pinned) per date + what must not be re-placed
    function lockPlan(old, dates) {
        const fixedByDate = {}, exclude = new Set();
        (old.days || []).forEach(d => (d.timeline || []).forEach(x => {
            if (x.isSkipped) { exclude.add(String(x.rowid)); return; }
            if (!fixed(x) || !dates.includes(d.date)) return;
            (fixedByDate[d.date] = fixedByDate[d.date] || []).push({ time: x.sch_start, dur: Math.max(10, x.sch_end - x.sch_start), item: I() ? I().hydrate(x) : x });
            exclude.add(String(x.rowid));
        }));
        return { fixedByDate, exclude };
    }
    // put the user's own data back onto the new plan
    function mergeInto(old, days) {
        const oldById = new Map(); (old.days || []).forEach(d => (d.timeline || []).forEach(x => oldById.set(String(x.rowid) + '|' + d.date, x)));
        const anyById = new Map(); (old.days || []).forEach(d => (d.timeline || []).forEach(x => { if (!anyById.has(String(x.rowid))) anyById.set(String(x.rowid), x); }));
        let carried = 0;
        days.forEach(d => {
            d.timeline = d.timeline.map(n => {
                const same = oldById.get(String(n.rowid) + '|' + d.date);
                if (same && fixed(same)) return Object.assign({}, same, { _travelMin: n._travelMin, _travelMode: n._travelMode });   // locked: exactly as it was
                const o = same || anyById.get(String(n.rowid));
                if (o) { let c = false; USER_FIELDS.forEach(k => { if (o[k] != null && o[k] !== '') { n[k] = o[k]; if (k !== 'priority') c = true; } }); if (c) carried++; }
                return n;
            });
            const od = (old.days || []).find(x => x.date === d.date && !x.isSuggested);
            if (od) { if (od.name) d.name = od.name; if (od.note) d.note = od.note; if (od.isDayTrip) d.isDayTrip = true;
                // skipped stops stay visible on their day
                (od.timeline || []).filter(x => x.isSkipped).forEach(x => d.timeline.push(x));
            }
        });
        // stops you added / annotated that the new plan didn't pick: put them back
        const placed = new Set(days.flatMap(d => d.timeline.map(x => String(x.rowid))));
        const back = [];
        (old.days || []).forEach(d => (d.timeline || []).forEach(x => {
            if (placed.has(String(x.rowid)) || x.isSkipped || fixed(x) || !hasUserStuff(x)) return;
            const target = days.find(n => n.date === d.date) || days[0]; if (!target) return;
            back.push({ x: Object.assign({}, x), target });
        }));
        back.forEach(({ x, target }) => {
            if (I()) { const k = I().bestSlot(old, target, x); target.timeline.splice(k, 0, x); I().retime(old, target, I().firstStart(target, old)); }
            else target.timeline.push(x);
            placed.add(String(x.rowid)); carried++;
        });
        days.forEach(d => d.timeline.sort((a, b) => a.sch_start - b.sch_start));
        return carried;
    }
    function diffOf(old, days, dates) {
        const before = new Map(), after = new Map();
        (old.days || []).forEach(d => (d.timeline || []).forEach(x => { if (!x.isSkipped) before.set(String(x.rowid), { d: d.date, t: x.sch_start, x }); }));
        days.forEach(d => d.timeline.forEach(x => { if (!x.isSkipped) after.set(String(x.rowid), { d: d.date, t: x.sch_start, x }); }));
        let moved = 0, added = 0; const removedNames = [];
        // UX-F-22 (batch 46): keep the stops behind each count, with old and new day/time
        const when = (ds, t) => `${fmtD(ds)} · ${fmtT(t)}`, nm = x => (I() ? I().hydrate(x) : x).spot_name || x.spot_name || 'Stop';
        const movedList = [], addedList = [], removedList = [];
        after.forEach((v, k) => { const b = before.get(k);
            if (!b) { added++; addedList.push({ name: nm(v.x), txt: when(v.d, v.t) }); }
            else if (b.d !== v.d || Math.abs(b.t - v.t) >= 15) { moved++; movedList.push({ name: nm(b.x), txt: `${when(b.d, b.t)} → ${b.d === v.d ? fmtT(v.t) : when(v.d, v.t)}` }); } });
        before.forEach((v, k) => { if (!after.has(k)) { removedNames.push(v.x.spot_name); removedList.push({ name: nm(v.x), txt: `was ${when(v.d, v.t)}` }); } });
        let done = 0, booked = 0, pinned = 0;
        (old.days || []).forEach(d => (d.timeline || []).forEach(x => { if (!dates.includes(d.date)) return; if (x.isDone) done++; else if (x._bookedTime != null) booked++; else if (x._pinned) pinned++; }));
        const lostDays = (old.days || []).filter(d => !d.isSuggested && d.date && !dates.includes(d.date) && (d.timeline || []).some(x => x.isDone || hasUserStuff(x) || fixed(x)))
            .map(d => `${fmtD(d.date)}: ${(d.timeline || []).filter(x => x.isDone).length} done`);
        const keptTxt = [done && `${done} done`, booked && `${booked} booked`, pinned && `${pinned} fixed time`].filter(Boolean).join(' · ');
        return { kept: done + booked + pinned, keptTxt, moved, added, removed: removedNames.length, removedNames, lostDays, movedList, addedList, removedList };
    }

    async function runPreview() {
        st.preview = { loading: true }; st.exp3 = {}; st.notesAll = false; paint();
        const tok = st._tok = (st._tok || 0) + 1;   // UX-F-22 (batch 46): a cancelled or superseded plan is ignored
        const cfg = cfgFromState();
        try {
            const old = st.editId ? itins().find(i => i.id === st.editId) : null;
            if (old) Object.assign(cfg, lockPlan(old, cfg.dates));
            const { plan, base } = await window.v6PlanFromConfig(cfg);
            if (!st || st.step !== 3 || st._tok !== tok) return;
            const days = plan.days.map(d => ({ date: d.date, timeline: d.timeline }));
            let diff = null;
            if (old) { const carried = mergeInto(old, days); diff = diffOf(old, days, cfg.dates); diff.carried = carried; }
            const total = days.reduce((a, d) => a + d.timeline.length, 0);
            if (!total) { st.preview = { error: `Nothing in ${st.city} matches — try more types of places or other dates` }; return paint(); }
            st.preview = { days, notes: plan.notes, base, diff, cfg, baseLabel: base ? (base.source === 'centre' ? 'City centre' : base.label) : '—' };
        } catch (err) {
            console.error('[Trip form] preview failed', err);
            if (!st || st.step !== 3 || st._tok !== tok) return;
            st.preview = { error: 'Something went wrong while planning. Try again.' };
        }
        paint();
    }

    function commit() {
        const p = st.preview; if (!p || !p.days) return;
        const cfg = p.cfg, base = p.base;
        savePrefs(cfg);   // UX-F-28 (batch 46): the next new trip starts from these choices
        const config = { dates: cfg.dates, categories: cfg.categories.concat(cfg.meals.map(() => 'Food')), meals: cfg.meals, pacing: cfg.pacing, start: cfg.start, end: cfg.end,
            base: base ? { label: base.label, lat: base.lat, lon: base.lon, source: base.source, input: cfg.baseText } : null, engine: 'v6' };
        let it;
        if (st.mode === 'replan') {
            it = itins().find(i => i.id === st.editId); if (!it) return;
            const undo = JSON.stringify({ title: it.title, city: it.city, days: it.days, config: it.config, _planNotes: it._planNotes });
            it.title = st.title.trim(); it.city = cfg.city; it.days = p.days; it.config = config; it._planNotes = p.notes;
            ['_recalcBaseSnapshot', '_preRecalcSnapshot', '_pendingSuggestedDays', '_recalcMoveGuidance'].forEach(k => { it[k] = null; });
            it._suggestedBanner = { active: false, count: 0 };
            if (has('syncItineraryToCloud')) syncItineraryToCloud(it, 'save');
            close();
            if (has('openItineraryDetailView')) { openItineraryDetailView(it.id); }
            snack(`“${it.title}” updated`, 'Undo', () => { Object.assign(it, JSON.parse(undo)); if (has('syncItineraryToCloud')) syncItineraryToCloud(it, 'save'); if (I()) I().render(); toast('Back to the earlier plan'); }, 9000);
            return;
        }
        clearDraft();   // UX-F-29 (batch 45): built → the draft is done
        it = { id: Date.now().toString(), title: st.title.trim(), city: cfg.city, user: (typeof currentUser !== 'undefined') ? currentUser : null, days: p.days, config, _planNotes: p.notes };
        savedItineraries.push(it);
        if (has('syncItineraryToCloud')) syncItineraryToCloud(it, 'save');
        if (has('s2gJourneyMark')) s2gJourneyMark('firstTripAt');   // UX-0-17 (batch 48, 24 Dec 2026): time to first trip, this phone only
        const keep = st.keepSpot;
        close();
        // UX-F-34 (batch 22): coming from the map, land on the new trip in the Itinerary tab
        if (keep && has('switchMasterMenuDashboardTab')) { try { if (activeTabID !== 'itinerary') switchMasterMenuDashboardTab('itinerary'); } catch (_) {} }
        if (has('openItineraryDetailView')) openItineraryDetailView(it.id);
        if (keep && has('v6ItinOfferSpot')) v6ItinOfferSpot(it.id, keep);   // UX-F-34 (batch 22)
        toast(`“${it.title}” is ready · ${p.days.length} day${p.days.length !== 1 ? 's' : ''}, ${p.days.reduce((a, d) => a + d.timeline.length, 0)} stops`, 3500);
    }
    function close() { $('v6TfSheet').classList.remove('is-open'); $('v6TfOverlay').classList.add('hidden'); st = null; }

    // ── plan one day again (keeps its locked stops) ─────────────────────────
    async function planDayAgain(id, di) {
        const it = itins().find(i => i.id === id); const day = it && it.days[di]; if (!day) return;
        const s0 = fromItin(it, 'replan');
        const cfg = Object.assign({ city: it.city, dates: [day.date], categories: catsFor(it.city).filter(c => s0.cats.has(c.label.toLowerCase())).map(c => c.label),
            meals: MEAL_KEYS.filter(k => s0.meals[k]), pacing: s0.pacing, start: s0.start, end: s0.end, baseText: '', base: it.config && it.config.base }, lockPlan(it, [day.date]));
        // don't reuse stops planned on other days
        it.days.forEach((d, k) => { if (k !== di) (d.timeline || []).forEach(x => cfg.exclude.add(String(x.rowid))); });
        toast('Planning this day…', 1500);
        try {
            const { plan } = await window.v6PlanFromConfig(cfg);
            const days = [{ date: day.date, timeline: plan.days[0] ? plan.days[0].timeline : [] }];
            mergeInto({ days: [day], config: it.config }, days);
            const before = JSON.stringify(it.days);
            it.days[di] = Object.assign({}, day, { timeline: days[0].timeline });
            if (has('syncItineraryToCloud')) syncItineraryToCloud(it, 'save');
            if (I()) I().render();
            snack(`Day ${di + 1} planned again · ${days[0].timeline.length} stops`, 'Undo', () => { it.days = JSON.parse(before); if (has('syncItineraryToCloud')) syncItineraryToCloud(it, 'save'); if (I()) I().render(); toast('Undone'); }, 9000);
        } catch (e) { console.error(e); if (has('v6Alert')) v6Alert('Couldn\'t plan this day', 'Something went wrong. Your day was not changed.', 'warn'); }
    }

    // ── edit details: never re-plans ────────────────────────────────────────
    function editDetails(id) {
        const it = itins().find(i => i.id === id); if (!it || !I()) return;
        const b = it.config && it.config.base && it.config.base.source !== 'centre' ? (it.config.base.input || it.config.base.label) : '';
        I().openSheet('Edit trip details', `
          <label class="v6-tf-field"><span>Trip name</span><input id="edTitle" class="v6-input" maxlength="60" value="${esc(it.title)}"><em id="edTitleErr" class="v6-tf-err" hidden></em></label>
          <label class="v6-tf-field"><span>Staying at</span><input id="edBase" class="v6-input" list="edBaseList" value="${esc(b)}" placeholder="Blank = city centre" autocomplete="off">
            <datalist id="edBaseList"><option value="My location"></option>${spots().filter(s => s.city === it.city && parseFloat(s.latitude)).slice(0, 150).map(s => `<option value="${esc(s.spot_name)}"></option>`).join('')}</datalist>
            <em class="v6-tf-hint">Travel times update. Stops keep their order — use Change dates and places to reorder around a new base.</em></label>
          <div class="v6-fhint">Dates: add or remove days from the day strip (+) or a day's options. To change places, meals or pace, use Change dates and places — your visited, booked and noted stops are kept.</div>
          <button class="v6-btn v6-btn-primary v6-btn-block" id="edSave">Save</button>`, body => {
            $('edSave').onclick = async () => {
                const t = $('edTitle').value.trim();
                const err = t.length < 3 ? 'Use at least 3 characters' : itins().some(i => i.id !== id && String(i.title || '').trim().toLowerCase() === t.toLowerCase()) ? 'You already have a trip with this name' : '';
                if (err) { $('edTitleErr').textContent = err; $('edTitleErr').hidden = false; return; }
                const nb = $('edBase').value.trim();
                $('edSave').disabled = true; $('edSave').textContent = 'Saving…';
                it.title = t;
                if (nb !== b) {
                    const base = await window.v6Planner.resolveBase(nb, it.city, spots().filter(s => s.city === it.city));
                    it.config = it.config || {};
                    it.config.base = base ? { label: base.label, lat: base.lat, lon: base.lon, source: base.source, input: nb } : null;
                    if (base && base.failed) toast(`Couldn't find “${base.failed}” — using the city centre`, 4000);
                }
                if (has('syncItineraryToCloud')) syncItineraryToCloud(it, 'save');
                I().closeSheet(); I().render(); toast('Trip details saved');
            };
        });
    }
    function duplicate(id) {
        const it = itins().find(i => i.id === id); if (!it) return;
        const copy = JSON.parse(JSON.stringify(it));
        copy.id = Date.now().toString();
        let t = `${it.title} (copy)`, n = 2; while (itins().some(i => i.title === t)) t = `${it.title} (copy ${n++})`;
        copy.title = t; copy.starred = false;
        copy.days.forEach(d => (d.timeline || []).forEach(x => { x.isDone = false; x.isSkipped = false; delete x._ticketCode; delete x._ticketUrl; delete x._bookedTime; }));
        ['_recalcBaseSnapshot', '_preRecalcSnapshot', '_pendingSuggestedDays', '_recalcMoveGuidance', 'updatedAt'].forEach(k => delete copy[k]);
        copy._suggestedBanner = { active: false, count: 0 };
        savedItineraries.push(copy);
        if (has('syncItineraryToCloud')) syncItineraryToCloud(copy, 'save');
        if (has('openItineraryDetailView')) openItineraryDetailView(copy.id);
        toast(`Copied as “${t}” — progress and tickets cleared`, 3500);
    }

    // ════════════════════════════════════════════════════════════════════
    //  HOOKS
    // ════════════════════════════════════════════════════════════════════
    function hook() {
        // UX-F-30 (batch 12, 18 Dec 2026): never open an empty form. Before: with 0 saved spots the City select was
        // empty and step 2 said "No saved spots in this city yet". Now: explain and offer the Map instead.
        window.openItineraryCreationDrawerForm = (opts) => {
            if (!cities().length) {
                if (has('v6Confirm')) v6Confirm({ title: 'Save a few spots first', body: 'Trips are built from the spots you save. Save some spots on the map, then come back to plan days.', action: 'Go to the map', cancel: 'Not now' })
                    .then(ok => { if (ok && has('v6GoSaveFirstSpots')) v6GoSaveFirstSpots(); });
                else toast('Save a few spots first');
                return;
            }
            // UX-F-34 (batch 22): optional { city, keepSpot } from the map's "Add to trip" when there is no trip for that city
            const o = opts && typeof opts === 'object' && !(opts instanceof Event) ? opts : null;
            openForm(loadDraft(o) || freshState(o && o.city ? { city: o.city, keepSpot: o.keepSpot || null } : null));   // UX-F-29 (batch 45)
        };
        window.openEditItineraryModal = id => { const it = itins().find(i => i.id === id); if (it) openForm(fromItin(it, 'replan')); };
        window.v6TripPlanAgain = id => { const it = itins().find(i => i.id === id); if (it) openForm(fromItin(it, 'again')); };
        window.v6TripEditDetails = id => editDetails(id || (typeof activeItineraryId !== 'undefined' ? activeItineraryId : null));
        window.v6TripDuplicate = id => duplicate(id || activeItineraryId);
        window.v6PlanDayAgain = planDayAgain;
        // honest feedback: success → toast; problems → a clear dialog (never "Missing Information" for good news)
        window.showFormErrorSpeechBubble = function (msgs) {
            const list = (Array.isArray(msgs) ? msgs : [msgs]).map(String);
            if (list.length === 1 && /created|rebuilt|re-planned|added to your trip|days? added|swapped/i.test(list[0])) return toast(list[0].replace(/!$/, ''), 3500);
            if (has('v6Alert')) v6Alert(list.length > 1 ? 'A few things to fix' : 'Check this', list.join('\n'), 'warn'); else alert(list.join('\n'));
        };
        // disabled Recalculate says why
        const openMenu = window.openItinDetailMenuDrawer;
        if (typeof openMenu === 'function' && !openMenu.__v6tf) {
            window.openItinDetailMenuDrawer = function () {
                const r = openMenu.apply(this, arguments);
                const it = (has('getActiveItinerary') && getActiveItinerary()) || null;
                const btn = $('itinBurgerRecalcBtn'); const sub = btn && btn.querySelector('.v6-row-sub');
                if (btn && sub && it && I()) {
                    const ti = I().tripInfo(it);
                    // UX-F-16 (batch 12): subtitle no longer borrows the "re-plan" verb; old name shown for one release
                    sub.textContent = !btn.disabled ? 'Fits what\'s left into today and later days · was Recalculate'
                        : it._recalcBaseSnapshot || it._preRecalcSnapshot ? 'Undo the last move first'
                        : ti.status === 'upcoming' ? 'Works once your trip has started'
                        : ti.status === 'past' ? 'This trip has ended — use Change dates and places' : 'Nothing to move right now';
                }
                return r;
            };
            window.openItinDetailMenuDrawer.__v6tf = true;
        }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hook); else hook();
})();
