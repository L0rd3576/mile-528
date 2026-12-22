# Progress

## State
S6b built (version 0.6.0): all 11 findings of `docs/review-2026-12-22.md` are fixed. Finding 8 was already solved by `dated`; a test now covers deleted experiences.

New in S6b, for later steps to use:
- `saveAll` and `newId` in `src/core/data.ts` save several records of any tables, all or none.
- `useDraft` in `src/core/drafts.ts` holds a form's fields, so they survive leaving the page. Every form with typing should use it, pass `restored` to `Form`, and call `clear` when saved or cancelled. `dropDrafts(id)` goes with every delete.
- `Guard` in `src/ui` keeps a drawing error to one screen or card. `Page` sets the window's title text and moves the keyboard to its heading.
- `testDatabase` in `src/testing/database.ts` is the database for screen tests, with the real migrations.

Timeline (`src/modules/timeline`):
- `plan.ts` holds every calculation, `store.ts` reads, saves and undoes. Screens: `View`, `forms`. Addresses: `setup`, `new`, `<id>`.
- Data files: `calendars.json`, `official.json` (published dates, source, day checked), `suggestions.json`. A new application year is one more entry in `cycles` in `official.json`.
- One plan with the id `plan`, and events. Untouched suggestions are not saved (D83).

Experiences (`src/modules/experiences`):
- `log.ts` holds the types and every calculation, `store.ts` the reading, saving and undo. Screens: `List`, `Detail`, `Week`, `forms`, and `QuickLog` for home.
- `types.json` lists the types and their categories, `guides.json` each guide's category names, source and the date they were checked.

App (`src/app`, `src/core`):
- Add a module: `src/modules/<id>/index.tsx` with a default export of type `Module`, its id in `LISTED` in `src/app/modules.ts`, and its tables as a migration listed in `data/src/migrations.rs`. It appears on the timeline by adding `dated`.
- `useSetting(id, fallback)` reads and saves a setting. The app's name is only `productName` in `src-tauri/tauri.conf.json`.

Data (`src-tauri/data`): one SQLite file, `%APPDATA%/app.premed.desktop/user.db`. Backups are in `%APPDATA%/app.premed.backups` (D90). Development builds add `-dev` to both.

Verified in S6b:
- `npm run check` passes. The new tests for findings 2, 3, 5, 6, 9, 10 and 11 were seen failing before the fixes.
- The built program (`npx tauri build --no-bundle`, then `npm run try-installer -- --no-install`): after closing, the day's work was in the latest backup in both folders. A second copy said the app is already open. Closing with a half-filled form asked first, and going back kept it.
- `npm run shots`: no errors or overflow. The restored form, the screen that cannot be drawn and Settings were looked at in a mix of Light and Dark, wide and narrow.

## Next
S10. S7 waits for the user's ratings.

## Failed attempts
- Taking screenshots in several tabs of one browser: hidden tabs draw no frames and hang.

## Unverified
- Any form with a screen reader, and the timeline with a real person. The keyboard's place was tested only in the test browser, not in Edge.
- Shutting down Windows with the app open: at most the last 10 minutes are missing from the backups until the next start, but this was not tried.
- Installing 0.6.0 over 0.5.0, a slow or real second drive, power loss during a save, uninstalling, another computer.
- OpenStax questions: whether they are good enough (`content-lab/openstax-report.md`).

## Concerns
- Waiting for the user: rate 20 questions in `private/openstax/rate.html` (S7).
- From the review, for the user to decide: the commit history carries a personal email address, and `tools/run-step.mjs` starts sessions without a turn or budget limit.
- Two computers sharing one second folder would replace each other's latest backup of a day. Each needs its own folder.
- Step sessions have no web access. `official.json` has no source page for the MCAT facts, and dates for entry in 2028 need adding once published. Term months are typical ones.
- For S11: AMCAS allows three extra date ranges per entry and anticipated hours. AACOMAS asks for average weekly hours and does not take planned experiences. Our AACOMAS match for some types is our judgment (D75).
- The weekly screen covers only the last full week. Planned hours do not go down as hours are logged. Undo ends when the user changes something else or leaves.
- Backups are not encrypted. Note fields ask to leave out patient details, but nothing enforces it.
- `records` lists whole tables. Large ones, such as question attempts, will need their own queries.
- MCAT content accuracy and volume is the largest risk. The installer is unsigned, so Windows may warn (D21).
