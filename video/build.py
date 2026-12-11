"""Local Signals Weekly pilot - Dec 5-11, 2026. Captioned news-style video from Local Signals data; no voice.
Scenes are drawn with Pillow (text) and CairoSVG (the county map), piped as raw frames into one ffmpeg encode per scene.
python build.py [frames]  -> 'frames' writes a few full-size stills to look at instead of rendering."""
import io, json, math, os, re, subprocess, sys
from PIL import Image, ImageDraw, ImageFont
import cairosvg

W, H, FPS = 1920, 1080, 30
F = "/usr/share/fonts/opentype/inter/"
def font(name, size): return ImageFont.truetype(F + name, size)
NAVY, NAVY2, INK = (15, 39, 77), (26, 68, 128), (255, 255, 255)
AMBER, SOFT, LINE = (229, 160, 0), (190, 208, 232), (58, 92, 140)
OUT = "scenes"; os.makedirs(OUT, exist_ok=True)

# ---- the background, drawn once: a navy gradient with a faint grid, the show bug and the dates
def background():
    im = Image.new("RGB", (W, H), NAVY)
    px = im.load()
    for y in range(H):
        t = y / H
        c = tuple(int(NAVY[i] * (1 - t) + NAVY2[i] * t) for i in range(3))
        for x in range(0, W):
            px[x, y] = c
    d = ImageDraw.Draw(im)
    for x in range(0, W, 120):
        d.line([(x, 0), (x, H)], fill=(255, 255, 255, 0) if False else (30, 58, 100), width=1)
    for y in range(0, H, 120):
        d.line([(0, y), (W, y)], fill=(30, 58, 100), width=1)
    return im
BG = background()
def chrome(im, bug=True):
    d = ImageDraw.Draw(im)
    if bug:
        d.rectangle([60, 52, 68, 92], fill=AMBER)
        d.text((86, 50), "LOCAL SIGNALS WEEKLY", font=font("Inter-Bold.otf", 30), fill=INK)
        d.text((W - 60, 50), "MARYLAND  ·  DEC 5–11, 2026", font=font("Inter-SemiBold.otf", 26), fill=SOFT, anchor="ra")
    return d

def ease(t): t = max(0.0, min(1.0, t)); return 1 - (1 - t) ** 3
def fade_alpha(t, dur, fin=0.35, fout=0.35):
    return min(1.0, t / fin if fin else 1, (dur - t) / fout if fout else 1)

def text_in(d, xy, s, f, fill, t, t0, dy=24, anchor="la"):
    """Text that rises and fades in from t0 (0.45 s)."""
    k = ease((t - t0) / 0.45)
    if k <= 0: return
    col = tuple(int(BGC[i] * (1 - k) + fill[i] * k) for i in range(3))
    d.text((xy[0], xy[1] + (1 - k) * dy), s, font=f, fill=col, anchor=anchor)
BGC = (20, 50, 95)   # the background's middle colour, for fading text in

def source(d, s, t):
    text_in(d, (96, 958), "Source: " + s, font("Inter-Medium.otf", 26), SOFT, t, 0.6, dy=0)

def lower_third(im, kicker, line, t, t0=0.5):
    """The news bar: an amber kicker tab and a white headline on navy, low on the screen (above where YouTube puts captions)."""
    k = ease((t - t0) / 0.5)
    if k <= 0: return
    d = ImageDraw.Draw(im)
    wbar = int(1728 * k)
    d.rectangle([96, 800, 96 + wbar, 900], fill=(10, 28, 58))
    fk = font("Inter-ExtraBold.otf", 26)
    kw = d.textlength(kicker, font=fk) + 40
    d.rectangle([96, 760, 96 + min(kw, wbar), 800], fill=AMBER)
    if k > 0.6:
        d.text((116, 767), kicker, font=fk, fill=NAVY)
        text_in(d, (126, 826), line, font("Inter-Bold.otf", 46), INK, t, t0 + 0.3, dy=10)

