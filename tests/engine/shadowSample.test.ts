import { describe, expect, it } from 'vitest';
import { oneShadowSample } from '../../src/render/materials';

describe('the shadow filter of the low level', () => {
  it('takes one sample instead of five and leaves the rest of the shader alone', () => {
    const out = oneShadowSample('before\n#include <shadowmap_pars_fragment>\nafter');
    expect(out).toContain('shadow = texture( shadowMap, vec3( shadowCoord.xy, shadowCoord.z ) );');
    expect(out).not.toMatch(/vogelDiskSample\( \d, 5, phi \)/);
    expect(out.startsWith('before') && out.endsWith('after')).toBe(true);
    expect(out.split('{').length).toBe(out.split('}').length);
  });
});
