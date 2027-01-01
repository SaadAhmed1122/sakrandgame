import * as THREE from 'three';
import type { Quality } from '../core/contracts';
import { QUALITY } from '../data/quality';
import spec from './materials.json';
import { mirrorUniforms } from './mirror';
import * as G from './groundShader';
import * as L from './leafShader';
import { NEAR_LIGHTS } from './nightLights';
import * as S from './shaders';
import type { TextureSet } from './textures';

export interface EnvUniforms {
  uTime: THREE.IUniform<number>; uNight: THREE.IUniform<number>; uWet: THREE.IUniform<number>; uWind: THREE.IUniform<number>; uPower: THREE.IUniform<number>;
  /** Share of the shops that are open, see tradeAt in data/shopHours.ts. */
  uTrade: THREE.IUniform<number>;
  uSkyTop: THREE.IUniform<THREE.Color>; uSkyHorizon: THREE.IUniform<THREE.Color>;
  /** Photographed clouds, see scripts/tools/make_sky.py; how closed the sky is, how far the clouds have drifted, and how thick the air is. */
  tSky: THREE.IUniform<THREE.Texture | null>; uCloud: THREE.IUniform<number>; uDrift: THREE.IUniform<number>; uHaze: THREE.IUniform<number>;
  /** The nearest lights after dark, see nightLights.ts: x, z, radius, power. */
  uLights: THREE.IUniform<THREE.Vector4[]>;
}
export type UberFlag = 'FOLIAGE' | 'VEHICLE' | 'LITFRONT' | 'ANIMATED' | 'INSIDE' | 'STRANDS' | 'COVER' | 'JOINED';
type Shader = THREE.WebGLProgramParametersWithUniforms;

/** Builds the few shared materials. Every world object uses one of them, so draw state rarely changes. */
export class Materials {
  readonly env: EnvUniforms = {
    uTime: { value: 0 }, uNight: { value: 0 }, uWet: { value: 0 }, uWind: { value: 0.3 }, uPower: { value: 1 }, uTrade: { value: 1 },
    uSkyTop: { value: new THREE.Color(0.2, 0.42, 0.75) }, uSkyHorizon: { value: new THREE.Color(0.75, 0.7, 0.6) },
    tSky: { value: null }, uCloud: { value: 0.3 }, uDrift: { value: 0 }, uHaze: { value: 0 },
    uLights: { value: Array.from({ length: NEAR_LIGHTS }, () => new THREE.Vector4(0, 0, 1, 0)) },
  };
  readonly mirror = mirrorUniforms();
  private readonly made: THREE.Material[] = [];

  constructor(private readonly tex: TextureSet, private readonly quality: Quality) { this.env.tSky.value = tex.sky; }

  uber(flags: UberFlag[], extra: Record<string, THREE.IUniform> = {}): THREE.Material {
    const mat = this.create();
    mat.defines = { ...mat.defines, ...Object.fromEntries(flags.map((f) => [f, ''])), ...this.tier() };
    if (flags.includes('VEHICLE')) mat.defines.REFLECT = ''; // paint and glass need the sky on every level
    if (flags.includes('FOLIAGE') && !flags.includes('LITFRONT')) { mat.side = THREE.DoubleSide; mat.alphaToCoverage = true; mat.defines.SOFT_LEAF = ''; }
    if (flags.includes('INSIDE')) mat.side = THREE.DoubleSide; // the inside of a hem
    if (flags.includes('STRANDS')) mat.alphaToCoverage = true;
    this.patch(mat, `uber-${flags.join('-')}`, (s) => {
      Object.assign(s.uniforms, this.env, extra, { tAlb: { value: this.tex.albedo }, tDet: { value: this.tex.detail }, tMacro: { value: this.tex.macro }, tSign: { value: this.tex.signs }, tBanner: { value: this.tex.banners }, tBill: { value: this.tex.billboards }, tGoods: { value: this.tex.goods }, tLeaf: { value: this.tex.foliage } });
      s.vertexShader = inject(s.vertexShader, { '#include <common>': `#include <common>\n${S.VERT_PARS}`, '#include <begin_vertex>': S.VERT_BEGIN, '#include <project_vertex>': S.VERT_WORLD });
      if (flags.includes('ANIMATED')) s.vertexShader = inject(s.vertexShader, { '#include <beginnormal_vertex>': 'kSkin = skinAt(int(aAnim.x)) * (1. - aAnim.z) + skinAt(int(aAnim.y)) * aAnim.z;\nkSkin = bendAt(kSkin);\nvec3 objectNormal = mat3(kSkin) * normal;' });
      s.fragmentShader = this.fragment(s.fragmentShader, S.FRAG_PARS, S.FRAG_ALBEDO, S.FRAG_NORMAL, S.FRAG_OUT);
      s.fragmentShader = inject(s.fragmentShader, { '#include <aomap_fragment>': S.FRAG_AO });
      // Leaf normals follow the crown, so they often face away from the viewer: any reflection there turns the leaf white.
      if (flags.includes('FOLIAGE') && s.fragmentShader.includes('#include <lights_physical_fragment>')) s.fragmentShader = inject(s.fragmentShader, { '#include <lights_physical_fragment>': '#include <lights_physical_fragment>\nif (kKind == 12) { material.specularColor = vec3(0.); material.specularColorBlended = vec3(0.); material.specularF90 = 0.; }' });
    });
    return mat;
  }

