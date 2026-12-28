/**
 * Original tunes written for this game. One phrase is one rhythm cycle, one token is one step.
 *   1..7 scale degree   , after it: octave below   ' after it: octave above
 *   -  hold             .  rest                    ~ before it: slide up into the note   * before it: grace note
 */
export interface Song {
  name: string; root: number; /* Hz of degree 1 */ scale: readonly number[]; bpm: number; /* steps per minute / 2 */ steps: number;
  /** Refrain, verse and bridge: each a list of phrases, answered by the last one. */
  sthayi: readonly string[]; antara: readonly string[]; solo: readonly string[];
  /** D bass and rim, G bass, N rim, T ring, t light, k dry, . rest */
  groove: readonly string[]; fill: string;
  bass: string; lead: 'pluck' | 'reed'; second: 'pluck' | 'reed'; clap: string | null; drone: readonly number[]; swing: number; soft: number;
}

/** Semitones. Folk minor with a low second; a bright seven-note mode with a flat seventh; an evening mode with a raised fourth. */
const BHAIRAVI = [0, 1, 3, 5, 7, 8, 10], KHAMAJ = [0, 2, 4, 5, 7, 9, 10], YAMAN = [0, 2, 4, 6, 7, 9, 11], PAHADI = [0, 2, 4, 5, 7, 9, 11];

export const STATIONS: readonly (readonly Song[])[] = [
  [ // Radio Mehran 91: folk, plucked lead over dholak
    {
      name: 'Cane carts at dawn', root: 146.83, scale: BHAIRAVI, bpm: 102, steps: 16, swing: 0.08, soft: 0,
      sthayi: ['5 - 6 5 4 5 3 - 4 5 4 3 2 - 1 -', '2 3 4 - 5 - 4 3 2 3 2 1 7, - 1 -', '5 - 6 5 4 5 3 - 4 5 6 5 4 - 3 -', '3 4 3 2 1 2 1 7, 1 - - - . . . .'],
      antara: ["5 - 7 - 1' - 1' 2' 1' 7 6 - 5 - . .", "1' - 2' 3' 2' 1' 7 1' 6 7 6 5 4 - 5 -", "5 6 7 1' 7 6 5 - 4 5 6 5 4 3 2 -", '5 6 5 4 3 4 3 2 4 3 2 1 1 - - -'],
      solo: ['1 3 4 5 *5 4 3 4 5 - ~7 - 6 5 4 5', '6 5 4 3 5 4 3 2 4 3 2 1 3 2 1 7,'],
      groove: ['D . t k N . k D . D t . N . t k', 'D . t k N . k D . D t t N k t k'], fill: 'D t t D t t D t N k t k D D t k', bass: '1 . . . 5, . . 1 . 1 . . 5, . 6, .', lead: 'pluck', second: 'reed', clap: null, drone: [1, 5],
    },
    {
      name: 'Letter from the canal road', root: 164.81, scale: PAHADI, bpm: 92, steps: 16, swing: 0.1, soft: 0.1,
      sthayi: ['3 - 5 6 5 - 3 2 1 - 2 3 2 - . .', '6, - 1 2 3 - 2 1 2 - 6, - 1 - - .', "3 - 5 6 1' - 6 5 6 5 3 - 2 - 3 -", '5 3 2 1 2 3 2 1 6, - 1 - - - . .'],
      antara: ["1' - 1' 6 5 - 6 1' 2' - 1' 6 5 - . .", "6 1' 2' 3' 2' - 1' 6 5 6 1' 6 5 3 5 -", "5 - 6 5 3 5 3 2 1 2 3 5 3 - 2 -", '3 5 3 2 1 2 1 6, 1 - - - . . . .'],
      solo: ["1 2 3 5 6 5 3 5 6 1' 6 5 3 5 3 2", "1' 6 5 3 6 5 3 2 5 3 2 1 3 2 1 6,"],
      groove: ['D . . k N . D . t D . k N . t k'], fill: 'D . t D . t D . N k N k D t D t', bass: '1 . . . . . 5, . 6, . . . 5, . . .', lead: 'reed', second: 'pluck', clap: null, drone: [1, 5],
    },
  ],
  [ // Bazaar Beat 98: quick, clapped, for driving
    {
      name: 'Rickshaw rozi', root: 174.61, scale: KHAMAJ, bpm: 128, steps: 16, swing: 0, soft: 0,
      sthayi: ['1 1 3 - 5 5 6 5 . 5 7 6 5 - 3 -', '4 4 3 2 3 - 1 - . 1 2 3 2 - . .', "1 1 3 - 5 5 6 5 . 6 1' 7 6 - 5 -", '6 5 4 3 4 3 2 3 1 - . 1 1 - . .'],
      antara: ["1' - 1' 7 6 7 1' - 2' 1' 7 6 5 - . .", "6 - 6 5 4 5 6 - 7 6 5 4 3 - . .", "1' - 1' 7 6 7 1' - 3' 2' 1' 7 1' - . .", '7 6 5 6 5 4 5 4 3 4 3 2 1 - . .'],
      solo: ["5 6 5 3 5 6 5 3 1' 7 6 5 6 5 4 3", '3 4 5 . 4 5 6 . 5 6 7 . 6 5 4 3'],
      groove: ['D . . t G N . t D . G t . N t k', 'D . . t G N . t D . G t N N t k'], fill: 'D D t t D D t t D t D t N N N k', bass: '1 . . 1 . . 5, . 1 . . 7, . . 5, .', lead: 'reed', second: 'pluck', clap: '. . . . x . . . . . . . x . . x', drone: [1],
    },
    {
      name: 'Painted peacock', root: 155.56, scale: BHAIRAVI, bpm: 120, steps: 12, swing: 0, soft: 0,
      sthayi: ['5 . 5 6 5 4 5 - . 3 4 5', '4 . 4 5 4 3 4 - . 2 3 4', "5 . 5 6 7 6 1' - 7 6 5 4", '3 4 3 2 3 2 1 - - . . .'],
      antara: ["1' . 1' 2' 1' 7 1' - . 7 1' 2'", "3' 2' 1' 2' 1' 7 6 - 5 6 7 -", "1' 7 6 7 6 5 6 5 4 5 4 3", '4 3 2 3 2 1 1 - - . . .'],
      solo: ['1 3 5 3 5 7 5 7 6 5 4 3', '5 4 3 4 3 2 3 2 1 2 1 7,'],
      groove: ['D . t G . t N . t G t k', 'D . t G . t N . t G N k'], fill: 'D t t D t t D t t N N k', bass: '1 . . 1 . . 5, . . 7, . .', lead: 'pluck', second: 'reed', clap: 'x . . . . . x . . . . x', drone: [1],
    },
  ],
  [ // Raat Rani 104: slow evening songs on reeds
    {
      name: 'Jasmine on the roof', root: 138.59, scale: YAMAN, bpm: 66, steps: 12, swing: 0.05, soft: 0.45,
      sthayi: ['7, - 2 3 - - 2 - 3 5 - -', '4 - 3 2 - 3 7, - 2 1 - -', '3 - 5 6 - 5 *4 - 3 2 - 3', '5 - 4 3 2 - 7, 2 1 - - -'],
      antara: ["5 - 6 1' - - 7 - 2' 1' - -", "7 - 2' 3' - 2' 1' - 7 6 - 5", "6 - 7 1' 7 6 5 - 4 3 - -", '3 5 4 3 2 3 7, 2 1 - - -'],
      solo: ['3 4 5 6 5 4 5 - 4 3 2 -', '2 3 4 5 4 3 4 3 2 1 7, -'],
      groove: ['D . t . N . T . t . N .'], fill: 'D . t . N . T . D t N k', bass: '1 . . . . . 5, . . . . .', lead: 'reed', second: 'pluck', clap: null, drone: [1, 5],
    },
    {
      name: 'Lamps along Station Road', root: 130.81, scale: KHAMAJ, bpm: 72, steps: 16, swing: 0.06, soft: 0.4,
      sthayi: ['3 - 4 5 - - 6 5 4 - 3 - 2 - 3 -', '1 - 2 3 - 4 3 2 7, - 2 - 1 - - .', "3 - 4 5 - - 7 6 5 - 6 4 3 - . .", '4 - 3 2 3 2 1 7, 2 - 1 - - - . .'],
      antara: ["5 - 6 7 1' - - - 2' 1' 7 - 1' - . .", "7 - 1' 2' 3' - 2' 1' 7 6 5 - 6 - 5 -", '5 6 7 6 5 - 4 3 4 5 6 5 4 - 3 -', '3 4 3 2 1 - 7, 2 1 - - - . . . .'],
      solo: ["5 6 7 1' 7 6 5 6 7 6 5 4 3 4 5 -", '4 3 2 3 4 3 2 1 2 1 7, 6, 7, - 1 -'],
      groove: ['D . . t N . T . D . . t N . t k'], fill: 'D . t t N . T . D t t k N k t k', bass: '1 . . . . . . . 5, . . . 7, . . .', lead: 'reed', second: 'pluck', clap: null, drone: [1, 5],
    },
  ],
];

