CREATE TABLE IF NOT EXISTS audience_settings (
  site TEXT PRIMARY KEY NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  enabled INTEGER NOT NULL CHECK(enabled IN (0,1)),
  since INTEGER CHECK(since >= 0),
  CHECK(enabled = 0 OR since IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS audience_daily (
  site TEXT NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  source TEXT NOT NULL CHECK(source IN ('native','import')),
  day INTEGER NOT NULL CHECK(day >= 0 AND day % 86400000 = 0),
  page TEXT NOT NULL,
  channel TEXT NOT NULL CHECK(channel IN ('direct','search','social','referral','internal','unknown')),
  device TEXT NOT NULL CHECK(device IN ('mobile','tablet','desktop','unknown')),
  views INTEGER NOT NULL CHECK(views BETWEEN 0 AND 1000000),
  PRIMARY KEY(site,source,day,page,channel,device)
) WITHOUT ROWID;

CREATE INDEX IF NOT EXISTS audience_expiry ON audience_daily(day);

CREATE TABLE IF NOT EXISTS audience_daily_counters (
  site TEXT NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  day INTEGER NOT NULL CHECK(day >= 0 AND day % 86400000 = 0),
  views INTEGER NOT NULL CHECK(views >= 0),
  PRIMARY KEY(site,day)
) WITHOUT ROWID;

CREATE TRIGGER IF NOT EXISTS audience_counter_insert AFTER INSERT ON audience_daily WHEN NEW.source = 'native'
BEGIN
  INSERT INTO audience_daily_counters(site,day,views) VALUES(NEW.site,NEW.day,NEW.views)
  ON CONFLICT(site,day) DO UPDATE SET views=views+excluded.views;
END;

CREATE TRIGGER IF NOT EXISTS audience_counter_update AFTER UPDATE OF views ON audience_daily WHEN NEW.source = 'native'
BEGIN
  UPDATE audience_daily_counters SET views=views+NEW.views-OLD.views WHERE site=NEW.site AND day=NEW.day;
END;

CREATE TRIGGER IF NOT EXISTS audience_import_immutable BEFORE UPDATE ON audience_daily WHEN OLD.source = 'import'
BEGIN
  SELECT RAISE(ABORT,'audience import conflict');
END;
