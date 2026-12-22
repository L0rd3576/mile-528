# Progress

## State
S0 done. Tauri 2 + React + TypeScript app with one unstyled page showing its name.
- `npm run check`: rules, tool tests, types, lint and app tests, run at the same time (`tools/check.mjs`).
- `npm run app`: development window. Not run yet.
- `npm run installer`: builds `src-tauri/target/release/bundle/nsis/Premed App_<version>_x64-setup.exe`.
- `npm run try-installer`: installs that file, opens the app, checks the page rendered, saves a screenshot.
- The version lives in `package.json`; `src-tauri/Cargo.toml` has its own copy that the installer ignores.

Verified in S0: the installed app opened and rendered its heading. A deliberate type error, lint error and failing test each made the check fail.

## Next
S1

## Failed attempts
None.

## Unverified
- `npm run app` (development window with live reload).
- Installing over an older version, and uninstalling.
- OpenStax questions: how many are usable, and whether answer keys are available (S7).

## Concerns
- MCAT content accuracy and volume is the largest risk in the project.
- The installer is unsigned, so Windows may warn when it is opened by hand (D21).
