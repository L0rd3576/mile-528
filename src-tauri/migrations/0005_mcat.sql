-- What was on screen for an answer: words, choices and the right answer, as JSON (`Shown` in src/modules/mcat/study/activity.ts).
-- Content changes, so answers point here and not to the content. The same screen shown again is the same record.
CREATE TABLE mcat_shown (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  body TEXT NOT NULL CHECK (json_valid(body))
) STRICT;

-- One answer to one stage of an item. This grows to many thousands, so read it with the files in src-tauri/queries.
CREATE TABLE mcat_attempts (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  topic TEXT NOT NULL,
  activity TEXT NOT NULL,
  -- The activity's id, a slash and the item's own id.
  item TEXT NOT NULL,
  -- One time through an item. Its stages share it.
  run TEXT NOT NULL,
  stage TEXT NOT NULL,
  stage_no INTEGER NOT NULL CHECK (stage_no >= 1),
  stages INTEGER NOT NULL CHECK (stages >= stage_no),
  shown_id TEXT NOT NULL REFERENCES mcat_shown (id),
  -- What the user answered, in words. Empty when they only rated themselves.
  answer TEXT NOT NULL,
  correct INTEGER NOT NULL CHECK (correct IN (0, 1)),
  self_rated INTEGER NOT NULL CHECK (self_rated IN (0, 1)),
  confidence TEXT NOT NULL CHECK (confidence IN ('guessing', 'unsure', 'confident')),
  thinking TEXT NOT NULL CHECK (thinking IN ('recognise', 'recall', 'apply')),
  -- A JSON list of concept ids.
  concepts TEXT NOT NULL CHECK (json_valid(concepts)),
  UNIQUE (run, stage)
) STRICT;
CREATE INDEX mcat_attempts_by_item ON mcat_attempts (topic, item, id);

-- When a concept comes back. The id is the concept's id.
CREATE TABLE mcat_reviews (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  topic TEXT NOT NULL,
  due_at TEXT NOT NULL,
  outcome TEXT NOT NULL CHECK (outcome IN ('misconception', 'missed', 'lucky', 'shaky', 'known')),
  -- The current interval, and the one before the last run, so that a later stage of that run can correct it.
  days REAL NOT NULL CHECK (days >= 0),
  days_before REAL NOT NULL CHECK (days_before >= 0),
  run TEXT NOT NULL,
  -- The activity it was last answered in. The next one should differ.
  activity TEXT NOT NULL
) STRICT;
