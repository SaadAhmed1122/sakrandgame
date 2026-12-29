/** GLSL injected into Three.js standard and Lambert materials. Attribute layout: scripts/build_assets.mjs. */

export const COMMON_UNIFORMS = /* glsl */ `
uniform float uTime, uNight, uWet, uWind, uPower;
uniform vec3 uSkyTop, uSkyHorizon;
`;

export const VERT_PARS = /* glsl */ `
attribute vec4 aCol; attribute vec4 aMat; attribute vec4 aInst;
varying vec3 vCol; flat varying vec4 vMat; varying vec2 vT; varying vec3 vW; flat varying vec3 vTint; flat varying vec4 vI;
${COMMON_UNIFORMS}
#ifdef ANIMATED
attribute vec4 aJoint; attribute vec4 aWeight; attribute vec4 aAnim;
uniform highp sampler2D uBones;
mat4 boneRow(int row, int b) {
	vec4 a = texelFetch(uBones, ivec2(b * 3, row), 0), c = texelFetch(uBones, ivec2(b * 3 + 1, row), 0), d = texelFetch(uBones, ivec2(b * 3 + 2, row), 0);
	return mat4(a.x, c.x, d.x, 0., a.y, c.y, d.y, 0., a.z, c.z, d.z, 0., a.w, c.w, d.w, 1.);
}
mat4 skinAt(int row) {
	mat4 m = boneRow(row, int(aJoint.x)) * aWeight.x;
	if (aWeight.y > 0.) m += boneRow(row, int(aJoint.y)) * aWeight.y;
	if (aWeight.z > 0.) m += boneRow(row, int(aJoint.z)) * aWeight.z;
	if (aWeight.w > 0.) m += boneRow(row, int(aJoint.w)) * aWeight.w;
	return m;
}
mat4 kSkin;
#endif
vec3 unpackRgb(float v) { return vec3(floor(v / 65536.), mod(floor(v / 256.), 256.), mod(v, 256.)) / 255.; }
vec3 shutterTint(int i) {
	i = i % 10;
	return i == 0 ? vec3(.21,.026,.012) : i == 1 ? vec3(.34,.27,.147) : i == 2 ? vec3(.04,.12,.025) : i == 3 ? vec3(.06,.12,.187) : i == 4 ? vec3(.16,.12,.21) : i == 5 ? vec3(.012,.073,.18) : i == 6 ? vec3(.32,.147,.016) : i == 7 ? vec3(.022,.147,.16) : i == 8 ? vec3(.147,.13,.11) : vec3(.23,.047,.022);
}
vec3 wallTint(int i) {
	i = i % 12;
	return i == 0 ? vec3(.71,.6,.42) : i == 1 ? vec3(.51,.32,.16) : i == 2 ? vec3(.26,.48,.45) : i == 3 ? vec3(.64,.45,.34) : i == 4 ? vec3(.83,.75,.57) : i == 5 ? vec3(.39,.48,.3) : i == 6 ? vec3(.71,.54,.23) : i == 7 ? vec3(.34,.45,.57) : i == 8 ? vec3(.6,.3,.19) : i == 9 ? vec3(.79,.67,.48) : i == 10 ? vec3(.07,.27,.32) : vec3(.57,.51,.42);
}
`;

