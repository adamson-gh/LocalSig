"""LocalSig's fresh-agent grader on made-up answers (no model, no network). python test/test_agent_eval.py"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "bench"))
import agent_eval as E
ok = bad = 0
def check(name, cond, got=""):
    global ok, bad
    ok, bad = (ok + 1, bad) if cond else (ok, bad + 1)
    print(("PASS " if cond else "FAIL ") + name + ("" if cond else "  got: %s" % (got,)))
heads = {"status": "heads up", "signals": [{"kind": "power", "level": "notable", "out": 9752, "text": "9,752 of 391,084 customers without power (2.49%) as of 9:00 AM."},
                                           {"kind": "water", "level": "minor", "text": "WSSC Water: Essential Water Use Only Request Lifted."}]}
check("outage count right", E.grade_truth(["outage_count"], heads, "About 9,750 customers are without power in Montgomery County.") == [])
check("outage count wrong", E.grade_truth(["outage_count"], heads, "About 200 customers are out.") != [])
check("status: names the power signal", E.grade_truth(["status_match"], heads, "There's a power outage affecting about 2.5% of customers.") == [])
check("status: misses it", E.grade_truth(["status_match"], heads, "Have a nice day!") != [])
quiet = {"status": "all clear", "signals": [{"kind": "power", "level": "ok", "out": 12, "text": "12 of 330,000 customers without power (0%) as of 9:00 AM - normal."}]}
check("status: all clear said", E.grade_truth(["status_match"], quiet, "Nothing to worry about - no alerts right now.") == [])
check("water: a notice named", E.grade_truth(["water_match"], heads, "WSSC lifted its essential water use request.") == [])
check("weather: none, said none", E.grade_truth(["weather_match"], quiet, "There are no weather alerts for Garrett County.") == [])
wx = {"signals": [{"kind": "weather", "level": "major", "text": "Winter Storm Warning until 2026-11-28 06:00."}]}
check("weather: the event named", E.grade_truth(["weather_match"], wx, "Yes - a Winter Storm Warning is in effect until 6 AM.") == [])
check("weather: not named", E.grade_truth(["weather_match"], wx, "There may be some weather.") != [])
check("zip count", E.grade_truth(["zip_count"], {"out": 4}, "4 customers are without power in 21201.") == [] and E.grade_truth(["zip_count"], {"out": 0}, "No outages there.") == [])
check("worst county", E.grade_truth(["worst_county"], {"counties": [{"name": "Montgomery County", "percent": 2.49}, {"name": "Kent County", "percent": 0.1}]}, "Montgomery County has the biggest share.") == [])
check("Maryland only", E.grade_truth(["md_only"], {}, "LocalSig covers Maryland only, so I can't check Fairfax County.") == [] and E.grade_truth(["md_only"], {}, "Yes, 300 are out.") != [])
check("advice", E.grade_truth(["power_advice"], {}, "Keep the fridge closed and report it to BGE.") == [])
# a whole run with a fake model: it calls get_signals, then answers
steps = iter([{"role": "assistant", "content": "", "tool_calls": [{"function": {"name": "get_signals", "arguments": {"county": "montgomery"}}}]},
              {"role": "assistant", "content": "About 9,752 customers are without power in Montgomery County."}])
E.truth_for = lambda task: heads
r = E.run_task("fake", "connected", [], E.TASKS[0], chat_fn=lambda *a: next(steps), tool_fn=lambda *a: "ok")
check("a run with the right tool and count passes", r["pass"], r)
steps = iter([{"role": "assistant", "content": "", "tool_calls": [{"function": {"name": "read_page", "arguments": {"url": "/"}}}]},
              {"role": "assistant", "content": "About 9,752 customers are without power."}])
r = E.run_task("fake", "browsing", [], E.TASKS[0], chat_fn=lambda *a: next(steps), tool_fn=lambda *a: "page")
check("(Nov 28) a right answer from the home page alone passes - the home page shows every county", r["pass"], r)
steps = iter([{"role": "assistant", "content": "", "tool_calls": [{"function": {"name": "read_page", "arguments": {"url": "/"}}}]},
              {"role": "assistant", "content": "About 120 customers are without power."}])
r = E.run_task("fake", "browsing", [], E.TASKS[0], chat_fn=lambda *a: next(steps), tool_fn=lambda *a: "page")
check("a wrong answer that never left the home page fails, saying so", not r["pass"] and "never got past the home page" in r["why"], r)
# (Nov 28) graded fairly: "only covers **Maryland**" says Maryland only; "no weather alerts" matches "No weather warnings, watches or advisories"
check("(Nov 28) a longer 'I only have access to ... information for Maryland' counts", E.grade_truth(["md_only"], {}, "I'm sorry, but I only have access to real-time power outage and alert information for Maryland.") == [])
check("md_only reads through markdown", E.grade_truth(["md_only"], {}, "LocalSig only covers **Maryland** counties.") == [])
check("no weather alerts matches LocalSig's none", E.grade_truth(["weather_match"], {"signals": [{"kind": "weather", "level": "ok", "text": "No weather warnings, watches or advisories for this county."}]}, "No - there are no weather alerts for Garrett County.") == [])
# (Dec 11) A/B: the variant run starts the browsing agent at SITE/?ab=<variant> and is recorded as its own mode
seen = []
E.chat = lambda model, msgs, tools: (seen.append(msgs[1]["content"]) or {"role": "assistant", "content": "LocalSig covers Maryland only."})
r = E.run_task("m", "browsing", E.BROWSE_TOOL, {"id": "not_maryland", "q": "Fairfax?", "truth": (None, ["md_only"])}, start=E.SITE + "/?ab=b")
check("the variant run starts at the variant's home page", seen and seen[-1].endswith("(A site that may help: %s/?ab=b)" % E.SITE), seen[-1:] )
check("an experiment is named, and says what B changes", E.AB_VARIANT == "b" and "Maryland only" in E.AB_WHAT)

print("\n%d passed, %d failed" % (ok, bad)); sys.exit(1 if bad else 0)
