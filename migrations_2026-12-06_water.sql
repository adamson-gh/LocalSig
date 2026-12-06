-- (Dec 6, owner: "yes") WSSC water main breaks and leaks: kind, area, times only - never addresses or names
CREATE TABLE IF NOT EXISTS water_wo (
  id TEXT PRIMARY KEY,                  -- WSSC's work order number
  kind TEXT NOT NULL,                   -- break (an emergency main break) or leak (a leak on a main)
  priority INTEGER, zip TEXT, county TEXT,
  reported TEXT, fixed TEXT, closed TEXT,   -- UTC: when it was reported, when the repair finished, when the work order closed
  open INTEGER NOT NULL DEFAULT 0, first_seen TEXT, last_seen TEXT
);
CREATE INDEX IF NOT EXISTS water_wo_zip ON water_wo (zip, reported);
CREATE INDEX IF NOT EXISTS water_wo_county ON water_wo (county, reported);
