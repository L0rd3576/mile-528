# Every study item, as read and approved

Made by `src/modules/mcat/content.test.tsx`. Read every change before accepting it.

# Control of Enzyme Activity

## Flashcard

### flashcard/c-mm-equation/explain

Step recall (recall; c-mm-equation)
**The Michaelis-Menten equation** What does it describe, and what does each part mean?
Answer: An enzyme has a limited number of active sites. When substrate is scarce, most sites sit empty, so adding substrate raises the rate almost in proportion. As sites fill, each further addition helps less. The equation v0 = Vmax[S] / (Km + [S]) describes this leveling off. Vmax is the ceiling the curve approaches, and Km sets how much substrate it takes to get partway there. Because [S] also appears in the denominator, the rate gets closer and closer to Vmax without ever equaling it.

### flashcard/c-mm-equation/mistake

Step recall (recall; c-mm-equation)
**The Michaelis-Menten equation** A common mistake is assuming the rate stays proportional to [S], so that tripling substrate triples the rate. Why is that wrong?
Answer: That is nearly true only while [S] is far below Km.

### flashcard/c-km/explain

Step recall (recall; c-km)
**Km, the Michaelis constant** What is it? Explain it before you look.
Answer: Km is the substrate concentration at which an enzyme works at half of its Vmax. It answers the question 'how much substrate does this enzyme need?' A low Km means a little substrate is enough to get the enzyme to half speed. A high Km means it needs more. A low Km is often taken as a sign of tight binding, but Km also depends on how fast bound substrate is turned into product, so it is not a pure measure of affinity. Km is a concentration, so it carries units such as mmol/L.

### flashcard/c-km/mistake

Step recall (recall; c-km)
**Km, the Michaelis constant** A common mistake is saying that Km is half of Vmax. Why is that wrong?
Answer: Half of Vmax is a rate. Km is the substrate concentration that produces that rate.

### flashcard/c-kcat/explain

Step recall (recall; c-kcat)
**kcat is Vmax per unit of enzyme** Why is this so, and what is it useful for? Explain it before you look.
Answer: Vmax depends on how much enzyme is in the tube: twice the enzyme gives twice the Vmax. Dividing Vmax by the total enzyme concentration removes that effect and leaves kcat, the turnover number. kcat is how many substrate molecules one saturated enzyme molecule converts per unit time. It lets you compare the top speeds of two enzymes even when their assays used different amounts of enzyme. Below saturation, Km matters too. If two enzymes have different Km values, a molecule of the one with the lower kcat can work faster at low substrate, provided its Km is low enough.

### flashcard/c-double-reciprocal/explain

Step recall (recall; c-double-reciprocal)
**Reading a double-reciprocal (Lineweaver-Burk) plot** How is it done, and what does it show?
Answer: Measure initial rates at several substrate concentrations, then graph 1/v0 against 1/[S]. For an enzyme that follows the Michaelis-Menten equation, the curve becomes a straight line. The line meets the y-axis at 1/Vmax and the x-axis at -1/Km, and its slope is Km/Vmax. Both intercepts are reciprocals, so directions flip: a higher y-intercept means a lower Vmax, and an x-intercept closer to zero means a higher Km.

### flashcard/c-double-reciprocal/mistake

Step recall (recall; c-double-reciprocal)
**Reading a double-reciprocal (Lineweaver-Burk) plot** A common mistake is reading a higher y-intercept as a higher Vmax. Why is that wrong?
Answer: The intercept is 1/Vmax, so it rises as Vmax falls.

### flashcard/c-competitive/explain

Step recall (recall; c-competitive)
**Competitive inhibition** How does it work? Explain it before you look.
Answer: A competitive inhibitor binds only to enzyme that has no substrate on it, often because it resembles the substrate and fits the active site. Substrate and inhibitor are then rivals for the same free enzyme. Adding more substrate wins more of the enzyme back, so with enough substrate the original Vmax is still approached. It takes more substrate to reach half of Vmax, so the apparent Km goes up. An example is malonate, which resembles succinate and blocks succinate dehydrogenase.

### flashcard/c-competitive/mistake

Step recall (recall; c-competitive)
**Competitive inhibition** A common mistake is thinking Vmax falls because the enzyme is being blocked. Why is that wrong?
Answer: At saturating substrate the inhibitor is outcompeted.

