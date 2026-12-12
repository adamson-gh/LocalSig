"""Local Signals Weekly as a captioned video, from the week's numbers - no presenter, no voice.
(Dec 11, 2026, owner: "i'd like to use my own footage. otherwise proceed" -> "yes" to a one-command weekly video.)

python video/weekly_video.py week.json OUT.mp4 [CLIPS_FOLDER]
  week.json: {"script": <Morty's weekly script: mode, sections, data, demo, film>, "layers": <localsignals.org/api/layers>}
  CLIPS_FOLDER: the owner's phone clips for "one thing to do" - the newest ones from the last 7 days, in the order he filmed them,
  one per step (a step without a clip gets a text card). People's faces and personal photos: the owner checks before posting.

Written for the ear even on screen: one idea per line, short, present tense, the source on every data screen. 1920x1080, 30 fps,
one encode per scene joined with -c copy, then a soft pad made in code (no music license). Needs Pillow, numpy and ffmpeg."""
import json, math, os, re, shutil, subprocess, sys, tempfile, time, wave
from datetime import datetime, timedelta, timezone
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
W, H, FPS = 1920, 1080, 30
NAVY, NAVY2, INK = (15, 39, 77), (26, 68, 128), (255, 255, 255)
AMBER, SOFT = (229, 160, 0), (190, 208, 232)
BGC = (20, 50, 95)
NAMES = {"allegany": "Allegany", "anne-arundel": "Anne Arundel", "baltimore-county": "Baltimore County", "baltimore-city": "Baltimore City",
         "calvert": "Calvert", "caroline": "Caroline", "carroll": "Carroll", "cecil": "Cecil", "charles": "Charles", "dorchester": "Dorchester",
         "frederick": "Frederick", "garrett": "Garrett", "harford": "Harford", "howard": "Howard", "kent": "Kent", "montgomery": "Montgomery",
         "prince-georges": "Prince George's", "queen-annes": "Queen Anne's", "st-marys": "St. Mary's", "somerset": "Somerset", "talbot": "Talbot",
         "washington": "Washington", "wicomico": "Wicomico", "worcester": "Worcester"}
VIDEO_EXT = (".mov", ".mp4", ".m4v")


def font(name, size):
    for d in (HERE / "fonts", Path("/usr/share/fonts/opentype/inter")):
        if (d / name).exists():
            return ImageFont.truetype(str(d / name), size)
    return ImageFont.load_default(size)


def ffmpeg():
    return shutil.which("ffmpeg") or "ffmpeg"


# ---------- the words: from the week's numbers ----------
def _day(iso):
    return datetime.fromisoformat(iso.replace("Z", "+00:00")).astimezone(timezone(timedelta(hours=-5)))   # Maryland (EST in season)


def _md(d):
    return d.strftime("%b. %-d" if os.name != "nt" else "%b. %#d").replace("May.", "May").replace("Jun.", "June").replace("Jul.", "July")


def _clock(d):
    h, m = d.hour, d.minute
    m = 0 if m < 15 else 30 if m < 45 else 0
    h = h + 1 if d.minute >= 45 else h
    return "%d%s %s" % ((h % 12) or 12, ":30" if m == 30 else "", "a.m." if h % 24 < 12 else "p.m.")


def _round(n):
    return "{:,}".format(int(round(n, -2))) if n >= 1000 else str(int(n))


