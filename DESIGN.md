# MILE 528 - Design

Status: design settled for the first release. No code yet. Later sections supersede earlier ones and say so.
Tags: [DECIDED] = user's answer. [DEFAULT] = proposed, not yet confirmed. [OPEN] = needs an answer.

## 1. Purpose
- [DECIDED] The name is MILE 528: a long road, and 528 is the top MCAT score. Written in capitals. Plain line under it where space allows: "MCAT prep and med school planning".
- [DECIDED] One place for a premed to study for the MCAT, document experiences, and plan undergrad through application.
- [DECIDED] For the user, maybe given free to friends later. Never sold.
- [DECIDED] Clean, pleasing front end. Quality over speed; there is no deadline.
- [DECIDED] General purpose: usable by any premed at any stage, including people who feel behind and do not know where to start. No user's personal details are hard-coded.
- User's own plan (example only): 4th semester is spring 2027, one gap year. That means applying around the end of 8th semester (spring 2029) and starting med school in 2030.
- [DEFAULT] Support both MD (AMCAS) and DO (AACOMAS) rules.

## 2. Scope
- [DECIDED] First: thin working versions of all three pillars, used for real, then deepen each. MCAT is by far the biggest pillar long term.
  1. MCAT
  2. Experiences
  3. Timeline and course planner
- [DECIDED] Later, not now: reels-style feed, full-length exams, most visual styles.
- [DECIDED] No AI inside the app. AI may write content before it ships (section 5.5).
- [DECIDED] Built entirely with Claude Opus 5.6 (`claude-opus-5-6`), planning and coding. This overrides the usual Opus-plans, Sonnet-codes split.
- Candidates for later modules: GPA calculator, school list, essays, letters, interview prep.
- [DECIDED] Code must make adding modules easy.

## 3. Platform and architecture
- [DECIDED] Mostly Windows. Mac possible later, low priority: avoid Windows-only choices when a portable one costs the same.
- [DECIDED] Desktop first (Windows), built so a phone version can follow.
- [DECIDED] Local-first data, with optional sync between one person's own devices later. No accounts.
- [DEFAULT] Tauri 2 + React + TypeScript, SQLite database. One UI codebase that can later target phones.
- [DEFAULT] Each feature is a module that registers its own routes, navigation entry, dashboard cards, database migrations and settings. The core never imports a specific module.
- [DEFAULT] Records use globally unique ids, updated-at stamps and soft deletes from day one, so sync can be added without a data rewrite.
- [DEFAULT] Automatic local backups plus full export/import. This data covers years and must not be lost.
- Library content (shipped, replaceable) is stored separately from user data (never overwritten by updates).

## 4. Visual design
- [DECIDED] The look is a core feature, not decoration. MCAT study lasts months or years, and a pleasing app is a reason to come back. Expect constant fine-tuning, so changing the look must always be easy.
- [DECIDED] First three styles: Light, Dark, Biomimetic. Eventually 10 or more.
- [DECIDED] Light and Dark are generic and exam-like, similar to a standardized test. Blue accent.
- [DECIDED] The current home structure is fine for now. It should eventually be very satisfying, using principles learned from other apps, never copied designs.

### 4.1 Style system
- [DEFAULT] A style is one folder in `src/themes/`. Adding, changing or removing it touches nothing else.
- [DEFAULT] A style can change more than colors. Layers, each optional except the first: tokens; component looks (shape, surface, edges); background scene; motion; chart looks; icons; sound later.
- [DEFAULT] A style can also supply its own arrangement of a screen. So screens keep data and actions apart from arrangement, and every arrangement gets the same data.
- [DEFAULT] Any missing layer falls back to a shared default, so a simple style can be small.
- [DEFAULT] A style workbench shows every component and screen in every style, with live edits while tuning.
- Rules for every style: readable contrast, visible keyboard focus, right and wrong never shown by color alone, reduced-motion support, and an effects setting (full, calm, off).
- [DEFAULT] During timed practice and reading, scenes go still and quiet. Reward moments belong between questions, not on top of them.

- [DECIDED] Every style has its own home screen, with its own idea and layout. All get the same data and offer the same actions, so switching style never hides anything.

### 4.2 Biomimetic
- [DEFAULT] Home: the neuron (`docs/home-directions/b.html`). Each thing recalled on a later day grows a twig.
- Reference: "Biomimetic / Organic 2.0": nature as a system, not leaf pictures. Dark deep-water base, cell and membrane shapes, soft bioluminescent light, slow breathing and growth.
- [DEFAULT] Growth means something: living forms develop with real study and logged hours, and never wither as punishment.
- [DEFAULT] Text and controls stay still and crisp. Only surroundings breathe. Neon is an accent, not a surface.