### flashcard/c-uncompetitive/explain

Step recall (recall; c-uncompetitive)
**Uncompetitive inhibition** How does it work? Explain it before you look.
Answer: An uncompetitive inhibitor cannot bind until substrate is already on the enzyme. It locks up the ES complex, so some enzyme is always out of action even when substrate is plentiful, and Vmax falls. Removing ES also pulls more free enzyme and substrate into forming ES. Half of the new, lower Vmax is therefore reached at a lower substrate concentration, and the apparent Km falls by the same factor as Vmax.

### flashcard/c-uncompetitive/mistake

Step recall (recall; c-uncompetitive)
**Uncompetitive inhibition** A common mistake is seeing the lower Km and concluding that the inhibitor helps the enzyme. Why is that wrong?
Answer: The rate is lower at every substrate concentration, because Vmax falls too.

### flashcard/c-mixed/explain

Step recall (recall; c-mixed)
**Mixed inhibition** How does it work? Explain it before you look.
Answer: A mixed inhibitor can bind the enzyme whether or not substrate is there, with its own affinity for each form. Because it can still bind ES, extra substrate cannot fully rescue the enzyme, and Vmax falls. The apparent Km depends on which form it prefers. If it binds free enzyme more tightly, it acts partly like a competitive inhibitor and Km rises. If it binds ES more tightly, it acts partly like an uncompetitive one and Km falls. If it binds both equally tightly, Km stays the same. That special case is called noncompetitive inhibition here, though some books define noncompetitive by where the inhibitor binds instead.

### flashcard/c-mixed/mistake

Step recall (recall; c-mixed)
**Mixed inhibition** A common mistake is memorizing one direction for Km. Why is that wrong?
Answer: It can rise or fall, depending on which enzyme form the inhibitor prefers.

### flashcard/c-noncompetitive/mistake

Step recall (recall; c-noncompetitive)
**Noncompetitive inhibition** A common mistake is expecting extra substrate to restore the original Vmax. Why is that wrong?
Answer: That works only for competitive inhibitors.

### Refused

- c-kcat: mistake: it does not say what people do and then why it is wrong
- c-noncompetitive: explain: its explanation has 122 words, too many to compare an answer with

## Flip the question

### flip/q-rate-prediction/choose

Step answer (apply; c-mm-equation, c-km)
**Control of Enzyme Activity** An enzyme follows Michaelis-Menten kinetics with a Km of 4.0 mM. When [S] is 4.0 mM, the initial rate is 30 uM/s. The assay is repeated with the same amount of enzyme and [S] raised to 12.0 mM. What initial rate is expected?
- A. 30 uM/s
- B. 45 uM/s
- C. 60 uM/s
- D. 90 uM/s
Answer: B. 45 uM/s
Why: Use the first measurement to find Vmax, since the rate at [S] = Km is half of Vmax. Then put the new [S] into the Michaelis-Menten equation.

Step choose-A (apply; c-mm-equation, c-km)
**Control of Enzyme Activity** An enzyme follows Michaelis-Menten kinetics with a Km of 4.0 mM. When [S] is 4.0 mM, the initial rate is 30 uM/s. The assay is repeated with the same amount of enzyme and [S] raised to 12.0 mM. What initial rate is expected?
Which change would make option A the right answer?
- If the enzyme were already essentially saturated at 4.0 mM, which would need a Km far below 4.0 mM.
- If [S] were raised to a concentration very far above Km.
- If both substrate concentrations were far below Km, where rate is nearly proportional to [S].
Answer: If the enzyme were already essentially saturated at 4.0 mM, which would need a Km far below 4.0 mM.
Why: At [S] = Km only half of Vmax is reached, so there is still room for the rate to rise.

Step choose-C (apply; c-mm-equation, c-km)
**Control of Enzyme Activity** An enzyme follows Michaelis-Menten kinetics with a Km of 4.0 mM. When [S] is 4.0 mM, the initial rate is 30 uM/s. The assay is repeated with the same amount of enzyme and [S] raised to 12.0 mM. What initial rate is expected?
Which change would make option C the right answer?
- If the enzyme were already essentially saturated at 4.0 mM, which would need a Km far below 4.0 mM.
- If [S] were raised to a concentration very far above Km.
- If both substrate concentrations were far below Km, where rate is nearly proportional to [S].
Answer: If [S] were raised to a concentration very far above Km.
Why: This is Vmax. At 12.0 mM the enzyme is at three quarters of Vmax, not at its limit.

