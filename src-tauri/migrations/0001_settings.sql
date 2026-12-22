-- Every table of user data has these four columns; data/src/records.rs relies on them.
-- Here the id is the setting's name, so the same setting on two devices is the same record.
CREATE TABLE settings (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  value TEXT NOT NULL CHECK (json_valid(value))
) STRICT;