### 4.3 Satisfying by design
- First notes, from Krillion's home page only: one strong idea shapes everything (score is depth in an ocean), one obvious main action, a real sense of place, and a short daily ritual. Some players complain of tiny, low-contrast text, so keep the feeling and not that.
- Sketches in `docs/home-directions/`: a, the road (a mile for each thing recalled later); b, the neuron; c, the answer sheet (bubbles to fill in).
- [DEFAULT] Light gets the answer sheet, because it is the exam-like style, and Dark gets the road. Biomimetic gets the neuron.
- [DEFAULT] Miles, twigs and bubbles are three pictures of one number, counted in one place. It must never be mistaken for a predicted MCAT score.
- [DEFAULT] Before the real home design, study six to eight apps: what happens on each tap, what progress looks like, what invites a return, and what annoys users. Turn that into our own principles.
- Reward learning done, not time spent or taps. Avoid guilt and streak-loss pressure.

## 5. MCAT
### 5.1 Structure
- [DECIDED] MCAT prep is the largest part of the app by far and the long-term priority. When time or quality must be traded, MCAT wins once the thin versions exist.
- The question format supports passages, figures and multi-question sets from the first version, even while only standalone questions exist.
- Taxonomy: section > foundational concept > content category > topic. Everything (questions, readings, cards, videos, mastery) attaches to topics.
- Exam shape (AAMC): C/P 59 questions in 95 min, CARS 53 in 90, B/B 59 in 95, P/S 59 in 95. Total 230.
- CARS has no content topics, so it is tracked by skill and passage type.

### 5.2 Study plans
- [DECIDED] Extremely flexible: several presets to pick from, all adjustable.
- [DEFAULT] Presets are data files. Starting set: adaptive daily plan, content review first, question-heavy, light semester pace, weak areas only, free study.

### 5.3 Questions and tests
- [DECIDED] Short quizzes and single sections early; full-length simulations later.
- [DECIDED] Before submitting, the user marks confidence. A lucky correct guess comes back later.
- [DEFAULT] Three levels: guessing, unsure, confident.
  | | Correct | Wrong |
  |---|---|---|
  | Confident | strong gain, long interval | misconception flag, returns first |
  | Unsure | small gain, medium interval | returns soon |
  | Guessing | almost no gain, returns soon | returns soon, suggests content review |

### 5.4 Mastery
- [DECIDED] Per topic, combining accuracy, question difficulty, forgetting over time, and confidence.
- [DEFAULT] Every attempt is stored raw and mastery is computed from history, so the formula can be improved without losing data.
- [DEFAULT] Flashcards use the published FSRS algorithm instead of an invented one. Topic mastery starts simple and is tuned on real attempts.
- [DEFAULT] Mastery shows how much evidence is behind it ("not enough data yet"). Prototype and check the math in a script before building it.

### 5.5 Library and content policy
- [DECIDED] Huge library over time: lessons, open sources, and private imports (Anki decks, PDFs/notes, outside scores and missed questions, videos/links).
- [DECIDED] Order of work:
  1. Questions come only from existing free sources.
  2. AI-written material is limited to content learning (lessons, summaries, flashcards), not test-style questions.
  3. Original questions come later, only through the verification checklist in 5.8.
- Every item stores source, license, attribution and a shareable flag. Private imports never go into a build or export given to friends.
- Content ships as packs, so the library can grow without an app update.
- Every item has a status (draft, checked, retired) and a "report a problem" button. AI-written lessons cite a source for their facts.
- Free does not mean copyable:
  | Source | Use in the app |
  |---|---|
  | OpenStax questions and text | Bundle with attribution under CC BY-NC-SA (5.6). Check answer availability per book. |
  | Khan Academy MCAT (about 1,100 videos, 3,000 questions) | Link out. Content is CC BY-NC-SA, but its terms bar scraping, and bar using content to train, test or develop AI. |
  | AAMC free material (Practice Exam 1, Unscored Sample Test, 120-question outline course) | Link out and log scores. Never copy. |

### 5.6 OpenStax licensing
- As of 2026 its library is CC BY-NC-SA: noncommercial use only, attribution on every page that shows it, and adaptations carry the same license.
- Its book prefaces bar putting the text into large language models without written permission, while its help center says noncommercial educational AI use is allowed with attribution. These conflict.
- [DEFAULT] Import OpenStax with a plain script. Coding sessions do not read the book text, and a person checks the result.
- [DEFAULT] Show or link OpenStax text with attribution, and do not feed it to an AI. Write original content from the topic list instead.

