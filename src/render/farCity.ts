import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { CityJson } from '../core/contracts';
import { degToYaw } from '../core/contracts';
import { writeMatrix } from './instancePool';
import type { EnvUniforms } from './materials';
import { StillGroup } from './tiles';

const TILE = 512;
const HEIGHT = (name: string): number => {
  const n = Number(name.slice(-2));
  if (name.startsWith('BLDG_House')) return n <= 6 ? 3.6 : 6.8;
  return n <= 4 || n >= 11 ? 3.8 : n <= 8 ? 7 : 10.2;
};

/** Plain boxes for houses and shops beyond the detailed range, so the town has a skyline. */
export function createFarCity(json: CityJson, env: EnvUniforms, near: number, roofs: boolean): StillGroup<THREE.InstancedMesh> {
  const group = new StillGroup<THREE.InstancedMesh>(), tiles = new Map<string, number[][]>();
  for (const [name, rows] of Object.entries(json.instances)) {
    if (!name.startsWith('BLDG_')) continue;
    const shop = name.startsWith('BLDG_Shop');
    for (const r of rows) {
      const key = `${Math.floor(r[0] / TILE)},${Math.floor(-r[1] / TILE)}`, item = [r[0], -r[1], r[2], shop ? 4 : 9, HEIGHT(name), shop ? 7 : 10, r[4]];
      const list = tiles.get(key); if (list) list.push(item); else tiles.set(key, [item]);
    }
  }
  const material = farMaterial(env, near), box = houseBox(roofs);
  const m = new Float32Array(16);
  for (const list of tiles.values()) {
    const g = box.clone(), mesh = new THREE.InstancedMesh(g, material, list.length), seed = new Float32Array(list.length);
    list.forEach((it, i) => {
      writeMatrix(m, 0, it[0]!, 0, it[1]!, degToYaw(it[2]!), 1);
      const o = i * 16, a = mesh.instanceMatrix.array as Float32Array;
      for (let k = 0; k < 16; k++) a[o + k] = m[k]! * (k < 3 ? it[3]! : k > 3 && k < 7 ? it[4]! : k > 7 && k < 11 ? it[5]! : 1);
      seed[i] = it[6]! + (it[3]! < 5 ? 100 : 0);
    });
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 1));
    mesh.computeBoundingSphere(); group.put(mesh);
  }
  return group;
}

/** To the houses of a tile. */
export const toHouses = (m: THREE.InstancedMesh, at: THREE.Vector3): number => m.boundingSphere!.center.distanceTo(at) - m.boundingSphere!.radius;

/** A house of one metre each way without its floor, which nobody sees. With a room on the roof its points stand above 1. */
function houseBox(roofs: boolean): THREE.BufferGeometry {
  const open = (w: number, h: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry => {
    const g = new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), index = [...g.index!.array];
    index.splice(18, 6); g.setIndex(index); g.deleteAttribute('uv'); // faces: right, left, top, bottom, front, back
    return g;
  };
  const body = open(1, 1, 1, 0, 0, -0.5);
  return roofs ? mergeGeometries([body, open(0.36, 0.34, 0.3, 0.24, 1, -0.75)]) : body;
}

/** What is the same on a whole wall is worked out per corner: a phone fills thousands of pixels with it. */
const VERT_HEAD = `attribute float aSeed; flat varying float vSeed; flat varying float vTall; flat varying vec3 vWall; flat varying vec3 vN; varying vec3 vL; uniform float uNear;
float rnd(float n) { return fract(sin(n * 12.9898) * 43758.5); }
/** Paint and bare walls as they are common in the town. */
vec3 paint(float r) {
	return r < .24 ? vec3(.44, .27, .15) : r < .44 ? vec3(.36, .34, .30) : r < .64 ? vec3(.60, .49, .33) : r < .78 ? vec3(.66, .63, .56) : r < .86 ? vec3(.26, .40, .37) : r < .93 ? vec3(.40, .17, .12) : vec3(.55, .38, .32);
}`;
/** The room keeps its height on every house, and some houses have none. */
const VERT = `vec3 transformed = position, len = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
if (position.y > 1.001) transformed.y = 1. + step(.45, fract(aSeed * .377)) * 2.3 / len.y;
vSeed = aSeed; vTall = len.y; vL = transformed * len; vN = normal; float r = rnd(aSeed);
vWall = normal.y > .5 ? mix(vec3(.38, .31, .22), vec3(.46, .41, .33), r) : paint(r) * (.86 + .28 * rnd(aSeed + 3.));
if (distance(instanceMatrix[3].xz, cameraPosition.xz) < uNear - 2.) transformed = vec3(0.);`;

