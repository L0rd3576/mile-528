# Progress

## State
S8 built (version 0.8.0): the MCAT module with the exam outline and a reader, and one topic, Control of Enzyme Activity, with 7 concepts.

MCAT library (`src/modules/mcat`, `content/`):
- Format: `content/README.md`. `pack.ts` defines and checks it, and works out the calculations. `library.ts` reads packs and keeps only what is approved for teaching. Another use needs its own filter like `forReading`.
- `node tools/content.mjs` checks all packs. `convert` makes one from a trial and prints what it left out.
- Screens: `Outline`, `TopicPage` and `ConceptPage` in `Reader`, `Blocks` for text, tables and figures. Addresses: `<topic>`, `<topic>/<concept>`.
- For S8b: 3 approved questions are in the pack but shown nowhere yet. Passages and figures are in the format and tested, with no real ones. An activity should read `features`, `switches` and `correctIf`.
- Left out: `c-kcat` (unverified), and with it `q-turnover-comparison` and the group `kinetic-parameters`. After approval, convert the trial again.

Brainstorm (`src/modules/experiences`):
- `questions.json` holds the questions and each type's quick and deep set. `questions.ts` reads them and finds a session's place. Every new type needs a set, or a test fails.
- Tables `experience_sessions` and `experience_answers` (migration 0004). A repeat is a new session. An answer has a topic (fact, moment, learned, matters) for the note cards in S11.

Shared pieces:
- `useAutosave` in `src/core/drafts.ts` is for one text that saves itself. S11's editor can use it.
- `useDraft` there holds a form's fields when leaving the page. Every other form with typing should use it. `dropDrafts(id)` goes with every delete.
- `saveAll` and `newId` in `src/core/data.ts` save several records, all or none. `change` in the experiences store is a save with undo.

Timeline (`src/modules/timeline`):
- `plan.ts` holds every calculation, `store.ts` reads, saves and undoes. Screens: `View`, `forms`. Addresses: `setup`, `new`, `<id>`.

Experiences (`src/modules/experiences`):
- `log.ts` holds the types and every calculation, `store.ts` the reading, saving and undo. Screens: `List`, `Detail`, `Week`, `forms`, and `QuickLog` for home.

App (`src/app`, `src/core`):
- Add a module: `src/modules/<id>/index.tsx` with a default export of type `Module`, its id in `LISTED` in `src/app/modules.ts`, and its tables as a migration listed in `data/src/migrations.rs`. It appears on the timeline by adding `dated`.
- `useSetting(id, fallback)` reads and saves a setting. The app's name is only `productName` in `src-tauri/tauri.conf.json`.

Data (`src-tauri/data`): one SQLite file, `%APPDATA%/app.premed.desktop/user.db`. Backups are in `%APPDATA%/app.premed.backups` (D90). Development builds add `-dev` to both.

Verified in S8:
- `npm run check` passes. It now includes the content packs.
- The built program (`npx tauri build --no-bundle`, then `npm run try-installer -- --no-install`) opened the topic and a concept with its sources.
- `npm run shots`: no errors or overflow. Library screens were looked at in Light, Dark and Biomimetic, some of them narrow.

## Next
S8b, after the user has checked the topic. The order is in IMPLEMENTATION.md.

## Failed attempts
- Taking screenshots in several tabs of one browser: hidden tabs draw no frames and hang.

## Unverified
- **The accuracy of the topic, by the user.** S8 is done only after that. Open MCAT, Control of Enzyme Activity. "What each claim is based on" shows the quotes.
- The name "Control of Enzyme Activity" is from a search summary of AAMC pages, not the official document (`content-lab/trials/1/writer-doubts.md`). The category 1A is official.
- The brainstorm on a real experience, by the user. Whether the questions bring back memories can only be judged that way.
- Any form with a screen reader, and the timeline with a real person. The keyboard's place was tested only in the test browser, not in Edge.
- Shutting down Windows with the app open: at most the last 10 minutes are missing from the backups until the next start, but this was not tried. Nor were a slow or real second drive, power loss during a save, uninstalling, or another computer.

## Concerns
- Source addresses are plain text: the app cannot open web pages yet. S9 needs that for its links.
- Design 5.5 asks for a "report a problem" button on every item. S8 did not list it, so it is not built and needs a step.
- Two computers sharing one second folder would replace each other's latest backup of a day. Each needs its own folder.
- Step sessions have no web access. `official.json` has no source page for the MCAT facts, and dates for entry in 2028 need adding once published. Term months are typical ones.
- For S11: AMCAS allows three extra date ranges per entry and anticipated hours. AACOMAS asks for average weekly hours and does not take planned experiences. Our AACOMAS match for some types is our judgment (D75).
- Backups are not encrypted. Note fields ask to leave out patient details, but nothing enforces it.
- `records` lists whole tables. Large ones, such as question attempts, will need their own queries.
- MCAT content accuracy and volume is the largest risk. The installer is unsigned, so Windows may warn (D21).
