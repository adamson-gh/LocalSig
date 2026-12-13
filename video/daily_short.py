"""(Dec 12, 2026, owner: "keep weekly. add auto daily short. make it relevant and important to the watchers. i can still provide clips
if will make a good difference to viewer experience.") A vertical YouTube Short, about 25 seconds, made each morning from /daily/data:
it opens with the most important thing today (power out right now, a storm warning, a hard freeze, strong wind - or yesterday against a
usual day), then right now, the last 24 hours, tonight, one thing to do, and the site. Big type for a phone. The tip uses the owner's
clips when a folder for it exists (clips_root/<tip id>/1 ..., 2 ...), otherwise a text card. Same look, fonts and pad as the weekly.
usage: python video/daily_short.py data.json out.mp4 [tips_folder]"""
import json, os, shutil, subprocess, sys, tempfile
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0, str(Path(__file__).resolve().parent))
import weekly_video as V

W, H, FPS = 1080, 1920, 30
NAVY, NAVY2, INK, AMBER, SOFT, BGC = V.NAVY, V.NAVY2, V.INK, V.AMBER, V.SOFT, V.BGC
GREEN, RED = (120, 220, 160), (255, 140, 120)
ENC = ["-c:v", "libx264", "-crf", "20", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-r", str(FPS)]
MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]


def _date(day):
    from datetime import date
    y, m, d = map(int, day.split("-"))
    return "%s %s %d" % (DOW[date(y, m, d).weekday()], MON[m - 1], d)


def _n(x):
    return "{:,}".format(int(x or 0))


def _hrs(h):
    q = round(float(h or 0) * 4) / 4
    return "1 hour" if q == 1 else ("%d minutes" % max(15, round(q * 60)) if q < 1 else ("%g hours" % q))


def _list(cs):
    cs = list(cs or [])
    return cs[0] if len(cs) == 1 else "%s and %d more counties" % (cs[0], len(cs) - 1) if len(cs) > 1 else "parts of Maryland"


def _short_county(name):
    return (name or "").replace(" County", "")


def _where(e):
    place = (e.get("place") or "").title() if e.get("place") else ""
    cty = V.NAMES.get(e.get("county") or "", "")
    if cty and cty not in ("Baltimore City",) and not cty.endswith("County"):
        cty += " County"
    return ", ".join(x for x in (place, cty) if x)


