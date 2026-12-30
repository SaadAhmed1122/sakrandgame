"""Cuts the clips of the game out of free motion recordings and writes scripts/blender/characters/motion.json.

Run: .venv/bin/python scripts/mocap/extract.py <folder with the unpacked recordings>     (sources: docs/ASSET_PIPELINE.md)
"""
import json
import sys
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter1d
from bvh import Recording
from fit import ACCAD, AT, BALL, HEEL, KEYS, Person, STYLE, facing, mirrored, rx

OUT = Path(__file__).resolve().parents[1] / 'blender/characters/motion.json'
N = 60                                                                   # samples of one walking cycle


def cycles(rec, person, first=0, last=None):
    """Every full left-to-left step of a straight walk, sampled at N phases, and its speed."""
    j, f = person.j, rec.fps
    h = rec.X[j['hips']]
    last = last or rec.frames
    d = h[last - 1, :2] - h[first, :2]
    turn = np.arctan2(d[0], -d[1])
    p = person.fit(rec, 0, rec.frames, turn)
    p[:, AT['head'].start + 2] -= p[first:last, AT['head'].start + 2].mean()
    ahead = gaussian_filter1d(-p[:, AT['foot_l'].start + 1], f * .02)
    tops = [i for i in range(first + 1, last - 1) if ahead[i] > ahead[i - 1] and ahead[i] >= ahead[i + 1] and ahead[i] > .12]
    out = []
    for a, b in zip(tops, tops[1:]):
        t = np.linspace(a, b, N, endpoint=False)
        c = np.stack([np.interp(t, np.arange(len(p)), p[:, k]) for k in range(p.shape[1])], 1)
        T = (b - a) / f
        v = np.linalg.norm(h[b, :2] - h[a, :2]) / T * person.k
        run = np.arange(N) / N
        hips = c[:, AT['hips']]
        shift = hips - hips[0]
        for ax in (0, 1):                                                # what the hips do beside moving on steadily
            end = np.interp(b, np.arange(len(p)), p[:, AT['hips'].start + ax]) - hips[0, ax]
            hips[:, ax] = shift[:, ax] - end * run
            hips[:, ax] -= hips[:, ax].mean()
        for q in 'lr':
            c[:, AT['foot_' + q]] += np.column_stack([hips[:, :2], np.zeros((N, 3))])
        out.append((c, T, v))
    return out


def smooth(c, waves):
    F = np.fft.rfft(c, axis=0)
    F[waves + 1:] = 0
    return np.fft.irfft(F, N, axis=0)


def plant(c, T, speed, duty):
    """A foot on the ground moves back exactly at walking speed, whatever the averaging did to it."""
    dt = T / N
    for q, ph0 in (('l', 0.0), ('r', .5)):
        F = c[:, AT['foot_' + q]]
        order = (np.arange(N) + round(ph0 * N)) % N
        y, z, a = F[order, 1].copy(), F[order, 2].copy(), np.radians(F[order, 3])
        n = round(duty * N)
        heel, ball = np.einsum('nij,j->ni', rx(a), HEEL), np.einsum('nij,j->ni', rx(a), BALL)
        want = np.zeros(n)
        for i in range(1, n):
            piv = heel if a[i] < 0 else ball
            want[i] = want[i - 1] + speed * dt - (piv[i, 1] - piv[i - 1, 1])
        mid = slice(round(n * .15), round(n * .7))
        want += (y[:n] - want)[mid].mean()
        err = y[:n] - want
        low = np.minimum(heel[:, 2], ball[:, 2])
        off = z[:n] + low[:n]                                            # height of the sole
        fill = np.interp(np.arange(n, N), [n - 1, N], [0, 1])
        F[order[:n], 1], F[order[:n], 2] = want, z[:n] - off
        F[order[n:], 1] -= err[-1] * (1 - fill) + err[0] * fill
        F[order[n:], 2] = np.maximum(z[n:] - (off[-1] * (1 - fill) + off[0] * fill), .004 - low[n:])
    return c