def plan(week):
    """The episode's scenes as plain data - what each screen says. Pure (testable without drawing)."""
    s, ly = week["script"], week.get("layers") or {}
    d = s.get("data") or {}
    a, b = _day(d["from"]) + timedelta(days=1), _day(d["to"])
    dates = "%s–%s, %d" % (a.strftime("%B %-d" if os.name != "nt" else "%B %#d"), b.strftime("%-d" if os.name != "nt" else "%#d") if a.month == b.month
                            else b.strftime("%B %-d" if os.name != "nt" else "%B %#d"), b.year)
    out = [{"kind": "intro", "dates": dates}]
    if d.get("big") is not None:
        before = d.get("big_before")
        out.append({"kind": "stat", "kicker": "THIS WEEK IN MARYLAND", "number": d["big"], "line": "significant power outages",
                    "sub": ("Up from %d the week before." % before if before < d["big"] else "Down from %d the week before." % before if before > d["big"]
                            else "The same as the week before.") if before is not None else "", "bars": [before, d["big"]] if before else None,
                    "source": "State of Maryland outage data, via Local Signals"})
    if d.get("peak") and d["peak"].get("n"):
        t = _day(d["peak"]["ts_utc"])
        out.append({"kind": "stat", "kicker": "THE WORST MOMENT", "number": int(round(d["peak"]["n"], -2)) if d["peak"]["n"] >= 1000 else d["peak"]["n"],
                    "line": "homes and businesses out at once", "sub": "%s, %s, around %s" % (t.strftime("%A"), _md(t), _clock(t)),
                    "source": "State of Maryland outage data"})
    lg = d.get("longest")
    if lg and lg.get("hours"):
        nm = (d.get("names") or {}).get(lg["k"], "")
        place = ", ".join(reversed(nm.split(", "))) if nm else "ZIP code %s" % lg["k"]   # "Baltimore, Raspeburg" -> "Raspeburg, Baltimore"
        out.append({"kind": "stat", "kicker": "THE LONGEST OUTAGE", "number": int(round(lg["hours"])), "unit": "hours",
                    "line": place, "sub": "ZIP code %s" % lg["k"], "source": "State of Maryland outage data"})
    br = d.get("breaks") or {}
    if br.get("b"):
        bb = d.get("breaks_before")
        out.append({"kind": "stat", "kicker": "WATER", "number": br["b"], "line": "water main breaks reported",
                    "sub": ("Up from %d the week before. " % bb if bb is not None and bb < br["b"] else "Down from %d the week before. " % bb if bb is not None and bb > br["b"] else "")
                    + "Montgomery and Prince George's.", "source": "WSSC Water's public map"})
    cold = (ly.get("cold") or {})
    lows = cold.get("by") or {}
    hard = sorted(k for k, v in lows.items() if v <= 28)
    frz = sorted(k for k, v in lows.items() if 28 < v <= 32)
    if hard or frz:
        lo = min(lows, key=lows.get)
        night = cold.get("night") or "Tonight"
        line = ("Hard freeze in %d Maryland %s" % (len(hard), "county" if len(hard) == 1 else "counties") + (", a freeze in %d more." % len(frz) if frz else ".")) if hard \
            else "A freeze in %d Maryland %s." % (len(frz), "county" if len(frz) == 1 else "counties")
        out.append({"kind": "frost", "night": night.upper(), "line": line, "low_place": NAMES.get(lo, lo) + (" County" if lo not in ("baltimore-city", "baltimore-county") else ""),
                    "low": lows[lo], "lows": lows, "source": "National Weather Service forecast lows"})
    # one thing to do: a hard freeze in the forecast picks freeze steps; otherwise the script's own demo
    if hard:
        title, steps = "Before a hard freeze", ["Let faucets on outside walls drip.", "Open the cabinet doors under the sinks.",
                                                 "Turn off and drain the outside spigot.", "Know where your main water shut-off is."]
        src = "American Red Cross and WSSC Water tips"
        keys = [("drip", "faucet"), ("drip", "cabinet"), ("spigot", "drain"), ("shutoff", "valve")]
    else:
        sec = next((x for x in s.get("sections") or [] if x.get("label") == "One thing to do"), {"lines": []})
        lines = sec["lines"]
        title = (s.get("demo") or "One thing to do").rstrip(".")
        steps = [re.sub(r"^(?:and|then|also)\s+", "", l.strip(), flags=re.I).split(" - ")[0].rstrip(".") + "." for l in lines[1:]][:4]   # one idea per line
        steps = [x[0].upper() + x[1:] for x in steps if len(x) > 3]
        src = "Local Signals"
        keys = [(s.get("demo_id") or "", sh) for sh in (s.get("shots") or [])]
    if steps:
        out.append({"kind": "todo_title", "title": title, "n": len(steps)})
        for i, st in enumerate(steps):
            tip, shot = keys[i] if i < len(keys) else ("", "")
            out.append({"kind": "step", "i": i, "n": len(steps), "title": title, "text": st, "source": src, "tip": tip, "shot": shot})
    out.append({"kind": "good", "lines": ["Thank you to the line crews and water crews", "who worked through the nights."]})
    out.append({"kind": "end"})
    return out


