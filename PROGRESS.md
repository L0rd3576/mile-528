# Progress

## State
S4 built (version 0.3.0): the experience log.

Experiences (`src/modules/experiences`):
- `log.ts` holds the types and every calculation, `store.ts` the reading, saving and undo. Screens: `List`, `Detail`, `forms`. Addresses: `new`, `<id>`, `<id>/edit`.
- Tables are in `0002_experiences.sql`: experiences, date ranges, hours.
- `types.json` lists the types and their categories. `guides.json` lists each guide's category names, source and the date they were checked.
- Shared and reusable: `src/core/dates.ts` (year, month or day dates), and `DateField`, `TextArea`, `CheckField` and `Facts` in `src/ui`.

App (`src/app`, `src/core`):
- Add a module: `src/modules/<id>/index.tsx` with a default export of type `Module`, its id in `LISTED` in `src/app/modules.ts`, and its tables as a migration listed in `data/src/migrations.rs`.
- `useSetting(id, fallback)` reads and saves a setting. A module's ids start with its own id and a dot.
- The app's name is `productName` in `src-tauri/tauri.conf.json`, and nowhere else.

Data (`src-tauri/data`): one SQLite file, `%APPDATA%/app.premed.desktop/user.db`. Backups are in `%APPDATA%/app.premed.backups`. Development builds add `-dev` to both. Screens use `records(table)` from `src/core/data.ts`.

Styles and workbench: `src/themes/README.md`, `npm run preview`, `npm run shots`, `npm run scene -- biomimetic`. The experience screens there are the app's own, with sample entries.

Verified in S4:
- `npm run check`: rules, tool tests, types, lint, data tests and Rust lint pass. All 65 app tests pass.
- Tests cover totals after edits, deletes, undo, estimates and plans, all five example cases, saving every type with only a type and a name, and a failed save tried again.
- Restart, export and restore keep every experience table identical (data test). The built program kept an experience through a restore, its undo and a restart (`npx tauri build --no-bundle`, then `npm run try-installer -- --no-install`).
- `npm run shots`: 263 images, no errors or overflow. A sample of the experience screens was looked at in Light, Dark and Biomimetic, wide and narrow.

## Next
S5.

## Failed attempts
- Taking screenshots in several tabs of one browser: hidden tabs draw no frames and hang.

## Unverified
- The 0.3.0 installer and the update from 0.2.0 with it.
- Experience forms used by hand in the real app, by keyboard, or with a screen reader.
- Windows' file and folder windows, a second folder on a real drive, power loss during a save, uninstalling, another computer.
- OpenStax questions: how many are usable, and whether answer keys are available (S7).

## Concerns
- Step sessions have no web access. Official facts are looked up by the coordinating chat and put in the brief.
- For S11: AMCAS allows three extra date ranges per entry and anticipated hours. AACOMAS asks for average weekly hours and does not take planned experiences.
- The AACOMAS match for some types is our judgment (D75).
- Waiting for the user: does Biomimetic feel right, and what should change in any style?
- Planned hours do not go down as hours are logged. Each plan shows the day it was last changed, so the user must update it.
- Undo ends when the user changes something else or leaves Experiences. After that, only a backup brings a deleted entry back.
- Backups are not encrypted, also in the second folder. Note fields ask the user to leave out patient details, but nothing enforces it.
- `records` lists whole tables. Large ones, such as question attempts, will need their own queries.
- Biomimetic pauses about a third of a second the first time it opens, and its timeline bars are too bright.
- MCAT content accuracy and volume is the largest risk. The sample enzyme question has not been checked by a second person.
- The installer is unsigned, so Windows may warn when it is opened by hand (D21).
