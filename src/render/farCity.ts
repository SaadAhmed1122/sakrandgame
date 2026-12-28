import * as THREE from 'three';
import type { CityJson } from '../core/contracts';
import { degToYaw } from '../core/contracts';
import { writeMatrix } from './instancePool';
import type { EnvUniforms } from './materials';

const TILE = 512;
const HEIGHT = (name: string): number => {
  const n = Number(name.slice(-2));
  if (name.startsWith('BLDG_House')) return n <= 6 ? 3.6 : 6.8;
  return n <= 4 || n >= 11 ? 3.8 : n <= 8 ? 7 : 10.2;
};

/** Plain boxes for houses and shops beyond the detailed range, so the town has a skyline. */
export function createFarCity(json: CityJson, env: EnvUniforms, near: number, reach: number): THREE.Group {
  const group = new THREE.Group(), tiles = new Map<string, number[][]>();
  for (const [name, rows] of Object.entries(json.instances)) {
    if (!name.startsWith('BLDG_')) continue;
    const shop = name.startsWith('BLDG_Shop');
    for (const r of rows) {
      const key = `${Math.floor(r[0] / TILE)},${Math.floor(-r[1] / TILE)}`, item = [r[0], -r[1], r[2], shop ? 4 : 9, HEIGHT(name), shop ? 7 : 10, r[4]];
      const list = tiles.get(key); if (list) list.push(item); else tiles.set(key, [item]);
    }
  }
  const material = farMaterial(env, near), box = new THREE.BoxGeometry(1, 1, 1);
  box.translate(0, 0.5, -0.5);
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
    mesh.computeBoundingSphere(); mesh.matrixAutoUpdate = false;
    mesh.userData.reach = reach;
    group.add(mesh);
  }
  return group;
}

export function updateFarCity(group: THREE.Group, camera: THREE.Vector3): void {
  for (const c of group.children) { const s = (c as THREE.InstancedMesh).boundingSphere!; c.visible = s.center.distanceTo(camera) - s.radius < (c.userData.reach as number); }
}

function farMaterial(env: EnvUniforms, near: number): THREE.Material {
  const mat = new THREE.MeshLambertMaterial();
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, env, { uNear: { value: near } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSeed; flat varying float vSeed; varying vec3 vL; varying vec3 vN; uniform float uNear;')
      .replace('#include <begin_vertex>', `vec3 transformed = position; vSeed = aSeed; vL = position * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vN = normal;
      if (distance(instanceMatrix[3].xz, cameraPosition.xz) < uNear - 2.) transformed = vec3(0.);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nflat varying float vSeed; varying vec3 vL; varying vec3 vN; uniform float uNight, uPower;')
      .replace('#include <map_fragment>', `float r = fract(sin(vSeed * 12.9898) * 43758.5); vec3 wall = mix(vec3(.42,.29,.17), vec3(.62,.52,.38), r); if (r > .8) wall = mix(wall, vec3(.25,.42,.42), .5);
      if (vN.y > .5) wall = vec3(.4,.32,.22); else { float win = step(.55, fract(vL.x * .5)) * step(.35, fract(vL.y / 3.2)) * step(fract(vL.y / 3.2), .75); wall *= 1. - win * .55; if (vSeed > 99. && vL.y < 2.8 && vN.z > .5) wall = mix(vec3(.12,.1,.09), vec3(.2,.16,.12), r); }
      diffuseColor.rgb = wall;`)
      .replace('#include <opaque_fragment>', 'outgoingLight += wall * vec3(1., .68, .36) * uNight * uPower * step(.6, r) * step(vN.y, .5) * .6;\n#include <opaque_fragment>');
  };
  return mat;
}
