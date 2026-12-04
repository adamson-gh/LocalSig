-- (Dec 4, 2026) a county's history reads one area's rows: an index on (area, ts_utc) keeps that read small instead of every county's rows.
-- One-time cost: one index write per existing outage_county row (24 per reading - about 16k now). outage_zip gets the same later, once the
-- daily write room is checked (its rows are more numerous).
CREATE INDEX IF NOT EXISTS outage_county_area ON outage_county (area, ts_utc);