  /** Trees and shrubs: phones get a material of their own, see leafShader.ts. */
  leaves(): THREE.Material {
    if (this.quality !== 'low') return this.uber(['FOLIAGE']);
    const mat = new THREE.ShaderMaterial({
      name: 'leaves', vertexShader: L.LEAF_VERT, fragmentShader: L.LEAF_FRAG, defines: { FOLIAGE: '' }, lights: true, fog: true, side: THREE.DoubleSide, alphaToCoverage: true,
      uniforms: THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
    });
    Object.assign(mat.uniforms, THREE.UniformsUtils.clone(THREE.UniformsLib.fog), this.env, { tLeaf: { value: this.tex.foliage } });
    this.made.push(mat);
    return mat;
  }

  ground(): THREE.Material {
    const mat = this.create();
    mat.defines = { ...mat.defines, ...this.tier(), ...(QUALITY[this.quality].screen.mirror > 0 ? { MIRROR: '' } : {}) };
    this.patch(mat, 'ground', (s) => {
      Object.assign(s.uniforms, this.env, this.mirror, { tAlb: { value: this.tex.albedo }, tDet: { value: this.tex.detail }, tMacro: { value: this.tex.macro }, uDirt: { value: spec.layers.indexOf('Dirt') } });
      s.vertexShader = inject(s.vertexShader, { '#include <common>': `#include <common>\n${G.GROUND_VERT_PARS}`, '#include <begin_vertex>': G.GROUND_VERT_BEGIN, '#include <project_vertex>': G.GROUND_VERT_PROJECT });
      s.fragmentShader = this.fragment(s.fragmentShader, G.GROUND_FRAG_PARS, G.GROUND_FRAG_ALBEDO, G.GROUND_FRAG_NORMAL, G.GROUND_FRAG_OUT);
    });
    return mat;
  }

  /** Depth-only material for shadows of foliage and animated people. */
  depth(kind: 'FOLIAGE' | 'ANIMATED', extra: Record<string, THREE.IUniform> = {}): THREE.Material {
    const mat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
    mat.defines = { ...mat.defines, [kind]: '' };
    this.patch(mat, `depth-${kind}`, (s) => {
      Object.assign(s.uniforms, this.env, extra, { tLeaf: { value: this.tex.foliage } });
      s.vertexShader = inject(s.vertexShader, { '#include <common>': `#include <common>\n${S.VERT_PARS}`, '#include <begin_vertex>': (kind === 'ANIMATED' ? 'kSkin = bendAt(skinAt(int(aAnim.y)));\n' : '') + S.VERT_BEGIN });
      if (kind === 'FOLIAGE') s.fragmentShader = inject(s.fragmentShader, { '#include <common>': '#include <common>\nvarying vec2 vT; flat varying vec4 vMat; uniform sampler2D tLeaf;', '#include <map_fragment>': 'if (int(vMat.y + .5) == 12 && texture2D(tLeaf, vT).a < .42) discard;' });
    });
    return mat;
  }

  dispose(): void {
    for (const m of this.made) m.dispose();
    for (const t of Object.values(this.tex) as (THREE.Texture | null)[]) t?.dispose();
  }

  private create(): THREE.MeshStandardMaterial | THREE.MeshLambertMaterial {
    return this.quality === 'low' ? new THREE.MeshLambertMaterial() : new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  }

  private tier(): Record<string, string> {
    if (this.quality === 'low') return {};
    return { DETAIL: '', REFLECT: '', NORMAL_SCALE: QUALITY[this.quality].normalScale };
  }

  private fragment(src: string, pars: string, albedo: string, normal: string, out: string): string {
    const map: Record<string, string> = { '#include <common>': `#include <common>\n${pars}`, '#include <map_fragment>': albedo, '#include <opaque_fragment>': out };
    map['#include <normal_fragment_maps>'] = normal;
    if (src.includes('#include <roughnessmap_fragment>')) map['#include <roughnessmap_fragment>'] = 'float roughnessFactor = kRough;';
    return inject(shadowSamples(src, QUALITY[this.quality].shadow.taps), map);
  }

  private patch(mat: THREE.Material, key: string, fn: (s: Shader) => void): void {
    mat.onBeforeCompile = fn;
    mat.customProgramCacheKey = () => `${key}-${this.quality}`;
    this.made.push(mat);
  }
}

/**
 * Three.js takes five samples in a turned circle. One is enough on a budget phone, where five cost 4 ms a frame: the graphics card already blends it
 * from four neighbours. More than five give strong computers wide, soft edges without grain.
 */
export function shadowSamples(src: string, taps: number): string {
  const chunk = THREE.ShaderChunk.shadowmap_pars_fragment, from = chunk.indexOf('float phi = interleavedGradientNoise'), last = 'vogelDiskSample( 4, 5, phi )', end = chunk.indexOf(') * 0.2;', from);
  if (from < 0 || end < 0 || !chunk.slice(from, end).includes(last)) throw new Error('The shadow filter of Three.js has changed');
  const one = 'shadow = texture( shadowMap, vec3( shadowCoord.xy, shadowCoord.z ) );';
  const many = `float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2; vec2 wide = shadowRadius / shadowMapSize; shadow = 0.;
for ( int i = 0; i < ${taps}; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, ${taps}, phi ) * wide, shadowCoord.z ) );
shadow /= ${taps}.;`;
  return inject(src, { '#include <shadowmap_pars_fragment>': chunk.slice(0, from) + (taps === 1 ? one : many) + chunk.slice(end + ') * 0.2;'.length) });
}

/** Fails loudly if a Three.js update renames a chunk. */
function inject(src: string, map: Record<string, string>): string {
  let out = src;
  for (const [token, code] of Object.entries(map)) {
    if (!out.includes(token)) throw new Error(`Shader chunk ${token} not found`);
    out = out.replace(token, () => code);
  }
  return out;
}
