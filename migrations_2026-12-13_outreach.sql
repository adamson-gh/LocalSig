-- (Dec 13, 2026, owner: "yes that's right") installers Local Signals emails about the sponsor spot: from their own public sites,
-- approved by the owner; one pitch, one follow-up, never again; optout kept so an address is never added back
CREATE TABLE IF NOT EXISTS outreach (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts TEXT NOT NULL,
  county TEXT NOT NULL,
  business TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  website TEXT,
  why TEXT,                      -- one sentence on why they fit (shown in the pitch)
  status TEXT NOT NULL,          -- proposed / approved / sent1 / sent2 / signed / optout
  token TEXT NOT NULL,           -- the no-thanks link's token
  sent1 TEXT,
  sent2 TEXT
);
