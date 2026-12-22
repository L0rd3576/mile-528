# Progress

## State
S5 built (version 0.4.0): quick log and weekly catch-up.

Experiences (`src/modules/experiences`):
- `log.ts` holds the types and every calculation, `store.ts` the reading, saving and undo. Screens: `List`, `Detail`, `Week`, `forms`. Addresses: `new`, `week`, `<id>`, `<id>/edit`.
- `QuickLog.tsx` holds what home shows: the recent experiences with their hours form, the weekly question, and its switch in Settings.
- Settings: `experiences.weekly` (ask or not) and `experiences.weekAnswered` (first day of the last week answered or dismissed).
- Tables are in `0002_experiences.sql`: experiences, date ranges, hours. S5 added none.
- `types.json` lists the types and their categories. `guides.json` lists each guide's category names, source and the date they were checked.
- Shared and reusable: `src/core/dates.ts` (year, month or day dates, `lastWeek`), and `DateField`, `TextArea`, `CheckField` and `Facts` in `src/ui`. `TextField` can show a hint.

App (`src/app`, `src/core`):
- Add a module: `src/modules/<id>/index.tsx` with a default export of type `Module`, its id in `LISTED` in `src/app/modules.ts`, and its tables as a migration listed in `data/src/migrations.rs`.
- `useSetting(id, fallback)` reads and saves a setting. A module's ids start with its own id and a dot.
- The app's name is `productName` in `src-tauri/tauri.conf.json`, and nowhere else.

Data (`src-tauri/data`): one SQLite file, `%APPDATA%/app.premed.desktop/user.db`. Backups are in `%APPDATA%/app.premed.backups`. Development builds add `-dev` to both. Screens use `records(table)` from `src/core/data.ts`.

Styles and workbench: `src/themes/README.md`, `npm run preview`, `npm run shots`, `npm run scene -- biomimetic`. The experience screens there are the app's own, with sample entries.

Verified in S5:
- `npm run check` passes.
- Tests cover: quick log in three actions by mouse and by shortcut, undo, the weekly screen saving several experiences, dismissing for the week, turning off and on, no question without current experiences, hours already logged, and a save that failed halfway. Weeks are tested across month, year, leap day and US clock changes.
- The built program logged hours from home with real key presses: Alt+1, the number, Enter (`npx tauri build --no-bundle`, then `npm run try-installer -- --no-install`).
- `npm run shots`: no errors or overflow. Home, its open form and the weekly screen were looked at in a mix of Light, Dark and Biomimetic, wide and narrow.

## Next
S6.

## Failed attempts
- Taking screenshots in several tabs of one browser: hidden tabs draw no frames and hang.

## Unverified
- Quick log under 15 seconds with a real person, and any form with a screen reader.
- The update from 0.3.0 to 0.4.0 through the installer.
- Windows' file and folder windows, a second folder on a real drive, power loss during a save, uninstalling, another computer.
- OpenStax questions: how many are usable, and whether answer keys are available (S7).

## Concerns
- Step sessions have no web access. Official facts are looked up by the coordinating chat and put in the brief.
- The weekly screen covers only the last full week. After a longer break, older weeks go in as a past total on each experience.
- Quick log and the weekly screen list only experiences with the status Current, so one marked Finished during the week is left out.
- For S11: AMCAS allows three extra date ranges per entry and anticipated hours. AACOMAS asks for average weekly hours and does not take planned experiences.
- The AACOMAS match for some types is our judgment (D75).
- Waiting for the user: does Biomimetic feel right, and what should change in any style?
- Planned hours do not go down as hours are logged. Each plan shows the day it was last changed, so the user must update it.
- Undo ends when the user changes something else or leaves the screen. After that, only a backup brings a deleted entry back.
- Backups are not encrypted, also in the second folder. Note fields ask the user to leave out patient details, but nothing enforces it.
- `records` lists whole tables. Large ones, such as question attempts, will need their own queries.
- Biomimetic pauses about a third of a second the first time it opens, and its timeline bars are too bright.
- MCAT content accuracy and volume is the largest risk. The sample enzyme question has not been checked by a second person.
- The installer is unsigned, so Windows may warn when it is opened by hand (D21).
