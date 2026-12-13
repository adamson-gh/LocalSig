-- (Dec 13, 2026, owner: "yes") county sponsor sign-ups: the business's details for its spot, and the owner's decision
CREATE TABLE IF NOT EXISTS sponsor_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts TEXT NOT NULL,
  county TEXT NOT NULL,
  business TEXT NOT NULL,
  line TEXT NOT NULL,
  phone TEXT NOT NULL,
  url TEXT NOT NULL,
  email TEXT NOT NULL,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'pending',   -- pending / approved / declined / ended
  decided TEXT
);
CREATE INDEX IF NOT EXISTS sponsor_requests_county ON sponsor_requests (county, status);
