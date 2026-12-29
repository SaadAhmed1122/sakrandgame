/** Full-screen steps after the scene is drawn. All of them work on the finished picture in display colours. */
export const QUAD = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

/** Keeps what is bright enough to glow. Alpha: brightness near the sun, the source of the rays. */
export const BRIGHT = /* glsl */ `
varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uTexel, uSun; uniform float uFrom, uAspect, uRays;
void main() {
	vec3 a = texture2D(tMap, vUv + uTexel * vec2(-1., -1.)).rgb, b = texture2D(tMap, vUv + uTexel * vec2(1., -1.)).rgb, c = texture2D(tMap, vUv + uTexel * vec2(-1., 1.)).rgb, d = texture2D(tMap, vUv + uTexel).rgb;
	vec3 col = (a + b + c + d) * .25; float top = max(col.r, max(col.g, col.b));
	vec2 s = (vUv - uSun) * vec2(uAspect, 1.);
	float ray = uRays > 0. ? smoothstep(.6, .92, dot(col, vec3(.3, .6, .1))) * exp(-dot(s, s) * 5.) : 0.;
	gl_FragColor = vec4(col * smoothstep(uFrom, 1., top), ray);
}`;

/** Down and up through smaller pictures: a wide soft glow for a few cheap steps. */
export const DOWN = /* glsl */ `
varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uTexel;
void main() {
	vec4 s = texture2D(tMap, vUv) * 4.;
	s += texture2D(tMap, vUv + uTexel * vec2(-1., -1.)) + texture2D(tMap, vUv + uTexel * vec2(1., -1.)) + texture2D(tMap, vUv + uTexel * vec2(-1., 1.)) + texture2D(tMap, vUv + uTexel);
	gl_FragColor = s / 8.;
}`;
export const UP = /* glsl */ `
varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uTexel;
void main() {
	vec3 s = (texture2D(tMap, vUv + uTexel * vec2(-1., 0.)) + texture2D(tMap, vUv + uTexel * vec2(1., 0.)) + texture2D(tMap, vUv + uTexel * vec2(0., -1.)) + texture2D(tMap, vUv + uTexel * vec2(0., 1.))).rgb * 2.;
	s += (texture2D(tMap, vUv + uTexel * vec2(-1., -1.)) + texture2D(tMap, vUv + uTexel * vec2(1., -1.)) + texture2D(tMap, vUv + uTexel * vec2(-1., 1.)) + texture2D(tMap, vUv + uTexel)).rgb;
	gl_FragColor = vec4(s / 12., 0.);
}`;

/** Light streaming past roofs and wires: brightness smeared away from the sun. */
export const RAYS = /* glsl */ `
varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uSun;
void main() {
	vec2 to = (uSun - vUv) * .9 / 20.; float jitter = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))), sum = 0., w = 1.;
	vec2 p = vUv + to * jitter;
	for (int i = 0; i < 20; i++) { sum += texture2D(tMap, p).a * w; w *= .94; p += to; }
	gl_FragColor = vec4(vec3(sum / 12.), 1.);
}`;

const GLOW = /* glsl */ `
uniform sampler2D tGlow, tRays; uniform float uGlow, uRays; uniform vec3 uRayColor;
vec3 glow(vec2 uv) { return texture2D(tGlow, uv).rgb * uGlow + (uRays > 0. ? texture2D(tRays, uv).r * uRays * uRayColor : vec3(0.)); }
`;
/** Laid over the picture with "screen" blending, which never clips. */
export const ADD = /* glsl */ `
varying vec2 vUv; ${GLOW}
void main() { gl_FragColor = vec4(min(glow(vUv) + (fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) - .5) / 255., 1.), 1.); }`;

/** Turning the camera smears everything alike, driving smears outwards from where you are heading. Whoever stands in the middle stays sharp. */
export const MOTION = /* glsl */ `
varying vec2 vUv; uniform sampler2D tMap; uniform mat4 uBack; uniform vec2 uHeading; uniform float uShutter, uSpeed; ${GLOW}
void main() {
	vec2 n = vUv * 2. - 1.; vec4 q = uBack * vec4(n, 1., 1.);
	vec2 v = (n - q.xy / q.w) * .5 * uShutter + (vUv - uHeading) * uSpeed * smoothstep(.12, .7, length(vUv - uHeading));
	v *= smoothstep(.55, 1.35, length((vUv - vec2(.5, .4)) / vec2(.2, .34)));
	float len = length(v); if (len > .03) v *= .03 / len;
	vec3 c = vec3(0.); float jitter = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) - .5;
	for (int i = 0; i < 8; i++) c += texture2D(tMap, vUv + v * ((float(i) + .5 + jitter) / 8. - .5)).rgb;
	c /= 8.;
	gl_FragColor = vec4(1. - (1. - c) * (1. - min(glow(vUv), 1.)), 1.);
}`;
