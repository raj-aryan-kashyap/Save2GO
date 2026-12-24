# Apps Script changes — batch 57 (24 Dec 2026), script v3.6.0

File: `google_sheet_appscript.gs.txt`. Nothing here is live until you redeploy (steps below). The app already works with both the old and the new script: it notices the new one from `api: 57` in its replies and falls back when the old one answers.

## How to redeploy

1. Open the Google Sheet › **Extensions › Apps Script**.
2. Select all of the code in the editor and replace it with the full contents of `google_sheet_appscript.gs.txt`. Save (⌘S).
3. **Deploy › Manage deployments** › select the existing web-app deployment › **Edit** (pencil) › **Version: New version** › **Deploy**.
   Keep the same deployment so the URL in `aap.js` stays the same. Don't create a new deployment (that makes a new URL).
4. If Google asks for permission again, review and allow it. `LockService` is new in this version and doesn't need extra access.
5. The `onEdit` trigger (Maps link → coordinates) is an installable trigger. If it was set up before, it keeps working; it now finds the Maps column (see §5).

## Changes

### 1 · `check_user` (UX-A-07)
- GET `?action=check_user&name=Maya` or POST `{action:"check_user", name}` → `{result:"success", exists:true|false, name:"Maya"|"", api:57}`. Names are trimmed, inner spaces collapsed, case-insensitive. Only the one name comes back, never the list.
- Why: `get_users` gives every profile name to anyone with the script URL. `get_users` stays so older app versions keep working.
- App: launch, "Use another profile", offline-profile sync, creating a name and typing a name all use `check_user`. With the old script, `check_user` comes back as the spot list (unknown GET actions fall through to it), so the app uses `get_users` instead.

### 2 · `rename_user` made safe (UX-A-30)
- Refuses a new name that belongs to another profile → `{result:"error", code:"name_taken"}`. A capitalisation fix of your own name is allowed.
- Old name not in RegisteredUsers → `{result:"error", code:"not_found"}`. Before, it **appended** the new name.
- Renames the registry row in place, then moves every ItineraryVault row whose column A is the old name to the new name (tombstones included). If the same trip id is already under the new name, the newer copy (by `last_updated`) is kept in that row and the older duplicate row is deleted.
- Reply `{result:"success", trips_moved, duplicates_merged, api}`. The app shows "Renamed to X · N trips moved".
- Why: trips stayed online under the old name, and a taken name could be overwritten.

### 3 · Idempotent adds + `added_by` (UX-E-26, UX-E-29, UX-E-28)
- `append_new_spot` stores the app's `client_id`. If a row with that `client_id` already exists (a retry after a lost reply), nothing is appended and the reply is `{result:"success", id:<existing>, client_id, duplicate:true}`. Otherwise `{result:"success", id, client_id, api}`.
- `ai_assist_write` does the same per spot (`data[i].client_id`) and adds `items:[{id, client_id, duplicate}]` to the reply (`newIds` and `count` are unchanged).
- Both write `added_by` = the `user` the app sent ("" if none). The spot list returns `added_by`.
- A script lock wraps the id + duplicate check so two adds arriving together can't get the same id.

### 4 · `client_id` echo on every spot write (UX-E-01, register I-13)
- `update_status`, `toggle_priority`, `update_spot`, `remove_spot`, `restore_spot` reply `{result, id, client_id, api}`. `client_id` is the request's own (or "" from an old app).
- `remove_spot` writes `removed_by` = the app's `user` ("" if none; before, it was "Unknown Explorer").
- App: each queued change (`s2g_spot_writes`, `s2g_spot_adds`, `s2g_spot_edits`) is confirmed only by a reply with its own client_id. A reply with no client_id (the old script) still counts.

### 5 · Maps link bug (UX-E-28)
- Header keys are lower-cased with spaces, `_` and `-` removed, so the column `maps_url` is the key `mapsurl`. The code asked for `maps_url` in three places, so:
  - the spot list sent `maps_url: ""` for every spot (683 of 683),
  - `append_new_spot` never wrote the Maps link,
  - the `onEdit` trigger never ran.
- All three now use `mapsurl` (and still accept `maps_url`). `parsed_query` had the same bug and is fixed the same way.
- After the redeploy, spots that have a Maps link show **Open in Maps** enabled. The app only opens `http(s)` links. Otherwise it uses the coordinates, and if there are none it says "No map location saved".

### 6 · Trip delete tombstones (UX-F-27 / UX-F-35)
- `sync_itinerary` with `method:"delete"` no longer deletes the row. It clears the data cell, sets `last_updated`, and writes the time into a new `deleted_at` column. A later `save` of the same trip id (Restore / Undo) writes the data again and clears `deleted_at`.
- `get_itineraries` never returns tombstoned rows as trips. With `&tombstones=1` the reply is `{itineraries:[…], tombstones:[{id, deleted_at}], api}`. Without it, the reply is the same plain array as before.
- Replies now say `{result:"success", method, itin_id, deleted_at?, api}`. The app's trip sync still uses no-cors, so it doesn't read them yet.
- Known limit: a phone that still holds the trip and saves it again brings it back. That is the client half: drop local trips whose tombstone is newer than their last edit (batch 58). The app already collects tombstones in `window.s2gTripTombstones`.