Step choose-D (apply; c-mm-equation, c-km)
**Control of Enzyme Activity** An enzyme follows Michaelis-Menten kinetics with a Km of 4.0 mM. When [S] is 4.0 mM, the initial rate is 30 uM/s. The assay is repeated with the same amount of enzyme and [S] raised to 12.0 mM. What initial rate is expected?
Which change would make option D the right answer?
- If the enzyme were already essentially saturated at 4.0 mM, which would need a Km far below 4.0 mM.
- If [S] were raised to a concentration very far above Km.
- If both substrate concentrations were far below Km, where rate is nearly proportional to [S].
Answer: If both substrate concentrations were far below Km, where rate is nearly proportional to [S].
Why: This triples the rate because [S] tripled, and it is higher than Vmax (60 uM/s).

### flip/q-turnover-comparison/choose

Step answer (apply; c-kcat)
**Control of Enzyme Activity** A wild-type enzyme and a point mutant are assayed under the same conditions, but with different amounts of enzyme. All of the enzyme in each assay is active.
| Enzyme | Vmax (uM/s) | Total enzyme (uM) |
| Wild type | 40 | 0.20 |
| Mutant | 60 | 0.50 |
What is the ratio of the mutant's turnover number to the wild type's?
- A. 0.60
- B. 1.0
- C. 1.5
- D. 3.8
Answer: A. 0.60
Why: Compare how much Vmax rose with how much enzyme was added. The mutant assay had 2.5 times as much enzyme but only 1.5 times the Vmax. Each mutant molecule therefore converts less substrate per second at saturation: 1.5/2.5 = 0.60 of the wild-type value.

Step choose-B (apply; c-kcat)
**Control of Enzyme Activity** A wild-type enzyme and a point mutant are assayed under the same conditions, but with different amounts of enzyme. All of the enzyme in each assay is active.
| Enzyme | Vmax (uM/s) | Total enzyme (uM) |
| Wild type | 40 | 0.20 |
| Mutant | 60 | 0.50 |
What is the ratio of the mutant's turnover number to the wild type's?
Which change would make option B the right answer?
- If the mutant's Vmax were 100 uM/s at 0.50 uM enzyme.
- If both assays had contained the same enzyme concentration and still given these Vmax values.
- If the mutant's Vmax were about 380 uM/s at 0.50 uM enzyme.
Answer: If the mutant's Vmax were 100 uM/s at 0.50 uM enzyme.
Why: The mutant assay had 2.5 times as much enzyme, so equal turnover numbers would give a mutant Vmax of 100 uM/s. It was only 60 uM/s.

Step choose-C (apply; c-kcat)
**Control of Enzyme Activity** A wild-type enzyme and a point mutant are assayed under the same conditions, but with different amounts of enzyme. All of the enzyme in each assay is active.
| Enzyme | Vmax (uM/s) | Total enzyme (uM) |
| Wild type | 40 | 0.20 |
| Mutant | 60 | 0.50 |
What is the ratio of the mutant's turnover number to the wild type's?
Which change would make option C the right answer?
- If the mutant's Vmax were 100 uM/s at 0.50 uM enzyme.
- If both assays had contained the same enzyme concentration and still given these Vmax values.
- If the mutant's Vmax were about 380 uM/s at 0.50 uM enzyme.
Answer: If both assays had contained the same enzyme concentration and still given these Vmax values.
Why: This compares Vmax values (60/40) and ignores that the mutant assay contained more enzyme.

Step choose-D (apply; c-kcat)
**Control of Enzyme Activity** A wild-type enzyme and a point mutant are assayed under the same conditions, but with different amounts of enzyme. All of the enzyme in each assay is active.
| Enzyme | Vmax (uM/s) | Total enzyme (uM) |
| Wild type | 40 | 0.20 |
| Mutant | 60 | 0.50 |
What is the ratio of the mutant's turnover number to the wild type's?
Which change would make option D the right answer?
- If the mutant's Vmax were 100 uM/s at 0.50 uM enzyme.
- If both assays had contained the same enzyme concentration and still given these Vmax values.
- If the mutant's Vmax were about 380 uM/s at 0.50 uM enzyme.
Answer: If the mutant's Vmax were about 380 uM/s at 0.50 uM enzyme.
Why: This multiplies Vmax by enzyme concentration in each assay instead of dividing.

