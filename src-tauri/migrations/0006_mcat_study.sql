-- A mix the user saved. `recipe` is JSON (`Recipe` in src/modules/mcat/study/mix.ts).
CREATE TABLE mcat_recipes (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  name TEXT NOT NULL CHECK (trim(name) <> ''),
  recipe TEXT NOT NULL CHECK (json_valid(recipe))
) STRICT;

-- A problem the user found in a concept or in one step of an item, with what was on screen.
CREATE TABLE mcat_reports (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  kind TEXT NOT NULL CHECK (kind IN ('concept', 'item')),
  topic TEXT NOT NULL,
  -- The concept's id, or the item's id, a slash and the step's.
  target TEXT NOT NULL,
  shown_id TEXT NOT NULL REFERENCES mcat_shown (id),
  -- A value from src/modules/mcat/study/reports.json. That file may change, so it is not checked here.
  reason TEXT NOT NULL CHECK (trim(reason) <> ''),
  note TEXT NOT NULL
) STRICT;
