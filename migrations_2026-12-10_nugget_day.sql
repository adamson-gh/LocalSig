-- (Dec 10, 2026, owner: "yes") one value per Maryland day per key, for The Local Signal's "since we started counting" and "usual" (src/nuggets.js)
CREATE TABLE IF NOT EXISTS nugget_day (day TEXT NOT NULL, key TEXT NOT NULL, value REAL NOT NULL, PRIMARY KEY (day, key));
