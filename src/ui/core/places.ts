import type { CityJson, MarkerKind, PlaceData } from '../../core/contracts';
import type { IconName } from './icons';

export type PlaceGroup = 'mission' | 'landmark' | 'bazaar' | 'fuel' | 'office' | 'school' | 'service' | 'industry';
export const GROUPS: Readonly<Record<PlaceGroup, { icon: IconName; color: string; /* on the street map, under a white sign */ map: string }>> = {
  mission: { icon: 'flag', color: '#eba63a', map: '#c97a08' }, landmark: { icon: 'dome', color: '#8fd6d8', map: '#0f7d8c' }, bazaar: { icon: 'shop', color: '#f2a08f', map: '#c8452f' },
  office: { icon: 'bank', color: '#c9b8f0', map: '#6a4bb0' }, school: { icon: 'flag', color: '#f3c99a', map: '#a8602a' },
  fuel: { icon: 'fuel', color: '#f7dc8a', map: '#8a6a10' }, service: { icon: 'service', color: '#f6ecd8', map: '#2f62b8' }, industry: { icon: 'factory', color: '#a9d9a0', map: '#3f7f3a' },
};
const KIND: Readonly<Record<string, PlaceGroup>> = {
  grocery: 'bazaar', clothes: 'bazaar', mobile: 'bazaar', hall: 'bazaar', medical: 'service', clinic: 'service', workshop: 'fuel', bank: 'office', office: 'office', school: 'school',
  shop: 'bazaar', food: 'bazaar', market: 'bazaar', bazaar: 'bazaar', fuel: 'fuel', garage: 'fuel', police: 'service', hospital: 'service', bus: 'service', home: 'service', gate: 'service',
  campus: 'landmark', industry: 'industry', field: 'industry', village: 'industry',
};
const ICON: Readonly<Record<string, IconName>> = { home: 'home', garage: 'wrench', police: 'star', campus: 'bank', mobile: 'phone', workshop: 'wrench', office: 'folder', medical: 'service', clinic: 'service' };

/** Everything the map can show: the landmarks first, then the real shops of the town. */
export const mapPlaces = (json: CityJson): readonly PlaceData[] => (known.get(json) ?? known.set(json, [...json.places, ...json.shops]).get(json))!;
const known = new WeakMap<CityJson, readonly PlaceData[]>();

export const placeGroup = (p: PlaceData): PlaceGroup => KIND[p.kind] ?? 'landmark';
export const placeIcon = (p: PlaceData): IconName => ICON[p.kind] ?? GROUPS[placeGroup(p)].icon;

export const MARKER_COLOR: Readonly<Record<MarkerKind, string>> = { objective: '#f7c163', mission: '#f7c163', checkpoint: '#f7c163', shop: '#f2a08f', activity: '#8bd9b1', pickup: '#8bd9b1', waypoint: '#ef4a3f', property: '#8fd6d8' };
export const MARKER_ICON: Readonly<Partial<Record<MarkerKind, IconName>>> = { mission: 'flag', shop: 'shop', activity: 'star', property: 'home' };
