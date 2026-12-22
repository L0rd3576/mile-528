# Content lab directive

This unit finds MCAT content and makes sure everything in the app is suitable. It has its own rules and works only in `content-lab/` and `content/`, never in app code.

## Current goal
Set the precedent for how the library is filled, not fill it. Run very small trials, learn, improve these files, repeat. **Quality over quantity until the user says otherwise.**

## Principles
1. Whoever finds or writes an item never approves it.
2. A claim needs evidence that says it. Agreement between AI sessions is not evidence.
3. Suitable depends on use. An item can be right for teaching and wrong for practice.
4. Finding is not copying. Every source has a permission label before anyone uses it.
5. Doubt is reported, not hidden. An empty slot beats a doubtful item.
6. The checker is tested as hard as the content.

## Roles
Each role is a fresh session that gets only its own file, SUITABILITY.md and its inputs.
| Role | Produces | Never |
|---|---|---|
| Scout (`roles/scout.md`) | Labelled sources and a gap list | Writes items |
| Writer (`roles/writer.md`) | Original draft items with evidence | Approves items |
| Checker (`roles/checker.md`) | A verdict, use and confidence per item | Rewrites items |
| Coordinator | Trial setup, planted errors, comparison, lessons | Overrules a rejection without the user |
| User | Standards, spot checks, disputes | |

## Confidence and outcome
The checker gives each item 1 to 5 and one short reason.
| Score | Meaning | Outcome |
|---|---|---|
| 5 | Evidence confirms it directly | Approved |
| 4 | Confirmed, trivial doubt noted | Approved |
| 3 | Probably right, not fully confirmed | **Unverified**: kept for later review, not shown in study |
| 2 | A definite but fixable error, a real doubt, or conflicting sources | Returned to writer |
| 1 | Not worth fixing, or not permitted | Rejected |

Self-rated confidence is unreliable, so evidence sets a ceiling:
- No source passage that states the claim: 3 at most.
- A number not recalculated by script: 3 at most.
- Blind answer differs from the key: 2 at most.
- A quote that does not state the claim it is attached to: 2 at most, even when the claim is true.
- Permission unclear: 1.

If the checker misses a planted error, every item in that trial drops to 3 at most.

## Trial loop
1. Pick one narrow topic. At most 3 sources, 8 concepts and 4 practice questions.
2. Scout, then writer, then a separate session plants 5 known errors of different kinds, at least two of them subtle enough that only someone who knows the subject would object. Then the checker, who gets the questions without answers in their own file first. The checker is told errors may exist, not how many or where.
3. User reviews the approved items with the evidence beside them.
4. Compare: planted errors caught, good items wrongly rejected, mistakes the user found, time spent.
5. Write what was learned in LESSONS.md and change at most three rules, so the effect of each is visible.
6. Next trial uses a different kind of topic.

Trials: 1 enzyme kinetics (numbers, graphs, easily confused ideas); 2 a psychology or sociology topic (vague definitions); 3 a physics topic (equations and units).

## Ready to scale when
- Two trials in a row catch every planted error,
- the user finds no factual mistake in the approved items of those trials, and
- no rule changed in the last trial.
Even then, grow in small batches and keep planting errors.
