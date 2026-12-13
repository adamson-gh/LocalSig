"""(Dec 12) The daily Short: what each screen says, in order of what matters today. Made-up days; nothing is drawn. python test/test_daily_short.py"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "video"))
import daily_short as D
ok = bad = 0
def check(name, cond, got=None):
    global ok, bad
    ok += bool(cond); bad += not cond
    print(("PASS " if cond else "FAIL ") + name + ("" if cond else "  got: %r" % (got,)))
tip = {"id": "drip", "title": "Keep pipes from freezing", "steps": ["Let a faucet on an outside wall drip.", "Open the cabinet doors under the sink."], "film": []}
base = {"day": "2026-12-12", "big": 21, "avg_day": 27, "now": {"out": 340, "top": {"name": "Garrett County", "out": 120}},
        "longest": {"hours": 6.5, "county": "baltimore-city", "place": "Raspeburg"}, "tonight": {"lows": {"garrett": 22}, "hard_freeze": 1, "freeze": 0, "coldest_low": 22, "coldest_name": "Garrett County"},
        "ahead": {"gust": 20}, "warnings": [], "tip": tip}
kinds = lambda sc: [x["kind"] for x in sc]
sc = D.plan(dict(base, headline={"kind": "out_now", "out": 4200, "county": "Montgomery County"}))
check("power out now opens, and the 'right now' screen isn't repeated", sc[0]["big"] == "4,200 without power right now" and sc[0]["sub"] == "Most in Montgomery County" and "now" not in kinds(sc), sc)
sc = D.plan(dict(base, headline={"kind": "hard_freeze", "counties": 1, "low": 22, "county": "Garrett County"}))
check("hard freeze opens: county and low", sc[0]["big"] == "Hard freeze tonight" and "Garrett near 22°F" in sc[0]["sub"] and "1 county" in sc[0]["sub"], sc[0])
check("then right now, the last 24 hours against a usual day, tonight's map, the tip, the site", kinds(sc) == ["hook", "now", "day", "tonight", "tip_title", "step", "step", "end"], kinds(sc))
dy = [x for x in sc if x["kind"] == "day"][0]
check("the day: count, compared, and the longest with its place", dy["big"] == "21" and "Fewer than a usual day (about 27)" in dy["sub"] and dy["longest"] == "Longest: 6.5 hours - Raspeburg, Baltimore City", dy)
sc = D.plan(dict(base, headline={"kind": "recap"}))
check("a quiet day opens with the count; the next screen is the longest, not the count again", sc[0]["big"] == "21 power outages in the last day" and [x for x in sc if x["kind"] == "day"][0]["big"] == "6.5 hours", sc)
sc = D.plan(dict(base, now={"out": 8, "top": None}, headline={"kind": "recap"}))
check("almost nothing out: 'Power is on', small outages said plainly", [x for x in sc if x["kind"] == "now"][0]["big"] == "Power is on", sc)
t, desc = D.title_and_description(dict(base, headline={"kind": "hard_freeze", "counties": 1, "low": 22, "county": "Garrett County"}))
check("title: the headline, the day, #Shorts, under 100 characters", t.startswith("Hard freeze tonight") and "Sat Dec 12" in t and "#Shorts" in t and len(t) <= 100, t)
check("description: the screens in words and the counted link", "?ref=daily" in desc and "One thing to do: keep pipes from freezing." in desc, desc)
check("no alert threshold anywhere", "25" not in " ".join(str(x) for x in D.plan(dict(base, headline={"kind": "recap"}))))
sc = D.plan(dict(base, now={"out": 93, "top": {"name": "Washington County", "out": 22}}, headline={"kind": "recap"}))
nw = [x for x in sc if x["kind"] == "now"][0]
check("a few dozen out: power on for nearly everyone, the count kept small (Dec 12)", nw["big"] == "Power is on" and "93 out" in nw["sub"], nw)
t2, d2 = D.title_and_description(dict(base, headline={"kind": "hard_freeze", "counties": 2, "low": 26, "county": "Garrett County"}))
check("description reads as sentences: the freeze once, the longest by county (Dec 12, the owner's tidy)", "Hard freeze tonight in 2 counties - Garrett near 26°F." in d2 and d2.count("Garrett near") == 1 and "Longest: 6.5 hours, in Baltimore City." in d2, d2)
import tempfile, datetime
root = Path(tempfile.mkdtemp()); (root / "library").mkdir()
for n in ("drip faucet.mov", "drip faucet kitchen.MOV", "drip-cabinet_bathroom.mov", "gfci reset.mov", "notes.txt"):
    (root / "library" / n).write_bytes(b"x")
got = D.tip_clips(root, "drip", 2, ["faucet", "cabinet"])
check("library: each step finds its shot by name - '<tip> <shot> anything' (owner, Dec 12)", got[0] and got[0].name.lower().startswith("drip faucet") and got[1] and got[1].name == "drip-cabinet_bathroom.mov", got)
d1, d2 = datetime.date(2026, 12, 12), datetime.date(2026, 12, 13)
check("library: several takes rotate by day", D.V.library_clip(root, "drip", "faucet", d1).name != D.V.library_clip(root, "drip", "faucet", d2).name)
check("library: no clip for a shot -> a text card", D.tip_clips(root, "co", 1, ["test"]) == [None])
check("library: the tips folder works as the root too", D.tip_clips(root / "tips", "gfci", 2, ["reset", "lamp"])[0].name == "gfci reset.mov")
from PIL import Image
im = D.bar(Image.new("RGB", (D.W, D.H), (0, 0, 0)), 0.5)
check("the progress bar: amber up to the time played, the track after it, along the bottom (owner, Dec 12)",
      im.getpixel((D.W // 2 - 5, D.H - 3)) == D.AMBER and im.getpixel((D.W // 2 + 5, D.H - 3)) != D.AMBER and im.getpixel((10, D.H - D.BAR_H - 3)) == (0, 0, 0))
# (Dec 13, owner: "the daily short didn't use any of our library media") a quiet day's tip gives way to one he has filmed
import tempfile, pathlib
_r = pathlib.Path(tempfile.mkdtemp()); (_r / "Library").mkdir(); (_r / "Library" / "shut-off valve.mov").write_bytes(b"x")
_t = lambda i, sh: {"id": i, "title": i, "steps": ["a", "b"], "film": [], "shots": sh}
_q = {"tip": _t("breaker", ["door", "switch"]), "alt_tips": [_t("co", ["test"]), _t("shutoff", ["valve", "turn"])]}
check("quiet day: no breaker clips, so the first filmed tip (shutoff) is used", D.clip_tip(_q, str(_r))["tip"]["id"] == "shutoff", D.clip_tip(_q, str(_r))["tip"]["id"])
check("a weather-picked tip (no alt_tips) always stays", D.clip_tip({"tip": _t("breaker", ["door"])}, str(_r))["tip"]["id"] == "breaker")
check("nothing filmed at all: today's tip stays", D.clip_tip(dict(_q, alt_tips=[_t("co", ["test"])]), str(_r))["tip"]["id"] == "breaker")
print("%d passed, %d failed" % (ok, bad)); sys.exit(1 if bad else 0)