# ---------- what each screen says: pure, tested ----------
def plan(d):
    """[scene dicts] from the day's numbers. Every scene has 'kind'; the tip's steps are 'step' scenes."""
    day = _date(d["day"]) if d.get("day") else ""
    h, now, t, a = d.get("headline") or {}, d.get("now") or {}, d.get("tonight") or {}, d.get("ahead") or {}
    k = h.get("kind")
    if k == "out_now":
        big, sub = "%s without power right now" % _n(h.get("out")), ("Most in %s" % h["county"]) if h.get("county") else ""
    elif k == "warning":
        big, sub = h.get("event", "Storm warning"), _list(h.get("counties")) + ((", until " + h["until"]) if h.get("until") else "")
    elif k == "hard_freeze":
        big, sub = "Hard freeze tonight", "%d %s - %s near %s°F" % (h["counties"], "county" if h["counties"] == 1 else "counties", _short_county(h.get("county")), h.get("low"))
    elif k == "wind":
        big, sub = "Gusts to %d mph ahead" % h.get("gust", 0), _short_county(h.get("county")) + (" County" if h.get("county") and "County" in h.get("county") else "")
    elif k == "freeze":
        big, sub = "Freezing tonight", "%d counties - %s near %s°F" % (h["counties"], _short_county(h.get("county")), h.get("low"))
    else:
        n0, a0 = d.get("big") or 0, d.get("avg_day") or 0
        big = "%s power outage%s in the last day" % (_n(n0), "" if n0 == 1 else "s")
        sub = "" if not a0 else ("About a usual day" if abs(n0 - a0) <= max(2, a0 * 0.15) else ("More than a usual day (about %s)" % _n(a0) if n0 > a0 else "Fewer than a usual day (about %s)" % _n(a0)))
    sc = [{"kind": "hook", "day": day, "big": big, "sub": sub}]
    if k != "out_now":
        o = now.get("out") or 0
        # (Dec 12, the first real Short: "93 ... Most in Washington County" for 22 homes) a few hundred out of Maryland's 2.6 million is news
        # to nobody - said as power on for nearly everyone, with the count kept small
        if o >= 500 and now.get("top"):
            sc.append({"kind": "now", "big": _n(o), "line": "homes and businesses without power", "sub": "Most in %s" % now["top"]["name"]})
        else:
            sc.append({"kind": "now", "big": "Power is on", "line": "for nearly all of Maryland", "sub": ("%s out, scattered around the state" % _n(o)) if o >= 25 else ("Only small outages - a home or a street" if o else "")})
    n, avg = d.get("big") or 0, d.get("avg_day") or 0
    cmp = "" if not avg else ("About the same as a usual day" if abs(n - avg) <= max(2, avg * 0.15) else
                             ("More than a usual day (about %s)" % _n(avg) if n > avg else "Fewer than a usual day (about %s)" % _n(avg)))
    lg = d.get("longest")
    if k != "recap":
        sc.append({"kind": "day", "big": _n(n), "line": "significant power outages" if n != 1 else "significant power outage", "sub": cmp,
                   "longest": ("Longest: %s - %s" % (_hrs(lg["hours"]), _where(lg))) if lg and lg.get("hours", 0) >= 1 else ""})
    elif lg and lg.get("hours", 0) >= 1:   # the opener already said how many: this screen is the longest one
        sc.append({"kind": "day", "big": _hrs(lg["hours"]), "line": "the longest outage", "sub": _where(lg)})
    lows = t.get("lows") or {}
    if lows and (t.get("hard_freeze") or t.get("freeze")) and k not in ("hard_freeze", "freeze"):
        sc.append({"kind": "tonight", "lows": lows, "line": "Tonight: below freezing in %d counties" % (t.get("hard_freeze", 0) + t.get("freeze", 0)),
                   "sub": "%s near %s°F" % (_short_county(t.get("coldest_name")), t.get("coldest_low"))})
    elif lows and k in ("hard_freeze", "freeze"):
        sc.append({"kind": "tonight", "lows": lows, "line": "Tonight's lows", "sub": "Coldest: %s near %s°F" % (_short_county(t.get("coldest_name")), t.get("coldest_low"))})
    elif (a.get("gust") or 0) >= 30 and k != "wind":
        sc.append({"kind": "note", "big": "Windy ahead", "line": "Gusts to %d mph - %s" % (a["gust"], a.get("gust_name", ""))})
    tip = d.get("tip")
    if tip:
        sc.append({"kind": "tip_title", "title": tip["title"]})
        for i, s in enumerate(tip["steps"][:2]):
            sc.append({"kind": "step", "i": i, "n": min(2, len(tip["steps"])), "title": tip["title"], "text": s, "tip": tip["id"],
                       "shot": (tip.get("shots") or [""] * 9)[i] if i < len(tip.get("shots") or []) else ""})
    sc.append({"kind": "end"})
    return sc


