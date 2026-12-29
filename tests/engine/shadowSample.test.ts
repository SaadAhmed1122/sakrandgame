import { describe, expect, it } from 'vitest';
import { shadowSamples } from '../../src/render/materials';

describe('the shadow filter of the low level', () => {
  it('takes one sample instead of five and leaves the rest of the shader alone', () => {
    const out = shadowSamples('before\n#include <shadowmap_pars_fragment>\nafter', 1);
    expect(out).toContain('shadow = texture( shadowMap, vec3( shadowCoord.xy, shadowCoord.z ) );');
    expect(out).not.toMatch(/vogelDiskSample\( \d, 5, phi \)/);
    expect(out.startsWith('before') && out.endsWith('after')).toBe(true);
    expect(out.split('{').length).toBe(out.split('}').length);
  });
  it('takes twelve in a wider circle on the high level', () => {
    const out = shadowSamples('#include <shadowmap_pars_fragment>', 12);
    expect(out).toContain('i < 12'); expect(out).not.toMatch(/vogelDiskSample\( \d, 5, phi \)/);
    expect(out.split('{').length).toBe(out.split('}').length);
  });
});
