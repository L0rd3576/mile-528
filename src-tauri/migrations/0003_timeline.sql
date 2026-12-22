-- The answers to the setup questions. There is one record, with the id 'plan'.
-- Terms are a year and a term id from src/modules/timeline/calendars.json, such as '2026-fall'.
CREATE TABLE timeline_plans (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  graduated INTEGER NOT NULL CHECK (graduated IN (0, 1)),
  -- For students.
  calendar TEXT,
  current_term TEXT CHECK (current_term GLOB '[12][0-9][0-9][0-9]-[a-z]*'),
  graduation_term TEXT CHECK (graduation_term GLOB '[12][0-9][0-9][0-9]-[a-z]*'),
  gap_years INTEGER CHECK (gap_years >= 0),
  -- For graduates. The day may be rough or unknown.
  graduated_on TEXT CHECK (graduated_on GLOB '[12][0-9][0-9][0-9]' OR graduated_on GLOB '[12][0-9][0-9][0-9]-[01][0-9]' OR graduated_on GLOB '[12][0-9][0-9][0-9]-[01][0-9]-[0-3][0-9]'),
  entry_year INTEGER,
  CHECK (CASE graduated
    WHEN 1 THEN entry_year IS NOT NULL
    ELSE calendar IS NOT NULL AND current_term IS NOT NULL AND graduation_term IS NOT NULL AND gap_years IS NOT NULL
  END)
) STRICT;

-- The user's own events, and the suggestions they changed or removed. Suggestions nobody touched are calculated, not saved.
-- A changed suggestion has the suggestion's id from src/modules/timeline/suggestions.json, so there is never more than one.
CREATE TABLE timeline_events (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  kind TEXT NOT NULL CHECK (kind IN ('school', 'mcat', 'application', 'other')),
  title TEXT NOT NULL CHECK (trim(title) <> ''),
  start_on TEXT CHECK (start_on GLOB '[12][0-9][0-9][0-9]' OR start_on GLOB '[12][0-9][0-9][0-9]-[01][0-9]' OR start_on GLOB '[12][0-9][0-9][0-9]-[01][0-9]-[0-3][0-9]'),
  end_on TEXT CHECK (end_on GLOB '[12][0-9][0-9][0-9]' OR end_on GLOB '[12][0-9][0-9][0-9]-[01][0-9]' OR end_on GLOB '[12][0-9][0-9][0-9]-[01][0-9]-[0-3][0-9]'),
  note TEXT,
  -- A suggestion the user removed. It stays away until they bring it back.
  hidden INTEGER NOT NULL DEFAULT 0 CHECK (hidden IN (0, 1)),
  -- A removed suggestion without dates was never changed. It is calculated again when it comes back.
  CHECK (hidden = 1 OR start_on IS NOT NULL)
) STRICT;