const FRAG_HEAD = `flat varying float vSeed; flat varying float vTall; flat varying vec3 vWall; flat varying vec3 vN; varying vec3 vL; uniform float uNight, uPower; float kLit;
float rnd(float n) { return fract(sin(n * 12.9898) * 43758.5); }`;
/** Seed 98: a wall without windows. 100 and more: a shop. Windows sit in cells of 2.4 x 3.3 metres. Far away, where a window is smaller than a pixel, only its average is left, so nothing flickers. */
const FRAG = `float side = abs(vN.x), along = side > .5 ? vL.z : vL.x, sharp = 1. - smoothstep(.35, 1.1, fwidth(vL.y) + fwidth(along));
vec3 wall = vWall; kLit = 0.;
if (vN.y < .5) {
	float stain = .5 + .5 * sin(along * 2.1 + vSeed);
	wall *= 1. - .22 * stain * smoothstep(vTall - 2.6, vTall, vL.y) - .16 * smoothstep(1.4, 0., vL.y);
	wall *= 1. - .35 * sharp * smoothstep(.16, .06, abs(vL.y - vTall + .75));
	vec2 cell = vec2(along / 2.4, vL.y / 3.3), f = fract(cell); float id = rnd(dot(floor(cell), vec2(7.3, 31.7)) + vSeed + side * 5.);
	float has = step(side > .5 ? .72 : .3, id) * step(vL.y, vTall - .9) * step(.5, abs(vSeed - 98.)), win = step(.27, f.x) * step(f.x, .73) * step(.32, f.y) * step(f.y, .74);
	float frame = step(.21, f.x) * step(f.x, .79) * step(.26, f.y) * step(f.y, .8);
	wall = mix(wall, wall * 1.3, frame * has * sharp); wall = mix(wall, vec3(.07, .075, .08), mix(.16, win, sharp) * has);
	kLit = mix(.16, win, sharp) * has * step(.62, fract(id * 17.3));
	if (vSeed > 99. && vL.y < 2.8 && vN.z > .5) { wall = vec3(.16, .13, .105); kLit = .3 * step(.5, fract(vSeed * .37)); }
}
diffuseColor.rgb = wall;`;

/** Houses with real outlines, see houseFar.ts: place, colour and length along the wall are in their corners. 80 numbers are one metre. */
const OUTLINE_HEAD = 'attribute vec2 aAt; attribute vec4 aWall; flat varying float vSeed; flat varying float vTall; flat varying vec3 vWall; flat varying vec3 vN; varying vec3 vL;';
const OUTLINE = `vec3 transformed = position; float flatTop = step(.5, normal.y);
vSeed = floor(aWall.w * 255. + .5); vTall = aAt.y / 80.; vL = vec3(aAt.x, position.y, 0.) / 80.; vN = vec3(0., flatTop, 1. - flatTop); vWall = aWall.rgb * aWall.rgb;`;

/** `near`: boxes closer than this disappear. Null: the material of houses with real outlines. */
export function farMaterial(env: EnvUniforms, near: number | null): THREE.Material {
  const mat = new THREE.MeshLambertMaterial(), outline = near === null;
  mat.customProgramCacheKey = () => (outline ? 'farOutline' : 'farCity');
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, env, { uNear: { value: near ?? 0 } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${outline ? OUTLINE_HEAD : VERT_HEAD}`).replace('#include <begin_vertex>', outline ? OUTLINE : VERT);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FRAG_HEAD}`).replace('#include <map_fragment>', FRAG)
      .replace('#include <opaque_fragment>', 'outgoingLight += vec3(1., .66, .32) * kLit * uNight * uPower * .75;\n#include <opaque_fragment>');
  };
  return mat;
}
