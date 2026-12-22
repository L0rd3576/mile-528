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
- **Links** may point to concepts in other packs. Ids are unique across all packs. A topic can be spread over several packs
  if its id, name and category match.
- `derived` lists what was worked out from the sources because none of them says it.

## Add or update a trial
`node tools/content.mjs convert content-lab/trials/1 enzyme-kinetics "Enzyme kinetics"`

It writes only approved items, removes links to the rest, and prints everything it left out. Never edit a converted pack:
change the trial, get it approved, and convert again. The check compares the two.
