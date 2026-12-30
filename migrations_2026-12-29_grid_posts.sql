-- (Dec 29, owner: "Add grid warnings") PJM's official emergency postings, every one kept (src/grid_ep.js)
CREATE TABLE IF NOT EXISTS grid_posts (
  id INTEGER PRIMARY KEY, type TEXT NOT NULL, priority TEXT, start_at TEXT, end_at TEXT,   -- times are Eastern, "2026-05-18T17:00"
  regions TEXT, text TEXT, md INTEGER NOT NULL DEFAULT 0, seen TEXT                       -- md: a kind that reaches Maryland homes
);
CREATE INDEX IF NOT EXISTS grid_posts_md ON grid_posts (md, end_at);