# ---------- drawing ----------
def ease(t):
    t = max(0.0, min(1.0, t))
    return 1 - (1 - t) ** 3


def background():
    top = Image.new("RGB", (1, H))
    top.putdata([tuple(int(NAVY[i] * (1 - y / H) + NAVY2[i] * (y / H)) for i in range(3)) for y in range(H)])
    im = top.resize((W, H))
    d = ImageDraw.Draw(im)
    for x in range(0, W, 120):
        d.line([(x, 0), (x, H)], fill=(30, 58, 100), width=1)
    for y in range(0, H, 120):
        d.line([(0, y), (W, y)], fill=(30, 58, 100), width=1)
    return im


BG = background()


def text_in(d, xy, s, f, fill, t, t0, dy=24, anchor="la"):
    k = ease((t - t0) / 0.45)
    if k <= 0:
        return
    col = tuple(int(BGC[i] * (1 - k) + fill[i] * k) for i in range(3))
    d.text((xy[0], xy[1] + (1 - k) * dy), s, font=f, fill=col, anchor=anchor)


def chrome(im, dates, bug=True):
    d = ImageDraw.Draw(im)
    if bug:
        d.rectangle([60, 52, 68, 92], fill=AMBER)
        d.text((86, 50), "LOCAL SIGNALS WEEKLY", font=font("Inter-Bold.otf", 30), fill=INK)
        d.text((W - 60, 50), "MARYLAND  ·  " + dates.upper(), font=font("Inter-SemiBold.otf", 26), fill=SOFT, anchor="ra")
    return d


def source(d, s, t):
    text_in(d, (96, 958), "Source: " + s, font("Inter-Medium.otf", 26), SOFT, t, 0.6, dy=0)


def lower_third(d, kicker, line, t, t0=0.5, solid=False):
    k = 1.0 if solid else ease((t - t0) / 0.5)
    if k <= 0:
        return
    wbar = int(1728 * k)
    d.rectangle([96, 800, 96 + wbar, 900], fill=(10, 28, 58))
    fk = font("Inter-ExtraBold.otf", 26)
    kw = d.textlength(kicker, font=fk) + 40
    d.rectangle([96, 760, 96 + min(kw, wbar), 800], fill=AMBER)
    if k > 0.6:
        d.text((116, 767), kicker, font=fk, fill=NAVY)
        if solid:
            d.text((126, 826), line, font=font("Inter-Bold.otf", 46), fill=INK)
        else:
            text_in(d, (126, 826), line, font("Inter-Bold.otf", 46), INK, t, t0 + 0.3, dy=10)


