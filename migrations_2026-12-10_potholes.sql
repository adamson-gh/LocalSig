-- (Dec 10, 2026, owner: "start potholes layer") open pothole reports from Baltimore City's and Montgomery County's 311 feeds (src/potholes.js)
CREATE TABLE IF NOT EXISTS potholes (
  id TEXT PRIMARY KEY,                -- "balt:<request number>" / "mont:<request number>"
  src TEXT NOT NULL, created TEXT NOT NULL, zip TEXT, county TEXT,
  lat REAL, lon REAL, address TEXT,   -- Baltimore gives the street location; Montgomery only the ZIP code
  open INTEGER NOT NULL DEFAULT 1, first_seen TEXT, last_seen TEXT, closed_seen TEXT
);
CREATE INDEX IF NOT EXISTS potholes_open ON potholes (open, created);
