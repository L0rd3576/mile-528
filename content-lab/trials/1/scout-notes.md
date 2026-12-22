# Scout notes: enzyme kinetics and reversible inhibition

AAMC area: Biological and Biochemical Foundations, 1A. Checked 2026-12-22.

## Coverage against the AAMC list

The AAMC outline lists these under "Control of Enzyme Activity". kcat is not named there; it comes from the task.

| Item | Robinson 2015 | Wang 2020 | McDonald & Tipton 2022 |
|---|---|---|---|
| Michaelis-Menten, Km, Vmax | main source | equations | cautions |
| kcat | definition, examples | Vmax = kcat[E] | units, kcat/Km |
| Competitive | words | equations, plot pattern | - |
| Noncompetitive | words | equations, plot pattern | - |
| Uncompetitive | words | equations, plot pattern | - |
| Mixed | **not covered** | equations, plot pattern | - |
| Cooperativity, feedback | yes | not checked for this topic | not checked for this topic |

I checked Wang's inhibition equations (14-16) against the standard rate law, including a numerical test of the mixed case. They are correct.

## What is missing

- **Mixed inhibition in plain words.** Only Wang covers it, mostly as equations. The writer must explain from Eq 16 that Km rises if the inhibitor prefers free enzyme (Ki < K'i) and falls if it prefers ES (Ki > K'i).
- **Km versus affinity.** Robinson equates them. Robinson and Wang both define Km = (k-1 + kcat)/k1, with Robinson writing k2 for kcat, so the writer should add that Km approximates the dissociation constant only when kcat is much smaller than k-1.
- **Inhibition graphs.** I found no clean reusable set showing all four types. Draw new ones from Wang's equations.
- **An introductory textbook.** All three sources are review articles, and two are written for researchers.

## What I could not confirm

- **AAMC outline:** the AAMC page blocks scripted access, so I know its wording only from search summaries. Check it in a browser: https://students-residents.aamc.org/biological-and-biochemical-foundations-living-systems-foundational-concept-1/biological-and-biochemical-foundations-living-systems-content-category-1a
- **Robinson erratum:** PubMed lists one (Essays Biochem. 2015;59:75), but I could not find what it corrects. Check it before quoting numbers. PubMed listed no corrections for the other two.
- **Robinson web page:** PMC showed my script a CAPTCHA and the publisher returned 403. I read the full text and license through NCBI's E-utilities API. The page should open in a browser, but I did not see it do so.
- **Portland Press terms:** not readable. A search summary of an old terms page for this journal mentions limits on derivative works. I labelled the article include because its own CC BY 3.0 statement permits adaptation.
- **Frontiers terms:** the page loaded without its text. What I recorded comes from a search summary.
- **AI use:** I found no clause restricting AI use of these three articles, but MDPI's were the only site terms I could open, and I keyword-searched those rather than reading every line.

PMC allows automated article downloads only through its OAI-PMH, FTP and Cloud services. I fetched a handful of single articles through E-utilities, which is not on that list. An import script should use a listed service.

## Considered and refused

| Source | Reason |
|---|---|
| Ramsay & Tipton 2017, *Molecules* 22:1192 (CC BY 4.0) | Good prose on all four types, but **the published Table 4 is wrong**. The Vmax column prints Km. The mixed row omits the K'i term from Km and reverses the plot pattern. Eq 9 also swaps the two Km values. Confirmed against the rate law; the table was also checked on the MDPI page. |
| Pesaresi 2023, *J Enzyme Inhib Med Chem*, PMC10683834 (CC BY 4.0) | Argues that the textbook two-site model of mixed inhibition is mechanistically irrelevant. Useful background, but it would confuse MCAT students. Best reserve if a fourth source is allowed. |
| Assay Guidance Manual, NCBI Bookshelf NBK92001 | Its inhibition chapter looked relevant, but the page showed a CAPTCHA. I did not read its license, so I cannot label it. Worth opening by hand. |
| StatPearls enzyme chapters, NCBI Bookshelf | Seen in search only. Not opened, license not read. |
| eCampusOntario Pressbooks, BIOC 2580 | Site refused access (403). License not confirmed. |
| LibreTexts, Roosevelt University biochemistry | Seen in search only. License and AI terms not read. |
| "A Cost-Effective Enzyme Kinetics and Inhibition Model", PMC11563930 | No Creative Commons license. PMC's notice allows only text mining and fair use. |
| OpenStax, Khan Academy | Link or script-only under the project rules, so the writer could not use them. |
| Jack Westin, Varsity Tutors, Blueprint, Magoosh and other prep sites | Prep company material. Appeared in search; not opened. |
