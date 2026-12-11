"""A soft ambient pad made from sine tones (no samples, so no license question): four slow chords, crossfaded, gently filtered."""
import numpy as np, wave, sys
SR, DUR = 48000, float(sys.argv[1])
t = np.arange(int(SR * DUR)) / SR
def hz(n): return 440 * 2 ** ((n - 69) / 12)
CH = [[48, 55, 59, 62, 64], [45, 52, 55, 60, 64], [41, 48, 52, 57, 60], [43, 50, 55, 59, 62]]   # Cmaj9, Am(add9), Fmaj7, G
seg = 6.75
out = np.zeros_like(t)
for i in range(int(DUR / seg) + 2):
    notes = CH[i % 4]
    start = i * seg - 1.5
    env = np.clip((t - start) / 2.5, 0, 1) * np.clip((start + seg + 3.0 - t) / 2.5, 0, 1)   # 2.5 s swells, overlapping
    env = np.sin(env * np.pi / 2) ** 2
    if not env.any(): continue
    for k, n in enumerate(notes):
        f = hz(n)
        for det in (-0.12, 0.12):   # two slightly detuned voices make it shimmer
            ph = 2 * np.pi * (f + det) * t
            out += env * (np.sin(ph) + 0.18 * np.sin(2 * ph) + 0.06 * np.sin(3 * ph)) * (0.9 if k else 1.1)
# a slow, quiet low note under it
out += 0.35 * np.sin(2 * np.pi * hz(36) * t) * (0.6 + 0.4 * np.sin(2 * np.pi * t / 13.5))
# one-pole low-pass (soft), then fades and level
a = np.exp(-2 * np.pi * 1800 / SR)
y = np.empty_like(out); acc = 0.0
for i in range(0, len(out), 4096):   # vectorised in blocks via lfilter-like scan
    blk = out[i:i + 4096]
    for j in range(len(blk)):
        acc = (1 - a) * blk[j] + a * acc
        y[i + j] = acc
fade = np.minimum(1, np.minimum(t / 2.0, (DUR - t) / 3.0))
y *= fade
y = y / np.max(np.abs(y)) * 0.22   # quiet: about -13 dBFS peaks
st = np.stack([y, y], 1)
pcm = (st * 32767).astype(np.int16)
with wave.open("pad.wav", "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print("pad.wav", DUR)