def title_and_description(d, sc=None):
    """(Dec 12, the first upload: the owner tidied Morty's wording) plain sentences, no repeated tonight line, lower-case after a dash."""
    sc = sc or plan(d)
    hook = sc[0]
    title = "%s · Maryland power, %s #Shorts" % (hook["big"], hook["day"])
    hk = hook["sub"].replace(" - ", " in ", 1) if hook["sub"] and hook["sub"][0].isdigit() and " - " in hook["sub"] else hook["sub"]
    if hk and hook["big"] in ("Hard freeze tonight", "Freezing tonight") and hk[0].isdigit():
        hk = hk.replace(" in ", " - ", 1)
        lines = ["%s in %s." % (hook["big"], hk)]
    else:
        lines = [hook["big"] + (" - " + hk if hk else "") + "."]
    for x in sc[1:]:
        if x["kind"] == "now":
            lines.append("%s %s%s." % (x["big"], x["line"], (" - " + x["sub"][:1].lower() + x["sub"][1:]) if x.get("sub") else ""))
        elif x["kind"] == "day":
            if x["line"] == "the longest outage":
                lines.append("Longest outage: %s, in %s." % (x["big"], x["sub"].split(", ")[-1] if x.get("sub") else "Maryland"))
            else:
                ln = "%s %s in the last day%s." % (x["big"], x["line"], (", " + x["sub"][:1].lower() + x["sub"][1:]) if x.get("sub") else "")
                if x.get("longest"):
                    hrs_, where = x["longest"].replace("Longest: ", "").split(" - ", 1) if " - " in x["longest"] else (x["longest"], "")
                    ln += " Longest: %s%s." % (hrs_, (", in " + where.split(", ")[-1]) if where else "")
                lines.append(ln)
        elif x["kind"] == "tonight" and hook["big"] not in ("Hard freeze tonight", "Freezing tonight"):
            lines.append("%s - %s." % (x["line"], x["sub"]))
        elif x["kind"] == "tip_title":
            lines.append("One thing to do: %s." % x["title"].lower())
    desc = ("Maryland's power, today, in 30 seconds.\n\n" + "\n".join(lines) +
            "\n\nCheck your own ZIP code and get an alert when the power goes out: https://localsignals.org/?ref=daily\n\n"
            "From Local Signals' own archive of the State of Maryland's outage readings. Not affiliated with any power company.")
    return title[:100], desc


# ---------- drawing ----------
def background():
    col = Image.new("RGB", (1, H))
    col.putdata([tuple(int(NAVY[i] * (1 - y / H) + NAVY2[i] * (y / H)) for i in range(3)) for y in range(H)])
    im = col.resize((W, H))
    d = ImageDraw.Draw(im)
    for x in range(0, W, 120):
        d.line([(x, 0), (x, H)], fill=(30, 58, 100), width=1)
    for y in range(0, H, 120):
        d.line([(0, y), (W, y)], fill=(30, 58, 100), width=1)
    return im


BG = None


def wrap(d, s, f, width):
    out, line = [], ""
    for w in str(s).split():
        t = (line + " " + w).strip()
        if d.textlength(t, font=f) <= width or not line:
            line = t
        else:
            out.append(line); line = w
    if line:
        out.append(line)
    return out


def fit(d, s, name, sizes, width, max_lines):
    for z in sizes:
        f = V.font(name, z)
        ls = wrap(d, s, f, width)
        if len(ls) <= max_lines and all(d.textlength(l, font=f) <= width for l in ls):
            return f, ls, z
    f = V.font(name, sizes[-1])
    return f, wrap(d, s, f, width), sizes[-1]


def lines_in(d, x, y, ls, f, fill, t, t0, gap=1.12, size=60, anchor="la"):
    for i, l in enumerate(ls):
        V.text_in(d, (x, y + i * size * gap), l, f, fill, t, t0 + 0.08 * i, anchor=anchor)
    return y + len(ls) * size * gap


def chrome(im, day):
    d = ImageDraw.Draw(im)
    d.rectangle([64, 96, 74, 146], fill=AMBER)
    d.text((94, 92), "LOCAL SIGNALS", font=V.font("Inter-Bold.otf", 40), fill=INK)
    d.text((W - 64, 100), day.upper(), font=V.font("Inter-SemiBold.otf", 34), fill=SOFT, anchor="ra")
    d.text((94, 146), "MARYLAND TODAY", font=V.font("Inter-SemiBold.otf", 30), fill=SOFT)
    return d


