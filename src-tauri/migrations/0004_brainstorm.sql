-- One run through the questions about an experience. Repeating it makes a new one, so earlier answers stay.
CREATE TABLE experience_sessions (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  experience_id TEXT NOT NULL REFERENCES experiences (id),
  depth TEXT NOT NULL CHECK (depth IN ('quick', 'deep')),
  -- The question to continue with, an id from src/modules/experiences/questions.json. That file may change, so it is not checked here.
  question_id TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0, 1))
) STRICT;

-- Saved while the user types. The id is the session's id, a dot and the question's id, so a question has one answer per session.
-- The question's words and topic are kept with the answer, because questions.json may change later.
CREATE TABLE experience_answers (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  experience_id TEXT NOT NULL REFERENCES experiences (id),
  session_id TEXT NOT NULL REFERENCES experience_sessions (id),
  question_id TEXT NOT NULL,
  question TEXT NOT NULL CHECK (trim(question) <> ''),
  topic TEXT NOT NULL CHECK (topic IN ('fact', 'moment', 'learned', 'matters')),
  -- Empty when the user cleared it again.
  answer TEXT NOT NULL
) STRICT;
