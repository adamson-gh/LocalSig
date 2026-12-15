-- (Dec 14, owner: "start sky and temp archive") each county's sky and temperature every hour, from its NWS grid cell (src/forecast.js updateSky)
CREATE TABLE IF NOT EXISTS sky_hour (
  county TEXT NOT NULL, hour TEXT NOT NULL,            -- the county and the UTC hour it describes
  temp_f REAL, sky_pct REAL, wx TEXT, pop REAL,        -- temperature, sky cover %, strongest weather named (snow, rain, thunderstorms...), rain/snow chance %
  PRIMARY KEY (county, hour)
);