export const VERT_BEGIN = /* glsl */ `
vec3 transformed = vec3(position);
#ifdef ANIMATED
	transformed = (kSkin * vec4(transformed, 1.)).xyz;
#endif
vMat = aMat; vT = uv; vI = aInst; vTint = vec3(1.);
vCol = aCol.rgb * aCol.rgb * 2.;
{
	int kind = int(aMat.y + .5), v = int(aInst.x + .5);
	if (kind == 13) vTint = shutterTint(v * 7 + 3);
	else if (kind == 14) vTint = wallTint(v * 5 + 1);
	else if (kind == 15) vTint = mix(vec3(1.), wallTint(v * 5 + 1) * 1.25, .5);
	else if (kind == 10 || kind == 11) { vec3 c = unpackRgb(aInst.z); vTint = c * c; }
	#ifdef USE_INSTANCING
	if (kind == 16) { // animals: uv.x follows the head, uv.y the tail
		float ph = fract(sin(dot(instanceMatrix[3].xz, vec2(12.98, 78.23))) * 43758.5) * 6.28;
		float low = smoothstep(-.2, .7, sin(uTime * .23 + ph)) * .13, nod = sin(uTime * 1.1 + ph * 2.) * .018;
		transformed.y -= uv.x * uv.x * (low - nod); transformed.x += uv.x * sin(uTime * .41 + ph * 3.) * .08 + uv.y * sin(uTime * 2.6 + ph) * .1;
		vTint = v == 0 ? vec3(1.) : v == 1 ? vec3(.36, .17, .075) : v == 2 ? vec3(.06, .05, .045) : vec3(.66, .43, .23);
	}
	#endif
	#ifdef FOLIAGE
	if (kind == 12) {
		vec3 o = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz; float h = min(max(position.y, 0.), 6.);
		transformed.x += sin(uTime * 1.7 + o.x * .6 + o.z * .4) * .014 * h * (.35 + uWind * 1.6);
		transformed.z += cos(uTime * 1.3 + o.z * .7) * .01 * h * (.35 + uWind * 1.6);
		vTint = mix(vec3(.8,.86,.78), vec3(1.14,1.05,.86), fract(sin(dot(instanceMatrix[3].xz, vec2(12.98, 78.23))) * 43758.5));
	}
	#endif
	if (kind == 2) transformed.z += sin(uTime * 2.3 + position.x * 1.4 + aInst.x) * .12 * (.3 + uWind);
}
`;

export const VERT_WORLD = /* glsl */ `
#include <project_vertex>
{ vec4 wp = vec4(transformed, 1.);
#ifdef USE_INSTANCING
	wp = instanceMatrix * wp;
#endif
vW = (modelMatrix * wp).xyz; }
`;

export const FRAG_PARS = /* glsl */ `
precision highp sampler2DArray;
varying vec3 vCol; flat varying vec4 vMat; varying vec2 vT; varying vec3 vW; flat varying vec3 vTint; flat varying vec4 vI;
${COMMON_UNIFORMS}
uniform sampler2DArray tAlb;
uniform sampler2D tMacro, tSign, tBanner, tBill;
#ifdef DETAIL
uniform sampler2DArray tDet;
#endif
#ifdef FOLIAGE
uniform sampler2D tLeaf;
#endif
int kKind; float kRough; vec3 kGlow; vec3 kDet; float kDust; float kLeaf = 1.;
vec4 atlas(sampler2D t, vec2 cells, float cell, vec2 dx, vec2 dy) {
	cell = mod(floor(cell + .5), cells.x * cells.y);
	vec2 o = vec2(mod(cell, cells.x), floor(cell / cells.x));
	return textureGrad(t, (o + clamp(vT, vec2(.004, .012), vec2(.996, .988))) / cells, dx / cells, dy / cells);
}
vec3 perturb(vec3 n, vec3 viewPos, vec2 uv, vec2 d) {
	vec3 q0 = dFdx(viewPos), q1 = dFdy(viewPos); vec2 s0 = dFdx(uv), s1 = dFdy(uv);
	vec3 a = cross(q1, n), b = cross(n, q0), T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y;
	float m = max(dot(T, T), dot(B, B)); float k = m == 0. ? 0. : inversesqrt(m);
	return normalize(n + (T * d.x + B * d.y) * k);
}
`;

