-- LocalSig's log: what was asked, never who asked (no IP addresses, no accounts, no full ZIP codes).
CREATE TABLE IF NOT EXISTS calls (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts TEXT NOT NULL,      -- UTC time
  kind TEXT,             -- mcp_init, mcp_list, mcp_call, api, page, llms_txt
  client TEXT,           -- the MCP client's self-reported name and version
  ua TEXT,               -- known agent name from the user agent, or its first 60 characters
  tool TEXT,             -- MCP tool, or the page/API path kind (county, zip, counties, home, about)
  county TEXT,           -- the county asked about (its slug), or what was asked if unknown (40 characters at most)
  zip3 TEXT,             -- the first 3 digits of a ZIP code asked about - the area, not the street
  status TEXT            -- the answer's status: all clear / heads up / act now / can't tell / unknown
);
CREATE INDEX IF NOT EXISTS calls_ts ON calls (ts);

-- (Dec 3, 2026) the outage archive (src/archive.js): every 15-minute reading of Maryland's public outage feeds, which keep only 3 weeks.
-- ZIPs use implied zeros: outage_zip holds only ZIPs with outages; a ZIP in the reading's zip_set with no row had 0.
CREATE TABLE IF NOT EXISTS outage_time (
  ts_utc TEXT PRIMARY KEY,     -- the reading's time in UTC
  ts_src TEXT NOT NULL,        -- the same time as the state wrote it (Maryland clock time)
  set_id TEXT,                 -- the ZIPs the state listed in this reading (zip_set); null if the ZIP feed lacked it
  status TEXT NOT NULL         -- ok / county_only / zip_only
);
CREATE TABLE IF NOT EXISTS outage_county (
  ts_utc TEXT NOT NULL, area TEXT NOT NULL, outages INTEGER NOT NULL, customers INTEGER NOT NULL,
  PRIMARY KEY (ts_utc, area)
);
CREATE TABLE IF NOT EXISTS outage_zip (
  ts_utc TEXT NOT NULL, zip TEXT NOT NULL, outages INTEGER NOT NULL,   -- outages > 0 only
  PRIMARY KEY (ts_utc, zip)
);
CREATE INDEX IF NOT EXISTS outage_zip_zip ON outage_zip (zip, ts_utc);   -- (Dec 5, Workers Paid) one ZIP's rows (migrations_2026-12-05_zip_index.sql)
CREATE TABLE IF NOT EXISTS zip_set (
  set_id TEXT PRIMARY KEY,     -- short hash + count
  zips TEXT NOT NULL           -- the listed ZIPs, sorted, comma-separated
);
CREATE TABLE IF NOT EXISTS outage_fix (
  ts_utc TEXT NOT NULL, what TEXT NOT NULL, key TEXT, old TEXT, new TEXT,   -- a stored reading the state later changed (newest kept)
  seen TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS collector_runs (
  ts TEXT NOT NULL, name TEXT NOT NULL, status TEXT NOT NULL, detail TEXT
);
CREATE INDEX IF NOT EXISTS collector_runs_ts ON collector_runs (ts);
CREATE INDEX IF NOT EXISTS collector_runs_name ON collector_runs (name, ts);   -- (Dec 5) the last outage-events run (migrations_2026-12-05_runs_index.sql)

-- (Dec 4, 2026) the "get access" sign-up (src/history.js): the one place LocalSig keeps something a person typed - the email they
-- chose to give, only to reply about access. Never in the public snapshots or the repo.
CREATE TABLE IF NOT EXISTS access_requests (
  ts TEXT NOT NULL,        -- UTC time
  email TEXT NOT NULL,     -- lowercased
  use TEXT,                -- what they'd use it for, in their words (400 characters at most)
  zip3 TEXT                -- the first 3 digits of the ZIP page they signed up from, if any
);
CREATE INDEX IF NOT EXISTS access_requests_ts ON access_requests (ts);
CREATE INDEX IF NOT EXISTS outage_county_area ON outage_county (area, ts_utc);   -- (Dec 4) a county's history (migrations_2026-12-04_county_index.sql)

-- (Dec 4, 2026) outage alerts (src/alerts.js): a phone's push subscription and the places it watches - only to send those alerts
-- (owner's rule). "Stop alerts" deletes the row; a push service saying the subscription is gone deletes it too. Never public.
CREATE TABLE IF NOT EXISTS alert_subs (
  id TEXT PRIMARY KEY,     -- sha-256 of the endpoint (first 12 bytes, hex)
  endpoint TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL,   -- the browser's push subscription
  places TEXT NOT NULL,    -- JSON [{kind: zip|county, key, label}], 5 at most
  state TEXT,              -- JSON {"zip:20874": {since, hour}} - places out right now
  created TEXT NOT NULL
);

-- (Dec 4, 2026) reliability (src/reliability.js): each outage once (from the readings above, rebuilt daily), and each place's numbers
CREATE TABLE IF NOT EXISTS outage_event (
  kind TEXT NOT NULL, k TEXT NOT NULL,   -- zip + the ZIP code, or county + its slug
  start TEXT NOT NULL, end TEXT NOT NULL, hours REAL NOT NULL, peak INTEGER NOT NULL,   -- first and last reading out (UTC), length, most out
  flat INTEGER NOT NULL DEFAULT 0,   -- (Dec 5) its longest run of the exact same count, in readings; 96+ (24 h) = possibly a stale report
  busy REAL,                         -- (Dec 6) zip events: % of the county's customers out when it began (migrations_2026-12-06_busy.sql)
  big_hours REAL,                    -- (Dec 7) hours with 25+ out - what reliability ranks (migrations_2026-12-07_big_hours.sql)
  PRIMARY KEY (kind, k, start)
);
CREATE INDEX IF NOT EXISTS outage_event_start ON outage_event (start);
CREATE TABLE IF NOT EXISTS reliability (
  kind TEXT NOT NULL, k TEXT NOT NULL, days INTEGER, outages INTEGER, hours REAL, typical REAL,   -- over the last 365 days (or since the archive began)
  better_hours_pct REAL, better_outages_pct REAL, peers INTEGER, computed TEXT,                   -- share of the other places with more
  small INTEGER,                                                                                  -- (Dec 7) outages under 25 customers: counted apart, not ranked
  PRIMARY KEY (kind, k)
);
-- (Dec 6, owner: "yes") WSSC water main breaks and leaks: kind, area, times only - never addresses or names
CREATE TABLE IF NOT EXISTS water_wo (
  id TEXT PRIMARY KEY,                  -- WSSC's work order number
  kind TEXT NOT NULL,                   -- break (an emergency main break) or leak (a leak on a main)
  priority INTEGER, zip TEXT, county TEXT,
  reported TEXT, fixed TEXT, closed TEXT,   -- UTC: when it was reported, when the repair finished, when the work order closed
  open INTEGER NOT NULL DEFAULT 0, first_seen TEXT, last_seen TEXT
);
CREATE INDEX IF NOT EXISTS water_wo_zip ON water_wo (zip, reported);
CREATE INDEX IF NOT EXISTS water_wo_county ON water_wo (county, reported);
-- (Dec 6, owner: "yes") the Potomac's daily low water temperature near Washington, DC (USGS 01646500), for the water main break heads-up
CREATE TABLE IF NOT EXISTS river_day (day TEXT PRIMARY KEY, min_c REAL NOT NULL);   -- Maryland day, lowest reading in °C
-- (Dec 6, owner: "start forecast recording") each county's forecast, every 6 hours, for measuring storm outage odds later (src/forecast.js)
CREATE TABLE IF NOT EXISTS forecast_point (county TEXT PRIMARY KEY, url TEXT NOT NULL);   -- the county's NWS forecast grid cell
CREATE TABLE IF NOT EXISTS forecast_day (
  county TEXT NOT NULL, day TEXT NOT NULL, issued TEXT NOT NULL,   -- the Maryland day forecast, and the hour (UTC) it was read
  gust_mph REAL, ice_in REAL, snow_in REAL,                        -- strongest gust, ice and snow forecast for that day
  low_f REAL,                                                      -- (Dec 6) that night's low, °F (migrations_2026-12-06_low.sql)
  PRIMARY KEY (county, day, issued)
);


-- (Dec 6, owner: "yes both") the one-tap question on the ZIP page: the answer, the question, the page, the ZIP's first 3 digits and
-- the time - never who answered
CREATE TABLE IF NOT EXISTS survey (ts TEXT NOT NULL, q TEXT NOT NULL, a TEXT NOT NULL, page TEXT, zip3 TEXT);
CREATE INDEX IF NOT EXISTS survey_ts ON survey (ts);

-- (Dec 6, owner: "Yes") LocalSig Weekly's episodes: the week's day, the video link (and its YouTube id, if it is one), the title and
-- the script, shown as the transcript on /weekly
CREATE TABLE IF NOT EXISTS weekly_episode (day TEXT PRIMARY KEY, published TEXT NOT NULL, url TEXT NOT NULL, video_id TEXT, title TEXT, script TEXT NOT NULL);
-- (Dec 9, owner: "Yes") whole-home backup quote requests: shared only with consent, deleted after 90 days (src/quote.js)
CREATE TABLE IF NOT EXISTS quote_requests (
  ts TEXT NOT NULL,          -- UTC time
  county TEXT,               -- the county slug from the ZIP
  zip TEXT NOT NULL,
  name TEXT NOT NULL,
  contact TEXT NOT NULL,     -- email (lowercased) or 10-digit phone
  method TEXT NOT NULL,      -- email / call / text
  token_hash TEXT NOT NULL,  -- SHA-256 of the removal link's token; the token itself is never stored
  shared_with TEXT,          -- the installer it went to, once the owner shares it
  details TEXT               -- (Dec 9) optional, from short lists: cover, home, own, fuel, when (JSON)
);
CREATE INDEX IF NOT EXISTS quote_requests_ts ON quote_requests (ts);
-- (Dec 9, 2026, owner: "yes yes") Maryland's monthly residential electricity price from EIA, with the U.S. average for comparison
CREATE TABLE IF NOT EXISTS energy_price (month TEXT NOT NULL, area TEXT NOT NULL, cents REAL NOT NULL, fetched TEXT NOT NULL, PRIMARY KEY (month, area));
-- (Dec 9, 2026, owner: "yes both") email outage alerts: a confirmed address, the places picked, and where each one stands - nothing else
CREATE TABLE IF NOT EXISTS email_subs (
  id TEXT PRIMARY KEY,          -- random
  email TEXT NOT NULL UNIQUE,   -- lower-cased; deleted with the row when they unsubscribe
  places TEXT NOT NULL,         -- JSON [{kind: zip|county, key, label}], 5 at most
  state TEXT,                   -- JSON {"zip:20874": {since, hour}} - places out right now
  token TEXT NOT NULL,          -- in every email's confirm / unsubscribe link
  confirmed INTEGER NOT NULL DEFAULT 0,
  created TEXT NOT NULL, confirmed_at TEXT
);

-- (Dec 10, 2026) migrations_2026-12-10_calls_asked.sql: what was typed, only for lookups the site couldn't answer
ALTER TABLE calls ADD COLUMN asked TEXT;
-- (Dec 10, 2026, owner: "yes on the subscription") frost heads-up email sign-ups (src/frost.js)
CREATE TABLE IF NOT EXISTS frost_subs (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, places TEXT NOT NULL,   -- JSON [{kind, key, label, county}]
  token TEXT NOT NULL, confirmed INTEGER NOT NULL DEFAULT 0, created TEXT NOT NULL, confirmed_at TEXT,
  last_sent TEXT   -- the Maryland day the last frost email went out (one a day at most)
);
-- (Dec 10, 2026, owner: "start potholes layer") open pothole reports from Baltimore City's and Montgomery County's 311 feeds (src/potholes.js)
CREATE TABLE IF NOT EXISTS potholes (
  id TEXT PRIMARY KEY,                -- "balt:<request number>" / "mont:<request number>"
  src TEXT NOT NULL, created TEXT NOT NULL, zip TEXT, county TEXT,
  lat REAL, lon REAL, address TEXT,   -- Baltimore gives the street location; Montgomery only the ZIP code
  open INTEGER NOT NULL DEFAULT 1, first_seen TEXT, last_seen TEXT, closed_seen TEXT
);
CREATE INDEX IF NOT EXISTS potholes_open ON potholes (open, created);
-- (Dec 10, 2026, owner: "yes") one value per Maryland day per key, for The Local Signal's "since we started counting" and "usual" (src/nuggets.js)
CREATE TABLE IF NOT EXISTS nugget_day (day TEXT NOT NULL, key TEXT NOT NULL, value REAL NOT NULL, PRIMARY KEY (day, key));
CREATE TABLE IF NOT EXISTS site_errors (day TEXT NOT NULL, kind TEXT NOT NULL, place TEXT NOT NULL, name TEXT NOT NULL, msg TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 1, last TEXT, PRIMARY KEY (day, kind, place, name, msg));
-- (Dec 12) the daily Shorts, posted from Morty (daily published <link>)
CREATE TABLE IF NOT EXISTS daily_short (day TEXT PRIMARY KEY, published TEXT NOT NULL, url TEXT NOT NULL, video_id TEXT, title TEXT);

-- (Dec 13, 2026, owner: "yes") county sponsor sign-ups: the business's details for its spot, and the owner's decision
CREATE TABLE IF NOT EXISTS sponsor_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts TEXT NOT NULL,
  county TEXT NOT NULL,
  business TEXT NOT NULL,
  line TEXT NOT NULL,
  phone TEXT NOT NULL,
  url TEXT NOT NULL,
  email TEXT NOT NULL,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'pending',   -- pending / approved / declined / ended
  decided TEXT,
  token_hash TEXT,                          -- (Dec 13) SHA-256 of the sign-up's token, to tie its PayPal payment to it
  paypal_sub TEXT                           -- (Dec 13) the PayPal subscription id (I-...) once they've subscribed
);
CREATE INDEX IF NOT EXISTS sponsor_requests_county ON sponsor_requests (county, status);

-- (Dec 13, 2026, owner: "yes that's right") installers Local Signals emails about the sponsor spot: from their own public sites,
-- approved by the owner; one pitch, one follow-up, never again; optout kept so an address is never added back
CREATE TABLE IF NOT EXISTS outreach (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts TEXT NOT NULL,
  county TEXT NOT NULL,
  business TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  website TEXT,
  why TEXT,                      -- one sentence on why they fit (shown in the pitch)
  status TEXT NOT NULL,          -- proposed / approved / sent1 / sent2 / signed / optout
  token TEXT NOT NULL,           -- the no-thanks link's token
  sent1 TEXT,
  sent2 TEXT,
  kind TEXT DEFAULT 'installer',  -- (Dec 28) installer / community (HOAs and civic associations: a free card, not a sponsor spot)
  zip TEXT                        -- (Dec 28) a community's ZIP, for the history its pitch quotes
);
-- (Dec 14, owner: "Go" - add DC) the District's readings, every 15 minutes from DC GIS's Pepco layer, kept for DC history later.
-- dc_time: one row per reading (the total out, the source's own stamp); dc_zip: ZIPs with customers out in that reading.
CREATE TABLE IF NOT EXISTS dc_time (ts_utc TEXT PRIMARY KEY, total INTEGER NOT NULL, as_of TEXT);
CREATE TABLE IF NOT EXISTS dc_zip (ts_utc TEXT NOT NULL, zip TEXT NOT NULL, outages INTEGER NOT NULL, PRIMARY KEY (ts_utc, zip));
CREATE INDEX IF NOT EXISTS dc_zip_zip ON dc_zip (zip, ts_utc);
CREATE TABLE IF NOT EXISTS sky_hour (
  county TEXT NOT NULL, hour TEXT NOT NULL,            -- the county and the UTC hour it describes
  temp_f REAL, sky_pct REAL, wx TEXT, pop REAL,        -- temperature, sky cover %, strongest weather named (snow, rain, thunderstorms...), rain/snow chance %
  PRIMARY KEY (county, hour)
);

-- (Dec 17, 2026) migrations_2026-12-17_calls_flags.sql: who each logged row was, worked out once when it's logged (src/log.js FLAGS):
-- r = a real visitor or agent, nc = not a crawler or the owner's own, cr = a crawler, pr = a monitor/probe. The stats count these instead
-- of re-checking every row's user agent (27 times per stats read overloaded the database).
ALTER TABLE calls ADD COLUMN r INTEGER;
ALTER TABLE calls ADD COLUMN nc INTEGER;
ALTER TABLE calls ADD COLUMN cr INTEGER;
ALTER TABLE calls ADD COLUMN pr INTEGER;
CREATE INDEX IF NOT EXISTS calls_ts_r ON calls (ts, r);

-- (Dec 29, owner: "Add grid warnings") PJM's official emergency postings, every one kept (src/grid_ep.js)
CREATE TABLE IF NOT EXISTS grid_posts (
  id INTEGER PRIMARY KEY, type TEXT NOT NULL, priority TEXT, start_at TEXT, end_at TEXT,   -- times are Eastern, "2026-05-18T17:00"
  regions TEXT, text TEXT, md INTEGER NOT NULL DEFAULT 0, seen TEXT                       -- md: a kind that reaches Maryland homes
);
CREATE INDEX IF NOT EXISTS grid_posts_md ON grid_posts (md, end_at);
-- (Dec 30, owner: "Yes - minor flood stage or higher forecast in the next 3 days") NOAA's river forecasts that reach minor flood stage
-- or higher within 3 days, by Maryland county - replaced whole every 6 hours (src/flood.js)
CREATE TABLE IF NOT EXISTS flood_ahead (lid TEXT PRIMARY KEY, name TEXT NOT NULL, county TEXT NOT NULL, cat TEXT NOT NULL, stage REAL, unit TEXT, at TEXT NOT NULL, read TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS flood_ahead_county ON flood_ahead (county);
