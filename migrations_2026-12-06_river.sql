-- (Dec 6, owner: "yes") the Potomac's daily low water temperature near Washington, DC (USGS 01646500), for the water main break heads-up
CREATE TABLE IF NOT EXISTS river_day (day TEXT PRIMARY KEY, min_c REAL NOT NULL);   -- Maryland day, lowest reading in °C