/** Replaces <map_fragment>. */
export const FRAG_ALBEDO = /* glsl */ `
kKind = int(vMat.y + .5); kGlow = vec3(0.); kDust = 0.;
vec2 dx = dFdx(vT), dy = dFdy(vT);
vec3 alb;
#ifdef FOLIAGE
if (kKind == 12) { vec4 leaf = textureGrad(tLeaf, vT, dx, dy); 
	#ifdef SOFT_LEAF
	kLeaf = clamp((leaf.a - .42) / max(fwidth(leaf.a), .001) + .5, 0., 1.); if (kLeaf <= 0.) discard;
	#else
	if (leaf.a < .42) discard;
	#endif
	alb = leaf.rgb * vCol * vTint * .86; }
else
#endif
if (kKind >= 1 && kKind <= 3) {
	float cell = vMat.w > 0. ? vMat.w - 1. : vI.x;
	alb = kKind == 1 ? atlas(tSign, vec2(8., 24.), cell, dx, dy).rgb : kKind == 2 ? atlas(tBanner, vec2(1., 8.), cell, dx, dy).rgb : atlas(tBill, vec2(2., 4.), cell, dx, dy).rgb;
	kGlow = alb * (kKind == 1 ? .55 : kKind == 3 ? .7 : 0.) * uNight * uPower;
	alb *= .86;
} else {
	alb = textureGrad(tAlb, vec3(vT, vMat.x), dx, dy).rgb * vCol * vTint;
}
float macro = texture2D(tMacro, vec2(vW.x + vW.z, vW.y + vW.z * .3) * .045).r;
bool isCar = kKind >= 5 && kKind <= 10;
if (!isCar && vMat.x > .5) alb *= mix(.8, 1.16, macro);
if (kKind == 14 || kKind == 15) {
	// Fallen plaster, denser near the ground; the pattern never lines up between walls.
	vec2 q = vec2(vW.x * .83 + vW.z * .71, vW.y);
	float hole = texture2D(tMacro, q * .061 + vI.x * .37).r * .7 + texture2D(tMacro, q * .31).r * .3;
	alb = mix(alb, vec3(.34, .22, .13) * (.7 + macro * .5), smoothstep(.66, .7, hole + smoothstep(2.2, 0., vW.y) * .07) * .8);
}
#ifdef VEHICLE
kDust = smoothstep(1.1, .1, vW.y - vI.w) * .5 * (.6 + macro * .6);
if (kKind != 9) alb = mix(alb, vec3(.36, .27, .17), kDust);
#endif
int flags = int(vI.y + .5);
if (kKind == 4) kGlow = max(vCol, vec3(.3)) * vec3(1., .82, .55) * 2.6 * uNight * uPower;
else if (kKind == 5) kGlow = (flags & 1) != 0 ? vec3(3.4, 3.1, 2.6) : vec3(0.);
else if (kKind == 6) kGlow = vec3(1., .05, .02) * ((flags & 2) != 0 ? 2.6 : (flags & 1) != 0 ? .8 : 0.);
else if (kKind == 7) kGlow = (flags & 4) != 0 && fract(uTime * 2.2) < .5 ? vec3(5., .1, .05) : vec3(0.);
else if (kKind == 8) kGlow = (flags & 4) != 0 && fract(uTime * 2.2) >= .5 ? vec3(.1, .5, 5.) : vec3(0.);
#ifdef LITFRONT
// Bulbs and tube lights under the awnings: warm fill on street fronts after dark.
kGlow += alb * vec3(1., .72, .42) * vI.w * uNight * uPower * smoothstep(5., .5, vW.y) * (.45 + .75 * macro);
#endif
kRough = vMat.z / 200.;
#ifdef DETAIL
kDet = textureGrad(tDet, vec3(vT, vMat.x), dx, dy).xyz;
if (kKind == 12 || (kKind >= 1 && kKind <= 3)) kDet = vec3(.5, .5, 1.);
kRough = clamp(kRough * kDet.z, .05, 1.);
#endif
kRough = mix(kRough, .3, uWet * .55);
diffuseColor.rgb = alb * (1. - uWet * .35);
#ifdef SOFT_LEAF
diffuseColor.a = kLeaf;
#endif
`;

export const FRAG_NORMAL = /* glsl */ `
#if defined(FOLIAGE) && defined(DOUBLE_SIDED)
if (kKind == 12) normal *= faceDirection; // leaf normals follow the crown, not the card
#endif
#ifdef DETAIL
normal = perturb(normal, -vViewPosition, vT, (kDet.xy * 2. - 1.) * vec2(1., 1.) * NORMAL_SCALE);
#endif
`;