### 5.7 Reels-style feed (later build)
- [DECIDED] Mixed content: videos, quick quizzes, and some unrelated items.
- [DEFAULT] Built on a generic "card" type with pluggable renderers. Quiz answers in the feed count toward mastery.

### 5.8 Verification checklist for original questions (later build)
- [DECIDED] Original questions go through a backend test procedure before users see them.
- Written from the topic list, not by rewording someone else's question.
- Automatic checks: valid format, one marked answer, topic tag, explanation for every option, source cited, no duplicates, no answer-position or answer-length pattern.
- Blind solve: a separate session answers without seeing the key. Any mismatch blocks the question.
- Numeric answers are recomputed by script. Facts are checked against the cited source.
- A person spot-checks each batch. Problem reports and odd answer statistics send a question back to draft.

### 5.9 Knowledge library and study activities
- [DECIDED] Build a large knowledge library first, then many ways to study from it. Do not hand-write a separate question for every format.
- [DEFAULT] The library is made of small concepts. Each has a type (term, process, relationship, equation, comparison, structure, experiment), a plain explanation, a source, and links: needs, part of, often confused with.
- [DEFAULT] A study activity is a plug-in that declares which concept types it can use. A new activity works at once on every suitable concept. Examples: flashcard, fill the gap, put steps in order, match, compare, label a diagram, solve with changing numbers, explain it yourself, feed card.
- [DEFAULT] "Often confused with" links supply believable wrong answers. An activity refuses a concept that lacks what it needs instead of making a weak question.
- [DEFAULT] Every activity reports the same result (concepts, correct, confidence, kind of thinking), so all of them feed one mastery record. Recognising an answer counts less than recalling it, and recall counts less than applying it.
- Limit: generated activities teach recall, sequences, comparisons and calculation. They cannot produce good passage reasoning, and CARS tests no content. Passages, data questions and CARS are a smaller written collection, linked to concepts where relevant, under 5.8.

### 5.10 Study menu and mixer
- [DECIDED] Many study styles, chosen from a menu: do one style only, or a random mix with adjustable weights.
- [DECIDED] Extremely flexible, and new styles are easy to add later.
- [DEFAULT] A session is a saved recipe: styles and weights, topics, length or time, new versus review, difficulty. Ship a few recipes as data; users can edit, save and name their own.
- [DEFAULT] The review queue picks which concept is due; the mix picks how to study it. If the chosen style cannot use that concept, the next suitable style by weight is used.
- [DEFAULT] The menu is built from the installed styles. Each style supplies its name, description, options, typical time and kind of thinking. A new style appears without editing the menu.
- [DEFAULT] If a mix is all recognition, the app may suggest adding recall or application. It never forces it.

### 5.11 Flip the question (study style)
- [DECIDED] Answer a multiple choice question, then change the question so each other option becomes the correct answer.
- [DEFAULT] Three levels: choose the change that makes option B correct; edit the key details of the question; write the new question freely, then compare with a model answer and rate yourself.
- [DEFAULT] The first two levels are checked by the app. Free writing is self-rated, since there is no AI in the app, and counts for less.
- Content needs: related concepts share named features (for example Km, Vmax and binding site for inhibitor types), so swapping a feature makes a different option correct. Written questions store "this would be correct if" for each wrong option.
- One item can have several stages and report several results, so the activity system supports that from the start.

### 5.12 Content lab
- [DECIDED] A separate unit with its own directive (`content-lab/DIRECTIVE.md`) finds MCAT content and makes sure all content is suitable. Finding, writing and checking are separate roles.
- [DECIDED] Suitability depends on use: some content is right for teaching but not for practice questions.
- [DECIDED] Slightly doubtful items are marked unverified for later review. [DEFAULT] They stay hidden from study until then.
- [DECIDED] Start with very small trials that improve the process each time. Quality over quantity until the user says otherwise.
- Content status is approved, unverified, rejected or retired, and approval is stored per use. This replaces the status list in 5.5.

