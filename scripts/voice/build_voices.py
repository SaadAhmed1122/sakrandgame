"""Records every spoken line of the game in Urdu and English.

    <python with kokoro-onnx> scripts/voice/build_voices.py <kokoro.onnx> <voices.bin> [--only=who] [--missing]

Lines come from the say('who', 'English', 'Urdu') calls in src/gameplay/content. The speech model reads Urdu best in Devanagari
letters, so story.hi.txt, street.hi.txt, shops.hi.txt and battle.hi.txt hold the same Urdu sentences respelled, one per line, in the same order.
Writes public/assets/voice/<ur|en>/<id>.mp3 and src/data/voice_manifest.json (seconds per clip).
"""
import json, re, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CONTENT, OUT = ROOT / 'src/gameplay/content', ROOT / 'public/assets/voice'
SAY = re.compile(r"say\('(\w+)', '((?:\\'|[^'])*)', '((?:\\'|[^'])*)'\)")

# who: (Urdu voice mix, English voice mix, pitch, speed). Mixing model voices gives every character their own.
CAST = {
    'you': ({'hm_omega': .8, 'am_michael': .2}, {'am_michael': .6, 'hm_omega': .4}, 1.0, 1.0),
    'bilawal': ({'hm_psi': .75, 'am_puck': .25}, {'am_puck': .6, 'hm_psi': .4}, 1.05, 1.08),
    'amma': ({'hf_beta': .75, 'bf_emma': .25}, {'bf_emma': .6, 'hf_beta': .4}, .93, .9),
    'rafiq': ({'hm_omega': .65, 'bm_george': .35}, {'bm_george': .65, 'hm_omega': .35}, .9, .92),
    'aslam': ({'hm_psi': .7, 'am_echo': .3}, {'am_echo': .6, 'hm_psi': .4}, .97, 1.08),
    'hina': ({'hf_alpha': .8, 'af_sarah': .2}, {'af_sarah': .6, 'hf_alpha': .4}, 1.02, 1.03),
    'librarian': ({'hm_omega': .6, 'bm_lewis': .4}, {'bm_lewis': .65, 'hm_omega': .35}, .95, .86),
    'ghulam': ({'hm_psi': .6, 'bm_george': .4}, {'bm_george': .6, 'hm_psi': .4}, .86, .92),
    'nazeer': ({'hm_omega': .7, 'am_eric': .3}, {'am_eric': .6, 'hm_omega': .4}, 1.04, 1.02),
    'rashida': ({'hf_beta': .7, 'af_kore': .3}, {'af_kore': .6, 'hf_beta': .4}, .97, 1.04),
    'karim': ({'hm_psi': .65, 'am_fenrir': .35}, {'am_fenrir': .6, 'hm_psi': .4}, 1.0, 1.1),
    'dino': ({'hm_omega': .6, 'am_onyx': .4}, {'am_onyx': .6, 'hm_omega': .4}, .92, .88),
    'clerk': ({'hm_psi': .7, 'bm_daniel': .3}, {'bm_daniel': .6, 'hm_psi': .4}, 1.03, .98),
    'dispatcher': ({'hm_omega': .7, 'am_liam': .3}, {'am_liam': .6, 'hm_omega': .4}, .97, 1.1),
    'sikandar': ({'hm_omega': .6, 'bm_fable': .4}, {'bm_fable': .6, 'hm_omega': .4}, .94, .92),
    'master': ({'hm_psi': .6, 'bm_lewis': .4}, {'bm_lewis': .6, 'hm_psi': .4}, .88, .86),
    'sana': ({'hf_alpha': .75, 'af_bella': .25}, {'af_bella': .6, 'hf_alpha': .4}, 1.08, 1.08),
    'farzana': ({'hf_alpha': .65, 'bf_isabella': .35}, {'bf_isabella': .6, 'hf_alpha': .4}, .97, .98),
    'haji': ({'hm_omega': .55, 'bm_george': .45}, {'bm_george': .6, 'hm_omega': .4}, .84, .85),
    'imran': ({'hm_psi': .8, 'am_adam': .2}, {'am_adam': .55, 'hm_psi': .45}, 1.08, 1.05),
    'yousuf': ({'hm_omega': .7, 'am_fenrir': .3}, {'am_fenrir': .6, 'hm_omega': .4}, .98, 1.05),
    'shah': ({'hm_psi': .6, 'am_onyx': .4}, {'am_onyx': .6, 'hm_psi': .4}, .9, .96),
    'jameel': ({'hm_psi': .85, 'am_liam': .15}, {'am_liam': .55, 'hm_psi': .45}, 1.07, 1.06),
    'nadeem': ({'hm_omega': .75, 'am_puck': .25}, {'am_puck': .55, 'hm_omega': .45}, .93, 1.06),
    'akbar': ({'hm_omega': .5, 'bm_fable': .5}, {'bm_fable': .65, 'hm_omega': .35}, .83, .88),
    'parveen': ({'hf_beta': .8, 'af_sarah': .2}, {'af_sarah': .6, 'hf_beta': .4}, 1.0, 1.02),
    'sherkhan': ({'hm_psi': .55, 'am_onyx': .45}, {'am_onyx': .65, 'hm_psi': .35}, .86, .92),
    'shazia': ({'hf_alpha': .7, 'bf_emma': .3}, {'bf_emma': .6, 'hf_alpha': .4}, 1.04, 1.02),
    'saleem': ({'hm_psi': .7, 'am_adam': .3}, {'am_adam': .6, 'hm_psi': .4}, .92, 1.02),
    'raju': ({'hm_omega': .8, 'am_echo': .2}, {'am_echo': .55, 'hm_omega': .45}, 1.05, 1.08),
    'bashir': ({'hm_psi': .75, 'am_fenrir': .25}, {'am_fenrir': .55, 'hm_psi': .45}, 1.09, 1.1),
    'qasim': ({'hm_omega': .7, 'am_onyx': .3}, {'am_onyx': .5, 'hm_omega': .5}, .96, 1.04),
    'ramzan': ({'hm_psi': .5, 'bm_lewis': .5}, {'bm_lewis': .6, 'hm_psi': .4}, .82, .87),
    'juice': ({'hm_psi': .9, 'am_puck': .1}, {'am_puck': .5, 'hm_psi': .5}, .94, 1.1),
    'bangles': ({'hf_beta': .85, 'bf_alice': .15}, {'bf_alice': .55, 'hf_beta': .45}, 1.03, 1.0),
    'man1': ({'hm_omega': 1.0}, {'am_liam': .5, 'hm_omega': .5}, 1.03, 1.05),
    'man2': ({'hm_psi': 1.0}, {'am_echo': .5, 'hm_psi': .5}, .95, 1.04),
    'old1': ({'hm_omega': .5, 'bm_lewis': .5}, {'bm_lewis': .65, 'hm_omega': .35}, .85, .84),
    'woman1': ({'hf_beta': 1.0}, {'bf_lily': .55, 'hf_beta': .45}, .92, .96),
    'woman2': ({'hf_alpha': 1.0}, {'af_nova': .55, 'hf_alpha': .45}, 1.0, 1.05),
    'student1': ({'hm_psi': .8, 'am_liam': .2}, {'am_liam': .6, 'hm_psi': .4}, 1.1, 1.08),
    'comms_man': ({'hm_omega': .7, 'am_michael': .3}, {'am_michael': .55, 'hm_omega': .45}, .98, 1.12),
    'comms_woman': ({'hf_alpha': .75, 'af_kore': .25}, {'af_kore': .55, 'hf_alpha': .45}, .98, 1.1),
    'gps': ({'hf_alpha': .7, 'af_heart': .3}, {'af_heart': .75, 'hf_alpha': .25}, 1.0, 1.0),
}


