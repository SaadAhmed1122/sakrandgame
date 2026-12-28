shader_type spatial;
// Per-instance tinted paint (vehicles) and cloth (NPCs): set_instance_shader_parameter("tint", Color)
uniform sampler2D detail_tex : source_color, hint_default_white, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D normal_tex : hint_normal, filter_linear_mipmap, repeat_enable;
uniform float uv_scale = 2.0;
uniform float rough = 0.35;
uniform float metal = 0.1;
uniform float coat = 0.0;
uniform float dust = 0.0;
instance uniform vec4 tint : source_color = vec4(1.0);
varying vec3 lp;
void vertex() { lp = VERTEX; }
void fragment() {
	vec3 a = texture(detail_tex, UV * uv_scale).rgb * tint.rgb * COLOR.rgb;
	float d = dust * smoothstep(1.1, 0.15, lp.y);
	ALBEDO = mix(a, vec3(0.55, 0.43, 0.27), d * 0.65);
	ROUGHNESS = mix(rough, 0.95, d); METALLIC = metal * (1.0 - d); CLEARCOAT = coat * (1.0 - d); CLEARCOAT_ROUGHNESS = 0.12;
	NORMAL_MAP = texture(normal_tex, UV * uv_scale).rgb;
}