### 5.13 Games (large, after the library)
- [DECIDED] A big games section for studying: many games, against the computer and with others. Board games and quick games, later a party board mode where players travel a large board and play small games along the way.
- [DECIDED] The library comes first. Games are built after it has grown.
- [DECIDED] A game never contains questions. It asks the study system for one and gets back right or wrong. Every study style and topic works in every game, and answers count toward reviews and mastery.
- [DECIDED] Content is set by the players: review, topics, exam sections, what is hard for them, and more. Everyone can get content that suits only them, or all can play the same set.
- [DECIDED] Players bet on their confidence. Confident and wrong hurts.
- [DECIDED] Luck adds surprise, but knowledge usually wins. Settings can shift this.
- [DECIDED] A middle ground between play and study. Games are allowed to be games; long waits are filled with something useful, and the share of study can be adjusted.
- [DECIDED] Player counts and lengths differ by game. The party mode is long but adjustable: board length, which games appear, and more.
- [DECIDED] Some games have 3D characters the player controls directly, very unlike the rest of the app. The look is decided per game.
- [DECIDED] First mostly one player against the computer, then the same network, then friends online with room codes and no accounts. Online comes last.
- [DECIDED] Our own names, boards and art. Commercial names stay out of the app and this public repository.
- [DEFAULT] Order: a small two-player board game against the computer, a very different second game, several players at one computer, same network, small party games, the party board, online.
- [DEFAULT] The question interface knows nothing about screens, so a game built in another engine can use it too.
- [DEFAULT] Questions a player imported privately are never sent to other players.
- [OPEN] 3D engine: inside the app, or a separate program that the app starts. Decide with a small test of each.
- [OPEN] Name of the party mode, look of each game, who runs an online server.

## 6. Experiences
- [DECIDED] Cover every common premed experience type.
- Types: clinical and non-clinical volunteering, clinical and non-clinical paid work, shadowing, research, teaching/tutoring, leadership, clubs, athletics, advocacy, military, arts, hobbies, conferences, presentations/posters, publications, awards/honors, certifications and training (such as EMT), other.
- Each type maps to an AMCAS and an AACOMAS category through editable data, since categories and limits can change by cycle.
- Experience: organization, role, dates, contact, location, status. Under it: dated hour sessions and reflections.
- Completed and anticipated hours are tracked separately.
- [DECIDED] Quick log must be fast (target: under 15 seconds for a known experience). A weekly catch-up prompt covers missed days. Phone logging comes later.
- Writing workspace with live limits: AMCAS 700 characters, up to 15 entries, three "most meaningful" with 1,325 more; AACOMAS 600 characters. Recheck each cycle.
- Reminder not to record patient-identifying details.

### 6.1 Guided brainstorm (replaces the AI auto-writer)
- [DECIDED] No AI. Preset questions get the user past the blank page.
- Question sets are data files, with a shared core plus extras per experience type (shadowing, research, EMT work and so on).
- One question at a time, skippable, saved as you go. Quick (about 5 questions) and deep versions.
- Answers then appear as movable note cards beside the editor, grouped as facts, moments, what I learned, and why it matters. The user writes the text.
- Can be repeated over the life of an experience, so memories are captured while fresh.

### 6.2 Where do I start?
- [DECIDED] Helps people who want to do more but do not know where to begin.
- Rule-based, no AI: shows which areas have entries and which are empty, what each area is, why schools value it, common ways in, and one small next step.
- "Catch up" flow: recalls past experiences by prompting through each type, and allows estimated dates and hours marked as estimates.
- No invented cutoffs or admission odds. Any benchmark shown must cite a source. Tone is encouraging, never a score of the person.

## 7. Timeline and course planner
- [DECIDED] Visual multi-year timeline with a semester-by-semester planner under it.
- Timeline shows terms, experiences (pulled from section 6), MCAT dates, application milestones and custom events.
- Planner: courses with credits, status, grade, prerequisite tags and science/non-science class; drag between terms.
- Setup asks for current term, expected graduation and planned gap years, then suggests editable milestones. Suggested final MCAT window is January to April of the application year, since scores take 30 to 35 days and a retake stays possible. An earlier window is offered too.
- Score expiry differs by school, commonly two to three years. The timeline warns about it.
- [DEFAULT] Store grades and classification now so a GPA module can be added later.

## 8. Home dashboard
- [DEFAULT] Today's study plan, quick "log hours" button, next dates, mastery snapshot. Cards come from modules.

## 9. Build phases
See IMPLEMENTATION.md.

## 10. Open questions (none block step S0)
- [OPEN] Which styles come after Light, Dark and Biomimetic.
- [OPEN] How sync works between devices.

## 11. What makes this useful
- It does not try to beat AAMC, UWorld, Khan Academy or Anki at their own job. Its value is joining them up: what you missed anywhere, how sure you were, what to do next, and how it fits your years of undergrad.
- Therefore the missed-question and outside-score log matters as much as bundled questions, and works even if the library is small.
- Each pillar must be worth opening on its own with one person's real data.
- A finished screen has real behavior, an empty state that says what to do, an error state, keyboard use, and survives a restart. No dead buttons or placeholder pages.
- Signs of failure at a checkpoint: hours still logged elsewhere, the app unopened for a week, or advice the user ignores. Fix those before adding features.
