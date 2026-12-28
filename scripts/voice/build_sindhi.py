"""Cuts the Sindhi street conversations out of Mozilla Common Voice (Scripted Speech, Sindhi, CC0).

    <python with numpy> scripts/voice/build_sindhi.py <cv-corpus-.../sd>

Lines come from the o('Sindhi', 'English', 'Urdu') calls in src/gameplay/content/overheard.ts. Five readers have read nearly every
sentence, so each line is written once per reader: public/assets/voice/sd/sd<reader>_<hash>.mp3, with seconds in src/data/voice_sd.json.
Few clips were ever checked by a listener, so a clip is kept only when it sounds like the same sentence read by the others.
Readers are numbered by how much they recorded. The dataset forbids finding out who they are: never store their ids.
"""
import collections, csv, json, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np

ROOT, RATE, READERS = Path(__file__).resolve().parents[2], 16000, 5
OUT, LINE = ROOT / 'public/assets/voice/sd', re.compile(r"o\('([^']+)', '([^']+)', '([^']+)'\)")


def voice_id(who: str, en: str) -> str:
    """Same as voiceId() in src/data/voices.ts."""
    h = 0x811C9DC5
    for ch in en:
        h = ((h ^ ord(ch)) * 0x01000193) & 0xFFFFFFFF
    return f'{who}_{h:08x}'


def load(path: Path) -> np.ndarray:
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    a = np.frombuffer(raw, np.float32)
    n = len(a) // 160
    level = np.sqrt((a[:n * 160].reshape(n, 160) ** 2).mean(1))
    loud = np.flatnonzero(level > max(level.max() * .04, 1e-4))
    if not len(loud): return np.zeros(0, np.float32)
    return a[max(0, loud[0] * 160 - 1300):loud[-1] * 160 + 2600]


def save(a: np.ndarray, path: Path) -> float:
    """One gain per clip: loudnorm in one pass pumps on clips this short. Returns seconds."""
    level = np.sqrt((a[np.abs(a) > np.abs(a).max() * .08] ** 2).mean())
    a = np.tanh(a * (.16 / level) * .9) / .9
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-af', 'highpass=f=80,alimiter=limit=0.9,aresample=24000', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '40k', str(path)], input=a.astype('float32').tobytes(), check=True)
    return round(len(a) / RATE, 2)


def features(a: np.ndarray) -> np.ndarray:
    """Mel cepstrum without the loudness and without the average colour of the voice."""
    hop, size = 160, 400
    frames = np.stack([a[i:i + size] for i in range(0, len(a) - size, hop)]) * np.hanning(size)
    power = np.abs(np.fft.rfft(frames, 512)) ** 2
    mel = np.linspace(2595 * np.log10(1 + 80 / 700), 2595 * np.log10(1 + 7000 / 700), 28)
    f = (700 * (10 ** (mel / 2595) - 1)) / (RATE / 2) * 256
    bank = np.maximum(0, np.minimum((np.arange(257) - f[:-2, None]) / np.diff(f)[:-1, None], (f[2:, None] - np.arange(257)) / np.diff(f)[1:, None]))
    logs = np.log(power @ bank.T + 1e-7)
    c = logs @ np.cos(np.pi / 26 * (np.arange(26) + .5)[:, None] * np.arange(1, 13))
    return ((c - c.mean(0)) / (c.std(0) + 1e-6))[::2]


def distance(a: np.ndarray, b: np.ndarray) -> float:
    """Dynamic time warping, per step."""
    cost = np.sqrt(((a[:, None] - b[None]) ** 2).sum(-1))
    best = np.full((len(a) + 1, len(b) + 1), np.inf); best[0, 0] = 0
    for i in range(len(a)):
        for j in range(len(b)):
            best[i + 1, j + 1] = cost[i, j] + min(best[i, j], best[i, j + 1], best[i + 1, j])
    return best[-1, -1] / (len(a) + len(b))


def main(corpus: Path) -> None:
    lines = {sd: en for sd, en, _ in LINE.findall((ROOT / 'src/gameplay/content/overheard.ts').read_text())}
    clips: dict[str, dict[str, str]] = collections.defaultdict(dict)
    amount = collections.Counter()
    for name in ('validated.tsv', 'other.tsv'):
        for r in csv.DictReader(open(corpus / name, encoding='utf8'), delimiter='\t', quoting=csv.QUOTE_NONE):
            amount[r['client_id']] += 1
            if r['down_votes'] == '0': clips[r['sentence']].setdefault(r['client_id'], r['path'])
    readers = [c for c, _ in amount.most_common(READERS)]
    missing = [s for s in lines if s not in clips]
    if missing: sys.exit('Not in the corpus:\n' + '\n'.join(missing))
    jobs = [(s, k) for s in lines for k, c in enumerate(readers) if c in clips[s]]
    with ThreadPoolExecutor(5) as pool: audio = dict(zip(jobs, pool.map(lambda j: load(corpus / 'clips' / clips[j[0]][readers[j[1]]]), jobs)))
    feats = {j: features(a) for j, a in audio.items() if len(a) > RATE * .35}
    names = list(lines)
    # How far apart two different sentences are, for comparison with two readings of the same one.
    apart = [distance(feats[a, k], feats[b, m]) for a, b, k, m in ((names[i], names[(i * 7 + 3) % len(names)], i % 5, (i + 2) % 5) for i in range(len(names))) if a != b and (a, k) in feats and (b, m) in feats]
    same, seconds, dropped = [], {}, []
    limit = float(np.percentile(apart, 5))
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob('sd*.mp3'): old.unlink()
    keep = []
    for s in lines:
        have = [k for k in range(READERS) if (s, k) in feats]
        for k in have:
            others = sorted(distance(feats[s, k], feats[s, m]) for m in have if m != k)
            d = float(np.median(others)) if others else np.inf
            same.append(d)
            (keep if d < limit else dropped).append((s, k, round(d, 2)))
    def write(item: tuple[str, int, float]) -> tuple[str, float]:
        s, k, _ = item
        a, vid = audio[s, k], voice_id(f'sd{k + 1}', lines[s])
        return vid, save(a, OUT / f'{vid}.mp3')
    with ThreadPoolExecutor(5) as pool: seconds = dict(pool.map(write, keep))
    (ROOT / 'src/data/voice_sd.json').write_text(json.dumps(dict(sorted(seconds.items())), separators=(',', ':')).replace(',"', ',\n"') + '\n')
    per = collections.Counter(s for s, _, _ in keep)
    print(f'same sentence: median {np.median(same):.2f}; different sentences: median {np.median(apart):.2f}; limit {limit:.2f}')
    print(len(lines), 'sentences,', len(keep), 'clips,', round(sum(seconds.values()) / 60, 1), 'minutes; dropped', len(dropped))
    for s, k, d in dropped: print('  dropped reader', k + 1, d, lines[s])
    print('fewest readers:', min(per[s] for s in lines), [lines[s] for s in lines if per[s] < 3])


if __name__ == '__main__': main(Path(sys.argv[1]))
