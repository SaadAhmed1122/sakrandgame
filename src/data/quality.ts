import type { Quality } from '../core/contracts';

/** Everything that differs between the quality levels. Budgets and measurements: docs/ASSET_PIPELINE.md. */
export interface QualityProfile {
  /** Highest device pixel ratio that is drawn. */
  pixelCap: number;
  anisotropy: number;
  /** Texture sizes in pixels: which folder is loaded, and what is kept on the graphics card. Detail 0 = no normal maps. */
  textures: { file: 512 | 1024; albedo: number; detail: number; signs: 'sign_atlas' | 'sign_atlas_low' | 'sign_atlas_min' };
  normalScale: string;
  /** live: redrawn every frame, with people and vehicles. Otherwise only scenery, redrawn after some movement. taps: samples for every pixel. radius: how wide the soft edge is, in shadow pixels. */
  shadow: { size: number; width: number; bias: number; casters: number; live: boolean; taps: number; radius: number };
  sky: 'sky' | 'sky_low';
  /** Steps after the scene. bloom: how many ever smaller pictures the glow spreads through, 0 = none of these effects. mirror: resolution of reflections on wet roads as a share of the screen, 0 = only the sky is reflected. */
  screen: { bloom: number; rays: boolean; motion: boolean; mirror: number };
  /** Metres. lod0 and landmark0: full models up to here. lod1: simple models up to here, plain boxes beyond. */
  city: { lod0: number; lod1: number; landmark0: number; far: number; /** Distant houses get a room on the roof. */ roofs: boolean; wires: number;
    /** Metres: edge of a square of houses that is drawn with one call. Small squares draw fewer houses behind the camera and far away, large ones need fewer calls. */ houseTile: number;
    /** The same for the simple forms of shops, poles and carts. */ formTile: number };
  /** Metres at which fog hides 95 percent in clear weather. */
  fogReach: number;
  vehicleLod: number;
  /** Realistic people with all their triangles and the inside of hems and sleeves. Without it they cost a phone about 1.5 ms less per frame. */
  finePeople: boolean;
  /** The same for everybody but the main character, with single strands of hair: a second draw call for each kind of person. */
  fineCrowd: boolean;
  personLod: number;
  /** Metres from which two very simple bodies stand in for all people. */
  personCrowd: number;
  /** Most passengers drawn in one open vehicle. */
  riders: number;
  crops: { reach: number; cap: number };
  /** Grass, weeds, stones and litter: metres around the camera, and the most that are drawn. */
  cover: { reach: number; cap: number };
  /** Trees with half of their leaf cards. */
  thinTrees: boolean;
  lamps: number;
  /** Share of the full number of people and vehicles. Missions never depend on it. */
  density: number;
  effects: { particles: number; emit: number; rain: number; dust: number; clouds: boolean };
}

export const QUALITY: Readonly<Record<Quality, QualityProfile>> = {
  low: {
    pixelCap: 1.5, anisotropy: 4, textures: { file: 512, albedo: 512, detail: 0, signs: 'sign_atlas_min' }, normalScale: '0.8', shadow: { size: 1024, width: 64, bias: 0.12, casters: 42, live: false, taps: 1, radius: 1 }, sky: 'sky_low', screen: { bloom: 0, rays: false, motion: false, mirror: 0 },
    city: { lod0: 34, lod1: 130, landmark0: 90, far: 650, roofs: false, wires: 110, houseTile: 60, formTile: 55 }, fogReach: 600, vehicleLod: 26, finePeople: false, fineCrowd: false, personLod: 9, personCrowd: 16, riders: 2,
    crops: { reach: 24, cap: 380 }, cover: { reach: 15, cap: 340 }, thinTrees: true, lamps: 16, density: 0.325, effects: { particles: 260, emit: 0.35, rain: 350, dust: 9, clouds: true },
  },
  medium: {
    pixelCap: 1.75, anisotropy: 8, textures: { file: 512, albedo: 512, detail: 256, signs: 'sign_atlas_low' }, normalScale: '0.8', shadow: { size: 2048, width: 80, bias: 0.09, casters: 60, live: true, taps: 5, radius: 1.6 }, sky: 'sky', screen: { bloom: 2, rays: true, motion: false, mirror: 0 },
    city: { lod0: 48, lod1: 190, landmark0: 130, far: 1100, roofs: false, wires: 240, houseTile: 80, formTile: 45 }, fogReach: 1050, vehicleLod: 42, finePeople: true, fineCrowd: false, personLod: 13, personCrowd: 28, riders: 3,
    crops: { reach: 38, cap: 900 }, cover: { reach: 24, cap: 1000 }, thinTrees: false, lamps: 70, density: 0.53, effects: { particles: 620, emit: 0.65, rain: 900, dust: 18, clouds: true },
  },
  high: {
    pixelCap: 2, anisotropy: 8, textures: { file: 1024, albedo: 1024, detail: 512, signs: 'sign_atlas' }, normalScale: '1.0', shadow: { size: 4096, width: 140, bias: 0.06, casters: 110, live: true, taps: 12, radius: 3.2 }, sky: 'sky', screen: { bloom: 4, rays: true, motion: true, mirror: 0.5 },
    city: { lod0: 95, lod1: 340, landmark0: 260, far: 2600, roofs: true, wires: 240, houseTile: 110, formTile: 150 }, fogReach: 2400, vehicleLod: 90, finePeople: true, fineCrowd: true, personLod: 38, personCrowd: 85, riders: 4,
    crops: { reach: 70, cap: 3200 }, cover: { reach: 44, cap: 3000 }, thinTrees: false, lamps: 70, density: 1, effects: { particles: 1500, emit: 1, rain: 2200, dust: 34, clouds: true },
  },
};

/** Models that exist only to throw shadows are on this layer: the shadow camera sees it, the player's camera does not. */
export const SHADOW_LAYER = 1;
