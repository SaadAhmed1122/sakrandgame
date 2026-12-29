"""Cuts the recorded sounds of the game from Freesound recordings, all CC0 1.0.

    .venv/bin/python scripts/audio/build_sfx.py <folder with <id>.mp3 files>

Missing recordings are downloaded into that folder first (the public previews). Writes public/assets/sfx/*.mp3 and src/data/sfx.json.
Needs numpy, scipy and ffmpeg. Loops are cut where the wave repeats and get a piece of themselves before and after, so the padding
that MP3 adds is never heard: the player loops from LEAD to LEAD + length.
"""
import json
import re
import subprocess
import sys
import time
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfiltfilt

ROOT = Path(__file__).resolve().parents[2]
OUT, META = ROOT / 'public/assets/sfx', ROOT / 'src/data/sfx.json'
RATE, LEAD, SLOT = 44100, .2, .5
AGENT = 'Mozilla/5.0 (compatible; sound-build/1.0)'

# name: (recording, from, to, high-pass Hz, low-pass Hz). Lengths are those of the loop.
LOOPS = {
    'bike_idle': (724080, 3.0, 5.6, 40, 9000), 'bike_run': (574325, 7.6, 10.6, 40, 9000),
    'rickshaw_idle': (353664, 88.0, 91.5, 50, 9000), 'rickshaw_run': (177754, 45.0, 49.0, 50, 9000),
    'car_idle': (772236, .6, 4.6, 35, 7000), 'car_run': (383476, 24.0, 29.0, 35, 5000),
    'truck': (435656, 14.0, 18.5, 30, 7000), 'bus': (540398, 6.0, 10.5, 30, 6000), 'tractor': (637883, 20.0, 24.5, 30, 7000),
    'horn_car': (885371, .7, 2.5, 150, 9000),
    'bazaar': (453005, 5.0, 19.0, 120, 9000), 'street': (585731, 28.0, 42.0, 80, 7000),
    'sparrows': (706495, 22.0, 32.0, 1500, 12000), 'crickets': (522299, 32.0, 42.0, 2600, 9000),
    'rain': (669487, 10.0, 20.0, 150, 11000), 'wind': (523374, 16.0, 21.0, 60, 1800), 'canal': (248259, 20.0, 28.0, 120, 9000), 'mill': (202720, 5.2, 7.2, 30, 5000),
}
SHOTS = {
    'horn_truck': (406888, 6.98, 9.4, 150, 9000), 'horn_truck_short': (637923, 1.66, 2.35, 250, 9000), 'horn_rickshaw': (563346, .41, .94, 200, 10000),
    'dog1': (698345, 0, 1.15, 150, 9000), 'dog2': (698345, 1.72, 3.3, 150, 9000), 'dog3': (698345, 3.36, 4.5, 150, 9000),
    'goat': (581240, .18, 1.25, 150, 10000), 'donkey': (560692, .05, 1.62, 80, 9000), 'bell': (383631, 0, 1.9, 800, 14000),
    'crow1': (386768, 14.2, 15.6, 500, 9000), 'crow2': (386768, 26.1, 27.9, 500, 9000),
    'crash': (237375, .26, 2.0, 40, 12000), 'crash_glass': (592388, 0, 2.15, 40, 13000), 'door': (558146, 3.7, 4.25, 40, 9000),
}
# Single steps are found by themselves and laid out one every SLOT seconds.
STEPS = {'step_hard': (383672, 60, 9000), 'step_dirt': (352870, 60, 9000)}
STEP_COUNT = 8
SKID = (71736, [(4.12, 4.52), (6.05, 6.42)], 3.0)


def fetch(folder, rid):
    f = folder / f'{rid}.mp3'
    if f.exists():
        return f
    get = lambda url, *a: subprocess.run(['curl', '-sfL', '-m', '60', '-A', AGENT, *a, url], check=True, capture_output=True).stdout
    page = get(f'https://freesound.org/s/{rid}/').decode()
    if 'creativecommons.org/publicdomain/zero/1.0' not in page:
        sys.exit(f'{rid} is not CC0 any more; choose another recording')
    found = re.search(rf'https://cdn\.freesound\.org/previews/\d+/{rid}_\d+-lq\.mp3', page)
    if not found:
        sys.exit(f'{rid}: no preview on the page')
    f.write_bytes(get(found.group().replace('-lq', '-hq')))
    time.sleep(1.5)
    return f


def read(folder, rid):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(fetch(folder, rid)), '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'], check=True, capture_output=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)


def band(x, low, high):
    return sosfiltfilt(butter(2, [low, high], 'bandpass', fs=RATE, output='sos'), x)


