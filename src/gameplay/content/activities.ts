import type { Localized } from '../../core/contracts';
import { t } from './make';

export type ActivityKind = 'fare' | 'courier' | 'race' | 'fishing' | 'cricket' | 'cane';
export interface ActivityDef {
  id: string; kind: ActivityKind; place: string; title: Localized;
  /** Races only: places the course runs through, gates, and the average speed for a gold time. */
  route?: readonly string[]; gates?: number; goldKmh?: number;
}

const FARES = t('Rickshaw fares', 'رکشے کی سواریاں', 'رڪشي جون سواريون');
const COURIER = t('Courier drop', 'پارسل ڈلیوری', 'پارسل ڊليوري');

export const ACTIVITIES: readonly ActivityDef[] = [
  { id: 'fare_station', kind: 'fare', place: 'station', title: FARES },
  { id: 'fare_bus_stop', kind: 'fare', place: 'bus_stop', title: FARES },
  { id: 'fare_nawabshah_mor', kind: 'fare', place: 'nawabshah_mor', title: FARES },
  { id: 'courier_harmain', kind: 'courier', place: 'harmain', title: COURIER },
  { id: 'courier_al_safe', kind: 'courier', place: 'al_safe', title: COURIER },
  { id: 'race_highway', kind: 'race', place: 'fuel_khanzada', title: t('Highway sprint', 'ہائی وے ریس', 'هاءِ وي ريس'), route: ['fuel_khanzada', 'fuel_south'], gates: 14, goldKmh: 78 },
  { id: 'race_bypass', kind: 'race', place: 'fuel_bajwa', title: t('Bypass run', 'بائی پاس ریس', 'بائي پاس ريس'), route: ['fuel_bajwa', 'bus_stop'], gates: 8, goldKmh: 66 },
  { id: 'race_station', kind: 'race', place: 'station', title: t('Station Road circuit', 'اسٹیشن روڈ سرکٹ', 'اسٽيشن روڊ سرڪٽ'), route: ['station', 'nawabshah_mor', 'cinema_chowk', 'station'], gates: 10, goldKmh: 32 },
  { id: 'fishing', kind: 'fishing', place: 'canal_bridge', title: t('Fishing', 'مچھلی کا شکار', 'مڇي مارڻ') },
  { id: 'cricket', kind: 'cricket', place: 'cricket', title: t('Cricket', 'کرکٹ', 'ڪرڪيٽ') },
  { id: 'cane_load', kind: 'cane', place: 'cotton_field', title: t('Cane load', 'گنے کا لوڈ', 'ڪمند جو لوڊ') },
];

/** Where fares and parcels go. All of them can be reached by road from the town. */
export const TOWN_STOPS: readonly string[] = [
  'station', 'nawabshah_mor', 'cinema_chowk', 'sindhri_chowk', 'khanzada_market', 'sarafa_bazaar', 'bughio_market', 'madina_center',
  'hospital', 'town_committee', 'garage', 'dargah', 'tower', 'university', 'sabzi_mandi', 'district:hussainabad', 'district:azeem', 'district:wapda',
];

export const WORK = {
  goThere: t('Go to the pick-up place', 'سامان لینے کی جگہ جائیں', 'سامان کڻڻ واري هنڌ وڃو'),
  getIn: t('Get in the vehicle', 'گاڑی میں بیٹھیں', 'گاڏيءَ ۾ ويهو'),
  fare: t('Take the passenger to the stop', 'سواری کو منزل تک پہنچائیں', 'سواريءَ کي منزل تائين پهچايو'),
  courier: t('Deliver the parcel', 'پارسل پہنچائیں', 'پارسل پهچايو'),
  race: t('Pass every gate', 'ہر گیٹ سے گزریں', 'هر گيٽ مان گذرو'),
  haul: t('Haul the cane to the mill', 'گنا مل پہنچائیں', 'ڪمند مل پهچايو'),
  fishing: t('Catch a fish', 'مچھلی پکڑیں', 'مڇي پڪڙيو'),
  cricket: t('Score runs', 'رنز بنائیں', 'رنسون ٺاهيو'),
  gold: t('Gold time!', 'سونے کا وقت!', 'سون جو وقت!'),
  silver: t('Silver time', 'چاندی کا وقت', 'چانديءَ جو وقت'),
  bronze: t('Bronze time', 'کانسی کا وقت', 'ڪانسيءَ جو وقت'),
} as const;
