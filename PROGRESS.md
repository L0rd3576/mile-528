# Progress

## State
S1 built. The user has not approved the look yet, and S1 is not finished until they do.
- `src/themes`: `plain.css` (light and dark), `test.css` (deliberately extreme, preview only), bundled fonts. `applyTheme` switches; the app follows the Windows light or dark setting.
- `src/ui`: shared components, imported from `src/ui`. One stylesheet, tokens only. A new token must be added to every theme.
- `src/preview`: sample screens for MCAT (today, log a miss, question, answered), experiences, timeline, and a page of all components. Sample data only; nothing is saved.
- `npm run preview`: opens the sample screens in a browser, with a style switch.
- `npm run shots`: saves them all to `.logs/shots/` (about 20 seconds). Fails on page errors or content wider than the window. `.full` images show the whole page.
- The installed app still shows only its name, now in the new style. Navigation comes in S3.
- From S0: `npm run installer`, then `npm run try-installer`, which now also checks that the bundled font loads.

Verified in S1: the test theme changes every token and restyles every component with no component edits. Text contrast is tested in all three looks. Screenshots were reviewed in light, dark and test at both widths, though not every one of the 92 images. `npm run try-installer` passed on the final code.

## Next
User reviews the look (`npm run preview`). Then S2.

## Failed attempts
- Taking screenshots in several tabs of one browser: hidden tabs draw no frames and hang. Each look now has its own browser.

## Unverified
- `npm run app` (development window with live reload).
- Installing over an older version on another computer, and uninstalling.
- Screen readers. Keyboard use relies on standard browser controls and was not tried by hand.
- OpenStax questions: how many are usable, and whether answer keys are available (S7).

## Concerns
- Waiting for the user: approve the look or say what to change.
- The sample enzyme question was written for this app and has not been checked by a second person. Do not reuse it as real content without review.
- MCAT content accuracy and volume is the largest risk in the project.
- The installer is unsigned, so Windows may warn when it is opened by hand (D21).
