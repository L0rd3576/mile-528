# Progress

## State
S10 built (version 0.7.0): a guided brainstorm on every experience. S6b before it fixed the findings of `docs/review-2026-12-22.md`.

Brainstorm (`src/modules/experiences`):
- `questions.json` holds the questions and each type's quick and deep set. `questions.ts` reads them and finds a session's place. Every new type needs a set, or a test fails.
- Tables `experience_sessions` and `experience_answers` (migration 0004). A repeat is a new session. An answer has a topic (fact, moment, learned, matters) for the note cards in S11.
- Screens: `Brainstorm` (address `<id>/brainstorm/<session>`), `Answers` on the experience, `AnswerForm` in `forms`.

Shared pieces:
- `useAutosave` in `src/core/drafts.ts` is for one text that saves itself. S11's editor can use it.
- `useDraft` there holds a form's fields when leaving the page. Every other form with typing should use it. `dropDrafts(id)` goes with every delete.
- `saveAll` and `newId` in `src/core/data.ts` save several records, all or none. `change` in the experiences store is a save with undo.
- `Guard` in `src/ui` keeps a drawing error to one screen. `testDatabase` in `src/testing/database.ts` runs screen tests on the real migrations.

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

Verified in S10:
- `npm run check` passes.
- The built program (`npx tauri build --no-bundle`, then `npm run try-installer -- --no-install`): killed while the second answer was being typed, it continued at that question with both answers.- `npm run shots`: no errors or overflow. Brainstorm screens were looked at in Light, Dark and Biomimetic, some wide and some narrow.

## Next
S8. The order is in IMPLEMENTATION.md.

## Failed attempts
- Taking screenshots in several tabs of one browser: hidden tabs draw no frames and hang.

## Unverified
- The brainstorm on a real experience, by the user. Whether the questions bring back memories can only be judged that way.
- Any form with a screen reader, and the timeline with a real person. The keyboard's place was tested only in the test browser, not in Edge.
- Shutting down Windows with the app open: at most the last 10 minutes are missing from the backups until the next start, but this was not tried.
- A slow or real second drive, power loss during a save, uninstalling, another computer.

## Concerns
- Two computers sharing one second folder would replace each other's latest backup of a day. Each needs its own folder.
- Step sessions have no web access. `official.json` has no source page for the MCAT facts, and dates for entry in 2028 need adding once published. Term months are typical ones.
- For S11: AMCAS allows three extra date ranges per entry and anticipated hours. AACOMAS asks for average weekly hours and does not take planned experiences. Our AACOMAS match for some types is our judgment (D75).
- The weekly screen covers only the last full week. Planned hours do not go down as hours are logged. Undo ends when the user changes something else or leaves.
- Backups are not encrypted. Note fields ask to leave out patient details, but nothing enforces it.
- `records` lists whole tables. Large ones, such as question attempts, will need their own queries.
- MCAT content accuracy and volume is the largest risk. The installer is unsigned, so Windows may warn (D21).
