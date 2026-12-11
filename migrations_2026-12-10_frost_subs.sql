-- (Dec 10, 2026, owner: "yes on the subscription") frost heads-up email sign-ups (src/frost.js)
CREATE TABLE IF NOT EXISTS frost_subs (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, places TEXT NOT NULL,   -- JSON [{kind, key, label, county}]
  token TEXT NOT NULL, confirmed INTEGER NOT NULL DEFAULT 0, created TEXT NOT NULL, confirmed_at TEXT,
  last_sent TEXT   -- the Maryland day the last frost email went out (one a day at most)
);
