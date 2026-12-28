/** Recorded music by Kevin MacLeod (incompetech.com), CC BY 4.0. Listed in CREDITS.md and on the credits screen. */
export interface Track { file: string; title: string }
export const ARTIST = 'Kevin MacLeod';
const track = (title: string): Track => ({ title, file: `${title.toLowerCase().replaceAll(' ', '_')}.mp3` });

/** Stations 1 to 3. Station 4 plays the tunes written for this game, see songs.ts. */
export const RECORDED: readonly (readonly Track[])[] = [
  [track('Jalandhar'), track('Old Road'), track('Vadodora'), track('Naraina')],
  [track('Vadodora Chill Mix'), track('Mystery Bazaar'), track('Desert City')],
  [track('Dhaka'), track('Lotus'), track('Hidden Wonders')],
];
/** Behind the title, and softly while walking. */
export const THEME: readonly Track[] = [track('Naraina'), track('Jalandhar')];
export const STROLL: readonly Track[] = [track('Hidden Wonders'), track('Desert City'), track('Dhaka'), track('Mystery Bazaar'), track('Lotus')];
