shader_type spatial;
// Road ribbon: UV = (lateral, along) metres. COLOR.r falls to 0 at the frayed edge, where dust takes over.
render_mode cull_disabled;
uniform sampler2D albedo_tex : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D normal_tex : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D orm_tex : hint_default_white, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D dirt_tex : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D macro_tex : hint_default_white, filter_linear_mipmap, repeat_enable;
uniform float dust = 0.35;
uniform float uv_scale = 0.5;
uniform float wheel_tracks = 0.0;
global uniform float wetness;
varying vec3 wpos;
void vertex() { wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
void fragment() {
	vec2 uv = UV * uv_scale;
	vec3 a = texture(albedo_tex, uv).rgb;
	vec3 d = texture(dirt_tex, wpos.xz * 0.37).rgb;
	float n = texture(macro_tex, wpos.xz * 0.11).r; float m = texture(macro_tex, wpos.xz * 0.013).r; float fine = texture(macro_tex, wpos.xz * 0.9).r;
	a *= mix(0.78, 1.2, m);
	a *= 1.0 - wheel_tracks * 0.16 * (smoothstep(0.7, 0.0, abs(abs(UV.x) - 1.75)));
	float edge = clamp(COLOR.r + (n - 0.5) * 0.9 + (fine - 0.5) * 0.35, 0.0, 1.0);
	float k = smoothstep(0.30, 0.62, edge);
	k *= 1.0 - dust * smoothstep(0.45, 0.8, m * 0.5 + n * 0.5);
	ALBEDO = mix(d * mix(0.8, 1.1, m), a, k) * (1.0 - wetness * 0.45);
	float puddle = wetness * smoothstep(0.52, 0.62, n);
	ROUGHNESS = mix(mix(0.96, texture(orm_tex, uv).g, k), 0.06, puddle);
	METALLIC = 0.0; SPECULAR = mix(0.35, 0.6, puddle);
	NORMAL_MAP = texture(normal_tex, uv).rgb; NORMAL_MAP_DEPTH = k * (1.0 - puddle);
}
