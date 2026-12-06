-- (Dec 6, owner: "yes both") the one-tap question on the ZIP page: the answer, the question, the page, the ZIP's first 3 digits and
-- the time - never who answered
CREATE TABLE IF NOT EXISTS survey (ts TEXT NOT NULL, q TEXT NOT NULL, a TEXT NOT NULL, page TEXT, zip3 TEXT);
CREATE INDEX IF NOT EXISTS survey_ts ON survey (ts);
