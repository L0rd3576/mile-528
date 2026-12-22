# OpenStax question check (S7)

Checked 2026-12-22. Two chapters: Biology 2e chapter 6, Metabolism, and Psychology 2e chapter 6, Learning. No AI session has read the questions. Everything here comes from page structure, counts and section titles.

## Result
- 56 questions, of which 28 are multiple choice. Those 28 all have a marked answer, and none needs a figure.
- **The multiple-choice answers are only a letter.** No explanation comes with any of them, so the app would have to link to the section or have explanations written.
- Both chapters fit MCAT topics by title. Whether the questions are hard enough is what the user's rating decides.

**To do (user):** open `private/openstax/rate.html`, rate the 20 questions, make the choice at the bottom, and save the file. If the page is missing, run `node tools/openstax.mjs` and then `node tools/rate.mjs`.

## Questions found
| | Biology 2e, ch. 6 | Psychology 2e, ch. 6 |
|---|---|---|
| All questions | 24 | 32 |
| Multiple choice, 4 options each | 12 | 16 |
| Open questions | 12 | 16 |
| With an answer | 24 | 26 |
| Need a figure | 3, all open questions | 0 |
| Multiple choice per section | 2 to 3 | 4 |

- The 6 without an answer are psychology's "personal application" questions.
- The open questions with answers have a model answer in text. They cannot be scored automatically, but could serve as recall prompts.

## Where the answers come from
- From the `solution` element beside each question in the book's source on GitHub.
- The website's review question pages for these chapters list the same 12 and 16 questions, with no answers on the page. I did not find the website's answer key at the addresses I tried, so the source files are the only place confirmed to have the answers.
- Nobody has checked that the marked answers are right.

## Signs of quality that can be counted
Multiple choice only, compared with Gate 3 in `SUITABILITY.md`.
| | Biology (12) | Psychology (16) |
|---|---|---|
| Right option is A, B, C, D | 6, 1, 3, 2 | 4, 6, 2, 4 |
| Right option is the longest | 0 | 4 |
| "All, none or both of the above" | 1 | 0 |
| Contains "not" in capitals, or "except" | 2 | 2 |
| Question length in characters, middle value | 100 | 82 |

They are short and stand alone. No passage comes with them, while most MCAT science questions are based on a passage.

## Topic fit
Judged from section titles only. The category names are AAMC's; matching sections to them is my judgment.
| Section | AAMC category |
|---|---|
| Biology 6.1 Energy and Metabolism | 1D Principles of bioenergetics and fuel molecule metabolism |
| Biology 6.2 Potential, Kinetic, Free, and Activation Energy | 5E Principles of chemical thermodynamics and kinetics |
| Biology 6.3 The Laws of Thermodynamics | 5E |
| Biology 6.4 ATP: Adenosine Triphosphate | 1D |
| Biology 6.5 Enzymes | 1A Structure and function of proteins and their constituent amino acids; 5E |
| Psychology 6.1 to 6.4: What Is Learning?, Classical Conditioning, Operant Conditioning, Observational Learning (Modeling) | 7C Attitude and behavior change |