### flip/q-plot-pattern/choose

Step answer (apply; c-competitive, c-double-reciprocal)
**Control of Enzyme Activity** Initial rates of an enzyme that follows Michaelis-Menten kinetics are measured with and without a fixed concentration of a reversible inhibitor. Km is the value without inhibitor.
| [S] | Rate with inhibitor, as a percentage of rate without |
| 0.1 x Km | 35% |
| 100 x Km | 98% |
If 1/v0 is plotted against 1/[S] for both data sets, how will the two lines be arranged?
- A. They will be parallel.
- B. They will cross on the x-axis.
- C. They will cross above the x-axis, left of the y-axis.
- D. They will cross on the y-axis.
Answer: D. They will cross on the y-axis.
Why: The high-[S] row tests Vmax: a rate close to normal means Vmax is unchanged. The low-[S] row shows that more substrate is now needed, so Km is higher. An unchanged Vmax fixes the y-intercept.

Step choose-A (apply; c-competitive, c-double-reciprocal)
**Control of Enzyme Activity** Initial rates of an enzyme that follows Michaelis-Menten kinetics are measured with and without a fixed concentration of a reversible inhibitor. Km is the value without inhibitor.
| [S] | Rate with inhibitor, as a percentage of rate without |
| 0.1 x Km | 35% |
| 100 x Km | 98% |
If 1/v0 is plotted against 1/[S] for both data sets, how will the two lines be arranged?
Which change would make option A the right answer?
- If the inhibitor bound only ES. For example, the rates might be about 85% of normal at low [S] and 34% at high [S].
- If the inhibitor were noncompetitive, binding free enzyme and ES equally tightly, for example with about 33% of the normal rate at both concentrations.
- If the inhibitor also bound ES, but less tightly than free enzyme. For example, the rate at high [S] might stay near 66% of normal.
Answer: If the inhibitor bound only ES. For example, the rates might be about 85% of normal at low [S] and 34% at high [S].
Why: Parallel lines mean uncompetitive inhibition, which is strongest at high [S]. Here the inhibition nearly disappears at high [S].

Step choose-B (apply; c-competitive, c-double-reciprocal)
**Control of Enzyme Activity** Initial rates of an enzyme that follows Michaelis-Menten kinetics are measured with and without a fixed concentration of a reversible inhibitor. Km is the value without inhibitor.
| [S] | Rate with inhibitor, as a percentage of rate without |
| 0.1 x Km | 35% |
| 100 x Km | 98% |
If 1/v0 is plotted against 1/[S] for both data sets, how will the two lines be arranged?
Which change would make option B the right answer?
- If the inhibitor bound only ES. For example, the rates might be about 85% of normal at low [S] and 34% at high [S].
- If the inhibitor were noncompetitive, binding free enzyme and ES equally tightly, for example with about 33% of the normal rate at both concentrations.
- If the inhibitor also bound ES, but less tightly than free enzyme. For example, the rate at high [S] might stay near 66% of normal.
Answer: If the inhibitor were noncompetitive, binding free enzyme and ES equally tightly, for example with about 33% of the normal rate at both concentrations.
Why: Crossing on the x-axis means Km is unchanged and Vmax is lower, which would reduce the rate by the same percentage at every [S].

Step choose-C (apply; c-competitive, c-double-reciprocal)
**Control of Enzyme Activity** Initial rates of an enzyme that follows Michaelis-Menten kinetics are measured with and without a fixed concentration of a reversible inhibitor. Km is the value without inhibitor.
| [S] | Rate with inhibitor, as a percentage of rate without |
| 0.1 x Km | 35% |
| 100 x Km | 98% |
If 1/v0 is plotted against 1/[S] for both data sets, how will the two lines be arranged?
Which change would make option C the right answer?
- If the inhibitor bound only ES. For example, the rates might be about 85% of normal at low [S] and 34% at high [S].
- If the inhibitor were noncompetitive, binding free enzyme and ES equally tightly, for example with about 33% of the normal rate at both concentrations.
- If the inhibitor also bound ES, but less tightly than free enzyme. For example, the rate at high [S] might stay near 66% of normal.
Answer: If the inhibitor also bound ES, but less tightly than free enzyme. For example, the rate at high [S] might stay near 66% of normal.
Why: This pattern means mixed inhibition, in which Vmax is lower. Here the rate at very high [S] is almost normal, so Vmax is unchanged.

