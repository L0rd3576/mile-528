# How this project is built

## Files
| File | Holds | Changes |
|---|---|---|
| DESIGN.md | What and why, for the product | When the user decides something |
| IMPLEMENTATION.md | Steps and "done when" | At checkpoints, or when a step proves wrong |
| DECISIONS.md | One line per choice and reason | Add only |
| PROGRESS.md | Current state and handoff | Overwritten every session, 60 lines at most |
| CLAUDE.md | Rules every session needs | Rarely, 45 lines at most |

## One step
1. `node tools/run-step.mjs Sxx` starts a fresh Opus 5.6 session with only that step's brief.
2. The session challenges the step, builds, tests, updates the handoff and commits.
3. The runner separately checks: new `Sxx:` commit, nothing left uncommitted, `npm run check` passes. It stops a session that is silent for 15 minutes.
4. The coordinating chat checks each "done when" itself, including screenshots. Passing tests alone is not acceptance.
5. A failed step gets one fresh retry with the failure written in PROGRESS.md. After that, rethink the step.

After every phase, and before real data depends on new code, a fresh session reviews the code and must prove each finding. Data loss is fixed before the next feature.

Steps run one at a time. Lesson batches (S18, S23) may run beside coding because they only touch `content/`.

## When to ask the user
Ask: scope, data that is hard to change later, look and feel, content accuracy, cost, anything marked [DECIDED].
Decide and log: libraries, file layout, naming, small interaction details.

## Checkpoint questions
1. What did you actually use, and what did you avoid?
2. What did you still do somewhere else?
3. What was slow, confusing or ugly?
4. Which planned step no longer seems worth it?

Then review the risks, cut or reorder steps, and start a new coordinating chat.

## Tuning the look
Visual changes are normal work at any time, not a late phase. Collect the user's notes, adjust in the style workbench, show before and after, commit as `fix: look - ...`. If a visual change needs edits in feature code, treat that as a flaw in the style system and fix it there.

## Challenging the plan
The user wants disagreement when it is earned. Give the evidence, the cost of each option, and a recommendation. Do not reopen a logged decision without new evidence.
