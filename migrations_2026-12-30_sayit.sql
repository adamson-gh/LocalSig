-- (Dec 30, 2026, owner: "Say it!") anonymous grievances by ZIP (src/sayit.js, docs/SAYIT.md). Nothing about who said it.
-- state: public (shown), held (waits for the owner), letgo (counted only - text is NULL). Crisis posts are never stored.
CREATE TABLE IF NOT EXISTS sayit (
  id TEXT PRIMARY KEY, ts TEXT NOT NULL, day TEXT NOT NULL, zip TEXT NOT NULL, topic TEXT NOT NULL,
  text TEXT, state TEXT NOT NULL, removed TEXT, why TEXT, metoo INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS sayit_state_ts ON sayit (state, ts);
CREATE INDEX IF NOT EXISTS sayit_zip_topic ON sayit (zip, topic, state);