### flip/q-binding-mode/choose

Step answer (apply; c-noncompetitive)
**Control of Enzyme Activity** A reversible inhibitor is added at a fixed concentration to an enzyme that follows Michaelis-Menten kinetics. Enzyme that is carrying inhibitor makes no product.
|  | Apparent Km (mM) | Apparent Vmax (uM/min) |
| No inhibitor | 3.0 | 90 |
| With inhibitor | 3.0 | 30 |
E is free enzyme and ES is the enzyme-substrate complex. Which binding behavior best explains the data?
- A. It binds E but not ES.
- B. It binds E and ES, but E more tightly.
- C. It binds E and ES equally tightly.
- D. It binds ES but not E.
Answer: C. It binds E and ES equally tightly.
Why: A lower Vmax shows that the inhibitor binds ES. An unchanged Km shows that it does not favor either form. Together these describe noncompetitive inhibition, defined as equal binding to E and ES. Some books instead define it as binding away from the active site. These data show which enzyme forms are bound, not where on the enzyme.

Step choose-A (apply; c-noncompetitive)
**Control of Enzyme Activity** A reversible inhibitor is added at a fixed concentration to an enzyme that follows Michaelis-Menten kinetics. Enzyme that is carrying inhibitor makes no product.
|  | Apparent Km (mM) | Apparent Vmax (uM/min) |
| No inhibitor | 3.0 | 90 |
| With inhibitor | 3.0 | 30 |
E is free enzyme and ES is the enzyme-substrate complex. Which binding behavior best explains the data?
Which change would make option A the right answer?
- If Vmax had stayed at 90 uM/min and Km had risen, for example to 9.0 mM.
- If Vmax had fallen to 30 uM/min and Km had risen, for example to 5.0 mM.
- If Vmax had fallen to 30 uM/min and Km had fallen to 1.0 mM.
Answer: If Vmax had stayed at 90 uM/min and Km had risen, for example to 9.0 mM.
Why: Binding only E is competitive inhibition. Vmax would stay at 90 and Km would rise.

Step choose-B (apply; c-noncompetitive)
**Control of Enzyme Activity** A reversible inhibitor is added at a fixed concentration to an enzyme that follows Michaelis-Menten kinetics. Enzyme that is carrying inhibitor makes no product.
|  | Apparent Km (mM) | Apparent Vmax (uM/min) |
| No inhibitor | 3.0 | 90 |
| With inhibitor | 3.0 | 30 |
E is free enzyme and ES is the enzyme-substrate complex. Which binding behavior best explains the data?
Which change would make option B the right answer?
- If Vmax had stayed at 90 uM/min and Km had risen, for example to 9.0 mM.
- If Vmax had fallen to 30 uM/min and Km had risen, for example to 5.0 mM.
- If Vmax had fallen to 30 uM/min and Km had fallen to 1.0 mM.
Answer: If Vmax had fallen to 30 uM/min and Km had risen, for example to 5.0 mM.
Why: A preference for E is mixed inhibition that raises the apparent Km, but Km did not change.

Step choose-D (apply; c-noncompetitive)
**Control of Enzyme Activity** A reversible inhibitor is added at a fixed concentration to an enzyme that follows Michaelis-Menten kinetics. Enzyme that is carrying inhibitor makes no product.
|  | Apparent Km (mM) | Apparent Vmax (uM/min) |
| No inhibitor | 3.0 | 90 |
| With inhibitor | 3.0 | 30 |
E is free enzyme and ES is the enzyme-substrate complex. Which binding behavior best explains the data?
Which change would make option D the right answer?
- If Vmax had stayed at 90 uM/min and Km had risen, for example to 9.0 mM.
- If Vmax had fallen to 30 uM/min and Km had risen, for example to 5.0 mM.
- If Vmax had fallen to 30 uM/min and Km had fallen to 1.0 mM.
Answer: If Vmax had fallen to 30 uM/min and Km had fallen to 1.0 mM.
Why: Binding only ES is uncompetitive inhibition, which lowers Km by the same factor as Vmax.