def voice_id(who: str, en: str) -> str:
    """Same as voiceId() in src/data/voices.ts."""
    h = 0x811C9DC5
    for ch in en:
        h = ((h ^ ord(ch)) * 0x01000193) & 0xFFFFFFFF
    return f'{who}_{h:08x}'


def script() -> list[tuple[str, str, str]]:
    out, clean = {}, lambda s: s.replace("\\'", "'")
    for files, spoken in ([[f'chapter{n}.ts' for n in range(1, 8)], 'story.hi.txt'], [['street.ts'], 'street.hi.txt'], [['shopMissions.ts'], 'shops.hi.txt'], [['battle.ts'], 'battle.hi.txt']):
        lines = [m for f in files for m in SAY.findall((CONTENT / f).read_text())]
        hindi = (Path(__file__).parent / spoken).read_text().strip().split('\n')
        if len(lines) != len(hindi):
            sys.exit(f'{spoken} has {len(hindi)} lines but the game has {len(lines)}')
        for (who, en, _), hi in zip(lines, hindi):
            out[voice_id(who, clean(en))] = (who, clean(en), hi)
    return [(i, *v) for i, v in out.items()]


KOKORO = None
def start(model: str, voices: str) -> None:
    global KOKORO
    import onnxruntime as rt
    from kokoro_onnx import Kokoro
    o = rt.SessionOptions(); o.intra_op_num_threads = 2
    KOKORO = Kokoro.from_session(rt.InferenceSession(model, o, providers=['CPUExecutionProvider']), voices)