export type Section = 'intro' | 'sthayi' | 'antara' | 'solo' | 'tihai' | 'rest';
/** Song form, in sections. The refrain returns between verses and the ending figure is played three times. */
export const FORM: readonly { section: Section; busy: number }[] = [
  { section: 'intro', busy: 0 }, { section: 'sthayi', busy: 0 }, { section: 'sthayi', busy: 0.2 }, { section: 'antara', busy: 0.1 }, { section: 'sthayi', busy: 0.25 }, { section: 'solo', busy: 0.5 },
  { section: 'antara', busy: 0.3 }, { section: 'sthayi', busy: 0.35 }, { section: 'tihai', busy: 0 }, { section: 'rest', busy: 0 },
];

export interface Note { step: number; length: number; degree: number; octave: number; slide: boolean; grace: boolean }

export function parsePhrase(text: string): Note[] {
  const out: Note[] = [];
  text.trim().split(/\s+/).forEach((token, step) => {
    if (token === '-') { const last = out[out.length - 1]; if (last) last.length++; return; }
    const m = /^([~*]?)([1-7])([,']?)$/.exec(token);
    if (!m) { if (token !== '.') throw new Error(`Unknown note "${token}" in "${text}"`); return; }
    out.push({ step, length: 1, degree: Number(m[2]), octave: m[3] === ',' ? -1 : m[3] === "'" ? 1 : 0, slide: m[1] === '~', grace: m[1] === '*' });
  });
  return out;
}

/** Split longer notes into turns around the written pitch, so repeats grow without leaving the tune. */
export function ornament(notes: readonly Note[], amount: number, random: () => number): Note[] {
  const out: Note[] = [];
  for (const n of notes) {
    if (n.length < 2 || random() > amount) { out.push({ ...n, grace: n.grace || random() < amount * 0.4 }); continue; }
    const up = n.degree === 7 ? { degree: 1, octave: n.octave + 1 } : { degree: n.degree + 1, octave: n.octave };
    out.push({ ...n, length: 0.5 }, { ...n, ...up, step: n.step + 0.5, length: 0.5, slide: false, grace: false }, { ...n, step: n.step + 1, length: n.length - 1, slide: false });
  }
  return out;
}

export const pitch = (song: Song, degree: number, octave: number): number => song.root * 2 ** (octave + song.scale[degree - 1]! / 12);
