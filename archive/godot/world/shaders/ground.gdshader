shader_type spatial;
// Bare Sindhi earth: two scales, macro stains and sparse dry grass. World-space UVs.
uniform sampler2D albedo_tex : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D normal_tex : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D macro_tex : hint_default_white, filter_linear_mipmap, repeat_enable;
global uniform float wetness;
varying vec3 wpos;
void vertex() { wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
void fragment() {
	vec2 p = wpos.xz;
	vec3 near = texture(albedo_tex, p * 0.37).rgb;
	vec3 far = texture(albedo_tex, p * 0.061 + 0.3).rgb;
	float dist = length(VERTEX);
	vec3 a = mix(near, far, 0.35 + 0.45 * smoothstep(20.0, 120.0, dist));
	float m = texture(macro_tex, p * 0.0042).r; float g = texture(macro_tex, p * 0.021 + 0.5).r;
	a *= mix(0.72, 1.14, m);
	float grass = smoothstep(0.54, 0.72, g * 0.6 + (1.0 - m) * 0.45);
	a = mix(a, a * vec3(0.62, 0.72, 0.42), grass * 0.55);
	ALBEDO = a * (1.0 - wetness * 0.45);
	ROUGHNESS = mix(0.97, 0.35, wetness * smoothstep(0.45, 0.7, 1.0 - g) * 0.9);
	NORMAL_MAP = texture(normal_tex, p * 0.37).rgb; NORMAL_MAP_DEPTH = mix(1.1, 0.2, smoothstep(10.0, 90.0, dist)) * (1.0 - wetness * 0.6);
}