def bigstat(d, t, kicker, number, unit, line2, line3, src, count=None):
    text_in(d, (96, 190), kicker, font("Inter-ExtraBold.otf", 34), AMBER, t, 0.15)
    val = number
    if count is not None:   # count up over 1.1 s
        n = int(round(count * ease((t - 0.3) / 1.1)))
        val = "{:,}".format(n)
    text_in(d, (90, 250), val, font("InterDisplay-Black.otf", 250), INK, t, 0.3, dy=30)
    if unit:
        f = font("InterDisplay-Black.otf", 250); wnum = d.textlength(number, font=f)
        text_in(d, (110 + wnum, 400), unit, font("InterDisplay-Bold.otf", 80), INK, t, 0.5)
    text_in(d, (96, 560), line2, font("Inter-Bold.otf", 52), INK, t, 0.7)
    if line3: text_in(d, (96, 636), line3, font("Inter-Medium.otf", 40), SOFT, t, 0.95)
    source(d, src, t)

# ---- the county map in frost colours, drawn once with CairoSVG
mdmap = open("/mnt/user-data/uploads/localsig/src/mdmap.js", encoding="utf-8").read()
PATHS = json.loads(re.search(r"MD_PATHS = (\{.*?\});", mdmap, re.S).group(1))
LOWS = {"allegany": 27, "anne-arundel": 31, "baltimore-city": 33, "baltimore-county": 32, "calvert": 31, "caroline": 30, "carroll": 29, "cecil": 33,
        "charles": 28, "dorchester": 33, "frederick": 28, "garrett": 24, "harford": 31, "howard": 30, "kent": 31, "montgomery": 30, "prince-georges": 31,
        "queen-annes": 33, "somerset": 36, "st-marys": 30, "talbot": 33, "washington": 27, "wicomico": 29, "worcester": 30}   # /api/layers, Dec 11
STEPS = [(28, "#3f1d6b", "Hard freeze, 28°F or below"), (32, "#6b46a3", "Freeze, 29 to 32°F"), (36, "#b39ddb", "Frost possible, 33 to 36°F"), (999, "#f1edf7", "No frost")]
def frost_col(v): return next(c for lim, c, _ in STEPS if v <= lim)
def map_png(width):
    paths = "".join('<path d="%s" fill="%s" stroke="#0f274d" stroke-width="1.4" stroke-linejoin="round"/>' % (d, frost_col(LOWS[s])) for s, d in PATHS.items())
    svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 380" width="%d" height="%d">%s</svg>' % (width, int(width * 380 / 720), paths)
    return Image.open(io.BytesIO(cairosvg.svg2png(bytestring=svg.encode()))).convert("RGBA")
MAP = map_png(1100)
hard = sum(1 for v in LOWS.values() if v <= 28); frz = sum(1 for v in LOWS.values() if 28 < v <= 32)

