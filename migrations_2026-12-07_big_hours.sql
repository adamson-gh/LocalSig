-- (Dec 7, owner: "Yes") reliability counts only the hours an outage had 25+ out; the full length stays in hours
ALTER TABLE outage_event ADD COLUMN big_hours REAL;