### flip/q-binding-mode/edit

Step answer (apply; c-noncompetitive)
**Control of Enzyme Activity** A reversible inhibitor is added at a fixed concentration to an enzyme that follows Michaelis-Menten kinetics. Enzyme that is carrying inhibitor makes no product.
|  | Apparent Km (mM) | Apparent Vmax (uM/min) |
| No inhibitor | 3.0 | 90 |
| With inhibitor | 3.0 | 30 |
E is free enzyme and ES is the enzyme-substrate complex. Which binding behavior best explains the data?
- A. It binds E but not ES.
- B. It binds E and ES, but E more tightly.
- C. It binds E and ES equally tightly.
- D. It binds ES but not E.
Answer: C. It binds E and ES equally tightly.
Why: A lower Vmax shows that the inhibitor binds ES. An unchanged Km shows that it does not favor either form. Together these describe noncompetitive inhibition, defined as equal binding to E and ES. Some books instead define it as binding away from the active site. These data show which enzyme forms are bound, not where on the enzyme.

Step edit-A (apply; c-noncompetitive, c-competitive)
**Control of Enzyme Activity** A reversible inhibitor is added at a fixed concentration to an enzyme that follows Michaelis-Menten kinetics. Enzyme that is carrying inhibitor makes no product.
|  | Apparent Km (mM) | Apparent Vmax (uM/min) |
| No inhibitor | 3.0 | 90 |
| With inhibitor | 3.0 | 30 |
E is free enzyme and ES is the enzyme-substrate complex. Which binding behavior best explains the data?
Change the details so that option A becomes the right answer. As it stands: Apparent Km: unchanged; Apparent Vmax: decreases
- A. It binds E but not ES.
- B. It binds E and ES, but E more tightly.
- C. It binds E and ES equally tightly.
- D. It binds ES but not E.
Answer: Apparent Km: increases; Apparent Vmax: unchanged
Why: Binding only E is competitive inhibition. Vmax would stay at 90 and Km would rise.

Step edit-B (apply; c-noncompetitive, c-mixed)
**Control of Enzyme Activity** A reversible inhibitor is added at a fixed concentration to an enzyme that follows Michaelis-Menten kinetics. Enzyme that is carrying inhibitor makes no product.
|  | Apparent Km (mM) | Apparent Vmax (uM/min) |
| No inhibitor | 3.0 | 90 |
| With inhibitor | 3.0 | 30 |
E is free enzyme and ES is the enzyme-substrate complex. Which binding behavior best explains the data?
Change the details so that option B becomes the right answer. As it stands: Apparent Km: unchanged; Apparent Vmax: decreases
- A. It binds E but not ES.
- B. It binds E and ES, but E more tightly.
- C. It binds E and ES equally tightly.
- D. It binds ES but not E.
Answer: Apparent Km: increases; Apparent Vmax: decreases
Why: A preference for E is mixed inhibition that raises the apparent Km, but Km did not change.

Step edit-D (apply; c-noncompetitive, c-uncompetitive)
**Control of Enzyme Activity** A reversible inhibitor is added at a fixed concentration to an enzyme that follows Michaelis-Menten kinetics. Enzyme that is carrying inhibitor makes no product.
|  | Apparent Km (mM) | Apparent Vmax (uM/min) |
| No inhibitor | 3.0 | 90 |
| With inhibitor | 3.0 | 30 |
E is free enzyme and ES is the enzyme-substrate complex. Which binding behavior best explains the data?
Change the details so that option D becomes the right answer. As it stands: Apparent Km: unchanged; Apparent Vmax: decreases
- A. It binds E but not ES.
- B. It binds E and ES, but E more tightly.
- C. It binds E and ES equally tightly.
- D. It binds ES but not E.
Answer: Apparent Km: decreases; Apparent Vmax: decreases, by the same factor as Km
or Apparent Km: decreases; Apparent Vmax: decreases
Why: Binding only ES is uncompetitive inhibition, which lowers Km by the same factor as Vmax.

