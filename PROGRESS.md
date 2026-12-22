# Progress

## State
S1c built. The user has not reviewed Biomimetic, or the new look of Light and Dark, yet.
- `src/themes`: one folder per style, found automatically: `light`, `dark`, `biomimetic`, and `test` (deliberately extreme, workbench only). `base` holds shared defaults. How to add a style: `src/themes/README.md`.
- `biomimetic`: packed tissue that grows in once and breathes in a slow wave (`tissue.ts` lays it out), sections as cells, lipid bilayers under titles and beside the navigation, bars as chains of cells. Only this folder was needed in `src`; the style system did not change.
- `StyleRoot` applies a style and the effects level. The app follows the Windows light or dark setting.
- Effects: full, calm, off. Reduced motion, and screens that call `useQuiet()` (the question screen does), hold everything still.
- `src/ui`: shared components. `src/preview`: the style workbench (`npm run preview`). Sample data only; nothing is saved.
- `npm run shots` finds styles by itself and takes about 30 seconds. Name screens, styles or both to redo fewer.
- `npm run scene -- biomimetic` measures smoothness, stillness and title contrast in about 40 seconds. Do not run anything else meanwhile.
- The installed app still shows only its name. Navigation comes in S3.

Verified in S1c, in headless Edge or Chrome on this computer (1920x1080, screen refresh about 7 ms):

| Biomimetic, 95 moving parts | Median frame | 95th percentile | Longest | Over 25 ms |
|---|---|---|---|---|
| Resting | 6.9 ms | 7.1 ms | 7.2 ms | 0 |
| Scrolling | 6.9 ms | 7.0 ms | 7.2 ms | 0 |
| Typing | 6.9 ms | 7.1 ms | 7.2 ms | 0 |
| Opening the page | 6.9 ms | 7.0 ms | 361 ms | 3 |

- Light and Dark have the same resting, scrolling and typing times. Their longest opening frame was 104 and 146 ms.
- Fully still in off, calm, reduced motion and during a question: no running animations, and identical pictures 2 seconds apart.
- Contrast: token pairs pass. Titles over the moving scene are at least 5.55 (4.5 needed) at three window sizes.
- Growth was seen partway and finished. It does not replay after a question.
- All 123 screenshots saved with no page errors or overflow. All eight Biomimetic screens were looked at wide, and three of them narrow.
- `npm run check` and `npm run build` pass.

## Next
User reviews all three styles in `npm run preview`, best in a wide window. Then the next step in the plan.

## Failed attempts
- Taking screenshots in several tabs of one browser: hidden tabs draw no frames and hang. Each job has its own browser.

## Unverified
- Smoothness on a slower computer or on battery. The numbers above are from one computer.
- The installer was not rebuilt after S1b. Run `npm run installer`, then `npm run try-installer`.
- `npm run app`, the Copy button in "Tune colors", screen readers, and keyboard use by hand.
- Installing over an older version on another computer, and uninstalling.
- OpenStax questions: how many are usable, and whether answer keys are available (S7).

## Concerns
- Waiting for the user: does Biomimetic feel right, and what should change in any style?
- Opening Biomimetic has one longer pause (about a third of a second) while the tissue is drawn the first time.
- The timeline's solid bars are brighter than this style wants. They belong to the sample screen, not a shared component, so a style cannot restyle them properly until the real timeline is built.
- The picked style and effects level are not saved, and the app has no control for them yet (S3).
- The sample enzyme question has not been checked by a second person. Do not reuse it as real content without review.
- MCAT content accuracy and volume is the largest risk in the project.
- The installer is unsigned, so Windows may warn when it is opened by hand (D21).
