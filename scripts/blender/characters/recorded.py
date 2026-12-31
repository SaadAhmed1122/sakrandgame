"""Clips cut from real recordings (motion.json, made by scripts/mocap/extract.py), played as poses of anim.py."""
import json
from pathlib import Path
import numpy as np
from anim import P

DATA = json.loads((Path(__file__).resolve().parent / 'motion.json').read_text(encoding='utf-8'))
ROWS = {n: np.array(c['rows']) for n, c in DATA['clips'].items()}
SECONDS = {n: c['seconds'] for n, c in DATA['clips'].items()}


def recorded(name, t):
    """The pose of a looping clip at t seconds: a smooth curve through the four nearest samples."""
    R = ROWS[name]
    f = t / SECONDS[name] * len(R)
    i, u = int(np.floor(f)), f - np.floor(f)
    a, b, c, d = (R[(i + k) % len(R)] for k in (-1, 0, 1, 2))
    v = b + .5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)))
    out, at = {}, 0
    for k, n in DATA['keys'].items():
        out[k] = float(v[at]) if n == 1 else tuple(v[at:at + n])
        at += n
    return P(**out)


def walk(t):
    return recorded('walk', t)


def run(t):
    return recorded('run', t)


def sprint(t):
    return recorded('sprint', t)
