-- (Dec 4, 2026) outage alerts - see schema.sql
CREATE TABLE IF NOT EXISTS alert_subs (id TEXT PRIMARY KEY, endpoint TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, places TEXT NOT NULL, state TEXT, created TEXT NOT NULL);
