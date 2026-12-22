# Decisions
One line each: choice, then reason. Add new lines at the end. To reverse one, add a line saying so.

- D1 Tauri 2 + React + SQLite: small desktop app now, same UI can reach phones later.
- D2 Local data, no accounts: private, free to run, works offline.
- D3 No AI inside the app: AMCAS applicants certify the writing is their own, and it keeps the app free.
- D4 Opus 5.6 plans and codes everything: user's choice for this project.
- D5 Thin versions of all three pillars before depth: finds wrong ideas early and tests the risky MCAT part sooner.
- D6 Missed-question and score log comes before a big question bank: useful with no bundled content.
- D7 Check OpenStax questions before building on them: free questions may be too few or too easy.
- D8 Confidence is recorded before every answer: lucky guesses must not count as knowledge.
- D9 Store raw attempts, calculate mastery: the formula will change.
- D10 Desktop quick log plus weekly prompt, phone later: user's choice; review at checkpoint A.
- D11 Build an installer in S0, not at the end: packaging problems are cheaper to find early.
- D12 One theme plus an extreme test theme in S1: proves five styles are possible without building them.
- D13 Plain files for project memory, no vector database or memory server: enough for a one-person project.
- D14 User is the only tester for now: recommend one or two premed friends before S24 ships.
- D15 Replaces D14's timing: outside testers join once the app is polished and usable. User's choice.
- D16 MCAT is the long-term priority; its known content gaps are handled later, but the question format supports passages from S8 because stored history is hard to change.
- D17 Knowledge library plus plug-in study activities, not a giant question list: one checked concept serves many formats, and fixing it fixes them all.
- D18 Passage reasoning and CARS stay hand-written and reviewed: templates cannot make them well.
- D19 App identifier is `app.premed.desktop` and should not change after real data exists: Windows names the app's data folder after it, so a rename would hide saved data.
- D20 "The app opens" is tested by `npm run try-installer`, which reads the page inside the installed app: a blank window would otherwise pass. (Objection raised in S0.)
- D21 Installer is per-user and unsigned: needs no admin rights or paid certificate; revisit signing before outside testers join.
- D22 TypeScript stays on 6.0: typescript-eslint does not support 7 yet.
- D23 `npm run check` leaves out Rust: S0 has no Rust logic, and `npm run installer` compiles it. Add Rust checks when S2 brings database code.
