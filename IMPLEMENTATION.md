# Implementation plan

How work runs: PROCESS.md. Rules: CLAUDE.md. Get one step with `node tools/brief.mjs Sxx`.
Step ids never change. Insert new work as `S4b`.

## Beside the app - Content lab trials
Run between app steps, never during one. Trial 1 before S8. Method and exit rules: `content-lab/DIRECTIVE.md`.

## Phase 1 - Foundation

### S0 - Project and installer
- Read: 3
- Build: Tauri + React + TypeScript project, tests, lint and types added to `npm run check`, a Windows installer.
- Done when: The installed app opens on this computer. A deliberate type error makes the check fail.
- Not included: Features, styling.

### S1 - Look and components
- Read: 4, 11
- Build: Theme tokens, light and dark, core components, and one realistic screen each for experiences, timeline and MCAT using sample data. A deliberately extreme test theme.
- Direction: calm, clean and simple. Clear type hierarchy, generous space, one accent color, little decoration. Avoid the generic look: gradients, glowing cards, emoji icons, everything in a rounded box. Text contrast meets WCAG AA. Fonts are bundled, not loaded from the web. MCAT is the most developed of the three screens.
- Screenshots: one command saves every screen in light, dark and the test theme at 1200x800 and 420 wide to `.logs/shots/`. Look at them and fix what is weak before finishing.
- Done when: Switching themes restyles every component with no component edits. Screenshots reviewed. **User approves the look.**
- Not included: Real data, the other styles.

### S1b - Style system, Light and Dark
- Read: 4, 4.1
- Build: One folder per style with the optional layers in 4.1 and shared fallbacks. Light and Dark become two separate styles with an exam-like look. The preview becomes the style workbench. Effects setting (full, calm, off). One sample screen split into data and arrangement, with the test style supplying a different arrangement. Short guide in `src/themes/README.md` for adding a style.
- Done when: A new style is added and removed by adding and deleting one folder, proven by a test. The test style changes shape, background, motion, chart look and one screen's arrangement with no edits outside its folder. A color edit appears live in the workbench. Screenshots reviewed.
- Not included: Biomimetic, real screens, sound.

### S1c - Biomimetic style
- Read: 4, 4.1, 4.2
- Build: The Biomimetic style: cell and membrane shapes, living background scene, breathing and growth, its own chart look.
- Done when: It feels clearly different from Dark, not a recolor. Text contrast passes. Effects off and reduced motion are fully still. Scrolling and typing stay smooth, with frame times recorded. Only its folder changed; if anything else had to change, the style system is fixed first. **User reviews it.**
- Not included: Growth tied to real data.

### S2 - Data safety
- Read: 3
- Build: Database, migrations, ids, timestamps, soft delete, automatic backup, export, restore.
- Done when: Tests cover a new database, an older database, a failed migration, and an identical restore.
- Not included: Sync.

### S3 - Modules, navigation, home
- Read: 3, 8
- Build: Module registry, navigation, settings, home cards. Settings hold style, effects level and "Your data". The app name is defined in one place, because it will change; the internal identifier stays. An optional second backup folder the user picks, for another drive or a synced folder. If the app is empty but backups exist, offer them.
- Done when: A test module appears by adding a folder and one registry line. Style and effects survive a restart, and the right style shows from the first frame. A missing second backup folder warns but blocks nothing. Home with no modules' data says what to do next. The rebuilt installed app updates the earlier version and keeps its data.
- Not included: Real cards.

## Phase 2 - Thin version of everything

### S4 - Experiences: log
- Read: 6
- Build: All types, create and edit, hour sessions, lump-sum hours for the past ("about 40 hours, some time last year"), unknown or month-only dates, estimates, notes, deleting with undo, a home card.
- Done when: Totals tested, including edits, deletes, estimates and anticipated hours. These fit without workarounds: 40 hospital lab hours with no session dates; a certification earned through a course; one organization with two roles; work that stopped and started again; an award with no hours. Two required fields at most to save a new experience. Category names checked against the current official AMCAS and AACOMAS guides, with source and date in the data file. Everything survives restart, export and restore. Screenshots reviewed in all three styles.
- Not included: Writing tools.

