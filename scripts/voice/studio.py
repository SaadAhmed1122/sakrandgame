"""Real voices for the game. The guide for people who record is docs/RECORDING.md.

    python3 scripts/voice/studio.py script                       writes the lines to read, docs/recording/<ur|sd|en>.html
    python3 scripts/voice/studio.py import <folder> <ur|sd|en>   puts recordings into the game [--try: only says what it would do]

A recording is either one line, called <who>_<number> (bilawal_03.m4a), or all lines of one person in one go, called <who> (bilawal.m4a),
with a pause of two seconds after every line. Any format that ffmpeg reads will do. Real recordings are listed in src/data/voice_real.json,
and the computer voices of build_voices.py and build_story_sd.py never replace them.
"""
import html, json, re, subprocess, sys
from collections import defaultdict
from pathlib import Path
from build_voices import CONTENT, OUT, ROOT, SAY, script

HERE = Path(__file__).parent
REAL = ROOT / 'src/data/voice_real.json'
LANGS = {'ur': ('Urdu', 'rtl'), 'sd': ('Sindhi', 'rtl'), 'en': ('English', 'ltr')}
PAUSE, QUIET = 1.1, -38  # seconds and dB that separate two lines in one long recording
CLEAN = ('silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.12,areverse,'
         'highpass=f=80,afftdn=nr=10:nf=-45,loudnorm=I=-17:TP=-1.5:LRA=9,aresample=24000,alimiter=limit=0.9')


def lines(lang: str) -> dict[str, list[tuple[str, str]]]:
    """Every person with the ids and texts of their lines, in the order of the story."""
    clean = lambda s: s.replace("\\'", "'")
    urdu = {(who, clean(en)): clean(ur) for f in CONTENT.glob('*.ts') for who, en, ur in SAY.findall(f.read_text())}
    sindhi = (HERE / 'story.sd.txt').read_text().strip().split('\n')
    out = defaultdict(list)
    for (vid, who, en, _), sd in zip(script(), sindhi, strict=True):
        out[who].append((vid, {'ur': urdu[who, en], 'sd': sd, 'en': en}[lang]))
    return dict(out)


def names() -> dict[str, tuple[str, str]]:
    """Name and looks of everyone, from actors.ts."""
    found = re.findall(r"^  (\w+): \{ name: t\('((?:\\'|[^'])*)'.*?char: '(\w+)'", (CONTENT / 'actors.ts').read_text(), re.M)
    return {who: (name.replace("\\'", "'"), char.replace('_', ' ')) for who, name, char in found}


def write_script(lang: str) -> None:
    title, way = LANGS[lang]; people = names(); body = []
    for who, own in lines(lang).items():
        name, looks = people.get(who, (who, 'the route guide' if who == 'gps' else 'people in the street'))
        rows = ''.join(f'<li id="{vid}"><b>{who}_{n:02d}</b><p dir="{way}" lang="{lang}">{html.escape(text)}</p></li>' for n, (vid, text) in enumerate(own, 1))
        body.append(f'<section><h2>{html.escape(name)}</h2><small>File name: {who} &middot; {looks} &middot; {len(own)} lines</small><ol>{rows}</ol></section>')
    page = f'''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Lines to record: {title}</title>
<style>body{{font:16px/1.5 system-ui,sans-serif;max-width:46rem;margin:2rem auto;padding:0 1rem;color:#1b1b1b;background:#fff}}h2{{margin:2.5rem 0 0}}small{{color:#555}}ol{{list-style:none;padding:0}}
li{{border-top:1px solid #ccc;padding:.6rem 0;break-inside:avoid}}li b{{font:13px ui-monospace,monospace;color:#8a2b20}}li p{{margin:.2rem 0 0;font-size:{'1.45rem;line-height:2.1' if way == 'rtl' else '1.2rem'}}}section{{break-before:page}}</style>
<h1>Lines to record: {title}</h1><p>How to record: see RECORDING.md. Leave two seconds of silence after every line.</p>{''.join(body)}</html>
'''
    path = ROOT / 'docs/recording' / f'{lang}.html'; path.parent.mkdir(exist_ok=True); path.write_text(page)
    print(path.relative_to(ROOT), sum(map(len, lines(lang).values())), 'lines')