def map_image(lows, width):
    """The county map in frost colours, drawn as polygons at 2x and scaled down (smooth edges without cairo)."""
    txt = (HERE.parent / "src" / "mdmap.js").read_text(encoding="utf-8")
    paths = json.loads(re.search(r"MD_PATHS = (\{.*?\});", txt, re.S).group(1))
    sc = 2 * width / 720
    big = Image.new("RGBA", (2 * width, int(2 * width * 380 / 720)), (0, 0, 0, 0))
    d = ImageDraw.Draw(big)
    def col(v):
        return "#3f1d6b" if v <= 28 else "#6b46a3" if v <= 32 else "#b39ddb" if v <= 36 else "#f1edf7"
    for slug, p in paths.items():
        for ring in re.split(r"(?=M)", p):
            pts = [(float(x) * sc, float(y) * sc) for x, y in re.findall(r"(-?[\d.]+),(-?[\d.]+)", ring)]
            if len(pts) > 2:
                d.polygon(pts, fill=col(lows.get(slug, 99)), outline="#0f274d", width=3)
    return big.resize((width, big.height // 2), Image.LANCZOS)


def scene_fn(sc, dates):
    k = sc["kind"]
    if k == "intro":
        def f(t):
            im = BG.copy(); d = chrome(im, dates, bug=False)
            e = ease((t - 0.2) / 0.8)
            d.rectangle([W // 2 - int(260 * e), 610, W // 2 + int(260 * e), 618], fill=AMBER)
            text_in(d, (W // 2, 430), "LOCAL SIGNALS WEEKLY", font("InterDisplay-Black.otf", 110), INK, t, 0.1, anchor="ma")
            text_in(d, (W // 2, 650), "Maryland power outages  ·  " + dates, font("Inter-SemiBold.otf", 46), SOFT, t, 0.5, anchor="ma")
            return im
        return f, 4.0
    if k == "stat":
        def f(t):
            im = BG.copy(); d = chrome(im, dates)
            text_in(d, (96, 190), sc["kicker"], font("Inter-ExtraBold.otf", 34), AMBER, t, 0.15)
            num = sc["number"]
            shown = "{:,}".format(int(round(num * ease((t - 0.3) / 1.1)))) if num >= 10 else str(num)
            fnum = font("InterDisplay-Black.otf", 250)
            text_in(d, (90, 250), shown, fnum, INK, t, 0.3, dy=30)
            if sc.get("unit"):
                text_in(d, (110 + d.textlength("{:,}".format(num), font=fnum), 400), sc["unit"], font("InterDisplay-Bold.otf", 80), INK, t, 0.5)
            text_in(d, (96, 560), sc["line"], font("Inter-Bold.otf", 52), INK, t, 0.7)
            if sc.get("sub"):
                text_in(d, (96, 636), sc["sub"], font("Inter-Medium.otf", 40), SOFT, t, 0.95)
            if sc.get("bars"):
                e = ease((t - 0.9) / 0.9); top = max(sc["bars"])
                for i, (lab, v, c) in enumerate((("Week before", sc["bars"][0], (120, 146, 186)), ("This week", sc["bars"][1], AMBER))):
                    y = 300 + i * 150
                    d.text((1180, y - 46), lab, font=font("Inter-SemiBold.otf", 32), fill=SOFT)
                    d.rectangle([1180, y, 1180 + int(560 * v / top * e), y + 64], fill=c)
                    if e > 0.3:
                        d.text((1190 + int(560 * v / top * e), y + 8), str(v), font=font("Inter-Bold.otf", 40), fill=INK)
            source(d, sc["source"], t)
            return im
        return f, 5.0 if sc.get("bars") else 4.5
    if k == "frost":
        mp = map_image(sc["lows"], 1100)
        def f(t):
            im = BG.copy(); d = chrome(im, dates)
            e = ease((t - 0.2) / 0.8)
            m = mp.copy(); m.putalpha(m.getchannel("A").point(lambda a: int(a * e)))
            s = 1.0 + 0.03 * (t / 8.0)
            m = m.resize((int(mp.width * s), int(mp.height * s)), Image.BILINEAR)
            im.paste(m, (W - m.width - 60, 150), m)
            d = ImageDraw.Draw(im)
            for i, (c, lab) in enumerate((("#3f1d6b", "Hard freeze, 28°F or below"), ("#6b46a3", "Freeze, 29 to 32°F"),
                                          ("#b39ddb", "Frost possible, 33 to 36°F"), ("#f1edf7", "No frost"))):
                y = 170 + i * 52
                d.rectangle([96, y, 128, y + 32], fill=c, outline=(15, 39, 77))
                text_in(d, (146, y - 2), lab, font("Inter-Medium.otf", 30), INK, t, 0.6 + i * 0.12, dy=0)
            text_in(d, (96, 420), sc["low_place"], font("Inter-SemiBold.otf", 38), SOFT, t, 1.2)
            text_in(d, (96, 466), "low near %d°F" % sc["low"], font("InterDisplay-Black.otf", 72), INK, t, 1.4)
            lower_third(d, sc["night"], sc["line"], t, 1.6)
            source(d, sc["source"], t)
            return im
        return f, 8.0
    if k == "todo_title":
        def f(t):
            im = BG.copy(); d = chrome(im, dates)
            text_in(d, (96, 380), "ONE THING TO DO", font("Inter-ExtraBold.otf", 40), AMBER, t, 0.1)
            # (Dec 12, owner's video: "Reset an outlet that stopped wo" ran off the screen) the largest size that fits the width
            sz = next((z for z in (120, 104, 90, 78, 66) if d.textlength(sc["title"], font=font("InterDisplay-Black.otf", z)) <= W - 192), 66)
            text_in(d, (96, 440), sc["title"], font("InterDisplay-Black.otf", sz), INK, t, 0.25)
            return im
        return f, 2.6
    if k == "step":   # a text card - used when there's no clip for this step
        def f(t):
            im = BG.copy(); d = chrome(im, dates)
            d.ellipse([96, 360, 196, 460], fill=AMBER)
            d.text((146, 410), str(sc["i"] + 1), font=font("Inter-Black.otf", 56), fill=NAVY, anchor="mm")
            text_in(d, (96, 500), sc["text"], font("InterDisplay-Bold.otf", 64), INK, t, 0.2)
            text_in(d, (96, 300), sc["title"].upper() + "  ·  %d OF %d" % (sc["i"] + 1, sc["n"]), font("Inter-ExtraBold.otf", 30), AMBER, t, 0.1)
            source(d, sc["source"], t)
            return im
        return f, 3.8
    if k == "good":
        def f(t):
            im = BG.copy(); d = chrome(im, dates)
            text_in(d, (W // 2, 330), "ONE GOOD THING", font("Inter-ExtraBold.otf", 34), AMBER, t, 0.1, anchor="ma")
            for i, l in enumerate(sc["lines"]):
                text_in(d, (W // 2, 420 + 90 * i), l, font("InterDisplay-Bold.otf", 68), INK, t, 0.35 + 0.25 * i, anchor="ma")
            return im
        return f, 4.5
    def f(t):   # end
        im = BG.copy(); d = chrome(im, dates, bug=False)
        text_in(d, (W // 2, 300), "Check your ZIP code.", font("InterDisplay-Bold.otf", 64), INK, t, 0.1, anchor="ma")
        text_in(d, (W // 2, 390), "Get an alert when the power goes out.", font("InterDisplay-Bold.otf", 64), INK, t, 0.35, anchor="ma")
        text_in(d, (W // 2, 560), "localsignals.org", font("InterDisplay-Black.otf", 130), INK, t, 0.7, anchor="ma")
        e = ease((t - 1.1) / 0.6)
        d.rectangle([W // 2 - int(330 * e), 730, W // 2 + int(330 * e), 738], fill=AMBER)
        text_in(d, (W // 2, 800), "Free · Maryland only · public data", font("Inter-SemiBold.otf", 36), SOFT, t, 1.3, anchor="ma")
        return im
    return f, 6.0


ENC = ["-c:v", "libx264", "-crf", "18", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-r", str(FPS)]


def render_drawn(fn, dur, out):
    n, tmp = int(round(dur * FPS)), str(out) + ".tmp.mp4"
    p = subprocess.Popen([ffmpeg(), "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", "%dx%d" % (W, H), "-r", str(FPS), "-i", "-"]
                         + ENC + [tmp], stdin=subprocess.PIPE)
    blank = Image.new("RGB", (W, H), BGC)
    for i in range(n):
        t = i / FPS
        a = min(1.0, t / 0.35, (dur - t) / 0.35)
        im = fn(t)
        p.stdin.write((im if a >= 1 else Image.blend(blank, im, max(0.0, a))).tobytes())
    p.stdin.close()
    if p.wait() != 0:
        raise RuntimeError("ffmpeg failed on " + str(out))
    os.replace(tmp, out)


def probe(path):
    """(seconds, upright?) - upright when the phone was held vertically (displayed taller than wide)."""
    r = subprocess.run([shutil.which("ffprobe") or "ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                        "stream=width,height:stream_side_data=rotation:format=duration", "-of", "json", str(path)], capture_output=True, text=True)
    j = json.loads(r.stdout or "{}")
    st = (j.get("streams") or [{}])[0]
    rot = 0
    for sd in st.get("side_data_list") or []:
        rot = int(sd.get("rotation", 0) or 0)
    w, h = st.get("width", 16), st.get("height", 9)
    if abs(rot) % 180 == 90:
        w, h = h, w
    return float((j.get("format") or {}).get("duration") or 0), h > w


def render_clip(clip, sc, dates, out, dur=3.8):
    """The owner's clip full screen (a slow push in; an upright clip sits on a blurred fill) under the news lower third."""
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    g = Image.new("L", (1, 420)); g.putdata([int(170 * (y / 419) ** 1.6) for y in range(420)])
    ov.paste(Image.new("RGBA", (W, 420), (8, 20, 40, 255)), (0, H - 420), g.resize((W, 420)))
    tg = Image.new("L", (1, 160)); tg.putdata([int(120 * (1 - y / 159)) for y in range(160)])
    ov.paste(Image.new("RGBA", (W, 160), (8, 20, 40, 255)), (0, 0), tg.resize((W, 160)))
    d = ImageDraw.Draw(ov)
    d.rectangle([60, 52, 68, 92], fill=AMBER)
    d.text((86, 50), "LOCAL SIGNALS WEEKLY", font=font("Inter-Bold.otf", 30), fill=INK)
    lower_third(d, "%s  ·  %d OF %d" % (sc["title"].upper(), sc["i"] + 1, sc["n"]), sc["text"], 1, solid=True)
    d.text((96, 958), "Filmed at home by Local Signals", font=font("Inter-Medium.otf", 26), fill=SOFT)
    ovp = str(out) + ".ov.png"; ov.save(ovp)
    length, upright = probe(clip)
    ss = max(0.0, min(length - dur, length * 0.3)) if length > dur else 0.0
    if upright:
        v = ("[0:v]fps=30,split[a][b];[a]scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,boxblur=40:2,eq=brightness=-0.12[bg];"
             "[b]scale=-2:1080[fg];[bg][fg]overlay=(W-w)/2:0[v0]")
    else:
        v = ("[0:v]fps=30,scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,"
             "scale=w='trunc(1920*(1+0.04*t/%s)/2)*2':h=-2:eval=frame,crop=1920:1080:(iw-1920)/2:(ih-1080)/2[v0]" % dur)
    v += (";[1:v]format=rgba,fade=in:st=0.25:d=0.35:alpha=1[ov];[v0][ov]overlay=0:0:shortest=1,format=yuv420p,"
          "fade=in:st=0:d=0.25:color=0x14325f,fade=out:st=%.2f:d=0.25:color=0x14325f[v]" % (dur - 0.25))
    tmp = str(out) + ".tmp.mp4"
    r = subprocess.run([ffmpeg(), "-y", "-loglevel", "error", "-ss", "%.2f" % ss, "-t", str(dur), "-i", str(clip), "-loop", "1", "-framerate", "30",
                        "-t", str(dur), "-i", ovp, "-filter_complex", v, "-map", "[v]", "-an"] + ENC + [tmp])
    os.remove(ovp)
    if r.returncode != 0:
        raise RuntimeError("ffmpeg failed on the clip " + Path(clip).name)
    os.replace(tmp, out)


# (Dec 12, owner: "name the clips so that the video maker can select from them in the future automatically without being numbered")
# the clip library: Accessible Folder/library, every clip named "<tip> <shot> <anything>" - "drip faucet.mov", "drip faucet kitchen.mov",
# "gfci reset.MOV". A step that needs that shot uses one; with several takes it rotates by day, so viewers don't see the same one daily.
LIBRARY = "library"


def _norm(name):
    return re.sub(r"\s+", " ", re.sub(r"[-_.,]+", " ", Path(name).stem.lower())).strip()


# (Dec 12, the owner named his clips "action, subject, location" - "turn Spigot backyard", "reset gfci upstairs bathroom", "open cabinet
# under kitchen sink" - and asked "is that ok?") so a clip is found by the words in its name, in any order: each shot has the word
# sets that mean it, and a clip goes to the shot whose words it matches best. "<tip> <shot> ..." still matches first.
SHOT_WORDS = {
    "drip": {"faucet": [["faucet"], ["drip"]], "cabinet": [["cabinet"]]},
    "spigot": {"drain": [["spigot"], ["hose", "bib"], ["outside", "faucet"]]},
    "shutoff": {"valve": [["valve"], ["shut", "off"], ["shutoff"]], "turn": [["turn", "valve"], ["close", "valve"], ["turn", "shut", "off"]],
                "show": [["show", "valve"], ["show", "shut", "off"]]},
    "co": {"test": [["carbon"], ["co", "alarm"], ["co", "detector"], ["test", "alarm"]]},
    "fridge": {"thermometer": [["thermometer"]], "reading": [["thermometer", "reading"], ["reads"], ["40"]]},
    "charge": {"phones": [["phone"], ["charging"], ["power", "bank"]], "bottles": [["bottle"], ["water", "freezer"]], "flashlight": [["flashlight"], ["torch"]]},
    "gfci": {"reset": [["gfci"], ["outlet"], ["reset"]], "lamp": [["lamp"], ["light"], ["charger"]]},
    "breaker": {"door": [["breaker"], ["panel"]], "switch": [["breaker", "switch"], ["breaker", "flip"], ["flip", "switch"]]},
    "garage": {"cord": [["cord"], ["release"]], "lift": [["garage", "door"], ["lift"]]},
    "sump": {"pour": [["pour"], ["bucket"]], "pump": [["sump"], ["pump"]]},
    "drain": {"rake": [["storm", "drain"], ["grate"], ["rake"]]},
}


def _words(name):
    return {w[:-1] if len(w) > 3 and w.endswith("s") and not w.endswith("ss") else w for w in _norm(name).split()}


def shot_score(name, tip, shot):
    """How well a file name means this tip's shot: 100 for "<tip> <shot> ...", else the size of the largest word set it has, 0 for none."""
    n = _norm(name)
    if n == "%s %s" % (tip, shot) or n.startswith("%s %s " % (tip, shot)):
        return 100
    ws = _words(name)
    sets = SHOT_WORDS.get(tip, {}).get(shot, [])
    return max((len(st) for st in sets if all((w[:-1] if len(w) > 3 and w.endswith("s") else w) in ws for w in st)), default=0)


def library_clip(root, tip, shot, day=None):
    """The library clip for this tip and shot, or None. root: the Accessible Folder (or the library itself)."""
    if not root or not tip or not shot:
        return None
    r = Path(root)
    lib = next((d for d in (r / LIBRARY, r / "Library") if d.is_dir()), r)
    if not lib.is_dir():
        return None
    def mine(p):   # this shot, and no other shot of the same tip fits it better
        sc = shot_score(p.name, tip, shot)
        return sc > 0 and all(shot_score(p.name, tip, o) <= sc for o in SHOT_WORDS.get(tip, {}) if o != shot)
    c = sorted((p for p in lib.iterdir() if p.suffix.lower() in VIDEO_EXT and mine(p)), key=lambda p: p.name.lower())
    if not c:
        return None
    from datetime import date
    return c[(day or date.today()).toordinal() % len(c)]


def pick_clips(folder, n, days=7, now=None):
    """The clips for n steps: files named 1..., 2..., 3... (any recent video whose name starts with the step number) in that order;
    otherwise the newest n video files from the last `days` days, in the order they were filmed (oldest first)."""
    if not folder or not Path(folder).is_dir() or not n:
        return []
    now = now or time.time()
    vids = [p for p in Path(folder).iterdir() if p.suffix.lower() in VIDEO_EXT and not p.name.startswith("Local Signals Weekly")
            and now - p.stat().st_mtime <= days * 86400]
    numbered = {int(m.group(1)): p for p in vids for m in [re.match(r"^(\d)\D", p.name)] if m}
    if numbered:
        return [numbered.get(i + 1) for i in range(n)]
    vids.sort(key=lambda p: p.stat().st_mtime)
    return vids[-n:]


def pad(seconds, path):
    """A soft ambient pad: four slow chords from sine tones, crossfaded and gently filtered (made here, so no license)."""
    import numpy as np
    sr = 48000
    t = np.arange(int(sr * seconds)) / sr
    hz = lambda n: 440 * 2 ** ((n - 69) / 12)
    chords = [[48, 55, 59, 62, 64], [45, 52, 55, 60, 64], [41, 48, 52, 57, 60], [43, 50, 55, 59, 62]]
    out = np.zeros_like(t); seg = 6.75
    for i in range(int(seconds / seg) + 2):
        st = i * seg - 1.5
        env = np.clip((t - st) / 2.5, 0, 1) * np.clip((st + seg + 3.0 - t) / 2.5, 0, 1)
        env = np.sin(env * np.pi / 2) ** 2
        if not env.any():
            continue
        for k, nn in enumerate(chords[i % 4]):
            for det in (-0.12, 0.12):
                ph = 2 * np.pi * (hz(nn) + det) * t
                out += env * (np.sin(ph) + 0.18 * np.sin(2 * ph) + 0.06 * np.sin(3 * ph)) * (0.9 if k else 1.1)
    out += 0.35 * np.sin(2 * np.pi * hz(36) * t) * (0.6 + 0.4 * np.sin(2 * np.pi * t / 13.5))
    # a gentle low-pass: a short moving average (vectorised)
    k = 9; out = np.convolve(out, np.ones(k) / k, mode="same")
    out *= np.minimum(1, np.minimum(t / 2.0, (seconds - t) / 3.0))
    out = out / (np.max(np.abs(out)) or 1) * 0.22
    pcm = (np.stack([out, out], 1) * 32767).astype(np.int16)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(sr); w.writeframes(pcm.tobytes())


def transcript(sc):
    """What the episode says on screen, as plain text - the transcript on localsignals.org/weekly."""
    L = []
    for x in sc:
        k = x["kind"]
        if k == "intro":
            L += ["Local Signals Weekly - Maryland power outages, %s." % x["dates"], ""]
        elif k == "stat":
            n = "{:,}".format(x["number"]) + (" " + x["unit"] if x.get("unit") else "")
            kick = (x["kicker"][0] + x["kicker"][1:].lower()).replace("maryland", "Maryland")
            L.append("%s: %s%s%s.%s" % (kick, n, " - " if x.get("unit") else " ", x["line"], (" " + x["sub"].rstrip(".") + ".") if x.get("sub") else ""))
        elif k == "frost":
            L += ["", "%s: %s %s's low is near %d degrees." % (x["night"].capitalize(), x["line"][0].lower() + x["line"][1:], x["low_place"], x["low"])]
        elif k == "todo_title":
            L += ["", "One thing to do - %s:" % x["title"].lower()]
        elif k == "step":
            L.append("%d. %s" % (x["i"] + 1, x["text"]))
        elif k == "good":
            L += ["", "One good thing: " + " ".join(x["lines"]).lower().capitalize()]
        elif k == "end":
            L += ["", "Check your ZIP code and get an alert when the power goes out, at localsignals.org."]
    return "\n".join(L)


def make(week, out, clips_folder=None, log=print):
    sc = plan(week)
    dates = sc[0]["dates"]
    steps = [x for x in sc if x["kind"] == "step"]
    clips = pick_clips(clips_folder, len(steps))
    # (Dec 12) numbered files at the top level still choose by step; any step without one takes its shot from the library
    numbered = clips and any(re.match(r"^\d\D", c.name) for c in clips if c)
    if not numbered:
        lib = [library_clip(clips_folder, x.get("tip"), x.get("shot")) for x in steps]
        if any(lib) or (clips_folder and (Path(clips_folder) / LIBRARY).is_dir()):
            clips = lib
    else:
        clips = [c or library_clip(clips_folder, x.get("tip"), x.get("shot")) for c, x in zip(list(clips) + [None] * len(steps), steps)]
    if len(clips) < len(steps):   # fewer clips than steps: the last steps get text cards
        clips = list(clips) + [None] * (len(steps) - len(clips))
    work = Path(tempfile.mkdtemp(prefix="lsweekly_"))
    files = []
    for i, x in enumerate(sc):
        f = work / ("%02d.mp4" % i)
        if x["kind"] == "step" and clips[x["i"]] is not None:
            render_clip(clips[x["i"]], x, dates, f)
            log("  scene %d: %s - your clip %s" % (i + 1, x["text"], clips[x["i"]].name))
        else:
            fn, dur = scene_fn(x, dates)
            render_drawn(fn, dur, f)
            log("  scene %d: %s" % (i + 1, x["kind"]))
        files.append(f)
    lst = work / "list.txt"
    lst.write_text("".join("file '%s'\n" % str(f).replace("\\", "/") for f in files), encoding="utf-8")
    vid = work / "video.mp4"
    subprocess.run([ffmpeg(), "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(lst), "-c", "copy", str(vid)], check=True)
    secs = sum(probe(f)[0] for f in files)
    pad(secs, work / "pad.wav")
    tmp = str(out) + ".tmp.mp4"
    subprocess.run([ffmpeg(), "-y", "-loglevel", "error", "-i", str(vid), "-i", str(work / "pad.wav"), "-map", "0:v", "-map", "1:a", "-c:v", "copy",
                    "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", tmp], check=True)
    os.replace(tmp, out)
    shutil.rmtree(work, ignore_errors=True)
    return {"out": str(out), "seconds": round(secs, 1), "scenes": len(sc), "clips": [c.name for c in clips if c], "steps": len(steps), "dates": dates}


if __name__ == "__main__":
    week = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    print(json.dumps(make(week, sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else None)))
