import { VERT_BEGIN, VERT_PARS } from './shaders';

/**
 * Trees on phones. A crown covers every pixel several times, so light is computed per corner, not per pixel: leaf normals follow
 * the crown and change slowly anyway. The general material cost the budget phone 5 ms a frame along one road. See materials.ts.
 */
export const LEAF_VERT = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
// The names Three.js fills in; its own chunk only compiles in fragment shaders.
#if NUM_HEMI_LIGHTS > 0
struct HemisphereLight { vec3 direction; vec3 skyColor; vec3 groundColor; };
uniform HemisphereLight hemisphereLights[NUM_HEMI_LIGHTS];
#endif
#if NUM_DIR_LIGHTS > 0
struct DirectionalLight { vec3 direction; vec3 color; };
uniform DirectionalLight directionalLights[NUM_DIR_LIGHTS];
#endif
${VERT_PARS}
varying vec3 vLit; varying float vLeaf;
void main() {
	${VERT_BEGIN}
	vec4 mvPosition = vec4(transformed, 1.); vec3 n = normal;
	#ifdef USE_INSTANCING
		mvPosition = instanceMatrix * mvPosition; n = mat3(instanceMatrix) * n;
	#endif
	mvPosition = modelViewMatrix * mvPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <fog_vertex>
	n = normalize(normalMatrix * n);
	float up = dot(n, (viewMatrix * vec4(0., 1., 0., 0.)).xyz);
	vec3 sky = vec3(0.), sun = vec3(0.);
	#if NUM_HEMI_LIGHTS > 0
		sky = mix(hemisphereLights[0].groundColor, hemisphereLights[0].skyColor, .5 * dot(n, hemisphereLights[0].direction) + .5) * mix(.72, 1., smoothstep(-.9, .1, up));
	#endif
	#if NUM_DIR_LIGHTS > 0 // the crown shades its own lower half; no shadow is looked up
		sun = directionalLights[0].color * saturate(dot(n, directionalLights[0].direction)) * mix(.45, 1., smoothstep(-.3, .6, up));
	#endif
	vLeaf = aMat.y > 11.5 && aMat.y < 12.5 ? 1. : 0.;
	vLit = (sky + sun) * RECIPROCAL_PI * vCol * (1. - uWet * .35) * (vLeaf > .5 ? vTint * .86 : vec3(.2, .1, .045)); // bark: the average of its texture
}
`;
export const LEAF_FRAG = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
varying vec3 vLit; varying vec2 vT; varying float vLeaf;
uniform vec3 uSkyHorizon; uniform sampler2D tLeaf;
void main() {
	vec4 leaf = vec4(1.);
	if (vLeaf > .5) {
		leaf = texture2D(tLeaf, vT);
		leaf.a = clamp((leaf.a - .42) / max(fwidth(leaf.a), .001) + .5, 0., 1.);
		if (leaf.a <= 0.) discard;
	}
	gl_FragColor = vec4(leaf.rgb * vLit + uSkyHorizon * .012, leaf.a);
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}
`;