def seconds(path: Path) -> float:
    return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(path)], capture_output=True, text=True, check=True).stdout)


def takes(path: Path) -> list[tuple[float, float]]:
    """Start and end of every spoken line in one long recording."""
    log = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(path), '-af', f'loudnorm=I=-17,silencedetect=noise={QUIET}dB:d={PAUSE}', '-f', 'null', '-'], capture_output=True, text=True, check=True).stderr
    out, at, total = [], 0.0, seconds(path)
    for start, end in re.findall(r'silence_start: (-?[\d.]+)[\s\S]*?silence_end: ([\d.]+)', log + f'\nsilence_start: {total} silence_end: {total}'):
        if float(start) - at > .3: out.append((max(0, at - .15), min(total, float(start) + .2)))
        at = float(end)
    return out


def plan(folder: Path, lang: str) -> list[tuple[str, Path, tuple[float, float] | None]]:
    people, jobs, wrong = lines(lang), [], []
    for f in sorted(p for p in folder.iterdir() if p.is_file() and not p.name.startswith('.')):
        who, _, number = f.stem.lower().rpartition('_') if re.search(r'_\d+$', f.stem) else (f.stem.lower(), '', '')
        own = people.get(who)
        if not own: wrong.append(f'{f.name}: nobody in the script is called "{who}"')
        elif number and not 1 <= int(number) <= len(own): wrong.append(f'{f.name}: {who} has the lines 1 to {len(own)}')
        elif number: jobs.append((own[int(number) - 1][0], f, None))
        else:
            parts = takes(f)
            if len(parts) != len(own): wrong.append(f'{f.name}: found {len(parts)} lines, the script has {len(own)}. Leave longer pauses, or save the lines one by one')
            else: jobs += [(vid, f, part) for (vid, _), part in zip(own, parts)]
    if wrong: sys.exit('Nothing was changed.\n' + '\n'.join(wrong))
    return jobs


def put(vid: str, source: Path, part: tuple[float, float] | None, lang: str) -> float:
    cut = ['-ss', f'{part[0]:.2f}', '-to', f'{part[1]:.2f}'] if part else []
    path = OUT / lang / f'{vid}.mp3'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', *cut, '-i', str(source), '-map_metadata', '-1', '-vn', '-af', CLEAN, '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '64k', str(path)], check=True)
    return round(seconds(path), 2)


def save(path: Path, data: dict) -> None:
    text = json.dumps(dict(sorted(data.items())), separators=(',', ':'))
    path.write_text((text.replace('},', '},\n') if '},' in text else text.replace(',', ',\n')) + '\n')


def bring_in(folder: Path, lang: str, only_try: bool) -> None:
    jobs = plan(folder, lang)
    print(len(jobs), 'lines of', len({f.name for _, f, _ in jobs}), 'files fit the script')
    if only_try or not jobs: return
    table = ROOT / 'src/data' / ('voice_story_sd.json' if lang == 'sd' else 'voice_manifest.json')
    data, real = json.loads(table.read_text()), json.loads(REAL.read_text())
    for vid, f, part in jobs:
        s = put(vid, f, part, lang)
        if s < .3: sys.exit(f'{f.name}: the line is silent')
        if lang == 'sd': data[vid] = s
        else: data.setdefault(vid, {})[lang] = s
        real[lang] = sorted({*real[lang], vid})
    save(table, data); REAL.write_text(json.dumps(real, indent=1) + '\n')
    print('Done. Now run: npx vitest run && npm run build')


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    if args[:1] == ['script']: [write_script(l) for l in LANGS]
    elif len(args) == 3 and args[0] == 'import' and args[2] in LANGS and Path(args[1]).is_dir(): bring_in(Path(args[1]), args[2], '--try' in sys.argv)
    else: sys.exit(__doc__)
