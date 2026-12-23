# Progress

## State
S8c built (version 0.10.0): practice opens a menu with one button to start, other recipes, single styles and a mixer. Concepts and practice items have "Report a problem", listed in Settings.

Practice (`src/modules/mcat/study`, `src/modules/mcat/activities`):
- `activity.ts` is the contract. An activity is a folder in `activities/` with a default export from `defineActivity`; nothing else names it. It makes items from a concept or question, or refuses with a reason. `items.ts` collects them.
- `content.ts` chooses what to study (topics, sections, due or new, hard) and has no screens or styles; games will use `choose`. `mix.ts` chooses the style and holds recipes; the shipped ones are in `recipes.json`. `pool.ts` reads only the topics a session needs and advises which choice to loosen.
- `Study.tsx` loads and switches between `Menu.tsx`, `Mixer.tsx` and `Session.tsx`. `Report.tsx` has the button and the list; reasons are in `reports.json`.
- `review.ts` decides when a concept returns, with the numbers in `review.json`. `store.ts` saves an answer, its screen and its reviews together.
- Tables: `mcat_shown`, `mcat_attempts`, `mcat_reviews` (0005), `mcat_recipes`, `mcat_reports` (0006). Never list attempts; use `query` in `src/core/data.ts` with a file in `src-tauri/queries`, listed in `queries.rs`.
- Each attempt has its concepts and kind of thinking (recognise, recall, apply), for the mastery formula in S9. Nothing uses them yet.
- `content.test.tsx` has the only app tests of shipped content. `docs/mcat-items.md` lists every item and refusal. After a content or wording change, read it and run `npx vitest run src/modules/mcat -u`.
- Addresses: `study`, `study/<topic>` (starts at once), `study/mix`, `study/mix/<recipe>`, `history`.

MCAT library (`src/modules/mcat`, `content/`):
- Format: `content/README.md`. `pack.ts` defines and checks it, `library.ts` reads packs: `forReading` for the reader, `forStudy` for activities. `features.ts` compares feature values.
- `node tools/content.mjs` checks all packs. `convert` makes one from a trial and prints what it left out. Everything in trial 1 is converted.
- `installed.ts` names the packs in the app. Behavior tests replace it and `clues.json` (`vi.mock`) with the invented pack in `testing/`. The command to convert that is in `testing/installed.ts`.

Other modules:
- Experiences: `log.ts` calculates, `store.ts` reads, saves and undoes, `questions.json` holds the brainstorm. Every new type needs a question set. Answers have a topic for the note cards in S11.
- Timeline: `plan.ts` calculates, `store.ts` reads, saves and undoes.

App (`src/app`, `src/core`):
- Add a module: `src/modules/<id>/index.tsx` with a default export of type `Module`, its id in `LISTED` in `src/app/modules.ts`, and its tables as a migration listed in `data/src/migrations.rs`. It appears on the timeline by adding `dated`.
- `useAutosave` is for one text that saves itself, `useDraft` for forms with typing, `dropDrafts(id)` goes with every delete. `saveAll` saves several records, all or none. `useSetting(id, fallback)` keeps a setting. `exportText` saves a JSON file where the user chooses.

Data (`src-tauri/data`): one SQLite file, `%APPDATA%/app.premed.desktop/user.db`. Backups are in `%APPDATA%/app.premed.backups` (D90). Development builds add `-dev` to both.

Verified in S8c: `npm run check` passes. In simulated long sessions the styles stay within 4 points of their weights, a style at zero never appears, and an added activity shows in the menu and the mixer. The built program opened the menu, saved a report, answered an item by keyboard and kept the answer after being killed (`npx tauri build --no-bundle`, then `npm run try-installer -- --no-install`). The new screens were looked at in Light and Dark, two of them narrow, and the mixer in Biomimetic.

## Next
S9. The user tries the items and the mixer when ready. The order is in IMPLEMENTATION.md.

## Failed attempts
- Taking screenshots in several tabs of one browser: hidden tabs draw no frames and hang.

## Unverified
- **Whether the items are worth doing, and the accuracy of the topic, by the user.** S8 and S8b are done only after that. The lab checked the sentences in `which-one/clues.json`, except two written after it: the Km sentence for mixed inhibition, and "Enzyme that is carrying inhibitor makes no product."
- The file window of "Save to a file" for reports: tests cover what goes into the file, but nobody has pressed Save in the real window.
- Mixing over several real topics: only one exists. Long sessions were simulated with invented items. The usual time of each style is a guess.
- No real passage exists. Its layout, saving and several questions in a row were tested with an invented one.
- The review intervals are a first guess, and were tested with a changed clock, not over real days.
- The brainstorm on a real experience, by the user. Any form with a screen reader, and the timeline with a real person.
- Shutting down Windows with the app open, a slow or real second drive, power loss during a save, uninstalling, another computer.

## Concerns
- With one topic the standard 10 items are more than there is, so the mixer nearly always says that few fit. That is true, and goes away as the library grows.
- Only one of the four questions can be edited (flip level two): the others do not state named features. "Which one is it?" needs a sentence for each new feature value.
- Source addresses are plain text: the app cannot open web pages yet. S9 needs that.
- Two computers sharing one second folder would replace each other's latest backup of a day. Backups are not encrypted.
- Step sessions have no web access: `official.json` has no source page for the MCAT facts, and 2028 entry dates need adding.
- For S11: AMCAS allows three extra date ranges and anticipated hours. AACOMAS asks for average weekly hours. Our match for some types is our judgment (D75).
- MCAT content accuracy and volume is the largest risk. The installer is unsigned, so Windows may warn (D21).
