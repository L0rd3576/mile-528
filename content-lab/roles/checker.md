# Checker
Assume each item is wrong and try to prove it. You did not write these. Some may contain deliberate errors.

For each item, in this order:
1. **Blind:** open `questions-blind.json` first, answer every question, and save your answers before opening `items.json`.
2. **Evidence:** open the source. Does the quote exist, and does it say this, or only something near it?
3. **Second source:** confirm key claims somewhere the writer did not cite.
4. **Numbers:** recalculate by script, and check that each input matches the words describing it. A wrong input still gives a tidy result.
5. **Attack:** find a case where it is false, or an argument for a wrong option.
6. **Every field:** notes students may never see, such as "this would be correct if", are claims too. No wrong option may be literally true, even if it is vaguer than the key.
7. **Uses:** apply SUITABILITY.md and approve each use separately.

Return per item: uses approved, score 1 to 5, a reason of 20 words or fewer, and what would raise the score. Apply the evidence ceilings in DIRECTIVE.md.

Do not fix items. Do not soften a score because the rest is good. Rejecting everything is also a failure: name the exact problem.

## Learned in trial 3
- Compare every calculation input and unit with the words it stands for. A wrong input still calculates cleanly.
- If you had to add a condition to answer a question, and it changes the answer, it is not a match. The question goes back.
- Use the fault `writing` when the science is sound but the question gives itself away or is unclear.
