# Uncertain claims and gaps: fluids (4B)

For the coordinator. The checker should not see this file.

## Least certain claims

1. **c-poiseuille, common mistake: "lets the liquid move faster".** No source says this directly. It follows from flow rate = area x speed: 16 times the flow through 4 times the area means 4 times the average speed.
2. **c-poiseuille, blood "is an approximation".** The review says blood is not Newtonian, which breaks an assumption of the equation. It does not say how good the approximation is.
3. **c-continuity, "single speed for each cross-section".** This is my label for a simplification the textbook makes without saying so. With viscosity, v is really an average across the pipe.
4. **c-continuity, "steady", "no branches and no leaks".** The textbook says only that the fluid has "nowhere else" to go. The specific wording is mine.
5. **c-weighing-in-liquid and q-metal-in-oil, any liquid.** The textbook works the example in water. I extended it to oil using F = rho V g, which the textbook gives for any fluid.
6. **c-weighing-in-liquid, reading in air as true weight.** The textbook does this without calling it a simplification. No source given covers the small buoyant force of air.
7. **c-floating-fraction, "total mass divided by total volume".** This applies the density definition to objects that are not solid throughout. The textbook does not state it for hollow objects.
8. **q-narrowing-pipe, option B note.** An area of 2.8 cm^2 gives 147.9 kPa, which rounds to 148. The exact area is 2.83 cm^2.
9. **q-two-tubes, laminar flow.** The stem states that both flows are laminar. I did not check this with a Reynolds number, because no source gives a limit for pipes.
10. **Difficulty.** All four questions are calculations that need at least two steps. No student has tried them.

## Source issues that need a person

- **ShareAlike.** Almost all evidence comes from the Martin textbook (CC BY-SA 4.0). The wording and numbers in the items are mine, but someone should decide whether ShareAlike applies to them, and to the quotes if the app displays them.
- **NASA quotes.** Used three times, in c-continuity and c-bernoulli, to confirm or narrow a claim. The source notes say NASA does not allow AI output to be attributed to it, so these quotes should stay internal. Without them, two Bernoulli conditions ("steady" and "along the same flow path") lose their only direct support.
- **Frontiers article.** Used only in c-poiseuille, for the Newtonian condition and the statement about blood. The current site terms are still unread.
- **Known textbook errors.** The chapter's explanation of wing lift and its IV drip problem were not used, as the source notes advise.

## What was and was not confirmed

- **AAMC topic names:** read on 2026-12-23 at https://students-residents.aamc.org/prepare-mcat-exam/chemical-and-physical-foundations-biological-systems-section-content-category-4b by a page-reading helper, not by me directly. This page is not in `sources.json`. "P = rho g h" and "A v" are typed in plain text in the items.
- **Martin chapter:** the saved copy is byte-identical to the live GitHub file downloaded on 2026-12-23.
- **NASA and Frontiers:** quotes were checked against text copies already saved in `_raw`. I did not download these pages again.
- **Quotes and numbers:** `_tools/build_items.py` checks that each quote appears in the saved source and recalculates every listed calculation. It cannot tell whether a quote supports its claim.

## Gaps: no item written

| AAMC topic | Why |
|---|---|
| Specific gravity | No source defines it. c-weighing-in-liquid uses the same ratio without the name. |
| Pascal's Law | The Martin textbook covers it (tex lines 161 to 192). Left out to stay within 8 concepts. |
| Turbulence at high velocities | Martin describes turbulence but does not link it to speed. The source notes say the NASA pages cover boundary layers only. |
| Surface tension | No usable source. |
| Venturi effect | c-bernoulli and c-continuity cover the physics. The only page that names it is about a wrong theory of lift. |
| Pitot tube | Only NASA covers it, and only for aircraft. |

Viscosity has no concept of its own. It is defined inside c-poiseuille and could be split out if the limit rises.
Pulse, vessel branching and other blood-flow uses are also missing, because the sources say little about them.
