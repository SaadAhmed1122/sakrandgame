shader_type spatial;
// Distant crops: a slab at crop height with row shading.
uniform sampler2D macro_tex : hint_default_white, filter_linear_mipmap, repeat_enable;
varying flat vec3 col; varying vec3 wpos; varying vec3 ln;
void vertex() { col = INSTANCE_CUSTOM.rgb; wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; ln = NORMAL; }
void fragment() {
	float n = texture(macro_tex, wpos.xz * 0.09).r; float f = texture(macro_tex, wpos.xz * 0.7 + wpos.y * 0.5).r;
	float rows = 0.86 + 0.14 * sin(wpos.x * 5.2) * smoothstep(160.0, 40.0, length(VERTEX));
	ALBEDO = col * mix(0.62, 1.25, n * 0.5 + f * 0.5) * rows * (ln.y > 0.5 ? 1.0 : mix(0.45, 0.9, f));
	ROUGHNESS = 0.95; SPECULAR = 0.1;
}
