/** GLSL injected into Three.js standard and Lambert materials. Attribute layout: scripts/build_assets.mjs. */

export const COMMON_UNIFORMS = /* glsl */ `
uniform float uTime, uNight, uWet, uWind, uPower;
uniform vec3 uSkyTop, uSkyHorizon;
`;

/** Red: cloud of a fair sky, green: its brightness, blue: brightness of a closed sky. `d` points up. */
export const SKY_PHOTO = /* glsl */ `
uniform sampler2D tSky; uniform float uCloud, uDrift;
vec3 skyPhoto(vec3 d) { return texture2D(tSky, vec2(atan(d.z, d.x) * .159155 + uDrift, asin(clamp(d.y, 0., 1.)) * .63662 + .002)).rgb; }
/** What a smooth surface sees of the sky. */
vec3 skySeen(vec3 d) {
	vec3 c = mix(uSkyHorizon, uSkyTop, smoothstep(0., .7, d.y)), p = skyPhoto(d); float closed = smoothstep(.45, 1., uCloud);
	c = mix(c, uSkyHorizon * mix(.55, 1.25, p.g), p.r * (1. - closed) * smoothstep(0., .15, d.y) * .8);
	return c * mix(1., mix(.6, 1.35, p.b), closed);
}
`;

export const VERT_PARS = /* glsl */ `
attribute vec4 aCol; attribute vec4 aMat; attribute vec4 aInst;
varying vec3 vCol; flat varying vec4 vMat; varying vec2 vT; varying vec3 vW; flat varying vec3 vTint; flat varying vec4 vI;
${COMMON_UNIFORMS}
#ifdef ANIMATED
attribute vec4 aJoint; attribute vec4 aWeight; attribute vec4 aAnim;
varying vec3 vRest;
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
// aAnim.w: how far the upper body bends up to aim, around the lower end of the chest. held.ts does the same with the weapon.
mat4 bendAt(mat4 m) {
	if (aAnim.w == 0.) return m;
	float up = 0.;
	for (int i = 0; i < 4; i++) { int j = int(aJoint[i]); up += aWeight[i] * (j == 1 ? .4 : j > 1 && j < 13 ? 1. : 0.); }
	if (up == 0.) return m;
	vec3 p = (boneRow(int(aAnim.y), 2) * vec4(0., 1.22, -.01, 1.)).xyz;
	float a = aAnim.w * min(up, 1.), c = cos(a), s = sin(a);
	mat4 r = mat4(1., 0., 0., 0., 0., c, -s, 0., 0., s, c, 0., 0., p.y - p.y * c - p.z * s, p.z + p.y * s - p.z * c, 1.);
	return r * m;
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
	if (aInst.y > 0. && aMat.y > 16.5) { // faces.ts: whole part how far the lids are closed, rest how far the mouth is open; scripts/face_codes.mjs marks the points
		float shut = floor(aInst.y) / 15., talk = fract(aInst.y);
		if (aMat.y > 18.5) transformed.z -= shut * .0035;
		else if (aMat.w > 127.) transformed += vec3(0., -.0085, -.0025) * talk * (aMat.w - 128.) / 120.;
		else transformed += vec3(0., -1., .06) * shut * aMat.w * .00012;
	}
	vRest = transformed; // where the point is on a person who stands still: folds and strands keep their place
	transformed = (kSkin * vec4(transformed, 1.)).xyz;
#endif
vMat = aMat; vT = uv; vI = aInst; vTint = vec3(1.);
#ifdef ANIMATED
vI.y = 0.;
#endif
vCol = aCol.rgb * aCol.rgb * 2.;
{
	int kind = int(aMat.y + .5), v = int(aInst.x + .5);
	if (kind == 13) vTint = shutterTint(v * 7 + 3);
	else if (kind == 14) vTint = wallTint(v * 5 + 1);
	else if (kind == 15) vTint = mix(vec3(1.), wallTint(v * 5 + 1) * 1.25, .5);
	else if (kind == 10 || kind == 11 || kind == 24) { vec3 c = unpackRgb(aInst.z); vTint = c * c; }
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
#ifdef REFLECT
${SKY_PHOTO}
#endif
#ifdef DETAIL
uniform sampler2DArray tDet;
#endif
#ifdef FOLIAGE
uniform sampler2D tLeaf;
#endif
#ifdef ANIMATED
varying vec3 vRest;
float kFold = 0., kHair = 0., kSkinny = 0., kOpen = 1.;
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
	vec4 pic = textureGrad(tAlb, vec3(vT, vMat.x), dx, dy);
	#ifdef STRANDS
	if (kKind == 18) { kLeaf = clamp((pic.a - .4) / max(fwidth(pic.a), .001) + .5, 0., 1.); if (kLeaf <= 0.) discard; pic.rgb = mix(vec3(.018, .013, .0105), pic.rgb, smoothstep(.55, .95, pic.a)); } // where a strand ends, its colour in the picture is lost
	#endif
	alb = pic.rgb * vCol * vTint;
}
float macro = texture2D(tMacro, vec2(vW.x + vW.z, vW.y + vW.z * .3) * .045).r;
bool isCar = kKind >= 5 && kKind <= 10;
if (!isCar && kKind < 17 && vMat.x > .5) alb *= mix(.8, 1.16, macro);
if (kKind == 14 || kKind == 15) {
	// Fallen plaster, denser near the ground; the pattern never lines up between walls.
	vec2 q = vec2(vW.x * .83 + vW.z * .71, vW.y);
	float hole = texture2D(tMacro, q * .061 + vI.x * .37).r * .7 + texture2D(tMacro, q * .31).r * .3;
	alb = mix(alb, vec3(.34, .22, .13) * (.7 + macro * .5), smoothstep(.66, .7, hole + smoothstep(2.2, 0., vW.y) * .07) * .8);
}
#ifdef ANIMATED
if (kKind >= 17) { // photographed skin and draped cloth: everything is in the picture
	kSkinny = kKind == 17 ? 1. : 0.; kHair = kKind == 18 ? 1. : 0.;
} else if (kKind == 11 || vMat.x > .5) {
	// Folds hang down, closer together and deeper towards the hem.
	float hang = smoothstep(1.45, .5, vRest.y);
	kFold = texture2D(tMacro, vec2(vRest.x * 2.9 + vRest.z * 2.3, vRest.y * .5)).r * .65 + texture2D(tMacro, vec2(vRest.x * 5.3 - vRest.z * 4.7, vRest.y * .9 + .4)).r * .35;
	alb *= mix(1., .62 + .76 * smoothstep(.25, .75, kFold), .45 + .4 * hang);
} else {
	float lum = dot(vCol, vec3(.3, .6, .1)), warm = (vCol.r - vCol.b) / max(vCol.r, .001);
	kHair = smoothstep(1.4, 1.48, vRest.y) * smoothstep(.06, .035, lum) * smoothstep(.12, .25, warm); // hair is a warm black, scarves are not
	kSkinny = (1. - kHair) * smoothstep(.3, .45, warm) * smoothstep(.06, .12, lum);
	float around = atan(vRest.x, vRest.z + .02), strand = texture2D(tMacro, vec2(around * 5.1 + vRest.y * .9, vRest.y * 1.6)).r * .5 + texture2D(tMacro, vec2(around * 13.7 - vRest.y * .5, vRest.y * 2.3 + .3)).r * .5;
	alb *= mix(1., .55 + .8 * smoothstep(.28, .72, strand), kHair);
	kFold = strand * kHair * .1;
	float trim = (1. - kHair) * (1. - kSkinny) * smoothstep(1.46, 1.4, vRest.y) * smoothstep(.12, .3, vRest.y); // waistcoats and trousers: a few soft creases
	float crease = texture2D(tMacro, vec2(vRest.x * 1.7 + vRest.z * 1.3, vRest.y * .8)).r;
	alb *= mix(1., .74 + .5 * crease, trim); kFold += crease * trim * .8;
	alb *= mix(vec3(1.), mix(vec3(.9, .86, .84), vec3(1.07, 1.05, 1.04), texture2D(tMacro, vRest.xy * 5. + vRest.z).r), kSkinny);
}
#endif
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
#if defined(SOFT_LEAF) || defined(STRANDS)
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
#ifdef ANIMATED
{ // folds and strands as relief, on every level
	vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), a = cross(sy, normal), b = cross(normal, sx); float det = dot(sx, a);
	vec3 g = sign(det) * (dFdx(kFold) * a + dFdy(kFold) * b) * .022;
	normal = normalize(abs(det) * normal - g * smoothstep(14., 6., vViewPosition.z));
}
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
#ifdef ANIMATED
	// Light travels a little way through skin and comes out warm; hair shines in a band across the strands.
	reflectedLight.indirectDiffuse *= mix(vec3(1.), vec3(1.22, 1.03, .96), kSkinny);
	float rim = 1. - min(abs(dot(normal, normalize(vViewPosition))), 1.); // abs: the inner side of lips and hems faces away and is no edge
	kOpen = kKind == 17 ? smoothstep(.15, .5, vCol.r) : 1.; // the packer darkens skin inside the mouth: no sky and no lamp is mirrored there
	reflectedLight.directSpecular *= kOpen; rim *= kOpen;
	reflectedLight.indirectDiffuse += uSkyHorizon * (kHair * smoothstep(.2, .8, up) * (kKind == 18 ? .004 : .016 * (.4 + kFold * 4.)) + (kKind == 11 || kKind == 24 ? .05 : .02) * rim * rim * rim) * ao;
#endif
}
`;

export const FRAG_OUT = /* glsl */ `
outgoingLight += kGlow;
#ifndef REFLECT
outgoingLight += uSkyHorizon * .012; // what rough surfaces throw back from the sky; the other levels compute it
#endif
#ifdef REFLECT
{
	vec3 V = normalize(vViewPosition), R = reflect(-V, normal);
	float up = dot(R, (viewMatrix * vec4(0., 1., 0., 0.)).xyz);
	vec3 sky = mix(uSkyHorizon * .35, skySeen(inverseTransformDirection(R, viewMatrix)), smoothstep(-.12, .06, up));
	float f = pow(1. - min(abs(dot(normal, V)), 1.), 5.), gloss = (1. - kRough) * (1. - kRough);
#ifdef ANIMATED
	gloss *= kOpen;
#endif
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
vec3 dirt = texture(tAlb, vec3(p * .37, uDirt)).rgb, dirtFar = texture(tAlb, vec3(p * .061 + .3, uDirt)).rgb;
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
	outgoingLight += sky * (.03 + .9 * f) * g * g;
}
#include <opaque_fragment>
`;
