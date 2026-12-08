ALTER TABLE sites ADD COLUMN trashed_at INTEGER
  CHECK (trashed_at IS NULL OR (trashed_at > 0 AND active IS NULL));
ALTER TABLE sites ADD COLUMN instance_id TEXT CHECK (instance_id IS NULL OR length(instance_id) = 32);
UPDATE sites SET instance_id = lower(hex(randomblob(16)));
CREATE UNIQUE INDEX site_instance_id ON sites(instance_id);

CREATE TRIGGER site_instance_on_insert AFTER INSERT ON sites
  BEGIN UPDATE sites SET instance_id = lower(hex(randomblob(16))) WHERE id = NEW.id; END;

DROP TRIGGER site_cap;
CREATE TRIGGER site_cap BEFORE INSERT ON sites
  WHEN NEW.trashed_at IS NULL AND (SELECT count(*) FROM sites WHERE trashed_at IS NULL) >= 5
  BEGIN SELECT RAISE(ABORT, 'quota sites'); END;

CREATE TRIGGER site_restore_cap BEFORE UPDATE OF trashed_at ON sites
  WHEN OLD.trashed_at IS NOT NULL AND NEW.trashed_at IS NULL
    AND (SELECT count(*) FROM sites WHERE trashed_at IS NULL) >= 5
  BEGIN SELECT RAISE(ABORT, 'quota sites'); END;

CREATE TRIGGER site_trash_revoke AFTER UPDATE OF trashed_at ON sites
  WHEN OLD.trashed_at IS NULL AND NEW.trashed_at IS NOT NULL
  BEGIN
    DELETE FROM invites WHERE revision IN (SELECT id FROM revisions WHERE site = NEW.id);
    DELETE FROM stripe_connection_checks WHERE site = NEW.id;
  END;

-- Protect in-flight operations even when an older Worker has already read the site.
CREATE TRIGGER site_trash_no_revision BEFORE INSERT ON revisions
  WHEN EXISTS (SELECT 1 FROM sites WHERE id = NEW.site AND trashed_at IS NOT NULL)
  BEGIN SELECT RAISE(ABORT, 'site dans la corbeille'); END;

CREATE TRIGGER site_trash_no_review BEFORE INSERT ON reviews
  WHEN EXISTS (SELECT 1 FROM sites s JOIN revisions r ON r.site = s.id
    WHERE r.id = NEW.revision AND s.trashed_at IS NOT NULL)
  BEGIN SELECT RAISE(ABORT, 'site dans la corbeille'); END;

CREATE TRIGGER site_trash_no_invite BEFORE INSERT ON invites
  WHEN EXISTS (SELECT 1 FROM sites s JOIN revisions r ON r.site = s.id
    WHERE r.id = NEW.revision AND s.trashed_at IS NOT NULL)
  BEGIN SELECT RAISE(ABORT, 'site dans la corbeille'); END;

CREATE TRIGGER site_trash_no_policy BEFORE INSERT ON maintenance_policy
  WHEN EXISTS (SELECT 1 FROM sites WHERE id = NEW.site AND trashed_at IS NOT NULL)
  BEGIN SELECT RAISE(ABORT, 'site dans la corbeille'); END;

CREATE TRIGGER site_trash_no_audit BEFORE INSERT ON hub_audits
  WHEN EXISTS (SELECT 1 FROM sites WHERE id = NEW.site AND trashed_at IS NOT NULL)
  BEGIN SELECT RAISE(ABORT, 'site dans la corbeille'); END;

CREATE TRIGGER site_trash_no_action BEFORE INSERT ON hub_actions
  WHEN EXISTS (SELECT 1 FROM sites WHERE id = NEW.site AND trashed_at IS NOT NULL)
  BEGIN SELECT RAISE(ABORT, 'site dans la corbeille'); END;

CREATE TRIGGER site_trash_no_proposal BEFORE INSERT ON site_changes
  WHEN EXISTS (SELECT 1 FROM sites WHERE id = NEW.site AND trashed_at IS NOT NULL)
  BEGIN SELECT RAISE(ABORT, 'site dans la corbeille'); END;

CREATE TRIGGER site_trash_no_decision BEFORE UPDATE OF status ON site_changes
  WHEN EXISTS (SELECT 1 FROM sites WHERE id = NEW.site AND trashed_at IS NOT NULL)
  BEGIN SELECT RAISE(ABORT, 'site dans la corbeille'); END;

CREATE TRIGGER site_trash_no_audience_setting BEFORE INSERT ON audience_settings
  WHEN EXISTS (SELECT 1 FROM sites WHERE id = NEW.site AND trashed_at IS NOT NULL)
  BEGIN SELECT RAISE(ABORT, 'site dans la corbeille'); END;

CREATE TRIGGER site_trash_no_audience_count BEFORE INSERT ON audience_daily
  WHEN EXISTS (SELECT 1 FROM sites WHERE id = NEW.site AND trashed_at IS NOT NULL)
  BEGIN SELECT RAISE(ABORT, 'site dans la corbeille'); END;

CREATE TRIGGER site_trash_no_revenue_setting BEFORE INSERT ON revenue_settings
  WHEN EXISTS (SELECT 1 FROM sites WHERE id = NEW.site AND trashed_at IS NOT NULL)
  BEGIN SELECT RAISE(ABORT, 'site dans la corbeille'); END;

CREATE TRIGGER site_trash_no_revenue_entry BEFORE INSERT ON revenue_entries
  WHEN EXISTS (SELECT 1 FROM sites WHERE id = NEW.site AND trashed_at IS NOT NULL)
  BEGIN SELECT RAISE(ABORT, 'site dans la corbeille'); END;

CREATE TRIGGER site_trash_no_stripe_proof BEFORE INSERT ON stripe_connection_checks
  WHEN EXISTS (SELECT 1 FROM sites WHERE id = NEW.site AND trashed_at IS NOT NULL)
  BEGIN SELECT RAISE(ABORT, 'site dans la corbeille'); END;

-- Remove non-cascading dependencies in the same statement as the guarded deletion.
CREATE TRIGGER site_trash_delete BEFORE DELETE ON sites
  BEGIN
    SELECT CASE WHEN OLD.trashed_at IS NULL THEN RAISE(ABORT, 'site hors corbeille') END;
    DELETE FROM site_changes WHERE site = OLD.id;
    DELETE FROM hub_actions WHERE site = OLD.id;
    DELETE FROM hub_audits WHERE site = OLD.id;
    DELETE FROM revenue_improvements WHERE site = OLD.id;
    DELETE FROM revenue_entries WHERE site = OLD.id;
    DELETE FROM retired_payment_settings WHERE site = OLD.id;
    DELETE FROM revenue_settings WHERE site = OLD.id;
    DELETE FROM maintenance_policy WHERE site = OLD.id;
    DELETE FROM invites WHERE revision IN (SELECT id FROM revisions WHERE site = OLD.id);
    DELETE FROM reviews WHERE revision IN (SELECT id FROM revisions WHERE site = OLD.id);
    DELETE FROM studio_draft_reviews WHERE revision IN (SELECT id FROM revisions WHERE site = OLD.id);
    DELETE FROM revisions WHERE site = OLD.id;
    DELETE FROM events WHERE site = OLD.id;
  END;
