"""Records the story, the calls, the street chats and the route guide in Sindhi.

    <python with onnxruntime> scripts/voice/build_story_sd.py <model folder> [--only=who]

The folder holds sindhi_styletts2_int8.onnx, lexicon.json, config.json and voices/*.npy of huggingface.co/sahillatif0/sindhi-tts (Apache 2.0).
story.sd.txt has one Sindhi line for every line of script() in build_voices.py, in the same order. The model reads sound symbols, not
letters: words come from sindhi_words.txt first, then from the model's lexicon, and an unknown word stops the build.
Writes public/assets/voice/sd/<id>.mp3, src/data/voice_story_sd.json (seconds) and src/gameplay/content/sindhi.json (subtitles).
"""
import json, re, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from build_voices import OUT, ROOT, script

HERE = Path(__file__).parent
# who: (share of the female voice, pitch, speed). The model has one man and one woman: a little of the other voice and the pitch tell people apart.
CAST = {
    'you': (.0, 1.0, 1.0), 'bilawal': (.12, 1.07, 1.05), 'rafiq': (.0, .89, .94), 'aslam': (.08, .97, 1.06), 'librarian': (.1, .93, .9), 'ghulam': (.0, .86, .95),
    'nazeer': (.15, 1.03, 1.0), 'karim': (.05, 1.04, 1.07), 'dino': (.06, .88, .9), 'clerk': (.18, 1.05, .98), 'dispatcher': (.03, .95, 1.07), 'sikandar': (.1, .91, .94),
    'master': (.08, .85, .88), 'haji': (.0, .83, .9), 'imran': (.18, 1.08, 1.03), 'yousuf': (.04, .98, 1.04), 'shah': (.0, .92, .98), 'juice': (.1, .96, 1.07),
    'jameel': (.15, 1.09, 1.04), 'nadeem': (.05, .94, 1.04), 'akbar': (.12, .84, .9), 'sherkhan': (.0, .87, .94), 'saleem': (.06, .93, 1.02), 'raju': (.14, 1.05, 1.05),
    'bashir': (.13, 1.1, 1.07), 'qasim': (.02, .96, 1.02), 'ramzan': (.07, .82, .88),
    'man1': (.08, 1.02, 1.03), 'man2': (.0, .95, 1.03), 'old1': (.1, .84, .88), 'student1': (.2, 1.1, 1.05),
    'amma': (.95, .92, .93), 'hina': (1.0, 1.03, 1.02), 'rashida': (.9, .95, 1.03), 'sana': (1.0, 1.08, 1.05), 'farzana': (.95, .98, .98), 'parveen': (1.0, 1.0, 1.0),
    'shazia': (.92, 1.02, 1.0), 'bangles': (.88, .98, 1.0), 'woman1': (.9, .9, .95), 'woman2': (1.0, 1.01, 1.04), 'gps': (1.0, 1.0, .96),
    'comms_man': (.03, .97, 1.1), 'comms_woman': (1.0, .98, 1.08),
}
STOPS = {'،': ',', '؟': '?', '.': '.', '!': '!', ',': ',', ' ': ' '}
RATE, ENGINE = 24000, None


def sounds(text: str, lexicon: dict[str, str]) -> str:
    out = []
    for part in re.findall(r'[^\s.,،؟!]+|[.,،؟!]|\s+', text):
        if part.isspace(): out.append(' ')
        elif part in STOPS: out.append(STOPS[part])
        elif part in lexicon: out.append(lexicon[part])
        else: sys.exit(f'No pronunciation for "{part}": add it to sindhi_words.txt')
    return ''.join(out)


def words(folder: Path) -> dict[str, str]:
    own = dict(line.split() for line in (HERE / 'sindhi_words.txt').read_text().strip().split('\n'))
    return {**json.loads((folder / 'lexicon.json').read_text()), **own}


def start(folder: str) -> None:
    global ENGINE
    import numpy as np, onnxruntime as rt
    o = rt.SessionOptions(); o.intra_op_num_threads = 2
    f = Path(folder); ids = {}
    for i, s in enumerate(json.loads((f / 'config.json').read_text())['symbols']): ids[s] = i
    ENGINE = rt.InferenceSession(str(f / 'sindhi_styletts2_int8.onnx'), o, providers=['CPUExecutionProvider']), ids, [np.load(f / f'voices/sindhi_{v}.npy', allow_pickle=False) for v in ('male', 'female')]


def speak(phones: str, who: str):
    import numpy as np
    session, ids, (man, woman) = ENGINE
    share, pitch, speed = CAST[who]
    tokens = np.array([[0, *(ids[c] for c in phones), 0]], dtype=np.int64)
    style = (man * (1 - share) + woman * share)[None].astype(np.float32)
    return session.run(None, {'tokens': tokens, 'style': style, 'speed': np.array([speed / pitch], dtype=np.float32)})[0].reshape(-1)


def record(job: tuple[str, str, str]) -> tuple[str, float]:
    vid, who, phones = job
    audio, pitch = speak(phones, who), CAST[who][1]
    path = OUT / 'sd' / f'{vid}.mp3'
    trim = 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.12,areverse'
    chain = f'{trim},asetrate={round(RATE * pitch)},aresample=24000,highpass=f=70,loudnorm=I=-17:TP=-1.5:LRA=9,aresample=24000,alimiter=limit=0.9'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-af', chain, '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '48k', str(path)], input=audio.astype('float32').tobytes(), check=True)
    seconds = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(path)], capture_output=True, text=True, check=True).stdout
    return vid, round(float(seconds), 2)


def main() -> None:
    folder = Path(sys.argv[1]); only = next((a[7:] for a in sys.argv if a.startswith('--only=')), None)
    lines, sindhi, lexicon = script(), (HERE / 'story.sd.txt').read_text().strip().split('\n'), words(folder)
    if len(lines) != len(sindhi): sys.exit(f'story.sd.txt has {len(sindhi)} lines but the game has {len(lines)}')
    texts = {en: sd for (_, _, en, _), sd in zip(lines, sindhi)}
    real = set(json.loads((ROOT / 'src/data/voice_real.json').read_text())['sd'])  # people's own voices stay, see studio.py
    jobs = [(vid, who, sounds(sd, lexicon)) for (vid, who, _, _), sd in zip(lines, sindhi) if only in (None, who) and vid not in real]
    table = ROOT / 'src/data/voice_story_sd.json'
    old = json.loads(table.read_text()) if table.exists() else {}
    seconds = old if only else {vid: s for vid, s in old.items() if vid in real}
    with ProcessPoolExecutor(5, initializer=start, initargs=(str(folder),)) as pool: seconds.update(pool.map(record, jobs))
    table.write_text(json.dumps(dict(sorted(seconds.items())), separators=(',', ':')).replace(',', ',\n') + '\n')
    (ROOT / 'src/gameplay/content/sindhi.json').write_text(json.dumps(texts, ensure_ascii=False, indent=1) + '\n')
    print(len(jobs), 'clips,', round(sum(seconds.values()) / 60, 1), 'minutes')


if __name__ == '__main__': main()
