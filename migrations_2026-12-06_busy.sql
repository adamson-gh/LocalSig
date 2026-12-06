-- (Dec 6, owner: "yes") how busy the ZIP's county was (% of its customers out) when each ZIP outage began - for "how long will this one last?"
ALTER TABLE outage_event ADD COLUMN busy REAL;
