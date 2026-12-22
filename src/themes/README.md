# Styles

Each folder here with a `style.ts` is a style. Adding or deleting the folder is all it takes; there is no list to update.
`base/` is not a style. It holds the shared defaults.

## Add one
1. Copy `light/` to a new folder, such as `calm/`. The folder name is the style's id.
2. In `tokens.css`, change `[data-style='light']` to `[data-style='calm']` and set the colors.
3. In `style.ts`, set `name` and `scheme` (`light` or `dark`), and remove `systemDefault`. Add `draft: true` to keep it in the workbench only.
4. Run `npm run preview`. Saving a file updates the page. "Tune colors" tries colors without saving; copy the result into `tokens.css`.
5. Run `npm run check`, then `npm run shots` and look at the images.

## Layers
Only the colors are required. Anything left out uses the shared default. `test/` has an example of every layer.

| Layer | Where | Default |
|---|---|---|
| Colors | `tokens.css`, every name in `COLORS` (`style.ts`), as six-digit hex | none |
| Fonts, sizes, spacing, corners, timing | `tokens.css`, any name from `base/tokens.css` | `base/tokens.css` |
| Component looks | CSS for the `ui-` classes, imported by the style's `style.ts` | `src/ui/ui.css` |
| Chart looks | CSS for the `ui-bar` and `ui-line` classes | `src/ui/ui.css` |
| Motion | CSS transitions and animations | short color fades |
| Background scene | `Scene` | none |
| Icons | `icons` | `base/icons.tsx` |
| Screen arrangement | `screens` | the screen's own |

## Rules, checked by `npm run check`
- Every CSS rule starts with `[data-style='id']`, and keyframe names start with `id-`. A style's rule always beats the shared one.
- Import only from the style's own folder, `../style` and `../../ui`. Never import a screen.
- Text and control contrast must pass for the color pairs in `themes.test.ts`. For a style with a scene, also run `npm run scene -- id`: it measures frame times, stillness, and page titles over the scene. Other text belongs on a solid surface.
- An arrangement must keep every action. The screen's behavior tests run once per style.

## Effects
- Full, calm (scene and animations hold still) and off (no scene, no transitions). Reduced motion on the computer also stops all movement.
- CSS animations obey this by themselves. A scene drawn with script must stop when `moving` is false.
- Screens for reading and timed work call `useQuiet()`, which holds the scene still.

## Let styles rearrange a screen
Keep data and actions in the screen and pass them to `Arranged` with a standard arrangement. Declare the data type in `ScreenData`. See `src/preview/Mcat.tsx` and `src/preview/Today.tsx`.
