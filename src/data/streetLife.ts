/** Balance of what goes on in the streets besides walking and talking. Metres, seconds, minutes of the day. */
export const CRICKET = {
  /** Matches are played in the cool hours. */
  hours: [[7.5 * 60, 11 * 60], [15.5 * 60, 18.6 * 60]] as readonly (readonly [number, number])[],
  /** Every how many lanes has a team. */ oneIn: 3, minLane: 30, minWidth: 4.4, near: 26, far: 82, end: 105, /** Metres from bazaars and shrines. */ calm: 90,
  pitch: 6, runUp: 3.6, ball: 13, hitMin: 5, hitMax: 10, miss: 0.18, chase: 3.3, clear: 24,
} as const;

export const TEA = { hotels: ['dilshad_hotel', 'kareem_hotel', 'mashaallah_hotel', 'makkah_hotel', 'white_rose', 'jamali_milk'], near: 70, end: 100, reach: 26, serve: 2.6, guests: 3,  rest: 5, glasses: 4 } as const;

export const BOARDING = {
  stops: ['bus_stop', 'station', 'nawabshah_mor', 'cinema_chowk', 'sindhri_chowk', 'hospital', 'university', 'sabzi_mandi', 'fruit_market', 'dilshad_hotel', 'al_safe'],
  /** Which vehicles pick people up in the street, and how likely one stops where nobody waits. */
  types: ['bus', 'chingchi', 'rickshaw', 'van'] as readonly string[], idleStop: 0.35, range: 9, seen: 90, call: 13, wait: 7, longest: 15, again: 60,
} as const;
