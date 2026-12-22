# Least certain claims and gaps

For the coordinator. The checker does not see this file.

## Least certain, most doubtful first

1. **`q-binding-mode`, `c-noncompetitive`: the definition used.** The question defines noncompetitive inhibition as equal binding to E and ES (Wang). Robinson defines it by binding away from the active site and never says "equal affinity". A student taught only Robinson's version may not recognize the correct option. Both sources agree on the Km and Vmax data in the question.
2. **AAMC topic labels.** I could not open the AAMC outline because its site returned a browser check. The wording comes from a search summary of AAMC pages. The summary also says mixed and uncompetitive inhibition are tagged for biochemistry (BC). Compare the labels with the outline before import: https://students-residents.aamc.org/biological-and-biochemical-foundations-living-systems-foundational-concept-1/biological-and-biochemical-foundations-living-systems-content-category-1a
3. **`c-mixed`: which way Km moves.** No source says in words that Km rises when the inhibitor prefers E and falls when it prefers ES. I worked it out from Wang Eq 16.
4. **`q-plot-pattern`, option C.** "Above the x-axis, left of the y-axis" is worked out from Wang Eqs 5 and 16. Wang says only that mixed lines cross "elsewhere than the y-axis". If Ki > Ki', they cross below the x-axis.
5. **`c-km`: the affinity caveat.** Robinson says high Km means low affinity. The caution that Km is not purely about binding is my inference from Km = (k-1 + kcat)/k1. No source states it in words.
6. **`c-noncompetitive`: why Km stays the same.** "The enzyme that remains free of inhibitor behaves normally" extends Robinson's remark that these inhibitors in effect lower the active enzyme concentration.
7. **`c-uncompetitive`: why Km falls.** This follows Robinson's equilibrium explanation. Robinson also says affinity "is actually increased". I left that out because it relies on reading Km as affinity.
8. **`c-mixed`: the urease example.** It comes from Wang's one-sentence summary of Benini et al. (2014). I did not open the original paper. It is labelled beyond the exam.
9. **Difficulty.** `q-plot-pattern` needs three steps and may be hard for a stand-alone question. The apparent Km and Vmax formulas in the inhibitor concepts may go beyond what the exam expects, but no question requires them.

## Not backed by a source

- **Common mistakes and wrong-option misunderstandings** are my judgment. The sources do not report how often students make them.
- **All numbers in examples and questions are invented**, including both enzymes in `q-turnover-comparison`. None are measured data.
- **Intended uses** are proposals. Each use still needs its own approval.

## About the evidence

- Quotes marked `verbatim` were matched by script against the article text from PMC, including the section and paragraph given. I used PMC copies, not the publisher pages listed in `sources.json`.
- Quotes marked `equation transcribed to plain text` were typed from the equations and compared by eye. Check these against the articles.
- Wang writes inhibitor effects in terms of kcat. The Vmax versions use Wang Eq 3 and assume total enzyme is unchanged.
- Robinson has a published erratum whose content is unknown (noted in `sources.json`). I did not look for it. Most of the plain-language inhibitor claims rely on Robinson.
- Robinson is inconsistent about Vmax: one passage calls it a limit never truly reached, another says it "is reached at relatively low substrate concentrations" when Km is low. I used the first.

## Gaps: no item written

- **When Km equals the ES dissociation constant** (product formation much slower than substrate release): no source states it.
- **Competitive inhibitors that bind away from the active site:** no source covers them.
- **How common each inhibition type is:** only one remark, that uncompetitive inhibition is "rather rare".

Left out because of the 8-concept limit, although sources cover them:

- why initial rates are used (appears only as a condition)
- catalytic efficiency, kcat/Km, and the diffusion limit
- irreversible inhibition, cooperativity and allosteric enzymes
- Km compared with the substrate concentration in the cell

No question has uncompetitive or mixed inhibition as its correct answer. They appear only as wrong options.
