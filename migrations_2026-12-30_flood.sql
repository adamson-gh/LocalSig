-- (Dec 30, owner: "Yes - minor flood stage or higher forecast in the next 3 days") NOAA's river forecasts that reach minor flood stage
-- or higher within 3 days, by Maryland county - replaced whole every 6 hours (src/flood.js)
CREATE TABLE IF NOT EXISTS flood_ahead (lid TEXT PRIMARY KEY, name TEXT NOT NULL, county TEXT NOT NULL, cat TEXT NOT NULL, stage REAL, unit TEXT, at TEXT NOT NULL, read TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS flood_ahead_county ON flood_ahead (county);