### Refused

- q-rate-prediction: edit the details: it does not state two or more named features that could be changed
- q-turnover-comparison: edit the details: it does not state two or more named features that could be changed
- q-plot-pattern: edit the details: it does not state two or more named features that could be changed

## Which one is it?

### which-one/c-competitive/binds_enzyme_substrate_complex_ES

Step pick (recognise; c-competitive)
**Reversible inhibition modes** In this comparison, mixed means unequal binding to E and ES. Equal binding is the special case listed separately as noncompetitive. Enzyme that is carrying inhibitor makes no product.
This is true of only one of these: It cannot bind the enzyme-substrate complex (ES).
- Competitive inhibition
- Uncompetitive inhibition
- Mixed inhibition
- Noncompetitive inhibition
Answer: Competitive inhibition

### which-one/c-competitive/apparent_Vmax

Step pick (recognise; c-competitive)
**Reversible inhibition modes** In this comparison, mixed means unequal binding to E and ES. Equal binding is the special case listed separately as noncompetitive. Enzyme that is carrying inhibitor makes no product.
This is true of only one of these: The apparent Vmax stays the same.
- Competitive inhibition
- Uncompetitive inhibition
- Mixed inhibition
- Noncompetitive inhibition
Answer: Competitive inhibition

### which-one/c-competitive/saturating_substrate_restores_Vmax

Step pick (recognise; c-competitive)
**Reversible inhibition modes** In this comparison, mixed means unequal binding to E and ES. Equal binding is the special case listed separately as noncompetitive. Enzyme that is carrying inhibitor makes no product.
This is true of only one of these: With enough substrate, the rate still approaches the original Vmax.
- Competitive inhibition
- Uncompetitive inhibition
- Mixed inhibition
- Noncompetitive inhibition
Answer: Competitive inhibition

### which-one/c-competitive/double_reciprocal_lines_cross

Step pick (recognise; c-competitive)
**Reversible inhibition modes** In this comparison, mixed means unequal binding to E and ES. Equal binding is the special case listed separately as noncompetitive. Enzyme that is carrying inhibitor makes no product.
This is true of only one of these: On a double-reciprocal plot, the lines with and without it cross on the y-axis.
- Competitive inhibition
- Uncompetitive inhibition
- Mixed inhibition
- Noncompetitive inhibition
Answer: Competitive inhibition

### which-one/c-uncompetitive/binds_free_enzyme_E

Step pick (recognise; c-uncompetitive)
**Reversible inhibition modes** In this comparison, mixed means unequal binding to E and ES. Equal binding is the special case listed separately as noncompetitive. Enzyme that is carrying inhibitor makes no product.
This is true of only one of these: It cannot bind the free enzyme (E).
- Competitive inhibition
- Uncompetitive inhibition
- Mixed inhibition
- Noncompetitive inhibition
Answer: Uncompetitive inhibition

### which-one/c-uncompetitive/apparent_Vmax

Step pick (recognise; c-uncompetitive)
**Reversible inhibition modes** In this comparison, mixed means unequal binding to E and ES. Equal binding is the special case listed separately as noncompetitive. Enzyme that is carrying inhibitor makes no product.
This is true of only one of these: The apparent Vmax falls by the same factor as the apparent Km.
- Competitive inhibition
- Uncompetitive inhibition
- Mixed inhibition
- Noncompetitive inhibition
Answer: Uncompetitive inhibition

### which-one/c-uncompetitive/double_reciprocal_lines_cross

Step pick (recognise; c-uncompetitive)
**Reversible inhibition modes** In this comparison, mixed means unequal binding to E and ES. Equal binding is the special case listed separately as noncompetitive. Enzyme that is carrying inhibitor makes no product.
This is true of only one of these: On a double-reciprocal plot, the lines with and without it are parallel.
- Competitive inhibition
- Uncompetitive inhibition
- Mixed inhibition
- Noncompetitive inhibition
Answer: Uncompetitive inhibition

### which-one/c-mixed/apparent_Km

