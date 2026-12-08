CREATE TABLE stripe_connection_checks (
  site TEXT PRIMARY KEY NOT NULL REFERENCES revenue_settings(site) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK(status IN ('active','inactive','mismatch','unsupported')),
  occurred INTEGER NOT NULL,
  observed INTEGER NOT NULL
);

CREATE TRIGGER stripe_connection_config_change AFTER UPDATE ON revenue_settings
WHEN OLD.scope IS NOT NEW.scope OR OLD.operator IS NOT NEW.operator OR OLD.checkout IS NOT NEW.checkout
  OR OLD.channel IS NOT NEW.channel OR OLD.stripe_link IS NOT NEW.stripe_link
  OR OLD.endpoint IS NOT NEW.endpoint OR OLD.sealed IS NOT NEW.sealed
BEGIN
  DELETE FROM stripe_connection_checks WHERE site=NEW.site;
END;