### S5 - Quick log and weekly catch-up
- Read: 6, 8
- Build: Quick log from home, weekly prompt listing active experiences.
- Notes: The weekly prompt appears inside the app when it is opened, not as a Windows notification. Tone is helpful, never guilt. One screen logs several experiences for the past week at once.
- Done when: Logging today's hours for a recent experience takes at most four actions from home, by mouse and by keyboard. Prompt can be dismissed for the week or turned off, and never appears with no current experiences. Weeks are right across month, year and clock changes. Works in all three styles.
- Not included: Phone.

### S6 - Timeline: first version
- Read: 7
- Build: Setup questions, terms, editable suggested milestones, simple timeline that includes experiences.
- Facts, checked 2026-12-21; keep them in a data file with source and date, and label future years "expected":
  - AMCAS, for entry in fall 2027: opened May 5, submission May 28, first sent to schools June 26, 2026 (students-residents.aamc.org/media/18811/download).
  - AACOMAS 2026-2027: opened for submissions May 4, 2026, and schools receive applications from then (aacom.org/become-a-doctor/apply-to-medical-school).
  - MCAT: tests run January to September, scores take about 30 to 35 days. Schools commonly accept scores two to three years old; it differs by school.
- Done when: Correct dates for zero, one and two gap years, and for someone who already graduated. Suggestions explain themselves, can be moved or removed, and are never overwritten after the user edits them. Works for semesters, quarters and trimesters. Experiences with rough or missing dates display honestly. Screenshots reviewed in all three styles.
- Not included: Course planner.

### S6b - Fixes from the first code review
- Read: 3, 6, 11
- Build: The fixes for every finding in `docs/review-2026-12-22.md` (read it in full). It was written before S6: finding 8 is probably solved by `dated`, so check that deleted experiences never reach the timeline, and look for the same problems in the timeline's own code. Start with finding 7, so later tests run against the real tables.
- Notes: Suggested fixes are suggestions; choose better ones where they exist. Reproduce each problem with a failing test before fixing it, where a test can show it. Saving several records at once will also be used for study activities, so keep it general.
- Done when: Work entered today is in a backup, and in the second folder, after closing the app, tested in the built program. Two copies cannot run on the same data. A plan with only a start date is never counted as past. A failed multi-part save leaves nothing behind. A half-filled form survives leaving the page and coming back. A drawing error still leaves Settings and Restore reachable. The screen tests use the real migrations. Every finding is fixed, or listed in PROGRESS.md with a reason.
- Not included: New features.

### S7 - Question source check
- Read: 5.5, 5.6
- Build: Script that converts one biology and one psychology chapter from OpenStax. Report: questions found, answers available, topic fit.
- Done when: User rates 20 questions and chooses: use, use only for basics, or drop. No app code depends on it yet.
- Not included: Bulk import.

### S8 - Knowledge library: one complete topic
- Read: 5.1, 5.5, 5.9, 5.11, 5.12
- Build: Topic list, concept types and links, content pack format and validator, one full topic of sourced concepts from an approved content lab trial, a reader for it.
- Notes: The topic is in `content-lab/trials/1`: `items.json`, `approvals.json`, `sources.json`. Convert it by script so trial 2 converts the same way. Improve the format where the app needs it, but never reword the content. Only items approved for a use are shown for that use; `c-kcat` is unverified and must stay hidden, along with links to it. The topic list comes from `docs/mcat-outline.json`. Design the format for thousands of concepts, figures, and passages with several questions. The reader is where a student learns the topic, so make it a pleasure to read: the explanation first, then what it is confused with, the common mistake, and sources last. Show which parts of the outline have content and which do not, honestly and without looking broken.
- Done when: Bad packs, missing sources and broken links are rejected with a clear message. The topic uses at least four concept types, and one group of related concepts shares named features. User checks its accuracy.
- Not included: More topics, study activities.

