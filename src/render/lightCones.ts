import * as THREE from 'three';
import type { EnvUniforms } from './materials';

/** Light that can be seen in dusty or wet air: a cone under a lamp or in front of a car, with a glow around the bulb. One draw call for all of a kind. */
export function coneMaterial(env: EnvUniforms, lamp: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uNight: env.uNight, uWet: env.uWet, uHaze: env.uHaze, uPower: lamp ? env.uPower : { value: 1 }, uColor: { value: lamp ? new THREE.Color(1, 0.72, 0.4) : new THREE.Color(1, 0.92, 0.76) }, uStrength: { value: lamp ? 0.2 : 0.15 } },
    vertexShader: /* glsl */ `
attribute float aHalo; ${lamp ? '' : 'attribute vec4 aInst; '}uniform float uWet; flat varying float vTail; varying vec2 vU; varying float vEdge, vFar; flat varying float vHalo;
void main() {
	vU = uv; vHalo = abs(aHalo); vTail = 0.; mat4 mv = viewMatrix * instanceMatrix; vec3 at = position;
${lamp ? '' : '\tif (aHalo < 0.) { at.z -= aInst.x; vTail = 1. + aInst.y; } // red lamps at the back, brighter while braking\n'}	vec4 p = mv * vec4(at, 1.);
	if (vHalo > .3) { p.xy += (uv * 2. - 1.) * vHalo; if (vTail > 0. && uv.y < .5) p.y -= uWet * .9; vEdge = 1.; p.z += .3; } // on a wet road the red light runs down in a streak
	else vEdge = abs(dot(normalize(mat3(mv) * normal), normalize(-p.xyz)));
	vFar = exp(p.z * .012) * smoothstep(1., 4., -p.z); gl_Position = projectionMatrix * p;
}`,
    fragmentShader: /* glsl */ `
varying vec2 vU; varying float vEdge, vFar; flat varying float vHalo, vTail; uniform float uNight, uWet, uHaze, uPower, uStrength; uniform vec3 uColor;
void main() {
	float a = vHalo > .3 ? pow(max(0., 1. - length(vU * 2. - 1.)), 2.6) * 3. : pow(vEdge, 1.6) * pow(vU.y, 1.7);
	gl_FragColor = vec4((vTail > 0. ? vec3(1., .06, .03) * vTail * 1.6 : uColor) * a * vFar * uStrength * (.55 + uWet * .7 + uHaze * .9) * uNight * uPower, 1.);
}`,
  });
}

/** Under a street lamp, 7 m high. */
export const lampCone = (): THREE.BufferGeometry => withHalos(new THREE.CylinderGeometry(0.22, 3.3, 6.8, 18, 1, true).translate(0, 3.5, 0), [[0, 6.9, 0]], 1.5);

/** Two beams from the front of a vehicle, which looks along +Z. */
export function headCone(): THREE.BufferGeometry {
  const one = (x: number): THREE.BufferGeometry => new THREE.CylinderGeometry(0.1, 1.15, 9, 12, 1, true).translate(0, -4.5, 0).rotateX(-Math.PI / 2 + 0.05).translate(x, 0, 0);
  return withHalos(withHalos(join([one(-0.5), one(0.5)]), [[-0.5, 0, 0.05], [0.5, 0, 0.05]], 0.55), [[-0.62, 0.05, -0.05], [0.62, 0.05, -0.05]], -0.42);
}

function withHalos(g: THREE.BufferGeometry, at: [number, number, number][], size: number): THREE.BufferGeometry {
  if (!g.getAttribute('aHalo')) g.setAttribute('aHalo', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count), 1));
  return join([g, ...at.map((p) => {
    const q = new THREE.PlaneGeometry(0, 0).translate(...p); q.setAttribute('aHalo', new THREE.BufferAttribute(new Float32Array(4).fill(size), 1)); return q;
  })]);
}

function join(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry(), index: number[] = []; let base = 0;
  for (const p of parts) { const n = p.getAttribute('position').count; for (const i of p.getIndex()!.array) index.push(i + base); base += n; }
  for (const [name, a] of Object.entries(parts[0]!.attributes)) out.setAttribute(name, new THREE.BufferAttribute(Float32Array.from(parts.flatMap((p) => [...p.getAttribute(name).array])), a.itemSize));
  return out.setIndex(index);
}
