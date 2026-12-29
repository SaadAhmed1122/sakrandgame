import { idleCommand, type FighterView } from '../../core/battle';
import { makePose, type CharacterId, type PlayerView } from '../../core/contracts';
import type { Rng } from '../random';
import type { Bag, Fighter } from './types';

/** Nicknames as on the backs of rickshaws. Nobody real is meant. */
const NAMES = ['Toofan', 'Sher', 'Bijli', 'Badal', 'Shaheen', 'Chita', 'Raja', 'Heera', 'Moti', 'Jugnu', 'Sikandar', 'Dilbar', 'Rocket', 'Sitara', 'Zalzala', 'Baaz', 'Ustad', 'Chaudhvin', 'Tez Raftar', 'Kohinoor',
  'Sawan', 'Shola', 'Titli', 'Bulbul', 'Anmol', 'Shikari', 'Lahar', 'Mirchi', 'Chhota Don', 'Kamaan', 'Parwaz', 'Dhamaka', 'Aandhi', 'Sultan', 'Nawab', 'Pathar', 'Hawa', 'Jangli', 'Musafir', 'Khiladi', 'Taara', 'Barfi'] as const;
/** Grown-ups only; neither police nor pupils. */
const LOOKS: readonly CharacterId[] = ['man_a', 'man_young', 'man_cap', 'woman_a', 'man_b', 'labourer', 'man_ajrak', 'woman_b', 'farmer', 'vendor', 'man_young', 'woman_abaya'];

export type MyView = FighterView & PlayerView;

export function makeFighters(total: number, rng: Rng, bag: () => Bag): Fighter[] {
  if (total - 1 > NAMES.length) throw new Error(`Only ${NAMES.length} names for ${total - 1} bots`);
  const names: string[] = [...NAMES];
  for (let i = names.length - 1; i > 0; i--) { const j = rng.int(i + 1), t = names[i]!; names[i] = names[j]!; names[j] = t; }
  return Array.from({ length: total }, (_, i) => fighter(i + 1, i === 0 ? 'You' : names[i - 1]!, i > 0, i === 0 ? 'player' : rng.pick(LOOKS), i === 0 ? 0 : rng.int(96), bag()));
}

function fighter(id: number, name: string, bot: boolean, char: CharacterId, cloth: number, bag: Bag): Fighter {
  const view: MyView = {
    id, char, cloth, pose: makePose(), anim: 'idle', animRate: 1, visible: false, carrying: null, gun: null, helmet: 0, vest: 0, pack: 0, chute: false,
    vehicleId: null, stamina: 1, health: 1, onFoot: true,
  };
  return {
    id, name, bot, view, cmd: idleCommand(), mode: 'plane', vy: 0, grounded: false, crouched: false, speed: 0, health: 100, boost: 0, bag,
    ads: 0, spread: 0, kickYaw: 0, kickPitch: 0, reloading: 0, using: null, stunned: 0, kills: 0, damage: 0, headshots: 0, lastHurt: -1e9, rank: 0, diedAt: 0, by: null,
  };
}