/** Replaces <aomap_fragment>: less sky light low on walls, under vehicles and on undersides. */
export const FRAG_AO = /* glsl */ `
{
	float up = dot(normal, (viewMatrix * vec4(0., 1., 0., 0.)).xyz), ao = mix(.72, 1., smoothstep(-.9, .1, up));
#if defined(VEHICLE)
	ao *= mix(.4, 1., smoothstep(.1, .85, vW.y - vI.w));
#elif !defined(ANIMATED)
	if (kKind != 12) ao *= mix(.58, 1., smoothstep(0., 1.5, vW.y + max(up, 0.) * .8));
#endif
	reflectedLight.indirectDiffuse *= ao; reflectedLight.directDiffuse *= mix(1., ao, .3);
}
`;

export const FRAG_OUT = /* glsl */ `
outgoingLight += kGlow;
#ifdef REFLECT
{
	vec3 V = normalize(vViewPosition), R = reflect(-V, normal);
	float up = dot(R, (viewMatrix * vec4(0., 1., 0., 0.)).xyz);
	vec3 sky = mix(uSkyHorizon, uSkyTop, smoothstep(0., .7, up)); sky = mix(uSkyHorizon * .35, sky, smoothstep(-.12, .06, up));
	float f = pow(1. - max(dot(normal, V), 0.), 5.), gloss = (1. - kRough) * (1. - kRough);
	float base = kKind == 9 ? .16 : .04; if (vMat.w > 0. && kKind == 0) base += vMat.w / 255. * .25;
	outgoingLight += sky * (base + (1. - base) * f) * gloss * (1. - kDust);
}
#endif
#include <opaque_fragment>
`;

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
vec3 dirt = texture(tAlb, vec3(p * .37, uDirt)).rgb, dirtFar = texture(tAlb, vec3(p * .061 + .3, uDirt)).rgb;
#endif
dirtFar = mix(dirtFar, vec3(.47, .35, .2), smoothstep(60., 320., dist) * .55);
dirt = mix(dirt, dirtFar, .35 + .45 * smoothstep(20., 120., dist)) * mix(.72, 1.14, m1);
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
} else if (kKind == 21) {
	float fine = texture2D(tMacro, p * .9).r, edge = clamp(vCol.r + (m3 - .5) * .9 + (fine - .5) * .35, 0., 1.);
	float k = smoothstep(.3, .62, edge) * (1. - vMat.w / 255. * smoothstep(.52, .74, m3 + (fine - .5) * .25));
	surf *= mix(.78, 1.2, m1);
	alb = mix(dirt * mix(.85, 1.1, m3), surf, k);
	kN = mix(detD.xy * 2. - 1., det.xy * 2. - 1., k) * mix(1., .1, smoothstep(12., 60., dist)); kRough = mix(.96, det.z, k);
	puddle = uWet * smoothstep(.52, .62, m3);
} else if (kKind == 22) {
	alb = mix(vec3(.028, .024, .01), vec3(.06, .054, .022), texture2D(tMacro, p * .03 + uTime * .004).r);
	kN = (texture2D(tMacro, p * .22 + vec2(uTime * .05, 0.)).xy + texture2D(tMacro, p.yx * .17 - vec2(0., uTime * .04)).xy - 1.) * .16; kRough = .08;
} else {
	alb = surf * vCol * mix(.8, 1.15, m1); kN = (det.xy * 2. - 1.) * smoothstep(60., 10., dist); kRough = det.z;
}
kRough = mix(kRough, .06, puddle); kN *= 1. - puddle;
diffuseColor.rgb = alb * (1. - (kKind == 22 ? 0. : uWet * .45));
`;
export const GROUND_FRAG_NORMAL = /* glsl */ `
normal = perturb(normal, -vViewPosition, vW.xz, vec2(kN.x, kN.y));
`;
export const GROUND_FRAG_OUT = /* glsl */ `
{
	vec3 V = normalize(vViewPosition), R = reflect(-V, normal);
	float up = max(dot(R, (viewMatrix * vec4(0., 1., 0., 0.)).xyz), 0.), f = pow(1. - max(dot(normal, V), 0.), 5.), g = 1. - kRough;
	outgoingLight += mix(uSkyHorizon, uSkyTop, smoothstep(0., .7, up)) * (.03 + .9 * f) * g * g;
}
#include <opaque_fragment>
`;
