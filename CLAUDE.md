# Premed App - rules for coding sessions
Model: `claude-opus-5-6` for all work. One step per session.

## Start
1. Read PROGRESS.md. Check its claims against the code and `git log`; the code wins.
2. Run `node tools/brief.mjs Sxx` for the step and the design sections it needs. Do not read all of DESIGN.md.
3. State the strongest objection to the step as written. Small fix: make it and log it in DECISIONS.md. Changes scope, data or a [DECIDED] item: stop and ask.

## Commands
- `npm run check` - everything that must pass before a commit
- `npm run shots` - every sample screen in every look, saved to `.logs/shots/`
- `node tools/brief.mjs Sxx` - step brief

## Rules checked automatically (tools/check-rules.mjs)
- Modules never import each other. `src/core` and `src/ui` never import modules.
- Colors and fonts only in `src/themes`. No placeholder text or TODOs in `src`.
- Committed migrations never change; add a new one.
- No AI services. No databases, imports or `private/` files in git.

## Rules that need judgment
- Reuse the nearest existing pattern before making a new one.
- Prompts, presets, categories, limits and content are data files, not code.
- Back up before anything that rewrites user data.
- No copied AAMC, Khan Academy or commercial content. Do not read OpenStax text; script it.
- Look at screenshots of UI work in light and dark before calling it done.
- After two failed fixes, stop, write down what failed, and end the session.

## End
Overwrite PROGRESS.md, run the check, commit as `Sxx: summary`. Never use `--no-verify`. Never claim something works without having run it.
