CREATE TABLE IF NOT EXISTS outage_event (
  kind TEXT NOT NULL, k TEXT NOT NULL,   -- zip + the ZIP code, or county + its slug
  start TEXT NOT NULL, end TEXT NOT NULL, hours REAL NOT NULL, peak INTEGER NOT NULL,   -- first and last reading out (UTC), length, most out
  PRIMARY KEY (kind, k, start)
);
CREATE INDEX IF NOT EXISTS outage_event_start ON outage_event (start);
CREATE TABLE IF NOT EXISTS reliability (
  kind TEXT NOT NULL, k TEXT NOT NULL, days INTEGER, outages INTEGER, hours REAL, typical REAL,   -- over the last 365 days (or since the archive began)
  better_hours_pct REAL, better_outages_pct REAL, peers INTEGER, computed TEXT,                   -- share of the other places with more
  PRIMARY KEY (kind, k)
);