### 7 · Admin purge keeps profiles (UX-A-13)
- Needs `confirm:"PURGE"` as well as the admin password. Without it the reply is `{result:"error", code:"confirm_required"}` and nothing is deleted. A missing or blank password in AppConfig also fails now.
- Deletes **only the History log rows**. RegisteredUsers, ItineraryVault and mastervault are never touched (before, every profile was deleted).
- Reply `{result:"success", history_rows_deleted, users_kept, api}`. The app sends `confirm:"PURGE"` and shows the counts.

### 8 · `delete_my_profile` (UX-0-22)
- POST `{action:"delete_my_profile", user:"Maya", confirm_name:"maya"}`. `confirm_name` must match `user` (trimmed, case-insensitive), or the reply is `code:"confirm_mismatch"` and nothing is deleted.
- Deletes that profile's ItineraryVault rows (column A, tombstones included) and its RegisteredUsers row. Spots are shared and are never touched. A History line records the deletion, and earlier History rows that mention the name stay.
- Reply `{result:"success", trips_deleted, profile_deleted:0|1, api}`. The "Delete my profile" button in Privacy and data comes in batch 58.

## New columns (added automatically at the right end of row 1, only when first needed)

| Sheet | Column | Added by | Holds |
|---|---|---|---|
| mastervault | `client_id` | first add from an app that sends one | the app's id for that add |
| mastervault | `added_by` | first add after redeploy | profile name ("" when unknown) |
| mastervault | `removed_at`, `removed_by` | first remove (batch 56) | unchanged |
| ItineraryVault | `deleted_at` (column F) | first trip delete | time of delete; empty = live trip |

Existing columns and rows are never moved. Old rows simply have these cells empty.

## Post-deploy test list (use a test spot and a test profile)

1. Paste the console self-check below into the app (it only reads). Expect `check_user` = OK, `api` = 57, and some spots with a Maps link.
2. Open a spot that has a Google Maps link → **Open in Maps** opens it.
3. Add a spot from the app → the new Sheet row has the Maps link, `client_id` and `added_by` filled. Open its card → "Added by you".
4. Star and unstar a spot → the row's star clears with no "Not saved".
5. Remove the test spot, wait 11 s → the row has `removed_at` and `removed_by`. Restore it from Recently removed → both are cleared.
6. Delete a test trip, wait for the Undo window to pass → its ItineraryVault row has `deleted_at`, an empty data cell and the trip is gone from the app. Restore it from Recently deleted → `deleted_at` is cleared.
7. Rename a test profile → "Renamed to … · N trips moved", and the ItineraryVault column A shows the new name. Try renaming to an existing name → refused, nothing changed.
8. (Admin, optional) Purge → the result shows "N history rows deleted. Profiles kept: M." and RegisteredUsers is unchanged.

## Console self-check (read-only)

Open the app, open the browser console, paste and press Enter. It only makes GET requests (no writes).

```js
(async () => {
  const U = (typeof BACKEND_URL !== 'undefined') ? BACKEND_URL : API_URL;
  const me = localStorage.getItem('compass_user') || 'check';
  const get = async q => (await fetch(U + q)).json();
  const out = {};
  const c = await get('?action=check_user&name=' + encodeURIComponent(me));
  out.check_user = (c && typeof c.exists === 'boolean') ? `OK (exists: ${c.exists}, api: ${c.api})` : 'OLD SCRIPT (no check_user) — redeploy';
  const spots = await get('');
  if (Array.isArray(spots)) {
    out.spots = spots.length;
    out.with_maps_link = spots.filter(s => /^https?:\/\//i.test(s.maps_url || '')).length;
    out.added_by_field = spots.some(s => 'added_by' in s) ? 'present' : 'missing (old script)';
  } else out.spots = 'unexpected reply';
  const t = await get('?action=get_itineraries&tombstones=1&user=' + encodeURIComponent(me));
  out.itineraries = Array.isArray(t) ? `old shape (${t.length} trips)` : `new shape (${(t.itineraries || []).length} trips, ${(t.tombstones || []).length} tombstones)`;
  console.table(out);
  return out;
})();
```

Expected after the redeploy: `check_user: OK (… api: 57)`, `with_maps_link` > 0, `added_by_field: present`, `itineraries: new shape (…)`.

## Tested before shipping

- `ux-changes/batch-57/apps_script_mock_test.js` runs the script against an in-memory Sheet. Run `node ux-changes/batch-57/apps_script_mock_test.js google_sheet_appscript.gs.txt` → 34/34 PASS (log in the same folder).
- App: tested in the harness against stubbed script replies (new format, old format, unknown action). Nothing was sent to the real Sheet.
