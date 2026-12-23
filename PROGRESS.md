# Progress

## State
S8d built (version 0.9.0): behavior tests no longer use the shipped content, and `c-kcat` with its question is in the reader and in practice. Practice (S8b) works on the one topic, with flashcards, "Which one is it?" and "Flip the question", a review queue and past answers.

Practice (`src/modules/mcat/study`, `src/modules/mcat/activities`):
- `activity.ts` is the contract. An activity is a folder in `activities/` with a default export from `defineActivity`; nothing else names it. It makes items from a concept or question, or refuses with a reason. `items.ts` collects them.
- `review.ts` decides when a concept returns and what comes next, with the numbers in `review.json`. `store.ts` saves an answer, its screen and its reviews together. `Session.tsx` holds the screens, `Study.tsx` loads.
- Tables (migration 0005): `mcat_shown`, `mcat_attempts`, `mcat_reviews`. Never list attempts; use `query` in `src/core/data.ts` with a file in `src-tauri/queries`, listed in `queries.rs`.
- Each attempt has its concepts and kind of thinking (recognise, recall, apply), for the mastery formula in S9. Nothing uses them yet.
- `content.test.tsx` has the only app tests of shipped content. `docs/mcat-items.md` lists all 30 items and every refusal. After a content or wording change, read it and run `npx vitest run src/modules/mcat -u`.
- Addresses: `study`, `study/<topic>`, `history`.

MCAT library (`src/modules/mcat`, `content/`):
- Format: `content/README.md`. `pack.ts` defines and checks it, `library.ts` reads packs: `forReading` for the reader, `forStudy` for activities. `features.ts` compares feature values.
- `node tools/content.mjs` checks all packs. `convert` makes one from a trial and prints what it left out.
- Everything in trial 1 is approved and converted.
- `installed.ts` names the packs in the app. Behavior tests replace it and `clues.json` (`vi.mock`) with the invented pack in `testing/`, which is converted from `testing/trial`. The command is in `testing/installed.ts`.

Other modules:
- Experiences: `log.ts` calculates, `store.ts` reads, saves and undoes, `questions.json` holds the brainstorm. Every new type needs a question set. Answers have a topic for the note cards in S11.
- Timeline: `plan.ts` calculates, `store.ts` reads, saves and undoes.

App (`src/app`, `src/core`):
- Add a module: `src/modules/<id>/index.tsx` with a default export of type `Module`, its id in `LISTED` in `src/app/modules.ts`, and its tables as a migration listed in `data/src/migrations.rs`. It appears on the timeline by adding `dated`.
- `useAutosave` is for one text that saves itself, `useDraft` for forms with typing, `dropDrafts(id)` goes with every delete. `saveAll` saves several records, all or none. `useSetting(id, fallback)` keeps a setting.

Data (`src-tauri/data`): one SQLite file, `%APPDATA%/app.premed.desktop/user.db`. Backups are in `%APPDATA%/app.premed.backups` (D90). Development builds add `-dev` to both.

Verified in S8d: `npm run check` passes. With the invented topic added to `content/` for one run, all 164 behavior tests and 17 tool tests passed, and only the list `docs/mcat-items.md` failed, as it should until someone reads the new items. Every new or changed item was read. "Which one is it?" and the topic page were looked at in Light and Dark. The program was not built again.

Verified in S8b: the built program answered an item by keyboard, and the answer was there after the program was killed (`npx tauri build --no-bundle`, then `npm run try-installer -- --no-install`). All 30 items were read. The study screens were looked at in Light, Dark and Biomimetic, some narrow. Queries take under 10 ms with 50,000 answers.

## Next
S8c. The user tries the items when ready. The order is in IMPLEMENTATION.md.

## Failed attempts
- Taking screenshots in several tabs of one browser: hidden tabs draw no frames and hang.

## Unverified
- **Whether the items are worth doing, and the accuracy of the topic, by the user.** Open MCAT and press Practice. S8 and S8b are done only after that. The lab checked the sentences in `which-one/clues.json`, except two written after it: the Km sentence for mixed inhibition, and "Enzyme that is carrying inhibitor makes no product."
- No real passage exists. Its layout, saving and several questions in a row were tested with an invented one.
- The review intervals are a first guess, and were tested with a changed clock, not over real days.
- The brainstorm on a real experience, by the user. Any form with a screen reader, and the timeline with a real person.
- Shutting down Windows with the app open, a slow or real second drive, power loss during a save, uninstalling, another computer.

## Concerns
- Only one of the four questions can be edited (flip level two): the others do not state named features. More need features stated in the question, or editable numbers in the content format.
- No activity has settings for the user yet. S8c's menu can add them to the contract when one needs them.
- "Which one is it?" needs a sentence for each new feature value, so a new topic is not automatic there.
- Source addresses are plain text: the app cannot open web pages yet. S9 needs that. "Report a problem" (5.5) is planned in S8c.
- Two computers sharing one second folder would replace each other's latest backup of a day. Backups are not encrypted.
- Step sessions have no web access: `official.json` has no source page for the MCAT facts, and 2028 entry dates need adding.
- For S11: AMCAS allows three extra date ranges and anticipated hours. AACOMAS asks for average weekly hours. Our AACOMAS match for some types is our judgment (D75).
- MCAT content accuracy and volume is the largest risk. The installer is unsigned, so Windows may warn (D21).
