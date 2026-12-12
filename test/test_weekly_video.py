"""(Dec 11) Local Signals Weekly as a captioned video: what each screen says, the transcript, and which clip goes with which step.
Made-up weeks; nothing is drawn or encoded. python test/test_weekly_video.py"""
import sys, os, time, tempfile
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "video"))
import weekly_video as V
ok = bad = 0
def check(name, cond, got=""):
    global ok, bad
    ok, bad = (ok + 1, bad) if cond else (ok, bad + 1)
    print(("PASS " if cond else "FAIL ") + name + ("" if cond else "  got: %s" % (got,)))
week = {"script": {"mode": "weekly", "demo": "Get ready before a storm",
                   "sections": [{"label": "One thing to do", "lines": ["Here's one thing to do before a storm: get your home ready the night before.",
                                                                     "Charge your phones and power banks.", "Fill a few bottles with water - a full freezer stays cold longer.",
                                                                     "And find your flashlights before you need them."]}],
                   "data": {"from": "2026-12-04T14:15:29Z", "to": "2026-12-11T14:15:29Z", "big": 210, "big_before": 148,
                            "longest": {"k": "21206", "hours": 53}, "peak": {"ts_utc": "2026-12-07T16:31:04Z", "n": 5239},
                            "breaks": {"b": 23, "l": 24}, "breaks_before": 13, "names": {"21206": "Baltimore, Raspeburg"}}},
        "layers": {"cold": {"by": {"garrett": 24, "frederick": 31, "worcester": 40}, "night": "Friday night"}}}
P = V.plan(week)
k = [x["kind"] for x in P]
check("the episode's order: intro, numbers, frost map, one thing to do, good thing, end", k[:6] == ["intro", "stat", "stat", "stat", "stat", "frost"] and k[-2:] == ["good", "end"], k)
check("the dates from the week", P[0]["dates"] == "December 5–11, 2026", P[0])
check("outages against the week before, with both bars", P[1]["number"] == 210 and P[1]["sub"] == "Up from 148 the week before." and P[1]["bars"] == [148, 210])
check("the worst moment rounded, with day and time in Maryland", P[2]["number"] == 5200 and P[2]["sub"] == "Monday, Dec. 7, around 11:30 a.m.", P[2])
check("the longest outage names the place", P[3]["line"] == "Raspeburg, Baltimore" and P[3]["unit"] == "hours", P[3])
fr = next(x for x in P if x["kind"] == "frost")
check("the frost map: the night by name, the counts, the coldest county", fr["night"] == "FRIDAY NIGHT" and fr["line"] == "Hard freeze in 1 Maryland county, a freeze in 1 more."
      and fr["low_place"] == "Garrett County" and fr["low"] == 24, fr)
st = [x for x in P if x["kind"] == "step"]
check("a hard freeze picks the four freeze steps", [x["text"] for x in st][0] == "Let faucets on outside walls drip." and len(st) == 4)
week["layers"] = {"cold": {"by": {"garrett": 40}}}
P2 = V.plan(week)
st2 = [x["text"] for x in P2 if x["kind"] == "step"]
check("no freeze: no map, and the script's own demo, one idea a line", not any(x["kind"] == "frost" for x in P2)
      and st2 == ["Charge your phones and power banks.", "Fill a few bottles with water.", "Find your flashlights before you need them."], st2)
tr = V.transcript(P)
check("the transcript says what's on screen", "This week in Maryland: 210 significant power outages. Up from 148 the week before." in tr and "1. Let faucets" in tr
      and "localsignals.org" in tr, tr[:300])
d = Path(tempfile.mkdtemp())
now = time.time()
for i, n in enumerate(["b.mov", "a.MOV", "old.mov", "Local Signals Weekly - x.mp4", "note.txt"]):
    (d / n).write_bytes(b"x"); os.utime(d / n, (now - (30 * 86400 if n == "old.mov" else 100 - i), now - (30 * 86400 if n == "old.mov" else 100 - i)))
check("clips: the newest from the last week, in filming order; not old ones or our own videos", [p.name for p in V.pick_clips(d, 2, now=now)] == ["b.mov", "a.MOV"])
for n in ("2 cabinet.mov", "1 faucet.mov"):
    (d / n).write_bytes(b"x")
check("clips named 1, 2, ... go with those steps", [p.name if p else None for p in V.pick_clips(d, 3)] == ["1 faucet.mov", "2 cabinet.mov", None])
import tempfile as _tf
_root = Path(_tf.mkdtemp()); (_root / "library").mkdir()
for _n in ("drip faucet.mov", "drip cabinet.mov", "shutoff valve basement.mov"):
    (_root / "library" / _n).write_bytes(b"x")
_freeze = V.plan({"script": {"mode": "weekly", "data": {"from": "2026-12-04T14:00:00Z", "to": "2026-12-11T14:00:00Z", "big": 10}, "sections": []}, "layers": {"cold": {"by": {"garrett": 22}, "night": "Friday night"}}})
_steps = [x for x in _freeze if x["kind"] == "step"]
check("hard-freeze steps carry their library shots (Dec 12)", [(x["tip"], x["shot"]) for x in _steps] == [("drip", "faucet"), ("drip", "cabinet"), ("spigot", "drain"), ("shutoff", "valve")], _steps)
_lib = [V.library_clip(_root, x["tip"], x["shot"]) for x in _steps]
check("the library fills the steps it has clips for; the rest are text cards", [c.name if c else None for c in _lib] == ["drip faucet.mov", "drip cabinet.mov", None, "shutoff valve basement.mov"], _lib)
_r2 = Path(_tf.mkdtemp()); (_r2 / "Library").mkdir()
for _n in ("drip faucet.mov", "open cabinet under kitchen sink.mov", "reset gfci upstairs bathroom.mov", "shut-off valve.mov", "turn on lights in hallway.mov", "turn Spigot backyard.mov"):
    (_r2 / "Library" / _n).write_bytes(b"x")
_want = {("drip", "faucet"): "drip faucet.mov", ("drip", "cabinet"): "open cabinet under kitchen sink.mov", ("spigot", "drain"): "turn Spigot backyard.mov",
         ("shutoff", "valve"): "shut-off valve.mov", ("gfci", "reset"): "reset gfci upstairs bathroom.mov", ("gfci", "lamp"): "turn on lights in hallway.mov",
         ("shutoff", "turn"): None, ("co", "test"): None}
_got = {k: (lambda c: c.name if c else None)(V.library_clip(_r2, *k)) for k in _want}
check("his own names - action, subject, place, any order - find the right shot; 'Library' with a capital works (Dec 12)", _got == _want, _got)
print("\n%d passed, %d failed" % (ok, bad)); sys.exit(1 if bad else 0)
