CREATE TABLE IF NOT EXISTS revenue_settings (
  site TEXT PRIMARY KEY REFERENCES sites(id),
  checkout TEXT,
  channel TEXT NOT NULL DEFAULT 'csv' CHECK(channel IN ('csv','helloasso')),
  endpoint TEXT UNIQUE,
  sealed TEXT,
  auto_drafts INTEGER NOT NULL DEFAULT 0 CHECK(auto_drafts IN (0,1)),
  checked INTEGER NOT NULL DEFAULT 0,
  last_result TEXT
);

CREATE TABLE IF NOT EXISTS revenue_entries (
  site TEXT NOT NULL REFERENCES sites(id),
  channel TEXT NOT NULL CHECK(channel IN ('csv','helloasso')),
  reference TEXT NOT NULL,
  occurred INTEGER NOT NULL,
  received INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('payment','refund','fee','cost')),
  amount INTEGER NOT NULL CHECK(amount > 0),
  recurring INTEGER CHECK(recurring IN (0,1)),
  PRIMARY KEY(site,channel,reference)
);

CREATE INDEX IF NOT EXISTS revenue_period ON revenue_entries(site,channel,occurred);
CREATE INDEX IF NOT EXISTS revenue_arrival ON revenue_entries(site,channel,received);

CREATE TRIGGER IF NOT EXISTS revenue_entries_immutable BEFORE UPDATE ON revenue_entries
BEGIN SELECT RAISE(ABORT,'revenue entry conflict'); END;

CREATE TABLE IF NOT EXISTS revenue_improvements (
  id TEXT PRIMARY KEY,
  site TEXT NOT NULL REFERENCES sites(id),
  base TEXT NOT NULL REFERENCES revisions(id),
  draft TEXT NOT NULL REFERENCES revisions(id),
  created INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS studio_maintenance (
  slot INTEGER PRIMARY KEY CHECK(slot = 1),
  checked INTEGER NOT NULL,
  version TEXT NOT NULL,
  outcome TEXT NOT NULL
);
