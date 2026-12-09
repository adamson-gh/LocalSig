-- (Dec 9, 2026, owner: "yes both") email outage alerts: a confirmed address, the places picked, and where each one stands - nothing else
CREATE TABLE IF NOT EXISTS email_subs (
  id TEXT PRIMARY KEY,          -- random
  email TEXT NOT NULL UNIQUE,   -- lower-cased; deleted with the row when they unsubscribe
  places TEXT NOT NULL,         -- JSON [{kind: zip|county, key, label}], 5 at most
  state TEXT,                   -- JSON {"zip:20874": {since, hour}} - places out right now
  token TEXT NOT NULL,          -- in every email's confirm / unsubscribe link
  confirmed INTEGER NOT NULL DEFAULT 0,
  created TEXT NOT NULL, confirmed_at TEXT
);