# ---- scenes: (name, seconds, draw(t) -> Image)
def s_intro(t):
    im = BG.copy(); d = chrome(im, bug=False)
    k = ease((t - 0.2) / 0.8)
    d.rectangle([W // 2 - int(260 * k), 610, W // 2 + int(260 * k), 618], fill=AMBER)
    text_in(d, (W // 2, 430), "LOCAL SIGNALS WEEKLY", font("InterDisplay-Black.otf", 110), INK, t, 0.1, anchor="ma")
    text_in(d, (W // 2, 650), "Maryland power outages  ·  December 5–11, 2026", font("Inter-SemiBold.otf", 46), SOFT, t, 0.5, anchor="ma")
    return im

def s_outages(t):
    im = BG.copy(); d = chrome(im)
    bigstat(d, t, "THIS WEEK IN MARYLAND", "210", "", "significant power outages", "Up from 148 the week before.", "State of Maryland outage data, via Local Signals", count=210)
    # two bars: last week vs this week
    k = ease((t - 0.9) / 0.9)
    for i, (lab, v, col) in enumerate((("Week before", 148, (120, 146, 186)), ("This week", 210, AMBER))):
        y = 300 + i * 150
        d.text((1180, y - 46), lab, font=font("Inter-SemiBold.otf", 32), fill=SOFT)
        d.rectangle([1180, y, 1180 + int(560 * v / 210 * k), y + 64], fill=col)
        if k > 0.3: d.text((1190 + int(560 * v / 210 * k), y + 8), str(v), font=font("Inter-Bold.otf", 40), fill=INK)
    return im

def s_peak(t):
    im = BG.copy(); d = chrome(im)
    bigstat(d, t, "THE WORST MOMENT", "5,200", "", "homes and businesses out at once", "Monday, Dec. 7, around 11:30 a.m.", "State of Maryland outage data", count=5200)
    return im

def s_longest(t):
    im = BG.copy(); d = chrome(im)
    bigstat(d, t, "THE LONGEST OUTAGE", "53", "hours", "Raspeburg, Baltimore City", "ZIP code 21206", "State of Maryland outage data")
    return im

def s_water(t):
    im = BG.copy(); d = chrome(im)
    bigstat(d, t, "WATER", "23", "", "water main breaks reported", "Up from 13 the week before. Montgomery and Prince George's.", "WSSC Water's public map", count=23)
    return im

def s_frost(t):
    im = BG.copy(); d = chrome(im)
    k = ease((t - 0.2) / 0.8)
    m = MAP.copy(); m.putalpha(m.getchannel("A").point(lambda a: int(a * k)))
    scale = 1.0 + 0.03 * (t / 8.0)   # a slow push in
    mw = int(MAP.width * scale); m = m.resize((mw, int(MAP.height * scale)), Image.BILINEAR)
    im.paste(m, (W - mw - 60, 150), m)
    for i, (_, col, lab) in enumerate(STEPS):
        y = 170 + i * 52
        d.rectangle([96, y, 128, y + 32], fill=col, outline=(15, 39, 77))
        text_in(d, (146, y - 2), lab, font("Inter-Medium.otf", 30), INK, t, 0.6 + i * 0.12, dy=0)
    text_in(d, (96, 420), "Garrett County", font("Inter-SemiBold.otf", 38), SOFT, t, 1.2)
    text_in(d, (96, 466), "low near 24°F", font("InterDisplay-Black.otf", 72), INK, t, 1.4)
    lower_third(im, "FRIDAY NIGHT", "Hard freeze in %d Maryland counties, a freeze in %d more." % (hard, frz), t, 1.6)
    source(ImageDraw.Draw(im), "National Weather Service forecast lows", t)
    return im

STEPS_TODO = [("Let faucets on outside walls drip.", "faucet dripping"), ("Open the cabinet doors under the sinks.", "opening a sink cabinet"),
              ("Disconnect and drain garden hoses.", "unscrewing a hose from the spigot"), ("Know where your main water shut-off is.", "the main shut-off valve")]
def s_todo(t):
    im = BG.copy(); d = chrome(im)
    text_in(d, (96, 170), "ONE THING TO DO", font("Inter-ExtraBold.otf", 34), AMBER, t, 0.1)
    text_in(d, (96, 220), "Before a hard freeze", font("InterDisplay-Black.otf", 96), INK, t, 0.25)
    for i, (s, clip) in enumerate(STEPS_TODO):
        t0 = 1.0 + i * 2.6
        y = 400 + i * 120
        k = ease((t - t0) / 0.45)
        if k <= 0: continue
        d.ellipse([96, y, 160, y + 64], fill=AMBER if (t - t0) < 2.6 or i == 3 else (120, 146, 186))
        d.text((128, y + 32), str(i + 1), font=font("Inter-Black.otf", 38), fill=NAVY, anchor="mm")
        text_in(d, (190, y + 6), s, font("Inter-Bold.otf", 50), INK, t, t0, dy=12)
    # where the owner's own clip goes: the current step's shot
    i = min(3, max(0, int((t - 1.0) // 2.6)))
    if t > 1.0:
        x0, y0, x1, y1 = 1290, 380, 1824, 680
        for x in range(x0, x1, 28): d.line([(x, y0), (min(x + 14, x1), y0)], fill=SOFT, width=3); d.line([(x, y1), (min(x + 14, x1), y1)], fill=SOFT, width=3)
        for y in range(y0, y1, 28): d.line([(x0, y), (x0, min(y + 14, y1))], fill=SOFT, width=3); d.line([(x1, y), (x1, min(y + 14, y1))], fill=SOFT, width=3)
        d.text(((x0 + x1) // 2, y0 + 110), "YOUR CLIP", font=font("Inter-ExtraBold.otf", 34), fill=AMBER, anchor="mm")
        d.text(((x0 + x1) // 2, y0 + 165), STEPS_TODO[i][1], font=font("Inter-Medium.otf", 30), fill=INK, anchor="mm")
    source(d, "Red Cross and WSSC Water freeze tips", t)
    return im

def s_todo_title(t):
    im = BG.copy(); d = chrome(im)
    text_in(d, (96, 380), "ONE THING TO DO", font("Inter-ExtraBold.otf", 40), AMBER, t, 0.1)
    text_in(d, (96, 440), "Before a hard freeze", font("InterDisplay-Black.otf", 120), INK, t, 0.25)
    text_in(d, (96, 600), "Four steps that keep pipes from freezing.", font("Inter-SemiBold.otf", 48), SOFT, t, 0.5)
    return im

def s_good(t):
    im = BG.copy(); d = chrome(im)
    text_in(d, (W // 2, 330), "ONE GOOD THING", font("Inter-ExtraBold.otf", 34), AMBER, t, 0.1, anchor="ma")
    text_in(d, (W // 2, 420), "Thank you to the line crews and water crews", font("InterDisplay-Bold.otf", 68), INK, t, 0.35, anchor="ma")
    text_in(d, (W // 2, 510), "who worked through the nights.", font("InterDisplay-Bold.otf", 68), INK, t, 0.6, anchor="ma")
    return im

def s_end(t):
    im = BG.copy(); d = chrome(im, bug=False)
    text_in(d, (W // 2, 300), "Check your ZIP code.", font("InterDisplay-Bold.otf", 64), INK, t, 0.1, anchor="ma")
    text_in(d, (W // 2, 390), "Get an alert when the power goes out.", font("InterDisplay-Bold.otf", 64), INK, t, 0.35, anchor="ma")
    text_in(d, (W // 2, 560), "localsignals.org", font("InterDisplay-Black.otf", 130), INK, t, 0.7, anchor="ma")
    k = ease((t - 1.1) / 0.6)
    d.rectangle([W // 2 - int(330 * k), 730, W // 2 + int(330 * k), 738], fill=AMBER)
    text_in(d, (W // 2, 800), "Free · Maryland only · public data", font("Inter-SemiBold.otf", 36), SOFT, t, 1.3, anchor="ma")
    return im

SCENES = [("01_intro", 4.0, s_intro), ("02_outages", 5.0, s_outages), ("03_peak", 4.5, s_peak), ("04_longest", 4.5, s_longest),
          ("05_water", 5.0, s_water), ("06_frost", 8.0, s_frost), ("07a_todo_title", 2.6, s_todo_title), ("08_good", 4.5, s_good), ("09_end", 6.0, s_end)]

def fade(im, a):
    if a >= 1: return im
    return Image.blend(Image.new("RGB", (W, H), BGC), im, max(0.0, a))

def render(name, dur, fn):
    n = int(round(dur * FPS)); tmp = "%s/%s.tmp.mp4" % (OUT, name)
    p = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", "%dx%d" % (W, H), "-r", str(FPS), "-i", "-",
                          "-c:v", "libx264", "-crf", "18", "-preset", "veryfast", "-pix_fmt", "yuv420p", tmp], stdin=subprocess.PIPE)
    for i in range(n):
        t = i / FPS
        p.stdin.write(fade(fn(t), fade_alpha(t, dur)).tobytes())
    p.stdin.close()
    if p.wait() == 0: os.replace(tmp, "%s/%s.mp4" % (OUT, name))

if __name__ == "__main__":
    if sys.argv[1:] == ["frames"]:
        for name, dur, fn in SCENES:
            fn(dur * 0.7).save("still_%s.png" % name)
    else:
        only = sys.argv[1:]
        for name, dur, fn in SCENES:
            if not only or name in only:
                render(name, dur, fn); print("rendered", name, flush=True)
