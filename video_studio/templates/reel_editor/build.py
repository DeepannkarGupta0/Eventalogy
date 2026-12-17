#!/usr/bin/env python3
"""07dec edit build: audio (VO clean + music + sfx) and video (grade, cuts, captions).

Usage:  uv run --python 3.12 --with numpy python build.py audio|video|all
"""
import json
import math
import re
import shutil
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np

PROJ = Path(__file__).resolve().parent
ROOT = PROJ.parents[1]
SRC = ROOT / "Stock Videos" / "07dec"
TMP = PROJ / "tmp"
OUT = ROOT / "Exported Videos"
REELS = OUT / "reels"
SR = 48000

FONT_DIR = PROJ / "fonts"
MUSIC_FILE = ROOT / "assets" / "music" / "calm-piano-leberch.mp3"
MUSIC_START = 20.0

FFMPEG = "ffmpeg"
FFPROBE = "ffprobe"

SOURCES = {
    "191540": "video_20261208_191540.mp4",
    "191623": "video_20261208_191623.mp4",
    "191653": "video_20261208_191653.mp4",
    "192543": "video_20261208_192543.mp4",
    "192616": "video_20261208_192616.mp4",
    "192856": "video_20261208_192856.mp4",
    "193030": "video_20261208_193030.mp4",
    "vo": "20261208_192238.m4a",
}

STILLS = {}

TOTAL = 36.57
END_CARD_AT = 35.37

# (start, src, t_in, dur, zoom, cx, cy, vx)
SHOTS = [
    # HOOK: two desk shots, then his face at 3.7s
    (0.00, "191540", 0.80, 1.84, 1.00, 0.50, 0.50, 0.50),
    (1.84, "191653", 0.00, 1.90, 1.00, 0.50, 0.50, 0.50),
    # TURN: one take, straight
    (3.74, "192543", 0.79, 7.96, 1.00, 0.50, 0.50, 0.50),
    # HONEST: straight take
    (11.70, "192616", 0.00, 6.80, 1.00, 0.50, 0.50, 0.50),
    # PIVOT: straight take, starts 0.2 s early so lips stay locked
    (18.50, "192856", 1.35, 10.57, 1.00, 0.50, 0.50, 0.50),
    # LAND: straight take, walks out on "chalo"
    (29.07, "193030", 0.50, 6.30, 1.00, 0.50, 0.50, 0.50),
]

# (src, t_in, t_out, target_start)
VOS = [
    ("vo", 0.91, 4.55, 0.00),
    ("192543", 0.79, 8.73, 3.74),
    ("192616", 0.00, 6.80, 11.70),
    ("192856", 1.35, 11.92, 18.50),
    ("193030", 0.50, 5.98, 29.07),
]

AUDIO_CHAIN = (
    "adeclip,"
    "highpass=f=90,"
    "lowpass=f=12000,"
    "afftdn=nr=12:nf=-40:tn=1,"
    "equalizer=f=260:t=q:w=1.2:g=-2.5,"
    "equalizer=f=3300:t=q:w=1.1:g=2.2,"
    "equalizer=f=7000:t=q:w=1.4:g=1.2,"
    "deesser=i=0.35,"
    "acompressor=threshold=0.09:ratio=2.5:attack=10:release=200:makeup=1.5,"
    "loudnorm=I=-18:TP=-3:LRA=9"
)

GRADE = (
    "hue=s=0.94,"
    "eq=contrast=1.07:saturation=1.0:gamma=0.99,"
    "curves=all='0/0.012 0.25/0.23 0.5/0.52 0.75/0.785 1/0.98',"
    "colorbalance=rs=-0.01:gs=0.002:bs=0.015:rm=0.015:gm=0:bm=-0.008:rh=0.025:gh=0.006:bh=-0.02,"
    "vibrance=intensity=0.18,"
    "unsharp=luma_msize_x=5:luma_msize_y=5:luma_amount=0.45:chroma_msize_x=3:chroma_msize_y=3:chroma_amount=0,"
    "vignette=PI/6"
)

