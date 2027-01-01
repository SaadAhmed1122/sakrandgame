import type { Quality } from '../core/contracts';
import { QUALITY } from '../data/quality';

/** Which packed model files a graphics level needs. scripts/build_assets.mjs sorts the models into them (binOf). */
export interface Bins { /** Before the game can start. */ first: string[]; /** While people play already. */ later: string[] }

/** People have a fine and a plain body; each level draws one of the two. The hero follows `finePeople`, all others `fineCrowd`. */
export function binsFor(quality: Quality): Bins {
  const { finePeople, fineCrowd } = QUALITY[quality];
  return {
    first: ['ground', 'kit', 'landmarks', 'vehicles', 'characters', 'bones', finePeople ? 'hero' : 'hero_plain', fineCrowd ? 'people' : 'people_plain'],
    later: ['landmarks_near'],
  };
}
