-- (Dec 14, owner: "Go" - add DC) the District's readings, every 15 minutes from DC GIS's Pepco layer, kept for DC history later.
-- dc_time: one row per reading (the total out, the source's own stamp); dc_zip: ZIPs with customers out in that reading.
CREATE TABLE IF NOT EXISTS dc_time (ts_utc TEXT PRIMARY KEY, total INTEGER NOT NULL, as_of TEXT);
CREATE TABLE IF NOT EXISTS dc_zip (ts_utc TEXT NOT NULL, zip TEXT NOT NULL, outages INTEGER NOT NULL, PRIMARY KEY (ts_utc, zip));
CREATE INDEX IF NOT EXISTS dc_zip_zip ON dc_zip (zip, ts_utc);
