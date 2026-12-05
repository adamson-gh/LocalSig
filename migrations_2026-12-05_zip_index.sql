-- (Dec 5) Workers Paid: the ZIP index - a ZIP's rows without scanning every ZIP's (records back to 92 days)
CREATE INDEX IF NOT EXISTS outage_zip_zip ON outage_zip (zip, ts_utc);