def record(job: tuple[str, str, str, str]) -> tuple[str, str, float]:
    import numpy as np
    vid, who, text, lang = job
    urdu, english, pitch, speed = CAST[who]
    mix = urdu if lang == 'ur' else english
    style = sum(KOKORO.get_voice_style(v) * k for v, k in mix.items()).astype(np.float32)
    audio, rate = KOKORO.create(text, voice=style, speed=speed / pitch, lang='hi' if lang == 'ur' else 'en-gb')
    path = OUT / lang / f'{vid}.mp3'
    path.parent.mkdir(parents=True, exist_ok=True)
    # Playing faster or slower than recorded moves pitch and size of the voice together; `speed / pitch` above keeps the pace.
    chain = f'asetrate={round(rate * pitch)},aresample=24000,highpass=f=70,loudnorm=I=-17:TP=-1.5:LRA=9,aresample=24000,alimiter=limit=0.9'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(rate), '-ac', '1', '-i', '-', '-af', chain, '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '48k', str(path)], input=audio.astype('float32').tobytes(), check=True)
    return vid, lang, round(len(audio) / rate / pitch, 2)


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    only = next((a[7:] for a in sys.argv if a.startswith('--only=')), None)
    manifest = ROOT / 'src/data/voice_manifest.json'
    missing = '--missing' in sys.argv  # only lines that have no recording yet
    seconds = json.loads(manifest.read_text()) if (only or missing) and manifest.exists() else {}
    lines = script()
    real = json.loads((ROOT / 'src/data/voice_real.json').read_text())  # people's own voices stay, see studio.py
    if not (only or missing) and manifest.exists(): seconds = {i: {l: s for l, s in c.items() if i in real[l]} for i, c in json.loads(manifest.read_text()).items() if any(i in real[l] for l in c)}
    jobs = [(i, who, hi if lang == 'ur' else en, lang) for i, who, en, hi in lines for lang in ('ur', 'en') if only in (None, who) and i not in real[lang] and not (missing and lang in seconds.get(i, {}))]
    with ProcessPoolExecutor(5, initializer=start, initargs=tuple(args[:2])) as pool:
        for vid, lang, s in pool.map(record, jobs):
            seconds.setdefault(vid, {})[lang] = s
    manifest.write_text(json.dumps(dict(sorted(seconds.items())), separators=(',', ':')).replace('},', '},\n') + '\n')
    print(len(jobs), 'clips,', round(sum(s for c in seconds.values() for s in c.values()) / 60, 1), 'minutes')
