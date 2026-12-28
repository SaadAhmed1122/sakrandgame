shader_type spatial;
uniform sampler2D macro_tex : hint_default_white, filter_linear_mipmap, repeat_enable;
uniform sampler2D normal_tex : hint_normal, filter_linear_mipmap, repeat_enable;
varying vec3 wpos;
void vertex() { wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
void fragment() {
	float n = texture(macro_tex, wpos.xz * 0.03 + TIME * 0.004).r;
	ALBEDO = mix(vec3(0.13, 0.12, 0.07), vec3(0.20, 0.19, 0.11), n);
	ROUGHNESS = 0.07; METALLIC = 0.0; SPECULAR = 0.6;
	vec3 a = texture(normal_tex, wpos.xz * 0.09 + vec2(TIME * 0.03, 0.0)).rgb; vec3 b = texture(normal_tex, wpos.zx * 0.07 - vec2(0.0, TIME * 0.022)).rgb;
	NORMAL_MAP = normalize(a + b - 1.0) * 0.5 + 0.5; NORMAL_MAP_DEPTH = 0.35;
}
