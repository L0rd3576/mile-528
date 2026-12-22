# Progress

## State
S2 built: the app saves, backs up, exports and restores data. The user has not reviewed Biomimetic, or the new look of Light and Dark, yet.

Data (`src-tauri/data`, a Rust crate without Tauri; the commands are in `src-tauri/src/lib.rs`):
- One SQLite file, `%APPDATA%/app.premed.desktop/user.db`. Backups are in `%APPDATA%/app.premed.backups`. Development builds add `-dev` to both.
- Migrations: add `src-tauri/migrations/000N_module_name.sql` and list it in `data/src/migrations.rs`. Tests check the order and that every table has `id`, `created_at`, `updated_at` and `deleted_at`.
- Screens use `records(table)` from `src/core/data.ts`: `list`, `save`, `remove`. Ids, dates and soft deletes are automatic.
- The only table so far is `settings` (id is the setting's name, value is JSON text). No screen uses it yet.
- Backups: daily (checked at start and hourly), before an update, before a restore. The 30 newest are kept, plus the last of each month.
- Restore takes any backup or exported file, checks and updates a copy, backs up the current data, then replaces it.
- The app shows a "Your data" section (`src/app/YourData.tsx`), and explains when data cannot be opened. S3 moves it to settings. After a restore every screen must read its data again (`onRestored`).

Styles and workbench are as in S1c: `src/themes/README.md`, `npm run preview`, `npm run shots`, `npm run scene -- biomimetic`.

Verified in S2:
- 12 Rust tests: new database, older database, failed migration, identical export and restore, damaged, cut-off, foreign and newer files, interrupted restore, clearing old backups, records.
- `npm run installer`, then `npm run try-installer`: the installed app saved a setting, restored a backup, undid that, and still had the setting after a restart. It uses a temporary data folder.
- `npm run shots`: 152 images, no page errors or overflow. The data screens were looked at in Light, Dark and Biomimetic.
- `npm run check`, which now includes the Rust tests and lint.

## Next
User reviews the three styles in `npm run preview`, best in a wide window. Then S3.

## Failed attempts
- Taking screenshots in several tabs of one browser: hidden tabs draw no frames and hang. Each job has its own browser.

## Unverified
- The Windows save and open file windows ("Save a copy", "Restore from a file"). The work behind them is tested; clicking through them is not.
- Power loss during a save or restore. It relies on SQLite; only a restore stopped between its two file moves was tested.
- That the uninstaller leaves the backup folder alone. Uninstalling, and installing over an older version on another computer, were not tried.
- `npm run app`, the Copy button in "Tune colors", screen readers, and keyboard use by hand.
- Smoothness on a slower computer or on battery.
- OpenStax questions: how many are usable, and whether answer keys are available (S7).

## Concerns
- Waiting for the user: does Biomimetic feel right, and what should change in any style?
- Automatic backups are on the same disk as the data, so a lost or broken computer loses both. Only "Save a copy" protects against that. Consider a reminder, or a second backup folder the user picks.
- Backups and exports are not encrypted. Experience notes should not name patients (S4).
- If the data file disappears, the app starts empty without a warning. The backups are still listed; S3 should offer them when the app is empty.
- `records` lists whole tables. Large ones, such as question attempts, will need their own queries.
- Biomimetic pauses about a third of a second the first time it opens.
- The timeline's solid bars are too bright for Biomimetic until the real timeline is built.
- The picked style and effects level are not saved, and the app has no control for them yet (S3).
- The sample enzyme question has not been checked by a second person. Do not reuse it as real content without review.
- MCAT content accuracy and volume is the largest risk in the project.
- The installer is unsigned, so Windows may warn when it is opened by hand (D21).
