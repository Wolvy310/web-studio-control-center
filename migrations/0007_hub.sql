CREATE TABLE IF NOT EXISTS hub_audits (
  id TEXT PRIMARY KEY CHECK (length(id) = 64),
  site TEXT NOT NULL REFERENCES sites(id),
  revision TEXT NOT NULL REFERENCES revisions(id),
  candidate_sha256 TEXT NOT NULL CHECK (length(candidate_sha256) = 64),
  origin TEXT NOT NULL CHECK (origin IN ('studio', 'import')),
  created INTEGER NOT NULL,
  summary TEXT NOT NULL,
  findings TEXT NOT NULL CHECK (json_valid(findings) AND json_type(findings) = 'array')
);

CREATE INDEX IF NOT EXISTS hub_audits_by_site
  ON hub_audits(site, created DESC, id);

CREATE INDEX IF NOT EXISTS hub_audits_by_revision
  ON hub_audits(site, revision, created DESC, id);

CREATE TRIGGER IF NOT EXISTS hub_audit_immutable BEFORE UPDATE ON hub_audits
  BEGIN SELECT RAISE(ABORT, 'audit immutable'); END;

CREATE TABLE IF NOT EXISTS hub_actions (
  site TEXT NOT NULL REFERENCES sites(id),
  id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('open', 'planned', 'done', 'dismissed')),
  updated INTEGER NOT NULL,
  PRIMARY KEY (site, id)
);
