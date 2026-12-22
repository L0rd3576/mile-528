-- Dates are as exact as the user remembers: '2025', '2025-06' or '2025-06-14'. NULL is unknown.
-- `type` is an id from src/modules/experiences/types.json, which may change, so it is not checked here.
CREATE TABLE experiences (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  type TEXT NOT NULL,
  title TEXT NOT NULL CHECK (trim(title) <> ''),
  organization TEXT,
  status TEXT NOT NULL CHECK (status IN ('planned', 'current', 'finished')),
  location TEXT,
  contact_name TEXT,
  contact_details TEXT,
  -- Who grants a certification, when that is not the organization that taught it.
  issuer TEXT,
  -- When an award, certification or publication came, and when it runs out.
  received_on TEXT CHECK (received_on GLOB '[12][0-9][0-9][0-9]' OR received_on GLOB '[12][0-9][0-9][0-9]-[01][0-9]' OR received_on GLOB '[12][0-9][0-9][0-9]-[01][0-9]-[0-3][0-9]'),
  expires_on TEXT CHECK (expires_on GLOB '[12][0-9][0-9][0-9]' OR expires_on GLOB '[12][0-9][0-9][0-9]-[01][0-9]' OR expires_on GLOB '[12][0-9][0-9][0-9]-[01][0-9]-[0-3][0-9]'),
  notes TEXT
) STRICT;

-- One row for every time the work started and stopped. Without an end it is still going, or the end is unknown.
CREATE TABLE experience_periods (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  experience_id TEXT NOT NULL REFERENCES experiences (id),
  start_on TEXT CHECK (start_on GLOB '[12][0-9][0-9][0-9]' OR start_on GLOB '[12][0-9][0-9][0-9]-[01][0-9]' OR start_on GLOB '[12][0-9][0-9][0-9]-[01][0-9]-[0-3][0-9]'),
  end_on TEXT CHECK (end_on GLOB '[12][0-9][0-9][0-9]' OR end_on GLOB '[12][0-9][0-9][0-9]-[01][0-9]' OR end_on GLOB '[12][0-9][0-9][0-9]-[01][0-9]-[0-3][0-9]')
) STRICT;

-- One day's session, a total over a longer or unknown time, or hours still to come.
CREATE TABLE experience_hours (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  experience_id TEXT NOT NULL REFERENCES experiences (id),
  kind TEXT NOT NULL CHECK (kind IN ('done', 'planned')),
  hours REAL NOT NULL CHECK (hours > 0),
  estimated INTEGER NOT NULL DEFAULT 0 CHECK (estimated IN (0, 1)),
  start_on TEXT CHECK (start_on GLOB '[12][0-9][0-9][0-9]' OR start_on GLOB '[12][0-9][0-9][0-9]-[01][0-9]' OR start_on GLOB '[12][0-9][0-9][0-9]-[01][0-9]-[0-3][0-9]'),
  end_on TEXT CHECK (end_on GLOB '[12][0-9][0-9][0-9]' OR end_on GLOB '[12][0-9][0-9][0-9]-[01][0-9]' OR end_on GLOB '[12][0-9][0-9][0-9]-[01][0-9]-[0-3][0-9]'),
  note TEXT
) STRICT;
