-- (Dec 9, owner: "Yes") whole-home backup quote requests: shared only with consent, deleted after 90 days (src/quote.js)
CREATE TABLE IF NOT EXISTS quote_requests (
  ts TEXT NOT NULL,          -- UTC time
  county TEXT,               -- the county slug from the ZIP
  zip TEXT NOT NULL,
  name TEXT NOT NULL,
  contact TEXT NOT NULL,     -- email (lowercased) or 10-digit phone
  method TEXT NOT NULL,      -- email / call / text
  token_hash TEXT NOT NULL,  -- SHA-256 of the removal link's token; the token itself is never stored
  shared_with TEXT           -- the installer it went to, once the owner shares it
);
CREATE INDEX IF NOT EXISTS quote_requests_ts ON quote_requests (ts);
