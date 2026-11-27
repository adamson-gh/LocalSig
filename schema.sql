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