AAMC pages: [concept 1](https://students-residents.aamc.org/biological-and-biochemical-foundations-living-systems/biological-and-biochemical-foundations-living-systems-foundational-concept-1), [concept 5](https://students-residents.aamc.org/chemical-and-physical-foundations-biological-systems/chemical-and-physical-foundations-biological-systems-section-foundational-concept-5), [concept 7](https://students-residents.aamc.org/psychological-social-and-biological-foundations-behavior/psychological-social-and-biological-foundations-behavior-section-foundational-concept-7).

## License
- Both source repositories and both books' tables of contents say CC BY-NC-SA 4.0: [biology](https://github.com/openstax/osbooks-biology-bundle/blob/b015417337900ae8d3a6cce8df5cfedec673ed4d/LICENSE), [psychology](https://github.com/openstax/osbooks-psychology/blob/b4d9073301bf932b9f834a15ed0efbb41451f304/LICENSE), [license](https://creativecommons.org/licenses/by-nc-sa/4.0/). It allows noncommercial use with attribution, a note of what was changed, and the same license on adaptations.
- OpenStax asks for its name, the book title and a link to the free version ([help center](https://help.openstax.org/s/article/Licensing-information-of-OpenStax-textbooks)). Every converted question stores these.
- **AI:** the website's book pages carry this notice, for example [here](https://openstax.org/books/biology-2e/pages/6-5-enzymes): "This book may not be used in the training of large language models or otherwise be ingested into large language models or generative AI offerings without OpenStax's prior written permission."
- That notice is on all 11 website pages of these two books that I checked, the prefaces included. The preface files on GitHub do not contain the words "large language model" or "generative AI".
- The [help center](https://help.openstax.org/s/article/Using-OpenStax-Content-with-AI-Tools) allows noncommercial educational use with AI tools, but tells readers to check the notice for the specific book. For these two books the notice says no, so sessions should keep not reading the text.
- Not settled: whether an explanation written for a question counts as an adaptation that must carry the same license, and who could write one, since an AI may not be given the question.

## How it was done
- `node tools/openstax.mjs` downloads fixed versions of the source files and writes `private/openstax/biology-2e.json` and `psychology-2e.json`. It stops if the license changes or the XML is not as expected.
- `node tools/rate.mjs` writes the rating page. The seed is 528. It picks 10 of 12 biology and 10 of 16 psychology questions.
- `node tools/try-rate.mjs` tests that page in the browser, by keyboard. All 21 checks pass. Its pictures use made-up questions.
- The saved ratings hold ids, ratings and notes, no question text, so a session can read them. The page asks the user not to copy question text into the notes.

## Limits
- One chapter per book, picked because both are clearly on the MCAT. Other chapters may have more or fewer questions, and a worse fit.
- The page has multiple-choice questions only. Open questions were left out because the MCAT has none and the app cannot score them. A "use" choice says nothing about those.
- The user rates usefulness. That does not prove the answers are right.
- In open questions, a reference to a figure reads "[figure]", and the picture itself is not downloaded. Pictures may have their own credits and terms.
- Not run: `npm run check` in full, because this copy has no installed packages and installing them was not approved. The rules check and all 13 tool tests passed. No file in `src` or `src-tauri` changed.
- Not tried: Firefox, and a screen reader.

## Notes for the project files
**Objection to the step as written:** 20 questions from two chapters can show whether the questions are good enough, but not whether there are enough of them on the right topics. If the choice is "use" or "basics", the import step should first count questions per AAMC topic across both books, by script, before anything is built on them.

**PROGRESS.md**
- S7 is built and waits for the user's ratings. It is not done until they choose use, basics only or drop.
- Replace the "Unverified" line on OpenStax: in the two chapters tried, all 28 multiple-choice questions have an answer key, without explanations.
- Concern: OpenStax multiple choice has no explanations, and an AI may not read the questions to write them.

**DECISIONS.md**
- The rating page uses only multiple-choice questions with a marked answer and no figure.
- Converted OpenStax text goes in `private/openstax/`, which git already ignores and the rules check already guards.
- The scripts use a fixed version of each book, so the same questions come out every time.
- The XML is read by a small parser of our own, which stops at anything it does not know, to avoid a new dependency.

**DESIGN.md 5.6**
- The ban on AI use is a notice on the website's book pages, prefaces included. It is not in the preface files on GitHub. The help center's permission defers to that notice, so the two conflict less than 5.6 says.

**IMPLEMENTATION.md**
- The import step (`Import whatever S7 approved`) needs a decision on explanations, and the count per topic described above.
- `tools/try-rate.mjs` and `tools/openstax.test.mjs` were added beyond the files asked for. The first can go once the ratings are in.
