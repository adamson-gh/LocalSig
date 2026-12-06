-- (Dec 6, owner: "start forecast recording") each county's forecast, every 6 hours, for measuring storm outage odds later (src/forecast.js)
CREATE TABLE IF NOT EXISTS forecast_point (county TEXT PRIMARY KEY, url TEXT NOT NULL);   -- the county's NWS forecast grid cell
CREATE TABLE IF NOT EXISTS forecast_day (
  county TEXT NOT NULL, day TEXT NOT NULL, issued TEXT NOT NULL,   -- the Maryland day forecast, and the hour (UTC) it was read
  gust_mph REAL, ice_in REAL, snow_in REAL,                        -- strongest gust, ice and snow forecast for that day
  PRIMARY KEY (county, day, issued)
);
