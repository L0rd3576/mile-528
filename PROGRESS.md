# Progress

## State
S6 built (version 0.5.0): first version of the timeline.

Timeline (`src/modules/timeline`):
- `plan.ts` holds every calculation: terms, year of entry, suggestions, score age. `store.ts` reads, saves and undoes. Screens: `View`, `forms`. Addresses: `setup`, `new`, `<id>` to change an event or suggestion.
- Data files: `calendars.json` (months of each term), `official.json` (published dates, source, day checked), `suggestions.json` (when and why). A new application year is one more entry in `cycles` in `official.json`.
- Tables are in `0003_timeline.sql`: one plan with the id `plan`, and events. Untouched suggestions are not saved (D83).
- Shared and reusable: `Lanes` and `Form` in `src/ui`; `pieces`, `rangeProblems` and `showRange` in `src/core/dates.ts`.
- A module shows things on the timeline by adding `dated` to its `Module` (`src/core/module.ts`).

Experiences (`src/modules/experiences`):
- `log.ts` holds the types and every calculation, `store.ts` the reading, saving and undo. Screens: `List`, `Detail`, `Week`, `forms`, and `QuickLog` for home.
- `types.json` lists the types and their categories, `guides.json` each guide's category names, source and the date they were checked.

App (`src/app`, `src/core`):
- Add a module: `src/modules/<id>/index.tsx` with a default export of type `Module`, its id in `LISTED` in `src/app/modules.ts`, and its tables as a migration listed in `data/src/migrations.rs`.
- `useSetting(id, fallback)` reads and saves a setting. A module's ids start with its own id and a dot.
- The app's name is `productName` in `src-tauri/tauri.conf.json`, and nowhere else.

Data (`src-tauri/data`): one SQLite file, `%APPDATA%/app.premed.desktop/user.db`. Backups are in `%APPDATA%/app.premed.backups`. Development builds add `-dev` to both. Screens use `records(table)` from `src/core/data.ts`.

Styles and workbench: `src/themes/README.md`, `npm run preview`, `npm run shots`, `npm run scene -- biomimetic`. The experience and timeline screens there are the app's own, with sample entries.

Verified in S6:
- `npm run check` passes. Tests cover zero, one and two gap years, someone who graduated, all three calendars, moved and removed suggestions after a changed setup, undo, failed saves, and rough or missing dates.
- The built program set up a timeline, showed an experience on it, and saved a removed suggestion (`npx tauri build --no-bundle`, then `npm run try-installer -- --no-install`).
- `npm run shots`: no errors or overflow. The timeline and its forms were looked at in a mix of Light, Dark and Biomimetic, wide and narrow.

## Next
S6b, then S10. S7 waits for the user's ratings.

## Failed attempts
- Taking screenshots in several tabs of one browser: hidden tabs draw no frames and hang.

## Unverified
- The timeline with a real person, and any form with a screen reader.
- Windows' file and folder windows, a second folder on a real drive, power loss during a save, uninstalling, another computer.
- OpenStax questions: whether they are good enough. In the two chapters tried, all 28 multiple-choice questions have an answer key but no explanations (`content-lab/openstax-report.md`).

## Concerns
- Step sessions have no web access. Official facts are looked up by the coordinating chat and put in the brief.
- `official.json` has no source page for the MCAT facts, because the brief named none. The timeline says so. Dates for entry in 2028 need adding once published.
- Term months are typical ones, not from the user's school. The reasons in `suggestions.json` are general advice, not quotes from an official page.
- For S11: AMCAS allows three extra date ranges per entry and anticipated hours. AACOMAS asks for average weekly hours and does not take planned experiences. Our AACOMAS match for some types is our judgment (D75).
- Waiting for the user: rate 20 questions in `private/openstax/rate.html` (S7). Biomimetic is approved.
- An outside review found ways to lose recent work and miscount planned hours: `docs/review-2026-12-22.md`. S6b fixes them.
- The weekly screen covers only the last full week, and quick log only experiences marked Current. Planned hours do not go down as hours are logged.
- Undo ends when the user changes something else or leaves the screen. After that, only a backup brings a deleted entry back.
- Backups are not encrypted. Note fields ask the user to leave out patient details, but nothing enforces it.
- `records` lists whole tables. Large ones, such as question attempts, will need their own queries.
- MCAT content accuracy and volume is the largest risk. The sample enzyme question has not been checked by a second person.
- The installer is unsigned, so Windows may warn when it is opened by hand (D21).
