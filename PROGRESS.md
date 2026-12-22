# Progress

## State
S3 built (version 0.2.0): modules, navigation, home, settings, a second backup folder. No real module exists yet, so home points to Settings. The user has not reviewed Biomimetic, or the new look of Light and Dark, yet.

App (`src/app`, `src/core`):
- Add a module: `src/modules/<id>/index.tsx` with a default export of type `Module` (`src/core/module.ts`), its id in `LISTED` in `src/app/modules.ts`, and its tables as a migration.
- Addresses are `#/`, `#/settings`, `#/<module id>/...`. Use `href` and `go` from `src/core/navigation.ts`.
- `useSetting(id, fallback)` in `src/core/settings.ts` reads and saves a setting. A module's ids start with its own id and a dot.
- After a restore, module pages, cards and settings start over by themselves.
- Home shows the cards of modules that have data. With none, it shows each module's `start` text.
- The app's name is `productName` in `src-tauri/tauri.conf.json`, and nowhere else. Change it there and rebuild.
- The window is hidden until the page calls `showWindow`, or for 8 seconds at most.

Data (`src-tauri/data`, a Rust crate without Tauri; commands are in `src-tauri/src/lib.rs`):
- One SQLite file, `%APPDATA%/app.premed.desktop/user.db`. Backups are in `%APPDATA%/app.premed.backups`. Development builds add `-dev` to both.
- Migrations: add `src-tauri/migrations/000N_module_name.sql` and list it in `data/src/migrations.rs`. Tests check the order and the four standard columns.
- Screens use `records(table)` from `src/core/data.ts`. Ids, dates and soft deletes are automatic. The only table so far is `settings`.
- The second folder's path is in `second-folder.txt` beside the backups. It is updated at start, hourly and after a restore.

Styles and workbench: `src/themes/README.md`, `npm run preview`, `npm run shots`, `npm run scene -- biomimetic`.

Verified in S3:
- `npm run check`: includes a test that adds a module with one folder and one registry line, and 16 data tests.
- `npm run installer`, then `npm run try-installer`: 0.1.0 was installed, saved a style, and was updated to 0.2.0. The style was kept, no other style showed in any frame after a page reload, the window opened with the right title, and a missing second folder only warned.
- By hand: an installer with another name replaced the installed app, and the normal one replaced that again. Program, shortcut and Windows' app list each had one entry.
- `npm run shots`: 198 images, no errors or overflow. A sample of home and settings was looked at in Light, Dark and Biomimetic.

## Next
User reviews the three styles in `npm run preview`. Then S4.

## Failed attempts
- Taking screenshots in several tabs of one browser: hidden tabs draw no frames and hang. Each job has its own browser.

## Unverified
- Clicking through the Windows file and folder windows. The work behind them is tested.
- The first moment of the window itself. Frames were checked inside the page, not on the screen.
- The second folder on a real USB, network or synced drive. A missing, returning and refused folder were tested with ordinary folders.
- Power loss during a save or restore; uninstalling; installing on another computer.
- `npm run app`, screen readers, keyboard use by hand, and smoothness on a slower computer.
- OpenStax questions: how many are usable, and whether answer keys are available (S7).

## Concerns
- Waiting for the user: does Biomimetic feel right, and what should change in any style?
- Backups are not encrypted, also in the second folder. Experience notes should not name patients (S4).
- An empty app offers a backup only if it holds entries besides settings, so this cannot appear before S4 adds a table.
- `records` lists whole tables. Large ones, such as question attempts, will need their own queries.
- Biomimetic pauses about a third of a second the first time it opens, and its timeline bars are too bright.
- The sample enzyme question has not been checked by a second person. Do not reuse it as real content without review.
- MCAT content accuracy and volume is the largest risk in the project.
- The installer is unsigned, so Windows may warn when it is opened by hand (D21).
