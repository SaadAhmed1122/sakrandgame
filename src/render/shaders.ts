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
#ifdef COVER
uniform float uReach;
#endif
// joinedForms.ts: many things in one mesh, already at their place. aSpot: where each stands, from and up to which distance it is drawn (negative: shorter on a slow device).
#ifdef JOINED
attribute vec4 aSpot; uniform vec3 uSpot;
#define ROOT aSpot.xy
#else
#define ROOT instanceMatrix[3].xz
#endif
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
	else if (kind == 26 && aInst.z < .5) vTint = shutterTint(v * 7 + 3); // closed today
	else if (kind == 14) vTint = wallTint(v * 5 + 1);
	else if (kind == 15) vTint = mix(vec3(1.), wallTint(v * 5 + 1) * 1.25, .5);
	else if (kind == 10 || kind == 11 || kind == 24) { vec3 c = unpackRgb(aInst.z); vTint = c * c; }
	#if defined(USE_INSTANCING) || defined(JOINED)
	if (kind == 16) { // animals: uv.x follows the head, uv.y the tail
		float ph = fract(sin(dot(ROOT, vec2(12.98, 78.23))) * 43758.5) * 6.28;
		float low = smoothstep(-.2, .7, sin(uTime * .23 + ph)) * .13, nod = sin(uTime * 1.1 + ph * 2.) * .018;
		transformed.y -= uv.x * uv.x * (low - nod); transformed.x += uv.x * sin(uTime * .41 + ph * 3.) * .08 + uv.y * sin(uTime * 2.6 + ph) * .1;
		vTint = v == 0 ? vec3(1.) : v == 1 ? vec3(.36, .17, .075) : v == 2 ? vec3(.06, .05, .045) : vec3(.66, .43, .23);
	}
	#endif
	#ifdef FOLIAGE
	if (kind == 12) {
		#ifdef JOINED
		vec3 o = position;
		#else
		vec3 o = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz;
		#endif
		float h = min(max(position.y, 0.), 6.);
		transformed.x += sin(uTime * 1.7 + o.x * .6 + o.z * .4) * .014 * h * (.35 + uWind * 1.6);
		transformed.z += cos(uTime * 1.3 + o.z * .7) * .01 * h * (.35 + uWind * 1.6);
		vTint = mix(vec3(.8,.86,.78), vec3(1.14,1.05,.86), fract(sin(dot(ROOT, vec2(12.98, 78.23))) * 43758.5));
	}
	#endif
	#ifdef COVER
	{ // coverRenderer.ts: every instance holds a plant, a stone and a piece of litter; all but one shrink to a point
		vec2 root = instanceMatrix[3].xz; float r = fract(sin(dot(root, vec2(39.3, 11.1))) * 43758.5);
		int want = int(aInst.y + .5), part = int(aMat.w + .5); vMat.w = 0.;
		if (want == 1) { vT.x -= .25; transformed.xz *= 1.1; transformed.y *= .72; }
		else if (want == 0) { transformed.xz *= .8; transformed.y *= .85 + r * .5; }
		if (part != max(0, want - 1)) transformed = vec3(0.);
		transformed *= smoothstep(uReach, uReach * .72, distance(root, cameraPosition.xz));
		if (part == 0) vTint *= want == 1 ? mix(vec3(1.1, 1.05, .9), vec3(1.5, 1.35, 1.), r) : mix(vec3(.8, .74, .62), vec3(1.02, .98, .88), r);
		else if (part == 1) vTint = mix(vec3(.62, .5, .36), vec3(.95, .84, .68), r);
		else vTint = r < .4 ? vec3(.82, .8, .74) : r < .6 ? vec3(.55, .42, .26) : r < .75 ? vec3(.12, .25, .5) : r < .9 ? vec3(.55, .1, .07) : vec3(.1, .34, .16);
	}
	#endif
	if (kind == 2) transformed.z += sin(uTime * 2.3 + position.x * 1.4 + aInst.x) * .12 * (.3 + uWind);
}
#ifdef JOINED
{ float away = distance(ROOT, uSpot.xy), last = aSpot.w < 0. ? -aSpot.w * uSpot.z : aSpot.w; if (away < aSpot.z * uSpot.z || away > last) transformed = vec3(0.); }
#endif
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
uniform sampler2D tMacro, tSign, tBanner, tBill, tGoods;
uniform float uTrade;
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
} else if (kKind == 26) { // goods in a shop, see scripts/blender/buildings/stock.py; lit by its own lamps, dark when the bazaar has closed
	alb = (vI.z < .5 ? vTint * .8 : atlas(tGoods, vec2(4.), vI.z - 1., dx, dy).rgb) * vCol;
	kGlow = vI.z < .5 ? vec3(0.) : alb * vec3(1., .92, .78) * (.12 + .8 * uNight) * uPower * uTrade * mix(.3, 1., min(vI.w, 1.));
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
	if (kKind > 19) { // worn cloth: folds that hang from the shoulders, dyes that sun and washing have dulled, dust of the street at the hem
		float hang = smoothstep(1.5, .6, vRest.y);
		float fold = texture2D(tMacro, vec2(vRest.x * 3.1 + vRest.z * 2.3, vRest.y * .42)).r * .6 + texture2D(tMacro, vec2(vRest.x * 6.7 - vRest.z * 5.3, vRest.y * 1.1 + .4)).r * .4;
		kFold = fold * .8;
		alb *= mix(1., .58 + .8 * smoothstep(.28, .72, fold), .3 + .45 * hang);
		alb = mix(vec3(dot(alb, vec3(.3, .59, .11))), alb, .8) * .95;
		alb = mix(alb, vec3(.36, .27, .17), smoothstep(.75, .05, vRest.y + fold * .25) * .34);
	}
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
	float wrap = (1. - kHair) * (1. - kSkinny) * smoothstep(1.2, 1.4, vRest.y); // scarves, turbans and caps: soft folds, washed colours
	if (wrap > 0.) {
		float turn = texture2D(tMacro, vec2(vRest.x * 4.3 + vRest.z * 3.1, vRest.y * 2.7 - vRest.x * 1.9)).r;
		alb = mix(alb, mix(vec3(dot(alb, vec3(.3, .59, .11))), alb, .76) * (.55 + .6 * smoothstep(.25, .75, turn)), wrap); kFold += turn * wrap * .7;
	}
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
#ifdef ANIMATED // vI.w: light of lamps and shops on this person, see lightOn in nightLights.ts
kGlow += alb * vec3(1., .74, .46) * vI.w * uNight * uPower * mix(.3, .62, smoothstep(.2, 1.7, vRest.y));
#endif
#ifdef LITFRONT
if (kKind == 9) { // a lamp is on behind the windows of some floors; curtains and furniture make it uneven
	float home = fract(sin(vI.x * 91.7 + floor(vW.y / 3.) * 37.3) * 4375.85);
	kGlow += step(home, .3 + vI.w * .4) * (fract(home * 57.) < .3 ? vec3(.3, .36, .38) : vec3(.62, .32, .11)) * (.25 + 1.1 * macro) * uNight * uPower;
}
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
