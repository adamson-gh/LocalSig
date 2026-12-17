-- (Dec 17, 2026) who each logged row was, kept with it (src/log.js FLAGS); old rows: scripts/backfill_calls_flags.mjs
ALTER TABLE calls ADD COLUMN r INTEGER;
ALTER TABLE calls ADD COLUMN nc INTEGER;
ALTER TABLE calls ADD COLUMN cr INTEGER;
ALTER TABLE calls ADD COLUMN pr INTEGER;
CREATE INDEX IF NOT EXISTS calls_ts_r ON calls (ts, r);
