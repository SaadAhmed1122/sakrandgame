"""Cuts the Urdu street talk out of Mozilla Common Voice Urdu (CC0), as packed in the dataset HowMannyMore/urdu-audiodataset.

    <python with numpy, pyarrow> scripts/voice/build_urdu.py <folder with the .parquet files>

Conversations are the c('key', 'scene', [cast], u('Urdu', 'English')...) entries in src/gameplay/content/overheard.ts. One reader speaks
all lines of a role, two different readers make a conversation. Writes public/assets/voice/ur/<key><a|b>_<hash>.mp3 and src/data/voice_ur.json.
Only clips that listeners approved are used. The dataset forbids finding out who the readers are: never store their ids.
"""
import collections, json, re, subprocess, sys, tempfile
from pathlib import Path
import numpy as np, pyarrow.parquet as pq
sys.path.insert(0, str(Path(__file__).parent))
from build_sindhi import ROOT, distance, features, load, save, voice_id

OUT = ROOT / 'public/assets/voice/ur'
TALK, LINE = re.compile(r"^  (c\('.*)$", re.M), re.compile(r"u\('([^']+)', '([^']+)'\)")
ONE = re.compile(r"c\('(\w+)', '\w+', \[([^\]]+)\], (.*?)\)(?=, c\('|,?$)")
plain = lambda s: re.sub(r'[^\w]', '', re.sub('[\u064b-\u0652]', '', s))
SEX = {'m': 'male', 'f': 'female'}


def main(folder: Path) -> None:
    source = (ROOT / 'src/gameplay/content/overheard.ts').read_text()
    talks = [(k, re.findall(r"'(\w)'", cast), LINE.findall(rest)) for row in TALK.findall(source) for k, cast, rest in ONE.findall(row)]
    wanted = {plain(ur) for _, _, lines in talks for ur, _ in lines}
    found = collections.defaultdict(dict)  # (sex, text) -> reader -> (votes, file, row)
    for f in sorted(folder.glob('*.parquet')):
        t = pq.read_table(f, columns=['client_id', 'transcription', 'up_votes', 'down_votes', 'gender']).to_pylist()
        for i, r in enumerate(t):
            x = plain(r['transcription'])
            if x in wanted and r['gender'] and r['up_votes'] >= 2 and r['up_votes'] > r['down_votes']:
                score = r['up_votes'] - 2 * r['down_votes']
                if score > found[r['gender'], x].get(r['client_id'], (-9,))[0]: found[r['gender'], x][r['client_id']] = (score, f, i)
    used, picks, failed = collections.Counter(), [], []
    for key, cast, lines in talks:
        readers = []
        for role, sex in enumerate(cast):
            mine = [found[SEX[sex], plain(ur)] for ur, _ in lines[role::2]]
            able = set.intersection(*(set(m) for m in mine)) - set(readers)
            if not able: failed.append((key, 'ab'[role], [(ur, len(m)) for (ur, _), m in zip(lines[role::2], mine)])); break
            # Many different voices in the town are better than one that is everywhere.
            who = min(able, key=lambda c: (used[c], -sum(m[c][0] for m in mine), c))
            readers.append(who); used[who] += 1
        else:
            for i, (ur, en) in enumerate(lines): picks.append((key, voice_id(f"{key}{'ab'[i % 2]}", en), SEX[cast[i % 2]], ur, readers[i % 2]))
    if failed: sys.exit('No single reader for:\n' + '\n'.join(map(str, failed)))
    rows = collections.defaultdict(set)
    chosen = {}
    for p in picks: chosen[p] = found[p[2], plain(p[3])][p[4]][1:]; rows[chosen[p][0]].add(chosen[p][1])
    sound = {}
    for f, want in rows.items():
        at = 0
        for batch in pq.ParquetFile(f).iter_batches(batch_size=512, columns=['audio']):
            for i in want:
                if at <= i < at + len(batch): sound[f, i] = batch.column(0)[i - at]['bytes'].as_py()
            at += len(batch)
    seconds = {}
    OUT.mkdir(parents=True, exist_ok=True)
    manifest = ROOT / 'src/data/voice_ur.json'
    if manifest.exists():
        for old in json.loads(manifest.read_text()): (OUT / f'{old}.mp3').unlink(missing_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        for p in picks:
            raw = Path(tmp) / 'clip'; raw.write_bytes(sound[chosen[p]])
            seconds[p[1]] = save(load(raw), OUT / f'{p[1]}.mp3')
    manifest.write_text(json.dumps(dict(sorted(seconds.items())), separators=(',', ':')).replace(',"', ',\n"') + '\n')
    print(len(talks), 'conversations and remarks,', len(seconds), 'clips,', len(used), 'readers,', round(sum(seconds.values()) / 60, 1), 'minutes; longest', max(seconds.values()))


if __name__ == '__main__': main(Path(sys.argv[1]))
