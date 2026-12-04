CREATE TABLE retired_payment_settings (
  site TEXT NOT NULL REFERENCES sites(id),
  checkout TEXT,
  channel TEXT NOT NULL,
  auto_drafts INTEGER NOT NULL,
  checked INTEGER NOT NULL,
  last_result TEXT
);

INSERT INTO retired_payment_settings(site,checkout,channel,auto_drafts,checked,last_result)
  SELECT site,checkout,channel,auto_drafts,checked,last_result FROM revenue_settings
  WHERE channel='helloasso' OR checkout LIKE 'https://www.helloasso.com/%';

CREATE TABLE revenue_settings_next (
  site TEXT PRIMARY KEY REFERENCES sites(id),
  scope TEXT CHECK(scope IN ('personal','business','association','client')),
  operator TEXT,
  checkout TEXT,
  channel TEXT NOT NULL DEFAULT 'csv' CHECK(channel IN ('csv','stripe')),
  stripe_link TEXT UNIQUE,
  endpoint TEXT UNIQUE,
  sealed TEXT,
  auto_drafts INTEGER NOT NULL DEFAULT 0 CHECK(auto_drafts IN (0,1)),
  checked INTEGER NOT NULL DEFAULT 0,
  last_result TEXT,
  CHECK((scope IS NULL) = (operator IS NULL)),
  CHECK(channel <> 'stripe' OR (scope IS NOT NULL AND checkout IS NOT NULL AND stripe_link IS NOT NULL AND endpoint IS NOT NULL))
);

INSERT INTO revenue_settings_next(site,checkout,checked,last_result)
  SELECT site, CASE WHEN channel='helloasso' OR checkout LIKE 'https://www.helloasso.com/%' THEN NULL ELSE checkout END,
    checked,last_result FROM revenue_settings;

DROP TABLE revenue_settings;
ALTER TABLE revenue_settings_next RENAME TO revenue_settings;
CREATE UNIQUE INDEX revenue_attribution ON revenue_settings(checkout) WHERE scope IS NOT NULL AND checkout IS NOT NULL;

CREATE TABLE revenue_entries_next (
  site TEXT NOT NULL REFERENCES sites(id),
  channel TEXT NOT NULL CHECK(channel IN ('csv','helloasso','stripe')),
  reference TEXT NOT NULL,
  occurred INTEGER NOT NULL,
  received INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('payment','refund','fee','cost')),
  amount INTEGER NOT NULL CHECK(amount > 0),
  recurring INTEGER CHECK(recurring IN (0,1)),
  PRIMARY KEY(site,channel,reference)
);

INSERT INTO revenue_entries_next SELECT * FROM revenue_entries;
DROP TABLE revenue_entries;
ALTER TABLE revenue_entries_next RENAME TO revenue_entries;
CREATE INDEX revenue_period ON revenue_entries(site,channel,occurred);
CREATE INDEX revenue_arrival ON revenue_entries(site,channel,received);
CREATE TRIGGER revenue_entries_immutable BEFORE UPDATE ON revenue_entries
BEGIN SELECT RAISE(ABORT,'revenue entry conflict'); END;
