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
