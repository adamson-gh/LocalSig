-- (Dec 4, 2026) the "get access" sign-up table - see schema.sql
CREATE TABLE IF NOT EXISTS access_requests (ts TEXT NOT NULL, email TEXT NOT NULL, use TEXT, zip3 TEXT);
CREATE INDEX IF NOT EXISTS access_requests_ts ON access_requests (ts);
