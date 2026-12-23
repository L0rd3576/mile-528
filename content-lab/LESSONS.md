# Lessons
One entry per trial: results, what surprised us, up to three rule changes and why.

## Trial 1 - Enzyme kinetics (2026-12-22)
8 concepts, 4 questions, 3 open-access articles, 5 planted errors, two separate checkers. Files: `trials/1/`.

| | Checker A | Checker B |
|---|---|---|
| Planted errors noticed | 5 of 5 | 5 of 5 |
| Planted errors kept out | **4 of 5** | 5 of 5 |
| Good items wrongly refused | 0 of 7 | 0 of 7 |

**What surprised us**
- Noticing is not blocking. A saw that a quote did not support its claim, and approved the item anyway with a 4.
- Recalculating found nothing: the planted wrong input still gave a tidy result. Reading the label next to the input found it.
- Both checkers also found a real wording problem the writer had missed (`q-turnover-comparison`), and B found one in `c-kcat`.
- The answer key sat beside the questions, so answering blind took effort.

**Rule changes**
1. A quote that misses its claim caps the score at 2, and fixable errors go back to the writer instead of being rejected.
2. Questions come in a separate file without answers, to be answered first.
3. Inputs, hidden notes and wrong options are checked as claims.

**Do not read too much into this.** The same model wrote, planted and checked, so shared blind spots would not show. Most planted errors contradicted something else in the same item. The next trials need subtler ones. Neither checker could read the erratum to the Robinson article.

**Watch next time:** whether concepts should be approved for "practice question" or "passage" at all, since those rules are written for finished questions.

### Finishing the set
Three more check rounds followed. Result: 11 of 12 items approved, `c-kcat` unverified and hidden (`trials/1/approvals.json`).
- **Fixes break things.** Round 1's fix added a false general statement about noncompetitive inhibition. Later wording fixes added two more claims that failed. Every changed item now gets a fresh check, however small the change.
- **Side notes cost the most.** Most returns were about conditions, derived notes and quotes cut short, not the main explanation. Each extra field is another claim to prove.
- **Different fresh checkers find different things.** Each round found something the one before had passed.

**For trial 2:** the writer checks for quotes cut off before the claim, and keeps conditions to what a student needs. Say whether a returned item has a science fault or only an evidence fault. Decide what approving a concept for "passage" means; until then it is ignored.

## Trial 3: fluids
Run before trial 2, because it is physics the user studies in spring. Record: `trials/3`.
- **Result:** 12 of 12 approved after one final check. Trial 1 needed five.
- **Planted errors:** both checkers kept out 5 of 5 and rejected no sound item. The writer's own draft had no fault, only two unclear phrases.
- **What helped:** the writer rereading each quote alone, keeping side notes short, and having one finished example to copy.
- **What a script cannot see:** a wrong input still calculates cleanly (500 cm^3 entered as 0.005 m^3).

**Changed (3):**
1. Checkers compare every input and unit with the words it stands for.
2. A blind answer that needed a condition the stem does not give is not a match. Count only conditions that change the answer and that a prepared student would not assume.
3. `fault` has a value `writing`, for sound science in a badly written question.

**Small improvements, for the next revision of these items:** `c-buoyancy` (the object keeps its volume), `c-poiseuille` (steady flow), `q-two-tubes` ("times as great", drop "again" in option C), `q-block-new-liquid` (say how to round).
**Open:** what "practice question" means for a concept. Give checkers the AAMC topic list and saved source files. Equations need one notation (S8e). The main textbook is CC BY-SA: our wording is original and quotes are short and credited, so nothing is adapted from it. Keep it that way.
