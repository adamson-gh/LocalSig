"""The 'one thing to do' steps as full-screen clips of the owner's own footage, each with the news lower third.
Same size, rate and encoder settings as the drawn scenes, so the files join with -c copy."""
import subprocess, os
from PIL import Image, ImageDraw
import build as B
SRC = "/mnt/user-data/uploads/Movies/Accessible Folder/"
STEPS = [  # (file, start s, seconds, step text, portrait?)
    ("IMG_2558.MOV", 3.0, 3.8, "Let faucets on outside walls drip.", False),
    ("IMG_2560.MOV", 12.3, 3.8, "Open the cabinet doors under the sinks.", False),
    ("IMG_2564.mov", 1.6, 3.8, "Turn off and drain the outside spigot.", True),
    ("IMG_2563.mov", 4.0, 3.8, "Know where your main water shut-off is.", "valve"),   # framed on the blue shut-off (owner), the wall photos left out
]
RING = (704, 149)   # the blue main shut-off in the step-4 frame (crop 1800x1012 at 660,0 of the 3000x1688 clip, scaled to 1920x1080)
def overlay(i, text, ring=None):
    """A transparent 1920x1080 PNG: a soft dark gradient at the bottom, the bug, and the lower third."""
    im = Image.new("RGBA", (B.W, B.H), (0, 0, 0, 0))
    g = Image.new("L", (1, 420)); g.putdata([int(170 * (y / 419) ** 1.6) for y in range(420)])
    im.paste(Image.new("RGBA", (B.W, 420), (8, 20, 40, 255)), (0, B.H - 420), g.resize((B.W, 420)))
    top = Image.new("L", (1, 160)); top.putdata([int(120 * (1 - y / 159)) for y in range(160)])
    im.paste(Image.new("RGBA", (B.W, 160), (8, 20, 40, 255)), (0, 0), top.resize((B.W, 160)))
    d = ImageDraw.Draw(im)
    d.rectangle([60, 52, 68, 92], fill=B.AMBER)
    d.text((86, 50), "LOCAL SIGNALS WEEKLY", font=B.font("Inter-Bold.otf", 30), fill=B.INK)
    fk = B.font("Inter-ExtraBold.otf", 26); kick = "BEFORE A HARD FREEZE  ·  %d OF 4" % (i + 1)
    kw = d.textlength(kick, font=fk) + 40
    d.rectangle([96, 760, 96 + kw, 800], fill=B.AMBER); d.text((116, 767), kick, font=fk, fill=B.NAVY)
    d.rectangle([96, 800, 1824, 900], fill=(10, 28, 58, 235))
    d.text((126, 826), text, font=B.font("Inter-Bold.otf", 46), fill=B.INK)
    d.text((96, 958), "Filmed at home by Local Signals", font=B.font("Inter-Medium.otf", 26), fill=B.SOFT)
    if ring:   # an amber ring and tag on the valve
        x, y = ring
        d.ellipse([x - 78, y - 78, x + 78, y + 78], outline=B.AMBER, width=8)
        ft = B.font("Inter-ExtraBold.otf", 30); tw = d.textlength("MAIN SHUT-OFF", font=ft)
        d.rectangle([x + 96, y - 24, x + 96 + tw + 28, y + 26], fill=B.AMBER); d.text((x + 110, y - 18), "MAIN SHUT-OFF", font=ft, fill=B.NAVY)
    p = "scenes/ov_%d.png" % i; im.save(p); return p

def render(i, f, ss, dur, text, portrait):
    ov = overlay(i, text, RING if portrait == "valve" else None); out = "scenes/07%s_step%d.mp4" % ("bcde"[i], i + 1); tmp = out + ".tmp.mp4"
    if portrait == "valve":   # held still (no push) so the ring stays on the valve
        v = "[0:v]fps=30,crop=1800:1012:660:0,scale=1920:1080[v0]"
    elif portrait is True:   # a blurred, darker fill behind the upright clip
        v = ("[0:v]fps=30,split[a][b];[a]scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,boxblur=40:2,eq=brightness=-0.12[bg];"
             "[b]scale=-2:1080[fg];[bg][fg]overlay=(W-w)/2:0[v0]")
    else:          # fill the frame, with a slow 4% push in
        pre = ""
        v = ("[0:v]fps=30,scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080," + pre +
             "scale=w='trunc(1920*(1+0.04*t/%s)/2)*2':h=-2:eval=frame,crop=1920:1080:(iw-1920)/2:(ih-1080)/2[v0]" % dur)
    v += (";[1:v]format=rgba,fade=in:st=0.25:d=0.35:alpha=1[ov];[v0][ov]overlay=0:0:shortest=1,format=yuv420p,"
          "fade=in:st=0:d=0.25:color=0x14325f,fade=out:st=%.2f:d=0.25:color=0x14325f[v]" % (dur - 0.25))
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-ss", str(ss), "-t", str(dur), "-i", SRC + f, "-loop", "1", "-framerate", "30", "-t", str(dur), "-i", ov,
           "-filter_complex", v, "-map", "[v]", "-an", "-r", "30", "-c:v", "libx264", "-crf", "18", "-preset", "veryfast", "-pix_fmt", "yuv420p", tmp]
    if subprocess.run(cmd).returncode == 0: os.replace(tmp, out); print("rendered", out, flush=True)

if __name__ == "__main__":
    for i, s in enumerate(STEPS): render(i, *s)