GOLD = r"{\c&H00D7FF&}"
WHITE = r"{\c&HFFFFFF&}"


def run(args, cwd=None, quiet=True):
    res = subprocess.run([str(a) for a in args], cwd=str(cwd) if cwd else None,
                         capture_output=True, text=True, errors="replace")
    if res.returncode != 0:
        print(res.stderr[-4000:])
        raise SystemExit(f"ffmpeg failed: {' '.join(str(a) for a in args)}")
    if not quiet and res.stderr.strip():
        print(res.stderr[-1000:])
    return res


def measure(path):
    res = subprocess.run(
        [FFMPEG, "-hide_banner", "-nostats", "-i", str(path),
         "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json",
         "-f", "null", "NUL"],
        capture_output=True, text=True, errors="replace",
    )
    m = re.search(r'\{\s*"input_i".*?\}', res.stderr, re.S)
    if not m:
        raise SystemExit(f"loudness measure failed for {path}")
    d = json.loads(m.group(0))
    return float(d["input_i"]), float(d["input_tp"])


def read_wav(path):
    with wave.open(str(path), "rb") as w:
        ch = w.getnchannels()
        sr = w.getframerate()
        n = w.getnframes()
        raw = np.frombuffer(w.readframes(n), dtype=np.int16).astype(np.float32) / 32768.0
    if ch > 1:
        raw = raw.reshape(-1, ch)
    else:
        raw = raw.reshape(-1, 1)
    if sr != SR:
        raise SystemExit(f"{path}: expected {SR} Hz, got {sr}")
    return raw


