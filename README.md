# Save2GO---V5
Save2GO - V5

Save the places you find and turn them into day plans you can follow offline. A vanilla JS PWA (Leaflet map, localStorage, service worker `sw.js`) with a Google Apps Script + Google Sheet backend.

## Before you deploy

1. **Apps Script:** if `google_sheet_appscript.gs.txt` changed, redeploy it as a new version of the *same* deployment — steps, changes and the post-deploy test list are in [`APPS_SCRIPT_CHANGES.md`](APPS_SCRIPT_CHANGES.md).
2. **Service worker:** bump `CACHE_VERSION` in `sw.js` when any app file changes, so phones get "Update ready · Reload".
3. **Tailwind:** if you added a new Tailwind class, rebuild `tailwind.build.css` (below).
4. **QA:** run [`QA_DEVICE_CHECKLIST.md`](QA_DEVICE_CHECKLIST.md) — §1 right after the Apps Script redeploy, then §2–§5 on a real iPhone, Android phone and Windows high contrast. §6 is the 5-user research and §7 the usage review on 24 Mar 2027.

Never run the admin purge or "Delete my profile" on real data while testing.

## Rebuilding tailwind.build.css

The Tailwind CDN runtime was replaced in batch 54 by a precompiled stylesheet, `tailwind.build.css` (Tailwind 3.4.17, linked at the end of `<head>` in `index.html`, after `style.css`, so the cascade order is unchanged). **Adding a new Tailwind class in HTML or JS? Rebuild, or the class won't exist.** (Same steps as the comment in the `index.html` head.)

1. In a scratch folder **outside** the project: `npm i -D tailwindcss@3.4.17`
2. Create `tailwind.config.js` there:
   ```js
   module.exports = { content: ['<project>/index.html', '<project>/*.js'], theme: { extend: {} } };
   ```
3. Create `in.css` there:
   ```css
   @tailwind base; @tailwind components; @tailwind utilities;
   ```
4. Build: `npx tailwindcss -c tailwind.config.js -i in.css -o <project>/tailwind.build.css --minify`
5. Bump `CACHE_VERSION` in `sw.js` (the file is precached).

Rollback: put `<script src="https://cdn.tailwindcss.com"></script>` back in the `index.html` head and delete the `tailwind.build.css` `<link>` before `</head>`.

## Project docs

- `UX_BACKLOG.md` — every UX item with status; the parked list (closed 24 Dec 2026) near the top.
- `UX_CHANGELOG.md` — each batch as before → after, with screenshots in `ux-changes/`.
- `USER_FLOWS.md` — what the app does, with the issue register.
- `ux-skills/DESIGN_SYSTEM.md` — tokens, state table, feedback components, overlay slots.
- `APPS_SCRIPT_CHANGES.md` — backend changes and how to redeploy.
- `QA_DEVICE_CHECKLIST.md` — real-device, live-deploy and user-research checks.