### S8b - Study activities from one library
- Read: 5.1, 5.3, 5.9, 5.11
- Build: Activity plug-in system with multi-stage items, three activities on the S8 topic (flashcard, "which one is it?" comparison, flip the question at its first two levels, whose first stage is the plain multiple choice question), confidence before every answer, shared attempt history, simple review queue, a start button on the topic and on the MCAT page.
- Notes: One folder per activity. An activity declares what it needs from a concept or question, its options, screens and scoring; nothing else in the app names an activity. Read `features`, `switches` and `correctIf`. An activity refuses a concept that cannot make a good item, and a test lists what each one refuses and why. Attempts store what was shown, so old history still makes sense after content changes. Results carry the kind of thinking (recognise, recall, apply). Attempts will grow to many thousands: give them their own queries. Wording made by an activity from content must read like a person wrote it: print every item the topic can produce, read them all, and fix or refuse the bad ones. The two flip levels are checked by the app; when several edits would work, accept them all. Keyboard: a whole session without the mouse. The screen is still and quiet while answering, and the reward comes between items.
- Passages: no approved passage exists yet, so none ships. Test one with a figure and several questions as a fixture, including saved attempts.
- Done when: A fourth activity is added in a test without touching content, core or the other activities. A lucky guess returns early in a different activity. Every stage of a flipped question is saved, and quitting midway loses no finished stage. A confident wrong answer comes back first. Every item was read and listed. Screenshots reviewed in all three styles. User finds the items worth doing (may come later).
- Not included: Mastery formula, weighted mixes, more topics, CARS.

### S8d - Content can grow without breaking tests
- Read: 5.9, 5.12
- Build: Runs before S8c. Behavior tests use a small fixture pack made for them, not the shipped content, so a new topic cannot break them. The shipped content keeps only its own checks and `docs/mcat-items.md`. Then bring in the newly approved items: replace `items.json` and `approvals.json` in `content-lab/trials/1` with those in `content-lab/trials/1/next`, delete `next`, and convert.
- Notes: Converting with these files made seven tests in `study.test.tsx` and `items.test.ts` fail, only because they expect today's exact items. "Which one is it?" was checked (`verdicts-clues.json`): every sentence is right, but only if noncompetitive means equal binding and mixed means unequal, and enzyme carrying inhibitor makes no product. The screen does not say so. State it once where it does not give an answer away, and drop or reword a sentence where it would. Add flashcard wording for the type `relationship`.
- Done when: Adding an invented second topic to the shipped content in a test run breaks no behavior test. `c-kcat` and `q-turnover-comparison` appear in the reader and in practice. Every new or changed item was read and listed.
- Not included: The menu and mixer.

### S8c - Study menu and mixer
- Read: 5.10, 5.13
- Build: A "report a problem" button on every concept, item and question, saved locally with what was shown and listed in Settings, where it can be exported. Menu made from the installed activities, single-style sessions, weighted mix, topic and length choices, saved recipes.
- Notes: Choosing content (topics, exam sections, new or review, what is hard for this person) is one part with no screens in it, separate from choosing styles. Games will use it later, for one player or a shared set, so it takes the choices and a source of chance as input and gives back items. Do not build anything else for games. Ship a few recipes as data. The first screen offers one obvious button to start; the mixer is there for those who want it. Say plainly when the choices leave few or no items, and which choice to loosen. With one topic most choices look empty, so test with the invented pack as well.
- Done when: Over a long simulated session the styles match the weights when every style fits. Unsuitable styles fall back sensibly. A style set to zero never appears. A new activity shows up in the menu with no menu edits.
- Not included: Study plans across weeks.

