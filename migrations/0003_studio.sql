CREATE TABLE IF NOT EXISTS studio_connection (
  slot INTEGER PRIMARY KEY CHECK (slot = 1),
  secret_hash TEXT NOT NULL,
  updated INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS studio_draft_reviews (
  revision TEXT PRIMARY KEY REFERENCES revisions(id),
  report TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS studio_lessons (
  id TEXT PRIMARY KEY,
  role TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('candidate', 'qualified')),
  body TEXT NOT NULL,
  checked INTEGER NOT NULL,
  expires INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS studio_lessons_by_role
  ON studio_lessons(role, status, checked DESC, id);

CREATE INDEX IF NOT EXISTS studio_lessons_due
  ON studio_lessons(status, expires, role);
