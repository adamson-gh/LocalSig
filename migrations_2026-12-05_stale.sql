-- (Dec 5, owner: "Yes") possibly stale outage reports: each stored outage's longest run of the same count
ALTER TABLE outage_event ADD COLUMN flat INTEGER NOT NULL DEFAULT 0;