def scene_fn(sc, day):
    global BG
    BG = BG or background()
    k, X, Wt = sc["kind"], 80, W - 160
    if k == "hook":
        def f(t):
            im = BG.copy(); d = chrome(im, day)
            fb, ls, z = fit(d, sc["big"], "InterDisplay-Black.otf", (150, 130, 112, 96, 84), Wt, 4)
            y = lines_in(d, X, 760, ls, fb, INK, t, 0.15, size=z)
            d.rectangle([X, y + 30, X + int(220 * V.ease((t - 0.4) / 0.4)), y + 40], fill=AMBER)
            if sc["sub"]:
                fs, ls2, z2 = fit(d, sc["sub"], "Inter-Bold.otf", (56, 48, 42), Wt, 3)
                lines_in(d, X, y + 80, ls2, fs, SOFT, t, 0.55, size=z2)
            return im
        return f, 3.4
    if k in ("now", "day", "note"):
        kick = {"now": "RIGHT NOW", "day": "THE LAST 24 HOURS", "note": "COMING UP"}[k]
        def f(t):
            im = BG.copy(); d = chrome(im, day)
            V.text_in(d, (X, 700), kick, V.font("Inter-ExtraBold.otf", 46), AMBER, t, 0.05)
            fb, ls, z = fit(d, sc["big"], "InterDisplay-Black.otf", (230, 190, 150, 120), Wt, 2)
            y = lines_in(d, X, 780, ls, fb, INK, t, 0.15, size=z, gap=1.0)
            fl, ll, zl = fit(d, sc["line"], "Inter-Bold.otf", (60, 52, 46), Wt, 2)
            y = lines_in(d, X, y + 30, ll, fl, INK, t, 0.35, size=zl)
            if sc.get("sub"):
                fs, ls2, z2 = fit(d, sc["sub"], "Inter-SemiBold.otf", (46, 40), Wt, 3)
                y = lines_in(d, X, y + 30, ls2, fs, SOFT, t, 0.55, size=z2)
            if sc.get("longest"):
                fs, ls3, z3 = fit(d, sc["longest"], "Inter-SemiBold.otf", (44, 38), Wt, 3)
                lines_in(d, X, y + 40, ls3, fs, SOFT, t, 0.75, size=z3)
            if k != "note":
                d.text((X, H - 220), "Source: State of Maryland outage data", font=V.font("Inter-Medium.otf", 30), fill=SOFT)
            return im
        return f, 4.2
    if k == "tonight":
        mp = V.map_image(sc["lows"], Wt)
        def f(t):
            im = BG.copy(); d = chrome(im, day)
            V.text_in(d, (X, 560), "TONIGHT", V.font("Inter-ExtraBold.otf", 46), AMBER, t, 0.05)
            k2 = V.ease((t - 0.1) / 0.5)
            if k2 > 0:
                m = mp.copy(); m.putalpha(m.getchannel("A").point(lambda v: int(v * k2)))
                im.paste(m, (X, 650), m)
            fl, ll, zl = fit(d, sc["line"], "Inter-Bold.otf", (60, 52, 46), Wt, 3)
            y = lines_in(d, X, 650 + mp.height + 60, ll, fl, INK, t, 0.45, size=zl)
            fs, ls2, z2 = fit(d, sc["sub"], "Inter-SemiBold.otf", (48, 42), Wt, 2)
            lines_in(d, X, y + 20, ls2, fs, SOFT, t, 0.65, size=z2)
            for i, (lab, c) in enumerate((("Hard freeze, 28°F or below", "#c4521b"), ("Freeze, 29 to 32°F", "#5fbfd6"), ("Frost possible, 33 to 36°F", "#cdeef6"))):
                d.rectangle([X, H - 330 + i * 52, X + 34, H - 296 + i * 52], fill=c, outline=(15, 39, 77))
                d.text((X + 52, H - 330 + i * 52), lab, font=V.font("Inter-Medium.otf", 32), fill=SOFT)
            d.text((X, H - 160), "Source: National Weather Service forecast lows", font=V.font("Inter-Medium.otf", 28), fill=SOFT)
            return im
        return f, 4.4
    if k == "tip_title":
        def f(t):
            im = BG.copy(); d = chrome(im, day)
            V.text_in(d, (X, 720), "ONE THING TO DO", V.font("Inter-ExtraBold.otf", 50), AMBER, t, 0.05)
            fb, ls, z = fit(d, sc["title"], "InterDisplay-Black.otf", (120, 104, 92, 80), Wt, 4)
            lines_in(d, X, 800, ls, fb, INK, t, 0.2, size=z)
            return im
        return f, 2.4
    if k == "step":   # a text card when there's no clip for this step
        def f(t):
            im = BG.copy(); d = chrome(im, day)
            V.text_in(d, (X, 700), "%d OF %d" % (sc["i"] + 1, sc["n"]), V.font("Inter-ExtraBold.otf", 46), AMBER, t, 0.05)
            fb, ls, z = fit(d, sc["text"], "InterDisplay-Bold.otf" if (V.HERE / "fonts" / "InterDisplay-Bold.otf").exists() else "Inter-Bold.otf", (84, 74, 64, 56), Wt, 7)
            lines_in(d, X, 790, ls, fb, INK, t, 0.15, size=z)
            return im
        return f, 3.8
    if k == "end":
        def f(t):
            im = BG.copy(); d = ImageDraw.Draw(im)
            V.text_in(d, (W // 2, 700), "Check your ZIP code.", V.font("Inter-Bold.otf", 64), INK, t, 0.05, anchor="ma")
            V.text_in(d, (W // 2, 790), "Get an alert when", V.font("Inter-Bold.otf", 56), INK, t, 0.15, anchor="ma")
            V.text_in(d, (W // 2, 860), "the power goes out.", V.font("Inter-Bold.otf", 56), INK, t, 0.2, anchor="ma")
            V.text_in(d, (W // 2, 1000), "localsignals.org", V.font("InterDisplay-Black.otf", 110), INK, t, 0.35, anchor="ma")
            kk = V.ease((t - 0.6) / 0.4)
            d.rectangle([W // 2 - int(260 * kk), 1140, W // 2 + int(260 * kk), 1150], fill=AMBER)
            V.text_in(d, (W // 2, 1200), "Free · Maryland only · public data", V.font("Inter-SemiBold.otf", 40), SOFT, t, 0.7, anchor="ma")
            return im
        return f, 3.2
    raise ValueError(k)


BAR_H = 12   # (Dec 12, owner) a bar along the bottom that fills left to right as the Short plays - how much is left at a glance


def bar(im, frac):
    d = ImageDraw.Draw(im)
    d.rectangle([0, H - BAR_H, W, H], fill=(52, 78, 120))
    d.rectangle([0, H - BAR_H, int(W * max(0.0, min(1.0, frac))), H], fill=AMBER)
    return im


def render_drawn(fn, dur, out, off=0.0, total=0.0):
    n, tmp = int(round(dur * FPS)), str(out) + ".tmp.mp4"
    p = subprocess.Popen([V.ffmpeg(), "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", "%dx%d" % (W, H), "-r", str(FPS), "-i", "-"]
                         + ENC + [tmp], stdin=subprocess.PIPE)
    blank = Image.new("RGB", (W, H), BGC)
    for i in range(n):
        t = i / FPS
        a = min(1.0, t / 0.3, (dur - t) / 0.3)
        im = fn(t)
        im = im if a >= 1 else Image.blend(blank, im, max(0.0, a))
        if total:
            bar(im, (off + t) / total)
        p.stdin.write(im.tobytes())
    p.stdin.close()
    if p.wait() != 0:
        raise RuntimeError("ffmpeg failed on " + str(out))
    os.replace(tmp, out)


def render_clip(clip, sc, day, out, dur=3.6, off=0.0, total=0.0):
    """His clip filling the phone screen (a sideways clip sits on a blurred fill), the step as a big caption."""
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    g = Image.new("L", (1, 760)); g.putdata([int(200 * (y / 759) ** 1.4) for y in range(760)])
    ov.paste(Image.new("RGBA", (W, 760), (8, 20, 40, 255)), (0, H - 760), g.resize((W, 760)))
    tg = Image.new("L", (1, 260)); tg.putdata([int(150 * (1 - y / 259)) for y in range(260)])
    ov.paste(Image.new("RGBA", (W, 260), (8, 20, 40, 255)), (0, 0), tg.resize((W, 260)))
    d = ImageDraw.Draw(ov)
    d.rectangle([64, 96, 74, 146], fill=AMBER)
    d.text((94, 92), "LOCAL SIGNALS", font=V.font("Inter-Bold.otf", 40), fill=INK)
    kick = "ONE THING TO DO  ·  %d OF %d" % (sc["i"] + 1, sc["n"])
    fk = V.font("Inter-ExtraBold.otf", 34)
    d.rectangle([64, H - 560, 64 + d.textlength(kick, font=fk) + 40, H - 510], fill=AMBER)
    d.text((84, H - 554), kick, font=fk, fill=NAVY)
    fb, ls, z = fit(d, sc["text"], "Inter-Bold.otf", (64, 56, 50), W - 140, 5)
    for i, l in enumerate(ls):
        d.text((70, H - 480 + i * z * 1.15), l, font=fb, fill=INK)
    d.text((70, H - 110), "Filmed at home by Local Signals", font=V.font("Inter-Medium.otf", 30), fill=SOFT)
    ovp = str(out) + ".ov.png"; ov.save(ovp)
    length, upright = V.probe(clip)
    ss = max(0.0, min(length - dur, length * 0.3)) if length > dur else 0.0
    if upright:
        v = "[0:v]fps=30,scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920[v0]"
    else:
        v = ("[0:v]fps=30,split[a][b];[a]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=40:2,eq=brightness=-0.15[bg];"
             "[b]scale=1080:-2[fg];[bg][fg]overlay=0:(H-h)/2-180[v0]")
    v += (";[1:v]format=rgba[ov];[v0][ov]overlay=0:0:shortest=1,"
          "fade=in:st=0:d=0.25:color=0x14325f,fade=out:st=%.2f:d=0.25:color=0x14325f[vf]" % (dur - 0.25))
    if total:   # the progress bar: a dark track, and amber sliding in from the left with the time
        v += (";color=c=0x344e78:s=%dx%d:r=%d[tr];color=c=0xe5a000:s=%dx%d:r=%d[am];[vf][tr]overlay=0:H-%d:shortest=1[v1];"
              "[v1][am]overlay=x='-W+W*(%.3f+t)/%.3f':y=H-%d:shortest=1,format=yuv420p[v]" % (W, BAR_H, FPS, W, BAR_H, FPS, BAR_H, off, total, BAR_H))
    else:
        v += ";[vf]format=yuv420p[v]"
    tmp = str(out) + ".tmp.mp4"
    subprocess.run([V.ffmpeg(), "-y", "-loglevel", "error", "-ss", "%.2f" % ss, "-t", "%.2f" % dur, "-i", str(clip), "-loop", "1", "-t", "%.2f" % dur, "-i", ovp,
                    "-filter_complex", v, "-map", "[v]", "-an"] + ENC + [tmp], check=True)
    os.replace(tmp, out)
    os.remove(ovp)


def tip_clips(folder, tip, n, shots=None):
    """His clips for this tip: from the library (Accessible Folder/library, "<tip> <shot> ...", see weekly_video.library_clip), else
    <folder>/<tip id>/ files named 1..., 2.... folder: the Accessible Folder, or its tips folder."""
    if not folder or not tip:
        return [None] * n
    root = Path(folder).parent if Path(folder).name.lower() == "tips" else Path(folder)
    out = [V.library_clip(root, tip, (shots or [])[i]) if i < len(shots or []) else None for i in range(n)]
    d = root / "tips" / tip
    if d.is_dir():
        vids = {int(p.name[0]): p for p in d.iterdir() if p.suffix.lower() in V.VIDEO_EXT and p.name[:1].isdigit() and not p.name[1:2].isdigit()}
        out = [o or vids.get(i + 1) for i, o in enumerate(out)]
    return out


def clip_tip(d, tips_folder):
    """(Dec 13, owner: "the daily short didn't use any of our library media") on a quiet day (the data sends alt_tips), a tip with none
    of his clips gives way to the first seasonal tip he has filmed; a tip picked for today's weather (no alt_tips) always stays."""
    t, alts = d.get("tip"), d.get("alt_tips") or []
    if not t or not alts or not tips_folder:
        return d
    has = lambda x: any(c is not None for c in tip_clips(tips_folder, x.get("id"), len(x.get("shots") or []), x.get("shots") or []))
    if has(t):
        return d
    alt = next((x for x in alts if has(x)), None)
    return dict(d, tip=alt) if alt else d


def make(d, out, tips_folder=None, log=print):
    d = clip_tip(d, tips_folder)
    sc = plan(d)
    day = sc[0]["day"]
    steps = [x for x in sc if x["kind"] == "step"]
    clips = tip_clips(tips_folder, steps[0]["tip"] if steps else None, len(steps), [x.get("shot", "") for x in steps])
    work = Path(tempfile.mkdtemp(prefix="lsdaily_"))
    files = []
    # every scene's length first, so the bar knows the whole video's length and where each scene starts
    durs = [3.6 if (x["kind"] == "step" and clips[x["i"]] is not None) else scene_fn(x, day)[1] for x in sc]
    total, off = sum(durs), 0.0
    for i, x in enumerate(sc):
        f = work / ("%02d.mp4" % i)
        if x["kind"] == "step" and clips[x["i"]] is not None:
            render_clip(clips[x["i"]], x, day, f, off=off, total=total)
            log("  scene %d: step %d - your clip %s" % (i + 1, x["i"] + 1, clips[x["i"]].name))
        else:
            fn, dur = scene_fn(x, day)
            render_drawn(fn, dur, f, off=off, total=total)
            log("  scene %d: %s" % (i + 1, x["kind"]))
        files.append(f)
        off += durs[i]
    lst = work / "list.txt"
    lst.write_text("".join("file '%s'\n" % str(f).replace("\\", "/") for f in files), encoding="utf-8")
    vid = work / "video.mp4"
    subprocess.run([V.ffmpeg(), "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(lst), "-c", "copy", str(vid)], check=True)
    secs = sum(V.probe(f)[0] for f in files)
    V.pad(secs, work / "pad.wav")
    tmp = str(out) + ".tmp.mp4"
    subprocess.run([V.ffmpeg(), "-y", "-loglevel", "error", "-i", str(vid), "-i", str(work / "pad.wav"), "-map", "0:v", "-map", "1:a", "-c:v", "copy",
                    "-c:a", "aac", "-b:a", "128k", "-shortest", "-movflags", "+faststart", tmp], check=True)
    os.replace(tmp, out)
    shutil.rmtree(work, ignore_errors=True)
    title, desc = title_and_description(d, sc)
    return {"out": str(out), "seconds": round(secs, 1), "scenes": len(sc), "clips": [c.name for c in clips if c], "steps": len(steps),
            "tip": steps[0]["tip"] if steps else "", "day": d.get("day"), "title": title, "description": desc}


if __name__ == "__main__":
    data = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    print(json.dumps(make(data, sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else None)))
