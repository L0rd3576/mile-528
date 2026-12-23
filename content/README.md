# Content packs

Each folder is a pack: everything the app teaches from, with its sources. The format is defined and checked in
`src/modules/mcat/pack.ts`, and `npm run check` rejects a pack that breaks it.

| File | Holds |
|---|---|
| `pack.json` | Title, whether it may be shared, and a short list of its topics and concepts. The app reads only this at the start. |
| `topics/<id>.json` | One topic's concepts, groups, figures, passages and questions. Read when the topic is opened. |
| `sources.json` | Title, authors, address and license of every source cited |
| `figures/` | Image files |

- **Text** is a list of blocks: `text`, `table` or `figure`. Passages, questions and explanations all use them.
- **Passages** are named by their questions (`passage`), so one can have any number.
- **Uses** say what an item is approved for. Each screen shows only items approved for its use, and hides links to the others.
- **Groups** hold concepts that share the same named features. All members are in one topic.
- **Feature values** are short. More detail goes after a comma ("decreases, by the same factor as Km"), and a condition after "if"
  ("increases if E is preferred, decreases if ES is preferred"). Activities read both to tell which concepts a value fits.
- **Links** may point to concepts in other packs. Ids are unique across all packs. A topic can be spread over several packs
  if its id, name and category match.
- `derived` lists what was worked out from the sources because none of them says it.

## Study items
Activities (`src/modules/mcat/activities`) make items from this content. `docs/mcat-items.md` lists every item and every refusal.
When content changes, a test fails until someone has read the new list and run `npx vitest run src/modules/mcat -u`.
New feature values need a sentence in `which-one/clues.json`, or that activity refuses them. What a group's sentences take for
granted goes in the group's note or under `given` there. Both are shown above every sentence, so no sentence may repeat them.

## Add or update a trial
`node tools/content.mjs convert content-lab/trials/1 enzyme-kinetics "Enzyme kinetics"`

It writes only approved items, removes links to the rest, and prints everything it left out. Never edit a converted pack:
change the trial, get it approved, and convert again. The check compares the two.
