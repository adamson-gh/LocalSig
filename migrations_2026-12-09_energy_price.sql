-- (Dec 9, 2026, owner: "yes yes") Maryland's monthly residential electricity price from EIA, with the U.S. average for comparison
CREATE TABLE IF NOT EXISTS energy_price (month TEXT NOT NULL, area TEXT NOT NULL, cents REAL NOT NULL, fetched TEXT NOT NULL, PRIMARY KEY (month, area));
