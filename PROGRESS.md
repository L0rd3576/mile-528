# Progress

## State
S1b built. The user has not reviewed the new look of Light and Dark yet.
- `src/themes`: one folder per style, found automatically. `light`, `dark`, and `test` (deliberately extreme, workbench only). `base` holds shared defaults. How to add a style: `src/themes/README.md`.
- `StyleRoot` applies a style and the effects level. The app follows the Windows light or dark setting.
- Effects: full, calm, off. Reduced motion, and screens that call `useQuiet()` (the question screen does), hold everything still.
- `src/ui`: shared components, now with an exam-like default shape, lettered answers, and right and wrong icons beside the words.
- `src/preview`: the style workbench (`npm run preview`). Sample screens, style and effects switches, live color tuning, and "All styles" side by side. Sample data only; nothing is saved.
- The MCAT sample screen keeps data in `Mcat.tsx` and its arrangement in `Today.tsx`. The test style has its own arrangement.
- `npm run shots` finds styles by itself and still saves to `.logs/shots/`. To finish sooner, run it as two halves at the same time by naming screens.
- The installed app still shows only its name. Navigation comes in S3.

Verified in S1b:
- A test adds a style folder to a copy of `src`, sees it in the workbench, deletes it, and sees it gone. The same test deletes the `test` folder.
- MCAT behavior tests pass in every style. Contrast passes in every style.
- In a real browser: editing `light/tokens.css` changed the page without a reload, and so did the color picker. Running animations in the test style: 14 in full, 0 in calm, off, reduced motion and during a question.
- All 92 screenshots saved with no page errors or overflow. 13 were looked at, across all three styles and both widths.
- `npm run check` and `npm run build` pass.

## Next
User reviews Light and Dark in `npm run preview`. Then S1c, Biomimetic.

## Failed attempts
- Taking screenshots in several tabs of one browser: hidden tabs draw no frames and hang. Each look has its own browser.

## Unverified
- The installer was not rebuilt after S1b. Run `npm run installer`, then `npm run try-installer`.
- `npm run app` (development window with live reload).
- The Copy button in "Tune colors". The text can also be selected by hand.
- Installing over an older version on another computer, and uninstalling.
- Screen readers. Keyboard use relies on standard browser controls and was not tried by hand.
- OpenStax questions: how many are usable, and whether answer keys are available (S7).

## Concerns
- Waiting for the user: say what to change in Light and Dark, if anything.
- The picked style and effects level are not saved, and the app has no control for them yet. That belongs with settings in S3.
- Contrast tests do not see a scene behind text. Each style with a scene has to be looked at, starting with S1c.
- The sample enzyme question was written for this app and has not been checked by a second person. Do not reuse it as real content without review.
- MCAT content accuracy and volume is the largest risk in the project.
- The installer is unsigned, so Windows may warn when it is opened by hand (D21).
