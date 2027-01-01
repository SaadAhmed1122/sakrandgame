import spec from './materials.json';
import { COMMON_UNIFORMS, SKY_PHOTO } from './shaders';

/** GLSL of roads, soil and water: injected into the ground material, see materials.ts. */
export const GROUND_VERT_BEGIN = /* glsl */ `
vec3 transformed = vec3(position);
vMat = aMat; vT = uv; vCol = aCol.rgb * aCol.rgb * 2.; vW = (modelMatrix * vec4(position, 1.)).xyz;
`;
/** Layers lie 1 to 4 cm apart, too little for the depth buffer far away, so each order is pulled towards the camera. */
export const GROUND_VERT_PROJECT = /* glsl */ `
#include <project_vertex>
gl_Position.z -= aCol.a * 16. * .00002 * gl_Position.w;
`;
export const GROUND_VERT_PARS = /* glsl */ `
attribute vec4 aCol; attribute vec4 aMat;
varying vec3 vCol; flat varying vec4 vMat; varying vec2 vT; varying vec3 vW;
${COMMON_UNIFORMS}
`;
export const GROUND_FRAG_PARS = /* glsl */ `
precision highp sampler2DArray;
varying vec3 vCol; flat varying vec4 vMat; varying vec2 vT; varying vec3 vW;
${COMMON_UNIFORMS}
uniform sampler2DArray tAlb; uniform sampler2D tMacro; uniform float uDirt;
${SKY_PHOTO}
#ifdef MIRROR
uniform sampler2D tMirror; uniform float uMirror; uniform vec2 uScreen;
#endif
#ifdef DETAIL
uniform sampler2DArray tDet;
#endif
int kKind; float kRough; vec2 kN;
vec3 perturb(vec3 n, vec3 viewPos, vec2 uv, vec2 d) {
	vec3 q0 = dFdx(viewPos), q1 = dFdy(viewPos); vec2 s0 = dFdx(uv), s1 = dFdy(uv);
	vec3 a = cross(q1, n), b = cross(n, q0), T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y;
	float m = max(dot(T, T), dot(B, B)); float k = m == 0. ? 0. : inversesqrt(m);
	return normalize(n + (T * d.x + B * d.y) * k);
}
`;
export const GROUND_FRAG_ALBEDO = /* glsl */ `
kKind = int(vMat.y + .5); kN = vec2(0.); kRough = 1.;
vec2 p = vW.xz; float dist = length(vViewPosition);
#ifdef DETAIL
float m1 = texture2D(tMacro, p * .0042).r, m2 = texture2D(tMacro, p * .021 + .5).r, m3 = texture2D(tMacro, p * .0291).r * .5 + texture2D(tMacro, vec2(p.y * .8 - p.x * .6, p.x * .8 + p.y * .6) * .0173).r * .3 + texture2D(tMacro, vec2(p.x * .28 + p.y * .96, p.y * .28 - p.x * .96) * .127).r * .2;
vec3 dirt = texture(tAlb, vec3(p * .37, uDirt)).rgb, dirtFar = mix(texture(tAlb, vec3(p * .061 + .3, uDirt)).rgb, texture(tAlb, vec3(vec2(p.x * .8 - p.y * .6, p.x * .6 + p.y * .8) * .0233, uDirt)).rgb, smoothstep(.35, .65, m2));
#else
float m1 = texture2D(tMacro, p * .0042).r, m2 = texture2D(tMacro, p * .021 + .5).r, m3 = texture2D(tMacro, p * .0373).r * .7 + m2 * .3;
vec3 dirt = texture(tAlb, vec3(p * .37, uDirt)).rgb, dirtFar = vec3(.474, .347, .178); // the average of that texture: the ground is a phone's most expensive surface
#endif
dirtFar = mix(dirtFar, vec3(.47, .35, .2), smoothstep(60., 320., dist) * .55);
dirt = mix(dirt, dirtFar, .35 + .45 * smoothstep(20., 120., dist)) * mix(.66, 1.14, m1) * mix(vec3(.8, .79, .76), vec3(1.06), smoothstep(.3, .62, m2 * .6 + m3 * .4)); // trodden and washed-out places
vec3 surf = texture(tAlb, vec3(vT, vMat.x)).rgb;
#ifdef DETAIL
vec3 det = texture(tDet, vec3(vT, vMat.x)).xyz, detD = texture(tDet, vec3(p * .37, uDirt)).xyz;
#else
vec3 det = vec3(.5, .5, .85), detD = vec3(.5, .5, .97);
#endif
vec3 alb; float puddle = 0.;
if (kKind == 20) {
	float grass = smoothstep(.5, .74, m2 * .6 + (1. - m1) * .45);
	alb = mix(dirt, dirt * vec3(.6, .72, .4), grass * .6);
	kN = (detD.xy * 2. - 1.) * mix(1., .1, smoothstep(10., 70., dist)); kRough = .97;
	puddle = uWet * smoothstep(.62, .74, 1. - m2);
} else if (kKind == 21 || kKind == 25) {
	// Broken edges: large bites, small crumbs, and sand that the wind has carried onto the road.
	float rim = 1. - vCol.r;
#ifdef DETAIL
	float fine = texture2D(tMacro, p * .9).r, bite = .5;
	if (rim > .002) bite = textureLod(tMacro, p * .137 + .2, max(0., log2(dist * .06))).r;
#else
	float fine = texture2D(tMacro, p * .9).r, bite = fine * .5 + m2 * .5; // no further texture here: on a phone the road fills half the screen
#endif
	float edge = clamp(vCol.r + ((m3 - .5) * 1. + (bite - .5) * 1.7 + (fine - .5) * 1.1) * smoothstep(0., .3, rim + .02), 0., 1.), drift = smoothstep(1., .5, edge) * .5;
	float k = smoothstep(.34, .5, edge) * (1. - drift * (.55 + .9 * fine)) * (1. - vMat.w / 255. * smoothstep(.52, .74, m3 + (fine - .5) * .25));
	surf *= mix(.78, 1.2, m1);
	if (kKind == 25) surf = vec3(dot(surf, vec3(.4, .4, .2))) * vec3(.92, .89, .82); // the same blocks, cast from grey concrete
	if (int(vMat.x + .5) == ${spec.layers.indexOf('Asphalt')}) surf *= vec3(1.62, 1.5, 1.32); // bleached by the sun and dusty, not fresh tar
	alb = mix(dirt * mix(.85, 1.1, m3), surf, k);
	kN = mix(detD.xy * 2. - 1., det.xy * 2. - 1., k) * mix(1., .1, smoothstep(12., 60., dist)); kRough = mix(.96, det.z, k);
	puddle = uWet * smoothstep(.52, .62, m3);
} else if (kKind == 22) {
	alb = mix(vec3(.028, .024, .01), vec3(.06, .054, .022), texture2D(tMacro, p * .03 + uTime * .004).r);
	kN = (texture2D(tMacro, p * .22 + vec2(uTime * .05, 0.)).xy + texture2D(tMacro, p.yx * .17 - vec2(0., uTime * .04)).xy - 1.) * .16; kRough = .08;
} else if (kKind == 24) {
	float at = vT.y / 1.1, soft = clamp(dist * .004, .01, .5), block = smoothstep(.25 - soft, .25 + soft, abs(fract(at) - .5));
	alb = mix(vec3(.028, .027, .026), vec3(.56, .37, .035), block) * mix(.72, 1.1, m1); // black and yellow blocks
	alb = mix(alb, dirt * .8, .12 + .6 * smoothstep(.5, .72, m3)); // chipped and dusty
	kN = (det.xy * 2. - 1.) * smoothstep(40., 8., dist); kRough = .9;
} else {
	alb = surf * vCol * mix(.8, 1.15, m1);
	if (vMat.x < .5 && vCol.r > .5) alb = mix(alb * .82, vec3(.17, .155, .13), smoothstep(.5, .66, m3) * .85); // road paint, worn off in places
	kN = (det.xy * 2. - 1.) * smoothstep(60., 10., dist); kRough = det.z;
}
float film = kKind == 20 ? puddle : kKind == 22 ? 0. : uWet * mix(.5, 1., puddle); // water on the ground: a thin film on roads, more where it collects
kRough = mix(mix(kRough, .32, film * .8), .06, puddle); kN *= 1. - max(puddle, film * .6);
diffuseColor.rgb = alb * (1. - (kKind == 22 ? 0. : uWet * .45));
`;
export const GROUND_FRAG_NORMAL = /* glsl */ `
normal = perturb(normal, -vViewPosition, vW.xz, vec2(kN.x, kN.y));
`;
export const GROUND_FRAG_OUT = /* glsl */ `
{
	vec3 V = normalize(vViewPosition), R = reflect(-V, normal);
	float f = pow(1. - max(dot(normal, V), 0.), 5.), g = 1. - kRough;
	vec3 r = inverseTransformDirection(R, viewMatrix); r.y = max(r.y, 0.);
	vec3 sky = uWet > .02 || kKind == 22 ? skySeen(r) : mix(uSkyHorizon, uSkyTop, smoothstep(0., .7, r.y));
#ifdef MIRROR
	if (uMirror > 0. && film > .01) {
		vec2 at = gl_FragCoord.xy / uScreen; at.x = 1. - at.x;
		float drop = texture2D(tMacro, p * 1.9 + vec2(uTime * .13, 0.)).r - texture2D(tMacro, p.yx * 1.7 - vec2(0., uTime * .11)).r;
		at += (kN * .05 + drop * vec2(.012, .02) * (1. - puddle * .6)) * uMirror;
		vec4 m = texture2D(tMirror, clamp(at, .002, .998));
		outgoingLight = mix(outgoingLight, mix(sky, m.rgb, m.a), film * uMirror * (.26 + .7 * f));
		sky *= 1. - film * uMirror;
	}
#endif
	outgoingLight += sky * (.03 + .17 * film + .2 * puddle + .9 * f) * g * g; // a wet road shows the sky even from above
}
#include <opaque_fragment>
`;