### S8e - Equations, and fluids as the second topic
- Read: 5.9, 5.12
- Build: Real math display everywhere content is shown (reader, practice, answers, features, tables, saved answers, reports), readable source quotes, topics that cover several AAMC subtopics. Then fluids from `content-lab/trials/3` as a pack.
- Notes: Converting trial 3 stops on `quote_kind` values for LaTeX. Three real gaps. (1) Equations are typed as text: `rho g h`, `P0`, `v2^2`, `kg/m^3`, `(1/2)`. Choose one math notation for content (`$...$` LaTeX is the likely one) and a renderer that works offline, looks right in every style and can be read by a screen reader. Mark up the trial's equations and units without changing a word or number, and prove it with a script that turns the markup back into the original text. Say in `content-lab/roles/writer.md` which notation to use from now on. (2) Quotes are raw LaTeX with source commands (`\\SI`, `\\ref`, `\\correct`). Show them as a reader of the book would see them, and keep the exact original in the data. (3) The converter makes one topic per AAMC subtopic, so fluids would become seven topics and break its group. Let a topic state its own name and the subtopics it covers. Show the fluids subtopics with no content yet as not covered: Pascal's law, specific gravity, surface tension, turbulence, Venturi effect, pitot tube.
- "Which one is it?" for fluids: write clue sentences only where a feature value fits exactly one relation, and list them in PROGRESS.md as unchecked. The coordinator has them checked by the lab.
- Done when: Every fluids page and item is read and listed, and looks like a textbook in all three styles and at a narrow width. Old saved answers still open. Enzyme content is unchanged. All three activities run on fluids, or say why not. No activity was changed only to suit fluids.
- Not included: New content, graphs and figures.

### S9 - Missed questions and outside scores
- Read: 5.5, 11
- Build: Log a missed question from any resource (topic, reason, confidence, own notes), log test scores, links to free AAMC and Khan material.
- Done when: Missed items enter the same review queue. Useful with no bundled questions.
- Not included: Copying outside question text into shared packs.

### S9b - Satisfying home screen
- Read: 4, 4.1, 4.3, 8
- Build: Finish the written study of pleasing apps and our own principles from it. One shared home (data and actions), and a different arrangement for each style as in 4.2 and 4.3, with real data. A plain fallback for styles without their own.
- Done when: Every arrangement passes the same behavior tests, so none can lose an action. Each works with no data, a little, and years of it. Adding a style's home touches only its folder. One obvious next action. User wants to open it.
- Not included: Copying another app's art, wording or layout.

### S10 - Guided brainstorm
- Read: 6.1
- Build: Question sets as data, one at a time, quick and deep versions, autosave.
- Notes: Built before S7 to S9 because it depends on nothing in them. Questions ask for concrete moments, people, numbers, mistakes and changes of mind, never "how did this make you grow?" Each question is short, answerable in a sentence, and can bring a hint. Sets fit every type: an award or a certification needs different questions than a job. The AMCAS rule in 6.1's history (own writing) means the app never joins answers into prose. Remind about patient privacy once, where people type.
- Done when: Closing midway loses nothing, tested by killing the app between answers. Every type has a quick and a deep set, and no set asks something its type cannot answer. A session can be repeated later without overwriting earlier answers. Answers show on the experience, each with its date, and can be edited or deleted with undo. Someone with one vague memory still finishes the quick set with something useful. Screenshots reviewed in all three styles. User tries it on a real experience (may come later).
- Not included: Generated text.

## Checkpoint A - two weeks of real use
Questions to ask are in PROCESS.md. Later steps may be reordered, changed or dropped based on the answers.

## Phase 3 - Library
The main focus. Content trials 2 and 3 finish first (`content-lab/DIRECTIVE.md`), then steady production in small checked batches beside the coding steps.

### S15 - Mastery model
- Read: 5.4
- Build: Script that runs sample students through the formula.
- Done when: User agrees with the results for steady, guessing, rusty and overconfident students.
- Not included: UI.

### S18 - Knowledge library production
- Read: 5.5, 5.9, 5.12
- Build: Writing template, source check, coverage report by topic and concept type, first full content category.
- Done when: User checks the first batch before more are made. Every new concept works in at least two activities.
- Not included: Written passages.

