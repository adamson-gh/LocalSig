# Local Signals - Local Outage Guidance

[![CI](https://github.com/adamson-gh/localsig/actions/workflows/ci.yml/badge.svg)](https://github.com/adamson-gh/localsig/actions/workflows/ci.yml)

Local outage guidance for a Maryland county or ZIP code - power outages, weather alerts, water notices and grid alerts right now - each with
plain advice on what to do, its source and a link. Public data only. Local Signals counts what was asked (county, tool, kind of agent), never who: no IPs, no accounts, ZIP codes cut to 3 digits.

- **How it is run:** [docs/SOP.md](docs/SOP.md) - voice and tone, the weekly episode, keeping the site up
- **Site:** https://localsignals.org
- **MCP** (Streamable HTTP, no key): `https://localsignals.org/mcp` (the old `https://localsig.adamson-cf.workers.dev/mcp` keeps working) - listed in the [MCP Registry](https://registry.modelcontextprotocol.io) as `io.github.adamson-gh/localsig` - tools `get_signals(county)`, `get_zip(zip)`, `list_counties()`, `get_advice(event)`
- **JSON:** `/api/signals?county=montgomery`, `/api/zip?zip=21201`, `/api/counties`, `/api/history?zip=21201` (a ZIP's outage history from the archive)
- **Outage history:** `/history/21201` - how often a ZIP loses power and for how long; it has an optional "get access" sign-up (the only place Local Signals keeps something you type: the email you give, only to reply)
- **Outage records:** `/evidence/21201?from=2026-11-01&to=2026-11-30` - a printable, citable record of what the State reported for a ZIP code or county: every outage, any gaps, the source, a SHA-256 fingerprint of the readings (`&format=csv`) and a citation. `&format=json` too; MCP tool `get_outage_record`.
- **Reliability:** `/reliability` - how often each county and ZIP code has outages and for how long, ranked against the rest of Maryland (no grades; marked early until 6 months of data). JSON: `/api/reliability?zip=21201`.
- **Bulk archive:** every 15-minute reading, as monthly gzipped CSVs in `data/archive/`, published 12 months after each month ends. For recent history use the pages, the API or `/access`.
- **stdio** (local MCP clients): `node bin/localsig-stdio.mjs`, or the Dockerfile - the same tools, run in your process; no keys, nothing logged

## Sources
| Signal | Source | Coverage |
|---|---|---|
| Power outages | Maryland Department of Emergency Management, via Maryland Open Data and MD iMAP (utilities report every 15 minutes) | every county and ZIP code |
| Power outages, Washington, DC | DC GIS, from Pepco (read every 15 minutes; the last good reading is kept with its age) | every ZIP code |
| Weather alerts | National Weather Service (warnings, watches, advisories) | every county |
| Water notices | WSSC Water's live notices (linked, not copied) | Montgomery, Prince George's |
| Grid alerts | PJM Inside Lines | the region |

Power outage data: State of Maryland (MDEM, DoIT). Washington, DC: Data retrieved from Open Data DC catalog (https://opendata.dc.gov); report outages there to Pepco, 1-877-737-2662. The advice is general - follow your utility's and emergency officials' instructions
first; in an emergency call 911.

## Develop
`npm test` (made-up copies of every source, no network) · `npx wrangler deploy`

## License
Code: MIT (LICENSE). Data comes from its sources: power outage data from the State of Maryland (MDEM, DoIT) - free to share as long as its metadata is kept and the State of Maryland is credited; National Weather Service data is public domain; WSSC Water and PJM are linked, not copied.