def gait(all_, T, speed, duty, waves, even):
    """The mean step of one person, half evened out between left and right, at the speed of the game."""
    c = np.mean([q[0] for q in all_], 0)
    c = c * (1 - even / 2) + np.roll(mirrored(c), N // 2, 0) * even / 2
    c = smooth(c, waves)
    y = c[:, AT['foot_l'].start + 1]
    first = next(i for i in range(N) if y[(i + 1) % N] - y[i] > (.5 if speed < 3 else .8) * np.diff(y).max())   # here the foot is down
    c = np.roll(c, -first, 0)
    stride = np.mean([q[1] * q[2] for q in all_])
    k = speed * T / stride
    for q in 'lr':
        i = AT['foot_' + q].start + 1
        c[:, i] = c[:, i].mean() + (c[:, i] - c[:, i].mean()) * k
    print(f'   recorded {np.mean([q[1] for q in all_]):.3f} s, {np.mean([q[2] for q in all_]):.2f} m/s; step length x {k:.3f}')
    for q, ph0 in (('l', 0), ('r', N // 2)):                             # the sole lies flat in the middle of the step
        a = AT['foot_' + q].start + 3
        c[:, a] -= c[(np.arange(round(N * duty * .3), round(N * duty * .55)) + ph0) % N, a].mean()
    return plant(c, T, speed, duty)


def posture(c, lean=None, head=3.0, arms=4.0, still=None):
    """Takes out the habits of the recorded person: how they hold the head and how far the arms stand off."""
    c[:, AT['head']] += [head, 0, 0] - c[:, AT['head']].mean(0)
    if lean is not None:
        c[:, AT['spine'].start] += lean - (c[:, AT['hrot'].start] + c[:, AT['spine'].start] + c[:, AT['chest'].start]).mean()
    for q in 'lr':
        i = AT['arm_' + q].start + 1
        c[:, i] = np.maximum(c[:, i] + arms - (c[:, i].mean() if still is None else still), 0)
    return c


def quiet(rec, person, seconds, first, last, fade=.9, rate=15, pick=None):
    """A stretch of standing that ends where it began: the end melts into what came just before the beginning."""
    f, n, m = rec.fps, round(seconds * rec.fps), round(fade * rec.fps)
    p = person.fit(rec, 0, rec.frames, facing(rec.X, person.j)[first:last].mean())
    p = gaussian_filter1d(p, f * .035, axis=0)
    w = np.ones(p.shape[1])
    w[list(FINE)] = 120
    v = np.gradient(p, axis=0)
    cost = lambda a: (np.abs(p[a:a + m] - p[a + n:a + n + m]) * w).mean() + 8 * (np.abs(v[a] - v[a + n]) * w).mean()      # noqa: E731
    a = min(range(first, last - n - m, 2), key=cost) if pick is None else round(pick * f)
    k = np.linspace(0, 1, m)[:, None]
    k = k * k * (3 - 2 * k)
    out = p[a + m:a + m + n].copy()
    out[n - m:] = out[n - m:] * (1 - k) + p[a:a + m] * k
    t = np.linspace(0, n, round(seconds * rate), endpoint=False)
    out = np.stack([np.interp(t, np.arange(n + 1), np.append(out[:, i], out[0, i])) for i in range(out.shape[1])], 1)
    print(f'   from {a / f:.1f} s, mismatch {cost(a):.2f}')
    return stand(out)


def stand(c):
    """Both feet stay where they are, the middle between them is the place of the person."""
    h = c[:, AT['hips'].start:AT['hips'].start + 2]
    for q in 'lr':
        c[:, AT['foot_' + q].start:AT['foot_' + q].start + 2] += h
    for q in 'lr':
        i = AT['foot_' + q]
        c[:, i] = np.median(c[:, i], 0)
        c[:, i.start + 2:i.start + 4] = .085, 0
    mid = (c[0, AT['foot_l']][:2] + c[0, AT['foot_r']][:2]) / 2
    for k in ('hips', 'foot_l', 'foot_r'):
        c[:, AT[k].start:AT[k].start + 2] -= mid
    return c


def write(clips):
    text = {'keys': KEYS, 'clips': {n: {'seconds': round(T, 6), 'loop': loop, 'rows': [[round(float(v), 4 if i in FINE else 2) for i, v in enumerate(r)] for r in c]} for n, (T, loop, c) in clips.items()}}
    OUT.write_text(json.dumps(text, separators=(',', ':')).replace('],[', '],\n['))
    print('wrote', OUT.name, OUT.stat().st_size // 1024, 'KB')


FINE = {*range(3), *range(AT['foot_l'].start, AT['foot_l'].start + 3), *range(AT['foot_r'].start, AT['foot_r'].start + 3)}


def main(folder):
    load = lambda n: Recording(next(Path(folder).rglob(n + '.bvh')))                          # noqa: E731
    stood = {'Male1': ('Male1_A1_Stand', (20, 170)), 'Male2': ('Male2_A1_Stand', (20, 100)), 'Female1': ('Female1_A01_Stand', (5, 85))}
    who = {k: Person(load(n), ACCAD, fr) for k, (n, fr) in stood.items()}
    clips = {}
    for name, n, T, speed, duty, waves, even, lean, arms in WALKS:
        print(name, n)
        c = gait(cycles(load(n), who[n.split('_')[0]]), T, speed, duty, waves, even)
        clips[name] = (T, True, posture(c, lean, 2.0 if speed < 3 else 5.0, arms))
    calm = load('Neutral_ID')
    man = Person(calm, STYLE, (655, 1555))
    for name, rec, person, *cut in (('idle', calm, man, 8.0, 655, 1555), ('idle_folded', load('ArmsFolded_ID'), None, 8.0, 440, 1478),
                                    ('idle_w', load('Female1_D3_ConversationGestures'), who['Female1'], 4.0, 210, 390),
                                    ('talk', load('Female1_D3_ConversationGestures'), who['Female1'], 7.0, 600, 860),
                                    ('explain', load('Female1_D3_ConversationGestures'), who['Female1'], 8.0, 830, 1115)):
        print(name)
        c = quiet(rec, person or Person(rec, STYLE, (440, 1478)), *cut)
        if person is who['Female1']:                                      # she holds hanging arms wide
            for q in 'lr':
                i = AT['arm_' + q].start
                c[:, i + 1] = np.maximum(c[:, i + 1] - 8 * np.clip((50 - c[:, i + 2]) / 25, 0, 1), 0)
        clips[name] = (cut[0], True, c)
    write(clips)


#: clip, recording, seconds, metres per second, share of the step on the ground, detail kept, evenness, lean forward, arms off the body
WALKS = [('walk', 'Male1_B3_Walk', 1.0, 1.4, .61, 7, .7, 3.0, 5.0), ('walk_w', 'Female1_B03_Walk1', 61 / 60, 1.4, .61, 7, .7, 2.0, 5.0),
         ('run', 'Male2_C3_Run', 47 / 60, 3.6, .33, 7, .8, 11.0, 10.0), ('sprint', 'Male1_C03_Run', 32 / 60, 6.0, .24, 6, 1.0, 16.0, 13.0)]

if __name__ == '__main__':
    main(sys.argv[1])
