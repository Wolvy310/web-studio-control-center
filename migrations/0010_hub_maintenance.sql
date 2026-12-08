CREATE TABLE IF NOT EXISTS hub_maintenance_audits (
  id TEXT PRIMARY KEY CHECK (length(id) = 32),
  week INTEGER NOT NULL UNIQUE,
  created INTEGER NOT NULL,
  version TEXT NOT NULL,
  commit_sha TEXT CHECK (commit_sha IS NULL OR length(commit_sha) = 40),
  summary TEXT NOT NULL,
  checks TEXT NOT NULL CHECK (json_valid(checks) AND json_type(checks) = 'array')
);

CREATE TABLE IF NOT EXISTS hub_maintenance_changes (
  id TEXT PRIMARY KEY CHECK (length(id) = 32),
  audit TEXT NOT NULL REFERENCES hub_maintenance_audits(id),
  created INTEGER NOT NULL,
  version TEXT NOT NULL,
  base_sha TEXT NOT NULL CHECK (length(base_sha) = 40),
  commit_sha TEXT NOT NULL UNIQUE CHECK (length(commit_sha) = 40),
  summary TEXT NOT NULL,
  checks TEXT NOT NULL CHECK (json_valid(checks) AND json_type(checks) = 'array'),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'rejected', 'approved', 'deploying', 'applied', 'blocked', 'stale')),
  detail TEXT,
  decided_at INTEGER,
  finished_at INTEGER,
  next_attempt INTEGER NOT NULL DEFAULT 0,
  sent_at INTEGER
);

CREATE UNIQUE INDEX IF NOT EXISTS hub_single_deployment
  ON hub_maintenance_changes((1)) WHERE status IN ('approved', 'deploying');

CREATE TRIGGER IF NOT EXISTS hub_maintenance_audit_immutable
  BEFORE UPDATE ON hub_maintenance_audits BEGIN SELECT RAISE(ABORT, 'maintenance audit immutable'); END;

CREATE TRIGGER IF NOT EXISTS hub_maintenance_candidate_immutable
  BEFORE UPDATE OF audit, created, version, base_sha, commit_sha, summary, checks ON hub_maintenance_changes
  BEGIN SELECT RAISE(ABORT, 'maintenance candidate immutable'); END;