### S19 - Question packs
- Read: 5.5, 5.6
- Build: First count questions per AAMC topic in both books by script, then import (S7: user approved the questions, without individual ratings; treat them as basics practice, not MCAT-style). Decide where explanations come from: OpenStax gives none for multiple choice, and its AI terms stop a session from reading the questions.
- Done when: Every item has a source, attribution and checked answer.
- Not included: Original questions.

### S16 - Mastery views
- Read: 5.1, 5.4
- Build: Section and topic pages, evidence level, what to do next.
- Done when: Matches the script. Thin data says so.
- Not included: Predicted scores.

### S17 - Flashcards and more activities
- Read: 5.4, 5.9
- Build: FSRS review, own cards, and further activities chosen from checkpoint A feedback.
- Done when: Matches published FSRS test cases. New activities need no content changes.
- Not included: Anki import, the feed.

### S23 - Lesson coverage
- Read: 5.5
- Build: Remaining science topics in reviewed batches, highest-value first.
- Done when: Coverage report shows no unlabelled gaps.
- Not included: CARS passages.

## Checkpoint B - one month of study use
Questions to ask are in PROCESS.md. Later steps may be reordered, changed or dropped based on the answers.

**Remind the user:** find someone who knows the science (tutor, TA, strong MCAT scorer) to review content samples.

## Phase 4 - Studying in depth

### S20 - Study plans
- Read: 5.2
- Build: Presets as data, editor, daily plan.
- Done when: Changing plans keeps history. A missed week is replanned without a pile-up.
- Not included: AI planning.

### S21 - Imports
- Read: 5.5
- Build: Anki, PDF, notes, links.
- Done when: Private imports never appear in a shared export.
- Not included: Editing PDFs.

### S22 - Timed practice
- Read: 5.3
- Build: Timed quizzes and sections, review afterwards.
- Done when: Timer survives sleep, pause and restart.
- Not included: Full-length tests.

## Phase 5 - Experiences and timeline in depth
May move earlier if the user starts logging and needs them.

### S11 - Writing workspace
- Read: 6, 6.1
- Build: Note cards beside the editor, versions, AMCAS and AACOMAS limits.
- Done when: Limits verified against current official guides.
- Not included: Exporting to application sites.

### S12 - Where do I start?
- Read: 6.2
- Build: Catch-up flow, area overview, next small step.
- Done when: A user with no data and a user with 40 lab hours each get sensible, different steps. Claims are cited.
- Not included: Scores or admission odds.

### S13 - Semester planner
- Read: 7
- Build: Courses, credits, grades, tags, move between terms.
- Done when: Works by mouse and keyboard. Undo works.
- Not included: GPA.

### S14 - Multi-year visual timeline
- Read: 7
- Build: Zoomable view with experiences, courses, MCAT and milestones.
- Done when: Readable at 1 and 6 years with 30 experiences.
- Not included: Calendar sync.

## Checkpoint C - user plans every remaining semester
Questions to ask are in PROCESS.md. Later steps may be reordered, changed or dropped based on the answers.

## Release

### S24 - Ready for friends
- Read: 3, 11
- Build: First-run flow, updates, help, license notices.
- Done when: Clean computer starts empty. Updating keeps old data.
- Not included: App stores.

## Phase 6 - Games
Not planned in steps yet. DESIGN 5.13 holds the decisions. Plan it with the user when the library covers enough for a long game without repeats.

## Later, planned separately
Original question pipeline (DESIGN 5.8), CARS (its own design, approach not chosen), full-length tests, feed, more styles, sync, phone, Mac, GPA, school list, essays, letters, interviews.

## Main risks
| Risk | Response |
|---|---|
| Free questions are too few or too easy | S7 decides early; S9 works without them |
| Lessons contain errors | Cited sources, small batches, user check, problem reports |
| CARS has no bundled source | Link out until a source is chosen; say so in the app |
| Hours go unlogged because the app is on a desktop | Weekly prompt; phone reconsidered at checkpoint A |
| Only one tester for an app meant for everyone | Sample users in tests; outside testers once it is polished and usable |
| Years of data lost | S2 before any real data; restore is tested |
| Scope grows faster than quality | Checkpoints can cut steps |