Step pick (recognise; c-mixed)
**Reversible inhibition modes** In this comparison, mixed means unequal binding to E and ES. Equal binding is the special case listed separately as noncompetitive. Enzyme that is carrying inhibitor makes no product.
This is true of only one of these: The apparent Km rises with some inhibitors of this kind and falls with others.
- Competitive inhibition
- Uncompetitive inhibition
- Mixed inhibition
- Noncompetitive inhibition
Answer: Mixed inhibition

### which-one/c-mixed/double_reciprocal_lines_cross

Step pick (recognise; c-mixed)
**Reversible inhibition modes** In this comparison, mixed means unequal binding to E and ES. Equal binding is the special case listed separately as noncompetitive. Enzyme that is carrying inhibitor makes no product.
This is true of only one of these: On a double-reciprocal plot, the lines with and without it cross, but not on either axis.
- Competitive inhibition
- Uncompetitive inhibition
- Mixed inhibition
- Noncompetitive inhibition
Answer: Mixed inhibition

### which-one/c-noncompetitive/apparent_Km

Step pick (recognise; c-noncompetitive)
**Reversible inhibition modes** In this comparison, mixed means unequal binding to E and ES. Equal binding is the special case listed separately as noncompetitive. Enzyme that is carrying inhibitor makes no product.
This is true of only one of these: The apparent Km stays the same.
- Competitive inhibition
- Uncompetitive inhibition
- Mixed inhibition
- Noncompetitive inhibition
Answer: Noncompetitive inhibition

### which-one/c-noncompetitive/double_reciprocal_lines_cross

Step pick (recognise; c-noncompetitive)
**Reversible inhibition modes** In this comparison, mixed means unequal binding to E and ES. Equal binding is the special case listed separately as noncompetitive. Enzyme that is carrying inhibitor makes no product.
This is true of only one of these: On a double-reciprocal plot, the lines with and without it cross on the x-axis.
- Competitive inhibition
- Uncompetitive inhibition
- Mixed inhibition
- Noncompetitive inhibition
Answer: Noncompetitive inhibition

### Refused

- c-mm-equation: its group has only 2 concepts to choose from, and 3 are needed
- c-km: its group has only 2 concepts to choose from, and 3 are needed
- c-kcat: its group has only 2 concepts to choose from, and 3 are needed
- c-double-reciprocal: its group has only 2 concepts to choose from, and 3 are needed
- c-competitive: "Binds free enzyme E: yes" can also be true of Mixed inhibition, Noncompetitive inhibition
- c-competitive: "Relative affinity: binds E only" has no sentence in clues.json
- c-competitive: "Apparent Km: increases" can also be true of Mixed inhibition
- c-uncompetitive: "Binds enzyme substrate complex ES: yes" can also be true of Mixed inhibition, Noncompetitive inhibition
- c-uncompetitive: "Relative affinity: binds ES only" has no sentence in clues.json
- c-uncompetitive: "Apparent Km: decreases" can also be true of Mixed inhibition
- c-uncompetitive: "Saturating substrate restores Vmax: no" can also be true of Mixed inhibition, Noncompetitive inhibition
- c-mixed: "Binds free enzyme E: yes" can also be true of Competitive inhibition, Noncompetitive inhibition
- c-mixed: "Binds enzyme substrate complex ES: yes" can also be true of Uncompetitive inhibition, Noncompetitive inhibition
- c-mixed: "Relative affinity: unequal for E and ES" has no sentence in clues.json
- c-mixed: "Apparent Vmax: decreases" can also be true of Uncompetitive inhibition, Noncompetitive inhibition
- c-mixed: "Saturating substrate restores Vmax: no" can also be true of Uncompetitive inhibition, Noncompetitive inhibition
- c-noncompetitive: "Binds free enzyme E: yes" can also be true of Competitive inhibition, Mixed inhibition
- c-noncompetitive: "Binds enzyme substrate complex ES: yes" can also be true of Uncompetitive inhibition, Mixed inhibition
- c-noncompetitive: "Relative affinity: equal for E and ES" has no sentence in clues.json
- c-noncompetitive: "Apparent Vmax: decreases" can also be true of Uncompetitive inhibition, Mixed inhibition
- c-noncompetitive: "Saturating substrate restores Vmax: no" can also be true of Uncompetitive inhibition, Mixed inhibition

## Concepts that cannot come back in a second activity

None.
