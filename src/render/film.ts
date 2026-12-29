import * as THREE from 'three';

/** Share of the colour that stays, and how far black is lifted: dusty air never lets a shadow go fully black. */
const COLOUR = 0.87, LIFT = 0.007;
const EMPTY = 'vec3 CustomToneMapping( vec3 color ) { return color; }';

/** From light to picture: the film curve of Three.js, with calmer colours and softer shadows. A few steps per pixel, so it runs on phones too. */
export function filmLight(renderer: THREE.WebGLRenderer): void {
  const chunk = THREE.ShaderChunk.tonemapping_pars_fragment;
  if (!chunk.includes('FILM_LIGHT')) {
    if (!chunk.includes(EMPTY)) throw new Error('The tone mapping of Three.js has changed');
    THREE.ShaderChunk.tonemapping_pars_fragment = chunk.replace(EMPTY, `// FILM_LIGHT
vec3 CustomToneMapping( vec3 color ) {
	vec3 c = ACESFilmicToneMapping( color );
	c = mix( vec3( dot( c, vec3( .2126, .7152, .0722 ) ) ), c, ${COLOUR} );
	return c + ${LIFT} * ( 1. - c ) * ( 1. - c ) * vec3( .95, .97, 1.1 );
}`);
  }
  renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = 1.36;
}