def write_wav(path, data):
    data = np.clip(data, -1.0, 1.0)
    pcm = (data * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(data.shape[1])
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


EQ_BANDS = [(80, 200, 120), (200, 400, 300), (400, 800, 600), (800, 1600, 1200),
            (1600, 3200, 2400), (3200, 6400, 4800), (6400, 10000, 8000)]
EQ_TARGET = [2.0, 1.0, 0.0, -3.0, -5.0, -10.0, -18.0]


def match_eq(x):
    """Pull each take toward the same speech balance so cuts do not change tone."""
    mono = x.mean(axis=1)
    hop = int(0.02 * SR)
    m = len(mono) // hop
    if m < 10:
        return x
    rms = np.sqrt(np.mean(mono[: m * hop].reshape(m, hop) ** 2, axis=1))
    keep = np.where(rms > np.percentile(rms, 60))[0]
    sel = np.concatenate([mono[j * hop:(j + 1) * hop] for j in keep])
    X = np.abs(np.fft.rfft(sel * np.hanning(len(sel))))
    f = np.fft.rfftfreq(len(sel), 1 / SR)
    vals = []
    for lo, hi, _ in EQ_BANDS:
        mask = (f >= lo) & (f < hi)
        vals.append(20 * np.log10(X[mask].mean() + 1e-12))
    vals = np.array(vals)
    gains = np.clip(np.array(EQ_TARGET) - (vals - vals[2]), -12.0, 4.0)
    centers = np.array([b[2] for b in EQ_BANDS], dtype=float)
    F = np.fft.rfftfreq(len(x), 1 / SR)
    curve = np.interp(np.log10(np.maximum(F, 20.0)), np.log10(centers), gains)
    G = 10 ** (curve / 20.0)
    Y = np.fft.irfft(np.fft.rfft(x, axis=0) * G[:, None], n=len(x), axis=0)
    return Y.astype(np.float32)


# ---------------------------------------------------------------- audio

def extract_vo():
    TMP.mkdir(parents=True, exist_ok=True)
    segs = []
    for i, (src, tin, tout, at) in enumerate(VOS):
        dest = TMP / f"vo_{i}.wav"
        run([FFMPEG, "-y", "-v", "error", "-i", SRC / SOURCES[src],
             "-af", f"atrim=start={tin}:end={tout},asetpts=PTS-STARTPTS,{AUDIO_CHAIN}",
             "-ar", SR, "-ac", "2", "-c:a", "pcm_s16le", dest])
        x = match_eq(read_wav(dest))
        write_wav(dest, x)
        mi, mtp = measure(dest)
        gdb = min(-18.0 - mi, -3.0 - mtp)
        x *= 10 ** (gdb / 20.0)
        write_wav(dest, x)
        segs.append((dest, at))
    return segs


def make_music(n):
    t_all = np.arange(n) / SR
    out = np.zeros((n, 2), np.float32)

    # A minor pad: Am - F - C - G, 4 s each, 1.2 s overlap
    chords = [
        [110.00, 130.81, 164.81, 220.00],
        [87.31, 110.00, 130.81, 174.61],
        [130.81, 164.81, 196.00, 261.63],
        [98.00, 123.47, 146.83, 196.00],
    ]
    seg = 4.0
    count = int(math.ceil(TOTAL / seg)) + 1
    rng = np.random.default_rng(7)

    for i in range(count):
        chord = chords[i % 4]
        start = i * seg
        dur = seg + 1.4
        if start >= TOTAL:
            break
        a = int(start * SR)
        b = min(n, int((start + dur) * SR))
        if b <= a:
            continue
        tt = np.arange(b - a) / SR
        env = np.minimum(1.0, tt / 1.1) * np.minimum(1.0, (dur - tt) / 1.4)
        env = np.clip(env, 0, 1) ** 1.4
        for j, f in enumerate(chord):
            amp = 0.75 if j == 0 else 0.5
            det = 1.0 + (0.0011 if j % 2 == 0 else -0.0011)
            base = np.sin(2 * np.pi * f * tt)
            harm = (0.18 * np.sin(2 * np.pi * f * 2 * tt)
                    + 0.09 * np.sin(2 * np.pi * f * 3 * tt)
                    + 0.04 * np.sin(2 * np.pi * f * 4 * tt))
            air = 0.03 * np.sin(2 * np.pi * f * 2 * 1.003 * tt)
            left = (base + harm + air) * amp * env
            right = (np.sin(2 * np.pi * f * det * tt) + harm + air) * amp * env
            out[a:b, 0] += left * 0.085
            out[a:b, 1] += right * 0.085
        # low root, kept subtle so it does not turn into rumble
        root = chord[0] / 2
        sub = 0.12 * np.sin(2 * np.pi * root * tt) * env
        out[a:b, 0] += sub * 0.06
        out[a:b, 1] += sub * 0.06

    # sparse plucks
    pluck_times = np.arange(1.2, TOTAL - 1.0, 1.9)
    for k, pt in enumerate(pluck_times):
        chord = chords[int(pt // seg) % 4]
        f = chord[(k * 2) % len(chord)] * 2
        a = int(pt * SR)
        dur = 1.5
        b = min(n, int((pt + dur) * SR))
        tt = np.arange(b - a) / SR
        env = np.exp(-tt / 0.45)
        sig = (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(2 * np.pi * f * 2.01 * tt)) * env
        pan = 0.5 + 0.25 * math.sin(k * 1.7)
        out[a:b, 0] += sig * 0.018 * (1 - pan)
        out[a:b, 1] += sig * 0.018 * pan

    # gentle lowpass / highpass via fft
    def shelf(x, lo, hi):
        X = np.fft.rfft(x)
        f = np.fft.rfftfreq(len(x), 1 / SR)
        gain = np.clip((f - lo) / (lo * 0.5 + 1e-9), 0, 1) * np.clip((hi - f) / (hi * 0.5), 0, 1)
        return np.fft.irfft(X * gain, len(x)).astype(np.float32)

    out[:, 0] = shelf(out[:, 0], 60, 5000)
    out[:, 1] = shelf(out[:, 1], 60, 5000)

    # simple stereo reverb
    ir_len = int(1.7 * SR)
    ir_t = np.arange(ir_len) / SR
    noise = rng.standard_normal(ir_len).astype(np.float32)
    ir = noise * np.exp(-ir_t / 0.55)
    ir /= np.sqrt(np.sum(ir ** 2))
    ir2 = np.roll(ir, 211)
    for c in (0, 1):
        x = out[:, c].astype(np.float64)
        nfft = 1 << int(math.ceil(math.log2(len(x) + ir_len)))
        X = np.fft.rfft(x, nfft)
        H = np.fft.rfft(ir if c == 0 else ir2, nfft)
        wet = np.fft.irfft(X * H, nfft)[:len(x)]
        out[:, c] = (x * 0.72 + wet * 0.30).astype(np.float32)

    # slow fade in/out and headroom
    fade = 1.5
    nf = int(fade * SR)
    out[:nf] *= np.linspace(0, 1, nf)[:, None]
    out[-nf:] *= np.linspace(1, 0, nf)[:, None]
    peak = float(np.max(np.abs(out)))
    if peak > 0:
        out *= 0.5 / peak
    return out


def make_sfx(n):
    out = np.zeros((n, 2), np.float32)
    rng = np.random.default_rng(11)

    def add(sig, at, gain=1.0, pan=0.5):
        a = int(at * SR)
        b = min(n, a + len(sig))
        if b <= a:
            return
        s = sig[: b - a]
        out[a:b, 0] += s * gain * (1 - pan) * 2
        out[a:b, 1] += s * gain * pan * 2

    def whoosh(dur=0.55):
        t = np.arange(int(dur * SR)) / SR
        noise = rng.standard_normal(len(t)).astype(np.float32)
        # crude band pass by differencing smoothed noise
        k = max(2, int(0.003 * SR))
        sm = np.convolve(noise, np.ones(k) / k, mode="same")
        band = noise - sm
        env = np.minimum(1.0, t / 0.12) * np.exp(-np.maximum(0, t - 0.12) / 0.16)
        return band * env

    def boom(dur=1.0):
        t = np.arange(int(dur * SR)) / SR
        f = 62 * np.exp(-t / 0.35) + 34
        sig = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.32)
        click = rng.standard_normal(len(t)).astype(np.float32) * np.exp(-t / 0.012) * 0.4
        return (sig + click).astype(np.float32)

    def tick(dur=0.05):
        t = np.arange(int(dur * SR)) / SR
        return (np.sin(2 * np.pi * 1250 * t) * np.exp(-t / 0.012)).astype(np.float32)

    def riser(dur=2.0):
        t = np.arange(int(dur * SR)) / SR
        noise = rng.standard_normal(len(t)).astype(np.float32)
        k = max(2, int(0.0025 * SR))
        sm = np.convolve(noise, np.ones(k) / k, mode="same")
        band = noise - sm
        env = (t / dur) ** 2.2
        return (band * env).astype(np.float32)

    # no transition SFX: clean hard cuts, music bed only
    return out


def load_music(n):
    """Real piano bed if it is there, synth pad as fallback."""
    if not MUSIC_FILE.exists():
        return make_music(n)
    out = TMP / "music_cut.wav"
    run([FFMPEG, "-y", "-v", "error", "-ss", f"{MUSIC_START:.2f}",
         "-t", f"{TOTAL:.3f}", "-i", MUSIC_FILE,
         "-ar", SR, "-ac", "2", "-c:a", "pcm_s16le", out])
    x = read_wav(out)
    if len(x) < n:
        reps = int(math.ceil(n / max(1, len(x))))
        x = np.tile(x, (reps, 1))[:n]
    else:
        x = x[:n]
    fade = int(2.0 * SR)
    if len(x) > 2 * fade:
        x[:fade] *= np.linspace(0.0, 1.0, fade, dtype=np.float32)[:, None]
        x[-fade:] *= np.linspace(1.0, 0.0, fade, dtype=np.float32)[:, None]
    return x.astype(np.float32)


def duck_gain(vo_mono, n):
    hop = int(0.01 * SR)
    m = len(vo_mono) // hop
    if m == 0:
        return np.ones(n, np.float32)
    blocks = vo_mono[: m * hop].reshape(m, hop)
    rms = np.sqrt(np.mean(blocks ** 2, axis=1))
    # release smoothing
    k = int(0.25 / 0.01)
    ker = np.exp(-np.arange(k) / (0.09 / 0.01))
    ker /= ker.sum()
    sm = np.convolve(rms, ker, mode="full")[: len(rms)]
    ref = np.percentile(sm, 92) + 1e-6
    amt = np.clip(sm / ref, 0, 1.2)
    db = -11.0 * amt ** 0.8
    g = 10 ** (db / 20.0)
    tg = np.arange(n) / SR
    src_t = np.arange(len(g)) * 0.01
    return np.interp(tg, src_t, g).astype(np.float32)


def build_audio():
    TMP.mkdir(parents=True, exist_ok=True)
    print("extracting + cleaning VO...")
    segs = extract_vo()
    n = int(math.ceil(TOTAL * SR))
    vo = np.zeros((n, 2), np.float32)
    for i, (path, at) in enumerate(segs):
        x = read_wav(path)
        xf = int(0.012 * SR)
        if len(x) > 2 * xf:
            x[:xf] *= np.linspace(0.0, 1.0, xf, dtype=np.float32)[:, None]
            x[-xf:] *= np.linspace(1.0, 0.0, xf, dtype=np.float32)[:, None]
        a = int(round(at * SR))
        b = min(n, a + len(x))
        vo[a:b] += x[: b - a]

    print("writing music...")
    music = load_music(n)
    write_wav(TMP / "music_raw.wav", music)
    mi, _ = measure(TMP / "music_raw.wav")
    # pre-master target; the master adds ~4-5 dB, so this lands near -26 in the final
    gain = -31.0 - mi
    music *= 10 ** (gain / 20.0)
    write_wav(TMP / "music.wav", music)
    print(f"music: {mi:.2f} LUFS -> gain {gain:+.2f} dB")

    print("sound design...")
    sfx = make_sfx(n)
    write_wav(TMP / "sfx.wav", sfx)

    print("ducking + mix...")
    dg = duck_gain(vo.mean(axis=1), n)[:, None]
    mix = vo + music * dg + sfx

    peak = float(np.max(np.abs(mix)))
    if peak > 0.97:
        mix *= 0.97 / peak

    write_wav(TMP / "mix_raw.wav", mix)
    li, tp = measure(TMP / "mix_raw.wav")
    gain = -14.0 - li
    mix *= 10 ** (gain / 20.0)
    write_wav(TMP / "master.wav", mix)

    master = TMP / "master.wav"
    final = TMP / "final_audio.wav"
    lim = "aresample=192000,alimiter=limit=0.73:level=false:attack=5:release=60,aresample=48000"
    run([FFMPEG, "-y", "-v", "error", "-i", master, "-af", lim,
         "-ar", SR, "-ac", "2", "-c:a", "pcm_s16le", final])
    li2, tp2 = measure(final)
    topup = -14.0 - li2
    if topup > 0.15:
        tmp2 = TMP / "final_audio_boost.wav"
        run([FFMPEG, "-y", "-v", "error", "-i", final,
             "-af", f"volume={topup:.2f}dB,{lim}",
             "-ar", SR, "-ac", "2", "-c:a", "pcm_s16le", tmp2])
        tmp2.replace(final)
        li2, tp2 = measure(final)
    print(f"mix: {li:.2f} LUFS TP {tp:.2f} -> gain {gain:+.2f} dB, limiter, top-up {max(0, topup):+.2f} dB")
    print(f"final audio: {li2:.2f} LUFS, TP {tp2:.2f} dBTP, {TOTAL:.2f}s")


# ---------------------------------------------------------------- captions

CUES = [
    # (style, start, end, text)
    ("cap", 0.00, 1.84, "INSTAGRAM KHOLTA HU. " + GOLD + "GYAAN." + WHITE),
    ("cap", 1.84, 3.64, "GHAR PE BAITHTA HU. " + GOLD + "GYAAN." + WHITE),
    ("cap", 3.74, 4.86, "AUR MAIN?"),
    ("cap", 4.86, 6.10, "MAINE SAB TRY KIYA."),
    ("cap", 6.50, 7.20, GOLD + "HAR CHEEZ." + WHITE),
    ("cap", 7.62, 9.42, "AUR AB MUJHE PATA HAI"),
    ("cap", 10.00, 11.68, "MAIN CONSISTENT NAHI REH PAATA."),
    ("cap", 11.70, 12.66, "DO DIN GRIND."),
    ("cap", 12.82, 13.78, GOLD + "PHIR DOOM SCROLL." + WHITE),
    ("cap", 13.98, 15.28, "PHIR RANDOM CHEEZ MEIN BUSY."),
    ("cap", 15.56, 17.02, "AUR PHIR AGLE DIN SE,"),
    ("cap", 17.40, 18.50, "PHIR WAHI CYCLE START."),
    ("cap", 18.70, 21.32, "TOH MAIN PERFECT BANNE NAHI AAYA."),
    ("cap", 21.32, 22.35, "BAS KAR RAHA HU."),
    ("cap", 22.35, 23.55, GOLD + "RANDOM CHEEZEIN." + WHITE),
    ("cap", 23.55, 24.45, GOLD + "JAB MANN KARE." + WHITE),
    ("cap", 24.45, 25.58, "ROZ NAHI."),
    ("cap", 26.20, 27.35, "AUR AGAR EK DIN RUK GAYA,"),
    ("cap", 27.35, 29.07, "TOH PHIR AGLE DIN SE WAPAS."),
    ("cap", 29.35, 31.27, "TOH YE CHANNEL GYAAN NAHI DEGA."),
    ("cap", 31.27, 31.87, "YE MAIN HU."),
    ("cap", 31.87, 33.51, GOLD + "TRYING, FAILING, POSTING." + WHITE),
    ("cap", 33.51, 34.55, "CHALO."),
    ("end", 35.50, 36.50, "day one.\\Nor whatever."),
]

FLASHES = []

SIZES = {
    "v": dict(cap=62, big=200, mid=96, top=108, end=96, capmv=300, big_y=760, mid_y=780,
              top_y=380, end_y=900, margin=60, outline=4),
    "h": dict(cap=46, big=150, mid=78, top=84, end=64, capmv=70, big_y=430, mid_y=760,
              top_y=230, end_y=560, margin=70, outline=3),
}


def ass_time(t):
    t = max(0.0, t)
    h = int(t // 3600)
    m = int((t % 3600) // 60)
    s = t % 60
    return f"{h}:{m:02d}:{s:05.2f}"


def wrap_text(txt, n):
    tokens = txt.split()
    lines, cur, cur_len = [], [], 0
    for tok in tokens:
        vis = re.sub(r"\{[^}]*\}", "", tok)
        L = len(vis)
        if cur and cur_len + 1 + L > n:
            lines.append(cur)
            cur, cur_len = [tok], L
        else:
            cur.append(tok)
            cur_len += (1 if cur_len else 0) + L
    if cur:
        lines.append(cur)
    # do not leave an orphan number/word alone at the end of a line
    i = 0
    while i < len(lines) - 1:
        vis_last = re.sub(r"\{[^}]*\}", "", lines[i][-1])
        if len(vis_last) <= 2 and len(lines[i]) > 1:
            lines[i + 1].insert(0, lines[i].pop())
        i += 1
    return "\\N".join(" ".join(l) for l in lines)


def make_ass(orient):
    s = SIZES[orient]
    w, h = (1080, 1920) if orient == "v" else (1920, 1080)
    header = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {w}
PlayResY: {h}
ScaledBorderAndShadow: yes
WrapStyle: 0
YCbCr Matrix: TV.709

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: cap,Poppins,{s['cap']},&H00FFFFFF,&H00FFFFFF,&H00000000,&H78000000,-1,0,0,0,100,100,0,0,1,{s['outline']},2,2,{s['margin']},{s['margin']},{s['capmv']},1
Style: big,Anton,{s['big']},&H00FFFFFF,&H00FFFFFF,&H00000000,&H78000000,0,0,0,0,100,100,2,0,1,8,3,5,40,40,40,1
Style: mid,Anton,{s['mid']},&H00FFFFFF,&H00FFFFFF,&H00000000,&H78000000,0,0,0,0,100,100,1,0,1,5,2,5,40,40,40,1
Style: top,Anton,{s['top']},&H00FFFFFF,&H00FFFFFF,&H00000000,&H78000000,0,0,0,0,100,100,1,0,1,5,2,5,40,40,40,1
Style: end,Anton,{s['end']},&H00FFFFFF,&H00FFFFFF,&H00000000,&H78000000,0,0,0,0,100,100,1,0,1,4,2,5,40,40,40,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    ev = []

    def add(start, end, style, text, tags=""):
        ev.append(f"Dialogue: 0,{ass_time(start)},{ass_time(end)},{style},,0,0,0,,{tags}{text}")

    for style, a, b, text in CUES:
        if style == "big":
            tags = (f"{{\\an5\\pos({w//2},{s['big_y']})\\fad(30,70)\\fscx62\\fscy62"
                    f"\\t(0,110,\\fscx100\\fscy100)\\frz-2}}")
            add(a, b, "big", text, tags)
        elif style == "mid":
            tags = (f"{{\\an5\\pos({w//2},{s['mid_y']})\\fad(100,140)\\fscx92\\fscy92"
                    f"\\t(0,130,\\fscx100\\fscy100)}}")
            add(a, b, "mid", text, tags)
        elif style == "top":
            tags = (f"{{\\an5\\pos({w//2},{s['top_y']})\\fad(100,140)\\fscx80\\fscy80"
                    f"\\t(0,140,\\fscx100\\fscy100)\\frz-4}}")
            add(a, b, "top", text, tags)
        elif style == "end":
            tags = f"{{\\an5\\pos({w//2},{s['end_y']})\\fad(350,220)}}"
            add(a, b, "end", text, tags)
        else:
            body = wrap_text(text, 22 if orient == "v" else 54)
            tags = "{\\fad(70,90)\\fscx93\\fscy93\\t(0,110,\\fscx100\\fscy100)}"
            add(a, b, "cap", body, tags)

    for ft in FLASHES:
        draw = f"{{\\an7\\pos(0,0)\\p1\\c&HFFFFFF&\\alpha&H70&\\fad(0,130)}}m 0 0 l {w} 0 l {w} {h} l 0 {h}{{\\p0}}"
        add(ft, ft + 0.16, "cap", draw)

    return header + "\n".join(ev) + "\n"


def srt_time(t):
    ms = int(round(max(0.0, t) * 1000))
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def make_srt():
    lines = []
    n = 1
    for style, a, b, text in CUES:
        clean = re.sub(r"\{[^}]*\}", "", text).replace("\\N", "\n")
        lines.append(f"{n}\n{srt_time(a)} --> {srt_time(b)}\n{clean}\n")
        n += 1
    return "\n".join(lines)


# ---------------------------------------------------------------- video

def encode_shot(shot, idx, last, orient, outdir):
    start, key, tin, dur, zoom, cx, cy, vx = shot
    dest = outdir / f"s{idx:02d}.mp4"
    if orient == "h":
        w = int(round(1920 / zoom / 2) * 2)
        h = int(round(1080 / zoom / 2) * 2)
        x = int(max(0, min(1920 - w, cx * 1920 - w / 2))) // 2 * 2
        y = int(max(0, min(1080 - h, cy * 1080 - h / 2))) // 2 * 2
        crop = f"crop={w}:{h}:{x}:{y}"
        scale = "scale=1920:1080:flags=lanczos"
    else:
        w = int(round(1080 / zoom / 2) * 2)
        h = int(round(1920 / zoom / 2) * 2)
        x = int(max(0, min(1080 - w, cx * 1080 - w / 2))) // 2 * 2
        y = int(max(0, min(1920 - h, cy * 1920 - h / 2))) // 2 * 2
        crop = f"crop={w}:{h}:{x}:{y}"
        scale = "scale=1080:1920:flags=lanczos"

    vf = f"{crop},{scale},{GRADE},fps=30,format=yuv420p,setsar=1"
    if idx == 0:
        vf += ",fade=t=in:st=0:d=0.25"
    if last:
        vf += f",fade=t=out:st={max(0.0, dur - 0.45):.2f}:d=0.45"

    # frame budget keeps cumulative shot starts locked to the timeline
    frames = int(round((start + dur) * 30)) - int(round(start * 30))
    frames = max(1, frames)
    codec = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "18",
             "-profile:v", "high", "-level", "4.1", "-g", "60",
             "-pix_fmt", "yuv420p"]

    if key in STILLS:
        run([FFMPEG, "-y", "-v", "error", "-loop", "1", "-framerate", "30",
             "-i", STILLS[key], "-t", f"{dur:.3f}", "-an", "-vf", vf,
             "-frames:v", frames] + codec + [dest])
    else:
        src = SRC / SOURCES[key]
        run([FFMPEG, "-y", "-v", "error", "-ss", f"{tin:.3f}", "-t", f"{dur:.3f}",
             "-i", src, "-an", "-vf", vf, "-frames:v", frames] + codec + [dest])
    return dest


def build_video(orient):
    tag = "vertical" if orient == "v" else "horizontal"
    w, h = (1080, 1920) if orient == "v" else (1920, 1080)
    shots_dir = TMP / f"shots_{orient}"
    if shots_dir.exists():
        for f in shots_dir.glob("*.mp4"):
            f.unlink()
    shots_dir.mkdir(parents=True, exist_ok=True)

    # local fonts for libass (Anton + Poppins)
    if FONT_DIR.exists():
        fd = TMP / "fonts"
        fd.mkdir(exist_ok=True)
        for f in FONT_DIR.glob("*.ttf"):
            shutil.copy(f, fd / f.name)

    print(f"[{tag}] encoding {len(SHOTS)} shots...")
    files = []
    for i, shot in enumerate(SHOTS):
        files.append(encode_shot(shot, i, i == len(SHOTS) - 1, orient, shots_dir))

    # end card
    card = shots_dir / f"s{len(SHOTS):02d}.mp4"
    run([FFMPEG, "-y", "-v", "error", "-f", "lavfi",
         "-i", f"color=c=black:s={w}x{h}:r=30:d={TOTAL - END_CARD_AT:.2f}",
         "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "18",
         "-pix_fmt", "yuv420p", "-profile:v", "high", "-level", "4.1", card])
    files.append(card)

    listfile = TMP / f"list_{orient}.txt"
    listfile.write_text("\n".join(f"file '{str(f).replace(chr(92), '/')}'" for f in files),
                        encoding="ascii")

    ass_path = TMP / f"cap_{orient}.ass"
    ass_path.write_text(make_ass(orient), encoding="utf-8")

    print(f"[{tag}] burning captions...")
    silent = TMP / f"silent_{orient}.mp4"
    run([FFMPEG, "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", listfile,
         "-vf", f"ass=cap_{orient}.ass:fontsdir=fonts", "-r", "30",
         "-c:v", "libx264", "-preset", "medium", "-crf", "18",
         "-profile:v", "high", "-level", "4.1", "-pix_fmt", "yuv420p",
         "-movflags", "+faststart", silent], cwd=TMP)

    if orient == "v":
        dest = REELS / "07dec-reel.mp4"
    else:
        dest = OUT / "07dec-youtube.mp4"
    dest.parent.mkdir(parents=True, exist_ok=True)

    print(f"[{tag}] muxing {dest.name}...")
    run([FFMPEG, "-y", "-v", "error", "-i", silent, "-i", TMP / "final_audio.wav",
         "-map", "0:v", "-map", "1:a", "-c:v", "copy",
         "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
         "-shortest", "-movflags", "+faststart", dest])

    (OUT / "07dec-reel.srt").write_text(make_srt(), encoding="utf-8")
    print(f"[{tag}] done: {dest}")


def main():
    stage = sys.argv[1] if len(sys.argv) > 1 else "all"
    TMP.mkdir(parents=True, exist_ok=True)
    if stage in ("audio", "all"):
        build_audio()
    if stage == "video_h":
        build_video("h")
    elif stage == "video_v":
        build_video("v")
    elif stage in ("video", "all"):
        build_video("v")


if __name__ == "__main__":
    main()


