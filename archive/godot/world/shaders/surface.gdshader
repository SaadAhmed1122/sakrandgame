shader_type spatial;
// World surface: metre UVs, grime from vertex colour, macro variation, optional per-instance tint.
render_mode cull_back, diffuse_burley, specular_schlick_ggx;
uniform sampler2D albedo_tex : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D normal_tex : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D orm_tex : hint_default_white, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D macro_tex : hint_default_white, filter_linear_mipmap, repeat_enable;
uniform vec2 uv_scale = vec2(0.5);
uniform vec4 base : source_color = vec4(1.0);
uniform float tint_mode = 0.0; // 0 none, 1 shutter palette, 2 wall paint palette, 3 subtle wall shift
uniform float normal_depth = 1.0;
uniform float rough_mul = 1.0;
uniform float metal_mul = 1.0;
global uniform float wetness;
varying flat vec3 tint;
varying vec3 wpos;
vec3 shutter(int i) {
	vec3 p[10] = vec3[](vec3(.50,.17,.11), vec3(.62,.56,.42), vec3(.22,.38,.17), vec3(.27,.38,.47), vec3(.44,.38,.50), vec3(.12,.30,.46), vec3(.60,.42,.14), vec3(.16,.42,.44), vec3(.42,.40,.37), vec3(.52,.24,.16));
	return p[i % 10];
}
vec3 paint(int i) {
	vec3 p[12] = vec3[](vec3(.86,.80,.68), vec3(.74,.60,.44), vec3(.55,.72,.70), vec3(.82,.70,.62), vec3(.92,.88,.78), vec3(.66,.72,.58), vec3(.86,.76,.52), vec3(.62,.70,.78), vec3(.80,.58,.48), vec3(.90,.84,.72), vec3(.30,.56,.60), vec3(.78,.74,.68));
	return p[i % 12];
}
void vertex() {
	int v = int(INSTANCE_CUSTOM.x + 0.5);
	tint = vec3(1.0);
	if (tint_mode > 0.5 && tint_mode < 1.5) tint = shutter(v * 7 + 3 + int(abs(floor(VERTEX.x / 2.0))));
	else if (tint_mode > 1.5 && tint_mode < 2.5) tint = paint(v * 5 + 1);
	else if (tint_mode > 2.5) tint = mix(vec3(1.0), paint(v * 5 + 1) * 1.12, 0.45);
	wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}
void fragment() {
	vec2 uv = UV * uv_scale;
	vec3 a = texture(albedo_tex, uv).rgb * base.rgb * tint * COLOR.rgb;
	float m = texture(macro_tex, vec2(wpos.x + wpos.z, wpos.y + wpos.z * 0.3) * 0.045).r;
	a *= mix(0.80, 1.16, m);
	vec3 orm = texture(orm_tex, uv).rgb;
	ALBEDO = a * (1.0 - wetness * 0.35);
	AO = orm.r; AO_LIGHT_AFFECT = 0.35;
	ROUGHNESS = mix(clamp(orm.g * rough_mul, 0.04, 1.0), 0.28, wetness * 0.6);
	METALLIC = orm.b * metal_mul;
	NORMAL_MAP = texture(normal_tex, uv).rgb; NORMAL_MAP_DEPTH = normal_depth;
}
