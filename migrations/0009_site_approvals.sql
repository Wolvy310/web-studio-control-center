CREATE TABLE IF NOT EXISTS site_changes (
  id TEXT PRIMARY KEY CHECK (length(id) = 64),
  site TEXT NOT NULL REFERENCES sites(id),
  audit TEXT NOT NULL REFERENCES hub_audits(id),
  base TEXT NOT NULL REFERENCES revisions(id),
  base_sha256 TEXT NOT NULL CHECK (length(base_sha256) = 64),
  active_at_stage TEXT REFERENCES revisions(id),
  generation INTEGER NOT NULL,
  revision TEXT NOT NULL REFERENCES revisions(id),
  sha256 TEXT NOT NULL CHECK (length(sha256) = 64),
  summary TEXT NOT NULL,
  findings TEXT NOT NULL CHECK (json_valid(findings) AND json_type(findings) = 'array'),
  requirements TEXT NOT NULL CHECK (json_valid(requirements) AND json_type(requirements) = 'array'),
  created INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'applied', 'rejected')),
  decided INTEGER,
  CHECK ((status = 'pending') = (decided IS NULL)),
  UNIQUE (site, revision)
);

CREATE INDEX IF NOT EXISTS site_changes_by_site ON site_changes (site, created DESC, id);

CREATE TRIGGER IF NOT EXISTS site_change_immutable
  BEFORE UPDATE OF id, site, audit, base, base_sha256, active_at_stage, generation, revision, sha256,
    summary, findings, requirements, created ON site_changes
  BEGIN SELECT RAISE(ABORT, 'proposition immutable'); END;

CREATE TRIGGER IF NOT EXISTS site_change_terminal
  BEFORE UPDATE OF status, decided ON site_changes WHEN OLD.status <> 'pending'
  BEGIN SELECT RAISE(ABORT, 'décision déjà enregistrée'); END;

-- Approval, publication and completion share the transaction of the guarded decision.
CREATE TRIGGER IF NOT EXISTS site_change_publish AFTER UPDATE OF status ON site_changes
  WHEN OLD.status = 'pending' AND NEW.status = 'applied'
  BEGIN
    INSERT INTO reviews (revision, verdict, actor, note, created)
    VALUES (NEW.revision, 'approve', 'propriétaire', 'Accord pour la proposition ' || NEW.id, NEW.decided)
    ON CONFLICT (revision) DO NOTHING;

    UPDATE sites SET active = NEW.revision, generation = generation + 1, health = 'à surveiller'
    WHERE id = NEW.site;

    INSERT INTO hub_actions (site, id, status, updated)
    SELECT NEW.site, 'audit-' || NEW.audit || '-' || value, 'done', NEW.decided
    FROM json_each(NEW.findings) WHERE type = 'integer'
    ON CONFLICT (site, id) DO UPDATE SET status = excluded.status, updated = excluded.updated;

    INSERT INTO events (site, kind, detail, created)
    VALUES (NEW.site, 'accord propriétaire', NEW.id, NEW.decided);
  END;

CREATE TRIGGER IF NOT EXISTS site_change_reject AFTER UPDATE OF status ON site_changes
  WHEN OLD.status = 'pending' AND NEW.status = 'rejected'
  BEGIN
    INSERT INTO events (site, kind, detail, created)
    VALUES (NEW.site, 'proposition refusée', NEW.id, NEW.decided);
  END;