def loop(x, t0, t1):
    """The end is moved to where the wave matches the beginning best, then blended into it."""
    a, want, w = int(t0 * RATE), int((t1 - t0) * RATE), int(.12 * RATE)
    head, best, at = x[a:a + w], -2.0, want
    span = x[a + want - int(.3 * RATE):a + want + w]
    corr = np.correlate(span, head, 'valid')
    energy = np.sqrt(np.convolve(span ** 2, np.ones(w), 'valid') * (head ** 2).sum()) + 1e-12
    k = int(np.argmax(corr / energy))
    at, best = want - int(.3 * RATE) + k, float((corr / energy)[k])
    y = x[a:a + at].copy()
    f = np.linspace(0, 1, w)
    # Alike waves are blended with straight lines, unlike ones with equal power.
    up, down = (f, 1 - f) if best > .6 else (np.sin(f * np.pi / 2), np.cos(f * np.pi / 2))
    y[:w] = y[:w] * up + x[a + at:a + at + w] * down
    return y, best


def level(x, rms):
    x = x * (rms / (np.sqrt((x ** 2).mean()) + 1e-12))
    return np.tanh(x / .95) * .95 if np.abs(x).max() > .95 else x


def shot(x):
    n = int(.006 * RATE)
    m = min(len(x) // 3, int(.12 * RATE))
    x = x.copy()
    x[:n] *= np.linspace(0, 1, n)
    x[-m:] *= np.linspace(1, 0, m) ** 2
    return x / np.abs(x).max() * .9


def steps(x):
    env = np.sqrt(np.convolve(x ** 2, np.ones(882) / 882, 'same'))
    peaks, order = [], np.argsort(-env[::220]) * 220
    for i in order:
        if RATE * .1 < i < len(x) - RATE * .4 and all(abs(i - p) > RATE * .42 for p in peaks):
            peaks.append(int(i))
        if len(peaks) == STEP_COUNT + 4:
            break
    out = np.zeros(int(STEP_COUNT * SLOT * RATE))
    for k, p in enumerate(peaks[4:]):          # the four loudest are stamps or knocks
        s = shot(x[p - int(.05 * RATE):p + int(.3 * RATE)])
        o = int(k * SLOT * RATE) + int(.05 * RATE)
        out[o:o + len(s)] = s
    return out


def skid(x, parts, seconds):
    """Two short squeals become one long one: many overlapping pieces from random places."""
    rng, src = np.random.default_rng(7), [x[int(a * RATE):int(b * RATE)] for a, b in parts]
    n, g = int((seconds + 1) * RATE), int(.16 * RATE)
    out, win = np.zeros(n + g), np.hanning(g)
    for o in range(0, n, g // 4):
        s = src[rng.integers(len(src))]
        p = rng.integers(len(s) - g)
        out[o:o + g] += s[p:p + g] * win
    return out


def write(name, x, kbps):
    f = OUT / f'{name}.mp3'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', str(f)],
                   input=x.astype(np.float32).tobytes(), check=True)
    return f.stat().st_size


def main():
    folder = Path(sys.argv[1])
    folder.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    meta, total, lead = {}, 0, int(LEAD * RATE)

    def save_loop(name, y, rid, match):
        nonlocal total
        y = level(y, .12)
        size = write(name, np.concatenate([y[-lead:], y, y[:lead]]), 64)
        meta[name], total = {'from': rid, 'loop': round(len(y) / RATE, 5)}, total + size
        print(f'{name:18s} loop {len(y) / RATE:6.2f} s  match {match:5.2f}  {size / 1024:5.0f} KB')

    for name, (rid, t0, t1, lo, hi) in LOOPS.items():
        y, match = loop(band(read(folder, rid), lo, hi), t0, t1)
        save_loop(name, y, rid, match)
    y, match = loop(skid(band(read(folder, SKID[0]), 300, 8000), SKID[1], SKID[2]), .3, SKID[2])
    save_loop('skid', y, SKID[0], match)
    for name, (rid, t0, t1, lo, hi) in SHOTS.items():
        x = shot(band(read(folder, rid), lo, hi)[int(t0 * RATE):int(t1 * RATE)])
        meta[name], total = {'from': rid}, total + write(name, x, 80)
    for name, (rid, lo, hi) in STEPS.items():
        meta[name], total = {'from': rid, 'slots': STEP_COUNT}, total + write(name, steps(band(read(folder, rid), lo, hi)), 80)
    META.write_text(json.dumps(meta, indent=1) + '\n')
    print(f'{len(meta)} sounds, {total / 1e6:.2f} MB')


if __name__ == '__main__':
    main()
