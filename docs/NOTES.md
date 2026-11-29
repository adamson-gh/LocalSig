# LocalSig notes
- v0.1 (Nov 27, 2026): Maryland only. Sources answer from Cloudflare (probe: all 200). Each request reads the sources through
  Cloudflare's cache (5 minutes); the only database is the log of what was asked (below).
- Levels: power notable at 1%+ or 1,000+ out, major at 5%+ or 20,000+; weather warning = major, watch = notable, advisory = minor;
  WSSC boil/do-not-drink = major, other notices notable, lifted minor; PJM alerts notable.
- A source that couldn't be read is never "all clear": the county status is "can't tell".
- Fresh-agent tests (bench/agent_eval.py): 10 tasks, connected (MCP) and browsing (website only), graded against LocalSig's own JSON fetched at the same time. Run nightly by LocalBit's bench/nightly.py (other_evals) with the same models.
- Next: MCP Registry and lists.
- Log (Nov 27): D1 table calls (schema.sql) - kind, client, agent, tool, county, ZIP's first 3 digits, status; never IPs. /stats needs the STATS_KEY secret (the owner's, same as LocalBit's).
- (Nov 28) Home: 'Maryland only', each county's weather/water alerts column, grid line once; the eval counts 'never got past the home page' only with a wrong answer, md_only reads through markdown, weather none = said none.
- (Nov 28) agent_eval read_page unescapes HTML entities (as real readers do).
- (Nov 28) md_only allows up to 90 characters between 'only' and 'Maryland'.
